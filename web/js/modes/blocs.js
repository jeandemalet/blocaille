import { BlockView, blockBot, BlockSim, Board, SHAPES } from './blocks.js';
import { T, COL, SLOT, block, text, rrect, BOMB } from '../core/theme.js';
import { bestMove, piece } from '../core/pieces.js';
import { rng, mix } from '../core/util.js';

const every = (v, f) => { const d = v.draw; v.draw = function (c, dt, t) { f(t, dt); d.call(v, c); }; return v; };
const middle = v => ({ x: v.x + v.cell * v.b.w / 2, y: v.y + v.cell * v.b.h / 2 });

/* ---------- Course ---------- */
export const course = {
  id: 'course', name: 'Course', rule: 'Mêmes pièces pour tous. Le plus de points gagne.', secs: 90, mini: [8, 8],
  client(g) {
    const sim = new BlockSim(g.seed);
    const v = new BlockView(g, {
      sim, placed(r) { const p = v.mid(r.put); g.score(sim.score); g.gain(r.gain, p.x, p.y); g.snap(sim.b.str()); },
      stuck() { g.fx.text(g.W / 2, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); g.snap(sim.b.str()); },
    });
    return v;
  },
  bot: b => blockBot(b),
};

/* ---------- Dans le noir ---------- */
export const noir = {
  id: 'noir', name: 'Dans le noir', rule: 'Les blocs posés disparaissent. Souviens-toi où ils sont.', secs: 80, mini: [8, 8],
  client(g) {
    const sim = new BlockSim(g.seed); let lost = 0; const show = ms => v.seen.fill(performance.now() + ms), pts = () => g.score(Math.max(0, sim.score - lost));
    const v = new BlockView(g, {
      sim, dark: true, placed(r) { const p = v.mid(r.put); pts(); g.gain(r.gain, p.x, p.y); if (r.n) show(200); g.snap(sim.b.str()); },
      stuck() { g.fx.text(g.W / 2, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); g.snap(sim.b.str()); },
    });
    v.missed = () => { lost += 5; show(500); g.sfx('bad'); g.buzz('twice'); g.fx.shake(8); const m = middle(v); g.gain(-5, m.x, m.y, { color: COL[1], size: 34 }); pts(); };
    return v;
  },
  bot: b => blockBot(b, { pace: 1.35 }),
};

/* ---------- Attaque ---------- */
const FORCE = [0, 2, 6, 11, 17, 24, 30, 36, 42];
/** Règles communes au joueur et au robot : ce qui part, ce qui arrive. */
function attack(net, sim, ui = {}) {
  const q = []; let next = 45;
  return {
    q, hit(res) {
      if (!res.n) return; let n = FORCE[res.n] + Math.max(0, res.combo - 1);
      while (n && q.length) { const k = Math.min(n, q[0].n); q[0].n -= k; n -= k; if (!q[0].n) q.shift(); }
      const to = n ? ui.foe() : null; if (to != null) { net.to(to, { a: n }); ui.sent?.(to, n, res); }
    },
    on(f, d) { if (d.a) { q.push({ n: d.a, at: net.t() + 2.6, f }); ui.warn?.(d.a, f); } },
    tick(t) {
      if (t > next) { next = t + (t > 90 ? 4.5 : 7); q.push({ n: t > 90 ? 5 : 3, at: t + 1.2 }); }
      let n = 0; while (q.length && q[0].at <= t) n += q.shift().n; if (!n) return; const l = sim.stones(n, net.rng); ui.land?.(l);
    },
  };
}
export const attaque = {
  id: 'attaque', name: 'Attaque', rule: 'Tes lignes envoient des pierres aux autres. Le dernier debout gagne.', secs: 150, mini: [8, 8], last: true,
  client(g) {
    const sim = new BlockSim(g.seed);
    const a = attack(g, sim, {
      foe: () => g.foe(), warn() { g.sfx('warn', { vol: .7 }); g.buzz('twice'); },
      sent(to, n, r) { const p = v.mid(r.put), e = g.foeAt(to); g.fx.fly(p.x, p.y, e.x, e.y, 8, n); g.sfx('pass', { vol: .7 }); },
      land(l) { v.land(l); g.sfx('hit'); g.fx.shake(4 + l.length); g.buzz('heavy'); g.snap(sim.b.str()); if (v.drag) { v.drag.to = null; v.aim(); } v.check(); },
    });
    const v = new BlockView(g, {
      sim, placed(r) { g.score(sim.score); a.hit(r); g.snap(sim.b.str()); }, stuck() { g.out(); },
      over(c) { // pierres en route
        const n = a.q.reduce((s, e) => s + e.n, 0); if (!n) return; const t = g.t(), s = 11, soon = a.q[0].at - t < 1 && t * 8 % 1 < .5;
        for (let i = 0; i < Math.min(n, 24); i++) block(c, v.x - 6 + i * (s + 1), v.y - 21, s, soon ? 1 : 8); if (n > 24) text(c, '+' + (n - 24), v.x + 24 * (s + 1) + 6, v.y - 15, 12, T.sub);
      },
    });
    v.on = (f, d) => a.on(f, d); return every(v, t => g.live() && a.tick(t));
  },
  bot(b) {
    const sim = new BlockSim(b.seed); let k = b.id; const a = attack(b, sim, { foe: () => { const l = b.foes(); return l.length ? l[k++ % l.length] : null; }, land: () => b.snap(sim.b.str()) });
    return blockBot(b, { sim, pace: 1.1, played: r => a.hit(r), stuck: () => b.out(), tick: t => a.tick(t), on: a.on });
  },
};

