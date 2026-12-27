// À l'ombre : des glaçons sous un soleil qui tourne. L'ombre des tours est le seul abri, et elle bouge.
import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, seat, tint, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, seatsOf } from './cogne.js';
import { soon } from './surprises.js';

const SECS = 90, LAST = 15, MELT = 6.5, FREEZE = 3.4, H0 = 3.3, r2 = v => Math.round(v * 100) / 100, WHITE = [1, 1, 1], GOLD = rgb(COL[3]), PUFF = [[0, 0, 1.9], [1.7, .4, 1.3], [-1.7, .3, 1.4], [.5, -1, 1.4]];
/** Ce qui arrive en cours de partie. Le nom, la couleur de l'annonce, la durée. */
const EVENTS = { eclipse: ['Une éclipse', 6, 6.5], canicule: ['Canicule, tout vaut double', 1, 8] };
/** Les décors : tours fines, grosses tours, parasols, allées. [tours, parasols, rayon, hauteur] */
const PLANS = [
  n => ({ n: 13 + n * 2, p: 2, r: [.7, 1], h: [3.2, 4.4] }), n => ({ n: 6 + n, p: 2, r: [1.7, 2.6], h: [2, 3] }), n => ({ n: 4 + n, p: 7 + n, r: [.8, 1.5], h: [2.4, 3.6] }), n => ({ n: 9 + n, p: 4, r: [.8, 2.2], h: [2, 4.2] }),
  (n, R) => ({ n: 9 + n, p: 4, r: [.9, 1.3], h: [2.6, 3.8], at: [[0, 0, 2.8, 3], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i * TAU / 8) * R * .55, Math.sin(i * TAU / 8) * R * .55, 1.1, 3.4])] }), (n, R, r) => { const a = r() * TAU, c = Math.cos(a), s = Math.sin(a); return { n: 10 + n, p: 3, r: [.8, 1.2], h: [2.6, 3.6], at: [-2, -1, 1, 2].flatMap(i => [-2, -1, 0, 1, 2].map(j => [c * i * R * .27 - s * j * R * .3, s * i * R * .27 + c * j * R * .3, .95, 3])) }; },
];
class Oasis extends World {
  constructor(seed, n) {
    const r = rng(mix(seed, 9410)), R = 16 + n * 1.5, plan = sac(seed, PLANS, 1, 61)[0](n, R, r), all = [], fits = (x, z, q) => Math.hypot(x, z) < R - q - 1.8 && all.every(e => Math.hypot(e.x - x, e.z - z) > e.r + q + 2.1) && seatsOf(n, R * .62).every(([X, Z]) => Math.hypot(X - x, Z - z) > q + 1.6);
    const put = (x, z, q, h, o) => fits(x, z, o ? 1 : q) && all.push({ x, z, r: q, h, c: 1 + r.int(7), ...o }); for (const [x, z, q, h] of plan.at ?? []) put(x, z, q, h); for (let i = 0; i < 260 && all.length < plan.n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R; put(Math.cos(a) * d, Math.sin(a) * d, r.range(...plan.r), r.range(...plan.h)); } const N = all.length; for (let i = 0; i < 200 && all.length < N + plan.p; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R; put(Math.cos(a) * d, Math.sin(a) * d, r.range(1.7, 2.2), H0, { top: true }); }
    super({ R, v: 7.4, acc: 40, bump: .9, dash: 8.5, cool: 1.8, moods: ['vite', 'choc', 'eclair'], walls: all.map(e => e.top ? { x: e.x, z: e.z, r: .2, y: e.h } : { x: e.x, z: e.z, r: e.r, y: e.h }) }); this.all = all; this.day = 0;
    // La journée : d'où part le soleil, dans quel sens, quand il repart à l'envers, et quand il est haut
    this.az = r() * TAU; this.way = r() < .5 ? -1 : 1; this.speed = r.range(.1, .14); this.back = r.range(34, 52); this.kind = r.int(3); const [a, b] = sac(seed, Object.keys(EVENTS), 2, 62); this.plan = [[a, r.range(17, 24)], [b, r.range(58, 64)]]; this.puffs = Array.from({ length: 2 + (n > 3) }, (_, i) => ({ a: r() * TAU, w: r.range(.05, .09) * (i % 2 ? -1 : 1), e: r.range(.35, .75), k: r.range(.6, 1) }));
  }
  /** L'ombre d'une tour d'un mètre : sa direction et sa longueur. Courte à midi. */
  sun(t = this.day) { t = Math.max(0, t); const a = this.az + this.way * this.speed * (t < this.back ? t : 2 * this.back - t), u = clamp(t / SECS, 0, 1), k = this.kind === 0 ? 1 - u : this.kind === 1 ? Math.sin(u * Math.PI) * .9 + .06 : .5 + .5 * Math.cos(u * Math.PI * 3), L = lerp(.38, 1.5, k); return [Math.cos(a) * L, Math.sin(a) * L, L]; }
  now(k, t = this.day) { return this.plan.some(([e, at]) => e === k && t > at && t < at + EVENTS[k][2]); }
  cloud(e, t = this.day) { const a = e.a + t * e.w; return [Math.cos(a) * this.R * e.e, Math.sin(a * 1.3) * this.R * e.e * e.k]; }
  /** Est-on à l'ombre ? */
  shade(x, z) {
    if (this.now('eclipse')) return true; const [ux, uz, L] = this.sun(); for (const e of this.all) { const X = x - e.x, Z = z - e.z; if (e.top) { if (Math.hypot(X - ux * e.h, Z - uz * e.h) < e.r) return true; continue; } const l = L * e.h, k = clamp((X * ux + Z * uz) / L, 0, l) / L; if (Math.hypot(X - ux * k, Z - uz * k) < e.r) return true; }
    return this.puffs.some(e => { const [X, Z] = this.cloud(e); return PUFF.some(([a, b, q]) => Math.hypot(x - X - a, z - Z - b) < q); });
  }
  /** Les endroits où se cacher. */
  dens() { const [ux, uz, L] = this.sun(); return [...this.all.map(e => { const d = e.top ? e.h : Math.max((e.r + .75) / L, e.h * .55); return { x: e.x + ux * d, z: e.z + uz * d, q: e.top ? e.r : e.r + .4 }; }), ...this.puffs.map(e => { const [x, z] = this.cloud(e); return { x, z, q: 2 }; })].filter(e => Math.hypot(e.x, e.z) < this.R - .6 && this.shade(e.x, e.z) && this.open(e.x, e.z, .3)); }
  /** Un gros glaçon pèse, un petit file. */
  pace(b) { return this.v * (1.16 - (b.ice ?? 1) * .16); }
  step(dt) { for (const b of this.l) { const i = b.ice ?? 1; b.r = .5 + i * .3; b.m = .55 + i * .75; } super.step(dt); }
}
const times = b => b.ice > .66 ? 1 : b.ice > .33 ? 2 : 3;

