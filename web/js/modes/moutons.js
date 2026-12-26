// Les moutons : ils fuient tout le monde. On se place derrière eux pour les pousser dans son enclos, et on aboie pour ouvrir celui des autres.
import { p as P, l as L, o as O } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, aim, dist, seat, tint, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { chord } from '../core/audio.js';
import { solo, blocksOf, seatsOf, drawWall, fence, stone, edge } from './cogne.js';
import { ground, floor } from '../core/sol.js';

const WHITE = [1, 1, 1], PEN = 2.7, SEE = 4.4, BARK = 6.4, FAST = 6.7, SHOW = 16, r2 = v => Math.round(v * 100) / 100, WOOL = rgb('#F4F1EA'), FACE = rgb('#2B2E36'), GOLD = rgb(COL[3]), WOOD = rgb('#9A6B42'), MEADOW = rgb('#E9F1D6'), FURROW = rgb('#CEDDB0'), HERB = rgb('#A9C46C'), BLADE = rgb('#6E8A3A');
const FIELDS = [[], ['boue'], ['glace'], ['plots'], [], ['plots', 'boue']];
const field = (seed, n) => { const R = 13 + n * 1.35, home = Array.from({ length: n }, (_, i) => seat(n, i, R * .79)), walls = blocksOf(seed, R, 4 + n, seatsOf(n, R * .79), { min: 1.3, max: 2.6, mid: 1.8, pillar: .5, far: 4.4 }); return Object.assign(new World({ R, acc: 38, v: 7.7, bump: .6, dash: 3.5, cool: 2.1, walls, sol: ground(seed, R, home, FIELDS, { walls }), moods: ['glisse', 'vite', 'eclair', 'nuit'] }), { home }); };
/** Le troupeau, chez l'hôte : chacun fuit, suit ses voisins, broute quand on le laisse tranquille. */
class Flock {
  constructor(W, r) { this.W = W; this.r = r; this.m = new Map(); this.no = 0; }
  add(x, z, k = 0) { const o = { i: ++this.no, x, z, vx: 0, vz: 0, a: this.r() * TAU, k, fear: 0, free: 0, rest: 0 }; this.m.set(o.i, o); return o; }
  step(dt, dogs) {
    const { W, r } = this, l = [...this.m.values()], t = W.t; for (const o of l) {
      let ax = 0, az = 0, near = 0, cx = 0, cz = 0, n = 0; for (const b of dogs) { const x = o.x - b.x, z = o.z - b.z, d = Math.hypot(x, z) || .1; if (d > SEE) continue; const k = 1 - d / SEE; ax += x / d * k; az += z / d * k; near = Math.max(near, k); }
      for (const e of l) { if (e === o) continue; const x = e.x - o.x, z = e.z - o.z, d = x * x + z * z; if (d > 12) continue; if (d < 1.1) { const q = Math.sqrt(d) || .1; ax -= x / q * .55; az -= z / q * .55; } else { cx += x; cz += z; n++; } }
      if (near && n) { ax += cx / n * .07; az += cz / n * .07; } if (near && o.free < t) for (const [hx, hz] of W.home) { const x = hx - o.x, z = hz - o.z, q = Math.hypot(x, z); if (q < 6.5 && q > .1) { ax += x / q * .42; az += z / q * .42; } } const d = Math.hypot(o.x, o.z); if (d > W.R - 2.4) { const k = (d - W.R + 2.4) / 2.4 * (near ? .75 : .5); ax -= o.x / d * k; az -= o.z / d * k; }
      let v = 0; if (near || o.fear > t) { const q = Math.hypot(ax, az); if (q > .01) o.a = Math.atan2(az, ax); v = o.fear > t ? 9.4 : lerp(1.8, FAST, Math.min(1, near * 1.7)); if (o.k) v *= 1.14; } else { if (t > o.rest) { o.rest = t + 1 + r() * 3; o.go = r() < .5; o.a += (r() - .5) * 2.4; } v = o.go ? .9 : 0; if (n && o.go) { const e = Math.atan2(cz + az * 3, cx + ax * 3); o.a += Math.sin(e - o.a) * dt; } else if (ax || az) { o.a = Math.atan2(az, ax); v = .8; } }
      const k = Math.min(1, dt * (near ? 7 : 4)); o.vx += (Math.cos(o.a) * v - o.vx) * k; o.vz += (Math.sin(o.a) * v - o.vz) * k; o.x += o.vx * dt; o.z += o.vz * dt; o.r = .55; for (const w of W.walls) if (!w.off) W.wall(o, w.kick ? { ...w, kick: 0 } : w); const e = Math.hypot(o.x, o.z), m = W.R - .6; if (e > m) { o.x *= m / e; o.z *= m / e; }
    }
  }
  bark(b, back) { for (const o of this.m.values()) { const x = o.x - b.x, z = o.z - b.z, d = Math.hypot(x, z) || .1; if (d > BARK) continue; o.a = Math.atan2(z, x); o.fear = this.W.t + .55 * (1 - d / BARK) + .35; void back; } }
}
export const moutons = solo({
  id: 'moutons', name: 'Les moutons', secs: 90, rule: 'Ils te fuient : passe derrière eux et pousse-les dans ton enclos.',
  how: 'Un mouton rentré vaut un point, le mouton doré cinq. L\'éclair fait aboyer : ceux qui sont devant toi détalent. Va aboyer dans l\'enclos d\'un autre, et quatre de ses moutons s\'échappent. Quand tu restes devant ta porte, personne n\'ose entrer. Le pré change à chaque partie.',
  art: O(8, 10.4, 4.8, 'G') + O(14, 11, 4.8, 'G') + O(8, 9, 4.6, 'W') + O(14, 7.8, 5, 'W') + O(17.6, 10.6, 4, 'W') + O(11, 12, 4.6, 'W') + O(5, 11, 3.4, 'K') + O(4.2, 10.2, .8, 'W') + L('M10 16V20.5', 'K', 1.8) + L('M16 15V20.5', 'K', 1.8) + P('M1 21H23V23H1Z', 'L'), demo: reel(() => moutons, { n: 3, span: 10, seed: 6, secs: 9 }),
  server(s, k) {
    const n = s.ids.length, W = field(s.seed, n), F = new Flock(W, s.rng), pens = s.ids.map(() => []), born = l => s.all({ g: l.map(o => [o.i, r2(o.x), r2(o.z), o.k]) }); let more = 0, gold = 11, beat = 0; const away = (x, z, m = PEN + 1.6) => W.home.every(h => Math.hypot(h[0] - x, h[1] - z) > m), place = kind => { for (let i = 0; i < 30; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * W.R * .72, x = Math.cos(a) * d, z = Math.sin(a) * d; if (W.open(x, z, .8) && away(x, z)) return F.add(x, z, kind); } return F.add(0, 0, kind); };
    return judge(s, k, W, {
      seat: (_, i) => { const [x, z] = W.home[i], d = Math.hypot(x, z); return [x * (1 - 4 / d), z * (1 - 4 / d)]; },
      init() { const l = []; for (let g = 0; g < 3 + n; g++) { const o = place(0); l.push(o); for (let i = 0; i < 2 + s.rng.int(3); i++) { const a = s.rng() * TAU, x = o.x + Math.cos(a) * 1.3, z = o.z + Math.sin(a) * 1.3; if (Math.hypot(x, z) < W.R - 1 && W.open(x, z, .6) && away(x, z)) l.push(F.add(x, z)); } } born(l); },
      ev(e) {
        if (e[0] !== 'dash') return; const b = e[1]; F.bark(b); const h = W.home.findIndex(q => Math.hypot(b.x - q[0], b.z - q[1]) < PEN + 1.2), id = s.ids[h]; if (h < 0 || id === b.id || !pens[h].length) return;
        const out = pens[h].splice(-4), l = []; let pts = 0; for (const q of out) { const o = F.add(W.home[h][0] + (s.rng() - .5) * 2, W.home[h][1] + (s.rng() - .5) * 2, q); const x = -W.home[h][0], z = -W.home[h][1]; o.a = Math.atan2(z, x) + (s.rng() - .5) * 1.5; o.fear = W.t + .9; o.free = W.t + 2.2; pts += q ? 5 : 1; l.push(o); } s.add(id, -Math.min(pts, s.score[id])); s.all({ r: l.map(o => [o.i, r2(o.x), r2(o.z), o.k]), h: id, w: b.id });
      },
      tick(t, dt) {
        F.step(Math.min(.05, dt), W.l); for (const o of [...F.m.values()]) { if (o.free > W.t) continue; const h = W.home.findIndex(q => Math.hypot(o.x - q[0], o.z - q[1]) < PEN - .5), id = s.ids[h]; if (h < 0 || !s.alive().includes(id)) continue; F.m.delete(o.i); pens[h].push(o.k); s.add(id, o.k ? 5 : 1); s.all({ p: o.i, w: id }); }
        more += dt; if (more > .9 && F.m.size < 9 + n * 4 && t < s.secs - 5) { more = 0; const l = [place(0)]; if (s.rng() < .4) { const o = l[0]; l.push(F.add(o.x + .9, o.z + .5)); } born(l); } if (t > gold && t < s.secs - 8) { gold = t + 17; born([place(1)]); }
        if (beat++ % 2 === 0) { const l = []; for (const o of F.m.values()) l.push(o.i, Math.round(o.x * 20), Math.round(o.z * 20)); s.all({ m: l }); }
      },
    });
  },
  client: (g, k) => new Bergerie(g, k),
  bot(b, k) {
    const W = field(b.seed, b.ids.length), F = new Map(), me_ = b.ids.indexOf(b.id), home = { x: W.home[me_][0], z: W.home[me_][1] }, held = {}; let goal = null, till = 0, wait = 1.5, raid = 14 + b.rng() * 16, prey = null, end = 0;
    return pilot(b, k, W, (me, l, t) => {
      if (t > raid) { raid = t + 13 + b.rng() * 14; const o = b.ids.filter(i => i !== b.id && (held[i] ?? 0) > 3).sort((x, y) => held[y] - held[x])[0]; if (o !== undefined && b.rng() < .35 + b.level * .4) { prey = o; end = t + 7; } }
      if (prey !== null) { const q = W.home[b.ids.indexOf(prey)], p = { x: q[0], z: q[1] }, d = dist(me, p); if (t > end || (held[prey] ?? 0) < 2) prey = null; else { const go = d < PEN && t > wait; if (go) { wait = t + 2.3; prey = null; } return [aim(me, p), go]; } }
      const free = [...F.values()].filter(o => dist(o, home) > PEN); if (t > till || !F.has(goal)) { till = t + 1 + (1 - b.level); let top = 1e9; goal = null; for (const o of free) { const pals = free.filter(e => e !== o && dist(e, o) < 3).length, q = dist(o, home) * 1.05 + dist(me, o) * .6 - pals * 1.1 - (o.k ? 7 : 0) + b.rng() * 6 * (1 - b.level); if (q < top) { top = q; goal = o.i; } } }
      const o = F.get(goal); if (!o) return [aim(me, { x: 0, z: 0 }), false]; const dh = dist(o, home) || .1, hx = (o.x - home.x) / dh, hz = (o.z - home.z) / dh, vx = me.x - o.x, vz = me.z - o.z, d = Math.hypot(vx, vz) || .1, side = (vx * hx + vz * hz) / d;
      if (side > .72) { const go = t > wait && d < 3.6 && side > .9 && dh < 8 && b.rng() < .1 + b.level * .3; if (go) wait = t + 3; const p = { x: o.x + hx * 1.5, z: o.z + hz * 1.5 }; return [d < 1.3 || dist(me, p) < .35 ? null : aim(me, p), go]; }
      const turn = Math.sign(vx * hz - vz * hx) || 1, a = Math.atan2(vz, vx) + turn * (side < -.3 ? .8 : .6), q = 3.7; return [aim(me, { x: o.x + Math.cos(a) * q, z: o.z + Math.sin(a) * q }), false];
    }, { on(d) { if (d.g) for (const [i, x, z, c] of d.g) F.set(i, { i, x, z, k: c }); if (d.r) { held[d.h] = Math.max(0, (held[d.h] ?? 0) - d.r.length); for (const [i, x, z, c] of d.r) F.set(i, { i, x, z, k: c }); } if (d.p) { F.delete(d.p); held[d.w] = (held[d.w] ?? 0) + 1; } if (d.m) for (let i = 0; i < d.m.length; i += 3) { const o = F.get(d.m[i]); if (o) { o.x = d.m[i + 1] / 20; o.z = d.m[i + 2] / 20; } } } });
  },
});
class Bergerie extends Ring {
  constructor(g, k) { super(g, k, field(g.seed, g.ids.length), true); this.F = new Map(); this.pens = Object.fromEntries(g.ids.map(i => [i, []])); this.alarm = -9; this.waves = []; }
  feel(e) { if (e[0] !== 'dash') return super.feel(e); const g = this.g, b = e[1], me = b.id === g.id; g.sfx('chien', { vol: me ? .8 : .25, rate: .92 + b.id * .05 }); if (me) g.buzz('heavy'); this.waves.push({ x: b.x, z: b.z, t: performance.now(), id: b.id }); }
  hear(d, now) {
    const { g } = this, put = ([i, x, z, k], from) => this.F.set(i, { i, x, z, X: x, Z: z, vx: 0, vz: 0, k, dir: i * 2.4, t: from ?? now + (i * 137) % 260, w: 0 }); if (d.g) { for (const e of d.g) put(e); if (d.g.length === 1 && d.g[0][3]) { this.gold = d.g[0][0]; g.sfx('drop', { vol: .7 }); } }
    if (d.r) { const l = this.pens[d.h]; l.splice(-d.r.length); for (const e of d.r) put(e, now - 400); const mine = d.h === g.id; g.sfx('mouton', { vol: mine || d.w === g.id ? .8 : .25, rate: 1.25 }); if (mine) { this.alarm = now; g.sfx('warn', { vol: .7 }); g.buzz('twice'); g.fx.shake(9); g.fx.text(g.W / 2, g.area.y + g.area.h * .22, `${g.name(d.w)} ouvre ton enclos`, { size: 24, color: COL[1] }); } else if (d.w === g.id) { g.buzz('heavy'); chord(2, 4, .7); } }
    if (d.p) { const o = this.F.get(d.p); this.F.delete(d.p); if (o) { this.pens[d.w].push({ x: o.x, z: o.z, k: o.k, dir: o.dir, t: now }); if (d.w === g.id) { g.gain(o.k ? 5 : 1, g.W / 2, g.area.y + g.area.h * .34, { size: o.k ? 46 : 34 }); if (now - (this.baa ?? 0) > 420 || o.k) { this.baa = now; g.sfx('mouton', { vol: .55, rate: o.k ? .8 : .95 + Math.random() * .3 }); } else g.sfx('pick', { vol: .5 }); this.run2 = now - (this.paid ?? 0) < 1500 ? (this.run2 ?? 0) + 1 : 0; this.paid = now; g.note(Math.min(16, 2 + this.run2), { vol: .6 }); g.buzz(o.k ? 'heavy' : 'click'); if (o.k) chord(3, 6, .9); } } }
    if (d.m) for (let i = 0; i < d.m.length; i += 3) { const o = this.F.get(d.m[i]); if (!o) continue; const x = d.m[i + 1] / 20, z = d.m[i + 2] / 20, u = Math.max(.03, (now - (o.at ?? now - 66)) / 1000); o.vx = lerp(o.vx, clamp((x - o.X) / u, -12, 12), .5); o.vz = lerp(o.vz, clamp((z - o.Z) / u, -12, 12), .5); o.X = x; o.Z = z; o.at = now; }
  }
  /** Un mouton : une boule de laine, une tête sombre, quatre pattes. */
  sheep(x, y, z, a, k, step = 0, run = 0, s = 1) {
    if (s < .05) return; const w = k ? tint(GOLD, .3) : WOOL, up = Math.abs(Math.sin(step)) * .16 * run, put = craft(this.sc, x, y + up * s, z, a, s); for (const [f, d, p] of [[.26, .2, 0], [.26, -.2, Math.PI], [-.28, .2, Math.PI], [-.28, -.2, 0]]) put('box', f + Math.sin(step + p) * .12 * run, -up, d, .13, .34, .13, FACE, { b: .03 });
    put('ball', -.04, .24, 0, 1.02, .72, .82, w, { b: 0 }); put('ball', -.3, .4, 0, .56, .52, .62, tint(w, -.05), { b: 0 }); put('ball', .16, .44, .1, .56, .5, .52, tint(w, .1), { b: 0 }); put('ball', .52, .42 - (run ? 0 : .06), 0, .42, .42, .38, FACE, { b: 0 }); put('ball', .42, .66, 0, .34, .26, .38, w, { b: 0 }); for (const d of [-.13, .13]) { put('ball', .66, .58, d, .11, .13, .11, WHITE, { b: 0 }); put('ball', .5, .56, d * 1.9, .12, .1, .22, FACE, { b: 0 }); }
  }
  pen(id, i, now) {
    const [x, z] = this.W.home[i], { sc, g } = this; if (!this.seen(x, z, 5)) return; const col = this.col(id), hot = id === g.id && now - this.alarm < 700 && now % 240 < 120, door = Math.atan2(-z, -x); sc.put('cyl', x, .005, z, PEN * 2, .06, PEN * 2, hot ? WHITE : tint(col, T.dark ? -.3 : .5), { b: .02 }); sc.put('cyl', x, .03, z, PEN * 1.72, .055, PEN * 1.72, tint(col, T.dark ? -.52 : .74), { b: .02 });
    const m = 13; for (let j = 0; j < m; j++) { const a = door + .82 + j / (m - 1) * (TAU - 1.64), X = x + Math.cos(a) * PEN, Z = z + Math.sin(a) * PEN; sc.put('box', X, 0, Z, .24, j === 0 || j === m - 1 ? 1.25 : .85, .24, j === 0 || j === m - 1 ? col : WOOD, { b: .05, yaw: -a }); if (j === m - 1) continue; const e = a + (TAU - 1.64) / (m - 1) / 2; for (const h of [.28, .58]) sc.put('box', x + Math.cos(e) * PEN * .985, h, z + Math.sin(e) * PEN * .985, .1, .13, PEN * (TAU - 1.64) / (m - 1), tint(WOOD, .2), { b: .03, yaw: -e }); }
    const l = this.pens[id].slice(-SHOW), skip = Math.max(0, this.pens[id].length - SHOW); l.forEach((o, j) => { const q = (skip + j) % SHOW, a = q * 2.4 + i, r = Math.sqrt((q + .4) / SHOW) * (PEN - .75), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, u = clamp((now - o.t) / 550, 0, 1), s = 1 + Math.sin(Math.min(1, u) * Math.PI) * .12, look = o.dir + q; this.sheep(lerp(o.x, X, u), Math.sin(u * Math.PI) * .8, lerp(o.z, Z, u), look, o.k, now / 60, u < 1 ? 1 : 0, s); });
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), G = sc.ground; this.shoot(w.x, w.z, 13.4, dt); if (!T.dark) { G.a = MEADOW; G.b = FURROW; } fence(sc, this.R, (a, i) => [i % 2 ? tint(WOOD, T.dark ? -.25 : .1) : tint(WOOD, T.dark ? -.1 : .3)], .5); floor(sc, W, (x, z, r) => this.seen(x, z, r)); for (const e of W.walls) if (!e.k && this.seen(e.x, e.z, 3)) drawWall(sc, e); void stone;
    for (let i = 0; i < 46; i++) { const a = i * 2.4 + g.seed % 7, d = Math.sqrt((i + .5) / 46) * (W.R - 1), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!this.seen(x, z, 1) || !W.open(x, z, .3)) continue; for (const e of [-.14, 0, .14]) sc.put('box', x + e, 0, z + e * .6, .07, .24 + (i % 3) * .06, .07, T.dark ? BLADE : HERB, { b: .02, yaw: i }); }
    g.ids.forEach((id, i) => this.pen(id, i, now));
    for (const o of this.F.values()) { const v = Math.hypot(o.vx, o.vz), k = Math.min(1, dt * 11), X = o.X + o.vx * .05, Z = o.Z + o.vz * .05; o.x += (X - o.x) * k; o.z += (Z - o.z) * k; if (v > .5) { const a = Math.atan2(o.vz, o.vx); o.dir += Math.atan2(Math.sin(a - o.dir), Math.cos(a - o.dir)) * Math.min(1, dt * 9); } o.w += dt * (4 + v * 2.6); const u = clamp((now - o.t) / 320, 0, 1); if (u <= 0 || !this.seen(o.x, o.z, 1)) continue; this.sheep(o.x, (1 - u) * 3, o.z, o.dir, o.k, o.w, clamp(v / 3, 0, 1), u); if (o.k) sc.put('cyl', o.x, .012, o.z, 1.5 + Math.sin(now / 160) * .14, .02, 1.5 + Math.sin(now / 160) * .14, GOLD, { b: 0 }); }
    this.waves = this.waves.filter(e => now - e.t < 380); for (const e of this.waves) { const u = (now - e.t) / 380, q = 14; for (let i = 0; i < q; i++) { const a = i / q * TAU, r = 1 + u * (BARK - 1.4); sc.put('ball', e.x + Math.cos(a) * r, .25, e.z + Math.sin(a) * r, .4 * (1 - u), .4 * (1 - u), .4 * (1 - u), this.col(e.id), { b: 0 }); } }
    for (const b of W.l) { if (!this.seen(b.x, b.z, 2)) continue; hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), { s: 1.35, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim: this.dim(b), squash: b.hot > 0 ? .6 : 0 }); const put = craft(sc, b.x, 0, b.z, b.dir, 1.35); put('cyl', -.02, 1, 0, 1.25, .08, 1.25, tint(WOOD, .3), { b: .02 }); put('cyl', -.02, 1.04, 0, .74, .26, .74, tint(WOOD, .3), { b: .06 }); put('cyl', -.02, 1.06, 0, .78, .09, .78, this.col(b.id), { b: .02 }); this.name(b.id, b.x, 2.3, b.z); }
    this.falls(dt, (b, y) => hero(sc, b.x, y, b.z, b.dir, this.col(b.id), { s: 1.35 })); this.shards(dt); const i0 = g.ids.indexOf(g.id), mine = W.home[i0]; this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; g.ids.forEach((id, i) => { c.fillStyle = g.color(id); c.globalAlpha = .45; c.beginPath(); c.arc(x + W.home[i][0] * q, y + W.home[i][1] * q, 7, 0, 7); c.fill(); }); c.globalAlpha = 1; for (const o of this.F.values()) { c.fillStyle = o.k ? COL[3] : T.sub; c.beginPath(); c.arc(x + o.x * q, y + o.z * q, o.k ? 2.6 : 1.5, 0, 7); c.fill(); } }); if (this.demo || !mine) return;
    edge(this, c, { x: mine[0], z: mine[1], y: .5 }, g.color(g.id), c => { c.fillStyle = '#fff'; c.beginPath(); for (const [u, v] of [[0, -8], [8, -1], [5.5, -1], [5.5, 7], [-5.5, 7], [-5.5, -1], [-8, -1]]) c.lineTo(u, v); c.fill(); }); const o = this.F.get(this.gold); if (o) edge(this, c, { x: o.x, z: o.z, y: .5 }, COL[3], c => { c.fillStyle = '#fff'; for (const [x, y, r] of [[-4, 0, 4], [2, -2, 4.6], [3, 3, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.fillStyle = '#16181D'; c.beginPath(); c.arc(-7, 1, 3, 0, 7); c.fill(); });
  }
}
