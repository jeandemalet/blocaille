import { T, COL, SLOT, text, sign } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q as Q, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { PAL, fine, turn } from './arena.js';

/* ---------- Raccourci ----------
 * Une route sur l'eau, pleine de méandres. On ramasse des planches ; dès qu'on quitte la route, elles se posent toutes seules sous les pieds.
 * Plus de planche : un dernier saut, puis l'eau. Les planches posées portent tout le monde pendant quelques secondes. */
const N = 1080, W = 2.5, SECS = 100, V = 11.5, TAU = Math.PI * 2, LAST = 8, UP = .8;
class Road {
  /** Des méandres : le cap ondule, et deux boucles voisines se frôlent. */
  constructor(seed) {
    const r = rng(mix(seed, 8810)), x = this.x = new Float32Array(N + 1), z = this.z = new Float32Array(N + 1), h = this.h = new Float32Array(N + 1); let way = r() < .5 ? 1 : -1, at = 18, len = 0, big = 0;
    for (let i = 0; i < N; i++) { if (i >= at + len) { at += len; if (i > N - 60) { big = 0; len = 999; } else { len = Math.round(r.range(58, 88)); big = way * r.range(1.72, 2.02); way = -way; } } h[i] = i < 18 ? 0 : big * Math.sin(Math.PI * (i - at) / len); x[i + 1] = x[i] + Math.cos(h[i]); z[i + 1] = z[i] + Math.sin(h[i]); } h[N] = h[N - 1];
    this.wood = []; for (let s = 14; s < N - 20; s += r.range(11, 17)) { const o = r.range(-1.5, 1.5), n = r.int(3) + 4, way = r.range(-.25, .25); for (let i = 0; i < n; i++) { const p = this.place(s + i * 1.15, clamp(o + way * i, -1.9, 1.9)); this.wood.push({ s: s + i * 1.15, x: p.x, z: p.z, h: p.h }); } } this.pads = []; for (let s = 60; s < N - 50; s += r.range(60, 105)) { const o = r.range(-1.2, 1.2); this.pads.push({ s, ...this.place(s, o) }); }
  }
  place(s, o = 0) { s = clamp(s, 0, N - .001); const i = s | 0, u = s - i, h = this.h[i]; return { x: lerp(this.x[i], this.x[i + 1], u) - Math.sin(h) * o, z: lerp(this.z[i], this.z[i + 1], u) + Math.cos(h) * o, h }; }
  /** Le bout de route le plus proche. Près de s d'abord, partout ensuite. */
  near(x, z, s, wide) { let b = -1, q = 1e9; const f = i => { const d = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2; if (d < q) { q = d; b = i; } }; for (let i = Math.max(0, (s | 0) - 5), e = Math.min(N, (s | 0) + 7); i <= e; i++) f(i); if (q > (W + .3) ** 2 && wide) for (let i = 0; i <= N; i++) f(i); return { s: b, d: Math.sqrt(q) }; }
}
/** Un coureur : mêmes règles pour le pouce et pour les robots. */
class Runner {
  constructor(K, o = 0) { const p = K.place(6, o); Object.assign(this, { K, t: 0, x: p.x, z: p.z, y: 0, dir: p.h, s: 6, to: 0, held: false, v: 0, n: 3, got: new Set(), on: true, air: 0, vy: 0, wet: 0, back: 6, hot: 0, done: 0, ev: [], laid: [], fresh: [], pull: 1, last: 0, stun: 0, hit: new Set() }); }
  lay(x, z, a, w, t) { this.laid.push({ x, z, a, w, t }); if (this.laid.length > 260) this.laid.shift(); }
  /** Quelque chose porte-t-il à cet endroit ? */
  plank(x, z) { for (let i = this.laid.length - 1; i >= 0; i--) { const p = this.laid[i]; if (this.t - p.t < LAST && (p.x - x) ** 2 + (p.z - z) ** 2 < 1.1) return p; } return null; }
  to_(t, dt = 1 / 60) { while (this.t < t - 1e-6) this.step(Math.min(t - this.t, dt)); }
  step(dt) {
    this.t += dt; const K = this.K; this.hot = Math.max(0, this.hot - dt); this.stun = Math.max(0, this.stun - dt);
    if (this.done) { this.v = lerp(this.v, 0, Math.min(1, dt * 1.4)); this.x += Math.cos(this.dir) * this.v * dt; this.z += Math.sin(this.dir) * this.v * dt; return; }
    if (this.wet) { this.y = Math.max(-1.6, this.y - 9 * dt); if (this.t < this.wet) return; this.wet = 0; const p = K.place(this.back); this.x = p.x; this.z = p.z; this.dir = K.h[Math.min(N, (this.back | 0) + 3)]; this.s = this.back; this.y = 0; this.v = 6; this.n = Math.max(this.n, 2); this.on = true; this.ev.push('repart'); return; }
    const top = V * (this.hot > 0 ? 1.5 : 1) * (this.on ? 1 : 1.1) * this.pull * (this.stun > 0 ? .55 : 1); this.v += (top - this.v) * Math.min(1, dt * 3.4); this.dir += this.to * (this.air ? 1.7 : 2.7) * dt;
    if (this.on) { const j = Math.min(N, (this.s | 0) + 4), a = turn(this.dir, Math.atan2(K.z[j] - this.z, K.x[j] - this.x)); if (Math.abs(a) < 1.5 || !this.held) this.dir += clamp(a * 5, -2.4, 2.4) * (this.held ? .55 * (1 - Math.abs(this.to)) : 1) * dt; }
    this.x += Math.cos(this.dir) * this.v * dt; this.z += Math.sin(this.dir) * this.v * dt; const q = K.near(this.x, this.z, this.s, !this.on || this.air), road = q.d < W + .25;
    if (this.air) { this.air += dt; this.vy -= 21 * dt; this.y += this.vy * dt; if (this.y > 0 || this.vy > 0) return; if (!road && !this.plank(this.x, this.z)) { this.air = 0; this.wet = this.t + 1.15; this.ev.push('plouf'); return; } this.y = 0; this.air = 0; this.ev.push('pose'); }
    if (road) { const gain = q.s - this.s; if (!this.on) { this.on = true; if (gain > 24) this.ev.push(['coupe', Math.round(gain)]); } this.s = q.s; this.back = clamp(q.s, 3, N - 5); for (const p of K.wood) if (Math.abs(p.s - this.s) < 3 && !this.got.has(p) && (p.x - this.x) ** 2 + (p.z - this.z) ** 2 < .95) { this.got.add(p); this.n++; this.ev.push('bois'); } for (const p of K.pads) if (Math.abs(p.s - this.s) < 3 && !this.hit.has(p) && (p.x - this.x) ** 2 + (p.z - this.z) ** 2 < 1.7) { this.hit.add(p); this.hot = .9; this.v = V * 1.6; this.ev.push('elan'); } if (this.s >= N - 9) { this.done = this.t; this.ev.push('fin'); } return; }
    this.on = false; if (this.plank(this.x, this.z)) return; if (this.n > 0) { this.n--; const x = this.x + Math.cos(this.dir) * .55, z = this.z + Math.sin(this.dir) * .55; this.lay(x, z, this.dir, this.id, this.t); this.fresh.push(x, z, this.dir); this.ev.push('planche'); if (!this.n) this.ev.push('vide'); return; }
    this.air = dt; this.vy = 6.4; this.ev.push('saute');
  }
  drop() { if (this.done || this.wet) return 0; const k = Math.min(3, this.n); this.n -= k; this.stun = .45; this.ev.push(['perd', k]); return k; }
}
/** Combien d'eau à traverser d'ici à là. */
const gap = (K, x, z, j) => { const X = K.x[j] - x, Z = K.z[j] - z, d = Math.hypot(X, Z), n = Math.ceil(d / 1.4); let w = 0; for (let i = 1; i < n; i++) { const a = x + X * i / n, b = z + Z * i / n; let on = false; for (let k = 0; k <= N && !on; k += 2) if ((K.x[k] - a) ** 2 + (K.z[k] - b) ** 2 < W * W) on = true; if (!on) w += d / n; } return [d, w]; };
/** Un robot : il suit la route, prend du bois, et coupe quand il en a assez. */
function think(m, level, r) {
  const K = m.K, s = m.s | 0; if (m.cut) { const j = m.cut, d = Math.hypot(K.x[j] - m.x, K.z[j] - m.z); if (d < 2.6 || m.on && m.s > j - 14 || m.wet) m.cut = 0; else return clamp(turn(m.dir, Math.atan2(K.z[j] - m.z, K.x[j] - m.x)) * 3, -1, 1); }
  if (m.on && !m.air && m.t > (m.look ?? 0)) { m.look = m.t + .28; let best = 0, top = 26 + (1 - level) * 26; for (let j = s + 24; j < Math.min(N - 4, s + 170); j += 5) { const flat = Math.hypot(K.x[j] - m.x, K.z[j] - m.z); if (flat > 44 || j - s - flat < top) continue; const [d, w] = gap(K, m.x, m.z, j), k = m.n * 1.02 + 2.5 - (1 - level) * 2; if (w < k && j - s - d - w * .4 > top) { top = j - s - d - w * .4; best = j; } } if (best && r() < .25 + level * .6) { m.cut = best; return 0; } }
  let x = K.x[Math.min(N, s + 5)], z = K.z[Math.min(N, s + 5)]; for (const p of K.wood) if (p.s > m.s + 1.5 && p.s < m.s + 7 && !m.got.has(p)) { x = p.x; z = p.z; break; } return clamp(turn(m.dir, Math.atan2(z - m.z, x - m.x)) * 2.6 + (r() - .5) * (1 - level) * .8, -1, 1);
}
const f1 = v => Math.round(v * 10) / 10, f2 = v => Math.round(v * 100) / 100, pack = (m, t) => { const a = [Math.round(t), f2(m.x), f2(m.z), f1(m.y), f2(m.dir), Math.round(m.s), m.wet ? 2 : m.done ? 3 : m.air ? 1 : 0, m.n, ...m.fresh.map(f1)]; m.fresh.length = 0; return a; };
const heard = (m, f, d, t) => { for (let i = 8; i + 2 < d.length; i += 3) m.lay(d[i], d[i + 1], d[i + 2], f, t); };
export const raccourci = {
  id: 'raccourci', name: 'Raccourci', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Ramasse des planches, puis coupe par l\'eau : elles se posent sous tes pieds.',
  how: 'Tu cours tout seul, le pouce dirige. Hors de la route, chaque pas pose une planche. Quand il n\'y en a plus, tu fais un dernier saut, puis tu tombes à l\'eau. Les planches restent quelques secondes, et tout le monde peut passer dessus.',
  art: L('M2.500 20H8C15 20 15 13.500 9 13.500S5 5 12 5H21.500', 'G', 4.2) + Q(12.6, 16.6, 3, 'O', .8) + Q(16, 13.4, 3, 'O', .8) + Q(18.6, 9.8, 3, 'O', .8),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f && !fin.has(id)) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 14000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Dash(g),
  bot(b) {
    const i = b.ids.indexOf(b.id), m = new Runner(new Road(b.seed), (i - (b.ids.length - 1) / 2) * 4 / b.ids.length); m.id = b.id; m.held = true; m.pull = .92 + b.level * .07; let next = 0, said = 0, end = false; return {
      on(f, d) { if (Array.isArray(d)) heard(m, f, d, m.t); else if (d?.h) m.drop(); },
      tick(t) { if (t <= 0 || !b.live()) return; if (t > next) { next = t + .05; m.to = think(m, b.level, b.rng); } m.to_(t, 1 / 30); if (!end && m.done) { end = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } m.ev.length = 0; if (t - said > .09) { said = t; if (!end) b.score(Math.floor(m.s / N * 1000)); b.cast(pack(m, b.now())); } },
    };
  },
};
raccourci.demo = (() => { let v = null, was = 1e9; return [9, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; v = new Dash({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 21, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.rob = rng(3); v.me.held = true; v.me.n = 9; v.me.t = 3.99; } if (t - was > .3) v.cam = null; was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 4); }]; })();

