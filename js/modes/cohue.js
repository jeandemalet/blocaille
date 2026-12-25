import { T, COL, SLOT, rrect, text } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { o as O, q as Q } from '../core/art.js';
import { PAL, fine } from './arena.js';

/* ---------- Cohue ----------
 * Une foule court toute seule. On la glisse à gauche ou à droite pour choisir ses portes, éviter les scies et prendre les passants.
 * Même parcours pour tous, au même instant : seule la taille de la foule change, et avec elle la meilleure porte. */
const HW = 4.2, TILE = 4, SECS = 70, CAP = 130, V0 = 8.6, AC = .058, TAU = Math.PI * 2, GAP = HW * 2 + 1.7;
const run = t => t <= 0 ? 0 : V0 * t + AC * t * t / 2, speed = t => V0 + AC * Math.max(0, t), when = s => (Math.sqrt(V0 * V0 + 2 * AC * s) - V0) / AC, beat = t => lerp(1.8, 1.12, clamp(t / 60, 0, 1));
const nice = v => v < 12 ? Math.max(1, Math.round(v)) : v < 60 ? Math.round(v) : Math.round(v / 5) * 5;
/** Ce que rend une porte à une foule de n. */
const pass = (n, [k, a, b]) => k === '+' ? n + a * (b ?? 1) : k === 'x' ? n * a : k === '-' ? Math.max(1, n - a) : k === '/' ? Math.max(1, Math.ceil(n / a)) : n;
const good = k => k === '+' || k === 'x', label = ([k, a, b]) => k === '+' ? '+' + a + (b ? '×' + b : '') : k === 'x' ? '×' + a : k === '-' ? '−' + a : k === '/' ? '÷' + a : '';
const wide = n => .3 + .27 * Math.sqrt(Math.min(n, CAP)), slot = (x, n) => clamp(Math.floor((x + HW) / (2 * HW) * n), 0, n - 1), mid = (i, n) => -HW + (i + .5) * 2 * HW / n;