export const ombre = solo({
  id: 'ombre', name: 'À l\'ombre', secs: SECS, rule: 'Tu es un glaçon : ramasse les glaces au soleil, et file à l\'ombre avant de fondre.',
  how: 'Le soleil tourne, et l\'ombre des tours avec lui. À l\'ombre, tu regèles. Au soleil, tu fonds : tu deviens petit et rapide, et les glaces te rapportent deux fois, puis trois fois plus. Avec l\'éclair, pousse les autres hors de leur ombre : trois points si l\'un d\'eux fond. Les nuages font une ombre qui voyage. Une éclipse cache le soleil, la canicule fait fondre plus vite, et les quinze dernières secondes comptent double, avec le soleil au plus haut.',
  art: O(17.500, 6, 3.6, 'Y') + Q(4, 10, 9.500, 'B', 2) + Q(6, 12, 2.4, 'W', .8) + P('M13.500 19.500L22 21.500H4L4 19.500Z', 'K'), demo: reel(() => ombre, { n: 4, secs: 10, seed: 2, span: 12, from: 5 }),
  server(s, k) {
    const n = s.ids.length, W = new Oasis(s.seed, n), S = new Map(); let no = 0, next = 0, gold = 9; const FULL = 26 + n * 7, two = () => s.t() > SECS - LAST ? 2 : 1;
    /** Une glace, presque toujours en plein soleil. */
    const grow = q => { for (let i = 0; i < 14; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1.4), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!W.open(x, z, .7) || (q || s.rng() < .8) && W.shade(x, z) && !W.now('eclipse') || [...S.values()].some(e => Math.hypot(e.x - x, e.z - z) < 1.3)) continue; S.set(++no, { x, z, q }); return [no, r2(x), r2(z), q]; } };
    const J = judge(s, k, W, {
      seat: (_, j, i) => seat(n, i, W.R * .62), body: () => ({ ice: 1 }), fresh: () => ({ ice: 1 }), more: b => [Math.round(b.ice * 100)],
      spot: () => { const l = W.dens().filter(e => W.l.every(b => dist(b, e) > 3)); if (!l.length) return W.spot(s.rng); const e = s.rng.pick(l); return [e.x, e.z]; },
      dead(id, by, b) { if (by !== null && by !== undefined && by !== id) { s.add(by, 3 * two()); s.all({ pr: by, p: 3 * two(), at2: [r2(b.x), r2(b.z)] }); } },
      init() { s.all({ g: Array.from({ length: FULL }, () => grow(0)).filter(Boolean) }); },
      tick(t, dt) {
        W.day = t; const hot = W.now('canicule', t), out = []; if (t > next && S.size < FULL + (W.now('eclipse') ? 14 : 0)) { next = t + (W.now('eclipse') ? .08 : .2); const e = grow(0); if (e) out.push(e); } if (t > gold) { gold = t + 7; const e = grow(1); if (e) out.push(e); } if (out.length) s.all({ g: out });
        for (const b of W.l) {
          if (b.safe < W.t) b.ice = clamp(b.ice + (W.shade(b.x, b.z) ? dt / FREEZE : -dt / MELT * (hot ? 1.5 : 1)), 0, 1); if (b.ice <= 0) { J.kill(b.id, W.t - b.byT < 2.6 ? b.by : null, 'fond'); continue; }
          for (const [i, e] of S) if (Math.hypot(e.x - b.x, e.z - b.z) < b.r + .5) { S.delete(i); const p = (e.q ? 4 : 1) * times(b) * two() * (hot ? 2 : 1); s.add(b.id, p); s.all({ u: i, w: b.id, p }); }
        }
      },
    }); return J;
  },
  client: (g, k) => new Heat(g, k),
  bot(b, k) {
    const W = new Oasis(b.seed, b.ids.length), S = new Map(); let hide = true, goal = null, plan = 0, dash = 0; const nerve = lerp(2.6, .8, b.level) + b.rng() * .5; return pilot(b, k, W, (me, l, t) => {
      W.day = t; const ice = me.ice ?? 1, sun = !W.shade(me.x, me.z), dens = W.dens(), cost = e => dist(me, e) + l.filter(o => dist(o, e) < 1.4).length * 1.5, den = dens.sort((a, c) => cost(a) - cost(c))[0], back = den ? Math.max(0, dist(me, den) - den.q * .5) / 7 : 0; const left = ice * MELT / (W.now('canicule') ? 1.5 : 1);
      if (W.now('eclipse')) hide = false; else if (sun && left < back + nerve) hide = true; else if (!sun && ice > lerp(.96, .7, b.level)) hide = false;
      if (hide && den) { const d = dist(me, den); if (!sun && d < .5) { const o = l.find(o => dist(o, me) < 1.9); if (o && b.rng() < b.level * .5 && t > dash) { dash = t + 2.2; return [aim(me, o), 1]; } return [null, 0]; } return [aim(me, den), sun && left < 1.6 && t > dash && (dash = t + 2) > 0]; }
      if (t > plan || goal !== null && !S.has(goal)) { plan = t + 1; goal = null; let top = 0; for (const [i, e] of S) { const d = dist(me, e), q = (e.q ? 4 : 1) / (d + 1.2) * (l.some(o => dist(o, e) < d - .5) ? .5 : 1); if (d / 7 < left - nerve * .7 && q > top) { top = q; goal = i; } } } const e = S.get(goal); return e ? [aim(me, e), 0] : den ? [aim(me, den), 0] : [null, 0];
    }, { more(o, [i]) { o.ice = i / 100; }, on(d) { if (d.g) for (const [i, x, z, q] of d.g) S.set(i, { x, z, q }); if (d.u) S.delete(d.u); } });
  },
});

