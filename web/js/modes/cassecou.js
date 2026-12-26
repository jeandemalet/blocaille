import { T, COL, SLOT, text, rrect } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { PAL, fine, turn } from './arena.js';

/* ---------- Casse-cou ----------
 * Appuyer pour courir, lâcher pour s'arrêter. Le parcours est tiré au sort, et tous les pièges battent la même mesure pour tout le monde.
 * Une épreuve : un rond pour souffler, une ou plusieurs machines du même genre, parfois un tapis roulant, parfois un vide à sauter. */
const SECS = 110, V = 7.6, W = 2.5, DISC = 3.1, N = 12, HOP = 6.4, BODY = .38, ARM = 3.1, TAU = Math.PI * 2, OFF = 1.05;
const frac = v => v - Math.floor(v), seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
/** Chaque machine : demi-longueur z, période T, pose à l'instant c (en tours), et ce qu'elle fait à qui se trouve à d du milieu : 0 rien, 1 barre la route, sinon la façon de tomber. */
const KIT = {
  marteau: { z: 1.1, T: 2.5, pose: c => { const a = 1.12 * Math.sin(TAU * c); return { a, o: 4.6 * Math.sin(a), v: Math.cos(TAU * c) }; }, hit: (p, d) => Math.abs(d) < .72 + BODY && Math.abs(p.o) < 1.3 ? { k: 'fly', o: Math.sign(p.v) * 9, l: 0 } : 0 },
  presse: { z: 1.75, T: 2.7, pose: c => { const u = frac(c); return { h: u < .56 ? 3.3 : u < .61 ? 3.3 * (1 - seg(u, .56, .61) ** 2) : u < .76 ? 0 : 3.3 * ease.io(seg(u, .76, 1)), shy: u > .42 && u < .56, fall: u >= .56 && u < .7 }; }, hit: (p, d) => p.h > 1.5 ? 0 : Math.abs(d) < 1.3 && p.fall ? { k: 'flat' } : Math.abs(d) < 1.3 + BODY ? 1 : 0 },
  bras: { z: 2.7, T: 4.3, pose: (c, u) => ({ a: TAU * c * u.way }), hit: (p, d, u) => { for (let i = 0; i < 2; i++) { const a = p.a + i * Math.PI, l = Math.cos(a), o = Math.sin(a), y = -u.side * 2.6, e = clamp(d * l + y * o, 0, ARM); if (Math.hypot(d - l * e, y - o * e) < .22 + BODY) return { k: 'fly', o: l * u.way * 7, l: -o * u.way * 7 }; } return 0; } },
  billes: { z: 1.35, T: 1.7, pose: (c, u) => ({ l: [0, 1].map(i => ({ x: ((frac(c) + i) * 7 - 7) * u.side })) }), hit: (p, d, u) => Math.abs(d) < .92 + BODY && p.l.some(b => Math.hypot(b.x, d) < .95 + BODY) ? { k: 'fly', o: u.side * 8, l: 0 } : 0 },
  trappes: { z: 1.6, T: 2.5, pose: c => { const u = frac(c); return { a: u < .56 ? 0 : u < .62 ? ease.io(seg(u, .56, .62)) * 1.45 : u < .9 ? 1.45 : 1.45 * (1 - ease.io(seg(u, .9, 1))), shy: u > .42 && u < .56 }; }, hit: (p, d) => p.a > .5 && Math.abs(d) < 1.5 ? { k: 'fall' } : 0 },
  poing: { z: 1.25, T: 2, pose: c => { const u = frac(c); return { x: u < .5 ? 0 : u < .56 ? seg(u, .5, .56) : u < .72 ? 1 : 1 - ease.io(seg(u, .72, .94)), shy: u > .36 && u < .5 }; }, hit: (p, d, u) => Math.abs(d) < .74 + BODY && p.x > .5 ? { k: 'fly', o: -u.side * 13, l: 0 } : 0 },
  portes: { z: .85, T: 2.4, pose: c => { const u = frac(c); return { g: u < .5 ? 1 : u < .57 ? 1 - seg(u, .5, .57) ** 2 : u < .8 ? 0 : ease.io(seg(u, .8, 1)), shy: u > .38 && u < .5, fall: u >= .5 && u < .66 }; }, hit: (p, d) => p.g > .32 ? 0 : Math.abs(d) < .42 && p.fall ? { k: 'flat' } : Math.abs(d) < .42 + BODY ? 1 : 0 },
};
class Course {
  constructor(seed) {
    const r = rng(mix(seed, 9130)), kinds = Object.keys(KIT); this.sec = []; this.units = []; let S = 0, x = 0, z = 0, a = 0, y = 0, bag = [], last = '', way = r() < .5 ? 1 : -1;
    for (let i = 0; i < N; i++) {
      const lv = i / (N - 1); if (!bag.length) { bag = r.shuffle([...kinds]); if (bag.at(-1) === last) bag.unshift(bag.pop()); } let k = bag.pop(); if (!i && (k === 'bras' || k === 'trappes')) { bag.unshift(k); k = bag.pop(); } last = k; const G = KIT[k], n = k === 'trappes' ? 2 + (lv > .5) : 1 + (lv > .22) + (lv > .62 && k !== 'bras'), T0 = G.T * lerp(1.12, .84, lv), wave = r() < .5, ph = r(), side = r() < .5 ? 1 : -1, units = []; let l = DISC + 1.3;
      for (let j = 0; j < n; j++) { l += G.z; units.push({ k, l, S: S + l, T: T0 * (wave || k === 'trappes' ? 1 : 1 + (j % 2 ? .13 : 0)), ph: wave ? ph - j * .3 : r(), side: j % 2 ? -side : side, way: r() < .5 ? 1 : -1, z: G.z, i }); l += G.z + (k === 'trappes' ? .9 : 1.7); }
      const belt = lv > .3 && ['marteau', 'poing', 'billes'].includes(k) && r() < .6 ? [S + units[0].l - G.z - .5, S + l - 1.2, r() < .62 ? -2.8 : 2.2] : null, hop = i % 3 === 1 && i < N - 1 ? [l + .3, l + .3 + HOP] : null; if (hop) l = hop[1] + .6; l += DISC - .4; const Y = hop ? clamp(y + r.range(-2.2, 1.1), -4, 3) : y;
      this.sec.push({ i, S, L: l, x, z, a, y, Y, k, units, belt, hop: hop && [S + hop[0], S + hop[1]], tone: [5, 3, 6, 7, 2, 4][i % 6] }); this.units.push(...units); if (belt) this.wave(this.sec.at(-1), r); S += l; x += Math.cos(a) * l; z += Math.sin(a) * l; y = Y; way = r() < .72 ? -way : way; a = clamp(a + way * r.range(.25, .75), -1.1, 1.1);
    } this.sec.push({ i: N, S, L: 12, x, z, a, y, Y: y, k: '', units: [], tone: 3 }); this.end = S + 5;
  }
  /** Sur un tapis on ne peut pas attendre : on accorde les machines jusqu'à ce qu'un bon départ existe. */
  wave(e, r) { const T = e.units[0].T, ok = () => { let n = 0; for (let t = 0; t < T * 1.1; t += .05) { n = this.clear(e.belt[0] - .55, t) ? n + 1 : 0; if (n > 4) return true; } return false; }; this.end = 1e9; for (let i = 0; i < 60; i++) { for (const u of e.units) { u.T = T; if (i) u.ph = r(); } if (ok()) return; } e.belt = null; }
  at(s) { let i = this.sec.length - 1; while (i > 0 && this.sec[i].S > s) i--; return this.sec[i]; }
  /** Un point du parcours : s le long, o sur le côté. */
  place(s, o = 0) { const e = this.at(s), l = s - e.S, c = Math.cos(e.a), n = Math.sin(e.a); return { x: e.x + c * l - n * o, z: e.z + n * l + c * o, a: e.a, y: this.high(s, e) }; }
  high(s, e = this.at(s)) { if (!e.hop) return e.y; const [a, b] = e.hop, u = (s - a) / (b - a); return u <= 0 ? e.y : u >= 1 ? e.Y : lerp(e.y, e.Y, u) + Math.sin(u * Math.PI) * 2.3; }
  belt(s) { const b = this.at(s).belt; return b && s > b[0] && s < b[1] ? b[2] : 0; }
  /** Ce qui arrive à qui se tient en s à l'instant t. */
  hit(s, t) { for (const u of this.units) { const d = s - u.S; if (d < -4 || d > 4) continue; const K = KIT[u.k], h = K.hit(K.pose(t / u.T + u.ph, u), d, u); if (h) return h === 1 ? { stop: u.S + (d > 0 ? 1 : -1) * ((u.k === 'presse' ? 1.3 : .42) + BODY), way: d > 0 ? 1 : -1 } : h; } return null; }
  /** Prochain endroit où l'on peut attendre sans risque. */
  rest(s) { for (let p = s + .7; p < this.end; p += .25) if (this.quiet(p)) return p; return this.end; }
  quiet(p) { const e = this.at(p); if (e.belt && p > e.belt[0] - .5 && p < e.belt[1]) return false; if (e.hop && p > e.hop[0] - .2 && p < e.hop[1] + .1) return false; for (const u of e.units) if (Math.abs(p - u.S) < u.z + .3) return false; return true; }
  /** En partant d'ici maintenant sans m'arrêter, est-ce que j'arrive entier au prochain repos ? */
  clear(s, t) { const to = this.rest(s), dt = 1 / 30; let v = V * .5; for (let i = 0; i < 260 && s < to; i++) { t += dt; const e = this.at(s), up = e.hop && s > e.hop[0] && s < e.hop[1]; v = up ? 8.6 : Math.min(V, v + 60 * dt); s += (v + (up ? 0 : this.belt(s))) * dt; if (!up && (this.hit(s, t) || this.hit(s, t + .05))) return false; } return true; }
}
/** Un coureur : mêmes règles pour le pouce et pour les robots. */
class Runner {
  constructor(K) { Object.assign(this, { K, t: 0, s: 0, v: 0, held: false, out: 0, how: null, done: 0, ev: [], best: 0, falls: 0, run: 0 }); }
  to(t, dt = 1 / 60) { while (this.t < t - 1e-6) this.step(Math.min(t - this.t, dt)); }
  get up() { const e = this.K.at(this.s); return !!e.hop && this.s > e.hop[0] && this.s < e.hop[1]; }
  step(dt) {
    this.t += dt; const K = this.K; if (this.done) { this.v = Math.max(0, this.v - 9 * dt); this.s = Math.min(K.end + 5, this.s + this.v * dt); return; }
    if (this.out) { if (this.t < this.out) return; this.out = 0; this.how = null; this.s = K.at(this.s).S; this.v = 0; this.ev.push('repart'); return; }
    const was = this.s, up = this.up; if (up) this.v = 8.6; else this.v = this.held ? Math.min(V, this.v + 60 * dt) : Math.max(0, this.v - 75 * dt); this.s = Math.max(0, this.s + (this.v + (up ? 0 : K.belt(this.s))) * dt); if (this.v > 1) this.run += dt * this.v;
    if (!up && this.up) this.ev.push('saute'); else if (up && !this.up) { this.ev.push('pose'); if (!this.held) this.v = 3; }
    if (!this.up) { const h = K.hit(this.s, this.t); if (h?.stop !== undefined) { this.s = h.way < 0 ? Math.min(this.s, h.stop) : Math.max(this.s, h.stop); this.v = Math.min(this.v, 1); } else if (h) { this.out = this.t + OFF; this.how = h; this.falls++; this.ev.push(h); return; } }
    const a = K.at(was).i, b = K.at(this.s).i; if (b > a && b > this.best) { this.best = b; if (b < N) this.ev.push('rond'); } if (this.s >= K.end) { this.done = this.t; this.ev.push('fin'); }
  }
  /** Un joueur sage : il attend le bon moment, puis il fonce jusqu'au prochain repos. */
  auto(t, sharp = 1, r = Math.random) {
    if (this.out || this.done) { this.held = false; this.goal = null; this.wait = t + .25 + (1 - sharp) * r() * .7; return; } if (this.up) return; const K = this.K;
    if (this.goal !== null && this.goal !== undefined && this.s < this.goal) { this.held = true; return; } if (t < (this.wait ?? 0)) { this.held = false; return; }
    this.slip ??= (r() - .5) * (1 - sharp) * .85; if (K.clear(this.s, t + this.slip)) { this.goal = K.rest(this.s); this.held = true; this.slip = null; if (r() > sharp) this.wait = t + r() * .5; } else { this.held = false; if (r() < .03) this.slip = null; }
  }
}
const f2 = v => Math.round(v * 100) / 100, CODE = { fly: 3, flat: 4, fall: 5 }, pack = (m, t) => [Math.round(t), f2(m.s), m.out ? CODE[m.how?.k] ?? 5 : m.done ? 6 : m.up ? 2 : m.v > 1 ? 1 : 0, ...(m.out && m.how?.o !== undefined ? [Math.round(m.how.o), Math.round(m.how.l)] : [])];
export const cassecou = {
  id: 'cassecou', name: 'Casse-cou', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Reste appuyé pour courir, lâche pour t\'arrêter. Passe entre les marteaux et arrive le premier.',
  how: 'Ton bloc court tant que ton doigt est posé. Marteaux, presses, trappes, poings : tout ce qui est rouge te renvoie au dernier rond. Regarde la cadence, attends le bon moment, et fonce. Le parcours change à chaque partie.',
  art: L('M12 1.500V9.500', 'K', 2.2) + Q(6.500, 8.500, 11, 'R', 1.600) + Q(2, 18.500, 20, 'G', 1.500) + O(4.500, 15.500, 2.600, 'B'),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f && !fin.has(id)) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 15000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Rush(g),
  bot(b) { const m = new Runner(new Course(b.seed)), sharp = .3 + b.level * .6; let said = 0, end = false; return { tick(t) { if (t <= 0 || !b.live()) return; while (m.t < t - 1e-6) { m.auto(m.t, sharp, b.rng); m.step(Math.min(t - m.t, 1 / 60)); } if (!end && m.done) { end = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } m.ev.length = 0; if (t - said > .09) { said = t; if (!end) b.score(Math.floor(m.s / m.K.end * 1000)); b.cast(pack(m, b.now())); } } }; },
};
cassecou.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; v = new Rush({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 65, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.rob = rng(3); } if (t - was > .3) v.cam = null; was = t; v.fin_ = c.getTransform().a; v.draw(c, .033, t + .5); }]; })();

