import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { BlockView, RareSim, SHAPES } from './blocks.js';
import { spark, pelt } from './blocs.js';
import { bestMove } from '../core/pieces.js';
import { rng, mix, clamp, ease, lerp, inRect, sac } from '../core/util.js';
import { chord } from '../core/audio.js';

/* ---------- Passe-passe ----------
 * Des poignées de trois pièces tournent autour de la table : on en pose une, le reste va au voisin.
 * Une grosse bombe tourne avec elles : la poser rapporte, la garder trop longtemps coûte six pierres. */
const DOUBLE = 15, POT = 30, NINE = SHAPES.findIndex(s => s.n === 9);
const wire = h => h.map(p => p && { s: p.s, col: p.col, x: p.x, end: p.end });
/** Le paquet d'un joueur : ses pièces à lui, mais la famille de formes du jour pour tous. */
const packet = (sim, seed, id) => { const src = new RareSim(mix(seed, 700 + id)); src.fam = sim.fam; let k = 1; return () => src.deal(k++); };
/** La bombe entre dans une main, à la place d'un vide ou d'une pièce. */
const plant = (h, end, not = -1) => { let i = h.findIndex(p => !p); if (i < 0 || i === not) i = [1, 0, 2].find(j => j !== not); h[i] = { s: NINE, col: 9, x: { k: 'feu', at: 4 }, end }; };
/** Retire des mains la bombe qui a fini sa mèche. */
const blown = (q, t) => { let hit = false; for (const h of q) h.forEach((p, i) => { if (p?.end && t >= p.end) { h[i] = null; hit = true; } }); if (hit) for (let i = q.length - 1; i >= 0; i--) if (!q[i].some(Boolean)) q.splice(i, 1); return hit; };
export const passe = {
  id: 'passe', name: 'Passe-passe', rule: 'Pose une pièce, le reste de ta main part chez ton voisin. Gare à la bombe.', secs: 80, mini: [8, 8], trio: true, aim: true,
  how: 'Tu poses une pièce de ta main et le reste part chez ton voisin : garde la bonne, refile la mauvaise. La grosse bombe noire tourne avec les pièces. La poser prend neuf cases et rapporte trente points ; si elle saute dans ta main, tu reçois six pierres. Les quinze dernières secondes comptent double.',
  /** L'arbitre confie la bombe à celui qui mène. */
  server(s) { const at = [10, 28, 45, 62].map(t => t + s.rng() * 4), r = s.rng; let i = 0; return { on() { }, tick(t) { if (t < at[i]) return; i++; const l = s.alive().sort((p, q) => s.score[q] - s.score[p]); if (l.length) s.to(l[0], { pot: +(t + 10 + r() * 8).toFixed(2) }); } }; },
  client(g) {
    const sim = new RareSim(g.seed), deal = packet(sim, g.seed, g.id), q = [deal(), deal()], none = [null, null, null]; let idle = 0, stop = 0, beat = 0, rush = false;
    const next = (k = 1) => { const l = g.ids, i = l.indexOf(g.id); for (let j = 1; j < l.length; j++) { const id = l[(i + j * k + l.length * j) % l.length]; if (!g.outs.includes(id)) return id; } return g.id; };
    const fresh = h => { const now = performance.now(); h?.forEach((p, i) => { if (p) p.born = now + 60 + i * 50; }); };
    /** Ce qui reste d'une main part chez le voisin. */
    const give = h => { if (!h.some(Boolean)) return q.push(deal()); const to = next(); if (to === g.id) return q.push(h); g.to(to, { h: wire(h) }); const e = g.foeAt(to); h.forEach((p, j) => { if (!p) return; const o = v.slot(j); g.fx.fly(o.x + o.w / 2, o.y + o.h / 2, e.x, e.y, p.col, p.end ? 5 : 2, 18); }); g.sfx('pass', { vol: .5 }); };
    const v = new BlockView(g, {
      sim, head: 24, tray: () => q[0] ?? none, ask(i, r, c) {
        const h = q.shift(), p = h[i], pot = p.end ? POT * sim.k : 0; h[i] = null; v.wait = null; const res = sim.lay(p, r, c), m = v.mid(res.put); v.show(res); for (const e of res.rare) spark(g, v, e, 4); if (pot) { sim.score += pot; chord(4, 4, .8); g.buzz('heavy'); g.fx.text(m.x, m.y - 32, 'Bombe posée', { size: 24, color: COL[1] }); }
        g.score(sim.score); g.gain(res.gain + pot, m.x, m.y); g.snap(sim.b.str()); give(h); fresh(q[0]);
      },
      over(c) {
        const s = 9; for (let i = 1; i < q.length; i++) for (let j = 0; j < 3; j++) { c.fillStyle = q[i][j] ? q[i][j].end ? T.ink : COL[q[i][j].col] : T.cell; c.fillRect(v.x + v.cell * 8 - (q.length - i) * (3 * s + 9) + j * s + 9, v.y - 20, s - 1.5, s - 1.5); }
        if (sim.fam && g.t() < 3) text(c, sim.fam[0], v.x, v.y - 15, 14, T.sub, { w: 600, al: 'left' }); if (!q.length && g.live()) { const o = v.hub, w = g.name(next(-1)); v.side ? [w, 'choisit', 'pour toi'].forEach((s, i) => text(c, s, o.x, o.y + (i - 1) * 23, 17, T.sub, { max: v.sw })) : text(c, `${w} choisit pour toi`, o.x, o.y, 17, T.sub, { max: g.W - 40 }); }
      },
    });
    v.mark = (c, i) => { const p = q[0]?.[i]; if (!p?.end || !g.live()) return; const o = v.slot(i), left = p.end - g.t(), u = performance.now() / 1000 * (left < 3 ? 7 : left < 6 ? 4 : 2) % 1, z = v.mini * (3.5 + u); c.globalAlpha = 1 - u; c.strokeStyle = COL[1]; c.lineWidth = 3; rrect(c, o.x + (o.w - z) / 2, o.y + (o.h - z) / 2, z, z, z * .16); c.stroke(); c.globalAlpha = 1; };
    v.on = (f, d) => {
      if (d.a) return pelt(g, v, sim, d.a, f); if (d.out) { const e = g.foeAt(f); g.fx.ring(e.x, e.y, 50, 1); g.fx.text(e.x, e.y + 40, 'Boum', { size: 22, color: COL[1] }); g.sfx('boom', { vol: .35 }); return; }
      if (d.pot) { if (!q.length) q.push([null, null, null]); plant(q[0], d.pot, v.drag?.i); fresh(q[0]); const o = v.hub; g.fx.text(o.x, v.side ? o.y : v.ty - 12, 'La bombe est chez toi', { size: 22, color: COL[1], dur: 1.4 }); g.sfx('warn'); g.buzz('twice'); return; }
      if (!d.h) return; const pot = d.h.some(p => p?.end); if (!q.length) { fresh(d.h); g.buzz(pot ? 'twice' : 'tick'); } if (pot) g.sfx('warn', { vol: .5 }); q.push(d.h); g.sfx('swish', { vol: q.length > 1 ? .25 : .6 });
    };
    const draw = v.draw; v.draw = function (c, dt, t) {
      const to = next(); g.side = to === g.id ? '' : (rush ? 'Double, ' : '') + 'tu passes à ' + g.name(to); if (!rush) g.side = g.side.replace('tu', 'Tu');
      if (!rush && t > g.secs - DOUBLE && g.live()) { rush = true; sim.k = 2; g.fx.text(v.x + v.cell * 4, v.y + v.cell * 4, 'Tout compte double', { size: 30, dur: 1.6 }); g.sfx('go', { vol: .5 }); g.buzz('twice'); }
      if (g.live()) {
        const p = q.flat().find(p => p?.end); if (p) { const left = p.end - t, k = Math.floor(t * (left < 3 ? 6 : left < 6 ? 3 : 1.5)); if (k !== beat) { beat = k; g.sfx('tick', { vol: .5, rate: left < 3 ? 1.5 : 1.1 }); } }
        if (blown(q, t)) { v.cancel(); const o = v.hub, l = sim.stones(6, g.rng); v.land(l); g.fx.burst(o.x, o.y, 1, 26, 420, 13); g.fx.ring(o.x, o.y, 150, 1); g.fx.text(v.x + v.cell * 4, v.y + v.cell * 4, 'Boum', { size: 52, color: COL[1], dur: 1.3 }); g.fx.shake(22); g.sfx('boom'); g.buzz('fall'); g.snap(sim.b.str()); g.cast({ out: 1 }); }
      }
      if (g.live() && !v.drag && performance.now() > v.frozen) {
        if (!q.length) { idle ||= t; if (t > idle + 4.5) { q.push(deal()); fresh(q[0]); idle = 0; } } else idle = 0;
        if (q[0] && !q[0].some(p => p && sim.b.any(SHAPES[p.s]))) { stop ||= t; if (t > stop + .5) { stop = 0; if (q[0].some(p => p?.end)) { give(q.shift()); fresh(q[0]); } else { g.fx.text(v.x + v.cell * 4, v.y + v.cell * 4, 'Bloqué', { size: 38, dur: 1.6 }); v.wreck(sim.reset()); g.snap(sim.b.str()); } } } else stop = 0;
      }
      draw.call(v, c);
    };
    return v;
  },
  bot(b) {
    const sim = new RareSim(b.seed), deal = packet(sim, b.seed, b.id), q = [deal(), deal()]; let at = 1.2 + b.rng(), idle = 0, k = b.id;
    const next = () => { const l = b.ids, i = l.indexOf(b.id), f = b.foes(); for (let j = 1; j < l.length; j++) if (f.includes(l[(i + j) % l.length])) return l[(i + j) % l.length]; return b.id; }, give = h => { if (!h.some(Boolean)) return q.push(deal()); const to = next(); to === b.id ? q.push(h) : b.to(to, { h: wire(h) }); };
    return {
      on(_, d) { if (d.h) q.push(d.h); if (d.a) { sim.stones(d.a, b.rng); b.snap(sim.b.str()); } if (d.pot) { if (!q.length) q.push([null, null, null]); plant(q[0], d.pot); } },
      tick(t) {
        if (!b.live()) return; if (t > b.secs - DOUBLE) sim.k = 2; if (blown(q, t)) { sim.stones(6, b.rng); b.snap(sim.b.str()); b.cast({ out: 1 }); }
        if (t < at) return; if (!q.length) { idle ||= t; if (t > idle + 4.5) { q.push(deal()); idle = 0; } return; } idle = 0; at = t + 3 - b.level * 1.6 + b.rng(); const m = bestMove(sim.b, q[0], b.rng, 1 - b.level, f => f.cells.some(i => sim.x.has(i)) ? 20 * b.level : 0); if (!m) { if (q[0].some(p => p?.end)) { give(q.shift()); return; } sim.reset(); at = t + 3; b.snap(sim.b.str()); return; }
        const h = q.shift(), p = h[m.slot], l = b.foes(); h[m.slot] = null; const res = sim.lay(p, m.r, m.c); if (p.end) sim.score += POT * sim.k; for (const e of res.rare) if (e.k === 'choc' && l.length) b.to(l[k++ % l.length], { a: 4 }); b.score(sim.score); b.snap(sim.b.str()); give(h);
      },
    };
  },
};

