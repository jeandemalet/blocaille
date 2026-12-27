import { BlockView, blockBot, BlockSim, RareSim, Board, SHAPES } from './blocks.js';
import { T, COL, SLOT, block, text, rrect, BOMB, onColor } from '../core/theme.js';
import { chord } from '../core/audio.js';
import { bestMove, piece } from '../core/pieces.js';
import { rng, mix, clamp, ease, deck } from '../core/util.js';

const lerp = (a, b, k) => a + (b - a) * k;
const every = (v, f) => { const d = v.draw; v.draw = function (c, dt, t) { f(t, dt); d.call(v, c); }; return v; };
const middle = v => ({ x: v.x + v.cell * v.b.w / 2, y: v.y + v.cell * v.b.h / 2 });

/* ---------- Course ----------
 * Chacun sa grille, le même départ et les mêmes pièces pour tous. Un défi commun court toujours : le premier qui le réussit le prend. */
const row1 = e => e.rows.length, col1 = e => e.cols.length, far = l => l.some(v => v === 0 || v === 7), mid2 = l => l.some(v => v === 3 || v === 4);
/** Les défis : ce qu'il faut faire, et les cases allumées de son petit dessin de quatre sur quatre. */
const DARES = [
  ['Deux lignes d\'un coup', e => e.n > 1, '....####....####'], ['Une colonne', e => col1(e) > 0, '.#...#...#...#..'], ['Une ligne couchée', e => row1(e) > 0, '....####........'], ['Une ligne et une colonne', e => row1(e) && col1(e), '.#..####.#...#..'],
  ['Une ligne au bord', e => far(e.rows) || far(e.cols), '####............'], ['Une ligne au milieu', e => mid2(e.rows) || mid2(e.cols), '....####........'], ['Trois lignes à la suite', e => e.combo > 2, '#...##..###.####'], ['Un bloc rare', e => e.rare.length > 0, '.....#..........', 1],
  ['Deux colonnes d\'un coup', e => col1(e) > 1, '#.#.#.#.#.#.#.#.'], ['Quatre lignes à la suite', e => e.combo > 3, '#...##..###.####'],
];
const PRIME = [40, 50, 60, 70, 80, 90], RUSH = 15;
/** Les défis d'une manche, tirés au sac : deux faciles, puis de plus en plus durs. */
const dares = seed => { const l = deck(seed, DARES.length, 6, 7730).reverse(), hard = i => [0, 3, 6, 8, 9].includes(i) ? 1 : 0; return [...l.slice(0, 6).sort((a, b) => hard(a) - hard(b)), ...l.slice(6)]; };
export const course = {
  id: 'course', name: 'Course', rule: 'Pose tes pièces, finis des lignes. Un défi court pour tous : le premier le prend.', secs: 90, mini: [8, 8], aim: true, trio: true,
  how: 'Même départ et mêmes pièces pour tous, mais jamais les mêmes d\'une partie à l\'autre. Le défi du haut va au premier qui le réussit, et la prime monte. Les blocs noirs agissent quand leur ligne part : l\'étoile double les points, la bombe souffle autour, l\'éclair envoie quatre pierres à un autre. Les quinze dernières secondes comptent double.',
  server(s) {
    const l = dares(s.seed); let n = -1, open = false, next = 1.5, till = 0;
    return { on(id, d) { if (d.w !== n || !open) return; open = false; next = s.t() + 1.6; s.all({ won: id, n }); }, tick(t) { if (open && t > till) { open = false; next = t + .4; s.all({ won: -1, n }); } if (!open && t > next && t < s.secs - 5) { n++; open = true; till = t + 24; s.all({ n, k: l[n % l.length], v: PRIME[Math.min(n, 5)] }); } } };
  },
  client(g) {
    const sim = new RareSim(g.seed); let dare = null, taken = null, rush = false;
    const pts = () => { g.score(sim.score); g.snap(sim.b.str()); };
    const v = new BlockView(g, {
      sim, top: 40, placed(r) {
        const p = v.mid(r.put); g.gain(r.gain, p.x, p.y); pts(); for (const e of r.rare) spark(g, v, e, 4); if (dare && !dare.sent && DARES[dare.k][1](r)) { dare.sent = true; g.send({ w: dare.n }); }
      },
      stuck() { g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset(), 1.8); pts(); },
      over(c, now) {
        const h = 32, w = Math.min(v.cell * 8 + 12, 420), x = v.x + v.cell * 4 - w / 2, y = v.y - 6 - h - 7; if (taken) { const u = clamp((now - taken.t) / 160, 0, 1), id = taken.id; c.fillStyle = COL[SLOT[id]]; rrect(c, x + w * (1 - u) / 2, y, w * u, h, 10); c.fill(); if (u === 1) text(c, `${id === g.id ? 'À toi' : g.name(id)}  +${taken.v}`, x + w / 2, y + h / 2 + 1, 16, onColor(id), { w: 800, max: w - 20 }); if (now - taken.t > 1500) taken = null; return; }
        if (!dare) { if (sim.fam && g.t() < 2) { c.fillStyle = T.ink; rrect(c, x, y, w, h, 10); c.fill(); text(c, sim.fam[0], x + w / 2, y + h / 2 + 1, 16, T.bg, { w: 700 }); } return; } const k = ease.out(clamp((now - dare.t) / 260, 0, 1)), D = DARES[dare.k]; c.save(); c.globalAlpha = k; c.translate((1 - k) * 26, 0); c.fillStyle = T.panel; rrect(c, x, y, w, h, 10); c.fill(); const q = 5.5; for (let i = 0; i < 16; i++) { c.fillStyle = D[2][i] === '#' ? D[3] ? T.ink : COL[SLOT[g.id]] : T.cell; rrect(c, x + 6 + i % 4 * q, y + 5 + (i >> 2) * q, q - .8, q - .8, 1.2); c.fill(); } text(c, D[0], x + 36, y + h / 2 + 1, 15, T.ink, { w: 700, al: 'left', max: w - 100 }); text(c, '+' + dare.v * (rush ? 2 : 1), x + w - 10, y + h / 2 + 1, 17, T.ink, { w: 800, al: 'right' }); c.restore();
      },
    });
    v.on = (f, d) => {
      if (d.a) return pelt(g, v, sim, d.a, f); if (d.k !== undefined) { dare = { ...d, t: performance.now() }; g.sfx('join', { vol: .35 }); return; }
      if (d.won === undefined || dare?.n !== d.n) return; if (d.won < 0) { dare = null; return; } const val = dare.v * (rush ? 2 : 1); taken = { id: d.won, v: val, t: performance.now() }; dare = null; if (d.won === g.id) { sim.score += val; pts(); chord(5, 4, .8); g.buzz('heavy'); g.fx.ring(v.x + v.cell * 4, v.y - 24, 90, SLOT[g.id]); } else g.sfx('steal', { vol: .5 });
    };
    return every(v, t => { if (!rush && t > g.secs - RUSH && g.live()) { rush = true; sim.k = 2; g.side = 'Points doublés'; g.fx.text(middle(v).x, middle(v).y, 'Tout compte double', { size: 30, dur: 1.6 }); g.sfx('warn', { vol: .6 }); g.buzz('twice'); } });
  },
  bot(b) {
    const sim = new RareSim(b.seed); let dare = null, k = b.id; return blockBot(b, {
      sim, played(r) { for (const e of r.rare) if (e.k === 'choc') { const l = b.foes(); if (l.length) b.to(l[k++ % l.length], { a: 4 }); } if (dare && DARES[dare.k][1](r)) b.send({ w: dare.n }); }, tick(t) { if (t > b.secs - RUSH) sim.k = 2; }, bonus: f => { const e = f.n ? sim.guess(f) : null; return e ? (dare && DARES[dare.k][1](e) ? 60 : 0) * b.level + e.rare.length * 25 * b.level : 0; },
      on(f, d) { if (d.a) { sim.stones(d.a, b.rng); b.snap(sim.b.str()); } if (d.k !== undefined) dare = d; if (d.won !== undefined && dare?.n === d.n) { if (d.won === b.id) { sim.score += dare.v * sim.k; b.score(sim.score); } dare = null; } },
    });
  },
};
/** Un bloc rare vient de partir : son effet, et l'éclair qui vise un autre. */
const spark = (g, v, { k, i }, n) => {
  const p = v.at(i), x = p.x + v.cell / 2, y = p.y + v.cell / 2; if (k === 'or') { g.fx.text(x, y - 20, 'x2', { size: 34, color: COL[3] }); g.fx.burst(x, y, 3, 14, 280, 9); g.sfx('zap', { vol: .5, rate: 1.4 }); } if (k === 'feu') { g.fx.ring(x, y, v.cell * 2, 1); g.fx.burst(x, y, 1, 16, 340, 10); g.fx.shake(14); g.sfx('boom', { vol: .6 }); g.buzz('fall'); }
  if (k === 'choc') { const to = g.foe(); g.sfx('zap', { vol: .7 }); if (to != null) { g.to(to, { a: n }); const e = g.foeAt(to); g.fx.fly(x, y, e.x, e.y, 8, n); } }
};
/** Des pierres arrivent dans ma grille. */
const pelt = (g, v, sim, n, f) => { const l = sim.stones(n, g.rng); if (!l.length) return; v.land(l); const p = g.foeAt(f), m = v.mid(l); g.fx.fly(p.x, p.y, m.x, m.y, 8, n); g.sfx('hit'); g.fx.shake(4 + l.length); g.buzz('heavy'); g.snap(sim.b.str()); if (v.drag) { v.drag.to = null; v.aim(); } if (performance.now() > v.frozen) v.check(); };