/** Le parcours, écrit au fur et à mesure pour une foule qui choisirait toujours bien. Même graine, même parcours. */
class Route {
  constructor(seed) { this.r = rng(mix(seed, 8100)); this.l = []; this.s = 20; this.par = 5; this.k = 0; this.holes = new Map(); this.end = run(SECS - 1.3); this.bag = []; }
  until(s) { while (this.s < s && this.s < this.end) this.more(); }
  add(o) { o.i = this.l.length; o.par = this.par; this.l.push(o); return o; }
  gens(s, x, n) { const v = Math.max(1, Math.round(this.par / 32)), r = this.r, bow = r.range(-.5, .5); for (let i = 0; i < n; i++) this.add({ k: 'gens', s: s + i * .85, x: clamp(x + bow * i, -HW + .5, HW - .5), v, p: r() * 6 }); this.par += v * n * .7; }
  gate(t) {
    const r = this.r, P = this.par, tie = () => r.range(.66, 1.4), sum = v => { if (t < 22 || v < 9 || r() < .45) return ['+', nice(v)]; const b = r.pick([2, 3, 4, 5, 6]), a = Math.max(2, Math.round(v / b)); return a > 25 ? ['+', nice(v)] : ['+', a, b]; }; let o;
    if (P < 14) { const m = r() < .5 ? 3 : 2; o = [['x', m], ['+', nice(P * (m - 1) * tie() + 1)]]; }
    else if (P < 75) o = r() < .7 ? [['x', 2], sum(P * tie())] : [sum(P * .8), ['+', nice(P * .8 * tie())]];
    else if (P < 260) { const a = P * r.range(.16, .36); o = r() < .25 ? [['x', 2], sum(P * tie())] : [sum(a), ['+', nice(a * tie())]]; if (t > 14 && r() < .4) o.push(r() < .5 ? ['/', 2] : ['-', nice(P * .4)]); }
    else o = r() < .6 ? [['/', 2], ['-', nice(P * .5 * tie())]] : [['/', 3], ['-', nice(P * .6 * tie())], ['/', 2]];
    if (t > 11 && t < SECS - 7 && this.k % 8 === 6) o = [['!'], sum(Math.max(4, P * .22))];
    r.shuffle(o); this.add({ k: 'porte', s: this.s, o }); this.par = Math.min(700, Math.max(...o.map(e => pass(P, e))) * .96);
  }
  more() {
    const r = this.r, t = when(this.s), v = speed(t), gap = v * beat(t), s = this.s, k = this.k++; if (k % 2 === 0) this.gate(t);
    else {
      if (!this.bag.length) this.bag = r.shuffle(['scie', 'barre', 'trou', 'bande', 'bande', ...(t > 28 ? ['scies', 'bande'] : ['gens'])]); const m = k === 1 ? 'gens' : this.bag.pop();
      if (m === 'gens') this.gens(s - 1.5, r.range(-2.6, 2.6), 6);
      else if (m === 'scie') this.add({ k: 'scie', s, a: HW - .7, w: r.range(1.5, 2.1), p: r() * TAU, r: 1.1 });
      else if (m === 'scies') { const p = r() * TAU, w = r.range(1.3, 1.8); for (const e of [-1, 1]) this.add({ k: 'scie', s: s + e * 1.7, a: HW - .7, w, p: p + (e > 0 ? 2.2 : 0), r: 1 }); }
      else if (m === 'barre') this.add({ k: 'barre', s, x: r.pick([-1, 1]) * r.range(1.1, 1.7), w: r.pick([-1, 1]) * r.range(2.4, 3.3), p: r() * TAU, r: 2.7 });
      else if (m === 'trou') { const e = r.pick([-1, 1]), c = r.range(-.7, .5), a = Math.round(s / TILE), n = t > 25 && r() < .6 ? 2 : 1; for (let i = 0; i < n; i++) { const q = i ? -e : e, at = a + i * 2; this.holes.set(at, q > 0 ? [c, HW] : [-HW, -c]); this.add({ k: 'trou', s: (at + .5) * TILE, x0: q > 0 ? c : -HW, x1: q > 0 ? HW : -c }); } if (n > 1) this.s += TILE; }
      else { // deux bandes : laquelle est la plus petite ? ou une seule, à contourner
        const E = Math.max(3, this.par * r.range(.24, .42)); if (r() < .6 && t > 9) { const f = r.range(1.25, 1.9), x = r.pick([-1, 1]) * 2.1; this.add({ k: 'bande', s, x, n: nice(E * .7) }); this.add({ k: 'bande', s, x: -x, n: nice(E * .7 * f) }); this.par -= E * .5; } else this.add({ k: 'bande', s, x: r.pick([-1.9, 0, 1.9]), n: nice(E) });
      }
      if (m !== 'bande') this.par *= .95;
    }
    if (k > 1 && r() < .45) this.gens(s + gap * .42, r.range(-3, 3), 3 + r.int(3)); this.s += gap;
  }
}
const sawX = (o, t) => o.a * Math.sin(o.w * t + o.p);

