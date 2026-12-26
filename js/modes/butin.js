import { chord } from '../core/audio.js';
import { p as P, l as L, o as O } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, seat, tint, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, blocksOf, seatsOf, drawWall, fence, stone, edge } from './cogne.js';
import { ground, floor, SOFT } from '../core/sol.js';
/* ---------- Butin ----------
 * On ramasse des pièces, on les rapporte chez soi. Un coup d'épaule et celui qui en porte trop les sème ; et rien n'empêche de se servir chez le voisin. */
const WHITE = [1, 1, 1], HOME = 2.2, FULL = 30, GOLD = rgb(COL[3]), COIN = tint(GOLD, .3), RIM = tint(GOLD, -.22), r2 = v => Math.round(v * 100) / 100;
const land = (seed, n) => { const R = 12.5 + n * 1.5, home = Array.from({ length: n }, (_, i) => seat(n, i, R * .76)), walls = blocksOf(seed, R, 6 + n, seatsOf(n, R * .76), { min: 1.4, max: 3, mid: 1.8, pillar: .4, far: 4 }); return Object.assign(new World({ R, acc: 38, v: 8.2, bump: .7, dash: 10, cool: 1.7, walls, sol: ground(seed, R, home, SOFT, { walls }) }), { home, pace(b) { return this.v * (1 - Math.min(.42, (b.load ?? 0) * .016)); } }); };
export const butin = solo({
  id: 'butin', name: 'Butin', secs: 80, rule: 'Ramasse des pièces et rapporte-les chez toi. Bouscule ceux qui en portent trop.',
  how: 'Seules les pièces posées sur ta base comptent. Plus tu en portes, plus tu es lent. L\'éclair te fait bondir : un choc, et l\'autre sème plus de la moitié de sa pile. Tu peux aussi te servir directement sur la base des autres.',
  art: O(12, 7.4, 5.2, 'Y') + O(12, 7.4, 2.4, 'O') + P('M3.500 14.500H20.500L18.500 21.500H5.500Z', 'R') + L('M2.500 14.500H21.500', 'R', 2.4), demo: reel(() => butin, { n: 4, span: 9, seed: 8 }),
  server(s, k) {
    const n = s.ids.length, W = land(s.seed, n), C = new Map(), put = (x, z, v = 1, t = 0) => { C.set(++no, { x, z, v, t }); return [no, r2(x), r2(z), ...v > 1 ? [v] : []]; }; let no = 0, acc = 0, chest = 13; const raid = new Map();
    /** Des pièces en ligne ou en rond, jamais sur une base. */
    const bunch = m => { const l = []; for (let i = 0; i < 12; i++) { const [x, z] = W.spot(s.rng, 1.2), a = s.rng() * TAU, round = s.rng() < .4; if (W.home.some(h => Math.hypot(h[0] - x, h[1] - z) < HOME + 1.6)) continue; for (let j = 0; j < m; j++) { const u = round ? x + Math.cos(j / m * TAU) * 1.2 : x + Math.cos(a) * j * .95, v = round ? z + Math.sin(j / m * TAU) * 1.2 : z + Math.sin(a) * j * .95; if (Math.hypot(u, v) < W.R - 1 && !W.walls.some(w => w.r ? Math.hypot(u - w.x, v - w.z) < w.r + .5 : Math.abs(u - w.x) < w.w / 2 + .5 && Math.abs(v - w.z) < w.h / 2 + .5)) l.push(put(u, v)); } break; } return l; };
    return judge(s, k, W, {
      seat: (_, i) => W.home[i], fresh: () => ({ load: 0, open: 0, pay: 0 }), more: b => [b.load],
      init() { const l = []; for (let i = 0; i < 6 + n * 3; i++) l.push(...bunch(3 + s.rng.int(4))); s.all({ g: l }); },
      hit(a, b, v) { const l = []; for (const [x, y] of [[a, b], [b, a]]) { if (!(y.hot > 0) && v < 12 || !x.load || x.shy > W.t) continue; const m = Math.ceil(x.load * (y.hot > 0 ? .6 : .25)); x.load -= m; x.shy = W.t + .6; x.open = W.t + .7; for (let i = 0; i < m; i++) { const q = i / m * TAU + s.rng() * .6, d = 1.3 + s.rng() * 2.4; let u = x.x + Math.cos(q) * d, w = x.z + Math.sin(q) * d; const e = Math.hypot(u, w); if (e > W.R - .8) { u *= (W.R - .8) / e; w *= (W.R - .8) / e; } l.push(put(u, w, 1, W.t + .45)); } s.all({ g: l.splice(0), o: x.id, by: y.id }); } },
      tick(t, dt) {
        acc += dt * (1.6 + n * .9); if (acc > 4 && C.size < 24 + n * 10) { acc -= 4; const l = bunch(3 + s.rng.int(4)); if (l.length) s.all({ g: l }); } else acc = Math.min(acc, 5);
        if (t > chest && t < s.secs - 7) { chest = t + 15; const [x, z] = W.spot(s.rng, 2, W.R * .45); s.all({ g: [put(x, z, 12, W.t + .6)] }); }
        for (const b of W.l) {
          if (W.t > b.open && b.load < FULL) for (const [i, o] of C) if (W.t > o.t && Math.hypot(b.x - o.x, b.z - o.z) < b.r + (o.v > 1 ? .8 : .5)) { C.delete(i); b.load = Math.min(FULL, b.load + o.v); s.all({ p: i, w: b.id }); if (b.load >= FULL) break; }
          const h = W.home.findIndex(e => Math.hypot(b.x - e[0], b.z - e[1]) < HOME); if (h < 0) { b.pay = 0; continue; } const id = s.ids[h]; b.pay += dt;
          if (id === b.id) { while (b.pay > .055 && b.load > 0) { b.pay -= .055; b.load--; s.add(id, 1); } if (!b.load) b.pay = 0; }
          else while (b.pay > .26) { b.pay -= .26; if (s.score[id] > 0 && b.load < FULL) { s.add(id, -1); b.load++; const key = b.id * 9 + id; s.all({ r: b.id, h: id, ...W.t > (raid.get(key) ?? -9) + 4 && raid.set(key, W.t) ? { al: 1 } : {} }); } }
        }
      },
    });
  },
  client: (g, k) => new Loot(g, k),
  bot(b, k) {
    const W = land(b.seed, b.ids.length), C = new Map(), mine = W.home[b.ids.indexOf(b.id)], home = { x: mine[0], z: mine[1] }; let goal = null, till = 0, wait = 0, rob = 0, whom = null; const want = 7 + b.rng() * 9; return pilot(b, k, W, (me, l, t) => {
      const left = b.secs - t, d = dist(me, home), rich = l.filter(o => (o.load ?? 0) > 4 && dist(me, o) < 5).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (me.load && (me.load >= want || d / 6 + 2.5 > left || d < 3)) { const near = l.some(o => dist(me, o) < 2.4 && (o.load ?? 0) < me.load); const go = near && d > 3 && t > wait && b.rng() < b.level * .5; if (go) wait = t + 2; return [d < .5 ? null : aim(me, home), go]; }
      if (rich && (me.load ?? 0) < 8 && b.rng() < .5 + b.level * .5) { const q = dist(me, rich), go = q < 3.6 && t > wait && b.rng() < .25 + b.level * .5; if (go) wait = t + 2; return [aim(me, rich, clamp(q * .06, 0, .35)), go]; }
      if (t > rob) { rob = t + 9 + b.rng() * 8; whom = b.rng() < .35 && t > 25 && l.length ? { at: W.home[b.ids.indexOf(b.rng.pick(l).id)], till: t + 6 } : null; } if (whom && t < whom.till && (me.load ?? 0) < want) return [aim(me, { x: whom.at[0], z: whom.at[1] }), false];
      if (t > till || !C.has(goal)) { till = t + 1.2; goal = null; let top = 1e9; for (const [i, o] of C) { const q = dist(me, o) / Math.sqrt(o.v) + b.rng() * 3 * (1 - b.level); if (q < top) { top = q; goal = i; } } } const o = C.get(goal); return [o ? aim(me, o) : aim(me, { x: 0, z: 0 }), false];
    }, { more(o, [load]) { o.load = load; }, on(d) { if (d.g) for (const [i, x, z, v] of d.g) C.set(i, { x, z, v: v ?? 1 }); if (d.p) C.delete(d.p); } });
  },
});
class Loot extends Ring {
  constructor(g, k) { super(g, k, land(g.seed, g.ids.length), true); this.C = new Map(); this.fly = []; this.alarm = -9; }
  body() { return { load: 0, tip: 0, tz: 0 }; } born(b) { b.load = 0; }
  more(b, [load]) { const was = b.load; b.load = load; if (load >= was || b.lost > performance.now() - 300) return; const i = this.g.ids.indexOf(b.id), h = this.W.home[i]; if (Math.hypot(b.x - h[0], b.z - h[1]) > HOME + 1.5) return; const n = was - load; for (let j = 0; j < Math.min(4, n); j++) this.fly.push({ x: b.x, y: 1.6 + was * .13, z: b.z, X: h[0], Z: h[1], Y: 1, t: performance.now() + j * 40 }); if (b.id === this.g.id) { this.run2 = performance.now() - (this.paid ?? 0) < 400 ? (this.run2 ?? 0) + 1 : 0; this.paid = performance.now(); this.g.note(Math.min(16, this.run2), { vol: .6 }); this.g.buzz('tick'); } }
  hear(d, now) {
    const { g, W } = this; if (d.g) { const o = d.o === undefined ? null : W.b.get(d.o); for (const [i, x, z, v] of d.g) this.C.set(i, { x, z, v: v ?? 1, t: now + (o ? 0 : Math.random() * 250), from: o ? { x: o.x, z: o.z } : null }); if (o) { o.lost = now; g.sfx('splash', { vol: d.o === g.id || d.by === g.id ? .8 : .3 }); if (d.o === g.id) { g.buzz('twice'); g.fx.shake(12); g.fx.text(g.W / 2, g.area.y + g.area.h * .32, `−${d.g.length}`, { size: 36, color: COL[1] }); } else if (d.by === g.id) { g.buzz('heavy'); chord(2, 4, .7); } } else if (d.g.length === 1 && d.g[0][3] > 1) { this.chest = d.g[0][0]; g.sfx('drop', { vol: .7 }); } }
    if (d.p) { const o = this.C.get(d.p); this.C.delete(d.p); if (o) { const b = W.b.get(d.w); this.fly.push({ x: o.x, y: .5, z: o.z, to: d.w, t: now }); if (d.w === g.id) { if (o.v > 1) { chord(3, 6, .9); g.buzz('heavy'); g.gain(o.v, g.W / 2, g.area.y + g.area.h * .34, { size: 40 }); } else { g.sfx('pick', { vol: .5, rate: 1 + Math.min(.8, (b?.load ?? 0) * .03) }); g.buzz('tick'); } } } }
    if (d.r !== undefined) { const h = W.home[g.ids.indexOf(d.h)]; this.fly.push({ x: h[0], y: 1, z: h[1], to: d.r, t: now }); if (d.r === g.id) { g.sfx('steal', { vol: .3, rate: 1.2 }); g.buzz('tick'); } if (d.h === g.id) { this.alarm = now; if (d.al) { g.sfx('warn', { vol: .8 }); g.buzz('twice'); g.fx.text(g.W / 2, g.area.y + g.area.h * .22, g.name(d.r) + ' te vole', { size: 24, color: COL[1] }); } } }
  }
  /** Une pièce penchée, qui tourne sur elle-même. */
  coin(x, y, z, spin, s = 1) { const u = Math.sin(.5), v = Math.cos(.5), a = Math.sin(spin / 2), b = Math.cos(spin / 2); this.sc.put('cyl', x, y + .12, z, .88 * s, .19 * s, .88 * s, COIN, { b: .05, q: [b * u, a * v, -a * u, b * v] }); }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(); this.shoot(w.x, w.z, 13, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); floor(sc, W, (x, z, r) => this.seen(x, z, r)); for (const e of W.walls) if (!e.k && this.seen(e.x, e.z, 3)) drawWall(sc, e);
    g.ids.forEach((id, i) => {
      const [x, z] = W.home[i]; if (!this.seen(x, z, 4)) return; const col = this.col(id), n = Math.min(72, Math.max(0, g.scores[id] ?? 0)), hot = id === g.id && now - this.alarm < 500 && now % 240 < 120; sc.put('cyl', x, .01, z, HOME * 2, .1, HOME * 2, hot ? WHITE : col, { b: .05 }); sc.put('cyl', x, .06, z, HOME * 1.72, .09, HOME * 1.72, tint(col, T.dark ? -.35 : .62), { b: .04 });
      for (let j = 0; j < n; j++) { const q = j % 9, lv = j / 9 | 0, u = q ? (q - 1) / 8 * TAU + .2 : 0, r = q ? .86 : 0; sc.put('cyl', x + Math.cos(u) * r + Math.sin(j * 7.1) * .03, .14 + lv * .17, z + Math.sin(u) * r + Math.cos(j * 5.3) * .03, .68, .16, .68, (lv + q) % 2 ? COIN : GOLD, { b: .04 }); }
    });
    for (const [i, o] of this.C) {
      if (!this.seen(o.x, o.z, 1)) continue; const u = (now - o.t) / (o.from ? 420 : 300); if (u < 0) continue; const k = Math.min(1, u); let x = o.x, z = o.z, y = o.from ? .15 + Math.sin(k * Math.PI) * 2.2 : .15 + Math.sin(now / 320 + o.x * 2) * .06; if (o.from) { x = lerp(o.from.x, o.x, k); z = lerp(o.from.z, o.z, k); }
      if (o.v > 1) { const d = y + (1 - k) * 6, W2 = rgb('#8A5A36'); sc.put('box', x, d, z, 1.5, .8, 1.05, W2, { b: .1, yaw: .4 }); sc.put('box', x, d + .78, z, 1.56, .4, 1.1, tint(W2, .2), { b: .16, yaw: .4 }); for (const e of [-.5, .5]) sc.put('box', x + Math.cos(.4) * e, d - .02, z - Math.sin(.4) * e, .18, 1.24, 1.16, GOLD, { b: .04, yaw: .4 }); sc.put('box', x + Math.sin(.4) * .54, d + .5, z + Math.cos(.4) * .54, .32, .38, .12, GOLD, { b: .05, yaw: .4 }); } else this.coin(x, y, z, now / 480 + o.x, o.from ? 1 : k);
    }
    for (const b of W.l) {
      const ax = (b.vx - (b.pvx ?? b.vx)) / Math.max(dt, .008), az = (b.vz - (b.pvz ?? b.vz)) / Math.max(dt, .008); b.pvx = b.vx; b.pvz = b.vz; b.tip = lerp(b.tip ?? 0, clamp(-ax * .0016 - b.vx * .0035, -.07, .07), Math.min(1, dt * 7)); b.tz = lerp(b.tz ?? 0, clamp(-az * .0016 - b.vz * .0035, -.07, .07), Math.min(1, dt * 7));
      hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), { s: 1.35, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim: this.dim(b), squash: b.hot > 0 ? 1 : 0 }); const n = Math.min(FULL, b.load ?? 0); for (let j = 0; j < n; j++) sc.put('cyl', b.x + b.tip * j * (1 + j * .06), 1.38 + j * .15, b.z + b.tz * j * (1 + j * .06), .84, .14, .84, j % 2 ? COIN : GOLD, { b: .04 }); if (n) sc.put('cyl', b.x + b.tip * n * (1 + n * .06), 1.38 + n * .15, b.z + b.tz * n * (1 + n * .06), .5, .03, .5, RIM, { b: 0 }); this.name(b.id, b.x, 2 + n * .155, b.z);
    }
    if (this.fly.length > 36) this.fly.splice(0, this.fly.length - 36); this.fly = this.fly.filter(e => { const u = (now - e.t) / 260; if (u >= 1) return false; if (u < 0) return true; const b = e.to === undefined ? null : W.b.get(e.to), X = b ? b.x : e.X, Z = b ? b.z : e.Z, Y = b ? 1.5 + (b.load ?? 0) * .15 : e.Y; this.coin(lerp(e.x, X, u), lerp(e.y, Y, u) + Math.sin(u * Math.PI) * 1.1, lerp(e.z, Z, u), u * 9, .9); return true; });
    this.falls(dt, (b, y) => hero(sc, b.x, y, b.z, b.dir, this.col(b.id), { s: 1.35 })); this.shards(dt); const mine = W.home[g.ids.indexOf(g.id)]; this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; g.ids.forEach((id, i) => { c.fillStyle = g.color(id); c.globalAlpha = .45; c.beginPath(); c.arc(x + W.home[i][0] * q, y + W.home[i][1] * q, 7, 0, 7); c.fill(); }); c.globalAlpha = 1; }); if (this.demo || !mine) return;
    if ((this.me?.load ?? 0) > 0 || now - this.alarm < 1500) edge(this, c, { x: mine[0], z: mine[1], y: .5 }, g.color(g.id), c => { c.fillStyle = '#fff'; c.beginPath(); for (const [u, v] of [[0, -8], [8, -1], [5.5, -1], [5.5, 7], [-5.5, 7], [-5.5, -1], [-8, -1]]) c.lineTo(u, v); c.fill(); });
    const o = this.C.get(this.chest); if (o) edge(this, c, { x: o.x, z: o.z, y: .5 }, COL[3], c => { c.fillStyle = '#16181D'; c.beginPath(); c.roundRect(-7.5, -5.5, 15, 12, 2); c.fill(); c.fillStyle = COL[3]; c.fillRect(-7.5, -1.2, 15, 1.8); c.fillRect(-1.8, -2.6, 3.6, 4.6); });
  }
}