/* ---------- Dans le noir ----------
 * Un dessin à retenir, puis la nuit. Chaque ligne pose chez un autre une pierre qu'il ne voit qu'un instant. */
export const noir = {
  id: 'noir', name: 'Dans le noir', rule: 'Les blocs posés disparaissent. Souviens-toi où ils sont.', secs: 80, mini: [8, 8], aim: true,
  how: 'Retiens le dessin de départ pendant le décompte : il s\'efface, mais il reste là. Poser sur un bloc caché coûte cinq points et montre la grille un instant. Chaque ligne envoie une pierre à un autre, qui ne la voit qu\'en la recevant. L\'œil montre tout pendant trois secondes, l\'éclair envoie quatre pierres.',
  client(g) {
    const sim = new RareSim(g.seed, { kinds: ['oeil', 'choc', 'oeil', 'or'], often: .55, max: 20 }); let lost = 0; const show = ms => v.seen.fill(performance.now() + ms), pts = () => { g.score(Math.max(0, sim.score - lost)); g.snap(sim.b.str()); };
    const v = new BlockView(g, {
      sim, dark: true, placed(r) {
        const p = v.mid(r.put); pts(); g.gain(r.gain, p.x, p.y); if (r.n) show(200); for (const e of r.rare) { if (e.k === 'oeil') { show(3000); g.sfx('zap', { vol: .5, rate: .8 }); const m = middle(v); g.fx.ring(m.x, m.y, v.cell * 5, 3); } else spark(g, v, e, 4); }
        if (r.n) { const to = g.foe(); if (to != null) { g.to(to, { a: Math.min(3, r.n) }); const e = g.foeAt(to); g.fx.fly(p.x, p.y, e.x, e.y, 8, r.n); } }
      },
      stuck() { g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); pts(); },
    });
    show(Math.max(0, -g.t()) * 1000 + 1200); v.on = (f, d) => { if (d.a) pelt(g, v, sim, d.a, f); };
    v.missed = () => { lost += 5; show(500); g.sfx('bad'); g.buzz('twice'); g.fx.shake(8); const m = middle(v); g.gain(-5, m.x, m.y, { color: COL[1], size: 34 }); pts(); };
    return v;
  },
  bot(b) { const sim = new RareSim(b.seed, { kinds: ['oeil', 'choc', 'oeil', 'or'], often: .55, max: 20 }); let k = b.id; return blockBot(b, { sim, pace: 1.35, played(r) { const l = b.foes(), n = Math.min(3, r.n) + r.rare.filter(e => e.k === 'choc').length * 4; if (n && l.length) b.to(l[k++ % l.length], { a: n }); }, on(f, d) { if (d.a) { sim.stones(d.a, b.rng); b.snap(sim.b.str()); } } }); },
};