const BEAT = { marteau: ['swish', [0, .5], .6], presse: ['drop', [.61], .6], portes: ['place', [.57], .7], poing: ['hit', [.54], 1.2], trappes: ['flag', [.58], .7] };
export const PURE = [1, 1, 1], INK = [.09, .095, .115]; const RED = PAL[1], LANES = [-1, 1, -1.8, 1.8, 0];
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qrot = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v, t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]; return [a + w * t[0] + y * t[2] - z * t[1], b + w * t[1] + z * t[0] - x * t[2], c + w * t[2] + x * t[1] - y * t[0]]; }, qyaw = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
/** Un bloc à bras et jambes, tourné de R autour de son ventre. sq l'aplatit, u balance les jambes, tuck le roule en boule. */
export function bloc(sc, x, y, z, R, col, { sq = 1, u = 0, hop = 0, air = false, up = false, tuck = 0, s: Z = 1 } = {}) {
  const wide = 1 + (1 - sq) * .75, put = (m, f, h, s, w, H, d, C, b) => { const p = qrot(R, [s * wide * Z, (h + hop - .85) * sq * Z, -f * wide * Z]); sc.put(m, x + p[0], y + .85 * sq * Z + p[1], z + p[2], w * wide * Z, H * sq * Z, d * wide * Z, C, { q: R, b: b * sq * Z }); };
  for (const s of [-1, 1]) { const q = lerp(air ? s * .32 : u * s * .4, .34, tuck); put('box', q, lerp(Math.max(0, -q * .5) + (air ? .08 : 0), .2, tuck), s * .24, .3, .42, .42, tint(col, -.25), .08); put('box', lerp(-q * .8, .42, tuck), lerp(up ? 1.35 : .72, .55, tuck), s * .57, .2, .48, .24, tint(col, -.12), .07); }
  put('box', 0, .34, 0, .92, .76, .68, col, .14); put('box', .04 + tuck * .12, 1.04 - tuck * .12, 0, .76, .66, .68, tint(col, .12), .16); for (const s of [-.17, .17]) { put('ball', .33 + tuck * .12, 1.22 - tuck * .12, s, .25, .31, .25, PURE, 0); put('ball', .43 + tuck * .12, 1.27 - tuck * .12, s, .12, .17, .12, INK, 0); }
}
class Rush {
  constructor(g) { this.g = g; this.K = new Course(g.seed); this.me = new Runner(this.K); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = .14; this.gh = {}; this.bits = []; this.said = 0; this.cam = null; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0, m = this.me; m.t = t; m.s = n >= 1000 ? this.K.end : this.K.at(clamp(n / 1000, 0, 1) * this.K.end).S; m.best = this.K.at(m.s).i; if (n >= 1000) m.done = t; } }
  close() { this.sc.close(); }
  down(p) { this.p ??= p.id ?? 0; this.me.held = true; } up() { this.cancel(); } cancel() { this.p = null; this.me.held = false; }
  key(e) { if (!e.repeat && [' ', 'ArrowUp', 'Enter'].includes(e.key)) this.me.held = !this.me.held; }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [], st: 0, since: 0 }; G.l.push(d); if (G.l.length > 14) G.l.shift(); return; }
    if (d?.p !== undefined) { const mine = d.p === g.id; g.fx.text(g.W / 2, g.area.y + g.area.h * (mine ? .3 : .14), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est arrivé', { size: mine ? 46 : 20, color: COL[SLOT[d.p]] }); if (mine) { chord(3, 6, 1); g.buzz('heavy'); } }
  }
  ghost(id, now) { const G = this.gh[id], l = G?.l; if (!l?.length) return null; const t = now - 150; let q = l[0]; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.4); q = Math.abs(b[1] - a[1]) > 5 ? b : [t, lerp(a[1], b[1], k), k < .5 ? a[2] : b[2], a[3] ?? b[3], a[4] ?? b[4]]; break; } if (q[2] !== G.st) { G.st = q[2]; G.since = now; } return q; }
  splash(x, y, z, n, col, k = 1) { for (let i = 0; i < n && this.bits.length < 110; i++) this.bits.push({ x, y, z, vx: (Math.random() - .5) * 7 * k, vy: 2 + Math.random() * 6 * k, vz: (Math.random() - .5) * 7 * k, col, t: 0, s: .12 + Math.random() * .16 }); }
  events() {
    const g = this.g, m = this.me, p = this.K.place(m.s); for (const e of m.ev) {
      if (e === 'saute') { g.sfx('swish', { vol: .7 }); g.buzz('click'); } else if (e === 'pose') { g.sfx('place', { vol: .8 }); g.buzz('click'); this.splash(p.x, p.y + .1, p.z, 6, PURE, .6); } else if (e === 'repart') { g.sfx('join', { vol: .5 }); } else if (e === 'rond') { g.note(m.best % 12, { vol: .7 }); g.note(m.best % 12 + 2, { vol: .6, when: .08 }); g.buzz('tick'); this.lit = performance.now(); }
      else if (e === 'fin') { g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); for (const c of [1, 3, 5]) this.splash(p.x, p.y + 1.5, p.z, 14, PAL[c], 1.6); }
      else { this.hurt = performance.now(); g.sfx(e.k === 'fall' ? 'swish' : 'crash', { vol: .8, rate: e.k === 'fall' ? .6 : 1 }); if (e.k === 'flat') g.sfx('drop'); g.buzz('fall'); if (e.k !== 'fall') { g.fx.shake(12); this.splash(p.x, p.y + 1, p.z, 12, PAL[SLOT[g.id]], 1.1); } }
    } m.ev.length = 0;
  }
  /** Les machines proches s'entendent : on peut en prendre la cadence à l'oreille. */
  beat(t) { const g = this.g, m = this.me, was = this.heard ?? t; this.heard = t; if (t - was > .3) return; for (const u of this.K.units) { const d = Math.abs(u.S - m.s), B = BEAT[u.k]; if (!B || d > 9) continue; for (const k of B[1]) if (Math.floor(t / u.T + u.ph - k) > Math.floor(was / u.T + u.ph - k)) g.sfx(B[0], { vol: .42 * (1 - d / 9), rate: B[2] }); } }
  draw(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, sc = this.sc, { W: gw, H } = g, now = performance.now(), dark = T.dark; if (!g.demo) fine.feel(dt);
    if (t > 0 && g.live() && g.plays) { if (this.rob || this.pilot) { while (m.t < t - 1e-6) { m.auto(m.t, 1, this.rob ?? g.rng); m.step(Math.min(t - m.t, 1 / 60)); } } else m.to(t); this.events(); this.beat(m.t); if (now - this.said > 80) { this.said = now; if (!m.done) g.score(Math.floor(m.s / K.end * 1000)); g.cast(pack(m, g.now())); } } else if (t > m.t && !g.plays) m.t = t;
    const clock = t > 0 ? (g.live() ? t : m.t) : 0; let ws = m.s; if (!g.plays || m.done && t > m.done + 2) { const id = g.foes().filter(i => this.gh[i]?.l.at(-1)?.[2] !== 6).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = id !== undefined && this.ghost(id, g.now()); if (q) ws = q[1]; }
    const w = K.place(ws), ahead = K.place(Math.min(K.end + 4, ws + 5)), C = this.cam ??= { x: w.x, z: w.z, y: w.y, h: w.a }, e = Math.min(1, dt * 9); C.x += (w.x - C.x) * e; C.z += (w.z - C.z) * e; C.y += (K.at(ws).y - C.y) * Math.min(1, dt * 4); C.h += turn(C.h, lerp(w.a, ahead.a, .5)) * Math.min(1, dt * 2.6);
    const ch = Math.cos(C.h), sh = Math.sin(C.h), tall = gw / H < 1.05; sc.view(0, .6, g.demo ? -2.6 : tall ? -4.6 : -3.4, g.demo ? 13 : tall ? 19 : 14.5, tall ? .66 : .56, gw, H, tall ? 1 : .86, .34); sc.far = 78; sc.span = 20; sc.at = [0, 0, -9]; sc.clear();
    const X = (x, z) => -(x - C.x) * sh + (z - C.z) * ch, Z = (x, z) => -((x - C.x) * ch + (z - C.z) * sh), base = rgb(dark ? '#3A414D' : '#F7F8FA'), post = rgb(dark ? '#5B6472' : '#C3C9D2'), far = rgb(T.bg), fade = (col, z) => { const k = clamp((-z - 30) / 34, 0, .9); return k ? col.map((v, i) => lerp(v, far[i], k)) : col; };
    /** De quoi dessiner dans le repère d'une épreuve : l le long, o sur le côté, y au-dessus de son sol. */
    const frame = (q, thin) => { const ca = Math.cos(q.a), sa = Math.sin(q.a), a = q.a - C.h, F = [Math.sin(a), -Math.cos(a)], at = (l, o) => { const x = q.x + ca * l - sa * o, z = q.z + sa * l + ca * o; return [X(x, z), Z(x, z)]; }, y0 = q.y - C.y, Y = qyaw(-a);
      return { at, F, a, y0, put: (k, l, o, y, sx, sy, sz, col, opt) => { const [x, z] = at(l, o); sc.put(k, x, y0 + y, z, sx, sy, sz, fade(col, z), { q: Y, b: .06, a: thin && y + sy > .4 ? .3 : 1, ...opt }); }, roll: (k, l, o, y, sx, sy, sz, col, ang, opt) => { const [x, z] = at(l, o), R = qmul(tilt(F[0], F[1], ang), Y), d = qrot(R, [0, -sy / 2, 0]); sc.put(k, x + d[0], y0 + y + d[1], z + d[2], sx, sy, sz, fade(col, z), { b: .06, a: thin && y > .2 ? .3 : 1, ...opt, q: R }); }, rod: (l, o, y, L, O, U, r, col, k = 'cyl') => { const [x, z] = at(l, o), [x2, z2] = at(L, O), d = [x2 - x, U - y, z2 - z], n = Math.hypot(...d) || 1, s = Math.hypot(d[2] / n, 1 + d[1] / n, d[0] / n); sc.put(k, x, y0 + y, z, r, n, r, fade(col, z), { b: .04, a: thin ? .3 : 1, q: [d[2] / n / s, 0, -d[0] / n / s, (1 + d[1] / n) / s] }); } }; };
    const seen = q => q.S + q.L > ws - 13 && q.S < ws + 46;
    for (const q of K.sec) {
      if (!seen(q)) continue; const D = frame(q), tone = PAL[q.tone], soft = tint(tone, dark ? -.25 : .45), last = q.i === N, holes = q.units.filter(u => u.k === 'trappes').map(u => [u.l - 1.6, u.l + 1.6]); if (q.hop) holes.push([q.hop[0] - q.S, q.hop[1] - q.S]); const here = K.at(m.s).i === q.i && g.plays, pop = here && this.lit ? clamp(1 - (now - this.lit) / 300, 0, 1) : 0;
      D.put('cyl', 0, 0, -.62, DISC * 2, .66 + pop * .2, DISC * 2, tone, { b: .1 }); D.put('cyl', 0, 0, .02, DISC * 1.7, .06 + pop * .2, DISC * 1.7, tint(base, dark ? .04 : -.02), { b: .02 }); D.put('cyl', 0, 0, -9.6, 1.5, 9.1, 1.5, tint(tone, -.12), { b: .1 });
      let l = DISC - .5; for (let i = 0; l < q.L - DISC + .5; i++) { const h = holes.find(h => l >= h[0] - .01 && l < h[1]); if (h) { l = h[1]; continue; } const stop = Math.min(q.L - DISC + .5, l + 2, ...holes.filter(h => h[0] > l + .01).map(h => h[0])), n = stop - l, k = i & 1, low = q.hop && l > q.hop[0] - q.S ? q.Y - q.y : 0, mid = l + n / 2; D.put('box', mid, 0, low - .5, W * 2, .52, n + .02, k ? base : tint(base, dark ? .06 : -.045), { b: 0 }); for (const s of [-1, 1]) D.put('box', mid, s * W, low - .56, .36, .7, n + .04, k ? tone : soft, { b: .05 }); l = stop; }
      if (last) { for (let i = 0; i < 8; i++) for (const j of [0, 1]) D.put('box', 5 + j * .6, (i - 3.5) * W / 4, .03, W / 4, .03, .6, (i + j) & 1 ? INK : PURE, { b: 0 }); D.put('cyl', 9, 0, -.62, DISC * 2.4, .66, DISC * 2.4, tone, { b: .1 }); D.put('cyl', 9, 0, .02, DISC * 2.1, .06, DISC * 2.1, base, { b: .02 }); for (const s of [-1, 1]) D.put('box', 5.3, s * (W + .5), -.4, .45, 5.6, .45, PAL[1], { b: .08 }); D.put('box', 5.3, 0, 4.6, W * 2 + 1.5, 1, .45, PAL[1], { b: .1 }); }
      if (q.belt) { const [a, b, v] = q.belt, n = Math.ceil((b - a) / 1.15), off = frac(clock * v / 1.15); D.put('box', (a + b) / 2 - q.S, 0, .015, W * 1.7, .03, b - a, dark ? [.17, .2, .25] : [.33, .37, .44], { b: 0 }); for (let i = 0; i < n; i++) { const l = a - q.S + (i + off) * 1.15; if (l > b - q.S - .3 || l < a - q.S + .3) continue; for (const s of [-1, 1]) D.put('box', l, s * .5, .04, 1.15, .03, .26, PAL[3], { b: 0, q: qyaw(-D.a - s * (v > 0 ? 1 : -1) * -.55) }); } }
      const D2 = frame(q, true); for (const u of q.units) this.unit(u.S < ws - 1.2 ? D2 : D, u, KIT[u.k].pose(clock / u.T + u.ph, u), base, post, clock);
    }
    const tags = [], G1 = g.now(); g.others.forEach((id, i) => { const q = this.ghost(id, G1); if (!q || Math.abs(q[1] - ws) > 44) return; const o = LANES[i], p = K.place(q[1], o), x = X(p.x, p.z), z = Z(p.x, p.z); this.guy(id, x, p.y - C.y, z, p.a - C.h, q[2], (G1 - this.gh[id].since) / 1000, now / 62 + i * 2, q[3] ?? 0, q[4] ?? 0); if (q[2] < 3 || q[2] === 6) tags.push([id, x, p.y - C.y + 2.1, z]); });
    if (g.plays) { const p = K.place(m.s); this.guy(g.id, X(p.x, p.z), p.y - C.y, Z(p.x, p.z), p.a - C.h, m.out ? CODE[m.how?.k] ?? 5 : m.done ? 6 : m.up ? 2 : m.v > 1 ? 1 : 0, m.out ? OFF - (m.out - m.t) : 0, m.run * 2.1, m.how?.o ?? 0, m.how?.l ?? 0); }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t > .85) return false; const s = b.s * (1 - b.t); sc.put('box', X(b.x, b.z), b.y - C.y, Z(b.x, b.z), s * 1.7, s * 1.7, s * 1.7, b.col, { b: .02, yaw: b.t * 8 }); return true; });
    if (!sc.render(c, this.fin_ ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', gw / 2, H / 2, 18, T.ink, { max: gw - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), gr = c.createLinearGradient(0, y, 0, y + 26); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, gw + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, gw + 40, 26);
    for (const [id, x, h, z] of tags) { const p = sc.spot(x, h, z); if (p.y < A.y + 20) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), p.x, p.y); text(c, g.name(id), p.x, p.y, 13, g.color(id), { w: 700 }); }
    // La course d'un coup d'œil
    { const x = A.x + 18, n = A.w - 36, Y = A.y + 8; c.fillStyle = T.line; rrect(c, x, Y - 2.5, n, 5, 2.5); c.fill(); for (const q of K.sec.slice(1)) { c.fillStyle = T.panel; c.beginPath(); c.arc(x + q.S / K.end * n, Y, 3, 0, 7); c.fill(); } for (const id of [...g.others, ...(g.plays ? [g.id] : [])]) { const me = id === g.id, s = me ? m.s : this.gh[id]?.l.at(-1)?.[1] ?? 0; c.fillStyle = T.bg; c.beginPath(); c.arc(x + clamp(s / K.end, 0, 1) * n, Y, me ? 9 : 7.5, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(x + clamp(s / K.end, 0, 1) * n, Y, me ? 7 : 5.5, 0, 7); c.fill(); } }
    if (t > .2 && t < 4 && g.plays && this.p == null && !m.held) { const Y = A.y + A.h * .88; c.font = '700 18px Lexend, sans-serif'; const n = c.measureText('Reste appuyé pour courir').width + 36; c.fillStyle = T.panel; rrect(c, gw / 2 - n / 2, Y - 21, n, 42, 21); c.fill(); text(c, 'Reste appuyé pour courir', gw / 2, Y, 18, T.ink, { w: 700 }); }
  }
  /** Une machine. Ce qui est rouge fait mal. */
  unit(D, u, p, base, post, t) {
    const l = u.l, stripe = tint(RED, .75); if (u.k === 'marteau') { for (const s of [-1, 1]) D.put('box', l, s * 3.5, -.5, .4, 7.2, .4, post); D.put('box', l, 0, 6.4, 7.4, .4, .5, post); const o = p.o, y = 6.4 - 4.6 * Math.cos(p.a) - .1; D.rod(l, o, y, l, 0, 6.4, .2, post); D.roll('box', l, o, y, 1.9, 1.25, 1.3, RED, -p.a, { b: .16 }); D.roll('box', l, o, y, .5, 1.29, 1.34, stripe, -p.a, { b: .1 }); }
    else if (u.k === 'presse') { const j = p.shy ? Math.sin(t * 60) * .05 : 0; for (const s of [-1, 1]) D.put('box', l, s * 3, -.5, .5, 7, .7, post); D.put('box', l, 0, 6.1, 6.5, .5, 1.1, post); D.put('box', l + j, 0, p.h + .3, 4.7, 1.5, 2.6, tint(post, -.12), { b: .12 }); D.put('box', l + j, 0, p.h + .02, 4.8, .42, 2.7, RED, { b: .1 }); D.put('cyl', l, 0, p.h + 1.8, .7, Math.max(.1, 4.4 - p.h), .7, tint(post, .1)); D.put('box', l, 0, .012, 4.6, .025, 2.6, tint(RED, .7), { b: 0 }); }
    else if (u.k === 'bras') { const y = .62, o = u.side * 2.6; D.put('cyl', l, o, -.5, 1.05, 1.5, 1.05, post, { b: .1 }); for (let i = 0; i < 2; i++) { const a = p.a + i * Math.PI, L = l + Math.cos(a) * ARM, O = o + Math.sin(a) * ARM, L1 = l + Math.cos(a) * 2, O1 = o + Math.sin(a) * 2; D.rod(l, o, y, L, O, y, .46, RED); D.rod(L1, O1, y, l + Math.cos(a) * 2.5, o + Math.sin(a) * 2.5, y, .5, stripe); D.put('ball', L, O, y - .32, .64, .64, .64, RED, { b: 0 }); } D.put('cyl', l, o, 1, 1.15, .22, 1.15, tint(post, -.15), { b: .06 }); }
    else if (u.k === 'billes') { D.put('box', l, 0, .012, W * 2 - .3, .03, 1.7, tint(RED, .7), { b: 0 }); for (const s of [-1, 1]) D.put('box', l, s * 5.1, -.5, 5.2, .5, 2.1, post, { b: .08 }); for (const s of [-1, 1]) for (const k of [-1, 1]) D.put('box', l + k * 1.05, s * 5.2, 0, 5, .3, .22, tint(post, -.12), { b: .04 }); for (const b of p.l) { const k = Math.min(1, (7.2 - Math.abs(b.x)) / .7); if (k <= .02) continue; const z = 1.86 * k; D.roll('ball', l, b.x, .93, z, z, z, RED, b.x / .93, { b: 0, pat: 2 }); } }
    else if (u.k === 'trappes') { const j = p.shy ? Math.sin(t * 55) * .05 : 0, a = p.a + j; for (const s of [-1, 1]) { D.roll('box', l, s * (W - 1.25 * Math.cos(a)), -.12 - 1.25 * Math.sin(a), 2.48, .2, 3.14, p.shy || p.a > 0 ? RED : tint(RED, .35), s * a, { b: .04 }); D.roll('box', l, s * (W - 1.25 * Math.cos(a)), -.105 - 1.25 * Math.sin(a), 1.5, .2, .5, stripe, s * a, { b: .04 }); D.put('box', l, s * W, -.56, .36, .7, 3.24, tint(post, -.1), { b: .05 }); } }
    else if (u.k === 'poing') { const s = u.side, j = p.shy ? Math.sin(t * 60) * .07 : 0, o = s * (3.5 - 3.6 * p.x) + j; D.put('box', l, s * 4.3, -.5, 1.3, 2.7, 2.1, post, { b: .12 }); D.put('box', l, s * 3.62, .25, .1, 1.5, 1.6, tint(RED, .5), { b: .03 }); D.rod(l, s * 4, 1, l, o + s * .5, 1, .34, tint(post, -.25)); D.put('box', l, o + s * .55, .48, .4, 1.04, 1.04, PURE, { b: .12 }); D.put('ball', l, o - s * .1, .25, 1.5, 1.5, 1.5, RED, { b: 0 }); D.put('ball', l - .55, o + s * .02, .75, .7, .62, .62, tint(RED, -.1), { b: 0 }); }
    else if (u.k === 'portes') { const g = p.g * 2.15, j = p.shy ? Math.sin(t * 60) * .05 : 0; D.put('box', l, 0, .012, W * 2 - .3, .03, .95, tint(RED, .7), { b: 0 }); for (const s of [-1, 1]) { D.put('box', l, s * (1.5 + g) + j, .02, 2.6, 2.7, .8, tint(post, -.12), { b: .1 }); for (let i = 0; i < 4; i++) D.put('box', l, s * (.16 + g) + j, .1 + i * .66, .36, .5, .86, RED, { b: .1 }); } }
  }
  /** Un coureur. st : 0 debout, 1 court, 2 en l'air, 3 projeté, 4 aplati, 5 tombé, 6 arrivé. */
  guy(id, x, y, z, a, st, k, run, vo, vl) {
    const sc = this.sc, col = PAL[SLOT[id]], yaw = -a, F = [Math.sin(a), -Math.cos(a)], S = [Math.cos(a), Math.sin(a)]; let R = qyaw(yaw + (st === 6 ? Math.sin(performance.now() / 260) * .5 : 0)), sq = 1, u = st === 1 ? Math.sin(run) : 0, hop = st === 1 ? Math.abs(Math.cos(run)) * .13 : st === 6 ? Math.abs(Math.sin(performance.now() / 170)) * .7 : st === 0 ? Math.sin(performance.now() / 300) * .025 : 0;
    if (st === 3) { x += (S[0] * vo + F[0] * vl) * k; z += (S[1] * vo + F[1] * vl) * k; y += 7 * k - 13 * k * k; R = qmul(tilt(F[0] * -vo + S[0] * -vl, F[1] * -vo + S[1] * -vl, -k * 11), R); } else if (st === 4) sq = lerp(1, .1, clamp(k / .06, 0, 1)) + (k > .8 ? (k - .8) * .3 : 0); else if (st === 5) { y -= 15 * k * k; R = qmul(tilt(S[0], S[1], -k * 3), R); }
    bloc(sc, x, y, z, R, col, { sq, u, hop, air: st === 2 || st === 3, up: st === 6 });
  }
}