/** Une foule : mêmes règles pour le pouce et pour les robots. */
class Herd {
  constructor(route, cap = CAP) { Object.assign(this, { K: route, cap, t: 0, s: 0, x: 0, to: 0, n: 5, l: [], ev: [], from: 0, raids: [], off: 0, paid: new Map(), got: new Set() }); this.fit(); }
  get w() { return this.n / Math.max(1, this.l.length); }
  /** Reprise en cours de manche, avec la foule que l'hôte connaît. */
  leap(t, n) { this.t = t; this.s = run(t); this.K.until(this.s + 90); while (this.K.l[this.from] && this.K.l[this.from].s < this.s) this.from++; this.n = n; this.l = []; this.fit(); }
  fit() { const m = Math.min(this.cap, Math.ceil(this.n - .001)); while (this.l.length > m) this.l.pop(); while (this.l.length < m) { const a = Math.random() * TAU, d = Math.random() * .6; this.l.push({ x: this.x + Math.cos(a) * d, z: Math.sin(a) * d, j: this.t }); } }
  lose(v) { this.n -= v; if (this.n < .5) { this.n = 0; this.l = []; this.off = this.t + 1.5; this.raids = []; this.ev.push(['vide']); } }
  to_(t, dt = 1 / 60) { while (this.t < t - 1e-6) this.step(Math.min(t - this.t, dt)); }
  step(dt) {
    const K = this.K, old = this.s; this.t += dt; const t = this.t, s = this.s = run(t); K.until(s + 95); while (K.l[this.from] && K.l[this.from].s < s - 9) this.from++;
    if (this.off) { if (t < this.off) return; this.off = 0; this.x = this.to = 0; let par = 5; for (const o of K.l) { if (o.s > s) break; par = o.par; } this.n = Math.max(4, Math.round(par * .16)); this.fit(); this.ev.push(['retour']); }
    const go = 15 * dt; this.to = clamp(this.to, -HW + .5, HW - .5); this.x += clamp(this.to - this.x, -go, go); const e = Math.min(1, dt * 10), P = this.l;
    for (let i = 0; i < P.length; i++) { const p = P[i], q = i * 2.39996, r = .27 * Math.sqrt(i + .3); p.x += (clamp(this.x + Math.cos(q) * r, -HW + .2, HW - .2) - p.x) * e; p.z += (Math.sin(q) * r - p.z) * e; }
    const R = wide(P.length);
    for (let i = this.from; i < K.l.length; i++) {
      const o = K.l[i], d = o.s - s; if (d > 7) break; if (o.k === 'porte') { if (old < o.s && s >= o.s) { const j = slot(this.x, o.o.length), g = o.o[j], was = this.n; this.n = Math.min(999, pass(this.n, g)); this.fit(); this.ev.push(['porte', o, j, Math.round(this.n) - Math.round(was)]); } }
      else if (o.k === 'gens') { if (Math.abs(d) < R + .3 && !this.got.has(o) && Math.hypot(o.x - this.x, d) < R + .35) { this.got.add(o); this.n = Math.min(999, this.n + o.v); this.fit(); this.ev.push(['gens', o]); } }
      else if (o.k === 'bande') this.clash(o, dt, R); else if (Math.abs(d) < 4.5) this.trap(o, t);
      if (this.off) return;
    }
    for (const o of this.raids) { this.clash(o, dt, R); if (this.off) return; } if (this.raids.length && this.raids[0].s < s - 9) this.raids.shift();
  }
  clash(o, dt, R) {
    let e = this.paid.get(o); const d = Math.abs(o.s - this.s), r = wide(o.n) * .9, dx = Math.abs(o.x - this.x); if (d < R + r && Math.hypot(d, dx) < R + r) { if (!e) this.paid.set(o, e = { v: 0, to: 0 }); e.to = Math.max(e.to, o.n * clamp((R + r - dx) / Math.min(R, r) / 1.5, .1, 1)); }
    if (!e || e.v >= e.to) return; const v = Math.min(e.to - e.v, o.n * dt / .3, this.n); e.v += v; const was = this.l.length; this.lose(v); if (this.off) return; const m = Math.min(this.cap, Math.ceil(this.n - .001)), out = []; if (m < was) { this.l.sort((a, b) => b.z - a.z); out.push(...this.l.splice(0, was - m)); } this.ev.push(['choc', out, o]);
  }
  trap(o, t) {
    const w = this.w, out = []; let q = 0, c = 0, s = 0; if (o.k === 'scie') q = sawX(o, t); else if (o.k === 'barre') { c = Math.cos(o.w * t + o.p); s = Math.sin(o.w * t + o.p); }
    this.l = this.l.filter(p => { const z = this.s + p.z - o.s; let hit; if (o.k === 'scie') hit = Math.hypot(p.x - q, z) < o.r + .12; else if (o.k === 'barre') { const x = p.x - o.x; hit = Math.abs(x * c + z * s) < o.r && Math.abs(z * c - x * s) < .36; } else hit = Math.abs(z) < TILE / 2 - .15 && p.x > o.x0 + .12 && p.x < o.x1 - .12; if (hit) out.push(p); return !hit; });
    if (out.length) { this.ev.push([o.k === 'trou' ? 'tombe' : 'coupe', out]); this.lose(w * out.length); if (!this.off) this.fit(); }
  }
}