/* ---------- Attaque ---------- */
/** Il n'en reste que deux d'une partie à trois ou plus : on accélère, les éliminés attendent moins. */
const duel = net => net.ids.length > 2 && net.foes().length < 2;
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
      if (t > next) { const hard = t > 90 || duel(net); next = t + (hard ? 4.5 : 7); q.push({ n: hard ? 5 : 3, at: t + 1.2 }); }
      let n = 0; while (q.length && q[0].at <= t) n += q.shift().n; if (!n) return; const l = sim.stones(n, net.rng); ui.land?.(l);
    },
  };
}
export const attaque = {
  id: 'attaque', name: 'Attaque', rule: 'Tes lignes envoient des pierres aux autres. Le dernier debout gagne.', secs: 150, mini: [8, 8], last: true, aim: true, trio: true,
  client(g) {
    const sim = new BlockSim(g.seed);
    const a = attack(g, sim, {
      foe: () => g.foe(), warn() { g.sfx('warn', { vol: .7 }); g.buzz('twice'); },
      sent(to, n, r) { const p = v.mid(r.put), e = g.foeAt(to); g.fx.fly(p.x, p.y, e.x, e.y, 8, n); g.sfx('pass', { vol: .7 }); },
      land(l) { v.land(l); g.sfx('hit'); g.fx.shake(4 + l.length); g.buzz('heavy'); g.snap(sim.b.str()); if (v.drag) { v.drag.to = null; v.aim(); } v.check(); },
    });
    const v = new BlockView(g, {
      sim, head: 22, placed(r) { g.score(sim.score); a.hit(r); g.snap(sim.b.str()); }, stuck() { g.out(); },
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
      if (t > next) { next = t + Math.max(4, 9 - t / 18) * (duel(net) ? .65 : 1); add(14); }
      for (const [i, b] of m) if (t >= b.end) {
        m.delete(i); const w = sim.b.w, r = i / w | 0, c = i % w, l = []; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (y >= 0 && x >= 0 && y < w && x < w) { l.push(y * w + x); m.delete(y * w + x); }
        ui.boom?.(i, sim.b.wipe(l)); lose(); if (!lives) return;
      }
    },
  };
}
export const bombes = {
  id: 'bombes', name: 'Bombes', rule: 'Une ligne sur la bombe avant zéro : elle part chez un autre.', secs: 150, mini: [8, 8], last: true, aim: true,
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
      stuck() { a.lose(); if (g.live()) { g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); a.clear(); v.wreck(sim.reset()); g.snap(sim.b.str()); } },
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
const big = n => n < 3 ? 9 : n === 3 ? 10 : 11, PRIZE = [0, 10, 25, 45, 70, 100, 130];
export const melee = {
  id: 'melee', name: 'Mêlée', rule: 'Une seule grille pour tous. Tu vois les pièces des autres arriver : double-les.', secs: 80, referee: true,
  server(s) {
    const b = new Board(big(s.ids.length));
    return { on(id, d) {
      if (!Array.isArray(d.p)) return; const [i, r, c] = d.p, sh = SHAPES[i]; if (!sh || !Number.isInteger(r) || !Number.isInteger(c)) return; if (!b.fits(sh, r, c)) return s.to(id, { no: 1 });
      const res = b.play(sh, r, c, SLOT[id]), gain = sh.n + PRIZE[Math.min(res.n, 6)]; s.add(id, gain); s.all({ p: d.p, w: id, g: gain });
    } };
  },
  client(g) {
    const b = new Board(big(g.ids.length)), r = rng(mix(g.seed, g.id)), tray = [piece(r), piece(r, s => s.n <= 3), piece(r)], eyes = new Map(); let swap = 0, said = 0, last = '';
    /** Ma pièce en main, montrée aux autres : où elle flotte, en cases, et où elle tomberait. */
    const show = () => {
      const now = performance.now(), d = g.live() ? v.drag : null; if (!d) { if (last) { last = ''; g.cast({ v: 0 }); } return; } if (now - said < 55) return;
      const h = v.held(), m = [d.pc.s, +((h.x - v.x) / v.cell).toFixed(2), +((h.y - v.y) / v.cell).toFixed(2), ...(d.to ? [d.to.r, d.to.c] : [])], s = m.join(); if (s === last && now - said < 600) return; said = now; last = s; g.cast({ v: m });
    };
    const v = new BlockView(g, { board: b, tray: () => tray, tint: SLOT[g.id], ask: (i, y, x) => g.send({ p: [tray[i].s, y, x] }), over(c) {
      const now = performance.now(), q = v.cell; for (const [id, e] of eyes) {
        if (now - e.t > 1600 || g.outs.includes(id)) { eyes.delete(id); continue; } const s = SHAPES[e.s], X = v.x + e.x * q, Y = v.y + e.y * q, col = SLOT[id];
        if (e.r !== undefined && b.fits(s, e.r, e.c)) for (const [a, k] of s.cells) { const x = v.x + (e.c + k) * q, y = v.y + (e.r + a) * q; c.globalAlpha = .3; c.fillStyle = COL[col]; rrect(c, x + 1.4, y + 1.4, q - 2.8, q - 2.8, q * .13); c.fill(); c.globalAlpha = 1; c.strokeStyle = COL[col]; c.lineWidth = 2; rrect(c, x + 2.4, y + 2.4, q - 4.8, q - 4.8, q * .11); c.stroke(); }
        for (const [a, k] of s.cells) block(c, X + k * q, Y + a * q, q, col, .9, .72); c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = T.panel; c.strokeText(g.name(id), X + s.w * q / 2, Y - 9); text(c, g.name(id), X + s.w * q / 2, Y - 9, 13, COL[col], { w: 700 });
      }
    } });
    v.on = (f, d) => {
      if (d.v !== undefined) { if (!d.v) { eyes.delete(f); return; } const [s, X, Y, r, c] = d.v; if (!SHAPES[s]) return; const e = eyes.get(f), n = { s, X, Y, r, c, t: performance.now() }; eyes.set(f, e?.s === s ? Object.assign(e, n) : { ...n, x: X, y: Y }); return; }
      if (d.no) { const w = v.wait; v.wait = null; g.sfx('bad'); g.buzz('twice'); if (w) g.fx.text(v.x + (w.c + 1) * v.cell, v.y + w.r * v.cell, 'Trop tard', { size: 22, color: COL[1] }); return; }
      if (!d.p) return; const [i, y, x] = d.p, mine = d.w === g.id; eyes.delete(d.w); const res = b.play(SHAPES[i], y, x, SLOT[d.w]); v.show(res, { mine });
      if (mine) { if (v.wait) tray[v.wait.i] = { ...piece(r), born: performance.now() }; v.wait = null; }
      if (mine || res.n) { const p = v.mid(res.put); g.gain(d.g, p.x, p.y, mine ? {} : { color: g.color(d.w), size: 24 }); } if (v.drag) { v.drag.to = null; v.aim(); }
    };
    return every(v, (t, dt) => {
      show(); for (const e of eyes.values()) { const k = Math.min(1, dt * 22); e.x += (e.X - e.x) * k; e.y += (e.Y - e.y) * k; }
      if (v.wait || v.drag || tray.some(p => b.any(SHAPES[p.s]))) { swap = 0; return; } swap ||= t; if (t < swap + .7) return;
      for (let i = 0; i < 3; i++) tray[i] = { ...piece(r, s => b.any(s)), born: performance.now() }; swap = 0; g.sfx('swish', { vol: .5 });
    });
  },
  bot(b) {
    const bd = new Board(big(b.ids.length)), r = b.rng, tray = [piece(r), piece(r), piece(r)]; let next = 1.5, m = null, from = 0, said = 0;
    return {
      on(_, d) { if (d.p) bd.play(SHAPES[d.p[0]], d.p[1], d.p[2], SLOT[d.w]); },
      /** Le robot aussi promène sa pièce avant de la poser : on peut la lui souffler. */
      tick(t) {
        if (!b.live()) return; const carry = 1.25 - b.level * .5;
        if (!m) { if (t < next - carry) return; m = bestMove(bd, tray, r, 1 - b.level); if (!m) { for (let i = 0; i < 3; i++) tray[i] = piece(r, s => bd.any(s)); next = t + carry + .8; return; } from = t; next = Math.max(next, t + carry); }
        const p = tray[m.slot], s = SHAPES[p.s]; if (!bd.fits(s, m.r, m.c)) { m = null; b.cast({ v: 0 }); next = t + carry + .5; return; }
        if (t < next) { if (t - said > .06) { said = t; const k = Math.min(1, (t - from) / (next - from) * 1.15), e = 1 - (1 - k) ** 2; b.cast({ v: [p.s, +lerp(bd.w * (m.slot + .5) / 3 - s.w / 2, m.c, e).toFixed(2), +lerp(bd.h + 1, m.r, e).toFixed(2), ...(k > .75 ? [m.r, m.c] : [])] }); } return; }
        b.send({ p: [p.s, m.r, m.c] }); tray[m.slot] = piece(r); m = null; next = t + 3.3 - b.level * 1.6 + r() * 1.2;
      },
    };
  },
};

/* ---------- Pioche : les mêmes pièces pour tout le monde, quatre à deux, cinq dès trois joueurs ---------- */
const heapOf = ids => ids.length < 3 ? 4 : 5;
export const pioche = {
  id: 'pioche', name: 'Pioche', rule: 'Les mêmes pièces pour tout le monde. Premier qui pose, premier servi.', secs: 85, mini: [8, 8], trio: true,
  server(s) {
    let k = 0; const mk = small => ({ k: k++, ...piece(s.rng, small ? x => x.n <= 4 : undefined), t: s.now() }), m = Array.from({ length: heapOf(s.ids) }, (_, i) => mk(i % 2 > 0)), say = () => s.all({ m });
    return {
      init: say, on(id, d) { const i = m.findIndex(p => p && p.k === d.k); if (i < 0) return s.to(id, { no: d.k }); const small = SHAPES[m[i].s].n <= 4; m[i] = null; s.to(id, { ok: d.k }); say(); s.after(.3, () => { m[i] = mk(i % 2 || !small); say(); }); },
      tick() { const now = s.now(); m.forEach((p, i) => { if (p && now - p.t > 14000) { m[i] = mk(true); say(); } }); },
    };
  },
  client(g) {
    const sim = new BlockSim(g.seed); let m = Array(heapOf(g.ids)).fill(null), stop = 0; const eyes = {};
    const v = new BlockView(g, { sim, slots: m.length, tray: () => m, ask: (i, r, c) => g.send({ k: m[i]?.k ?? -1 }) });
    v.picked = i => g.cast({ h: i });
    v.mark = (c, i, x, y) => { let n = 0; for (const id in eyes) if (eyes[id] === i) block(c, x - 8 + n++ * 18, y - 16, 16, SLOT[id]); };
    const stolen = () => { g.fx.text(v.hub.x, v.side ? v.hub.y : v.ty - 10, 'Raflé', { size: 30, color: COL[1] }); g.sfx('steal'); g.buzz('twice'); };
    v.on = (f, d) => {
      if (d.h !== undefined) { eyes[f] = d.h; return; }
      if (d.m) { const now = performance.now(); d.m.forEach((p, i) => { if (p) p.born = m[i]?.k === p.k ? m[i].born : now; }); const h = v.drag; if (h && d.m[h.i]?.k !== h.pc.k) { v.cancel(); stolen(); } m = d.m; return; }
      if (d.no !== undefined) { v.wait = null; stolen(); return; }
      if (d.ok !== undefined && v.wait) { const w = v.wait; v.wait = null; const res = sim.lay(w.pc, w.r, w.c), p = v.mid(res.put); v.show(res); g.score(sim.score); g.gain(res.gain, p.x, p.y); g.snap(sim.b.str()); }
    };
    return every(v, t => {
      if (!g.live() || v.wait || m.some(p => !p || sim.b.any(SHAPES[p.s]))) { stop = 0; return; } stop ||= t; if (t < stop + 2.5) return; stop = 0;
      g.fx.text(middle(v).x, middle(v).y, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); g.snap(sim.b.str());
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
