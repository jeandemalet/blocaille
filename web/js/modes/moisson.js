import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { World, Ring, judge, pilot, reel, craft, aim, dist, seat, turn, tint, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { rng, mix, sac } from '../core/util.js';
import { solo, fence, stone } from './cogne.js';

/* ---------- Moisson ----------
 * Un champ de blé pour tous. La machine fauche toute seule et laisse des bottes derrière elle : à toi de revenir les prendre avant les autres. */
const LOAD = 22, GROW = 15, TOP = 4, r2 = v => Math.round(v * 100) / 100, STRAW = rgb('#E9BE4E'), DRY = rgb('#D29A35'), TIE = rgb('#6E4420'), DARK = [.15, .16, .19], WHITE = [1, 1, 1], width = lv => .95 + lv * .27, level = n => clamp(Math.floor((n ?? 0) / 7), 0, TOP);
/** Les champs : ce que le blé laisse libre, avec un point tourné au hasard, sa distance au centre et son angle. */
const mod = (a, b) => (a % b + b) % b, FIELDS = [
  () => false, (x, z) => Math.abs(x) < 1.1 || Math.abs(z) < 1.1, (x, z, d, a, R) => Math.abs(d - R * .52) < 1.1, x => mod(x, 6.5) < 1.5, (x, z, d, a, R) => d < R * .28, (x, z) => mod(x, 8) < 1.3 || mod(z, 8) < 1.3,
  (x, z, d, a, R) => d > 2 && Math.abs(Math.sin(a * 1.5)) * d < 1.1, (x, z, d, a, R) => Math.abs(x - Math.sin(z * .45) * 3.2) < 1.3, (x, z, d, a, R) => mod(d - a / TAU * 7, 7) < 1.5, (x, z, d, a, R) => Math.hypot(Math.abs(x) - R * .42, z) < R * .19 || Math.hypot(x, Math.abs(z) - R * .42) < R * .19,
];
/** Les cultures : la tête, la tige. */
const CROPS = [['#E9BE4E', '#D29A35'], ['#9A7FD0', '#7FA08A'], ['#F0D544', '#8DB52B'], ['#E8879B', '#7FA08A'], ['#F1F1EC', '#A78B62'], ['#DE7B34', '#8DB52B']];
/** Le champ : une case par unité, avec l'heure de sa dernière coupe. */
class Field {
  constructor(R, seed = 0) { const f = sac(seed, FIELDS, 1)[0], turn = rng(mix(seed, 7700))() * TAU, ca = Math.cos(turn), sa = Math.sin(turn); this.R = R; this.n = Math.ceil(R); this.w = this.n * 2 + 1; this.t = new Float64Array(this.w * this.w).fill(-99); this.in = new Uint8Array(this.w * this.w); for (let j = 0; j < this.w; j++) for (let i = 0; i < this.w; i++) { const x = i - this.n, z = j - this.n, d = Math.hypot(x, z); if (d < R - .9 && !f(x * ca + z * sa, z * ca - x * sa, d, Math.atan2(z * ca - x * sa, x * ca + z * sa), R)) this.in[j * this.w + i] = 1; } }
  ripe(i, t) { return this.in[i] && t - this.t[i] > GROW; }
  /** Les cases que la barre de coupe attrape. */
  mow(b, lv, t, f) { const ca = Math.cos(b.dir), sa = Math.sin(b.dir), W = width(lv), X = b.x + ca * 1.05, Z = b.z + sa * 1.05, m = Math.ceil(W + .6), x0 = Math.round(X) + this.n, z0 = Math.round(Z) + this.n; for (let j = Math.max(0, z0 - m); j <= Math.min(this.w - 1, z0 + m); j++) for (let i = Math.max(0, x0 - m); i <= Math.min(this.w - 1, x0 + m); i++) { const k = j * this.w + i; if (!this.ripe(k, t)) continue; const u = i - this.n - X, v = j - this.n - Z; if (Math.abs(u * ca + v * sa) < .62 && Math.abs(v * ca - u * sa) < W) { this.t[k] = t; f(k); } } }
}
class Farm extends World {
  drive(b, dt) { const d = b.a === null ? 0 : turn(b.dir, b.a), q = b.lv ?? 0; b.dir += clamp(d, -(4.6 - q * .35) * dt, (4.6 - q * .35) * dt); const v = b.a === null ? 0 : this.v * (b.hot > 0 ? 2.1 : 1), k = Math.min(1, dt * (b.hot > 0 ? 9 : 5)); b.vx += (Math.cos(b.dir) * v - b.vx) * k; b.vz += (Math.sin(b.dir) * v - b.vz) * k; }
}
const farm = n => new Farm({ R: 13 + n * 1.6, v: 6.6, bump: .7, moods: ['vite', 'choc', 'eclair', 'nuit'], dash: 5, cool: 2.4 });
export const moisson = solo({
  id: 'moisson', name: 'Moisson', secs: 80, rule: 'Fauche le champ, puis ramasse les bottes avant les autres.',
  how: 'Ta machine laisse une botte derrière elle chaque fois qu\'elle est pleine. Une botte vaut un point, une dorée trois, et n\'importe qui peut la prendre. Toutes les sept bottes, ta barre s\'élargit. L\'éclair te lance : celui que tu percutes perd deux bottes. Le champ change à chaque partie.',
  art: L('M5 13V4M5 6L2.800 4M5 6L7.200 4M5 9.500L2.800 7.500M5 9.500L7.200 7.500M11 13V4M11 6L8.800 4M11 6L13.200 4M11 9.500L8.800 7.500M11 9.500L13.200 7.500', 'Y', 1.7) + Q(13, 11, 9, 'O', 2) + L('M16 11V20M19 11V20', 'R', 1.4) + L('M2 21.500H22', 'G', 1.8), demo: reel(() => moisson, { n: 4, span: 10, seed: 10 }),
  server(s, k) {
    const n = s.ids.length, W = farm(n), F = new Field(W.R, s.seed), B = new Map(); let no = 0; const drop = (x, z, v, t) => { const d = Math.hypot(x, z), m = W.R - 1; if (d > m) { x *= m / d; z *= m / d; } B.set(++no, { x, z, v, t: W.t + t }); return [no, r2(x), r2(z), v]; }; return judge(s, k, W, {
      seat: (_, j, i) => seat(n, i, W.R * .66), fresh: () => ({ r: 1, load: 0, made: 0, lv: 0 }), more: b => [r2(b.dir), b.load],
      hit(a, b) { const l = []; let who = null, by = null; for (const [x, y] of [[a, b], [b, a]]) { if (!(y.hot > 0) || x.shy > W.t) continue; const m = Math.min(2, s.score[x.id]); if (m < 1) continue; x.shy = W.t + 1; s.add(x.id, -m); for (let i = 0; i < m; i++) { const q = s.rng() * TAU, e = 1.8 + s.rng() * 1.4; l.push(drop(x.x + Math.cos(q) * e, x.z + Math.sin(q) * e, 1, .4)); } who = x.id; by = y.id; } if (who !== null) s.all({ g: l, o: who, by }); },
      tick() {
        const cut = []; for (const b of W.l) { b.lv = level(s.score[b.id]); F.mow(b, b.lv, W.t, i => { cut.push(i); b.load++; }); if (b.load >= LOAD) { b.load -= LOAD; b.made++; s.all({ g: [drop(b.x - Math.cos(b.dir) * 1.7, b.z - Math.sin(b.dir) * 1.7, b.made % 5 ? 1 : 3, .35)], m: b.id }); } for (const [i, o] of B) if (W.t > o.t && dist(b, o) < b.r + .75) { B.delete(i); s.add(b.id, o.v); s.all({ p: i, w: b.id }); } } if (cut.length) s.all({ c: cut });
      },
    });
  },
  client: (g, k) => new Harvest(g, k),
  bot(b, k) {
    const W = farm(b.ids.length), F = new Field(W.R, b.seed), B = new Map(); let wait = 0, dir = 0, till = 0; return pilot(b, k, W, (me, l, t) => {
      let go = null, best = 5.5 + b.level * 3; for (const o of B.values()) { const d = dist(me, o) / (o.v > 1 ? 1.7 : 1) + Math.abs(turn(me.dir, aim(me, o))) * .7; if (d < best) { best = d; go = o; } } const near = l.filter(o => dist(me, o) < 4.5 && Math.abs(turn(me.dir, aim(me, o))) < .35)[0], hit = !!near && t > wait && b.rng() < b.level * .3; if (hit) wait = t + 3; if (go) return [aim(me, go), hit];
      if (t > till) { till = t + .45; let top = -1; for (let i = 0; i < 14; i++) { const a = me.dir + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .42; let q = 0; for (let d = 1; d < 9; d++) for (const o of [-1, 0, 1]) { const x = Math.round(me.x + Math.cos(a) * d - Math.sin(a) * o) + F.n, z = Math.round(me.z + Math.sin(a) * d + Math.cos(a) * o) + F.n; if (x >= 0 && z >= 0 && x < F.w && z < F.w && F.ripe(z * F.w + x, t)) q += 1.4 - d * .1; } q -= i * .35; if (q > top) { top = q; dir = a; } } } return [dir, hit];
    }, { more(o, [a, load]) { o.dir = a; o.load = load; }, on(d) { if (d.g) for (const [i, x, z, v] of d.g) B.set(i, { x, z, v }); if (d.p) B.delete(d.p); if (d.c) for (const i of d.c) F.t[i] = b.t(); } });
  },
});
class Harvest extends Ring {
  constructor(g, k) { super(g, k, farm(g.ids.length), true); this.F = new Field(this.W.R, g.seed); [this.top, this.stem] = sac(g.seed, CROPS, 1, 3)[0].map(rgb); this.B = new Map(); this.th.icon = 'bolt'; }
  body() { return { r: 1, load: 0, lv: 0, big: 0 }; } born(b) { b.load = 0; } more(b, [dir, load]) { b.dir += turn(b.dir, dir) * (b.id === this.g.id ? .15 : .45); b.load = load; }
  chaff(i, col) { const x = i % this.F.w - this.F.n, z = (i / this.F.w | 0) - this.F.n; if (this.sc.vp && this.seen(x, z)) this.boom(x, .5, z, col ?? this.top, 1, 3.4, .3); }
  hear(d, now) {
    const { g, W, F } = this; if (d.c) for (const i of d.c) { if (W.t - F.t[i] > GROW) this.chaff(i); F.t[i] = W.t; }
    if (d.g) { const o = d.o === undefined ? null : W.b.get(d.o), m = d.m === undefined ? null : W.b.get(d.m), a = o ?? m; for (const [i, x, z, v] of d.g) this.B.set(i, { x, z, v, t: now, from: a && { x: a.x, z: a.z } }); if (o) { if (d.o === g.id) { g.sfx('steal'); g.buzz('twice'); g.fx.shake(12); g.gain(-d.g.length, g.W / 2, g.area.y + g.area.h * .34, { size: 36, color: COL[1] }); } else if (d.by === g.id) { chord(2, 4, .7); g.buzz('heavy'); } } else if (d.m === g.id) { g.sfx('drop', { vol: .5 }); g.buzz('click'); } }
    if (d.p) { const o = this.B.get(d.p); this.B.delete(d.p); if (o) { this.boom(o.x, .5, o.z, o.v > 1 ? rgb(COL[3]) : STRAW, 9, 4.4, .26); if (d.w === g.id) { this.row = now - (this.ate ?? 0) < 1500 ? Math.min(9, this.row + 1) : 0; this.ate = now; g.note(3 + this.row, { vol: .7 }); g.sfx('pick', { vol: .5 }); g.buzz('click'); if (this.sc.vp) { const p = this.sc.spot(o.x, 1.6, o.z); g.gain(o.v, p.x, p.y, { size: o.v > 1 ? 38 : 26 }); } if (o.v > 1) chord(3, 5, .7); } } }
  }
  bale(x, y, z, v, yaw, s = 1) { const { sc } = this, c = v > 1 ? rgb(COL[3]) : tint(STRAW, .5); sc.put('box', x, y, z, 1.34 * s, .8 * s, .92 * s, c, { b: .12, yaw, pat: v > 1 ? 5 : 0 }); for (const e of [-.34, .34]) sc.put('box', x + Math.cos(yaw) * e * s, y - .01, z - Math.sin(yaw) * e * s, .13 * s, .84 * s, .96 * s, v > 1 ? WHITE : TIE, { b: .03, yaw }); }
  machine(b, now) {
    const { sc } = this, a = this.dim(b), o = { a }, c = this.col(b.id), lv = level(this.g.scores?.[b.id]), W = width(b.big = lerp(b.big ?? lv, lv, .1)) * 2, v = Math.hypot(b.vx, b.vz), roll = b.spin = (b.spin ?? 0) + v * .04, put = craft(sc, b.x, Math.abs(Math.sin(roll * 3)) * .04, b.z, b.dir, 1); put('box', -.12, .42, 0, 1.7, .62, 1.12, c, { b: .13, ...o }); put('box', -.62, .98, 0, .72, .22, .9, tint(c, -.22), { b: .07, ...o }); put('box', .3, .98, 0, .74, .62, .84, tint(DARK, .2), { b: .08, ...o }); put('box', .28, 1.56, 0, .9, .13, 1, tint(c, .3), { b: .05, ...o }); put('cyl', -.6, 1.1, .3, .17, .55, .17, DARK, { b: .03, ...o });
    for (const [x, r] of [[.52, .82], [-.72, .6]]) for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) { const q = [0, 0, Math.sin(i * .39 - roll * .7), Math.cos(i * .39 - roll * .7)], ca = Math.cos(b.dir / -2), sa = Math.sin(b.dir / -2), z = [sa * q[2], sa * q[3], ca * q[2], ca * q[3]]; const h = r / 2, sn = 2 * q[2] * q[3], cs = 1 - 2 * q[2] * q[2]; put('box', x + sn * h, r / 2 - cs * h, s * .62, r, r, .27, i ? tint(DARK, .1) : DARK, { b: .1, q: z, ...o }); } put('box', x, r / 2 - .1, s * .74, .2, .2, .1, tint(c, .4), { b: .04, ...o }); }
    put('box', 1.05, .1, 0, .34, .3, W, tint(c, -.12), { b: .06, ...o }); for (const s of [-1, 1]) put('box', 1.24, .06, s * W / 2, .72, .5, .1, c, { b: .04, ...o }); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU - roll * 3; put('box', 1.32 + Math.cos(q) * .3, .4 + Math.sin(q) * .3, 0, .09, .09, W - .14, i & 1 ? WHITE : tint(c, .5), { b: .02, ...o }); }
    if (b.hot > 0) this.boom(b.x - Math.cos(b.dir), .3, b.z - Math.sin(b.dir), tint(c, .4), 1, 3, .2); b.full = lerp(b.full ?? 0, b.load / LOAD, .2);
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, F, g } = this, now = performance.now(); this.shoot(w.x, w.z, 14.5, dt); const D = T.dark; sc.ground.a = rgb(D ? '#33302A' : '#CDB28B'); sc.ground.b = rgb(D ? '#3C382F' : '#C2A67E'); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]);
    const m = this.me; if (m?.on && g.live() && t > 0 && !this.demo) { let k = 0; F.mow(m, level(g.scores[g.id]), W.t, i => { this.chaff(i); k++; }); if (k && now - (this.snip ?? 0) > 85) { this.snip = now; g.sfx('slice', { vol: .16, rate: 1.4 + Math.random() * .5 }); g.buzz('tick'); } }
    // Le blé ondule ; là où il est coupé, il repousse petit à petit.
    const gold = D ? tint(this.top, -.16) : this.top, low = D ? tint(this.stem, -.2) : this.stem; for (let j = 0; j < F.w; j++) for (let i = 0; i < F.w; i++) { const k = j * F.w + i; if (!F.in[k]) continue; const x = i - F.n, z = j - F.n; if (!this.seen(x, z, .6)) continue; const u = clamp((W.t - F.t[k]) / GROW, 0, 1), q = (i * 37 + j * 91) % 17 / 17, wave = Math.sin(W.t * 1.7 + x * .42 + z * .31), h = u < 1 ? .1 + Math.max(0, u - .35) / .65 * .62 : 1.02 + q * .16 + wave * .07; if (u < .4) { sc.put('box', x + q * .3 - .15, 0, z, .16, .13, .16, low, { b: 0, yaw: q * 3 }); continue; } const s = u < 1 ? .55 : .8, sx = wave * .07 * (u < 1 ? .3 : 1); sc.put('box', x, 0, z, s, h * .72, s, low, { b: .05, yaw: q * .5 }); sc.put('box', x + sx, h * .5, z, s + .1, h * .5, s + .1, u < 1 ? tint(gold, -.12) : tint(gold, q * .22), { b: .13, yaw: q * .5 }); }
    for (const [i, o] of this.B) { if (!this.seen(o.x, o.z, 1)) continue; const u = clamp((now - o.t) / 380, 0, 1), x = o.from ? lerp(o.from.x, o.x, u) : o.x, z = o.from ? lerp(o.from.z, o.z, u) : o.z; this.bale(x, Math.sin(u * Math.PI) * 1.5 + (u >= 1 ? Math.abs(Math.sin(now / 330 + i)) * .12 : 0), z, o.v, i * 1.3 + (1 - u) * 5); sc.put('halo', x, .05, z, 2.5, .01, 2.5, o.v > 1 ? rgb(COL[3]) : WHITE, { pat: 6, a: .6 }); }
    for (const b of W.l) { this.machine(b, now); this.name(b.id, b.x, 2.9, b.z); } this.falls(dt, () => { }); this.shards(dt); this.end(c); if (this.demo || !m?.on) return; const p = sc.spot(m.x, 0, m.z + 1.9), L = 54; c.fillStyle = T.bg; c.beginPath(); c.roundRect(p.x - L / 2 - 2, p.y - 2, L + 4, 11, 5.5); c.fill(); c.fillStyle = T.line; c.beginPath(); c.roundRect(p.x - L / 2, p.y, L, 7, 3.5); c.fill(); c.fillStyle = g.color(g.id); c.beginPath(); c.roundRect(p.x - L / 2, p.y, Math.max(7, L * clamp(m.full, 0, 1)), 7, 3.5); c.fill();
  }
}