/** Le pouce d'un robot : la prochaine rangée, puis la meilleure place. */
function think(h, level, r) {
  const K = h.K, far = speed(h.t) * 1.9, R = wide(h.l.length); let row = null; const gens = []; for (const o of h.raids) if (o.s > h.s - 1 && o.s < h.s + far) row = o; for (let i = h.from; i < K.l.length; i++) { const o = K.l[i]; if (o.s < h.s - (o.k === 'trou' ? 2.4 : o.k === 'porte' ? 0 : 1.2)) continue; if (o.s > h.s + far) break; if (o.k === 'gens') { if (!h.got.has(o)) gens.push(o); } else { row ??= o; break; } }
  if (gens.length && (!row || gens[0].s < row.s - 5)) return gens[0].x; if (!row) return h.to;
  if (row.k === 'porte') { let best = 0, top = -1e9; row.o.forEach((g, i) => { const v = (g[0] === '!' ? h.n * 1.18 : pass(h.n, g)) * (1 + (r() - .5) * (1 - level) * 1.5); if (v > top) { top = v; best = i; } }); return mid(best, row.o.length) + (r() - .5) * .8; }
  if (r() > .55 + level * .45) return h.to; const T1 = when(Math.max(h.s, row.s)), near = K.l.filter(o => Math.abs(o.s - row.s) < 3 && o.k !== 'gens' && o.k !== 'porte'); if (h.raids.includes(row)) near.push(row); let best = h.to, low = 1e9;
  for (let x = -3.7; x <= 3.71; x += .74) { let c = Math.abs(x - h.x) * .02 + r() * (1 - level) * .4; for (const o of near) { if (o.k === 'bande') c += clamp((R + wide(o.n) * .9 - Math.abs(o.x - x)) / 1.5, 0, 1) * o.n / h.n * 3; else if (o.k === 'trou') c += clamp((Math.min(x + R, o.x1) - Math.max(x - R * .6, o.x0)) / R, 0, 2); else if (o.k === 'scie') c += clamp((R + o.r - Math.abs(sawX(o, T1) - x)) / R, 0, 1); else c += clamp((R * .7 + o.r - Math.abs(o.x - x)) / R, 0, 1.5); } if (c < low) { low = c; best = x; } } return best;
}

