import { chord } from '../core/audio.js';
import { o as O, l as L } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, aim, dist, kinds, turn, tint, TAU, T, COL, clamp } from '../core/ring.js';
import { rgb, tilt } from '../core/gl.js';
import { ground, floor, FLAT } from '../core/sol.js';
import { blocksOf, seatsOf, drawWall, fence, stone, edge } from './cogne.js';
import { Fast, fair, ear, Show, pale } from './tumulte.js';

/* ---------- Balle au prisonnier ----------
 * Des ballons par terre. Un seul bouton : il lance quand on en tient un, il attrape au vol quand on a les mains vides.
 * Le ballon géant roule vers le meneur ; un tir bien placé l'envoie sur quelqu'un d'autre. */
const EVENTS = { geant: ['Le ballon géant', 7, 17], or: ['Le ballon d\'or', 3, 16], pluie: ['Pluie de ballons', 5, 14], rebonds: ['Tout rebondit', 4, 12] }, BIG = 1.6, ORB = 300, GUM = 9;
const V = 16, FAR = 1.2, OPEN = .42, HOLD = 6.5, BR = .46, r2 = v => Math.round(v * 100) / 100;
class Gym extends Fast {
  constructor(o) { super(o); this.B = new Map(); }
  pace(b) { return super.pace(b) * (b.q ? .9 : b.g > 0 ? .5 : 1); }
  /** Celui que vise un lanceur : le plus près du trait, si rien ne le cache. */
  mark(b) { let best = null, top = .32; for (const o of this.l) { if (o === b || o.safe > this.t) continue; const d = dist(b, o); if (d > V * FAR * .8) continue; const e = Math.abs(turn(b.dir, aim(b, o))) + d * .006; if (e < top && this.clear(b.x, b.z, o.x, o.z, BR * .7)) { top = e; best = o; } } return best; }
  step(dt) { super.step(dt); for (const b of this.l) { b.g = Math.max(0, (b.g ?? 0) - dt); if (b.q) b.h = (b.h ?? 0) + dt; } this.roll(dt); this.lump(dt); if (this.law) this.rule(); }
  /** Le ballon géant : il roule tout seul, un tir le détourne. */
  lump(dt) {
    const o = this.giant; if (!o) return; const v = Math.hypot(o.vx, o.vz), T1 = this.b.get(o.to); if (T1?.on && T1.safe < this.t) { const a = aim(o, T1); o.vx += Math.cos(a) * 3.4 * dt; o.vz += Math.sin(a) * 3.4 * dt; } if (v > 4.6) { const k = Math.exp(-.7 * dt); o.vx *= k; o.vz *= k; } o.x += o.vx * dt; o.z += o.vz * dt; o.r = BIG; o.free = .1; for (const w of this.walls) this.wall(o, w); const d = Math.hypot(o.x, o.z), R = this.R - BIG; if (d > R) { const x = o.x / d, z = o.z / d, k = o.vx * x + o.vz * z; o.x = x * R; o.z = z * R; if (k > 0) { o.vx -= x * k * 1.9; o.vz -= z * k * 1.9; } } o.turn = (o.turn ?? 0) + v * dt / BIG;
    for (const e of this.B.values()) if (e.hot && e.who === null && Math.hypot(e.x - o.x, e.z - o.z) < BIG + BR) { const a = Math.atan2(e.vz, e.vx); o.vx = Math.cos(a) * 11.5; o.vz = Math.sin(a) * 11.5; o.by = e.by; o.byT = this.t; e.hot = false; e.vx *= -.35; e.vz *= -.35; e.vy = 5; e.t = 0; this.ev.push(['shove', o, e]); }
  }
  more(id, x, z, y, gold) { this.B.set(id, { id, who: null, by: null, hot: false, t: 9, x, z, y, vx: 0, vz: 0, vy: 0, gold: !!gold }); }
  less(id) { const o = this.B.get(id); if (!o) return; for (const b of this.b.values()) if (b.q === id) { b.q = 0; b.h = 0; } this.B.delete(id); }
  /** Les ballons libres : tendus tant qu'ils sont lancés, puis ils rebondissent et roulent. */
  roll(dt) {
    for (const o of this.B.values()) {
      if (o.who !== null) continue; o.t += dt; if (o.hot && o.t > FAR) o.hot = false; if (!o.hot) { const k = Math.exp(-1.5 * dt); o.vx *= k; o.vz *= k; o.vy = (o.vy ?? 0) - 24 * dt; o.y += o.vy * dt; if (o.y < 0) { o.y = 0; o.vy = o.vy < -3 ? -o.vy * .55 : 0; } }
      const u = o.vx, v = o.vz; o.x += u * dt; o.z += v * dt; o.r = BR; o.free = .1; for (const w of this.walls) this.wall(o, w); const d = Math.hypot(o.x, o.z), R = this.R - BR; if (d > R) { const x = o.x / d, z = o.z / d, k = o.vx * x + o.vz * z; o.x = x * R; o.z = z * R; if (k > 0) { o.vx -= x * k * 1.7; o.vz -= z * k * 1.7; } }
      if (o.hot && o.boun > 0 && Math.hypot(u - o.vx, v - o.vz) > 3) { o.boun--; o.t = Math.min(o.t, .25); const q = Math.hypot(o.vx, o.vz) || 1, V1 = V * this.fast * .95; o.vx *= V1 / q; o.vz *= V1 / q; this.ev.push(['boing', o]); } else if (o.hot && Math.hypot(u - o.vx, v - o.vz) > 3) { o.hot = false; o.vx *= .55; o.vz *= .55; o.vy = 3; this.ev.push(['bang', o]); } o.turn = (o.turn ?? 0) + Math.hypot(o.vx, o.vz) * dt / BR;
    }
  }
  press(b) { if (b.q) { b.cd = .5; if (this.law) this.toss(b); return; } b.g = OPEN; b.cd = 1.15; this.ev.push(['open', b]); }
  toss(b) { const o = this.B.get(b.q); if (!o) { b.q = 0; return; } const m = this.mark(b), v = V * this.fast, a = m ? aim(b, m, dist(b, m) / v * .75) : b.dir; Object.assign(o, { who: null, by: b.id, hot: true, t: 0, boun: this.now === 'rebonds' || b.gum > this.t ? 4 : 0, y: .62, vy: 0, x: b.x + Math.cos(a) * .7, z: b.z + Math.sin(a) * .7, vx: Math.cos(a) * v, vz: Math.sin(a) * v }); b.q = 0; b.h = 0; b.dir = a; this.ev.push(['toss', o]); }
  /** Un ballon quitte des mains, sans être lancé. */
  let(b) { const o = this.B.get(b.q); b.q = 0; b.h = 0; if (!o) return null; const a = b.dir + 2.6; Object.assign(o, { who: null, by: b.id, hot: false, t: 0, y: 1, vy: 2, x: b.x, z: b.z, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3 }); return o; }
  /** Chez l'hôte seulement : qui prend, qui attrape, qui est touché. */
  rule() {
    const l = this.l, B = [...this.B.values()]; const G = this.giant; if (G && Math.hypot(G.vx, G.vz) > 1.6) for (const b of l) if (b.safe < this.t && b.on && dist(b, G) < BIG + b.r * .7) this.ev.push(['crush', b, G]); for (const b of l) if (b.q && b.h > HOLD) { const o = this.let(b); if (o) this.ev.push(['slip', o]); }
    for (const o of B) {
      if (o.who !== null) continue; if (!o.hot) { for (const b of l) if (!b.q && Math.hypot(b.x - o.x, b.z - o.z) < b.r + .5 && (o.t > .5 || o.by !== b.id)) { o.who = b.id; b.q = o.id; b.h = 0; b.cd = .5; this.ev.push(['take', o, b]); break; } continue; }
      for (const b of l) { if (b.id === o.by || b.safe > this.t) continue; const d = Math.hypot(b.x - o.x, b.z - o.z); if (b.g > 0 && !b.q && d < b.r + .8) { o.hot = false; o.who = b.id; b.q = o.id; b.h = 0; b.g = 0; b.cd = .35; this.ev.push(['grab', o, b]); break; } if (d < b.r + .22) { o.hot = false; o.vx *= -.3; o.vz *= -.3; o.vy = 5; o.t = 0; this.ev.push(['touch', o, b]); break; } }
      if (o.hot) for (const e of B) if (e !== o && e.hot && e.who === null && Math.hypot(e.x - o.x, e.z - o.z) < BR * 2.1) { for (const f of [e, o]) { f.hot = false; f.vx *= -.4; f.vz *= -.4; f.vy = 5; f.t = 0; } this.ev.push(['clash', o, e]); }
    }
  }
}
const gym = (seed, n, k) => { const R = 10.4 + n * 1.2, walls = blocksOf(seed, R, 2 + n, seatsOf(n, R * .62), { min: 1.5, max: 2.6, mid: 2.4, pillar: .6, far: 3 }), W = new Gym({ R, lives: 5, moods: ['glisse', 'vite', 'nuit'], fast: k.fast, acc: 46 * k.fast, v: 7.2 * k.fast, bump: .4, walls, sol: ground(seed, R, seatsOf(n, R * .62), FLAT, { mid: R * .24 + 1, walls }) }); for (const w of W.walls) if (w.c === 7 || w.c === 1) w.c = 5; for (let i = 0, m = Math.max(2, Math.round(n * .75)); i < m; i++) { const a = i * TAU / m, d = R * .24; W.more(201 + i, Math.cos(a) * d, Math.sin(a) * d, 0); } return W; };
const pack = o => [o.id, r2(o.x), r2(o.z), r2(o.vx), r2(o.vz), r2(o.y), r2(o.vy ?? 0)];
/** Range dans le monde ce que raconte l'hôte ; pour les joueurs comme pour les robots. */
const follow = (W, d) => {
  if (d.nb) for (const e of d.nb) W.more(...e); if (d.rb) for (const i of d.rb) W.less(i); if (d.gi !== undefined) { if (!d.gi) W.giant = null; else { const [x, z, vx, vz, by, to] = d.gi, o = W.giant ??= { x, z, turn: 0, id: ORB }, q = Math.hypot(x - o.x, z - o.z) > 2.5 ? 1 : .4; Object.assign(o, { x: o.x + (x - o.x) * q, z: o.z + (z - o.z) * q, vx, vz, by, to }); } }
  if (d.t) { const [i, by, x, z, vx, vz, boun = 0] = d.t, o = W.B.get(i), b = W.b.get(by); Object.assign(o, { who: null, by, x, z, vx, vz, y: .62, vy: 0, hot: true, t: 0, boun, mind: undefined }); if (b) { b.q = 0; b.h = 0; } }
  if (d.p) { const [i, id] = d.p, o = W.B.get(i), b = W.b.get(id); o.who = id; o.hot = false; if (b) { b.q = i; b.h = 0; b.g = 0; } }
  if (d.l) for (const [i, x, z, vx, vz, y, vy] of d.l) { const o = W.B.get(i), b = W.b.get(o.who); if (b?.q === i) { b.q = 0; b.h = 0; } const far = o.who !== null || Math.hypot(x - o.x, z - o.z) > 2; Object.assign(o, { who: null, hot: false, vx, vz, vy, x: far ? x : o.x + (x - o.x) * .5, z: far ? z : o.z + (z - o.z) * .5, y: far ? y : o.y }); }
};
const base = {
  id: 'prisonnier', name: 'Balle au prisonnier', arena: true, referee: true, cat: 'arenes',
  how: 'Marche sur un ballon pour le prendre ; le bouton le lance devant toi, et vise un peu à ta place. Les mains vides, le même bouton attrape au vol : au bon moment, c\'est le lanceur qui sort et tu gardes le ballon. Toucher rapporte deux points, attraper trois, et le double sur le meneur, qui porte la couronne. On ne garde pas un ballon plus de six secondes. Deux moments sont annoncés par partie : un ballon géant qui roule vers le meneur et qu\'un tir détourne, un ballon d\'or qui vaut double, une pluie de ballons, ou des tirs qui rebondissent. À la fin, tout compte double.',
  art: L('M2 7H7M1 12H5.500M2 17H7', 'K', 2.200) + O(15.500, 12, 7.500, 'O') + L('M10.500 7.500C13.500 10 13.500 14 10.500 16.500M20.500 7.500C17.500 10 17.500 14 20.500 16.500', 'W', 1.600),
  server(s, k) {
    const W = gym(s.seed, s.ids.length, k); W.law = true; let next = 1, roll = 0, no = 220; const n = s.ids.length, far = () => { let p = [0, 0]; for (let i = 0; i < 12; i++) { p = W.spot(s.rng, 1); if (W.open(...p, .6)) break; } return p; }, tell = o => s.all({ gi: [r2(o.x), r2(o.z), r2(o.vx), r2(o.vz), o.by, o.to] }), extra = [];
    const F = fair(s, k, W, {
      ev: EVENTS, gifts: ['bulle', 'gomme', 'eclair', 'onde'], gap: 8, min: 5, take(b, q) { if (q === 'gomme') b.gum = W.t + GUM; },
      start(e) {
        if (e === 'pluie') { const l = []; for (let i = 0; i < 4 + n; i++) { const [x, z] = far(), id = ++no; W.more(id, x, z, 6 + i); extra.push(id); l.push([id, r2(x), r2(z), 6 + i]); } s.all({ nb: l }); }
        else if (e === 'or') { const [x, z] = W.open(0, 0, .6) ? [0, 0] : far(); W.more(ORB, x, z, 9, 1); extra.push(ORB); s.all({ nb: [[ORB, r2(x), r2(z), 9, 1]] }); }
        else if (e === 'geant') { const a = s.rng() * TAU, D = W.R - BIG - .3; W.giant = { id: ORB, x: Math.cos(a) * D, z: Math.sin(a) * D, vx: -Math.cos(a) * 5, vz: -Math.sin(a) * 5, by: null, byT: -9, to: null, turn: 0 }; tell(W.giant); }
      },
      stop(e) { if (e === 'geant') { W.giant = null; s.all({ gi: 0 }); } if (extra.length) { for (const i of extra) W.less(i); s.all({ rb: extra.splice(0) }); } },
    }), worth = o => o.gold ? 2 : 1;
    const J = F.judge({
      body: () => ({ q: 0, r: .72, g: 0, h: 0 }), fresh: () => ({ q: 0, g: 0, h: 0, gum: 0 }), dead(i, by, b) { const o = W.let(b); if (o) s.all({ l: [pack(o)] }); }, gone(i) { const b = W.b.get(i), o = b && W.let(b); if (o) s.all({ l: [pack(o)] }); },
      ev(e) {
        const [a, o, b] = e; if (a === 'toss') s.all({ t: [o.id, o.by, r2(o.x), r2(o.z), r2(o.vx), r2(o.vz), o.boun] }); else if (a === 'take') s.all({ p: [o.id, b.id] }); else if (a === 'slip' || a === 'bang') s.all({ l: [pack(o)] }); else if (a === 'clash') s.all({ l: [pack(o), pack(b)], k: 1 });
        else if (a === 'shove') { tell(o); s.all({ l: [pack(b)], sv: 1 }); } else if (a === 'crush' && o.on) { const G = b; if (F.save(o)) return; const by = W.t - G.byT < 5 && G.by !== o.id ? G.by : null, p = by === null ? 0 : F.pay(by, 2, o.id); s.all({ cr: [o.id, by, p] }); J.kill(o.id, by); }
        else if (a === 'touch' && b.on) { s.all({ l: [pack(o)] }); if (F.save(b)) return; const pp = F.pay(o.by, 2 * worth(o), b.id); s.all({ h: [b.id, o.by, r2(-o.vx * 3.3), r2(-o.vz * 3.3)], pp }); J.kill(b.id, o.by); } else if (a === 'grab') { const pp = F.pay(b.id, 3 * worth(o), o.by); s.all({ p: [o.id, b.id], c: [b.id, o.by], pp }); const t = W.b.get(o.by); if (t?.on) J.kill(o.by, b.id, 'c'); }
      },
      tick(t) { const G = W.giant; if (G && t > roll) { roll = t + .2; const K = F.king(); G.to = K ?? [...W.l].sort((x, y) => dist(x, G) - dist(y, G))[0]?.id ?? null; if (G.to === G.by && W.t - G.byT < 4) G.to = null; tell(G); } if (t > next) { next = t + .6; const l = [...W.B.values()].filter(o => o.who === null && !o.hot && (Math.hypot(o.vx, o.vz) > .3 || o.y > .3)); if (l.length) s.all({ l: l.map(pack) }); } },
    }); return J;
  },
  client: (g, k) => new Hall(g, k),
  bot(b, k) {
    const W = gym(b.seed, b.ids.length, k), E = ear(W, EVENTS, b); let was = 0, wait = 0, way = b.rng() < .5 ? 1 : -1; return pilot(b, k, W, (me, l, t) => {
      for (let e = Math.min(.4, t - was); e > 0; e -= .03) { W.roll(.03); W.lump(.03); } was = t; W.t = t; me.dir ??= 0;
      for (const o of W.B.values()) { if (!o.hot || o.by === b.id) continue; const v = Math.hypot(o.vx, o.vz) || 1, X = me.x - o.x, Z = me.z - o.z, far = (X * o.vx + Z * o.vz) / v, off = (X * o.vz - Z * o.vx) / v; if (far < 0 || Math.abs(off) > 1.5 || far / v > .85) continue; o.mind ??= b.rng() < .12 + b.level * .38 ? 'grab' : b.rng() < .3 + b.level * .6 ? 'dodge' : 'none'; if (o.mind === 'grab' && !me.q) { if (far / v < .3) return [null, 1]; return [null, 0]; } if (o.mind !== 'none') { const s = off >= 0 ? 1 : -1; return [Math.atan2(-o.vx * s, o.vz * s), 0]; } }
      const G = W.giant; if (G) { const d = dist(me, G), v = Math.hypot(G.vx, G.vz); if (d < 3.6 + b.level * 1.6 && v > 1) { const a = aim(G, me), h = Math.atan2(G.vz, G.vx), q = turn(h, a); if (me.q && b.rng() < b.level * .5 && Math.abs(turn(me.dir, aim(me, G))) < .4) return [aim(me, G), 1]; if (Math.abs(q) < 1.5) return [h + (q >= 0 ? 1 : -1) * 1.45, 0]; } }
      const gi = E.near(me, 6); if (gi && !me.q) return [aim(me, gi), 0];
      let foe = null, near = 99; for (const o of l) { if (o.born !== undefined && t - o.born < 1.6) continue; const d = dist(me, o); if (d < near) { near = d; foe = o; } }
      if (me.q) { me.since ??= t; const a = foe ? aim(me, foe, near / V * b.level * .6) : 0, ok = foe && W.clear(me.x, me.z, foe.x, foe.z, .4); if (foe && ok && t - me.since > wait && near < 5 + b.level * 5 && Math.abs(turn(me.dir, a)) < .3) { wait = .35 + b.rng() * (1.7 - b.level); return [a, 1]; } return [foe ? near < 3 && t - me.since < wait ? aim(foe, me) : a : null, 0]; } me.since = undefined;
      let to = null, best = 99; for (const o of W.B.values()) { if (o.who !== null || o.hot) continue; const d = Math.hypot(o.x - me.x, o.z - me.z) + b.rng() * 2 * (1 - b.level) - (o.gold ? 6 : 0) - (l.every(e => Math.hypot(e.x - o.x, e.z - o.z) > Math.hypot(o.x - me.x, o.z - me.z)) ? 2 : 0); if (d < best) { best = d; to = o; } } if (to) return [aim(me, to, .15), 0];
      const arm = l.filter(o => o.q).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (b.rng() < .04) way = -way; if (Math.hypot(me.x, me.z) > W.R - 2.5) return [Math.atan2(-me.z, -me.x) + way * .8, 0]; return [arm ? aim(arm, me) + way * (dist(me, arm) < 7 ? .7 : 1.6) : null, 0];
    }, { on(d) { E.hear(d); follow(W, d); if (d.x !== undefined) { const e = W.b.get(d.x); if (e) e.q = 0; } } });
  },
};
export const prisonnier = kinds({ ...base, demo: reel(() => prisonnier[0], { span: 9.4, seed: 21, n: 4, secs: 9 }) }, ['Prends un ballon et lance-le sur les autres. Les mains vides, attrape au vol.', 'Cinq vies, et le gymnase rétrécit. Sans vie, sors un joueur pour lui prendre la sienne.', 'Tout va plus vite, une minute seulement.']); prisonnier[1].secs = 90;