/* ---------- Bombes ---------- */
function bombs(net, sim, ui = {}) {
  const m = new Map(); let next = 4, lives = 3; const lose = () => { lives--; ui.lives?.(lives); if (!lives) net.out(); };
  const add = (sec, from) => { const [i] = sim.stones(1, net.rng, BOMB); if (i === undefined) return; m.set(i, { end: net.t() + sec, all: sec }); ui.add?.(i, from); };
  return {
    m, lose, clear: () => m.clear(), hit(res) { for (const e of res.gone) if (m.delete(e.i)) { sim.score += 25; const to = ui.foe(); if (to != null) net.to(to, { b: 1 }); ui.sent?.(to, e.i); } },
    on(f, d) { if (d.b) add(11, f); },
    tick(t) {
      if (t > next) { next = t + Math.max(4, 9 - t / 18); add(14); }
      for (const [i, b] of m) if (t >= b.end) {
        m.delete(i); const w = sim.b.w, r = i / w | 0, c = i % w, l = []; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (y >= 0 && x >= 0 && y < w && x < w) { l.push(y * w + x); m.delete(y * w + x); }
        ui.boom?.(i, sim.b.wipe(l)); lose(); if (!lives) return;
      }
    },
  };
}
export const bombes = {
  id: 'bombes', name: 'Bombes', rule: 'Une ligne sur la bombe avant zéro : elle part chez un autre.', secs: 150, mini: [8, 8], last: true,
  client(g) {
    const sim = new BlockSim(g.seed); g.lives = { n: 3, max: 3 }; let beep = 9;
    const a = bombs(g, sim, {
      foe: () => g.foe(), lives: n => { g.lives.n = n; },
      add(i, f) { v.land([i]); g.sfx('drop'); if (f !== undefined) { g.sfx('warn', { vol: .6 }); g.buzz('twice'); } g.snap(sim.b.str()); if (v.drag) { v.drag.to = null; v.aim(); } v.check(); },
      sent(to, i) { const p = v.at(i); g.sfx('pass'); if (to != null) { const e = g.foeAt(to); g.fx.fly(p.x, p.y, e.x, e.y, BOMB, 1, 26); } },
      boom(i, l) { const p = v.at(i), q = v.cell / 2; for (const e of l) { const o = v.at(e.i); g.fx.burst(o.x + q, o.y + q, e.col, 5, 330, 11); } g.fx.ring(p.x + q, p.y + q, v.cell * 3, 1); g.fx.shake(24); g.sfx('boom', { vol: 1 }); g.buzz('fall'); g.snap(sim.b.str()); },
    });
    const v = new BlockView(g, {
      sim, placed(r) { a.hit(r); g.score(sim.score); g.snap(sim.b.str()); },
      stuck() { a.lose(); if (g.live()) { g.fx.text(g.W / 2, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); a.clear(); v.wreck(sim.reset()); g.snap(sim.b.str()); } },
      over(c) {
        const t = g.t(); let min = 99; for (const [i, b] of a.m) {
          const p = v.at(i), q = v.cell, left = Math.max(0, b.end - t), hot = left < 4; min = Math.min(min, left); if (hot && t * 5 % 1 < .5) block(c, p.x, p.y, q, 1);
          c.strokeStyle = hot ? '#fff' : T.bg; c.lineWidth = q * .07; c.beginPath(); c.arc(p.x + q / 2, p.y + q / 2, q * .37, -Math.PI / 2, -Math.PI / 2 + 6.283 * left / b.all); c.stroke(); text(c, String(Math.ceil(left)), p.x + q / 2, p.y + q / 2 + 1, q * .4, hot ? '#fff' : T.bg, { w: 700 });
        }
        const k = Math.ceil(min); if (k !== beep) { beep = k; if (k <= 4 && g.live()) g.sfx('tick', { rate: 1.6 - k * .12 }); }
      },
    });
    v.on = (f, d) => a.on(f, d); return every(v, t => g.live() && a.tick(t));
  },
  bot(b) {
    const sim = new BlockSim(b.seed); let k = b.id; const a = bombs(b, sim, { foe: () => { const l = b.foes(); return l.length ? l[k++ % l.length] : null; } });
    return blockBot(b, { sim, played: r => a.hit(r), stuck: s => { a.lose(); a.clear(); sim.reset(); s.hold(3); }, tick: t => a.tick(t), on: a.on, bonus: f => f.cells.some(i => a.m.has(i)) ? 60 : 0 });
  },
};