/* ---------- Fusion ---------- */
const FN = 4, spot = (d, l, k) => d === 0 ? k * FN + l : d === 2 ? (FN - 1 - k) * FN + l : d === 3 ? l * FN + k : l * FN + FN - 1 - k;
const tone = v => v < 0 ? 8 : [2, 5, 3, 7, 1, 4, 6][(Math.log2(v) - 1) % 7];
export class MergeSim {
  constructor(seed) { this.r = rng(mix(seed, 88)); this.a = Array(FN * FN).fill(null); this.score = 0; for (let i = 0; i < 4; i++) this.spawn(); }
  get free() { return [...this.a.keys()].filter(i => !this.a[i]); }
  spawn(v = this.r() < .82 ? 2 : 4) { const f = this.free; if (!f.length) return null; const i = f[this.r.int(f.length)]; return this.a[i] = { v, i, from: i, born: 1 }; }
  /** Essai à blanc : gain et cases libres. */
  peek(d) { let ok = false, gain = 0, n = 0; for (let l = 0; l < FN; l++) { let put = 0, last = 0; for (let k = 0; k < FN; k++) { const v = this.a[spot(d, l, k)]?.v; if (!v) continue; if (last === v && v > 0) { gain += v * 2; last = 0; ok = true; } else { if (put !== k) ok = true; put++; last = v; } } n += put; } return { ok, gain, free: FN * FN - n }; }
  move(d) {
    if (!this.peek(d).ok) return null; const out = { gain: 0, made: [], ghosts: [], gone: [] };
    for (let l = 0; l < FN; l++) { let put = 0, last = null; for (let k = 0; k < FN; k++) { const i = spot(d, l, k), e = this.a[i]; if (!e) continue; this.a[i] = null; e.from = i; e.born = 0; if (last && last.v === e.v && e.v > 0) { out.ghosts.push({ ...last }, { ...e, i: last.i }); last.v *= 2; out.gain += last.v; out.made.push(last); last = null; } else { const j = spot(d, l, put++); e.i = j; this.a[j] = e; last = e; } } }
    for (const m of out.made) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = m.i % FN + x, Y = (m.i / FN | 0) + y; if (X < 0 || Y < 0 || X >= FN || Y >= FN) continue; const j = Y * FN + X; if (this.a[j]?.v < 0) { this.a[j] = null; out.gone.push(j); } }
    this.score += out.gain; this.spawn(); return out;
  }
  get stuck() { return ![0, 1, 2, 3].some(d => this.peek(d).ok); }
  /** Bloqué : seuls les deux plus gros restent. */
  clear() { const keep = this.a.filter(Boolean).sort((p, q) => q.v - p.v).slice(0, 2), l = this.a.filter(e => e && !keep.includes(e)); this.a = this.a.map(e => keep.includes(e) ? e : null); this.spawn(2); this.spawn(2); return l; }
  /** Aperçu : un caractère par case, l'exposant du bloc, x pour une pierre. */
  str() { return this.a.map(e => !e ? 0 : e.v < 0 ? 'x' : Math.log2(e.v).toString(36)).join(''); }
  get top() { return Math.max(0, ...this.a.map(e => e?.v ?? 0)); }
}
const send = l => l.reduce((n, m) => n + (m.v >= 128 ? 2 : m.v >= 64 ? 1 : 0), 0);
/** Petite grille d'un autre joueur, chiffres compris, et son temps s'il en a un. */
function peek(c, m, x, y, s) {
  const q = s / FN, [a, f] = (m ?? '').split('|'); for (let i = 0; i < FN * FN; i++) { const v = a?.[i] ?? '0', X = x + i % FN * q, Y = y + (i / FN | 0) * q, n = v === 'x' ? -1 : 2 ** parseInt(v, 36), col = tone(n); c.fillStyle = v === '0' ? T.cell : COL[col]; rrect(c, X + .7, Y + .7, q - 1.4, q - 1.4, q * .16); c.fill(); if (v !== '0' && n > 0 && q > 13) text(c, String(n), X + q / 2, Y + q / 2 + .5, q * (n > 99 ? .42 : .54), col === 3 || col === 4 ? '#16181D' : '#fff', { w: 700 }); }
  if (f === undefined) return; c.fillStyle = T.cell; rrect(c, x, y + s + 2, s, 5, 2.5); c.fill(); c.fillStyle = +f < 30 ? COL[1] : T.ink; rrect(c, x, y + s + 2, s * f / 100, 5, 2.5); c.fill();
}
const fuse = { name: 'Fusion', mini: [FN, FN], peek };
export const fusion = {
  ...fuse, id: 'fusion', label: 'Pierres', rule: 'Glisse : deux blocs pareils n\'en font qu\'un. À 64, une pierre chez un autre.', secs: 75, aim: true,
  client: g => new Merge(g),
  bot(b) {
    const s = new MergeSim(b.seed); let at = 1, k = b.id;
    return {
      on(_, d) { if (d.a) { for (let i = 0; i < d.a; i++) s.spawn(-1); b.snap(s.str()); } },
      tick(t) {
        if (t < at || !b.live()) return; at = t + .95 - b.level * .5 + b.rng() * .25; if (s.stuck) { s.clear(); at = t + 2.5; b.snap(s.str()); return; }
        const r = s.move(think(s, b)); b.score(s.score); b.snap(s.str()); const n = send(r.made), f = b.foes(); if (n && f.length) b.to(f[k++ % f.length], { a: n });
      },
    };
  },
};
/** Le coup d'un robot : le meilleur, ou presque. */
const think = (s, b) => { const m = [0, 1, 2, 3].map(d => ({ d, ...s.peek(d) })).filter(e => e.ok); for (const e of m) e.w = e.gain + e.free * 6 + (e.d === 2 || e.d === 3 ? 7 : 0) + b.rng() * 40 * (1 - b.level); return m.sort((p, q) => q.w - p.w)[0].d; };