const film = () => { let v = null, was = 1e9; return [8, (c, t) => {
  if (t < was) { v?.close(); const none = () => { }; v = new Cohue({ id: 1, ids: [0, 1, 2], others: [], outs: [], scores: {}, seed: 14, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, foes: () => [], foe: () => null, name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.me.leap(6, 16); v.ai = rng(4); } was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 6);
}]; };

export const cohue = {
  id: 'cohue', name: 'Cohue', secs: SECS, trio: true, cat: 'arenes', rule: 'Glisse ta foule vers les bonnes portes. La plus grande foule à l\'arrivée gagne.',
  how: 'Ta foule court toute seule, glisse le doigt pour la déplacer. Chaque porte change son nombre : ×2 ou +30, le meilleur choix dépend de ta taille. Ramasse les passants, évite les scies et les trous, passe du côté de la plus petite bande. La porte violette lance une bande sur un adversaire.',
  art: Q(1.500, 2, 10, 'L', 1.4) + Q(12.500, 2, 10, 'R', 1.4) + '<path d="M4.300 7H8.700M6.500 4.800V9.200M15.900 5.400L19.100 8.600M19.100 5.400L15.900 8.600" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>' + O(12, 16, 2.2, 'K') + O(7.500, 19.500, 2.2, 'K') + O(16.500, 19.500, 2.2, 'K'), demo: film(),
  server: () => ({}),
  client: g => new Cohue(g),
  bot(b) {
    const h = new Herd(new Route(b.seed), 60); let said = 0, next = 0; const foe = () => { const l = b.foes(); return l.length ? l[Math.floor(b.rng() * l.length)] : null; };
    return {
      on(_, d) { if (d?.raid) raid(h, d.raid, d.w); },
      tick(t) { if (t <= 0 || !b.live()) return; if (t > next) { next = t + .12 + (1 - b.level) * .25; h.to = think(h, b.level, b.rng); } h.to_(Math.min(t, SECS), 1 / 30); for (const e of h.ev) if (e[0] === 'porte' && e[1].o[e[2]][0] === '!') { const f = foe(); if (f !== null) b.to(f, { raid: 1, w: b.id }); } h.ev.length = 0; if (t - said > .1) { said = t; b.score(Math.round(h.n)); b.cast([+t.toFixed(2), +h.x.toFixed(2), Math.round(h.n)]); } },
    };
  },
};
/** Une bande lancée par un adversaire : droit devant, à un peu plus d'une seconde et demie. */
const raid = (h, _, w) => { if (h.off || h.t > SECS - 2) return null; const o = { k: 'bande', s: h.s + speed(h.t) * 1.75, x: clamp(h.x, -2.6, 2.6), n: Math.max(2, Math.round(h.n * .3)), w, at: h.t }; h.raids.push(o); return o; };

const FOE = () => rgb(T.dark ? '#7F8794' : '#3B404B'), FREE = () => rgb(T.dark ? '#B9C0CC' : '#9AA2AE'), STEEL = rgb('#C3C9D2'), YES = 5, NO = 1, HIT = 6;
class Cohue {
  constructor(g) { this.g = g; this.me = new Herd(new Route(g.seed)); this.sc = new Scene(); this.sc.ground.mode = 3; this.gh = {}; this.bits = []; this.said = 0; this.cx = 0; this.tone = 0; this.back = 0; const t = g.t(); if (t > 1 && g.plays && !g.demo) this.me.leap(t, g.scores?.[g.id] || 5); }
  close() { this.sc.close(); }
  down(p) { this.p ??= { id: p.id, x: p.x, to: this.me.x }; } up(p) { if (!p || p.id === this.p?.id) this.p = null; } cancel() { this.p = null; }
  move(p) { const q = this.p; if (!q || p.id !== q.id) return; const k = 2 * HW / Math.min(this.g.W * .74, 430), v = q.to + (p.x - q.x) * k; this.me.to = clamp(v, -HW + .5, HW - .5); if (v !== this.me.to) { q.to = this.me.to; q.x = p.x; } }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1, q: -1, a: -1, d: 1 }[e.key]; if (d) this.me.to = clamp(this.me.to + d * 1.4, -HW + .5, HW - .5); }
  on(f, d) {
    if (Array.isArray(d)) { const G = this.gh[f] ??= { x: d[1], n: d[2], tx: d[1], l: [] }; G.tx = d[1]; G.n = d[2]; return; }
    if (d?.raid && this.g.plays) { const o = raid(this.me, 1, d.w); if (o) { const g = this.g; g.sfx('warn'); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .2, g.name(d.w) + ' attaque', { size: 26, color: COL[SLOT[d.w]] }); } }
  }
  tell(t) { const m = this.me, n = performance.now(); if (n - this.said < 90) return; this.said = n; this.g.score(Math.round(m.n)); this.g.cast([+t.toFixed(2), +m.x.toFixed(2), Math.round(m.n)]); }
  pop(p, col, fall) { if (this.bits.length > 90) return; this.bits.push({ x: p.x, y: fall ? 0 : .4, s: this.me.s + p.z, vx: (Math.random() - .5) * (fall ? .6 : 6), vy: fall ? .5 : 4 + Math.random() * 4, vs: fall ? speed(this.me.t) * .6 : (Math.random() - .3) * 7, col, fall, t: 0 }); }
  events() {
    const g = this.g, m = this.me, mine = PAL[SLOT[g.id]]; for (const [k, a, b, c] of m.ev) {
      if (k === 'porte') { const e = a.o[b]; this.kick = performance.now(); a.hit = b; if (e[0] === '!') { const f = g.foe(); if (f !== null) { g.to(f, { raid: 1, w: g.id }); g.fx.text(g.W / 2, g.area.y + g.area.h * .2, 'Bande lancée sur ' + g.name(f), { size: 22, color: COL[HIT] }); } g.sfx('steal'); g.buzz('heavy'); } else { const up = good(e[0]); if (up) { this.tone = Math.min(12, this.tone + 1); g.note(this.tone, { vol: .7 }); g.sfx('pop', { vol: .5 }); } else { this.tone = 0; g.sfx('bad', { vol: .6 }); } g.buzz(up ? 'click' : 'heavy'); g.gain(c, g.W / 2, g.area.y + g.area.h * .3, { size: 34 }); } }
      else if (k === 'gens') { const n = performance.now(); this.run = n - (this.ate ?? 0) < 500 ? Math.min(14, (this.run ?? 0) + 1) : 0; this.ate = n; g.note(this.run + 2, { vol: .4 }); g.buzz('tick'); }
      else if (k === 'choc') { for (const p of a) this.pop(p, mine); const n = performance.now(); if (n - (this.bang ?? 0) > 70) { this.bang = n; g.sfx('hit', { vol: .4, rate: .9 + Math.random() * .4 }); g.buzz('tick'); g.fx.shake(4); } for (let i = 0; i < 2; i++) this.pop({ x: b.x + (Math.random() - .5) * 2, z: b.s - m.s }, b.w === undefined ? FOE() : PAL[SLOT[b.w]]); }
      else if (k === 'coupe') { for (const p of a) this.pop(p, mine); g.sfx('slice', { vol: .5 }); g.buzz('click'); g.fx.shake(5); } else if (k === 'tombe') { for (const p of a) this.pop(p, mine, true); g.sfx('drop', { vol: .5 }); g.buzz('click'); }
      else if (k === 'vide') { this.tone = 0; g.sfx('crash'); g.buzz('fall'); g.fx.shake(18); g.fx.text(g.W / 2, g.H * .45, 'Plus personne', { size: 32 }); } else if (k === 'retour') g.sfx('join');
    } m.ev.length = 0;
  }
  person(x, z, col, t, y = 0, a = 1) { const u = Math.abs(Math.sin(t * 12)) * .14 + y; this.sc.put('box', x, u, z, .42, .56, .4, col, { b: .12, a }); this.sc.put('ball', x, u + .5, z, .37, .37, .37, tint(col, .5), { b: 0, a }); }
  band(o, s, t, col) { const e = this.me.paid.get(o), k = e ? Math.max(0, 1 - e.v / o.n) : 1, m = Math.round(Math.min(o.n, 70) * k); for (let i = 0; i < m; i++) { const q = i * 2.39996, r = .27 * Math.sqrt(i + .3), up = o.at !== undefined ? Math.max(0, .35 - (t - o.at)) * 16 : 0; this.person(o.x + Math.cos(q) * r, -(o.s - s + Math.sin(q) * r), col, t + i * .37, up); } return m; }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g; if (!g.demo) fine.feel(dt); const live = t > 0 && t < SECS && g.live();
    if (live) { if (this.ai) { if ((this.tick = (this.tick ?? 0) + 1) % 5 === 0) m.to = think(m, .95, this.ai); } if (g.plays) { m.to_(t); this.events(); this.tell(t); } else { m.t = t; m.s = run(t); m.K.until(m.s + 95); while (m.K.l[m.from] && m.K.l[m.from].s < m.s - 9) m.from++; } }
    const s = m.s, now = performance.now(), dark = T.dark, tall = W / H < 1, seen = !g.plays && !g.demo ? g.foes()[0] ?? g.others[0] : undefined, spy = seen !== undefined ? this.gh[seen] : null, mx = spy ? spy.x : m.x;
    this.back = lerp(this.back, wide(spy ? spy.n : m.n) * (tall ? 1.1 : .6), Math.min(1, dt * 2)); this.cx = lerp(this.cx, mx * .42, Math.min(1, dt * 7)); const fov = 1.05; sc.view(this.cx, 0, tall ? -5.2 : -3.6, (tall ? clamp(7.9 / (W / H), 14, 18.5) : 12) + this.back, tall ? .66 : .56, W, H, fov); sc.far = 92; sc.span = 19; sc.at = [0, 0, -9]; sc.bend = [.0016, Math.sin(s / 90) * .0011, -10]; sc.clear();
    this.floor(s, 0, true); const side = g.others.filter(i => i !== seen), tags = [], unit = .5 / Math.tan(fov / 2);
    side.forEach((id, i) => { const G = this.gh[id], X = (i % 2 ? -1 : 1) * GAP * (1 + (i >> 1)); if (i < 4) this.floor(s, X); if (!G) return; G.x = lerp(G.x, G.tx, Math.min(1, dt * 9)); if (i > 3) return; this.flock(G, X, dt, t, 46 / (1 + (i >> 1))); tags.push([id, X + G.x, G.n]); });
    const put = (...a) => sc.put(...a), signs = [], bands = [], K = m.K.l; for (let i = m.from; i < K.length; i++) {
      const o = K[i], z = o.s - s; if (z > 78) break; if (z < -7) continue; if (o.k === 'gens') { if (!m.got.has(o) && !spy) this.person(o.x, -z, FREE(), t * .5 + o.p); continue; }
      if (o.k === 'porte') { const n = o.o.length, w = 2 * HW / n; o.o.forEach((e, j) => { const col = PAL[e[0] === '!' ? HIT : good(e[0]) ? YES : NO], x = mid(j, n), off = o.hit !== undefined && o.hit !== j; if (o.hit === j) return; put('box', x, .15, -z, w - .34, 2.5, .12, col, { b: .03, a: off ? .25 : .62 }); put('box', x, 2.6, -z, w - .1, .26, .3, tint(col, -.12), { b: .06 }); signs.push([e, x, z, w]); }); for (let j = 0; j <= n; j++) put('box', -HW + j * w, 0, -z, .24, 2.86, .34, rgb(dark ? '#D5D9E0' : '#FFFFFF'), { b: .06 }); }
      else if (o.k === 'scie') { put('box', 0, .005, -z, HW * 2 - .5, .05, .26, rgb('#59606D'), { b: 0 }); const x = sawX(o, Math.max(0, t)), a = t * 11; put('cyl', x, .16, -z, o.r * 2, .14, o.r * 2, STEEL, { b: .03 }); for (let j = 0; j < 9; j++) { const q = a + j * TAU / 9; put('box', x + Math.cos(q) * o.r, .16, -z + Math.sin(q) * o.r, .42, .14, .42, STEEL, { b: .02, yaw: -q + .78 }); } put('cyl', x, .28, -z, .7, .16, .7, PAL[NO], { b: .04 }); }
      else if (o.k === 'barre') { const q = o.w * Math.max(0, t) + o.p; put('box', o.x, .22, -z, o.r * 2, .5, .5, PAL[NO], { b: .1, yaw: q, pat: 2 }); put('cyl', o.x, 0, -z, .95, 1.05, .95, STEEL, { b: .08 }); }
      else if (o.k === 'bande') { const n = this.band(o, s, t, FOE()); if (n) bands.push([o, z, n, dark ? '#7F8794' : '#3B404B']); }
    }
    for (const o of m.raids) { const z = o.s - s; if (z < -6) continue; const n = this.band(o, s, t, PAL[SLOT[o.w]]); if (n) bands.push([o, z, n, COL[SLOT[o.w]]]); }
    const F = run(SECS) - s; if (F < 80 && F > -8) { for (let i = 0; i < 12; i++) for (const j of [0, 1]) put('box', -HW + (i + .5) * HW / 6, .005, -F - j * .7, HW / 6, .04, .7, (i + j) % 2 ? [.12, .13, .15] : [1, 1, 1], { b: 0 }); for (const e of [-1, 1]) put('box', e * (HW + .1), 0, -F, .4, 5, .4, PAL[3], { b: .08 }); put('box', 0, 4.6, -F, HW * 2 + .8, .9, .4, PAL[3], { b: .1 }); }
    const col = PAL[SLOT[seen ?? g.id]], hop = Math.max(0, 1 - (now - (this.kick ?? 0)) / 260); if (spy) this.flock(spy, 0, dt, t, 120); else for (let i = 0; i < m.l.length; i++) { const p = m.l[i], y = Math.sin(clamp((m.t - p.j) / .28, 0, 1) * Math.PI) * .7 + Math.sin(hop * Math.PI) * .3; this.person(p.x, -p.z, i ? col : tint(col, -.12), t > 0 ? t + i * .37 : 0, y); }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.s += b.vs * dt; if (b.t > .9 || (!b.fall && b.y < 0)) return false; const z = -(b.s - s); if (b.fall) this.person(b.x, z, b.col, 0, b.y); else sc.put('box', b.x, b.y, z, .24, .24, .24, b.col, { b: .03, yaw: b.t * 9 }); return true; });
    if (!sc.render(c, this.q ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 });
    const A = g.area; if (!g.demo) { const y = A.y - (g.land ? 8 : 12), e = g.land ? 16 : 30, gr = c.createLinearGradient(0, y, 0, y + e); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, e); } const top = g.demo ? -99 : A.y + 14;
    for (const [e, x, z, w] of signs.sort((a, b) => b[2] - a[2])) { if (z < .3 || z > 62) continue; const p = sc.spot(x, 1.45, -z), u = p.k * unit; if (p.y < top) continue; if (e[0] === '!') { this.horde(c, p.x, p.y, u * .62); continue; } const q = label(e), k = Math.min(1.5, (w - .7) / (.62 * q.length)); text(c, q, p.x, p.y, u * k, '#FFFFFF', { w: 800 }); }
    if (g.demo) return; for (const [o, z, , b] of bands) { if (z < -.5 || z > 46) continue; const e = m.paid.get(o), n = Math.ceil(o.n - (e?.v ?? 0)); if (n < 1) continue; const p = sc.spot(o.x, 1.5 + wide(o.n) * .5, -z - wide(o.n) * .5); if (p.y > top) this.tag(c, String(n), p.x, p.y, clamp(p.k * unit * .62, 9, 22), b, dark ? '#16181D' : '#FFFFFF'); }
    for (const [id, x, n] of tags) { const p = sc.spot(x, 1.6 + wide(n) * .3, -wide(n) * .6); if (p.x > 14 && p.x < W - 14) this.tag(c, String(n), p.x, p.y, 13, COL[SLOT[id]]); }
    if (!m.off || spy) { const n = Math.round(spy ? spy.n : m.n), R = wide(Math.min(n, CAP)), p = sc.spot(mx, 0, R + .9); this.tag(c, String(n), p.x, Math.min(p.y + 12, A.y + A.h - 26), 26 + hop * 7, COL[SLOT[seen ?? g.id]]); }
    if (t > .2 && t < 3.4 && g.plays) text(c, 'Glisse pour déplacer ta foule', W / 2, A.y + A.h * .92, 18, T.ink, { w: 700, max: W - 30 });
  }
  /** La foule d'un autre, sur sa propre voie. */
  flock(G, X, dt, t, max) { const n = Math.min(Math.round(max), Math.ceil(G.n)), id = Object.keys(this.gh).find(i => this.gh[i] === G), col = PAL[SLOT[id]], e = Math.min(1, dt * 9); while (G.l.length > n) G.l.pop(); while (G.l.length < n) G.l.push({ x: G.x, z: 0 }); G.l.forEach((p, i) => { const q = i * 2.39996, r = .27 * Math.sqrt(i + .3); p.x += (clamp(G.x + Math.cos(q) * r, -HW + .2, HW - .2) - p.x) * e; p.z += (Math.sin(q) * r - p.z) * e; this.person(X + p.x, -p.z, col, t > 0 ? t + i * .37 : 0); }); }
  floor(s, X, own) {
    const sc = this.sc, D = T.dark, a = rgb(D ? '#343A45' : '#F6F7F9'), b = rgb(D ? '#2D323C' : '#E9ECF0'), rim = rgb(D ? '#4A515E' : '#C3C9D2'), far = own ? 84 : 60; for (let i = Math.floor((s - 9) / TILE); i * TILE - s < far; i++) {
      const z = -((i + .5) * TILE - s), h = own ? this.me.K.holes.get(i) : null, col = i & 1 ? a : b, slab = (x0, x1) => { if (x1 - x0 > .05) sc.put('box', X + (x0 + x1) / 2, -.52, z, x1 - x0, .5, TILE + .02, col, { b: 0 }); };
      if (h) { slab(-HW, h[0]); slab(h[1], HW); } else slab(-HW, HW); for (const e of [-1, 1]) if (!h || (e < 0 ? h[0] > -HW : h[1] < HW)) sc.put('box', X + e * (HW + .16), -.5, z, .32, .86, TILE + .02, rim, { b: .04 });
    }
  }
  tag(c, s, x, y, k, col, ink) { c.font = `800 ${k}px Lexend, sans-serif`; const w = c.measureText(s).width + k * .9, h = k * 1.45; c.fillStyle = col; rrect(c, x - w / 2, y - h / 2, w, h, h * .32); c.fill(); text(c, s, x, y + k * .04, k, ink ?? (col === COL[3] || col === COL[4] ? '#16181D' : '#FFFFFF'), { w: 800 }); }
  /** Le dessin de la porte violette : trois bonshommes qui foncent. */
  horde(c, x, y, u) { c.fillStyle = '#FFFFFF'; for (const [a, b, k] of [[-1, .25, .8], [1, .25, .8], [0, 0, 1.15]]) { c.beginPath(); c.arc(x + a * u, y + (b - .55) * u, .36 * u * k, 0, 7); c.fill(); rrect(c, x + a * u - .42 * u * k, y + (b - .12) * u, .84 * u * k, .95 * u * k, .3 * u * k); c.fill(); } }
}