const GOLD = rgb(COL[3]), BALL = rgb('#DE7B34'), BAND = rgb('#8E4417'), SKIN = [1, .93, .8];
class Hall extends Ring {
  constructor(g, k) { super(g, k, gym(g.seed, g.ids.length, k), true); this.S = new Show(this, EVENTS, k); }
  body() { return { q: 0, r: .72, g: 0, h: 0 }; } born(b) { this.S.born(b); Object.assign(b, { gum: 0, q: 0, g: 0, h: 0, r: .72, toss: 0 }); }
  hear(d, now) {
    const { g, W } = this, H = g.area.y + g.area.h * .34; follow(W, d); this.S.hear(d, now); if (d.gx?.[2] === 'gomme') { const b = W.b.get(d.gx[1]); if (b) b.gum = W.t + GUM; }
    if (d.nb && g.t() > 0) for (const e of d.nb) if (e[4]) { g.sfx('cloche5', { vol: .7 }); }
    if (d.cr) { const [id, by, p] = d.cr, b = W.b.get(id); if (b) this.boom(b.x, .6, b.z, this.col(id), 22, 8, .3); g.sfx('boom', { vol: id === g.id ? .8 : .35, rate: .8 }); if (by === g.id && p) { chord(2, 5, .8); g.gain(p, g.W / 2, H, { size: 42 }); } }
    if (d.t) { const b = W.b.get(d.t[1]), me = d.t[1] === g.id; W.B.get(d.t[0]).trail = []; if (b) b.toss = now; g.sfx('swish', { vol: me ? .9 : .4, rate: me ? 1.1 : 1.3 }); if (me) g.buzz('heavy'); }
    if (d.p && !d.c && d.p[1] === g.id) { g.sfx('pick', { vol: .6 }); g.buzz('click'); } if (d.k) { g.sfx('hit', { vol: .5, rate: 1.4 }); const o = W.B.get(d.l[0][0]); this.boom(o.x, .8, o.z, BALL, 10, 6, .2); }
    if (d.c) { const [id, by] = d.c, b = W.b.get(id); if (b) { b.caught = now; for (let i = 0; i < 12; i++) this.boom(b.x, 1.2, b.z, i % 2 ? this.col(id) : [1, .95, .7], 1, 6, .2); } if (id === g.id) { chord(3, 6, .9); g.buzz('heavy'); if (d.pp) g.gain(d.pp, g.W / 2, H, { size: 40 + Math.min(16, d.pp) }); } else if (by !== g.id) g.sfx('done', { vol: .35 }); }
    if (d.h) { const [id, by, vx, vz] = d.h, b = W.b.get(id); if (b) { this.boom(b.x, .8, b.z, this.col(id), 14, 6, .26); b.kx = vx; b.kz = vz; } if (by === g.id) { chord(1, 4, .7); if (d.pp) g.gain(d.pp, g.W / 2, H, { size: 36 + Math.min(18, d.pp) }); } }
  }
  ev(e) { const g = this.g, me = e[1].id === g.id; if (e[0] === 'open') { if (me) { g.sfx('tap', { vol: .5, rate: .7 }); g.buzz('tick'); } } else if (e[0] === 'boing') { g.sfx('pop', { vol: .5, rate: 1.2 }); this.boom(e[1].x, .7, e[1].z, rgb(COL[4]), 6, 5, .18); } else if (e[0] === 'shove') { g.sfx('boom', { vol: .5, rate: 1.4 }); this.boom(e[2].x, .9, e[2].z, BALL, 12, 7, .24); if (e[1].by === g.id) { g.buzz('heavy'); g.fx.shake(6); } } else if (e[0] === 'bang') { g.sfx('drop', { vol: .4, rate: 1.2 }); this.boom(e[1].x, .7, e[1].z, BALL, 5, 4, .16); } }
  fell(b) { const e = this.gone.at(-1); e.kx = this.W.b.get(b.id)?.kx ?? 0; e.kz = this.W.b.get(b.id)?.kz ?? 0; b.kx = b.kz = 0; if (!e.kx && !e.kz) { e.kx = -Math.cos(b.dir) * 5; e.kz = -Math.sin(b.dir) * 5; } }
  dim(b) { return super.dim(b) * (b.rev ? .72 : 1); }
  /** Le ballon et sa bande, qui tourne dans le sens où il roule. */
  ball(x, y, z, vx, vz, a, flash = 0, r = BR, SKY = BALL) { const { sc } = this, q = Math.hypot(vx, vz) > .05 ? tilt(vz, -vx, a) : tilt(.6, .8, a + .9), h = r * .22, col = flash ? tint(SKY, .45) : SKY; sc.put('ball', x, y, z, r * 2, r * 2, r * 2, col, { b: 0 }); const ux = 2 * (q[0] * q[1] - q[3] * q[2]), uy = 1 - 2 * (q[0] * q[0] + q[2] * q[2]), uz = 2 * (q[1] * q[2] + q[3] * q[0]); sc.put('cyl', x - ux * h / 2, y + r - uy * h / 2, z - uz * h / 2, r * 2.03, h, r * 2.03, BAND, { b: 0, q }); }
  hands(b, col, k, dim) { const put = craft(this.sc, b.x, 0, b.z, b.dir, 1); for (const s of [-1, 1]) k === 'up' ? put('ball', .05, 1.12, s * .5, .3, .3, .3, tint(col, .25), { b: 0, a: dim }) : put('ball', .78, .62, s * (.3 + .32 * (b.g / OPEN)), .36, .36, .36, SKIN, { b: 0, a: dim }); }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), my = this.me; this.shoot(w.x, w.z, 13.4, dt); fence(sc, this.R, (a, i) => [i % 4 < 2 ? rgb(COL[5]) : tint(stone(), .3)]); for (const e of W.walls) if (!e.k && this.seen(e.x, e.z, 3)) drawWall(sc, e); floor(sc, W, (x, z, r) => this.seen(x, z, r)); this.S.floor(sc);
    const line = tint(stone(), T.dark ? .1 : .35); for (let i = 0; i < 26; i++) { const a = i * TAU / 26; sc.put('box', Math.cos(a) * 2.6, .006, Math.sin(a) * 2.6, .16, .02, .44, line, { yaw: -a, b: 0 }); }
    if (my?.on && my.q && !this.demo && t > 0) { const m = W.mark(my), a = m ? aim(my, m) : my.dir, far = m ? dist(my, m) - 1.1 : 6.5, col = this.col(g.id); for (let d = 1.5; d < far; d += .8) sc.put('cyl', my.x + Math.cos(a) * d, .02, my.z + Math.sin(a) * d, .24, .04, .24, col, { b: .01 }); if (m) { const s = 2 + Math.sin(now / 90) * .12; for (let i = 0; i < 12; i++) { const e = i * TAU / 12 + now / 700; sc.put('box', m.x + Math.cos(e) * s * .55, .02, m.z + Math.sin(e) * s * .55, .14, .05, .34, col, { yaw: -e, b: .01 }); } } }
    for (const b of W.l) {
      const col = pale(b, this.col(b.id)), dim = this.dim(b), run = Math.min(1, Math.hypot(b.vx, b.vz) / 7), u = clamp((now - (b.toss || 0)) / 190, 0, 1); hero(sc, b.x + Math.cos(b.dir) * Math.sin(u * Math.PI) * .3, 0, b.z + Math.sin(b.dir) * Math.sin(u * Math.PI) * .3, b.dir, col, { s: 1, run, t: W.t + b.id, dim, squash: b.g > 0 ? .35 : 0 }); this.S.worn(sc, b); if (b.gum > W.t) for (let i = 0; i < 6; i++) { const e = i / 6 * TAU + now / 300; sc.put('ball', b.x + Math.cos(e) * 1.05, .1, b.z + Math.sin(e) * 1.05, .26, .26, .26, rgb(COL[4]), { b: 0, pat: 5 }); } if (b.g > 0) this.hands(b, col, 'open', dim);
      if (b.q) { const late = b.h > HOLD - 2 && Math.sin(b.h * 14) > 0, hop = Math.abs(Math.sin((W.t + b.id) * 13)) * .2 * run, p = clamp(1 - (now - (b.caught ?? 0)) / 260, 0, 1); this.hands(b, col, 'up', dim); this.ball(b.x, 1.14 + hop + p * .5, b.z, 0, 0, b.dir, late, BR, W.B.get(b.q)?.gold ? GOLD : BALL); } this.name(b.id, b.x, b.q ? 2.5 : 1.7, b.z);
    }
    for (const o of W.B.values()) {
      if (o.who !== null) continue; const tr = o.trail ??= []; if (o.hot) { tr.unshift([o.x, o.y, o.z]); if (tr.length > 8) tr.pop(); } else tr.pop(); const col = this.col(o.by); tr.forEach(([x, y, z], i) => { if (i) { const s = BR * 1.8 * (1 - i / 10); sc.put('ball', x, y + BR - s / 2, z, s, s, s, tint(col, .15), { b: 0, a: .55 - i * .06 }); } });
      const SKY = o.gold ? GOLD : o.hot && o.boun > 0 ? rgb(COL[4]) : BALL; if (o.y > 1.5) sc.put('cyl', o.x, .01, o.z, .8, .02, .8, tint(stone(), T.dark ? -.4 : .1), { b: 0 }); if (o.gold && !o.hot) for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + now / 400; sc.put('box', o.x + Math.cos(a) * 1.25, .02, o.z + Math.sin(a) * 1.25, .12, .05, .5, GOLD, { yaw: -a, b: 0, pat: 5 }); } this.ball(o.x, o.y, o.z, o.vx, o.vz, o.turn ?? 0, 0, BR, SKY); if (!o.hot && t > 0) { const s = 1.5 + (now / 900 + o.id * .3) % 1 * .9; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; sc.put('box', o.x + Math.cos(a) * s / 2, .01, o.z + Math.sin(a) * s / 2, .09, .03, .24, BALL, { yaw: -a, b: 0, a: clamp(2.5 - s, 0, 1) }); } }
    }
    const G = W.giant; if (G) { this.ball(G.x, 0, G.z, G.vx, G.vz, G.turn, 0, BIG, G.by !== null && G.by !== undefined ? tint(this.col(G.by), .1) : BALL); const v = Math.hypot(G.vx, G.vz) || 1, a = Math.atan2(G.vz, G.vx); for (let i = 1; i < 4; i++) for (const e of [-1, 1]) sc.put('box', G.x + Math.cos(a) * (BIG + .3 + i * .75) - Math.sin(a) * e * .28, .02, G.z + Math.sin(a) * (BIG + .3 + i * .75) + Math.cos(a) * e * .28, .8, .04, .2, rgb(COL[1]), { yaw: -a + e * .785, b: 0, pat: 4, a: clamp(v / 4, .3, 1) * (1.2 - i * .28) }); }
    this.gone = this.gone.filter(b => now - b.t < 620); for (const b of this.gone) { const u = (now - b.t) / 620; hero(sc, b.x + (b.kx ?? 0) * u * .45, Math.sin(u * Math.PI) * 1.7, b.z + (b.kz ?? 0) * u * .45, b.dir + u * 9, pale(b, this.col(b.id)), { s: 1 - u * u * .75 }); }
    this.shards(dt); this.th.icon = my?.q ? 'throw' : 'grab'; this.end(c, undefined, (x, y, r) => { this.S.dots(c, x, y, r); for (const o of W.B.values()) if (o.who === null) { c.fillStyle = COL[o.gold ? 3 : 7]; c.beginPath(); c.arc(x + o.x * r / this.R0, y + o.z * r / this.R0, o.gold ? 4.5 : 3, 0, 7); c.fill(); } if (G) { c.fillStyle = COL[7]; c.beginPath(); c.arc(x + G.x * r / this.R0, y + G.z * r / this.R0, 6.5, 0, 7); c.fill(); } }); if (this.demo) return; this.S.top(c, t);
    if (my?.on && g.live()) { const o = G ?? [...W.B.values()].find(o => o.gold && o.who !== g.id); if (o) { const p = o.who !== null && o.who !== undefined ? W.b.get(o.who) ?? o : o; edge(this, c, p, COL[G ? 1 : 3], c => { c.fillStyle = G ? '#fff' : '#16181D'; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); }); } }
  }
}
