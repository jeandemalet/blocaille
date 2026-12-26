import { chord } from '../core/audio.js';
import { o as O, p as P, l as L } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, kinds, turn, tint, TAU, T, COL, SLOT, clamp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { ground, floor, SNOW } from '../core/sol.js';
import { seatsOf } from './cogne.js';

/* ---------- Boule de neige ----------
 * On pousse sa boule, elle grossit en roulant. Elle bouscule ce qu'elle touche, et l'éclair la lance. Le plateau n'a pas de bord. */
const BIG = 1.55, LOW = .34, r2 = v => Math.round(v * 100) / 100;
class Snow extends World {
  constructor(n, k, seed) { const R = 8.2 + n * 1.05; super({ R, sol: ground(seed, R, seatsOf(n, R * .62), SNOW), moods: ['vite', 'nuit'], fall: true, acc: 17 * k.fast, v: 7.2 * k.fast, bump: .7 }); this.B = new Map(); this.G = new Map(); this.k = k.fast; this.bid = 0; }
  pace(b) { return this.v * (1 - .16 * b.q); }
  /** Centre de la boule qu'on pousse. */
  tip(b) { const d = b.r + b.q * .86; return { x: b.x + Math.cos(b.dir) * d, z: b.z + Math.sin(b.dir) * d }; }
  step(dt) {
    super.step(dt); for (const b of this.l) { const v = Math.hypot(b.vx, b.vz); if (b.a !== null) b.q = Math.min(BIG, b.q + v * dt * .052 * this.k * (1.25 - b.q * .5)); b.roll = (b.roll ?? 0) + v * dt / Math.max(.3, b.q); }
    for (const [i, o] of this.B) { o.x += o.vx * dt; o.z += o.vz * dt; o.t += dt; o.roll += 16 * dt / o.r; if (o.y || Math.hypot(o.x, o.z) > this.R + .4 || this.pads.some(p => p.k === 'trou' && Math.hypot(o.x - p.x, o.z - p.z) < p.r)) o.y = (o.y ?? 0) - (o.fy = (o.fy ?? 0) + 24 * dt) * dt; if (o.t > 3) this.B.delete(i); } if (this.law) this.rule();
  }
  press(b) { if (!this.law || b.q < LOW) return; const p = this.tip(b), v = 14.5 * this.k, o = { id: ++this.bid, by: b.id, x: p.x, z: p.z, vx: Math.cos(b.dir) * v, vz: Math.sin(b.dir) * v, r: b.q, t: 0, roll: 0 }; b.q = 0; b.cd = .35; b.vx -= Math.cos(b.dir) * 2; b.vz -= Math.sin(b.dir) * 2; this.B.set(o.id, o); this.ev.push(['throw', o]); }
  shove(b, a, p, by, r) { b.vx += Math.cos(a) * p; b.vz += Math.sin(a) * p; const v = Math.hypot(b.vx, b.vz); if (v > 23) { b.vx *= 23 / v; b.vz *= 23 / v; } b.by = by; b.byT = this.t; this.ev.push(['shove', b, by, r, p]); }
  /** Chez l'hôte seulement : ce que touchent les boules. */
  rule() {
    const l = this.l; for (const a of l) { if (a.q < .22) continue; const p = this.tip(a); for (const b of l) { if (b === a || b.safe > this.t) continue; if (b.q > .22) { const q = this.tip(b); if (a.id < b.id && Math.hypot(p.x - q.x, p.z - q.z) < a.q + b.q) { const m = Math.min(a.q, b.q), big = a.q >= b.q ? a : b, low = big === a ? b : a; big.q = Math.max(0, big.q - m * .7); low.q = 0; this.shove(low, big.dir, 4 + big.q * 5, big.id, m); this.shove(big, big.dir + Math.PI, 3, low.id, 0); break; } } if (a.q > .22 && Math.hypot(p.x - b.x, p.z - b.z) < a.q + b.r * .9) { this.shove(b, a.dir + turn(a.dir, Math.atan2(b.z - p.z, b.x - p.x)) * .5, 6 + a.q * 7.5, a.id, a.q); a.q *= .35; } } }
    for (const [i, o] of this.B) {
      if (o.y < -.1) continue; for (const b of l) { if (b.id === o.by && o.t < .4) continue; if (b.q > .22 && b.id !== o.by) { const p = this.tip(b); if (Math.hypot(p.x - o.x, p.z - o.z) < o.r + b.q) { const left = o.r - b.q; b.q = Math.max(0, b.q - o.r); this.ev.push(['crumb', o, b]); if (left < .3) { this.B.delete(i); break; } o.r = left; this.ev.push(['less', o]); continue; } } if (b.safe > this.t || Math.hypot(b.x - o.x, b.z - o.z) > o.r + b.r * .85) continue; this.shove(b, Math.atan2(o.vz, o.vx), 7 + o.r * 10, o.by, o.r); this.B.delete(i); this.ev.push(['burst', o]); break; }
      for (const [j, e] of this.B) if (j > i && Math.hypot(e.x - o.x, e.z - o.z) < e.r + o.r) { this.B.delete(i); this.B.delete(j); this.ev.push(['burst', o], ['burst', e]); break; }
    }
  }
}
const base = {
  id: 'neige', name: 'Boule de neige', arena: true, referee: true, cat: 'arenes',
  how: 'Ta boule grossit tant que tu avances. Pousse les autres avec, ou lance-la avec l\'éclair : plus elle est grosse, plus elle envoie loin. Deux boules qui se rencontrent se cassent, la plus grosse gagne. Toucher rapporte un point, faire tomber trois. Le flocon donne tout de suite une boule géante. Le terrain change à chaque partie.',
  art: O(15, 11, 8, 'L') + '<circle cx="12.6" cy="8.4" r="2.2" fill="#fff"/>' + P('M1.500 13H7.500V21.500H1.500Z', 'R') + L('M10 21.500H22.500', 'K', 2.2),
  server(s, k) {
    const W = new Snow(s.ids.length, k, s.seed); W.law = true; let next = 9, gid = 0; const J = judge(s, k, W, {
      body: () => ({ q: 0, r: .72 }), fresh: () => ({ q: 0, r: .72 }), more: b => [r2(b.q)], dead(i, by) { if (by !== null && by !== undefined && by !== i) s.add(by, 3); },
      ev(e) { const [a, b, by, r, p] = e; if (a === 'throw') s.all({ o: [b.id, b.by, r2(b.x), r2(b.z), r2(b.vx), r2(b.vz), r2(b.r)] }); else if (a === 'shove') { if (r) s.add(by, 1); s.all({ h: [b.id, by, r2(b.vx), r2(b.vz), r2(r), r2(p)] }); } else if (a === 'burst') s.all({ u: b.id }); else if (a === 'crumb') s.all({ c: [b.id, by.id] }); else if (a === 'less') s.all({ l: [b.id, r2(b.r)] }); },
      tick(t) { if (t > next && W.G.size < 1 + (s.ids.length > 3)) { next = t + 8 / k.fast; const [x, z] = W.spot(s.rng, 2.2); W.G.set(++gid, { x, z }); s.all({ g: [gid, r2(x), r2(z)] }); } for (const [i, g] of W.G) { if (Math.hypot(g.x, g.z) > W.R - .4) { W.G.delete(i); s.all({ e: i }); continue; } for (const b of W.l) if (Math.hypot(b.x - g.x, b.z - g.z) < b.r + .7) { W.G.delete(i); b.q = BIG; s.all({ e: i, w: b.id }); break; } } },
    }); return J;
  },
  client: (g, k) => new Yeti(g, k),
  bot(b, k) {
    const G = new Map(), W = new Snow(b.ids.length, k, b.seed); let wait = 0, way = b.rng() < .5 ? 1 : -1, want = .5; return pilot(b, k, W, (me, l, t) => {
      const d = Math.hypot(me.x, me.z), out = Math.atan2(me.z, me.x); if (d > W.R - 2 - Math.max(0, me.vx * Math.cos(out) + me.vz * Math.sin(out)) * .3) return [out + Math.PI + way * .35, 0];
      for (const g of G.values()) if (Math.hypot(g.x - me.x, g.z - me.z) < 6 + b.level * 5) return [Math.atan2(g.z - me.z, g.x - me.x), 0];
      let best = null, top = -1e9; for (const o of l) { const v = 9 - dist(me, o) + Math.hypot(o.x, o.z) * .8 - (o.q ?? 0) * 2; if (v > top) { top = v; best = o; } }
      if (best && me.q > want) { const q = dist(me, best), a = aim(me, best, q / 15 * b.level), far = 3 + me.q * 2 + b.level * 3; if (q < far && Math.abs(turn(me.dir, a)) < .16 + (1 - b.level) * .3 && t > wait) { wait = t + .7 + b.rng(); want = .45 + b.rng() * .7; return [a, 1]; } return [a, 0]; }
      if (best && dist(me, best) < 3.4 && (best.q ?? 0) > me.q) return [aim(best, me) + way * .7, 0]; if (b.rng() < .03) way = -way; return [out + way * (1.45 + (d - W.R * .55) * .16), 0];
    }, { more(o, [q]) { o.q = q; o.r = .72; }, on(d) { if (d.g) G.set(d.g[0], { x: d.g[1], z: d.g[2] }); if (d.e) G.delete(d.e); } });
  },
};
export const neige = kinds({ ...base, demo: reel(() => neige[0], { span: 8.4, seed: 9, n: 4 }) }, ['Fais grossir ta boule, puis envoie les autres dans le vide.', 'Trois vies, et le plateau rétrécit. Le dernier debout gagne.', 'Tout glisse et grossit plus vite, une minute seulement.']);