// Sprint : le premier bloc 256 gagne. Le score est le plus gros bloc ; la fraction départage.
const GOAL = 256, mark = s => s.top + Math.min(.45, s.score / 6000);
export const sprint = {
  ...fuse, id: 'fusion-sprint', label: 'Sprint', rule: 'Le premier qui fabrique un bloc 256 gagne.', secs: 150, referee: true,
  server(s) { let won = false; return { on(id, d) { if (won || !(d.v > 0)) return; s.set(id, d.v); if (d.v >= GOAL) { won = true; s.all({ win: id }); s.end(1.3); } } }; },
  client: g => new Sprint(g),
  bot(b) { const s = new MergeSim(b.seed); let at = 1; return { tick(t) { if (t < at || !b.live()) return; at = t + .86 - b.level * .46 + b.rng() * .22; if (s.stuck) { s.clear(); at = t + 2.5; } else { s.move(think(s, b)); b.send({ v: mark(s) }); } b.snap(s.str()); } }; },
};

// Sursis : une réserve de temps qui fond de plus en plus vite ; les fusions la remplissent, les grosses vident celle d'un autre.
const FULL = 16, melt = t => 1 + Math.max(0, t) / 42, back = l => l.reduce((n, m) => n + Math.log2(m.v) * .36, 0), bite = l => l.reduce((n, m) => n + (m.v >= 128 ? 4 : m.v >= 64 ? 2.6 : m.v >= 32 ? 1.6 : 0), 0);
export const sursis = {
  ...fuse, id: 'fusion-sursis', label: 'Sursis', rule: 'Ton temps fond, chaque fusion t\'en rend. À partir de 32, tu en prends à un autre.', secs: 180, last: true, aim: true, trio: true,
  client: g => new Reprieve(g),
  bot(b) {
    const s = new MergeSim(b.seed); let at = 1, f = FULL, old = 0, k = b.id, said = 0;
    return {
      on(_, d) { if (d.z) f -= d.z; },
      tick(t) {
        const dt = old ? t - old : 0; old = t; if (!b.live()) return; f -= dt * melt(t); if (f <= 0) return b.out(); const say = () => b.snap(s.str() + '|' + Math.round(f / FULL * 100)); if (t > said + .5) { said = t; say(); } if (t < at) return; at = t + .82 - b.level * .44 + b.rng() * .22;
        if (s.stuck) { s.clear(); at = t + 2.2; } else { const r = s.move(think(s, b)), z = bite(r.made), l = b.foes(); f = Math.min(FULL, f + back(r.made)); b.score(s.score); if (z && l.length) b.to(l[k++ % l.length], { z }); } say();
      },
    };
  },
};
class Merge {
  constructor(g) { this.g = g; this.s = new MergeSim(g.seed); this.sw = new Swipe(d => this.go(d), 18); this.t = 0; this.ghosts = []; this.pop = new Map(); this.stop = 0; this.layout(); this.show(); }
  show() { this.g.snap(this.s.str()); }
  points() { this.g.score(this.s.score); }
  layout() { const A = this.g.area, s = Math.min(A.w - 28, A.h - 20, 520); this.q = s / FN; this.x = (A.w - s) / 2; this.y = A.y + (A.h - s) * .4; this.side = !!this.g.bar; }
  /** Où s'affichent les gains : au-dessus de la grille, ou à sa droite en largeur. */
  get tip() { const x = this.x + this.q * FN; return this.side ? { x: x + Math.min(90, (this.g.W - x) / 2), y: this.y + this.q * 1.4 } : { x: this.g.W / 2, y: this.y - 18 }; }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up() { this.sw.up(); } key(e) { this.sw.key(e); } cancel() { this.sw.up(); }
  mid(i) { return { x: this.x + (i % FN + .5) * this.q, y: this.y + ((i / FN | 0) + .5) * this.q }; }
  go(d) {
    const g = this.g, now = performance.now(); if (now < this.stop) return; const r = this.s.move(d); if (!r) { g.sfx('tap', { rate: .7, vol: .4 }); this.nudge = { d, t: now }; return; }
    this.t = now; this.ghosts = r.ghosts; this.pop.clear(); for (const m of r.made) this.pop.set(m, now + 85); g.buzz(r.made.length ? 'click' : 'tick'); this.points(r); g.sfx('swish', { vol: .3, rate: 1.3 });
    if (r.made.length) { const top = r.made.reduce((a, m) => m.v > a.v ? m : a), p = this.mid(top.i), k = Math.log2(top.v); g.note(k - 1, { vol: .9, when: .06 }); if (top.v >= 32) { if (!this.quiet) g.gain(r.gain, this.side ? this.tip.x : p.x, this.side ? this.tip.y : this.y - (this.f === undefined ? 14 : 48), { size: 16 + k * 2.2, rise: 18 }); g.fx.burst(p.x, p.y, tone(top.v), 8 + k, 240, this.q * .1); g.fx.shake(k); } }
    for (const j of r.gone) { const p = this.mid(j); g.fx.burst(p.x, p.y, 8, 10, 230, this.q * .12); }
    this.hurt(r); this.check();
  }
  hurt(r) { const g = this.g, n = send(r.made), f = n && g.foe(); if (!n || f === null) return; const p = this.mid(r.made[0].i), e = g.foeAt(f); g.to(f, { a: n }); g.fx.fly(p.x, p.y, e.x, e.y, 8, n, 24); g.sfx('pass', { vol: .7 }); }
  check() { const g = this.g, now = performance.now(); if (this.s.stuck) { for (const e of this.s.clear()) { const p = this.mid(e.i); g.fx.fall(p.x - this.q / 2, p.y - this.q / 2, this.q * .94, tone(e.v), .15 + Math.random() * .15); } this.stop = now + 1700; g.fx.text(g.W / 2, this.y + this.q * 2, 'Bloqué', { size: 38, dur: 1.6 }); g.sfx('crash'); g.buzz('fall'); g.fx.shake(12); } this.show(); }
  on(_, d) { if (!d.a) return; const g = this.g; for (let i = 0; i < d.a; i++) { const e = this.s.spawn(-1); if (e) { const p = this.mid(e.i); this.pop.set(e, performance.now()); g.fx.ring(p.x, p.y, this.q * .7, 8); } } g.sfx('hit'); g.buzz('heavy'); g.fx.shake(8); this.check(); }
  tile(c, x, y, v, k) {
    const q = this.q * k, col = tone(v), n = this.q; if (v < 0) return block(c, x - n / 2, y - n / 2, n, 8, k); c.fillStyle = COL[col]; rrect(c, x - q / 2 + 4 * k, y - q / 2 + 4 * k, q - 8 * k, q - 8 * k, n * .14 * k); c.fill();
    text(c, String(v), x, y + 2, n * (v > 999 ? .3 : v > 99 ? .37 : .46) * k, col === 3 || col === 4 ? '#16181D' : '#fff', { w: 800 });
  }
  draw(c) {
    const { q, x: X, y: Y } = this, now = performance.now(), f = ease.out(clamp((now - this.t) / 95, 0, 1)), nd = this.nudge && now - this.nudge.t < 130 ? Math.sin((now - this.nudge.t) / 130 * 3.14) * 6 : 0, ox = nd * [0, 1, 0, -1][this.nudge?.d ?? 0], oy = nd * [-1, 0, 1, 0][this.nudge?.d ?? 0];
    c.fillStyle = T.panel; rrect(c, X - 7, Y - 7, q * FN + 14, q * FN + 14, 16); c.fill(); c.fillStyle = T.cell; for (let i = 0; i < FN * FN; i++) { rrect(c, X + i % FN * q + 4, Y + (i / FN | 0) * q + 4, q - 8, q - 8, q * .14); c.fill(); }
    const put = (e, k) => { const a = this.mid(e.from), b = this.mid(e.i); this.tile(c, lerp(a.x, b.x, f) + ox, lerp(a.y, b.y, f) + oy, e.v, k); }; if (f < 1) for (const e of this.ghosts) put(e, 1);
    for (const e of this.s.a) if (e) { const p = this.pop.get(e); if (p !== undefined && e.v > 0) { if (now < p) continue; put(e, 1 + Math.sin(clamp((now - p) / 170, 0, 1) * 3.14) * .13); } else put(e, p !== undefined ? ease.back(clamp((now - p) / 200, 0, 1)) : e.born ? ease.back(clamp((now - this.t - 70) / 170, 0, 1)) : 1); }
    if (now < this.stop) { c.fillStyle = COL[1]; const k = (this.stop - now) / 1700; rrect(c, X, Y + q * FN + 14, q * FN * k, 7, 3.5); c.fill(); }
  }
}
class Sprint extends Merge {
  get quiet() { return true; }
  points() { const g = this.g, v = mark(this.s); if (this.s.top > (this.best ?? 32)) { this.best = this.s.top; g.fx.text(this.tip.x, this.tip.y, String(this.best), { size: 40, dur: 1.2 }); g.sfx('done', { vol: .6 }); } g.send({ v }); }
  hurt() { }
  on(_, d) { if (d.win === undefined) return; const g = this.g; if (d.win === g.id) { chord(4, 8, .9); g.buzz('heavy'); g.fx.shake(14); } else g.sfx('hit'); g.fx.text(g.W / 2, this.y + this.q * 2, d.win === g.id ? '256' : g.name(d.win) + ' a son 256', { size: d.win === g.id ? 74 : 30, dur: 1.6 }); }
  draw(c) { super.draw(c); this.g.side = `Objectif ${GOAL}`; }
}
class Reprieve extends Merge {
  constructor(g) { super(g); this.f = this.seen = FULL; this.old = 0; this.said = 0; this.show(); }
  layout() { super.layout(); const A = this.g.area; this.y = Math.max(this.y, A.y + 48); if (this.y + this.q * FN > A.y + A.h) { this.q = (A.y + A.h - this.y - 6) / FN; this.x = (A.w - this.q * FN) / 2; } }
  show() { this.g.snap(this.s.str() + '|' + Math.round((this.f ?? FULL) / FULL * 100)); }
  points(r) { this.f = Math.min(FULL, this.f + back(r.made)); this.g.score(this.s.score); }
  hurt(r) { const g = this.g, z = bite(r.made), f = z && g.foe(); if (!z || f === null) return; const p = this.mid(r.made.reduce((a, m) => m.v > a.v ? m : a).i), e = g.foeAt(f); g.to(f, { z }); g.fx.fly(p.x, p.y, e.x, e.y, 1, Math.round(z * 2), 16); g.sfx('steal', { vol: .7 }); }
  on(_, d) { if (!d.z) return; const g = this.g; this.f -= d.z; g.sfx('hit'); g.buzz('heavy'); g.fx.shake(9); g.fx.text(this.tip.x, this.side ? this.tip.y : this.y - 30, '\u2212' + d.z.toFixed(1).replace('.', ',') + ' s', { size: 32, color: COL[1] }); }
  draw(c) {
    const g = this.g, t = g.t(); if (g.live()) { this.f -= Math.min(.25, this.old ? t - this.old : 0) * melt(t); if (this.f <= 0) { this.f = 0; this.show(); g.out(); } else if (t > this.said + .5) { this.said = t; this.show(); } if (this.f < 4 && t > (this.rang ?? 0) + .5) { this.rang = t; g.sfx('warn', { vol: .4 }); g.buzz('click'); } } this.old = t;
    this.seen = lerp(this.seen, this.f, .22); super.draw(c); const w = this.q * FN, y = this.y - 34, hot = this.f < 4; c.fillStyle = T.cell; rrect(c, this.x, y, w, 16, 8); c.fill(); if (this.seen > .05) { c.fillStyle = hot ? COL[1] : COL[2]; rrect(c, this.x, y, w * this.seen / FULL, 16, 8); c.fill(); }
  }
}