class Heat extends Ring {
  constructor(g, k) { super(g, k, new Oasis(g.seed, g.ids.length), true); this.S = new Map(); this.wet = []; this.dark = 0; this.beat = 0; }
  body() { return { ice: 1 }; } born(b) { b.ice = 1; b.show = 1; } more(b, [i]) { b.ice = i / 100; }
  fell(b, d) { this.boom(b.x, .3, b.z, rgb(COL[2]), 10, 5, .24); this.boom(b.x, .3, b.z, WHITE, 8, 4, .2); this.wet.push({ x: b.x, z: b.z, t: performance.now(), r: 1.5 }); if (d.x === this.g.id) this.g.fx.text(this.g.W / 2, this.g.area.y + this.g.area.h * .22, 'Fondu', { size: 34, color: COL[2] }); }
  hear(d, now) {
    const { g, W } = this; if (d.g) for (const [i, x, z, q] of d.g) { this.S.set(i, { x, z, q, t: this.demo ? 0 : now + (d.g.length > 3 ? Math.random() * 400 : 0) }); if (q) g.sfx('pop', { rate: 1.4, vol: .4 }); }
    if (d.pr === g.id) { const p = this.sc.vp && this.sc.spot(d.at2[0], 1.5, d.at2[1]); if (p) g.gain(d.p, p.x, p.y, { size: 38 }); chord(3, 5, .8); }
    if (d.u) { const e = this.S.get(d.u), b = W.b.get(d.w), me = d.w === g.id; this.S.delete(d.u); if (!e) return; this.boom(e.x, .5, e.z, e.q ? GOLD : ICE[d.u % 5], e.q ? 12 : 5, 4, .18); if (me) { this.run_ = now - (this.ate ?? 0) < 1200 ? Math.min(12, this.run_ + 1) : 0; this.ate = now; g.sfx(e.q ? 'done' : 'pop', { rate: 1 + this.run_ * .05, vol: .7 }); g.buzz(e.q ? 'heavy' : 'tick'); if (b && this.sc.vp) { const p = this.sc.spot(b.x, 2, b.z); g.gain(d.p, p.x, p.y, { size: d.p > 3 ? 40 : 22 + d.p * 4 }); } } }
  }
  /** Une tour, en trame si elle me cache. */
  tower(e) { const { sc } = this, m = this.view, c = tint(rgb(COL[e.c]), T.dark ? -.1 : .14), h = e.h, near = Math.abs(m.x - e.x) < e.r + .9 && m.z < e.z && m.z > e.z - h * .85 - e.r, a = near ? .45 : 1; if (e.top) { sc.put('cyl', e.x, 0, e.z, .9, .22, .9, rgb(T.dark ? '#59616E' : '#AEB5C0'), { b: .08 }); sc.put('cyl', e.x, 0, e.z, .22, h, .22, WHITE, { b: .03 }); const A = Math.hypot(m.x - e.x, m.z - e.z + 1.4) < e.r + 1.2 ? .5 : 1; sc.put('cone', e.x, h - .1, e.z, e.r * 2, 1, e.r * 2, c, { b: 0, a: A }); sc.put('cyl', e.x, h - .22, e.z, e.r * 2, .16, e.r * 2, WHITE, { b: .04, a: A }); sc.put('ball', e.x, h + .78, e.z, .34, .34, .34, WHITE, { b: 0 }); return; }
    sc.put('cyl', e.x, 0, e.z, e.r * 2, h, e.r * 2, c, { b: .14, a }); sc.put('cyl', e.x, h - .04, e.z, e.r * 1.5, .14, e.r * 1.5, tint(c, .32), { b: .05, a }); }
  /** Une glace à l'eau, ou un cornet doré. */
  treat(i, e, now) { const { sc } = this, s = clamp((now - e.t) / 240, 0, 1) * 1.3; if (s <= 0) return; const y = .28 + Math.sin(now / 300 + i) * .07, a = now / 900 + i; if (e.q) { sc.put('cyl', e.x, 0, e.z, 1.7 * s, .05, 1.7 * s, tint(GOLD, T.dark ? -.5 : .6), { b: .02, pat: 4 }); for (let i = 0; i < 4; i++) sc.put('cyl', e.x, y + i * .16 * s, e.z, (.2 + i * .13) * s, .2 * s, (.2 + i * .13) * s, rgb(i % 2 ? '#C98B4A' : '#DBA161'), { b: .03 }); for (const [X, Y] of [[.19, .64], [-.19, .64], [0, .98]]) sc.put('ball', e.x + Math.cos(a) * X * s, y + Y * s, e.z + Math.sin(a) * X * s, .54 * s, .5 * s, .54 * s, Y > .9 ? WHITE : GOLD, { b: 0 }); return; } const c = ICE[i % 5]; sc.put('box', e.x, y, e.z, .12 * s, .3 * s, .1 * s, rgb('#D9B98C'), { yaw: a, b: .02 }); sc.put('box', e.x, y + .24 * s, e.z, .5 * s, .62 * s, .26 * s, c, { yaw: a, b: .1 }); sc.put('box', e.x, y + .62 * s, e.z, .52 * s, .26 * s, .28 * s, tint(c, .45), { yaw: a, b: .1 }); }
  draw(c, dt, t) {
    const { sc, W, g } = this, now = performance.now(), D = T.dark; W.day = Math.max(0, t); this.run(dt, t); const w = this.view, [ux, uz, L] = W.sun(); { const n = Math.hypot(ux, 1, uz); sc.sun = [-ux / n, 1 / n, -uz / n]; } this.shoot(w.x, w.z, 13.4, dt);
    const ecl = W.now('eclipse'), hot = W.now('canicule'); this.dark = lerp(this.dark, ecl ? 1 : 0, Math.min(1, dt * 4)); const mixc = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), cold = rgb(D ? '#151B25' : '#B3C6DB'), lit = rgb(D ? '#4A505C' : '#F9FAFB'), G = sc.ground; G.a = mixc(hot ? mixc(lit, rgb(COL[7]), .16 + Math.sin(now / 200) * .05) : lit, cold, this.dark); if (D) G.b = rgb('#59606E'); { const e = 1.02 / (.61 + .44 / Math.hypot(ux, 1, uz)); G.a = G.a.map(v => v * e); G.b = G.b.map(v => v * e); } // le sol reste clair, même quand le soleil est bas
    // L'ombre, là où elle protège vraiment
    const band = (x, z, X, Z, r) => { const d = Math.hypot(X - x, Z - z); if (d > .05) sc.put('box', (x + X) / 2, .012, (z + Z) / 2, d, .02, r * 2, cold, { yaw: -Math.atan2(Z - z, X - x), b: 0, pat: 4 }); sc.put('cyl', X, .012, Z, r * 2, .02, r * 2, cold, { b: 0, pat: 4 }); };
    for (const e of W.all) { const X = e.x + ux * e.h, Z = e.z + uz * e.h; if (!this.seen(e.x, e.z, e.r + e.h + 1) && !this.seen(X, Z, e.r)) continue; e.top ? sc.put('cyl', X, .012, Z, e.r * 2, .02, e.r * 2, cold, { b: 0, pat: 4 }) : band(e.x, e.z, X, Z, e.r); this.tower(e); }
    for (const e of W.puffs) { const [x, z] = W.cloud(e); if (this.seen(x, z, 4)) for (const [a, b, r] of PUFF) sc.put('cyl', x + a, .012, z + b, r * 2, .02, r * 2, cold, { b: 0, pat: 4 }); }
    fence(sc, this.R, (a, i) => [i % 2 ? rgb(COL[5]) : D ? rgb('#59616E') : WHITE], .4); this.wet = this.wet.filter(e => now - e.t < 1600); for (const e of this.wet) { const u = (now - e.t) / 1600, r = e.r * (1 - u * u); sc.put('cyl', e.x, .03, e.z, r, .02, r, rgb(D ? '#3E6E92' : '#8FC3E6'), { b: 0, pat: 4 }); } for (const [i, e] of this.S) if (this.seen(e.x, e.z)) this.treat(i, e, now);
    for (const b of W.l) { b.show = lerp(b.show ?? 1, b.ice ?? 1, Math.min(1, dt * 8)); if (!this.seen(b.x, b.z, 1)) continue; const shade = W.shade(b.x, b.z), s = .66 + b.show * .56, col = this.col(b.id), low = b.ice < .33 && !shade && now % 260 < 110; b.drip = (b.drip ?? 0) + dt; if (!shade && b.drip > .12 && t > 0) { b.drip = 0; this.wet.push({ x: b.x + (Math.random() - .5) * .5, z: b.z + (Math.random() - .5) * .5, t: now, r: .3 + Math.random() * .3 }); if (this.wet.length > 150) this.wet.shift(); } hero(sc, b.x, 0, b.z, b.dir, low ? tint(col, .5) : col, { s, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim: this.dim(b) }); if (b.show > .5) sc.put('box', b.x, s * .96, b.z, .7 * s, .12 * b.show, .7 * s, WHITE, { yaw: -b.dir, b: .05, a: this.dim(b) }); this.name(b.id, b.x, 1.9 + b.show * .5, b.z); }
    this.falls(dt, (b, y, u) => { const s = (1 - u) * .6; if (s > .05) hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), { s, squash: 1 }); }); this.shards(dt);
    const eclair = this.S; this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; c.fillStyle = c.strokeStyle = D ? '#3C4654' : '#9FB6CC'; if (ecl) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.lineCap = 'round'; for (const e of W.all) { const X = x + (e.x + ux * e.h) * q, Y = y + (e.z + uz * e.h) * q; if (e.top) { c.beginPath(); c.arc(X, Y, e.r * q, 0, 7); c.fill(); } else { c.lineWidth = e.r * 2 * q; c.beginPath(); c.moveTo(x + e.x * q, y + e.z * q); c.lineTo(X, Y); c.stroke(); } } for (const e of W.puffs) { const [X, Z] = W.cloud(e); c.beginPath(); c.arc(x + X * q, y + Z * q, 2.4 * q, 0, 7); c.fill(); } for (const e of eclair.values()) if (e.q) { c.fillStyle = COL[3]; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, 3, 0, 7); c.fill(); } if (!ecl) { c.fillStyle = COL[3]; c.beginPath(); c.arc(x - ux / L * (r + 4), y - uz / L * (r + 4), 6, 0, 7); c.fill(); } }); if (this.demo) return;
    // La glace qui reste, et ce qu'elle multiplie
    for (const b of W.l) { const p = sc.spot(b.x, 0, b.z + 1.1), me = b.id === g.id, w1 = me ? 54 : 34, h = me ? 8 : 5; if (p.y < g.area.y || p.y > g.H) continue; c.fillStyle = T.line; c.beginPath(); c.roundRect(p.x - w1 / 2, p.y, w1, h, h / 2); c.fill(); const v = b.show ?? 1; c.fillStyle = v > .66 ? COL[2] : v > .33 ? COL[5] : COL[1]; if (v > .04) { c.beginPath(); c.roundRect(p.x - w1 / 2, p.y, Math.max(h, w1 * v), h, h / 2); c.fill(); } const k = times(b); if (me && k > 1) { c.font = '800 17px Lexend, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = T.bg; c.strokeText('x' + k, p.x + w1 / 2 + 6, p.y + 4); c.fillStyle = k === 3 ? COL[1] : T.ink; c.fillText('x' + k, p.x + w1 / 2 + 6, p.y + 4); } }
    const m = this.me; if (m?.on && g.live() && m.ice < .34 && !W.shade(m.x, m.z) && now > this.beat) { this.beat = now + 240 + m.ice * 900; g.sfx('tick', { rate: 1.7 - m.ice, vol: .6 }); g.buzz('tick'); }
    const y = g.area.y + 10; for (const [e, at] of W.plan) { soon(c, g, EVENTS[e][0], at - t, y, EVENTS[e][1]); if (g.live() && t > at && this.saw !== at && t < at + 1) { this.saw = at; g.sfx(e === 'eclipse' ? 'cloche4' : 'warn'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, e === 'eclipse' ? 'Éclipse' : 'Canicule', { size: 36, color: COL[EVENTS[e][1]], dur: 1.2 }); } } soon(c, g, 'Le soleil fait demi-tour', W.back - t, y, 7); soon(c, g, 'Points doubles', SECS - LAST - t, y); if (!this.dbl && t > SECS - LAST && g.live()) { this.dbl = true; g.sfx('warn'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Points doubles', { size: 32, color: COL[3], dur: 1.2 }); }
  }
}
const ICE = [1, 4, 5, 6, 7].map(i => rgb(COL[i]));