const TONE = [5, 3, 1, 6, 2, 7], WOOD = rgb('#C98F55'), PURE = [1, 1, 1], INK = [.09, .095, .115];
class Dash {
  constructor(g) { this.g = g; const i = g.ids.indexOf(g.id); this.K = new Road(g.seed); this.me = new Runner(this.K, (i - (g.ids.length - 1) / 2) * 4 / g.ids.length); this.me.id = g.id; this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.gh = {}; this.bits = []; this.said = 0; this.cam = null; this.bump = 0; this.run = 0; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0, m = this.me; m.t = t; m.s = n >= 1000 ? N - 9 : clamp(n / 1000 * N, 6, N - 12); const p = this.K.place(m.s); m.x = p.x; m.z = p.z; m.dir = p.h; m.back = m.s; if (n >= 1000) m.done = t; } }
  close() { this.sc.close(); }
  down(p) { if (this.p) return; this.p = { id: p.id, x: p.x }; this.me.held = true; } up(p) { if (!p || p.id === this.p?.id) this.cancel(); } cancel() { this.p = null; this.me.to = 0; this.me.held = false; }
  move(p) { const q = this.p; if (!q || q.id !== p.id) return; const R = 58; let d = p.x - q.x; if (Math.abs(d) > R) { q.x = p.x - Math.sign(d) * R; d = Math.sign(d) * R; } this.me.to = d / R; }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0 }[e.key]; if (d !== undefined) { this.me.to = d; this.me.held = d !== 0; } }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [] }; G.l.push(d); if (G.l.length > 14) G.l.shift(); heard(this.me, f, d, Math.max(0, g.t())); return; } if (d?.h !== undefined && g.plays) { this.me.drop(); this.me.dir += d.h * .35; }
    if (d?.p !== undefined) { const mine = d.p === g.id; g.fx.text(g.W / 2, g.area.y + g.area.h * (mine ? .34 : .16), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est arrivé', { size: mine ? 46 : 20, color: COL[SLOT[d.p]] }); if (mine) { chord(3, 6, 1); g.buzz('heavy'); } }
  }
  ghost(id, now) { const l = this.gh[id]?.l; if (!l?.length) return null; const t = now - 150; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.6); if (Math.hypot(b[1] - a[1], b[2] - a[2]) > 6) return b; return [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k), a[4] + turn(a[4], b[4]) * k, lerp(a[5], b[5], k), b[6], b[7]]; } return l[0]; }
  splash(x, y, z, n, col, k = 1) { for (let i = 0; i < n && this.bits.length < 110; i++) this.bits.push({ x, y, z, vx: (Math.random() - .5) * 7 * k, vy: 2 + Math.random() * 6 * k, vz: (Math.random() - .5) * 7 * k, col, t: 0, s: .12 + Math.random() * .16 }); }
  events() {
    const g = this.g, m = this.me, now = performance.now(), A = g.area; for (const e of m.ev) {
      if (e === 'bois') { this.run = now - (this.ate ?? 0) < 420 ? Math.min(12, this.run + 1) : 0; this.ate = now; g.note(this.run + 2, { vol: .5 }); g.buzz('tick'); } else if (e === 'planche') { g.sfx('place', { vol: .55, rate: 1.1 + Math.random() * .25 }); g.buzz('tick'); this.splash(m.x, .2, m.z, 1, this.water, .5); }
      else if (e === 'vide') g.sfx('warn', { vol: .5 }); else if (e === 'saute') { g.sfx('swish', { vol: .7 }); g.buzz('click'); } else if (e === 'pose') { g.sfx('drop', { vol: .5 }); g.buzz('click'); } else if (e === 'elan') { g.sfx('swish', { vol: .7, rate: 1.4 }); g.buzz('click'); }
      else if (e === 'plouf') { g.sfx('splash'); g.buzz('fall'); this.splash(m.x, .2, m.z, 26, this.water, 1.2); g.fx.text(g.W / 2, A.y + A.h * .3, 'À l\'eau', { size: 38 }); } else if (e === 'repart') { g.sfx('join', { vol: .6 }); this.cam = null; }
      else if (e === 'fin') { g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); for (const c of [1, 3, 5]) this.splash(m.x, 1.5, m.z, 14, PAL[c], 1.6); }
      else if (e[0] === 'coupe') { chord(2, 5, .8); g.buzz('heavy'); g.fx.text(g.W / 2, A.y + A.h * .26, e[1] + ' mètres gagnés', { size: 26, color: COL[5] }); } else if (e[0] === 'perd') { g.sfx('hit', { vol: .7 }); g.buzz('heavy'); g.fx.shake(8); this.splash(m.x, 1.2, m.z, 4 + e[1] * 3, WOOD); }
    } m.ev.length = 0;
  }
  /** Rentrer dans quelqu'un lui fait lâcher trois planches. */
  shove(now) { const g = this.g, m = this.me; if (m.air || m.wet || m.done || now < this.bump || g.t() < 3) return; for (const id of g.foes()) { const q = this.ghost(id, g.now()); if (!q || q[6]) continue; const X = q[1] - m.x, Z = q[2] - m.z; if (X * X + Z * Z > 1.5 || X * Math.cos(m.dir) + Z * Math.sin(m.dir) < .1) continue; this.bump = now + 1200; g.to(id, { h: Z * Math.cos(m.dir) - X * Math.sin(m.dir) >= 0 ? 1 : -1 }); g.sfx('hit', { vol: .7 }); g.buzz('click'); g.fx.text(g.W / 2, g.area.y + g.area.h * .36, 'Bousculé', { size: 22, color: g.color(id) }); return; } }
  draw(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, sc = this.sc, { W: gw, H } = g, now = performance.now(), dark = T.dark; if (!g.demo) fine.feel(dt); this.water = dark ? [.4, .56, .68] : [.9, .96, 1];
    if (t > 0 && g.live() && g.plays) { if (this.rob) m.to = think(m, .95, this.rob); const lead = Math.max(0, ...Object.values(this.gh).map(G => G.l.at(-1)?.[5] ?? 0)); m.pull = 1 + clamp((lead - m.s - 20) / 160, 0, 1) * .12; m.to_(t); this.events(); if (!this.rob) this.shove(now); if (now - this.said > 80) { this.said = now; if (!m.done) g.score(Math.floor(m.s / N * 1000)); g.cast(pack(m, g.now())); } } else if (t > m.t && !g.plays) m.t = t;
    let w = m; if (!g.plays || m.done && t > m.done + 1.8) { const id = g.foes().filter(i => this.gh[i]?.l.at(-1)?.[6] !== 3).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = id !== undefined && this.ghost(id, g.now()); if (q) w = { x: q[1], y: q[3], z: q[2], dir: q[4], s: q[5], id }; }
    const C = this.cam ??= { x: w.x, z: w.z, h: w.dir }, e = Math.min(1, dt * 12); C.x += (w.x - C.x) * e; C.z += (w.z - C.z) * e; C.h += turn(C.h, w.dir) * Math.min(1, dt * 3.6); const ch = Math.cos(C.h), sh = Math.sin(C.h), tall = gw / H < 1; sc.view(0, 0, tall ? -6.5 : -4, tall ? 23.5 : 16.5, tall ? .82 : .74, gw, H, tall ? 1.05 : .9); sc.far = 105; sc.span = 24; sc.at = [0, 0, -9]; sc.clear();
    const X = (x, z) => -(x - C.x) * sh + (z - C.z) * ch, Z = (x, z) => -((x - C.x) * ch + (z - C.z) * sh), sea = rgb(dark ? '#243749' : '#C3E2EF'), foam = dark ? [.32, .43, .54] : [.95, .98, 1], vis = (x, z, r = 0) => z < 9 + r && z > -72 - r && Math.abs(x) < 15 + r + Math.max(0, 9 - z) * .62, far = rgb(T.bg), fade = (col, z) => { const k = clamp((-z - 34) / 40, 0, .85); return k ? col.map((v, i) => lerp(v, far[i], k)) : col; };
    for (let i = 0; i < 10; i++) sc.put('box', 0, -.13, 16 - i * 10 - 5, 190, .1, 10.02, fade(sea, 11 - i * 10), { b: 0 });
    { const G = 7, x0 = Math.floor((C.x - 60) / G), z0 = Math.floor((C.z - 60) / G); for (let i = 0; i < 18; i++) for (let j = 0; j < 18; j++) { const a = x0 + i, b = z0 + j, u = Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1, l = Math.sin((now / 2600 + u * 9) % 1 * Math.PI); if (l < .1) continue; const wx = (a + u) * G + now / 1500 % 1, wz = (b + (u * 7.3) % 1) * G, x = X(wx, wz), z = Z(wx, wz); if (vis(x, z)) sc.put('box', x, -.045, z, 1.5 * l, .03, .13, fade(foam, z), { b: 0, yaw: C.h, a: .7 }); } }
    // La route : un plateau et ses deux bordures par morceau
    const top = dark ? '#3A414D' : '#F7F8FA', piece = i => { const j = Math.min(N, i + 2), wx = (K.x[i] + K.x[j]) / 2, wz = (K.z[i] + K.z[j]) / 2, x = X(wx, wz), z = Z(wx, wz); if (!vis(x, z, 3)) return; const a = K.h[Math.min(N, i + 1)] - C.h, yaw = -a, tone = tint(PAL[TONE[Math.floor(i / 72) % 6]], dark ? -.1 : .08), ca = Math.cos(a), sa = Math.sin(a), k = (i >> 1) & 1; sc.put('box', x, .05, z, W * 2, UP - .05, 2.24, fade(k ? rgb(top) : tint(rgb(top), dark ? .06 : -.035), z), { yaw, b: 0 }); for (const s of [-1, 1]) sc.put('box', x + ca * W * s, .02, z + sa * W * s, .42, UP + .08, 2.36, fade(k ? tone : tint(tone, .5), z), { yaw, b: .06 }); if (i % 24 === 0) for (const s of [-1, 1]) sc.put('cyl', x + ca * W * s * .7, 0, z + sa * W * s * .7, .5, .3, .5, foam, { b: 0 }); };
    for (let i = 0; i < N; i += 2) piece(i);
    for (const p of K.wood) { if (m.got.has(p) && g.plays) continue; const x = X(p.x, p.z), z = Z(p.x, p.z); if (!vis(x, z)) continue; sc.put('box', x, UP + .12 + Math.sin(now / 280 + p.s) * .05, z, 1.25, .17, .42, fade(WOOD, z), { yaw: -(p.h - C.h), b: .04 }); }
    for (const p of K.pads) { const x = X(p.x, p.z), z = Z(p.x, p.z), a = p.h - C.h; if (!vis(x, z)) continue; const k = (now / 90 | 0) % 3; for (let i = 0; i < 3; i++) for (const q of [-1, 1]) { const f = i * .62 - .6, r = q * .36; sc.put('box', x + Math.cos(a) * r + Math.sin(a) * f, UP + .02, z + Math.sin(a) * r - Math.cos(a) * f, .34, .1, 1, fade(tint(PAL[7], i === k ? .4 : 0), z), { yaw: -a + q * .75, b: .03, pat: 5 }); } }
    m.laid = m.laid.filter(p => m.t - p.t < LAST + .6); for (const p of m.laid) { const x = X(p.x, p.z), z = Z(p.x, p.z), u = m.t - p.t; if (!vis(x, z)) continue; const y = UP - .22 - Math.max(0, u - LAST) * 1.6 + Math.max(0, .16 - u) * 2.5 + (u > LAST - 1.6 ? Math.sin(u * 26) * .05 : Math.sin(now / 300 + p.x) * .03); sc.put('box', x, y, z, 1.7, .2, .86, fade(u > LAST - 1.6 ? tint(WOOD, .3) : WOOD, z), { yaw: -(p.a - C.h), b: .04 }); sc.put('box', x, y + .03, z, .36, .2, .87, fade(PAL[SLOT[p.w]] ?? WOOD, z), { yaw: -(p.a - C.h), b: .02 }); }
    { const p = K.place(N - 10), a = p.h - C.h, x = X(p.x, p.z), z = Z(p.x, p.z), ca = Math.cos(a), sa = Math.sin(a); if (vis(x, z, 8)) { for (let i = 0; i < 8; i++) for (const j of [0, 1]) { const o = (i - 3.5) * W / 4; sc.put('box', x + ca * o + sa * j * .6, UP, z + sa * o - ca * j * .6, W / 4, .03, .6, (i + j) & 1 ? INK : PURE, { yaw: -a, b: 0 }); } for (const s of [-1, 1]) sc.put('box', x + ca * s * (W + .4), 0, z + sa * s * (W + .4), .45, 5.4, .45, PAL[3], { yaw: -a, b: .08 }); sc.put('box', x, 4.9, z, W * 2 + 1.3, 1, .45, PAL[3], { yaw: -a, b: .1 }); } }
    const tags = [], step = this.step_ ??= {}; for (const id of g.others) { const q = this.ghost(id, g.now()); if (!q) continue; const x = X(q[1], q[2]), z = Z(q[1], q[2]); if (!vis(x, z)) continue; if (q[6] !== 2) { this.guy(x, UP + q[3], z, q[4] - C.h, PAL[SLOT[id]], q[6] === 1, q[6] === 3 ? 0 : now / 62 + id * 2, q[7]); tags.push([id, x, UP + 2.4 + Math.min(40, q[7]) * .1, z]); } }
    if (g.plays) { this.guy(X(m.x, m.z), UP + m.y, Z(m.x, m.z), m.dir - C.h + (m.wet ? now / 200 : 0), PAL[SLOT[g.id]], !!m.air || !!m.wet, t > 0 && !m.done ? now / 62 : 0, m.n, clamp(m.to, -1, 1) * .3); if (m.air) sc.put('cyl', X(m.x, m.z), .02, Z(m.x, m.z), 1.4, .03, 1.4, PAL[SLOT[g.id]], { b: .01, a: .6 }); if (m.hot > 0) this.splash(m.x, UP + .2, m.z, 1, PAL[7], .5); }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t > .85 || b.y < -.1) return false; const s = b.s * (1 - b.t); sc.put('box', X(b.x, b.z), b.y, Z(b.x, b.z), s * 1.7, s * 1.7, s * 1.7, b.col, { b: .02, yaw: b.t * 8 }); return true; });
    if (!sc.render(c, this.q ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', gw / 2, H / 2, 18, T.ink, { max: gw - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), gr = c.createLinearGradient(0, y, 0, y + 26); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, gw + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, gw + 40, 26);
    for (const [id, x, h, z] of tags) { const p = sc.spot(x, h, z); if (p.y < A.y) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), p.x, p.y); text(c, g.name(id), p.x, p.y, 13, g.color(id), { w: 700 }); }
    if (g.plays && !m.wet && !m.done) { const p = sc.spot(X(m.x, m.z), UP, Z(m.x, m.z)), k = now - (this.ate ?? -999) < 160 ? 1.2 : 1, col = m.n ? COL[SLOT[g.id]] : T.ink, x = p.x + 56, Y = p.y - 20; c.fillStyle = col; c.beginPath(); c.roundRect(x - 21 * k, Y - 15 * k, 42 * k, 30 * k, 9); c.fill(); sign(c, String(m.n), x, Y + 1, 19 * k, m.n && [3, 4].includes(SLOT[g.id]) ? '#16181D' : m.n ? '#FFFFFF' : T.bg); }
    this.map(c, w, C.h); if (this.p) { const Y = A.y + A.h * .88; c.globalAlpha = .16; c.fillStyle = T.ink; c.beginPath(); c.arc(this.p.x, Y, 38, 0, 7); c.fill(); c.globalAlpha = .45; c.beginPath(); c.arc(this.p.x + m.to * 38, Y, 16, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (t > .2 && t < 4 && g.plays && !this.p) text(c, 'Glisse ton pouce pour quitter la route', gw / 2, A.y + A.h * .82, 17, T.ink, { w: 700, max: gw - 30 });
  }
  /** La route autour de soi, le cap vers le haut. */
  map(c, w, h) {
    const g = this.g, A = g.area, K = this.K, r = g.land ? 46 : 50, x = g.W - g.sr - 14 - r, y = A.y + A.h - 14 - r, k = r / 62, ch = Math.cos(h), sh = Math.sin(h), P = (X, Z) => { const a = X - w.x, b = Z - w.z; return [x + (-a * sh + b * ch) * k, y + r * .3 - (a * ch + b * sh) * k]; }; c.save(); c.globalAlpha = .94; c.fillStyle = T.panel; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.clip(); c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'round'; c.lineWidth = 5;
    for (let b = 0; b * 72 < N; b++) { c.strokeStyle = COL[TONE[b % 6]]; c.beginPath(); for (let i = b * 72; i <= Math.min(N, b * 72 + 72); i += 3) { const [X, Y] = P(K.x[i], K.z[i]); i === b * 72 ? c.moveTo(X, Y) : c.lineTo(X, Y); } c.stroke(); }
    { const [X, Y] = P(K.x[N - 10], K.z[N - 10]); c.fillStyle = T.ink; c.fillRect(X - 5, Y - 5, 10, 10); } for (const id of [...g.others, ...(g.plays ? [g.id] : [])]) { const me = id === g.id, q = me ? [0, this.me.x, this.me.z] : this.gh[id]?.l.at(-1); if (!q) continue; const [X, Y] = P(q[1], q[2]); c.fillStyle = T.bg; c.beginPath(); c.arc(X, Y, me ? 7 : 6, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(X, Y, me ? 5.2 : 4.4, 0, 7); c.fill(); } c.restore(); c.strokeStyle = T.line; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
  }
  /** Un coureur et sa pile de planches sur le dos. */
  guy(x, y, z, a, col, air, t, n, lean = 0) {
    const sc = this.sc, yaw = -a, D = [Math.sin(a), -Math.cos(a)], S = [Math.cos(a), Math.sin(a)], put = (k, f, h, s, w, H, d, C, o) => sc.put(k, x + D[0] * f + S[0] * (s + h * lean * .3), y + h, z + D[1] * f + S[1] * (s + h * lean * .3), w, H, d, C, { yaw, b: .1, ...o }), u = t ? Math.sin(t) : 0, hop = t && !air ? Math.abs(Math.cos(t)) * .12 : 0;
    for (const s of [-1, 1]) { const k = air ? s * .35 : u * s * .38; put('box', k, Math.max(0, -k * .5) + (air ? .1 : 0), s * .24, .27, .42, .4, tint(col, -.25), { b: .08 }); put('box', -k * .8, .72 + hop, s * .56, .2, .46, .24, tint(col, -.12), { b: .07 }); }
    put('box', 0, .34 + hop, 0, .9, .74, .66, col, { b: .14 }); put('box', .04, 1.02 + hop, 0, .72, .64, .66, tint(col, .12), { b: .16 }); for (const s of [-.17, .17]) { put('ball', .32, 1.2 + hop, s, .24, .3, .24, PURE, { b: 0 }); put('ball', .42, 1.24 + hop, s, .12, .17, .12, INK, { b: 0 }); }
    const N1 = Math.min(40, n); for (let i = 0; i < N1; i++) put('box', -.56 - i * .012 + Math.sin(t * .5 + i * .3) * i * .002, .42 + i * .1 + hop, 0, 1.15, .09, .34, i & 1 ? WOOD : tint(WOOD, .16), { b: .02 });
  }
}