/* ---------- Au pif ---------- */
const PIFS = 6, TOPN = 80, ASK = 1300, THINK = 8500;
/** Ce qu'on demande, et combien de temps ça passe. */
const PILES = {
  tas: { q: 'Combien de blocs ?', see: 1500 }, couleur: { q: 'Combien de cette couleur ?', see: 1700 }, defile: { q: 'Combien vont tomber ?', see: 3400 }, eclairs: { q: 'Trois éclairs. Combien en tout ?', see: 2700 }, partis: { q: 'Combien vont disparaître ?', see: 3200 }, geants: { q: 'Combien de blocs ?', see: 1400 },
};
/** Les places d'un tas sur une grille de W cases : en vrac, en anneau, en croix, en îlots ou en bande. */
const SPOTS = [() => 1, (x, y) => Math.abs(Math.hypot(x, y) - .33) < .14, (x, y) => Math.abs(x) < .17 || Math.abs(y) < .17, (x, y) => Math.abs(x) > .1 && Math.abs(y) > .1, (x, y) => Math.abs(x + y) < .33];
/** Un tas de blocs, le même pour tous. hot : ceux qu'il faut compter ; k : l'éclair où il paraît ; at, X : sa chute. */
export function heap(seed, k) {
  const r = rng(mix(seed, 5000 + k)), kind = sac(seed, ['tas', 'couleur', 'defile', 'eclairs', 'partis', 'couleur', 'geants', 'defile'], PIFS, 3)[k % PIFS], W = kind === 'geants' ? 6 : 9, ok = SPOTS[r.int(SPOTS.length)];
  const spots = [...Array(W * W).keys()].filter(i => kind !== 'tas' && kind !== 'couleur' || ok((i % W + .5) / W - .5, ((i / W | 0) + .5) / W - .5)), room = spots.length, tint = r.shuffle([1, 2, 3, 4, 5, 6, 7]), col = kind === 'couleur' ? tint[3] : 0;
  const n = Math.min(room, { tas: 14 + r.int(48), couleur: 26 + r.int(26), defile: 9 + r.int(27), eclairs: 12 + r.int(30), partis: 22 + r.int(22), geants: 7 + r.int(20) }[kind]), want = kind === 'couleur' ? Math.min(n - 4, 5 + r.int(17)) : kind === 'partis' ? 4 + r.int(Math.min(16, n - 10)) : n;
  return { kind, col, n: want, q: PILES[kind].q, see: PILES[kind].see, l: r.shuffle(spots).slice(0, n).map((c, i) => { const hot = i < want, a = r(), b = r(), z = r(), t = r.int(3); return { x: (c % W + .5 + (a - .5) * .22) / W, y: ((c / W | 0) + .5 + (b - .5) * .22) / W, s: (.56 + z * .3) / W, hot, k: t, at: (i + r()) / n, X: .06 + r() * .88, col: col ? hot ? col : tint[t] : tint[t] }; }) };
}
export const pif = {
  id: 'pif', name: 'Au pif', rule: 'Un tas de blocs passe en un éclair. Combien ? Le plus proche gagne.', secs: 0, referee: true, rounds: true,
  how: 'Six tas, et jamais la même question : tous les blocs, une seule couleur, ceux qui tombent, ceux qui disparaissent. Plus tu es proche, plus tu marques, et le compte exact rapporte deux points de plus. Si tu es sûr de toi, joue le quitte ou double : le plus proche double ses points, les autres en perdent trois. Le dernier tas compte double.',
  server(s) {
    let r = -1, g = {}, bet = {}, open = false, end = 0; const begin = () => { if (++r >= PIFS || !s.alive().length) return s.end(.2); g = {}; bet = {}; open = true; const at = Math.max(s.now(), s.at) + 250; end = at + ASK + heap(s.seed, r).see + THINK; s.all({ r, at }); };
    const show = () => { if (!open) return; open = false; const n = heap(s.seed, r).n, off = i => g[i] === undefined ? 999 : Math.abs(g[i] - n), pts = {}; for (const i of s.ids) pts[i] = off(i) > 900 ? 0 : s.ids.length - s.ids.filter(j => off(j) < off(i)).length + (off(i) ? 0 : 2); const best = Math.min(...s.ids.map(off)); for (const i of s.ids) { if (bet[i]) pts[i] = off(i) === best ? pts[i] * 2 : -3; if (r === PIFS - 1) pts[i] *= 2; } s.all({ rev: g, pts, n, bet }); s.after(1.5, () => { for (const i of s.ids) s.add(i, pts[i]); }); s.after(3.7, begin); };
    const all = () => open && s.alive().every(i => g[i] !== undefined) && s.after(.3, show);
    return { init: begin, lost: all, on(id, d) { if (!open || d.r !== r || g[id] !== undefined || !(d.v >= 0 && d.v <= 999)) return; g[id] = Math.round(d.v); if (d.x) bet[id] = 1; s.all({ in: id }); all(); }, tick() { if (open && s.now() > end + 700) show(); } };
  },
  client: g => new Guess(g),
  bot(b) { let r = -1, at = 1e15; return { on(_, d) { if (d.r !== undefined) { r = d.r; at = d.at + ASK + heap(b.seed, r).see + 1200 + b.rng() * 3000; } }, tick() { if (b.now() < at) return; at = 1e15; const n = heap(b.seed, r).n, e = (b.rng() + b.rng() + b.rng() - 1.5) * (.62 - b.level * .42); b.send({ r, v: Math.max(1, Math.round(n * (1 + e))), ...b.rng() < .1 + b.level * .25 && { x: 1 } }); } }; },
};
class Guess {
  constructor(g) { this.g = g; this.r = -1; this.v = 30; this.in = new Set(); }
  layout() {
    const A = this.g.area, b = A.y + A.h;
    if (this.g.bar) { // le tas à gauche, les commandes à droite
      const s = Math.min(A.h - 54, A.w * .54, 460), w = clamp(A.w - s - 56, 150, 340), l = (A.w - s - w - 32) / 2, X = l + s + 32, m = A.y + 40 + (A.h - 54) / 2; this.s = s; this.x = l; this.y = A.y + 40;
      this.ok = { x: X, y: m + 46, w, h: 58 }; this.bar = { x: X + 20, y: m + 4, w: w - 40 }; this.minus = { x: X, y: m - 88, w: 60, h: 56 }; this.plus = { x: X + w - 60, y: m - 88, w: 60, h: 56 }; this.dare = { x: X + 66, y: m - 88, w: w - 132, h: 56 }; return;
    }
    const s = Math.min(A.w - 24, A.h - 214, 420); this.s = s; this.x = (A.w - s) / 2; this.y = A.y + 34; this.ok = { x: 22, y: b - 60, w: A.w - 44, h: 56 }; this.bar = { x: 40, y: b - 96, w: A.w - 80 }; this.minus = { x: 22, y: b - 168, w: 56, h: 52 }; this.plus = { x: A.w - 78, y: b - 168, w: 56, h: 52 }; this.dare = { x: A.w / 2 - 84, y: b - 168, w: 168, h: 52 };
  }
  on(_, d) {
    const g = this.g; if (d.r !== undefined) { Object.assign(this, { r: d.r, at: d.at, h: heap(g.seed, d.r), v: 30, sent: false, sure: false, rev: null, in: new Set(), seen: false }); this.layout(); g.side = d.r === PIFS - 1 ? 'Dernier tas, ×2' : `${d.r + 1} sur ${PIFS}`; } if (d.in !== undefined) { this.in.add(d.in); if (d.in !== g.id) g.sfx('tick', { vol: .6 }); }
    if (d.rev) { Object.assign(this, { rev: d.rev, pts: d.pts, bet: d.bet, rt: performance.now(), told: false, cnt: 0 }); this.grip = null; g.sfx('swish'); }
  }
  get st() { const e = this.g.now() - this.at; return this.rev ? 'rev' : e < ASK ? 'ask' : e < ASK + this.h.see ? 'see' : 'play'; }
  set(v) { v = clamp(Math.round(v), 1, TOPN); if (v !== this.v) { this.v = v; this.g.buzz('tick'); this.g.sfx('tick', { vol: .25, rate: .8 + v / TOPN }); } }
  lock() { if (this.sent) return; this.sent = true; this.grip = null; const g = this.g; g.send({ r: this.r, v: this.v, ...this.sure && { x: 1 } }); g.sfx('place'); g.buzz('heavy'); }
  down(p) { if (this.r < 0 || this.st !== 'play' || this.sent) return; if (inRect(p, this.ok)) return this.lock(); if (inRect(p, this.dare, 4)) { this.sure = !this.sure; this.g.sfx(this.sure ? 'flag' : 'tap'); this.g.buzz('click'); return; } if (inRect(p, this.minus, 8)) return this.set(this.v - 1); if (inRect(p, this.plus, 8)) return this.set(this.v + 1); if (p.y > this.bar.y - 34 && p.x > this.bar.x - 30) { this.grip = p.id; this.move(p); } }
  move(p) { if (this.grip === p.id && !this.sent) this.set(1 + (p.x - this.bar.x) / this.bar.w * (TOPN - 1)); } up() { this.grip = null; } cancel() { this.grip = null; }
  key(e) { if (this.st !== 'play') return; if (e.key === 'ArrowLeft') this.set(this.v - 1); if (e.key === 'ArrowRight') this.set(this.v + 1); if (e.key === 'Enter') this.lock(); }
  pile(c, a, up = 1e9) { const { s, x, y, h } = this; let k = 0; for (const e of h.l) { const on = e.hot && k++ < up; block(c, x + (e.x - e.s / 2) * s, y + (e.y - e.s / 2) * s, e.s * s, e.col, 1, on ? 1 : a); } }
  /** Le passage : d'un coup, en pluie, en trois éclairs, ou avant et après. u : de 0 à 1. */
  pass(c, u) {
    const { s, x, y, h } = this; if (h.kind === 'defile') { c.save(); rrect(c, x - 6, y - 6, s + 12, s + 12, 14); c.clip(); for (const e of h.l) { const f = (u * 1.24 - e.at) / .24; if (f > 0 && f < 1) block(c, x + (e.X - .035) * s, y + (f * 1.14 - .1) * s, s * .07, e.col); } c.restore(); return; }
    if (h.kind === 'eclairs') { const k = Math.floor(u * 3), f = u * 3 - k; if (k !== this.beat) { this.beat = k; this.g.sfx('pop', { rate: 1 + k * .12 }); } if (f < .55) for (const e of h.l) if (e.k === k) block(c, x + (e.x - e.s / 2) * s, y + (e.y - e.s / 2) * s, e.s * s, e.col); return; }
    if (h.kind === 'partis') { if (u > .5 && this.beat !== 9) { this.beat = 9; this.g.sfx('swish'); } for (const e of h.l) { const k = e.hot ? 1 - ease.io(clamp((u - .46) / .07, 0, 1)) : 1; block(c, x + (e.x - e.s / 2) * s, y + (e.y - e.s / 2) * s, e.s * s, e.col, k); } return; }
    this.pile(c, 1);
  }
  draw(c) {
    const g = this.g; if (this.r < 0) return; const { s, x, y, h, st, bar } = this, now = performance.now(), W = 2 * x + s, mid = bar.x + bar.w / 2; c.fillStyle = T.panel; rrect(c, x - 6, y - 6, s + 12, s + 12, 14); c.fill();
    const q = h.q; text(c, q, W / 2 - (h.col ? 16 : 0), y - 21, 18, T.ink, { w: 700 }); if (h.col) { const w = c.measureText(q).width; block(c, W / 2 + w / 2 - 8, y - 33, 24, h.col); }
    if (st === 'ask') { const k = clamp((g.now() - this.at) / ASK, 0, 1); if (h.col) block(c, W / 2 - 42, y + s / 2 - 42, 84, h.col, ease.back(k)); else if (h.kind === 'defile') { const f = k * 1.6 % 1, X0 = W / 2, Y0 = y + s / 2; for (const d of [-1, 0, 1]) block(c, X0 + d * 52 - 17, Y0 - 60 + ((f + d * .33 + 1) % 1) * 86, 34, [2, 1, 3][d + 1], ease.back(k)); } else if (h.kind === 'eclairs') for (const d of [0, 1, 2]) { c.fillStyle = COL[3]; const z = ease.back(clamp(k * 3 - d, 0, 1)); c.beginPath(); for (const [a, b] of [[.2, -1], [-.6, .15], [-.05, .15], [-.25, 1], [.6, -.2], [.05, -.2]]) c.lineTo(W / 2 + (d - 1) * 70 + a * 38 * z, y + s / 2 + b * 38 * z); c.fill(); } else if (h.kind === 'partis') for (const d of [-1, 0, 1]) block(c, W / 2 + d * 58 - 23, y + s / 2 - 23, 46, [2, 1, 3][d + 1], d ? 1 : Math.abs(Math.cos(k * 5)), 1); else text(c, '?', W / 2, y + s / 2, 96 * ease.back(k), T.ink, { w: 800 }); return; }
    if (st === 'see') { if (!this.seen) { this.seen = true; g.sfx('pop'); g.buzz('click'); } const u = clamp((g.now() - this.at - ASK) / h.see, 0, 1), k = 1 - u; this.pass(c, u); c.fillStyle = T.ink; rrect(c, x, y + s + 14, s * k, 7, 3.5); c.fill(); return; }
    const X = v => bar.x + (v - 1) / (TOPN - 1) * bar.w;
    if (st === 'play') {
      if (this.seen !== 2) { this.seen = 2; g.sfx('swish', { vol: .5 }); } if (g.live() && !this.sent && g.now() > this.at + ASK + h.see + THINK) this.lock(); if (this.pilot && !this.sent && g.now() > this.at + ASK + h.see + 1500) { this.v = Math.round(h.n * 1.1); this.sure = this.r % 2 === 1; this.lock(); } const left = clamp((this.at + ASK + h.see + THINK - g.now()) / THINK, 0, 1);
      text(c, String(this.v), W / 2, y + s * .46, s * .42, T.ink, { w: 800 }); if (left > .01 && !this.sent) { c.fillStyle = left < .3 ? COL[1] : T.ink; rrect(c, W / 2 - s * .3 * left, y + s * .78, s * .6 * left, 7, 3.5); c.fill(); }
      let i = 0; for (const id of g.ids) if (!g.outs.includes(id)) { const n = g.ids.length, on = this.in.has(id) || id === g.id && this.sent; block(c, W / 2 + (i++ - n / 2) * 34 + 4, y + s * .86, 26, SLOT[id], on ? 1 : .8, on ? 1 : .3); }
      c.globalAlpha = this.sent ? .35 : 1; for (const [b, m] of [[this.minus, 0], [this.plus, 1]]) { c.fillStyle = T.panel; rrect(c, b.x, b.y, b.w, b.h, 13); c.fill(); c.fillStyle = T.ink; const X0 = b.x + b.w / 2, Y0 = b.y + b.h / 2; c.fillRect(X0 - 10, Y0 - 2, 20, 4); if (m) c.fillRect(X0 - 2, Y0 - 10, 4, 20); }
      c.fillStyle = T.cell; rrect(c, bar.x - 8, bar.y - 5, bar.w + 16, 10, 5); c.fill(); block(c, X(this.v) - 17, bar.y - 17, 34, SLOT[g.id]); c.fillStyle = T.ink; rrect(c, this.ok.x, this.ok.y, this.ok.w, this.ok.h, 14); c.fill(); text(c, 'Valider', mid, this.ok.y + 29, 19, T.bg, { w: 700 }); c.globalAlpha = 1; const D = this.dare, wide = D.w > 130; if (this.sent && !this.sure) { if (wide) text(c, 'Réponse donnée', mid, this.minus.y + 26, 16, T.sub); return; } c.fillStyle = this.sure ? COL[1] : T.panel; rrect(c, D.x, D.y, D.w, D.h, 13); c.fill(); text(c, wide ? 'Quitte ou double' : '×2', D.x + D.w / 2, D.y + D.h / 2 + 1, wide ? 16 : 20, this.sure ? '#fff' : T.ink, { w: 700, max: D.w - 14 }); return;
    }
    // Révélation : le compte monte, puis chacun à sa place sur la règle
    const e = now - this.rt, k = ease.io(clamp((e - 250) / 1100, 0, 1)), n = Math.round(h.n * k); this.pile(c, .16, n); if (n > this.cnt) { this.cnt = n; if (n % 2) g.sfx('tick', { vol: .4, rate: .9 + n / 60 }); }
    const yy = this.ok.y - 34, z = 28, l = g.ids.filter(i => this.rev[i] !== undefined).sort((a, b) => this.rev[a] - this.rev[b]); c.fillStyle = T.cell; rrect(c, bar.x - 8, yy - 4, bar.w + 16, 8, 4); c.fill(); const nx = X(clamp(Math.max(1, n), 1, TOPN)); c.fillStyle = T.ink; rrect(c, nx - 26, yy + 12, 52, 34, 9); c.fill(); c.fillRect(nx - 2, yy - 12, 4, 26); text(c, String(n), nx, yy + 30, 21, T.bg, { w: 800 });
    let old = -1e9, up = 0; const top = {}; for (const id of l) { const px = X(clamp(this.rev[id], 1, TOPN)); up = px - old < z + 3 ? up + 1 : 0; old = up ? old : px; const f = ease.back(clamp(e / 260, 0, 1)), Y = top[id] = yy - 24 - up * (z + 16); block(c, px - z / 2, Y - z / 2 + 6, z, SLOT[id], f); if (this.bet?.[id] && f > .5) { c.fillStyle = COL[1]; rrect(c, px + z / 2 - 9, Y - z / 2 + 13, 22, 16, 5); c.fill(); text(c, '×2', px + z / 2 + 2, Y - z / 2 + 21.5, 11, '#fff', { w: 800 }); } text(c, String(this.rev[id]), px, Y - z / 2 - 3, 13, T.ink, { w: 700 }); }
    if (e > 1450 && !this.told) { this.told = true; const me = this.pts[g.id] ?? 0, best = Math.max(...Object.values(this.pts)); const paid = l.filter(id => this.pts[id]), step = Math.min(56, bar.w / paid.length); for (const [i, id] of paid.entries()) g.gain(this.pts[id], mid + (i - (paid.length - 1) / 2) * step, Math.min(...Object.values(top)) - 30, { size: id === g.id ? 36 : 24, color: g.color(id) }); if (this.rev[g.id] === h.n) { g.fx.text(W / 2, y + s / 2, 'Pile', { size: 54, dur: 1.4 }); chord(3, 6, .9); g.buzz('heavy'); } else if (me < 0) { g.sfx('bad'); g.buzz('fall'); g.fx.shake(9); } else if (me === best) { chord(2, 4, .9); g.buzz('heavy'); } else g.sfx('hit', { vol: .4 }); }
  }
}