const ICE = rgb('#D3E6F2'), PURE = [1, 1, 1];
class Yeti extends Ring {
  constructor(g, k) { super(g, k, new Snow(g.ids.length, k, g.seed), true); this.puff = 0; }
  body() { return { q: 0, r: .72 }; } born(b) { b.q = 0; b.r = .72; } more(b, [q]) { b.q = b.id === this.g.id && Math.abs(q - b.q) < .25 ? b.q + (q - b.q) * .2 : q; }
  flakes(x, z, r, y = .5) { for (let i = 0; i < 5 + r * 9; i++) this.boom(x, y, z, i % 3 ? ICE : PURE, 1, 3 + r * 3.5, .16 + r * .1); }
  hear(d, now) {
    const { g, W } = this;
    if (d.o) { const [id, by, x, z, vx, vz, r] = d.o; W.B.set(id, { id, by, x, z, vx, vz, r, t: 0, roll: 0 }); const b = W.b.get(by); if (b) b.q = 0; g.sfx('swish', { vol: by === g.id ? .8 : .3, rate: 1.25 - r * .35 }); if (by === g.id) g.buzz('click'); }
    if (d.h) { const [id, by, vx, vz, r, p] = d.h, b = W.b.get(id); if (b) { b.vx = vx; b.vz = vz; if (r) this.flakes(b.x, b.z, r); } if (r) { const me = id === g.id; g.sfx(p > 11 ? 'boom' : 'hit', { vol: me ? .8 : by === g.id ? .6 : .3, rate: 1.15 - r * .2 }); if (me) { g.buzz('fall'); g.fx.shake(6 + p * .8); } else if (by === g.id) g.buzz('heavy'); } }
    if (d.u) { const o = W.B.get(d.u); W.B.delete(d.u); if (o) this.flakes(o.x, o.z, o.r); } if (d.c) { const o = W.B.get(d.c[0]), b = W.b.get(d.c[1]); if (o) { this.flakes(o.x, o.z, o.r); W.B.delete(o.id); g.sfx('hit', { vol: .3, rate: 1.4 }); } if (b && o) b.q = Math.max(0, b.q - o.r); this.half = o; } if (d.l && this.half?.id === d.l[0]) { this.half.r = d.l[1]; W.B.set(d.l[0], this.half); }
    if (d.g) { W.G.set(d.g[0], { x: d.g[1], z: d.g[2], t: now }); g.sfx('note', { vol: .25, rate: 1.5 }); } if (d.e) { W.G.delete(d.e); const b = W.b.get(d.w); if (b) { b.q = BIG; this.flakes(b.x, b.z, 1); if (d.w === g.id) { chord(2, 5, .8); g.buzz('heavy'); } else g.sfx('done', { vol: .3 }); } }
  }
  fell(b, d) { if (d.by === this.g.id) { chord(3, 6, .9); this.g.gain(3, this.g.W / 2, this.g.area.y + this.g.area.h * .34, { size: 46 }); } }
  /** Une boule qui roule : quelques bosses montrent le mouvement. */
  ball(x, y, z, r, dir, roll, a = 1) {
    if (r < .1) return; const { sc } = this, s = 2 * r, ice = T.dark ? tint(ICE, -.08) : ICE; sc.put('ball', x, y, z, s, s, s, ice, { b: 0, a }); const f = [Math.cos(dir), Math.sin(dir)];
    for (let i = 0; i < 6; i++) { const u = roll + i * 2.1, side = Math.sin(i * 2.7) * .75, k = Math.sqrt(1 - side * side) * r * .93, F = Math.sin(u) * k, Y = Math.cos(u) * k, S = side * r * .93, q = r * (.34 + (i % 3) * .07); sc.put('ball', x + f[0] * F - f[1] * S, y + r + Y - q / 2, z + f[1] * F + f[0] * S, q, q, q, i % 2 ? PURE : tint(ice, -.07), { b: 0, a }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W } = this, now = performance.now(); this.shoot(w.x, w.z, 11 + (w.q ?? 0) * 1.3, dt); const n = Math.round(this.R * 3.4); floor(sc, W, (x, z, r) => this.seen(x, z, r));
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, k = 1 + (i * 7 % 5) * .13; sc.put('box', Math.cos(a) * (this.R - .3), 0, Math.sin(a) * (this.R - .3), .8 * k, .1 + (i * 3 % 4) * .035, TAU * this.R / n * .97, i % 2 ? ICE : tint(ICE, .4), { yaw: -a, b: .05 }); }
    for (const g of W.G.values()) { const q = Math.min(1, (now - g.t) / 260), y = .5 + Math.sin(now / 340) * .12, a = now / 700; for (let i = 0; i < 3; i++) sc.put('box', g.x, y * q + .32, g.z, 1.35 * q, .2 * q, .2 * q, rgb(COL[5]), { yaw: a + i * TAU / 6, b: .05, pat: 5 }); sc.put('ball', g.x, y * q + .22, g.z, .42 * q, .42 * q, .42 * q, PURE, { b: 0 }); sc.put('cyl', g.x, .01, g.z, 1.5 * q, .05, 1.5 * q, tint(rgb(COL[5]), .3), { b: .02 }); }
    for (const b of W.l) { const run = Math.min(1, Math.hypot(b.vx, b.vz) / 7); hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), { s: .95, run, t: W.t + b.id, dim: this.dim(b) }); if (b.q > .08) { const p = W.tip(b); this.ball(p.x, 0, p.z, b.q, b.dir, b.roll ?? 0, this.dim(b)); } this.name(b.id, b.x, 1.65, b.z); }
    for (const o of W.B.values()) { this.ball(o.x, o.y ?? 0, o.z, o.r, Math.atan2(o.vz, o.vx), o.roll); if (!o.y) { sc.put('cyl', o.x, .02, o.z, o.r * 1.9, .03, o.r * 1.9, this.col(o.by), { b: .01 }); if (Math.random() < .6) this.boom(o.x - o.vx * .04, .2, o.z - o.vz * .04, ICE, 1, 1.5, .14); } }
    this.falls(dt, (b, y) => { hero(sc, b.x, y, b.z, b.dir + y, this.col(b.id), { s: .95 }); }); this.shards(dt); const m = this.me; if (m) m.cd = m.q < LOW ? 1 : 0; this.end(c);
  }
}