/* ---------- Mêlée : une seule grille pour tous ---------- */
const BIG = 10, PRIZE = [0, 10, 25, 45, 70, 100, 130];
export const melee = {
  id: 'melee', name: 'Mêlée', rule: 'Une seule grille pour tous, sans attendre. Qui finit la ligne la prend.', secs: 80, referee: true,
  server(s) {
    const b = new Board(BIG);
    return { on(id, d) {
      if (!Array.isArray(d.p)) return; const [i, r, c] = d.p, sh = SHAPES[i]; if (!sh || !Number.isInteger(r) || !Number.isInteger(c)) return; if (!b.fits(sh, r, c)) return s.to(id, { no: 1 });
      const res = b.play(sh, r, c, SLOT[id]), gain = sh.n + PRIZE[Math.min(res.n, 6)]; s.add(id, gain); s.all({ p: d.p, w: id, g: gain });
    } };
  },
  client(g) {
    const b = new Board(BIG), r = rng(mix(g.seed, g.id)), tray = [piece(r), piece(r, s => s.n <= 3), piece(r)]; let swap = 0;
    const v = new BlockView(g, { board: b, tray: () => tray, tint: SLOT[g.id], ask: (i, y, x) => g.send({ p: [tray[i].s, y, x] }) });
    v.on = (_, d) => {
      if (d.no) { const w = v.wait; v.wait = null; g.sfx('bad'); g.buzz('twice'); if (w) g.fx.text(v.x + (w.c + 1) * v.cell, v.y + w.r * v.cell, 'Trop tard', { size: 22, color: COL[1] }); return; }
      if (!d.p) return; const [i, y, x] = d.p, mine = d.w === g.id, res = b.play(SHAPES[i], y, x, SLOT[d.w]); v.show(res, { mine });
      if (mine) { if (v.wait) tray[v.wait.i] = { ...piece(r), born: performance.now() }; v.wait = null; }
      if (mine || res.n) { const p = v.mid(res.put); g.gain(d.g, p.x, p.y, mine ? {} : { color: g.color(d.w), size: 24 }); } if (v.drag) { v.drag.to = null; v.aim(); }
    };
    return every(v, t => {
      if (v.wait || v.drag || tray.some(p => b.any(SHAPES[p.s]))) { swap = 0; return; } swap ||= t; if (t < swap + .7) return;
      for (let i = 0; i < 3; i++) tray[i] = { ...piece(r, s => b.any(s)), born: performance.now() }; swap = 0; g.sfx('swish', { vol: .5 });
    });
  },
  bot(b) {
    const bd = new Board(BIG), r = b.rng, tray = [piece(r), piece(r), piece(r)]; let next = 1.5;
    return {
      on(_, d) { if (d.p) bd.play(SHAPES[d.p[0]], d.p[1], d.p[2], SLOT[d.w]); },
      tick(t) { if (t < next || !b.live()) return; next = t + 3.3 - b.level * 1.6 + r() * 1.2; const m = bestMove(bd, tray, r, 1 - b.level); if (!m) { for (let i = 0; i < 3; i++) tray[i] = piece(r, s => bd.any(s)); return; } b.send({ p: [tray[m.slot].s, m.r, m.c] }); tray[m.slot] = piece(r); },
    };
  },
};

