// La horde : des dizaines de bestioles nous courent après. On ne fait que bouger, le reste tire tout seul.
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, dist, seat, tint, TAU, T, COL, clamp, lerp, text } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { ground, floor, FLAT } from '../core/sol.js';
import { solo, fence, stone, seatsOf, blocksOf, drawWall } from './cogne.js';

/** Les bestioles : la petite, la rapide, la grosse, l'énorme. r rayon, hp coups, v vitesse, g pépites. */
const KIND = [{ r: .42, hp: 1, v: 2.3, g: 1 }, { r: .36, hp: 1, v: 3.7, g: 1 }, { r: .78, hp: 5, v: 1.8, g: 4 }, { r: 1.5, hp: 34, v: 1.5, g: 18 }];
const POW = ['Tir double', 'Cadence', 'Lame', 'Onde', 'Vitesse', 'Aimant'], CAP = [4, 3, 4, 3, 2, 2], HUE = [1, 3, 5, 6, 7, 2], STEPS = [8, 20, 36, 56, 80, 108, 140, 176, 216, 260], HP = 3, SHOT = 17, SIGHT = 7.6, OLD = 16, r2 = v => Math.round(v * 100) / 100, WHITE = [1, 1, 1], INK = [.09, .095, .115], STEEL = rgb('#C7CEDA');
class Yard extends World { pace(b) { return this.v * (1 + .13 * (b.leg ?? 0)); } }
/** Le terrain : des rochers, et ce que le sol réserve. */
const yard = (n, seed) => { const R = 14 + n * 1.3, seats = seatsOf(n, R * .45), sol = ground(seed, R, seats, FLAT), all = [...sol.walls, ...sol.pads], rocks = blocksOf(seed, R, 4 + n, seats, { min: 1.7, max: 3.4, pillar: 1, far: 2.4 }).filter(w => all.every(p => Math.hypot(p.x - w.x, p.z - w.z) > p.r + w.r + .9)); return new Yard({ R, v: 5.7, bump: .7, dash: 8, cool: 2.6, sol, walls: rocks }); };
const blade = (b, i, n, now) => { const a = now / 1000 * 3.3 + i * TAU / n; return [b.x + Math.cos(a) * 2.15, b.z + Math.sin(a) * 2.15, a]; };
/** Toutes les bestioles : le même calcul chez l'hôte, sur les téléphones et pour les robots. */
class Swarm {
  constructor(W) { this.W = W; this.m = new Map(); }
  add(i, x, z, k) { const m = { i, x, z, k, vx: 0, vz: 0, r: KIND[k].r, hp: KIND[k].hp, dir: 0 }; this.m.set(i, m); return m; }
  step(dt, t) {
    const l = this.W.l, M = [...this.m.values()], up = 1 + clamp(t, 0, 90) / 210, k = Math.min(1, dt * 5); for (const m of M) { let top = 1e9, o = null; for (const b of l) { const d = Math.hypot(b.x - m.x, b.z - m.z); if (d < top) { top = d; o = b; } } const v = KIND[m.k].v * up, a = m.dir = o ? Math.atan2(o.z - m.z, o.x - m.x) : Math.atan2(-m.z, -m.x); m.vx += (Math.cos(a) * v - m.vx) * k; m.vz += (Math.sin(a) * v - m.vz) * k; m.x += m.vx * dt; m.z += m.vz * dt; for (const w of this.W.walls) this.W.wall(m, w); }
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { const a = M[i], b = M[j], dx = b.x - a.x, q = a.r + b.r; if (dx > q || dx < -q) continue; const dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d >= q) continue; const A = a.r * a.r, B = b.r * b.r, e = (q - d) / d * .5 / (A + B); a.x -= dx * e * B; a.z -= dz * e * B; b.x += dx * e * A; b.z += dz * e * A; }
  }
  /** Recalage : des positions vraies, quelques bestioles à la fois. */
  fix(l) { for (let n = 0; n < l.length; n += 3) { const m = this.m.get(l[n]); if (!m) continue; const x = l[n + 1] / 10 - m.x, z = l[n + 2] / 10 - m.z, k = Math.hypot(x, z) > 2.5 ? 1 : .35; m.x += x * k; m.z += z * k; } }
}
export const horde = solo({
  id: 'horde', name: 'La horde', secs: 90, rule: 'Esquive les bestioles, tu tires tout seul. Ramasse leurs pépites avant les autres.',
  how: 'Ton bloc vise la bestiole la plus proche, à toi de bouger. Assez de pépites, et deux pouvoirs tombent près de toi : marche sur celui que tu veux. Trois morsures et tu perds une partie de ta récolte. L\'éclair te lance, et celui que tu percutes lâche des pépites. Le terrain change à chaque partie.',
  art: Q(8.5, 8.5, 7, 'R', 1.8) + O(4, 5, 2.6, 'G') + O(20, 6, 2.6, 'G') + O(4.5, 19, 2.6, 'G') + O(20, 18.500, 3.2, 'G') + L('M16.500 9.500L18 8M7.500 7.500L6.500 6.500', 'Y', 1.8), demo: reel(() => horde, { n: 4, span: 12, seed: 8, from: 2, secs: 9 }),
  server(s, k) {
    const n = s.ids.length, W = yard(n, s.seed), S = new Swarm(W), G = new Map(), shots = []; let no = 0, gn = 0, next = .2, big = [30, 62], beat = 0, turn = 0;
    const gem = (x, z, v, t) => { const d = Math.hypot(x, z), m = W.R - .8; if (d > m) { x *= m / d; z *= m / d; } G.set(++gn, { x, z, v, t: t + OLD, on: t + .25 }); return [gn, r2(x), r2(z), v]; };
    const spill = (b, v, by) => { v = Math.min(v, s.score[b.id]); if (v < 1) return; s.add(b.id, -v); const l = [], c = Math.min(8, v); for (let i = 0; i < c; i++) { const a = s.rng() * TAU, e = 1.6 + s.rng() * 1.6; l.push(gem(b.x + Math.cos(a) * e, b.z + Math.sin(a) * e, Math.floor(v / c) + (i < v % c ? 1 : 0), s.t() + .3)); } s.all({ g: l, o: b.id, by, v }); };
    const harm = (m, v, by) => { if (!S.m.has(m.i)) return; m.hp -= v; if (m.hp > 0) { s.all({ h: m.i }); return; } S.m.delete(m.i); const l = [], v0 = KIND[m.k].g, c = m.k === 3 ? 9 : m.k === 2 ? 2 : 1; for (let i = 0; i < c; i++) { const a = s.rng() * TAU, e = c > 1 ? m.r * (.5 + s.rng()) : 0; l.push(gem(m.x + Math.cos(a) * e, m.z + Math.sin(a) * e, v0 / c, s.t())); } s.all({ z: m.i, by, g: l }); };
    const offer = b => { const l = POW.map((_, i) => i).filter(i => b.p[i] < CAP[i]); if (b.pads || l.length < 2) return; b.due--; s.rng.shuffle(l); const a = s.rng() * Math.PI, o = b.pads = []; for (const [i, d] of [[0, 1], [1, -1]]) { let x = b.x + Math.cos(a) * 2.7 * d, z = b.z + Math.sin(a) * 2.7 * d; for (let e = 0; e < 8 && !W.open(x, z, .7); e++) { x = b.x + Math.cos(a + e * .4) * 2.7 * d; z = b.z + Math.sin(a + e * .4) * 2.7 * d; } const q = Math.hypot(x, z), m = W.R - 1.2; if (q > m) { x *= m / q; z *= m / q; } o.push({ k: l[i], x, z, on: s.t() + .45 }); } s.all({ t: b.id, l: o.map(e => [e.k, r2(e.x), r2(e.z)]) }); };
    const J = judge(s, k, W, {
      seat: (_, j, i) => seat(n, i, W.R * .45), body: () => ({ r: .62, p: [0, 0, 0, 0, 0, 0], xp: 0, lv: 0, due: 0, fire: 0, wave: 0 }), fresh: () => ({ hp: HP, pads: null }), init() { const l = []; for (let i = 0; i < 6 + n * 2; i++) { const a = i / (6 + n * 2) * TAU + s.rng() * .3, R = W.R * (.8 + s.rng() * .15); S.add(++no, Math.cos(a) * R, Math.sin(a) * R, 0); l.push([no, r2(Math.cos(a) * R), r2(Math.sin(a) * R), 0]); } s.all({ n: l }); }, more: b => [b.hp, b.p[2], b.p[4], b.lv], dead(id, by, b) { b.pads = null; spill(b, Math.ceil(s.score[id] * .2), null); },
      hit(a, b) { for (const [x, y] of [[a, b], [b, a]]) if (y.hot > 0 && !(x.shy > W.t)) { x.shy = W.t + 1.2; spill(x, 3, y.id); } },
      tick(t, dt) {
        S.step(dt, t); const want = Math.min(58, 10 + n * 4 + t * .5); if (t > next && S.m.size < want) { next = t + .3; const a = s.rng() * TAU, l = []; for (let i = 0, c = 1 + s.rng.int(3); i < c; i++) { const q = s.rng(), kd = t > 24 && q < .1 ? 2 : t > 14 && q < .36 ? 1 : 0, u = a + (i - 1) * .16, R = W.R + 1.4 + s.rng(); S.add(++no, Math.cos(u) * R, Math.sin(u) * R, kd); l.push([no, r2(Math.cos(u) * R), r2(Math.sin(u) * R), kd]); } s.all({ n: l }); }
        if (big.length && t > big[0]) { big.shift(); const a = s.rng() * TAU, R = W.R + 1; S.add(++no, Math.cos(a) * R, Math.sin(a) * R, 3); s.all({ n: [[no, r2(Math.cos(a) * R), r2(Math.sin(a) * R), 3]] }); }
        const M = [...S.m.values()], now = s.now(); for (const b of W.l) {
          b.leg = b.p[4]; if (t > b.fire) { const l = M.filter(m => S.m.has(m.i) && Math.hypot(m.x - b.x, m.z - b.z) < SIGHT + m.r).sort((p, q) => dist(p, b) - dist(q, b)).slice(0, 1 + b.p[0]); b.fire = t + (l.length ? .62 * .78 ** b.p[1] : .1); if (l.length) { for (const m of l) shots.push({ i: m.i, by: b.id, at: t + dist(m, b) / SHOT }); s.all({ f: b.id, l: l.map(m => m.i) }); } }
          for (let i = 0; i < b.p[2]; i++) { const [x, z] = blade(b, i, b.p[2], now); for (const m of M) if (Math.hypot(m.x - x, m.z - z) < m.r + .42 && !(m.cut > t)) { m.cut = t + .32; harm(m, 1, b.id); } }
          if (b.p[3] && t > b.wave) { const q = 2.9 + b.p[3] * .5, l = M.filter(m => S.m.has(m.i) && dist(m, b) < q + m.r); if (l.length > 2) { b.wave = t + 5 - b.p[3]; s.all({ o: b.id, r: q, w: 1 }); for (const m of l) { const d = dist(m, b) || 1; m.vx += (m.x - b.x) / d * 13; m.vz += (m.z - b.z) / d * 13; harm(m, 2, b.id); } } }
          if (b.safe < W.t) for (const m of M) { if (!S.m.has(m.i)) continue; const d = dist(m, b); if (d > m.r + b.r - .06) continue; b.hp--; b.safe = W.t + 1.3; b.vx += (b.x - m.x) / (d || 1) * 10; b.vz += (b.z - m.z) / (d || 1) * 10; s.all({ u: b.id, hp: b.hp }); if (b.hp < 1) J.kill(b.id); break; } if (!b.on) continue;
          for (const [i, o] of G) if (t > o.on && dist(b, o) < b.r + .5 + b.p[5] * 1.1) { G.delete(i); s.add(b.id, o.v); b.xp += o.v; s.all({ p: i, w: b.id }); if (b.lv < STEPS.length && b.xp >= STEPS[b.lv]) { b.lv++; b.due++; } } if (b.due > 0) offer(b);
          for (const o of b.pads ?? []) if (t > o.on && dist(b, o) < 1.15) { b.p[o.k]++; b.pads = null; s.all({ k: b.id, w: o.k }); break; }
        }
        for (const e of shots.splice(0)) { if (t < e.at) { shots.push(e); continue; } const m = S.m.get(e.i); if (m) harm(m, 1, e.by); } for (const [i, o] of G) if (t > o.t) { G.delete(i); s.all({ p: i }); }
        if ((beat = 1 - beat) && S.m.size) { const l = [...S.m.values()], q = []; for (let i = 0; i < Math.min(11, l.length); i++) { const m = l[turn++ % l.length]; q.push(m.i, Math.round(m.x * 10), Math.round(m.z * 10)); } s.all({ q }); }
      },
    }); return J;
  },
  client: (g, k) => new Pack(g, k),
  bot(b, k) {
    const W = yard(b.ids.length, b.seed), S = new Swarm(W), G = new Map(); let pads = null, was = 0, wait = 0; return pilot(b, k, W, (me, l, t) => {
      S.step(Math.min(.3, t - was), t); was = t; const near = [...S.m.values()].filter(m => dist(m, me) < 6), gems = [...G.values()].filter(o => dist(o, me) < 11); let go = 0, top = -1e9; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = me.x + Math.cos(a) * 1.9, z = me.z + Math.sin(a) * 1.9; let v = -Math.max(0, Math.hypot(x, z) - W.R + 2.4) * 3 - Math.hypot(x, z) * .05; for (const o of l) v -= Math.max(0, 4.5 - Math.hypot(o.x - x, o.z - z)) * .55; for (const m of near) { const d = Math.hypot(m.x + m.vx * .25 - x, m.z + m.vz * .25 - z) - m.r - .6; if (d < 2.1) v -= (2.1 - d) ** 2 * lerp(1.1, 2.6, b.level); } let best = 0; for (const o of gems) best = Math.max(best, (2 + Math.min(4, o.v)) / (1.4 + Math.hypot(o.x - x, o.z - z))); v += best * 3; if (pads) { const o = pads[b.id % 2]; v += 6 / (1 + Math.hypot(o.x - x, o.z - z)); } if (v > top) { top = v; go = a; } }
      const close = near.filter(m => dist(m, me) < 1.9).length, f = close > 2 && t > wait && b.rng() < b.level * .5; if (f) wait = t + 3; return [go, f];
    }, { more(o, [hp, , leg]) { o.leg = leg; }, on(d) { if (Array.isArray(d.n)) for (const e of d.n) S.add(...e); if (d.z) S.m.delete(d.z); if (d.q) S.fix(d.q); if (d.g) for (const [i, x, z, v] of d.g) G.set(i, { x, z, v }); if (d.p) G.delete(d.p); if (d.t === b.id) pads = d.l.map(([k, x, z]) => ({ k, x, z })); if (d.k === b.id || d.x === b.id) pads = null; } });
  },
});
class Pack extends Ring {
  constructor(g, k) { super(g, k, yard(g.ids.length, g.seed), true); this.S = new Swarm(this.W); this.G = new Map(); this.shots = []; this.waves = []; this.th.icon = 'bolt'; this.pads = null; this.row = 0; this.xp = 0; }
  body() { return { r: .62, hp: HP, bl: 0, leg: 0, lv: 0 }; } born(b) { b.hp = HP; } more(b, [hp, bl, leg, lv]) { b.hp = hp; b.bl = bl; b.leg = leg; b.lv = lv; }
  quiet(key, ms) { const n = performance.now(); if (n - (this[key] ?? 0) < ms) return false; this[key] = n; return true; }
  hear(d, now) {
    const { g, W, S } = this; if (Array.isArray(d.n)) for (const e of d.n) { S.add(...e).born = now; if (e[3] === 3 && g.t() > 0) { g.sfx('warn', { vol: .8 }); g.buzz('fall'); g.fx.shake(8); g.fx.text(g.W / 2, g.area.y + g.area.h * .2, 'En voilà une énorme', { size: 25 }); } } if (d.q) S.fix(d.q);
    if (d.f !== undefined) { for (const i of d.l) if (S.m.has(i)) this.shots.push({ by: d.f, i, t: now }); if (d.f === g.id && this.quiet('fired', 90)) g.sfx('tap', { vol: .22, rate: 1.7 }); }
    if (d.h) { const m = S.m.get(d.h); if (m) { m.hot = now; if (this.quiet('knock', 60)) g.sfx('hit', { vol: .14, rate: 1.6 }); } }
    if (d.z) { const m = S.m.get(d.z); S.m.delete(d.z); if (m && this.sc.vp && this.seen(m.x, m.z, 1)) { this.boom(m.x, m.r, m.z, this.skin(m.k), m.k === 3 ? 40 : m.k === 2 ? 14 : 6, m.k > 1 ? 8 : 4.6, m.r * .55); if (m.k === 3) { g.sfx('boom'); g.fx.shake(16); g.buzz('fall'); } else if (d.by === g.id && this.quiet('kill', 55)) { g.sfx('pop', { vol: .3, rate: 1.2 }); g.buzz('tick'); } } }
    if (d.g) { const o = d.o === undefined ? null : W.b.get(d.o); for (const [i, x, z, v] of d.g) this.G.set(i, { x, z, v, t: now, from: o && { x: o.x, z: o.z } }); if (o && d.o === g.id) { g.sfx('steal'); g.buzz('twice'); g.gain(-d.v, g.W / 2, g.area.y + g.area.h * .34, { size: 34, color: COL[1] }); } else if (o && d.by === g.id) { chord(2, 4, .6); g.buzz('heavy'); } }
    if (d.p) { const o = this.G.get(d.p); this.G.delete(d.p); if (o && d.w === g.id) { this.xp += o.v; this.row = now - (this.ate ?? 0) < 1100 ? Math.min(12, this.row + 1) : 0; this.ate = now; if (this.quiet('eat', 45)) g.note(2 + this.row, { vol: .5 }); g.buzz('tick'); if (o.v > 1 && this.sc.vp) { const p = this.sc.spot(o.x, 1.2, o.z); g.gain(o.v, p.x, p.y, { size: 24 }); } } }
    if (d.o !== undefined && d.w && !d.g) { const b = W.b.get(d.o); if (b) { this.waves.push({ b, r: d.r, t: now }); g.sfx('zap', { vol: d.o === g.id ? .5 : .15 }); if (d.o === g.id) g.buzz('heavy'); } }
    if (d.u !== undefined) { const b = W.b.get(d.u); if (b) { b.hp = d.hp; b.safe = W.t + 1.3; this.boom(b.x, .6, b.z, this.col(b.id), 7, 5, .26); } if (d.u === g.id) { g.sfx('hit', { vol: .8 }); g.buzz('fall'); g.fx.shake(12); } }
    if (d.t === g.id && d.l) { this.pads = d.l.map(([k, x, z]) => ({ k, x, z, t: now })); g.sfx('win', { vol: .4 }); g.buzz('twice'); } if (d.x === g.id) this.pads = null; if (d.k !== undefined) { if (d.k === g.id) { this.pads = null; g.sfx('flag', { vol: .7 }); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, POW[d.w], { size: 26, color: COL[HUE[d.w]] }); } const b = W.b.get(d.k); if (b) this.boom(b.x, .5, b.z, rgb(COL[HUE[d.w]]), 10, 5, .24); }
  }
  skin(k) { const D = T.dark; return rgb(['#7C8492', '#A7714A', '#5E6675', '#4A4F5C'][k]).map(v => D ? v * 1.12 : v); }
  /** Une bestiole : un bloc bas, deux yeux qui te fixent, des cornes aux grosses. */
  beast(m, now) {
    const { sc } = this, r = m.r, u = m.born ? clamp((now - m.born) / 260, 0, 1) : 1, p = now / 1000 * (m.k === 1 ? 17 : m.k > 1 ? 7 : 11) + m.i * 1.7, up = Math.abs(Math.sin(p)) * r * .34, hot = now - (m.hot ?? -999) < 90, c = hot ? WHITE : this.skin(m.k), s = r * 2 * u, ca = Math.cos(m.dir), sa = Math.sin(m.dir), q = 1 + Math.sin(p * 2) * .07; sc.put('box', m.x, up, m.z, s / q, s * .92 * q, s / q, c, { b: .16 * s, yaw: -m.dir });
    for (const d of [-.44, .44]) { const x = m.x + (ca * .86 - sa * d) * r * u, z = m.z + (sa * .86 + ca * d) * r * u; sc.put('ball', x, up + s * .4, z, r * .62, r * .66, r * .62, WHITE, { b: 0 }); sc.put('ball', x + ca * r * .22, up + s * .46, z + sa * r * .22, r * .3, r * .36, r * .3, INK, { b: 0 }); if (m.k > 1) sc.put('cone', m.x - sa * d * r * 1.5, up + s * .8, m.z + ca * d * r * 1.5, r * .5, r * .75, r * .5, WHITE, { b: .02 }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, S, g } = this, now = performance.now(), m = this.me, D = T.dark; if (t > 0 && !g.over) S.step(Math.min(.05, dt), t); this.shoot(w.x, w.z, 14, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); floor(sc, W, (x, z, r) => this.seen(x, z, r)); for (const e of W.walls) if (!e.k && this.seen(e.x, e.z, e.s + 1)) drawWall(sc, e);
    for (const o of S.m.values()) if (this.seen(o.x, o.z, o.r)) this.beast(o, now);
    for (const [i, o] of this.G) { if (!this.seen(o.x, o.z)) continue; const u = clamp((now - o.t) / 320, 0, 1), x = o.from ? lerp(o.from.x, o.x, u) : o.x, z = o.from ? lerp(o.from.z, o.z, u) : o.z, s = (o.v > 1 ? .5 : .34) * (now - o.t > (OLD - 3) * 1000 && now % 240 < 90 ? .5 : 1); sc.put('box', x, .16 + Math.sin(u * Math.PI) * 1.2 + Math.sin(now / 260 + i) * .06, z, s, s, s, rgb(COL[o.v > 1 ? 1 : 3]), { b: s * .18, yaw: now / 500 + i, pat: 5 }); }
    this.shots = this.shots.filter(e => { const b = W.b.get(e.by), o = S.m.get(e.i); if (!b || !o) return false; const T0 = Math.max(.05, dist(b, o) / SHOT) * 1000, u = (now - e.t) / T0; if (u >= 1) return false; const x = lerp(b.x, o.x, u), z = lerp(b.z, o.z, u); sc.put('ball', x, .5, z, .3, .3, .3, tint(this.col(e.by), .25), { b: 0, pat: 5 }); return true; });
    this.waves = this.waves.filter(e => now - e.t < 420); for (const e of this.waves) { const u = (now - e.t) / 420, r = e.r * (1 - (1 - u) ** 3) * 2; sc.put('rim', e.b.x, .05, e.b.z, r, .16, r, tint(this.col(e.b.id), .3), { b: 0, a: 1 - u }); }
    for (const b of W.l) { const v = Math.hypot(b.vx, b.vz); hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), { s: 1.12, run: v / 5, t: W.t, dim: this.dim(b) }); const G = g.now?.() ?? now; for (let i = 0; i < (b.bl ?? 0); i++) { const [x, z, a] = blade(b, i, b.bl, G); sc.put('box', x, .42, z, .95, .13, .3, STEEL, { b: .05, yaw: -a, pat: 5 }); sc.put('box', x - Math.cos(a) * .52, .4, z - Math.sin(a) * .52, .22, .18, .36, this.col(b.id), { b: .04, yaw: -a }); } this.name(b.id, b.x, 2.1, b.z); if (b.hot > 0) this.boom(b.x, .3, b.z, tint(this.col(b.id), .4), 1, 3, .2); }
    for (const o of this.pads ?? []) { const u = clamp((now - o.t) / 420, 0, 1), y = (1 - u) ** 2 * 5, k = rgb(COL[HUE[o.k]]); sc.put('cyl', o.x, y, o.z, 1.9, .16, 1.9, k, { b: .06 }); sc.put('box', o.x, y + .5 + Math.sin(now / 240) * .1, o.z, .72, .72, .72, tint(k, .15), { b: .14, yaw: now / 600, pat: 5 }); }
    this.falls(dt, (b, y, u) => sc.put('box', b.x, .1 + u * 2.4, b.z, 1.1 * (1 - u), 1.1 * (1 - u), 1.1 * (1 - u), this.col(b.id), { b: .1, yaw: u * 9 })); this.shards(dt); this.end(c); if (this.demo || !m?.on) return;
    for (const o of this.pads ?? []) { if (now - o.t < 300) continue; const p = sc.spot(o.x, 1.9, o.z), s = POW[o.k]; c.font = '700 14px Lexend, sans-serif'; const L = c.measureText(s).width + 18, x = clamp(p.x, L / 2 + 6 + g.sl, g.W - g.sr - L / 2 - 6), y = Math.max(g.area.y + 14, p.y); c.fillStyle = T.ink; c.beginPath(); c.roundRect(x - L / 2, y - 13, L, 26, 8); c.fill(); text(c, s, x, y + .5, 14, T.bg, { w: 700 }); }
    const p = sc.spot(m.x, 0, m.z + 1.25), was = STEPS[(m.lv ?? 0) - 1] ?? 0, goal = STEPS[m.lv ?? 0] ?? 0; for (let i = 0; i < HP; i++) { c.fillStyle = T.bg; c.beginPath(); c.roundRect(p.x - 25 + i * 17, p.y - 1, 16, 10, 4); c.fill(); c.fillStyle = i < m.hp ? COL[1] : T.line; c.beginPath(); c.roundRect(p.x - 23.500 + i * 17, p.y + .5, 13, 7, 2.5); c.fill(); } if (goal) { const u = clamp((this.xp - was) / (goal - was), 0, 1); c.fillStyle = T.bg; c.beginPath(); c.roundRect(p.x - 25, p.y + 11, 50, 7, 3.5); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.roundRect(p.x - 24, p.y + 12, Math.max(5, 48 * u), 5, 2.5); c.fill(); }
  }
}
