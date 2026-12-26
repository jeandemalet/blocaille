import { chord } from '../core/audio.js';
import { o as O, l as L, q as Q } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, turn, tint, kinds, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb, tilt } from '../core/gl.js';
import { blocksOf, seatsOf, drawWall, fence, stone } from './cogne.js';

/* ---------- Fléau ----------
 * Une masse au bout d'une chaîne. Bouton tenu, elle tourne ; lâché, elle part. */
const MAX = 14, HARD = 10.5, SPINS = 2.1, REST = .8, STEEL = [.62, .65, .72], SPIKES = [[1, 0, 0], [1, 0, 1.571], [0, 1, 1.571], [1, 1, .9], [1, -1, .9]], len = q => 2.5 + q * .075, big = q => .5 + q * .034, r2 = v => Math.round(v * 100) / 100;
class Yard extends World {
  pace(b) { return this.v * (b.spin > 0 ? .8 : 1) * (1 - (b.q ?? 0) * .008); }
  step(dt) {
    super.step(dt); const l = this.l; for (const b of l) this.mass(b, dt, l);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.mx === undefined || b.mx === undefined) continue; const dx = b.mx - a.mx, dz = b.mz - a.mz, d = Math.hypot(dx, dz) || .01, q = big(a.q) + big(b.q) - d; if (q <= 0) continue; const x = dx / d, z = dz / d, v = (a.mu - b.mu) * x + (a.mv - b.mv) * z; a.mx -= x * q / 2; a.mz -= z * q / 2; b.mx += x * q / 2; b.mz += z * q / 2; if (v <= 0) continue; const J = v * .95; a.mu -= x * J; a.mv -= z * J; b.mu += x * J; b.mv += z * J; for (const e of [a, b]) if (e.spin > 0) { e.w *= -.55; e.way *= -1; } if (v > 5) this.ev.push(['clang', (a.mx + b.mx) / 2, (a.mz + b.mz) / 2, v, a, b]); }
  }
  /** La masse d'un joueur : elle traîne, elle tourne, ou elle est lancée. */
  mass(b, dt, l) {
    const L = len(b.q ??= 0); if (b.mx === undefined) { b.mx = b.x - Math.cos(b.dir) * L * .8; b.mz = b.z - Math.sin(b.dir) * L * .8; b.mu = b.mv = b.w = b.spin = b.fly = 0; b.way = 1; } b.fly = Math.max(0, b.fly - dt); let dx = b.mx - b.x, dz = b.mz - b.z, d = Math.hypot(dx, dz) || .01; const F = this.fast ?? 1;
    if (b.f && b.cd <= 0 && b.spin < SPINS) {
      if (!(b.spin > 0)) { const w = (dx * (b.mv - b.vz) - dz * (b.mu - b.vx)) / (d * d); b.way = Math.abs(w) > .6 ? Math.sign(w) : b.way || 1; b.w = clamp(w, -8, 8); this.ev.push(['spin', b]); } b.spin += dt; b.w += (b.way * 9.4 * F - b.w) * Math.min(1, dt * 3.2); const a = Math.atan2(dz, dx) + b.w * dt; d += (L - d) * Math.min(1, dt * 9); b.mx = b.x + Math.cos(a) * d; b.mz = b.z + Math.sin(a) * d; b.mu = b.vx - Math.sin(a) * b.w * d; b.mv = b.vz + Math.cos(a) * b.w * d;
    } else {
      if (b.spin > 0) { b.spin = 0; b.cd = REST / F; b.fly = Math.abs(b.w) > 4 ? .4 : 0; if (b.fly) { b.mu *= 1.12; b.mv *= 1.12; this.ev.push(['throw', b]); } } const k = Math.exp(-(b.fly ? .4 : 2.1) * dt); b.mu *= k; b.mv *= k; b.mx += b.mu * dt; b.mz += b.mv * dt; dx = b.mx - b.x; dz = b.mz - b.z; d = Math.hypot(dx, dz) || .01; const M = b.fly ? L * 2.3 : L; if (d > M) { const x = dx / d, z = dz / d, v = (b.mu - b.vx) * x + (b.mv - b.vz) * z, go = Math.min(d - M, (d - M) * 11 * dt + .02); b.mx -= x * go; b.mz -= z * go; if (v > 0) { b.mu -= x * v; b.mv -= z * v; } b.mu -= x * 34 * dt * Math.min(1, d - M); b.mv -= z * 34 * dt * Math.min(1, d - M); }
      const r = b.r + big(b.q) * .7; if (d < r && !b.fly) { b.mx = b.x + dx / d * r; b.mz = b.z + dz / d * r; const v = ((b.mu - b.vx) * dx + (b.mv - b.vz) * dz) / d; if (v < 0) { b.mu -= dx / d * v; b.mv -= dz / d * v; } }
    }
    const e = { x: b.mx, z: b.mz, vx: b.mu, vz: b.mv, r: big(b.q) * .85 }, R = Math.hypot(e.x, e.z), n = this.ev.length; let hit = false; for (const w of this.walls) { const u = e.vx, v = e.vz, X = e.x, Z = e.z; this.wall(e, w); if (X !== e.x || Z !== e.z) { hit = true; if (Math.hypot(u - e.vx, v - e.vz) > 6) this.ev.push(['clang', e.x, e.z, 8, b]); } } if (R > this.R - e.r) { const x = e.x / R, z = e.z / R, v = e.vx * x + e.vz * z; e.x = x * (this.R - e.r); e.z = z * (this.R - e.r); if (v > 0) { e.vx -= x * v * 1.4; e.vz -= z * v * 1.4; if (v > 6) this.ev.push(['clang', e.x, e.z, v, b]); } } if (hit && b.spin > 0) { b.w *= -.5; b.way *= -1; } b.mx = e.x; b.mz = e.z; b.mu = e.vx; b.mv = e.vz;
    for (const o of l) { if (o === b || o.safe > this.t || b.safe > this.t) continue; const X = o.x - b.mx, Z = o.z - b.mz, D = Math.hypot(X, Z) || .01; if (D > big(b.q) + o.r * .92) continue; const v = ((b.mu - o.vx) * X + (b.mv - o.vz) * Z) / D, s = Math.hypot(b.mu - o.vx, b.mv - o.vz); if (s > HARD && v > 2) this.ev.push(['smash', b, o, s]); else if (v > 0) { o.vx += X / D * v * .5; o.vz += Z / D * v * .5; b.mu -= X / D * v; b.mv -= Z / D * v; } }
  }
}
const yard = (seed, n, k) => { const R = 11.5 + n * 1.3; return new Yard({ R, moods: ['glisse', 'vite', 'nuit'], fast: k.fast, acc: 36 * k.fast, v: 7 * k.fast, bump: .5, walls: blocksOf(seed, R, 3 + n, seatsOf(n, R * .62), { min: 1.5, max: 2.5, mid: 2.2, pillar: 1, far: 3.6 }) }); };
const base = {
  id: 'fleau', name: 'Fléau', arena: true, referee: true, trio: true, cat: 'arenes', how: 'Bouton tenu, la masse tourne deux secondes au plus. Relâché, elle part tout droit au bout de sa chaîne, puis revient. Un coup assez rapide fait perdre à l\'autre tous ses boulons, et s\'il n\'en a plus, il est sorti. Les boulons font aussi grossir ta masse et allongent la chaîne.',
  art: O(16.500, 7.500, 5.600, 'K') + L('M16.500 .8V14.200M9.800 7.500H23.200M11.800 2.800L21.200 12.200M21.200 2.800L11.800 12.200', 'K', 1.900) + L('M12.500 11.500L8 16', 'G', 2.200) + Q(1.500, 13.500, 9, 'R', 2),
  server(s, k) {
    const n = s.ids.length, W = yard(s.seed, n, k), G = new Map(), want = 10 + n * 4; let id = 0, next = 0; const drop = (m, at, far = 1) => { const l = []; for (let i = 0; i < m; i++) { let [x, z] = at ? [at.x + (s.rng() - .5) * 4.6 * far, at.z + (s.rng() - .5) * 4.6 * far] : W.spot(s.rng, .8); const d = Math.hypot(x, z), q = d > W.R - .7 ? (W.R - .7) / d : 1; G.set(++id, [x *= q, z *= q]); l.push([id, r2(x), r2(z)]); } if (l.length) s.all({ p: l }); };
    const J = judge(s, k, W, {
      fresh: () => ({ q: 2, r: .66, mx: undefined }), more: b => b.mx === undefined ? [0] : [b.q, r2(b.mx), r2(b.mz), r2(b.mu), r2(b.mv), r2(b.w), b.spin > 0 ? 1 : b.fly > 0 ? 2 : 0], init() { drop(want); }, dead(i, by, b) { if (by !== null && by !== undefined) { s.add(by, 5); const o = W.b.get(by); if (o) o.q = Math.min(MAX, (o.q ?? 0) + 2); } drop(Math.min(8, 2 + (b.q ?? 0)), b); },
      ev(e) {
        if (e[0] !== 'smash' || !e[2].on || !e[1].on || e[2].safe > W.t) return; const [, b, o] = e; if (!o.q) { J.kill(o.id, b.id); return; } const d = Math.hypot(o.x - b.mx, o.z - b.mz) || 1; o.vx += (o.x - b.mx) / d * 13; o.vz += (o.z - b.mz) / d * 13; drop(Math.min(8, o.q), o, 1.5); o.q = 0; o.safe = W.t + 1; s.add(b.id, 2); s.all({ h: [o.id, b.id] });
      },
      tick(t) { for (const b of W.l) for (const [i, [x, z]] of G) if (Math.hypot(b.x - x, b.z - z) < b.r + .6) { G.delete(i); b.q = Math.min(MAX, b.q + 1); s.add(b.id, 1); s.all({ e: i, w: b.id, n: b.q }); } if (t > next && G.size < (k.one ? want * (W.R / 16) ** 2 * clamp(1.5 - t / 60, 0, 1) : want)) { next = t + .32 / k.fast; drop(1); } },
    }); return J;
  },
  client: (g, k) => new Chain(g, k),
  bot(b, k) {
    const G = new Map(), W = yard(b.seed, b.ids.length, k); let hold = false, since = 0, rest = 0; return pilot(b, k, W, (me, l, t) => {
      const Lm = len(me.q ?? 0); let foe = null, near = 99; for (const o of l) { const d = dist(me, o) + (o.q ?? 0) * .1; if (d < near) { near = d; foe = o; } } if (foe) near = dist(me, foe);
      if (hold) { const th = Math.atan2((me.mz ?? me.z) - me.z, (me.mx ?? me.x) - me.x), way = Math.sign(me.w || 1), to = foe ? Math.atan2(foe.z - (me.mz ?? me.z), foe.x - (me.mx ?? me.x)) : 0, off = Math.abs(turn(th + way * (Math.PI / 2 + .9), to)); if (t - since > SPINS - .15 || !foe || near > Lm * 2.6 + 1 || t - since > .55 && near > Lm + .7 && near < Lm * 2.2 && off < .3 + (1 - b.level) * .6) { hold = false; rest = t + REST + .1 + (1 - b.level) * 1.1 * b.rng(); } return [foe ? near < Lm * .8 ? aim(foe, me) : aim(me, foe, .15) : null, hold]; }
      if (foe && foe.st === 1 && near < len(foe.q ?? 0) + 2.4) { if (t > rest && b.rng() < b.level * .5) { hold = true; since = t; return [aim(foe, me), true]; } return [aim(foe, me) + Math.sin(t) * .3, false]; } if (foe && t > rest && near < Lm * 1.9 + 1.4 && !(foe.safe > t)) { hold = true; since = t; return [aim(me, foe, .2), true]; }
      let to = null, best = 99; for (const [x, z] of G.values()) { const d = Math.hypot(x - me.x, z - me.z) + b.rng() * 2 * (1 - b.level); if (d < best) { best = d; to = { x, z }; } } if (foe && (best > 6 || (me.q ?? 0) > 5 && near < 11 || k.one && t > 25)) return [aim(me, foe, .2), false]; return [to ? aim(me, to) : foe ? aim(me, foe) : 0, false];
    }, { more(o, [q, mx, mz, mu, mv, w, st]) { Object.assign(o, { q, mx, mz, mu, mv, w, st }); }, on(d) { if (d.p) for (const [i, x, z] of d.p) G.set(i, [x, z]); if (d.e) G.delete(d.e); if (d.b?.[0] === b.id) hold = false; } });
  },
};
export const fleau = kinds({ ...base, demo: reel(() => fleau[0], { span: 10, seed: 4, secs: 9 }) }, ['Reste appuyé pour faire tourner ta masse, lâche pour l\'envoyer sur les autres.', 'Trois vies, et le terrain rétrécit. Le dernier entier gagne.', 'Tout va plus vite, une minute seulement.']);
class Chain extends Ring {
  constructor(g, k) { super(g, k, yard(g.seed, g.ids.length, k), true); this.G = new Map(); this.th.icon = 'loop'; }
  body() { return { q: 2, r: .66 }; } born(b) { Object.assign(b, { q: 2, mx: undefined, trail: [] }); }
  on(f, d) { if (d.s) this.lag = clamp((this.g.now() - d.s[0]) / 1000, 0, .2); super.on(f, d); }
  more(b, [q, mx, mz, mu, mv, w, st]) {
    b.q = q; if (mx === undefined) return; const me = b.id === this.g.id; if (b.mx === undefined) { Object.assign(b, { mx, mz, mu, mv, w, spin: 0, fly: 0, way: 1 }); return; } if (me && (st === 1) !== b.spin > 0) return; const e = this.lag ?? 0; let X = mx + mu * e, Z = mz + mv * e; if (st === 1) { const a = Math.atan2(mz - b.z, mx - b.x) + w * e, d = Math.hypot(mx - b.x, mz - b.z); X = b.x + Math.cos(a) * d; Z = b.z + Math.sin(a) * d; } const k = Math.hypot(X - b.mx, Z - b.mz) > 5 ? 1 : me ? .1 : .4; b.mx += (X - b.mx) * k; b.mz += (Z - b.mz) * k; if (st !== 1) { b.mu += (mu - b.mu) * k; b.mv += (mv - b.mv) * k; } else { b.w += (w - b.w) * k; b.way = Math.sign(w) || 1; }
  }
  hear(d, now) { const { g, W } = this; if (d.p) for (const [i, x, z] of d.p) this.G.set(i, { x, z, t: now, a: i * 1.9 }); if (d.e) { this.G.delete(d.e); const b = W.b.get(d.w); if (b) b.q = d.n; if (d.w === g.id) { g.note(Math.min(14, d.n), { vol: .6 }); g.buzz('tick'); } }
    if (d.h) { const [id, by] = d.h, o = W.b.get(id); if (o) { o.q = 0; o.safe = W.t + 1; for (let i = 0; i < 10; i++) this.boom(o.x, .7, o.z, i % 2 ? rgb(COL[3]) : this.col(id), 1, 7, .24); } if (id === g.id) { g.sfx('splash', { vol: .8 }); g.sfx('hit', { vol: .7, rate: .7 }); g.buzz('twice'); g.fx.shake(13); } else if (by === g.id) { g.sfx('hit', { vol: .8, rate: .7 }); chord(1, 3, .6); g.buzz('heavy'); g.fx.shake(6); g.gain(2, g.W / 2, g.area.y + g.area.h * .34, { size: 32 }); } else g.sfx('hit', { vol: .3 }); } }
  ev(e) {
    const g = this.g, id = g.id; if (e[0] === 'spin') { if (e[1].id === id) { g.sfx('swish', { vol: .5, rate: .8 }); g.buzz('tick'); } } else if (e[0] === 'throw') { const me = e[1].id === id; g.sfx('swish', { vol: me ? .9 : .3, rate: 1.3 }); if (me) g.buzz('heavy'); }
    else if (e[0] === 'clang') { const [, x, z, v, a, b] = e, me = a.id === id || b?.id === id, n = performance.now(); if (n - (this.cl ?? 0) < 90) return; this.cl = n; g.sfx('slice', { vol: clamp(v / 24, .15, .7) * (me ? 1 : .4), rate: .8 }); if (me) { g.buzz('heavy'); g.fx.shake(Math.min(9, v * .4)); } for (let i = 0; i < 7; i++) this.boom(x, .6, z, i % 2 ? [1, .9, .5] : STEEL, 1, 6, .2); }
  }
  fell(b, d) { this.boom(b.x, .5, b.z, this.col(b.id), 26, 8, .4); this.gone.at(-1).keep = true; if (d.by === this.g.id) { chord(3, 6, .9); this.g.gain(5, this.g.W / 2, this.g.area.y + this.g.area.h * .34, { size: 42 }); } }
  /** La masse : une boule à pointes, qui roule. Les pointes tournent autour de son centre. */
  ball(x, z, r, a, col, dim = 1) {
    const { sc } = this, y = Math.max(.42, r * .95), o = { a: dim }, h = r * 2.7; sc.put('ball', x, y - r, z, r * 2, r * 2, r * 2, tint(col, -.18), { b: 0, ...o });
    for (const [ax, az, g] of SPIKES) { const q = tilt(ax, az, g + a, 0), k = h / 2, ux = 2 * (q[0] * q[1] - q[3] * q[2]) * k, uy = (1 - 2 * (q[0] * q[0] + q[2] * q[2])) * k, uz = 2 * (q[1] * q[2] + q[3] * q[0]) * k; sc.put('box', x - ux, y - uy, z - uz, r * .3, h, r * .3, STEEL, { b: .04, q, ...o }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W } = this, now = performance.now(); this.shoot(w.x, w.z, 11 + len(w.q ?? 0) * .7, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); for (const e of W.walls) if (this.seen(e.x, e.z, 3)) drawWall(sc, e);
    for (const p of this.G.values()) if (this.seen(p.x, p.z, 1)) { const s = Math.min(1, (now - p.t) / 220), y = .1 + Math.sin(now / 320 + p.a) * .05; sc.put('hex', p.x, y, p.z, .62 * s, .26 * s, .62 * s, rgb(COL[3]), { b: .05, yaw: now / 700 + p.a }); sc.put('cyl', p.x, y + .2 * s, p.z, .3 * s, .1 * s, .3 * s, tint(rgb(COL[3]), -.45), { b: .02 }); }
    for (const b of W.l) {
      const col = this.col(b.id), dim = this.dim(b), r = big(b.q ?? 0); hero(sc, b.x, 0, b.z, b.spin > 0 ? b.dir + Math.sin(now / 60) * .1 : b.dir, col, { s: 1.2, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim }); this.name(b.id, b.x, 2, b.z); if (b.mx === undefined) continue; const dx = b.mx - b.x, dz = b.mz - b.z, d = Math.hypot(dx, dz), v = Math.hypot(b.mu, b.mv), n = Math.max(3, Math.round(d / .34)), a = Math.atan2(dz, dx), sag = Math.max(0, len(b.q) - d) * .12; for (let i = 1; i < n; i++) { const u = i / n; sc.put('box', b.x + dx * u, .42 - Math.sin(u * Math.PI) * sag, b.z + dz * u, .34, i % 2 ? .07 : .2, i % 2 ? .2 : .07, STEEL, { yaw: -a, b: .03, a: dim }); }
      const tr = b.trail ??= []; if (v > HARD) { tr.unshift([b.mx, b.mz]); if (tr.length > 9) tr.pop(); } else tr.pop(); tr.forEach(([x, z], i) => { if (i) sc.put('ball', x, .52 - r * .8, z, r * 1.7 * (1 - i / 11), r * 1.7 * (1 - i / 11), r * 1.7 * (1 - i / 11), tint(col, .2), { b: 0, a: .5 - i * .05 }); }); this.ball(b.mx, b.mz, r, (b.roll = (b.roll ?? 0) + v * dt * .7), col, dim);
    }
    this.gone = this.gone.filter(b => now - b.t < 700); for (const b of this.gone) if (b.mx !== undefined) this.ball(b.mx, b.mz, big(b.q) * (1 - (now - b.t) / 700), 0, this.col(b.id)); this.shards(dt); const m = this.me; if (m) m.cdv = m.cd; this.end(c);
  }
}