/* ---------- Pioche : quatre pièces pour tout le monde ---------- */
export const pioche = {
  id: 'pioche', name: 'Pioche', rule: 'Quatre pièces pour tout le monde. Premier qui pose, premier servi.', secs: 85, mini: [8, 8],
  server(s) {
    let k = 0; const mk = small => ({ k: k++, ...piece(s.rng, small ? x => x.n <= 4 : undefined), t: s.now() }), m = [mk(), mk(true), mk(), mk(true)], say = () => s.all({ m });
    return {
      init: say, on(id, d) { const i = m.findIndex(p => p && p.k === d.k); if (i < 0) return s.to(id, { no: d.k }); const small = SHAPES[m[i].s].n <= 4; m[i] = null; s.to(id, { ok: d.k }); say(); s.after(.3, () => { m[i] = mk(i % 2 || !small); say(); }); },
      tick() { const now = s.now(); m.forEach((p, i) => { if (p && now - p.t > 14000) { m[i] = mk(true); say(); } }); },
    };
  },
  client(g) {
    const sim = new BlockSim(g.seed); let m = [null, null, null, null], stop = 0; const eyes = {};
    const v = new BlockView(g, { sim, slots: 4, tray: () => m, ask: (i, r, c) => g.send({ k: m[i]?.k ?? -1 }) });
    v.picked = i => g.cast({ h: i });
    v.mark = (c, i, x, y) => { let n = 0; for (const id in eyes) if (eyes[id] === i) block(c, x - 8 + n++ * 18, y - 16, 16, SLOT[id]); };
    const stolen = () => { g.fx.text(g.W / 2, v.ty - 10, 'Raflé', { size: 30, color: COL[1] }); g.sfx('steal'); g.buzz('twice'); };
    v.on = (f, d) => {
      if (d.h !== undefined) { eyes[f] = d.h; return; }
      if (d.m) { const now = performance.now(); d.m.forEach((p, i) => { if (p) p.born = m[i]?.k === p.k ? m[i].born : now; }); const h = v.drag; if (h && d.m[h.i]?.k !== h.pc.k) { v.cancel(); stolen(); } m = d.m; return; }
      if (d.no !== undefined) { v.wait = null; stolen(); return; }
      if (d.ok !== undefined && v.wait) { const w = v.wait; v.wait = null; const res = sim.lay(w.pc, w.r, w.c), p = v.mid(res.put); v.show(res); g.score(sim.score); g.gain(res.gain, p.x, p.y); g.snap(sim.b.str()); }
    };
    return every(v, t => {
      if (!g.live() || v.wait || m.some(p => !p || sim.b.any(SHAPES[p.s]))) { stop = 0; return; } stop ||= t; if (t < stop + 2.5) return; stop = 0;
      g.fx.text(g.W / 2, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); g.snap(sim.b.str());
    });
  },
  bot(b) {
    const sim = new BlockSim(b.seed); let m = [], next = 2, want = null, bad = 0;
    return {
      on(_, d) { if (d.m) m = d.m; if (d.ok !== undefined && want) { sim.lay(want.p, want.r, want.c); want = null; b.score(sim.score); b.snap(sim.b.str()); } if (d.no !== undefined) want = null; },
      tick(t) { if (t < next || !b.live() || want) return; next = t + 3.4 - b.level * 1.7 + b.rng(); const x = bestMove(sim.b, m, b.rng, 1 - b.level); if (!x) { if (++bad > 1) { sim.reset(); bad = 0; b.snap(sim.b.str()); } return; } bad = 0; want = { p: m[x.slot], r: x.r, c: x.c }; b.send({ k: want.p.k }); },
    };
  },
};
