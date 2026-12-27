import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P, l as L, hx } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, aim, dist, kinds, seat, turn, tint, TAU, T, COL, SLOT, text, clamp, lerp } from '../core/ring.js';
import { rgb, tilt } from '../core/gl.js';
import { rrect } from '../core/theme.js';
import { ground, floor, FLAT } from '../core/sol.js';
import { seatsOf } from './cogne.js';
import { bubble, tone as giftTone } from './surprises.js';

// D'autres arènes : la banquise qui s'effrite, la foule qui grossit, les lames qui tournent, la course.
const ONE = { fast: 1, one: false }, LAST = { fast: 1, one: true }, STEEL = rgb('#C3C9D2'), DARK = rgb('#2B2F37'), WHITE = [1, 1, 1], GLASS = rgb('#5D7C93'), LAMP = rgb('#F6DE9A'), WOOD = rgb('#9A6B47');
const solo = (m, k = ONE) => ({ arena: true, referee: true, cat: 'arenes', trio: true, last: k.one, ...m, server: s => m.server(s, k), client: g => m.client(g, k), bot: b => m.bot(b, k) });
const r2 = v => Math.round(v * 100) / 100, stone = () => rgb(T.dark ? '#4A515D' : '#B9BFC9');
const fence = (sc, R) => { const n = Math.round(R * 4.4); for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; sc.put('box', Math.cos(a) * (R + .28), 0, Math.sin(a) * (R + .28), .56, .55, TAU * R / n * .94, i % 2 ? stone() : tint(stone(), .25), { yaw: -a, b: .1 }); } };

/* ---------- Banquise ----------
 * Trois étages de dalles : chacune cède juste après qu'on l'a touchée. */
const HS = 1.06, GAP = 6.4, CRACK = .75, FALL = .55, LEAP = .62, FLOORS = 3;
const floe = n => { const N = n < 3 ? 5 : n < 5 ? 6 : 7, l = [], ix = new Map(); for (let r = -N; r <= N; r++) for (let q = -N; q <= N; q++) if (Math.abs(q + r) <= N) { ix.set(q + '|' + r, l.length); l.push([(q + r / 2) * 1.732 * HS, r * 1.5 * HS]); } return { N, l, at(x, z) { const r = z / (1.5 * HS), q = x / (1.732 * HS) - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), dq = Math.abs(a - q), dr = Math.abs(b - r), ds = Math.abs(c - s); if (dq > dr && dq > ds) a = -b - c; else if (dr > ds) b = -a - c; return ix.get(a + '|' + b) ?? -1; } }; };
/** Les trous de départ : le premier étage a une forme tirée au sort, le deuxième la moitié de ses trous, le dernier est plein. */
const FLOES = [
  () => false, (q, z, d) => d < 1.5, (q, z, d, a) => d > 2.5 && Math.cos(a * 3) < -.55, (q, z, d, a) => d > 2.5 && Math.cos(a * 3) > .6, q => q === 0, (q, z, d) => d === 3, (q, z) => !(q % 2) && !(z % 2) && (q || z), (q, z, d, a) => Math.abs(d - 3 - Math.sin(a)) < .5 && Math.sin(a * 3) > -.6, (q, z, d, a, r) => r < .16,
];
const holes = (F, seed, n) => {
  const hit = new Map(), homes = Array.from({ length: n }, (_, i) => seat(n, i, F.N * 1.15)), f = sac(seed, FLOES, 1)[0], r = rng(mix(seed, 6700)), spin = r.int(3) * TAU / 6, flip = r() < .5, gone = new Set();
  F.l.forEach(([x, z], i) => { const b = Math.round(z / (1.5 * HS)), a = Math.round(x / (1.732 * HS) - b / 2), d = Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b)), q = r(); if (homes.every(([X, Z]) => Math.hypot(X - x, Z - z) > 2.3) && f(flip ? b : a, flip ? a : b, d, Math.atan2(z, x) + spin, q)) gone.add(i); });
  for (const i of gone) { hit.set(i, -1e9); const [x, z] = F.l[i]; if (F.l.every(([X, Z], j) => gone.has(j) || Math.hypot(X - x, Z - z) > HS * 1.8)) hit.set(1000 + i, -1e9); } return hit;
};
const pack = () => Object.assign(new World({ R: 60, fix: true, lives: 1, acc: 44, v: 6.9, bump: 1.1, cool: 1 }), { press(b) { if (b.air > 0 || b.drop > 0) { b.was = 0; return; } b.air = LEAP; b.cd = LEAP + .14; this.ev.push(['jump', b]); } });
export const banquise = solo({
  id: 'banquise', name: 'Banquise', secs: 120, rule: 'Chaque dalle tombe après ton passage. Reste debout le dernier.',
  how: 'Une dalle touchée se fend, puis tombe. Cours sans t\'arrêter, et saute par-dessus les trous avec l\'éclair. Il y a trois étages : tomber du dernier, c\'est fini. La glace change de forme à chaque partie.',
  art: hx(12, 6.500, 'R', 5.2) + hx(6.800, 15.800, 'L', 5.2) + hx(17.200, 15.800, 'G', 4), demo: reel(() => banquise, { span: 9, seed: 6, secs: 7 }),
  server(s, k) {
    const W = pack(), F = floe(s.ids.length), hit = holes(F, s.seed, s.ids.length); let next = 24; const mark = (lv, i, t) => { const key = lv * 1000 + i; if (hit.has(key)) return; hit.set(key, t); s.all({ m: key, t: Math.round(s.now()) }); };
    const J = judge(s, k, W, {
      seat: (id, _, i) => seat(s.ids.length, i, F.N * 1.15), fresh: () => ({ lv: 0, air: 0, drop: 0 }), more: b => [b.lv], ev(e) { if (e[0] === 'jump') s.all({ j: e[1].id }); },
      tick(t, dt) {
        for (const b of W.l) { b.fly = false; if (b.air > 0) { b.air -= dt; continue; } if (b.drop > 0) { b.drop -= dt; continue; } const i = F.at(b.x, b.z), at = i < 0 ? -9 : hit.get(b.lv * 1000 + i); if (at === undefined) { if (t > 3 || Math.hypot(b.vx, b.vz) > .6) mark(b.lv, i, t); } else if (t - at > CRACK) { if (b.lv < FLOORS - 1) { b.lv++; b.drop = FALL; s.all({ l: b.id, lv: b.lv }); } else J.kill(b.id); } }
        for (const i of s.alive()) s.set(i, Math.floor(t)); if (t > next) { next = t + Math.max(.12, .6 - (t - 24) * .012); for (let lv = 0; lv < FLOORS; lv++) mark(lv, s.rng.int(F.l.length), t); }
      },
    }); return J;
  },
  client: (g, k) => new Floe(g, k),
  bot(b, k) {
    const F = floe(b.ids.length), hit = holes(F, b.seed, b.ids.length); let a = 0, wait = 0; return pilot(b, k, pack(), (me, l, t) => {
      const lv = me.lv ?? 0, ok = (x, z, when) => { const i = F.at(x, z); if (i < 0) return -1; const h = hit.get(lv * 1000 + i); return h === undefined ? 1 : t + when - h < CRACK ? .2 : -.6; }; let best = a, top = -1e9;
      for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, c = Math.cos(q), z = Math.sin(q); let v = Math.cos(q - a) * .5 - Math.hypot(me.x + c * 3, me.z + z * 3) * .09 + b.rng() * (1.5 - b.level * 1.3); for (const [d, w] of [[1.2, 3], [2.4, 2], [3.6, 1.3], [5, .7]]) v += ok(me.x + c * d, me.z + z * d, d / 7) * w; if (v > top) { top = v; best = q; } } a = best;
      const go = ok(me.x + Math.cos(a) * 1.3, me.z + Math.sin(a) * 1.3, .15) < 0 && t > wait && b.rng() < .35 + b.level * .6; if (go) wait = t + .9; return [a, go];
    }, { more(o, [lv]) { o.lv = lv; }, on(d, W) { if (d.m !== undefined) hit.set(d.m, b.t()); if (d.l !== undefined && W.b.has(d.l)) W.b.get(d.l).lv = d.lv; } });
  },
}, LAST);
class Floe extends Ring {
  constructor(g, k) { super(g, k, pack(), true); this.F = floe(g.ids.length); this.R = this.R0 = this.F.N * 1.8; this.hit = holes(this.F, g.seed, g.ids.length); this.sc.deep = .1; this.th.icon = 'jump'; }
  body() { return { lv: 0, air: 0, drop: 0, y: 0 }; } born(b) { Object.assign(b, { lv: 0, air: 0, drop: 0, y: 0 }); } more(b, [lv]) { if (b.id !== this.g.id || lv > b.lv) b.lv = lv; }
  hear(d, now) { const { g, W } = this; if (d.m !== undefined) { this.hit.set(d.m, d.t); const b = this.me; if (b && F2(this.F, b) === d.m % 1000 && b.lv === (d.m / 1000 | 0)) { g.sfx('tick', { vol: .35, rate: .9 + Math.random() * .3 }); g.buzz('tick'); } } if (d.j !== undefined && d.j !== g.id) { const b = W.b.get(d.j); if (b) b.air = LEAP; } if (d.l !== undefined) { const b = W.b.get(d.l); if (b) { b.lv = d.lv; b.drop = FALL; if (d.l === g.id) { g.sfx('drop'); g.buzz('twice'); g.fx.shake(9); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, b.lv === FLOORS - 1 ? 'Dernier étage' : 'Un étage plus bas', { size: 28, color: COL[1] }); } } } }
  ev(e) { if (e[0] === 'jump' && e[1].id === this.g.id) { this.g.sfx('swish', { rate: 1.4, vol: .6 }); this.g.buzz('click'); } }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g, F } = this, gn = g.now(), lv = w.lv ?? 0; for (const b of W.l) { if (b.air > 0) b.air -= dt; if (b.drop > 0) b.drop -= dt; const f = -(b.lv ?? 0) * GAP, y = b.air > 0 ? f + Math.sin((1 - b.air / LEAP) * Math.PI) * 1.5 : f; b.y = b.drop > 0 ? Math.max(f, (b.y ?? 0) - dt * GAP / FALL * (1.5 - b.drop / FALL)) : lerp(b.y ?? 0, y, Math.min(1, dt * 26)); }
    this.lift = lerp(this.lift ?? 0, w.y !== undefined && (w.on || lv) ? -lv * GAP : 0, Math.min(1, dt * 5)); this.shoot(w.x, w.z, 10.4, dt); sc.clear(); sc.ground.mode = 3; sc.view(this.cam.x, this.lift, this.cam.z, this.span / Math.min(1, g.W / g.H) / .753, 1.02, g.W, g.H);
    const tone = T.dark ? ['#5C8FB0', '#7A66A8', '#A8765C'] : ['#9CCBE0', '#B3A3D6', '#E8BE9C']; for (let f = 0; f < FLOORS; f++) { const base = rgb(tone[f]); if (f < lv && (f < lv - 1 || Math.abs(this.lift + lv * GAP) < 1.2)) continue; F.l.forEach(([x, z], i) => { if (!this.seen(x, z, 4)) return; const at = this.hit.get(f * 1000 + i), u = at === undefined ? -1 : (gn - at) / 1000; if (u > CRACK + 1.1) return; let y = -f * GAP - .62, dx = 0, s = 1; if (u >= 0) { if (u < CRACK) { dx = Math.sin(u * 60 + i) * .05 * (u / CRACK + .3); y -= u * .22; } else { const v = u - CRACK; y -= .13 + v * v * 12; s = Math.max(0, 1 - v * .75); } } const near = f < lv && Math.abs(x - w.x) < 3 && Math.abs(z - GAP * .62 - w.z) < 3.4; sc.put('hex', x + dx, y, z, HS * 1.94 * s, .62, HS * 1.94 * s, u >= 0 ? tint(rgb(COL[7]), T.dark ? .05 : .3) : tint(base, (i * 7 % 5) * .035), { b: .09, a: near || f < lv ? .5 : 1 }); }); }
    for (const b of W.l) { if ((b.lv ?? 0) < lv) continue; hero(sc, b.x, b.y ?? 0, b.z, b.dir, this.col(b.id), { s: 1.15, run: b.air > 0 ? 0 : Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, squash: b.air > LEAP * .8 ? 1 : 0 }); if ((b.lv ?? 0) >= lv) this.name(b.id, b.x, (b.y ?? 0) + 1.8, b.z); }
    this.falls(dt, (b, y) => hero(sc, b.x, (b.y ?? 0) + y, b.z, b.dir, this.col(b.id), { s: 1.15 })); this.end(c, W.l.map(b => [b.id, b.x, b.z, 4]), (x, y, r) => { const q = r / this.R0; c.fillStyle = T.line; F.l.forEach(([X, Z], i) => { if (!this.hit.has(lv * 1000 + i)) c.fillRect(x + X * q - 2, y + Z * q - 2, 4, 4); }); });
  }
}
const F2 = (F, b) => F.at(b.x, b.z);

/* ---------- Foule ----------
 * Les passants suivent le premier qui les touche ; un grand groupe avale les petits, mais il est lent, et une bombe le coupe en deux. */
const wideOf = n => .5 + .33 * Math.sqrt(n);
class Town extends World { pace(b) { return this.v * (1 - .3 * clamp((b.n ?? 0) / 110, 0, 1)); } }
/** Un passant va et vient sur un bout de trottoir : le même chez tout le monde, d'après l'endroit où il est apparu. */
const stroll = (W, x, z) => { const r = rng(mix(Math.round(x * 100) + 9000, Math.round(z * 100) + 9000)), m = { x, z, ux: 1, uz: 0, L: 0, p: r() * 9, v: r.range(1, 1.9), on: true }; for (let i = 0; i < 10; i++) { const a = r() * TAU, L = r.range(2.5, 6.5) * (i < 6 ? 1 : .4), X = Math.cos(a), Z = Math.sin(a); if (Math.hypot(x + X * L, z + Z * L) > W.R - .8 || !W.clear(x, z, x + X * (L + .4), z + Z * (L + .4), .4)) continue; return Object.assign(m, { ux: X, uz: Z, L }); } return m; };
/** Où il en est : place, cap, et s'il marche. */
const along = (m, t) => { if (!m.L) return [m.x, m.z, m.p + t * .5, 0]; const go = m.L / m.v, T = go + .8, q = (t + 30 + m.p) / T % 2, u = Math.min(1, q % 1 * T / go), k = q >= 1 ? 1 - u : u; return [m.x + m.ux * m.L * k, m.z + m.uz * m.L * k, Math.atan2(m.uz, m.ux) + (q >= 1 ? Math.PI : 0), u < 1 ? 1 : 0]; };
const town = (seed, n) => { const R = 15 + n * 1.7, r = rng(mix(seed, 6200)), l = [], seats = Array.from({ length: n }, (_, i) => seat(n, i, R * .62)); for (let i = 0; i < 500 && l.length < 11 + n * 3; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 3), x = Math.cos(a) * d, z = Math.sin(a) * d, w = r.range(2, 4.4), h = r.range(2, 4.4), s = Math.hypot(w, h) / 2; if (seats.some(([X, Z]) => Math.hypot(X - x, Z - z) < 3 + s) || l.some(e => Math.hypot(e.x - x, e.z - z) < s + e.s + 2.3) || d > R - s - 2) continue; l.push({ x, z, w, h, s, c: 1 + r.int(7), y: r.range(1.2, 2.3) }); } return new Town({ R, acc: 40, v: 7.8, bump: 0, walls: l }); };
export const foule = solo({
  id: 'foule', name: 'Foule', secs: 75, rule: 'Touche les passants, ils te suivent. Le plus grand groupe avale les autres.',
  how: 'Chaque passant touché rejoint ton groupe. Quand deux groupes se croisent, le plus grand prend les gens du plus petit, mais plus on est nombreux, plus on est lent. La bombe est pour ceux qui ne sont pas en tête : touche un groupe plus grand que le tien, et la moitié de ses gens s\'éparpille. Ce qui compte, c\'est la taille de ton groupe à la fin.',
  art: O(12, 7, 3.4, 'R') + P('M6.500 20.500a5.500 8.500 0 0 1 11 0Z', 'R') + O(4, 10, 2.2, 'P') + P('M.8 20.500a3.200 6 0 0 1 5 -4.800L5 20.500Z', 'P') + O(20, 10, 2.2, 'P') + P('M23.200 20.500a3.200 6 0 0 0 -5 -4.800L19 20.500Z', 'P'), demo: reel(() => foule, { span: 10, seed: 8, secs: 9 }),
  server(s, k) {
    const W = town(s.seed, s.ids.length), N = 46 + s.ids.length * 16, M = [], B = new Map(), most = id => Math.max(0, ...W.l.filter(b => b.id !== id).map(b => b.n)); let beat = 0, said = {}, no = 0, next = 9; const back = id => clamp(Math.round(most(id) * .3), 5, 40); const J = judge(s, k, W, {
      fresh: b => ({ n: b.n === undefined ? 0 : back(b.id), r: .5, ghost: true, bomb: 0 }), dead(id) { s.set(id, back(id) + 1); }, more: b => [b.n, b.bomb], init() { const l = []; for (let i = 0; i < N; i++) { const [x, z] = W.spot(s.rng, .7).map(r2); M.push(stroll(W, x, z)); l.push(x, z); } s.all({ crowd: l }); },
      tick(t, dt) {
        const at = M.map(m => m.on && t > (m.from ?? 0) ? along(m, t) : null); for (const b of W.l) { const q = wideOf(b.n) + .4, g = []; M.forEach((m, i) => { if (m.on && at[i] && Math.hypot(at[i][0] - b.x, at[i][1] - b.z) < q) { m.on = false; b.n++; g.push(i); if (i < N) s.after(5 + s.rng() * 8, () => { const [x, z] = W.spot(s.rng, .7).map(r2); M[i] = stroll(W, x, z); s.all({ r: i, x, z }); }); } }); if (g.length) s.all({ g, w: b.id, n: b.n }); }
        // Une bombe tombe près du plus petit ; le plus grand ne peut pas la prendre
        if (t > next && B.size < (s.ids.length > 3 ? 2 : 1)) { next = t + 7; const l = W.l.sort((a, b) => a.n - b.n)[0]; let p = null; for (let i = 0; l && i < 30 && !p; i++) { const a = s.rng() * TAU, d = 4 + s.rng() * 5, x = l.x + Math.cos(a) * d, z = l.z + Math.sin(a) * d; if (Math.hypot(x, z) < W.R - 1.5 && !W.walls.some(w => Math.abs(x - w.x) < w.w / 2 + .9 && Math.abs(z - w.z) < w.h / 2 + .9)) p = [x, z]; } p = (p ?? W.spot(s.rng, 1.2)).map(r2); B.set(++no, p); s.all({ bo: no, x: p[0], z: p[1] }); }
        for (const [i, [x, z]] of B) for (const b of W.l) if (!b.bomb && b.n < Math.max(1, most(b.id)) && Math.hypot(b.x - x, b.z - z) < 1.3) { B.delete(i); b.bomb = 1; next = Math.max(next, t + 6); s.all({ bp: i, w: b.id }); break; }
        for (const a of W.l) for (const b of W.l) { if (a === b || !a.bomb || b.n <= a.n || b.n < 6 || b.safe > W.t || dist(a, b) > wideOf(a.n) + wideOf(b.n) - .1) continue; a.bomb = 0; const lost = Math.round(b.n / 2), l = []; b.n -= lost; a.safe = W.t + 1.8; for (let n = 0; n < Math.min(26, lost); n++) { const q = s.rng() * TAU, d = wideOf(b.n) + 1.2 + s.rng() * 3.6, x = r2(b.x + Math.cos(q) * d), z = r2(b.z + Math.sin(q) * d); if (Math.hypot(x, z) > W.R - .8 || W.walls.some(w => Math.abs(x - w.x) < w.w / 2 + .5 && Math.abs(z - w.z) < w.h / 2 + .5)) continue; let i = N; while (M[i]?.on) i++; M[i] = stroll(W, x, z); M[i].from = t + .6; l.push(i, x, z); } s.all({ bx: a.id, v: b.id, n: b.n, lost, l }); }
        beat += dt; if (beat > .07) { beat = 0; const l = W.l; for (const a of l) for (const b of l) { if (!a.on || !b.on || a === b || a.n < b.n || a.n === b.n && a.id > b.id || a.safe > W.t || b.safe > W.t) continue; if (dist(a, b) > wideOf(a.n) + wideOf(b.n) - .25) continue; if (b.n > 0) { const v = Math.min(b.n, 1 + (a.n - b.n) / 18 | 0); b.n -= v; if (s.rng() < .55) a.n += v; const key = a.id * 9 + b.id; if (!(said[key] > t)) { said[key] = t + .2; s.all({ v: [a.id, b.id] }); } } else { a.n += 4; J.kill(b.id, a.id); } } }
        for (const b of W.l) s.set(b.id, b.n + 1);
      },
    }); return J;
  },
  client: (g, k) => new Crowd(g, k),
  bot(b, k) {
    const M = [], B = new Map(); let to = null, till = 0; const W = town(b.seed, b.ids.length); return pilot(b, k, W, (me, l, t) => {
      const n = me.n ?? 0, big = l.reduce((a, o) => (o.n ?? 0) > (a?.n ?? 0) ? o : a, null); if (me.bomb && big && big.n > n && big.n > 5) return [aim(me, big), 0]; for (const o of l) { const d = dist(me, o), bad = (o.n ?? 0) > n + 1 || o.bomb && (o.n ?? 0) < n && n > 5 && b.level > .4; if (bad && d < wideOf(o.n ?? 0) + wideOf(n) + 2.6 + b.level) return [Math.atan2(me.z - o.z - me.z * .15, me.x - o.x - me.x * .15), 0]; }
      if (!me.bomb && big && big.n > n) for (const o of B.values()) if (dist(me, o) < 6 + b.level * 6) return [aim(me, o), 0];
      if (t > till || !to || dist(me, to) < .6) { till = t + .7; let top = -1e9; to = null; const P = M.map(m => { if (!m?.on) return null; const [x, z] = along(m, t); return { x, z }; }); for (const m of P) { if (!m) continue; const d = dist(me, m); if (d > 14) continue; let near = 0; for (const e of P) if (e && Math.abs(e.x - m.x) < 2.4 && Math.abs(e.z - m.z) < 2.4) near++; const v = near * 1.5 - d * 1.1 + b.rng() * 3 * (1.2 - b.level); if (v > top) { top = v; to = m; } } for (const o of l) if ((o.n ?? 0) < n * .8 && !o.bomb && dist(me, o) < 9 && b.level > .4) { to = o; break; } } return [to ? aim(me, to) : b.rng() * TAU, 0];
    }, { more(o, [n, bomb]) { o.n = n; o.bomb = bomb; }, on(d) { if (d.crowd) for (let i = 0; i < d.crowd.length; i += 2) M[i / 2] = stroll(W, d.crowd[i], d.crowd[i + 1]); if (d.g) for (const i of d.g) if (M[i]) M[i].on = false; if (d.r !== undefined) M[d.r] = stroll(W, d.x, d.z); if (d.bo) B.set(d.bo, { x: d.x, z: d.z }); if (d.bp) B.delete(d.bp); if (d.bx !== undefined) for (let i = 0; i < d.l.length; i += 3) M[d.l[i]] = stroll(W, d.l[i + 1], d.l[i + 2]); } });
  },
});
/** Quelqu'un : deux jambes qui marchent, un corps, une tête. */
export function person(sc, x, z, a, col, t, run, y = 0, s = 1.25, legs = true) {
  const p = t * 11, u = Math.abs(Math.sin(p)) * .09 * run + y, ca = Math.cos(a), sa = Math.sin(a), h = .15 * s; if (legs) for (const d of [-1, 1]) { const f = Math.sin(p) * d * .13 * s * run, e = d * .085 * s; sc.put('box', x + ca * f - sa * e, y + Math.max(0, Math.cos(p) * d) * .07 * run, z + sa * f + ca * e, .13 * s, .2 * s, .12 * s, tint(col, -.38), { b: .03, yaw: -a }); }
  sc.put('box', x + ca * .03 * run, u + h, z + sa * .03 * run, .3 * s, .36 * s, .36 * s, col, { b: .11, yaw: -a + Math.sin(p) * .16 * run }); sc.put('ball', x + ca * .07 * run, u + h + .33 * s, z + sa * .07 * run, .3 * s, .3 * s, .3 * s, tint(col, .55), { b: 0 });
}
class Crowd extends Ring {
  constructor(g, k) { super(g, k, town(g.seed, g.ids.length), false); this.M = []; this.F = {}; this.B = new Map(); this.combo = 0; }
  body() { return { n: 0, r: .5, ghost: true }; } born(b) { if (!this.F[b.id]) this.F[b.id] = []; b.n ??= 0; b.bomb = 0; } more(b, [n, bomb]) { b.n = n; b.bomb = bomb; }
  hear(d, now) {
    const { g, M, W } = this; if (d.crowd) for (let i = 0; i < d.crowd.length; i += 2) M[i / 2] = Object.assign(stroll(W, d.crowd[i], d.crowd[i + 1]), { t: 0 });
    if (d.r !== undefined) M[d.r] = Object.assign(stroll(W, d.x, d.z), { t: now }); if (d.bo) { this.B.set(d.bo, { x: d.x, z: d.z, t: now }); g.sfx('drop', { vol: .4 }); } if (d.bp) { this.B.delete(d.bp); const b = W.b.get(d.w); if (b) b.bomb = 1; if (d.w === g.id) { g.sfx('flag', { vol: .8 }); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .24, 'Vise plus grand que toi', { size: 24 }); } }
    if (d.bx !== undefined) { const v = W.b.get(d.v), a = W.b.get(d.bx); if (a) a.bomb = 0; if (v) { v.n = d.n; for (let i = 0; i < d.l.length; i += 3) M[d.l[i]] = Object.assign(stroll(W, d.l[i + 1], d.l[i + 2]), { t: now, X: v.x, Z: v.z }); this.boom(v.x, .8, v.z, this.col(d.v), 34, 10, .36); this.boom(v.x, .8, v.z, [1, .8, .35], 18, 8, .3); if (this.sc.vp) { const p = this.sc.spot(v.x, .5, v.z); g.fx.ring(p.x, p.y, 210, 3); } } const me = d.v === g.id || d.bx === g.id; g.sfx('boom', { vol: me ? 1 : .4 }); if (me) { g.fx.shake(18); g.buzz('fall'); g.gain(d.v === g.id ? -d.lost : 0, g.W / 2, g.area.y + g.area.h * .34, { size: 40, color: COL[1] }); if (d.bx === g.id) chord(3, 6, .9); } } if (d.g) { const b = this.W.b.get(d.w); for (const i of d.g) if (M[i]) { M[i].on = false; const [x, z] = along(M[i], g.t()); this.F[d.w]?.push({ x, z, j: now }); } if (b) b.n = d.n; if (d.w === g.id) { this.combo = now - (this.got ?? 0) < 900 ? Math.min(14, this.combo + 1) : 0; this.got = now; g.note(this.combo, { vol: .6 }); g.buzz('tick'); } }
    if (d.v) { const [a, b] = d.v, m = a === g.id || b === g.id; if (m) { g.sfx(a === g.id ? 'pop' : 'steal', { vol: .5 }); g.buzz(a === g.id ? 'tick' : 'click'); if (b === g.id) g.fx.shake(5); } const p = this.W.b.get(b); if (p) this.boom(p.x, .5, p.z, this.col(b), 3, 4, .2); }
  }
  fell(b, d) { this.boom(b.x, .5, b.z, this.col(b.id), 18, 6, .3); this.gone.length = 0; this.F[b.id] = []; b.n = 0; if (d.by === this.g.id) { chord(3, 7, .9); this.g.gain(5, this.g.W / 2, this.g.area.y + this.g.area.h * .34, { size: 42 }); } }
  person(...l) { person(this.sc, ...l); }
  /** La bombe, au sol ou portée. */
  bomb(x, y, z, now, s = 1, a = 1) { const { sc } = this, k = s * (1 + Math.sin(now / 110) * .05); sc.put('ball', x, y, z, .95 * k, .95 * k, .95 * k, [.12, .13, .16], { b: 0, a }); sc.put('cyl', x, y + .86 * k, z, .3 * k, .16 * k, .3 * k, [.45, .48, .54], { b: .03, a }); sc.put('box', x + .08 * k, y + .98 * k, z, .07 * k, .26 * k, .07 * k, [.8, .66, .42], { b: .02, a }); if (now % 200 < 130) sc.put('ball', x + .1 * k, y + 1.18 * k, z, .2 * k, .2 * k, .2 * k, [1, .72, .2], { b: 0, pat: 5, a }); }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), gt = g.t(); this.shoot(w.x, w.z, 9 + wideOf(w.n ?? 0) * 1.7, dt); fence(sc, this.R);
    for (const e of W.walls) if (this.seen(e.x, e.z, 3)) { const col = tint(rgb(COL[e.c]), T.dark ? -.1 : .15), hide = Math.abs(e.x - w.x) < e.w / 2 + 1 && e.z > w.z && e.z - w.z < e.h / 2 + e.y; sc.put('box', e.x, 0, e.z, e.w, e.y, e.h, col, { b: .1, pat: 1, a: hide ? .5 : 1 }); sc.put('box', e.x, e.y - .02, e.z, e.w - .3, .12, e.h - .3, tint(col, .4), { b: .04, a: hide ? .5 : 1 }); }
    const grey = rgb(T.dark ? '#9AA2AE' : '#8E96A3'); for (const m of this.M) if (m?.on && this.seen(m.x, m.z, 1)) { const [x, z, a, v] = along(m, gt), q = clamp((now - m.t) / 480, 0, 1); if (m.X !== undefined && q < 1) this.person(lerp(m.X, x, q), lerp(m.Z, z, q), a + q * 9, grey, gt, 1, Math.sin(q * Math.PI) * 2.6); else this.person(x, z, a, grey, gt * (.6 + m.v * .35) + m.p, v, m.X === undefined ? Math.max(0, 1 - (now - m.t) / 300) * 4 : 0); }
    for (const o of this.B.values()) { const u = clamp((now - o.t) / 420, 0, 1); sc.put('halo', o.x, .05, o.z, 3.6, .01, 3.6, rgb(COL[1]), { pat: 6, a: .75 + .25 * Math.sin(now / 160) }); this.bomb(o.x, (1 - u * u) * 6 + (u >= 1 ? Math.abs(Math.sin(now / 280)) * .3 : 0), o.z, now, 1.15); }
    for (const b of W.l) {
      const l = this.F[b.id] ??= [], n = b.n ?? 0, col = this.col(b.id), run = Math.min(1, Math.hypot(b.vx, b.vz) / 6); while (l.length > n) { const o = l.pop(); if (this.seen(o.x, o.z)) this.boom(o.x, .3, o.z, col, 1, 2, .2); } while (l.length < n) l.push({ x: b.x, z: b.z, j: now }); const show = Math.min(l.length, 130), vis = this.seen(b.x, b.z, wideOf(n) + 2);
      for (let i = 0; i < show; i++) { const o = l[i], q = i * 2.39996, r = .62 + .32 * Math.sqrt(i), X = b.x + Math.cos(q) * r - b.vx * .03 * (1 + i % 5 * .4), Z = b.z + Math.sin(q) * r - b.vz * .03 * (1 + i % 5 * .4), e = Math.min(1, dt * (9 - Math.min(4, i * .04))), dx = (X - o.x) * e, dz = (Z - o.z) * e; o.x += dx; o.z += dz; if (Math.hypot(X - o.x, Z - o.z) > 9) { o.x = X; o.z = Z; } const sp = Math.hypot(dx, dz) / Math.max(.004, dt); o.v = lerp(o.v ?? 0, clamp(sp / 5, 0, 1), .2); o.a ??= b.dir; o.a += turn(o.a, sp > .7 ? Math.atan2(dz, dx) : b.dir + Math.sin(gt * .8 + i) * .7) * Math.min(1, dt * 9); if (!vis) continue; for (const f of W.walls) if (Math.abs(o.x - f.x) < f.w / 2 + .2 && Math.abs(o.z - f.z) < f.h / 2 + .2) { const p = { x: o.x, z: o.z, vx: 0, vz: 0, r: .2 }; W.wall(p, f); o.x = p.x; o.z = p.z; } const y = Math.sin(clamp((now - o.j) / 260, 0, 1) * Math.PI) * .7; this.person(o.x, o.z, o.a, col, gt * (.9 + i % 4 * .06) + i * .37, Math.max(.12, o.v), y, 1.25, i < 90); }
      hero(sc, b.x, 0, b.z, b.dir, col, { s: .82, run, t: W.t + b.id, dim: this.dim(b) }); this.name(b.id, b.x, b.bomb ? 2.9 : 1.6, b.z); if (b.bomb) this.bomb(b.x, 1.05 + Math.abs(Math.sin(gt * 9)) * .12 * run, b.z, now, .95);
    }
    this.shards(dt); this.end(c, W.l.map(b => [b.id, b.x, b.z, 2.6 + wideOf(b.n ?? 0) * .9]), (x, y, r) => { for (const o of this.B.values()) { c.fillStyle = COL[1]; c.beginPath(); c.arc(x + o.x * r / this.R0, y + o.z * r / this.R0, 4.5 + Math.sin(now / 160), 0, 7); c.fill(); c.fillStyle = T.ink; c.beginPath(); c.arc(x + o.x * r / this.R0, y + o.z * r / this.R0, 2.6, 0, 7); c.fill(); } }); if (this.demo) return; for (const b of W.l) if (b.id !== g.id || g.t() > 4) { const p = sc.spot(b.x, 1.6, b.z); if (p.y < g.area.y || b.id !== g.id) continue; text(c, String((b.n ?? 0) + 1), p.x, p.y, 17, COL[SLOT[b.id]], { w: 800 }); }
  }
}

/* ---------- Lames ----------
 * Des lames tournent autour de chacun. Lame contre lame, les deux cassent ; lame contre bloc, c'est fini. */
const SPIN = 3.3, orbit = n => 1.32 + .045 * n, blade = (b, i, t) => { const a = t * SPIN + b.id * 1.1 + i / b.n * TAU, r = orbit(b.n); return [b.x + Math.cos(a) * r, b.z + Math.sin(a) * r, a]; };
const yard = (n, k, seed) => { const R = 11.5 + n * 1.3; return new World({ R, sol: ground(seed, R, seatsOf(n, R * .62), FLAT), acc: 32 * k.fast, v: 6.9 * k.fast, bump: .8, dash: 8.5, cool: 2 / k.fast }); };
const lame = {
  id: 'lames', name: 'Lames', arena: true, referee: true, cat: 'arenes', how: 'Tes lames tournent toutes seules : approche-toi pour couper. Deux lames qui se touchent se cassent, alors ramasses-en plus que les autres avant d\'attaquer. Le terrain change à chaque partie.',
  art: Q(8.5, 8.5, 7, 'R', 1.6) + [0, 90, 180, 270].map(a => `<g transform="rotate(${a} 12 12)">${P('M10.800 6.800L12 .8L13.200 6.800Z', a % 180 ? 'B' : 'K')}</g>`).join('') + L('M4 4.500A11 11 0 0 1 7 2.600M20 19.500A11 11 0 0 1 17 21.400', 'Y', 2),
  server(s, k) {
    const W = yard(s.ids.length, k, s.seed), G = new Map(); let id = 0, next = 0; const want = 9 + s.ids.length * 3, drop = (n, at) => { const l = []; for (let i = 0; i < n; i++) { const [x, z] = at ? [at.x + (s.rng() - .5) * 4, at.z + (s.rng() - .5) * 4] : (() => { for (let j = 0; ; j++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1), e = [Math.cos(a) * d, Math.sin(a) * d]; if (W.open(...e, .3) || j > 20) return e; } })(), m = Math.hypot(x, z), q = m > W.R - .6 ? (W.R - .6) / m : 1, e = [r2(x * q), r2(z * q)]; G.set(++id, e); l.push([id, ...e]); } if (l.length) s.all({ p: l }); };
    const J = judge(s, k, W, {
      fresh: b => ({ n: clamp(Math.round(Math.max(0, ...W.l.filter(o => o.id !== b.id).map(o => o.n ?? 0)) * .6), 4, 9), r: .62, br: 0 }), born: b => ({ n: b.n }), more: b => [b.n], init() { drop(want); }, dead(i, by, b) { if (by !== null && by !== undefined) s.add(by, 5); drop(Math.min(9, b.n + 1), b); },
      tick(t) {
        const gt = s.now() / 1000, l = W.l; for (const b of l) for (const [i, [x, z]] of G) if (b.n < 14 && Math.hypot(b.x - x, b.z - z) < b.r + .75) { G.delete(i); b.n++; s.add(b.id, 1); s.all({ e: i, w: b.id, n: b.n }); }
        for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
          const a = l[i], b = l[j]; if (!a.on || !b.on || a.safe > W.t || b.safe > W.t || dist(a, b) > orbit(a.n) + orbit(b.n) + .8) continue; let hit = false; if ((a.br ?? 0) < W.t || (b.br ?? 0) < W.t) out: for (let u = 0; u < a.n; u++) { const [x, z] = blade(a, u, gt); for (let v = 0; v < b.n; v++) { const [X, Z] = blade(b, v, gt); if (Math.hypot(X - x, Z - z) < .62) { a.n--; b.n--; a.br = b.br = W.t + .11; hit = true; const d = dist(a, b) || 1, q = 5.5, nx = (b.x - a.x) / d, nz = (b.z - a.z) / d; a.vx -= nx * q; a.vz -= nz * q; b.vx += nx * q; b.vz += nz * q; s.all({ k: [a.id, b.id, a.n, b.n], x2: r2((x + X) / 2), z2: r2((z + Z) / 2) }); break out; } } }
          if (!hit) for (const [m, o] of [[a, b], [b, a]]) if (m.on && o.on) for (let u = 0; u < m.n; u++) { const [x, z] = blade(m, u, gt); if (Math.hypot(o.x - x, o.z - z) < o.r + .28) { J.kill(o.id, m.id); break; } }
        }
        if (t > next && G.size < (k.one ? want * (W.R / 16) ** 2 * clamp(1.6 - t / 50, 0, 1) : want)) { next = t + .3 / k.fast; drop(1); }
      },
    }); return J;
  },
  client: (g, k) => new Blades(g, k),
  bot(b, k) {
    const G = new Map(); let wait = 0; return pilot(b, k, yard(b.ids.length, k, b.seed), (me, l, t) => {
      const n = me.n ?? 4; let foe = null, near = 99; for (const o of l) { const d = dist(me, o); if (d < near) { near = d; foe = o; } } if (foe && (foe.n ?? 4) > n + 1 && near < 5.6 - (k.one ? t / 25 : 0)) return [Math.atan2(me.z - foe.z - me.z * .2, me.x - foe.x - me.x * .2), near < 3.4 && t > wait && (wait = t + 2.2, true)];
      if (foe && n > (foe.n ?? 4) + (k.one ? 1.5 - t / 25 : 1) && near < 8 + (k.one ? t / 10 : 0)) { const go = near < 4.4 && t > wait && b.rng() < b.level; if (go) wait = t + 2.4; return [aim(me, foe, .2), go]; } let to = null, best = 99; for (const [x, z] of G.values()) { const p = { x, z }, d = dist(me, p) + l.reduce((m, o) => m + ((o.n ?? 4) >= n && dist(o, p) < 3.4 ? 6 : 0), 0) + b.rng() * 2 * (1 - b.level); if (d < best) { best = d; to = p; } } return [to ? aim(me, to) : foe ? aim(me, foe) : 0, 0];
    }, { more(o, [n]) { o.n = n; }, on(d) { if (d.p) for (const [i, x, z] of d.p) G.set(i, [x, z]); if (d.e) G.delete(d.e); } });
  },
};
export const lames = kinds({ ...lame, demo: reel(() => lames[0], { span: 9.5, seed: 5, secs: 9 }) }, ['Ramasse des lames, elles tournent autour de toi. Puis approche-toi des autres.', 'Trois vies, et le terrain rétrécit. Le dernier entier gagne.', 'Tout va plus vite, une minute seulement.']);
class Blades extends Ring {
  constructor(g, k) { super(g, k, yard(g.ids.length, k, g.seed), true); this.G = new Map(); }
  body() { return { n: 4, r: .62 }; } born(b, d) { b.n = d.n ?? 4; } more(b, [n]) { b.n = n; }
  hear(d, now) {
    const { g, W } = this; if (d.p) for (const [i, x, z] of d.p) this.G.set(i, { x, z, t: now, a: i * 1.9 }); if (d.e) { this.G.delete(d.e); const b = W.b.get(d.w); if (b) b.n = d.n; if (d.w === g.id) { g.note(Math.min(14, d.n - 3), { vol: .6 }); g.sfx('place', { vol: .3 }); g.buzz('tick'); } }
    if (d.k) { const [a, b, n, m] = d.k, A = W.b.get(a), B = W.b.get(b); if (A) A.n = n; if (B) B.n = m; for (let i = 0; i < 6; i++) this.boom(d.x2, .7, d.z2, i % 2 ? [1, .9, .55] : STEEL, 1, 6, .2); const me = a === g.id || b === g.id; g.sfx('slice', { vol: me ? .8 : .25 }); if (me) { g.buzz('heavy'); g.fx.shake(6); } }
  }
  fell(b, d) { this.gone.length = 0; this.boom(b.x, .5, b.z, this.col(b.id), 28, 7, .4); if (d.by === this.g.id) { chord(3, 6, .9); this.g.gain(5, this.g.W / 2, this.g.area.y + this.g.area.h * .34, { size: 42 }); } }
  knife(x, y, z, a, col, s = 1, dim = 1) { const put = craft(this.sc, x, y, z, a, s), o = { a: dim }; put('box', .12, 0, 0, .74, .09, .25, STEEL, { b: .04, ...o }); put('box', .55, 0, 0, .24, .085, .15, STEEL, { b: .04, ...o }); put('box', -.36, -.02, 0, .26, .15, .2, col, { b: .05, ...o }); put('box', -.24, -.04, 0, .09, .18, .42, DARK, { b: .03, ...o }); }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), gt = g.now() / 1000; this.shoot(w.x, w.z, 9.6 + orbit(w.n ?? 4) * .8, dt); fence(sc, this.R); floor(sc, W, (x, z, r) => this.seen(x, z, r));
    for (const p of this.G.values()) if (this.seen(p.x, p.z, 1)) { const s = Math.min(1, (now - p.t) / 220); this.knife(p.x, .12 + Math.sin(now / 320 + p.a) * .05, p.z, p.a, rgb(COL[8]), .85 * s); }
    for (const b of W.l) { const col = this.col(b.id), dim = this.dim(b); hero(sc, b.x, 0, b.z, b.dir, col, { s: 1.12, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim, squash: b.hot > 0 ? 1 : 0 }); for (let i = 0; i < b.n; i++) { const [x, z, a] = blade(b, i, gt); this.knife(x, .5, z, a + .32, col, 1, dim); } this.name(b.id, b.x, 1.9, b.z); }
    this.shards(dt); this.end(c);
  }
}

/* ---------- Circuit ----------
 * Quatre tours, le même tracé tiré de la graine. La voiture suit le pouce. Dans les caisses, de quoi gêner devant et se protéger derrière. */
const LAPS = 4, HALF = 2.5, STEPS = .5, BOWL = 38, WHIRL = 1.05, ITEM = [null, ['Boule', 1, 'shot'], ['Huile', 9, 'vial'], ['Orage', 6, 'bolt'], ['Fusée', 7, 'jump'], ['Bulle', 2]];
/** Ce que donne une caisse : de quoi se défendre devant, de quoi revenir derrière. */
const LOOT = [[1, 2, 2, 2, 5, 5], [1, 1, 1, 2, 4, 4, 5], [1, 1, 3, 4, 4, 4]];
/** Une boule qui roule sur le tracé : sa place à l'instant t. */
const bowl = (tr, e, t) => { const q = e.i + BOWL * Math.max(0, t - e.t), f = Math.floor(q), p = tr.l[f % tr.n], u = (q - f) * STEPS; return { i: f % tr.n, x: p.x - Math.sin(p.a) * e.o + Math.cos(p.a) * u, z: p.z + Math.cos(p.a) * e.o + Math.sin(p.a) * u }; };
const side = (tr, b) => { const p = tr.l[b.i ?? 0]; return (b.x - p.x) * -Math.sin(p.a) + (b.z - p.z) * Math.cos(p.a); }, ahead = (tr, a, b) => ((b.i ?? 0) - (a.i ?? 0) + tr.n) % tr.n;
/** La boule glisse vers la voiture qu'elle rattrape. */
const lure = (tr, W, e, t, dt) => { const c = bowl(tr, e, t); let o = null, top = 14; for (const b of W.l) { if (b.id === e.w) continue; const d = (b.i - c.i + tr.n) % tr.n; if (d < top) { top = d; o = b; } } if (o) e.o += clamp(clamp(side(tr, o), -HALF, HALF) - e.o, -5 * dt, 5 * dt); return c; };
export function track(seed) {
  const r = rng(mix(seed, 6300)), flip = r() < .5 ? -1 : 1; for (; ;) {
    const m = 10, K = Array.from({ length: m }, (_, i) => { const a = -(i + r.range(-.22, .22)) / m * TAU, d = r.range(11.5, 24); return [Math.cos(a) * d * 1.05 * flip, Math.sin(a) * d]; }), P = []; for (let i = 0; i < m; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(j => K[(i + j + m) % m]); for (let u = 0; u < 40; u++) { const t = u / 40, f = (p, q, v, w) => .5 * (2 * q + (v - p) * t + (2 * p - 5 * q + 4 * v - w) * t * t + (3 * q - p - 3 * v + w) * t * t * t); P.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]); } }
    const l = []; let [x, z] = P[0], left = STEPS; for (let i = 1; i <= P.length; i++) { const [X, Z] = P[i % P.length]; let d = Math.hypot(X - x, Z - z); while (d >= left) { x += (X - x) / d * left; z += (Z - z) / d * left; l.push({ x, z }); d = Math.hypot(X - x, Z - z); left = STEPS; } left -= d; x = X; z = Z; }
    const n = l.length; let ok = n > 215 && n < 340; for (let i = 0; i < n; i++) { const a = l[(i + n - 2) % n], b = l[(i + 2) % n]; l[i].a = Math.atan2(b.z - a.z, b.x - a.x); } for (let i = 0; i < n && ok; i++) { l[i].k = turn(l[i].a, l[(i + 6) % n].a); if (Math.abs(turn(l[(i + n - 4) % n].a, l[(i + 4) % n].a)) > 1.25) ok = false; for (let j = i + 16; j < n && j < i + n - 16; j += 2) if (Math.hypot(l[i].x - l[j].x, l[i].z - l[j].z) < HALF * 2 + 1.4) { ok = false; break; } } if (!ok) continue;
    let at = 0, top = 9; for (let i = 0; i < n; i++) { let s = 0; for (let j = -8; j < 14; j++) s += Math.abs(l[(i + j + n) % n].k); if (s < top) { top = s; at = i; } } const q = [...l.slice(at), ...l.slice(0, at)]; const pads = []; for (let i = 30; i < n - 14; i += 30 + r.int(16)) if (Math.abs(q[i].k) < .4) pads.push([i, r.range(-1.2, 1.2)]); const trees = []; for (let i = 0; i < 260 && trees.length < 85; i++) { const x = r.range(-31, 31), z = r.range(-30, 30); if (q.every(p => Math.hypot(p.x - x, p.z - z) > HALF + 1.5) && trees.every(t => Math.hypot(t.x - x, t.z - z) > 1.5)) trees.push({ x, z, h: r(), k: r.int(3) }); }
    const boxes = []; for (let k = 0; k < 3; k++) { let i = 0, low = 9; for (let j = 0; j < 20; j++) { const c = Math.round(n * (k + .28) / 3) + j - 4, v = Math.abs(q[c % n].k) + (pads.some(([p]) => Math.abs(p - c) < 6) ? 5 : 0); if (v < low) { low = v; i = c; } } const p = q[i % n]; for (const o of [-1.6, 0, 1.6]) boxes.push({ i: i % n, x: p.x - Math.sin(p.a) * o, z: p.z + Math.cos(p.a) * o, off: 0 }); } return { l: q, n, pads, trees, boxes };
  }
}
const course = (tr) => Object.assign(new World({ R: 60, fix: true, bump: .7, v: 11.2 }), {
  /** Point du tracé le plus proche, cherché autour du dernier. */
  near(b, w = 22) { let best = b.i ?? 0, top = 1e9; for (let j = -w; j <= w; j++) { const i = ((b.i ?? 0) + j + tr.n) % tr.n, p = tr.l[i], d = Math.hypot(p.x - b.x, p.z - b.z); if (d < top) { top = d; best = i; } } const was = b.i ?? 0; let g = best - was; if (g > tr.n / 2) g -= tr.n; if (g < -tr.n / 2) g += tr.n; b.i = best; b.p = (b.p ?? 0) + g; b.off = top; },
  press(b) { b.cd = 5; b.nit = 1.15; this.ev.push(['dash', b]); },
  /** Le bouton lance d'abord ce qu'on porte. Derrière une voiture, le sillage aspire. */
  step(dt) { const l = this.l; for (const b of l) { const c = Math.cos(b.dir), s = Math.sin(b.dir); b.wind = l.some(o => { const x = o.x - b.x, z = o.z - b.z, f = x * c + z * s; return o !== b && f > 1.2 && f < 7 && Math.abs(z * c - x * s) < 1.05 && Math.hypot(o.vx, o.vz) > 6; }); if (b.f && !b.was && b.it && !(b.spin > 0)) { this.ev.push(['use', b, b.it]); b.it = 0; b.was = true; } } World.prototype.step.call(this, dt); },
  drive(b, dt) {
    this.near(b); b.nit = Math.max(0, (b.nit ?? 0) - dt); for (const [i, o] of tr.pads) { const p = tr.l[i]; if (Math.hypot(p.x - Math.sin(p.a) * o - b.x, p.z + Math.cos(p.a) * o - b.z) < 1.15 && b.nit < .5) { b.nit = .95; this.ev.push(['pad', b]); } }
    const wild = b.off > HALF + .2, out = b.spin > 0; if (out) b.spin -= dt; b.slow = Math.max(0, (b.slow ?? 0) - dt); const go = b.stop ? 0 : out ? 1.5 : this.v * (wild ? .5 : 1) * (b.nit > 0 ? 1.5 : 1) * (b.slow > 0 ? .64 : 1) * (b.wind ? 1.12 : 1), sp = Math.hypot(b.vx, b.vz), v = sp + clamp(go - sp, -26 * dt, 13 * dt * (b.nit > 0 ? 2.4 : 1)); if (b.a !== null && !out) { const d = turn(b.dir, b.a), m = 3.9 * dt; b.dir += clamp(d, -m, m); } const k = Math.min(1, dt * (wild ? 4 : 7.5)); b.vx += (Math.cos(b.dir) * v - b.vx) * k; b.vz += (Math.sin(b.dir) * v - b.vz) * k;
  },
});
const grid = (tr, i) => { const p = tr.l[(tr.n - 3 - (i >> 1) * 4) % tr.n], o = (i % 2 ? 1 : -1) * 1.1; return [p.x - Math.sin(p.a) * o, p.z + Math.cos(p.a) * o, p.a, tr.n - 3 - (i >> 1) * 4]; };
export const circuit = solo({
  id: 'circuit', name: 'Circuit', secs: 110, unit: '%', rule: 'Quatre tours. La voiture va où ton pouce pointe, l\'éclair donne un coup de turbo.',
  how: 'Le tracé change à chaque partie. La voiture accélère toute seule, ton pouce lui montre le cap ; hors de la piste, elle se traîne. L\'éclair lance un turbo toutes les cinq secondes, ou ce que tu as pris dans une caisse : boule sur la voiture de devant, huile, fusée, orage qui ralentit tous ceux qui te précèdent. Plus tu es loin derrière, meilleures sont les caisses. Colle-toi à une voiture pour profiter de son sillage.',
  art: L('M5.500 18.500H16A4.300 4.300 0 0 0 16 10H9A3.200 3.200 0 0 1 9 3.600H19', 'K', 4.6) + Q(15.500, 1.300, 4.800, 'R', 1.2) + Q(3, 16, 4.800, 'B', 1.2), demo: reel(() => circuit, { span: 13, seed: 12, secs: 8 }),
  server(s, k) {
    const tr = track(s.seed), W = course(tr), done = [], balls = [], oils = []; let hold = null, no = 0; const rank = b => W.l.filter(o => o.p > b.p).length;
    /** Une voiture part en toupie, sauf si sa bulle prend le coup. */
    const spin = (b, by) => { if (b.spin > 0 || b.stop || b.free2 > W.t) return; const ok = b.shield; if (ok) b.shield = false; else { b.spin = WHIRL; b.nit = 0; } b.free2 = W.t + (ok ? .8 : WHIRL + 1.2); s.all({ sp: b.id, by, ok: ok ? 1 : 0 }); };
    return judge(s, k, W, {
      body: () => ({ r: .72, m: 1 }), seat: (id, i) => grid(tr, i), fresh: b => { const i = s.ids.indexOf(b.id), [, , a, at] = grid(tr, i); return { dir: a, i: at, p: at - tr.n, safe: 0, it: 0, spin: 0, slow: 0, shield: false }; }, more: b => [b.it],
      ev(e) {
        if (e[0] !== 'use') return; const [, b, q] = e, t = s.t(), o = clamp(side(tr, b), -HALF, HALF); if (q === 1) { const c = { id: ++no, w: b.id, i: b.i + 3, o, t }; balls.push(c); s.all({ B: [no, b.id, c.i, r2(o), +t.toFixed(3)] }); } else if (q === 2) { const c = { id: ++no, w: b.id, x: b.x - Math.cos(b.dir) * 1.7, z: b.z - Math.sin(b.dir) * 1.7, t }; oils.push(c); if (oils.length > 9) s.all({ u: oils.shift().id }); s.all({ H: [no, r2(c.x), r2(c.z)] }); }
        else if (q === 3) { const l = W.l.filter(o => o.p > b.p && !o.stop); for (const o of l) if (o.shield) { o.shield = false; } else o.slow = 2.6; s.all({ G: l.map(o => o.id), w: b.id }); } else { b.nit = 2.3; s.all({ N: b.id }); }
      },
      tick(t, dt) {
        tr.boxes.forEach((c, n) => { if (t < c.off) return; for (const b of W.l) if (!b.stop && !b.it && Math.hypot(b.x - c.x, b.z - c.z) < 1.15) { c.off = t + 2.6; const m = W.l.length, r = rank(b), it = s.rng.pick(LOOT[m > 1 && r === m - 1 ? 2 : r ? 1 : 0]); if (it === 5) b.shield = true; else b.it = it; s.all({ t: n, w: b.id, it }); break; } });
        for (const e of [...balls]) { const c = lure(tr, W, e, t, dt), hit = W.l.find(b => b.id !== e.w && !b.stop && Math.hypot(b.x - c.x, b.z - c.z) < 1.15); if (hit) spin(hit, e.w); if (hit || t > e.t + 2.8) { balls.splice(balls.indexOf(e), 1); s.all({ u: e.id }); } }
        for (const e of [...oils]) { const hit = W.l.find(b => (b.id !== e.w || t > e.t + 1) && Math.hypot(b.x - e.x, b.z - e.z) < 1.1); if (hit) { spin(hit, e.w); oils.splice(oils.indexOf(e), 1); s.all({ u: e.id }); } }
        for (const b of W.l) { if (b.off > 8) { const p = tr.l[b.i]; Object.assign(b, { x: p.x, z: p.z, vx: 0, vz: 0, dir: p.a }); } if (b.stop) continue; const v = clamp(b.p / (LAPS * tr.n), 0, 1); if (v >= 1) { b.stop = true; done.push(b.id); s.set(b.id, 100 + (7 - done.length) / 1000); s.all({ fin: b.id, place: done.length }); hold ??= t + 9; } else s.set(b.id, Math.min(99.9, Math.round(v * 1000) / 10)); } if (hold && (t > hold || done.length >= s.alive().length)) { hold = 1e9; s.end(1.6); }
      },
    });
  },
  client: (g, k) => new Race(g, k),
  bot(b, k) { const tr = track(b.seed), W = course(tr); let o = 0, wait = 3, it = 0, use = 0; return pilot(b, k, W, (me, l, t) => { me.i ??= grid(tr, b.ids.indexOf(b.id))[3]; W.near(me, 30); const v = Math.hypot(me.vx, me.vz), p = tr.l[(me.i + 5 + Math.round(v * (.42 + (1 - b.level) * .3))) % tr.n]; if (b.rng() < .06) o = (b.rng() - .5) * 2.6; let bend = 0; for (let i = 0; i < 26; i += 3) bend += Math.abs(tr.l[(me.i + i) % tr.n].k); if (!it) for (const c of tr.boxes) { const d = ahead(tr, me, c); if (d > 2 && d < 16) o = clamp(side(tr, { ...c }), -1.6, 1.6); }
    if (it && t > use) { for (const e of l) { e.i ??= 0; W.near(e, 60); } const near = l.some(e => ahead(tr, me, e) > 3 && ahead(tr, me, e) < 45), tail = l.some(e => ahead(tr, e, me) > 1 && ahead(tr, e, me) < 16); if (it === 1 ? near : it === 2 ? tail : it === 3 || bend < 1.6) { use = t + 2; return [aim(me, p), 1]; } }
    const go = !it && bend < 1.3 && t > wait; if (go) wait = t + 5.2 + b.rng() * 2; return [aim(me, { x: p.x - Math.sin(p.a) * o, z: p.z + Math.cos(p.a) * o }), go]; }, { on(d) { if (d.t !== undefined && d.w === b.id) { it = d.it === 5 ? 0 : d.it; use = b.t() + .4 + b.rng() * 1.5 * (1.4 - b.level); } }, more(o, [q]) { if (o.id === b.id && !q) it = 0; } }); },
});
class Race extends Ring {
  constructor(g, k) { const tr = track(g.seed); super(g, k, course(tr), true); this.tr = tr; this.R = this.R0 = 27; this.lap = 0; this.fin = {}; this.balls = new Map(); this.oils = new Map(); const th = this.th, old = th.draw.bind(th); th.draw = (c, ready) => { const it = this.me?.it, k = ITEM[it]; th.icon = k ? k[2] : 'bolt'; old(c, ready || !!it); if (!k || g.plays === false) return; const b = th.button(); c.strokeStyle = COL[k[1]]; c.lineWidth = 6; c.beginPath(); c.arc(b.x, b.y, b.r + 3, 0, 7); c.stroke(); }; }
  more(b, [it]) { if (b.id !== this.g.id || !(performance.now() - this.took < 350)) b.it = it; }
  body() { return { r: .72 }; } born(b) { const i = this.g.ids.indexOf(b.id), [, , a, at] = grid(this.tr, i); Object.assign(b, { dir: a, i: at, p: at - this.tr.n, safe: 0, nit: 0, stop: false, it: 0, spin: 0, slow: 0, shield: false }); }
  hear(d, now) {
    const { g, W, tr } = this, me = g.id, big = (s, col, size = 26) => g.fx.text(g.W / 2, g.area.y + Math.max(g.area.h * .28, 84), s, { size, color: COL[col] });
    if (d.t !== undefined) { const c = tr.boxes[d.t], b = W.b.get(d.w), k = ITEM[d.it]; c.off = this.g.t() + 2.6; if (b) { if (d.it === 5) b.shield = true; else b.it = d.it; if (d.w === me) this.took = now; } if (this.seen2(c)) this.boom(c.x, .7, c.z, rgb(COL[k[1] === 9 ? 8 : k[1]]), 9, 5, .26); if (d.w === me) { g.sfx('done', { vol: .7 }); g.buzz('click'); big(k[0], k[1] === 9 ? 8 : k[1]); } }
    if (d.B) { const [n, w, i, o, t] = d.B; this.balls.set(n, { w, i, o, t }); g.sfx('swish', { vol: w === me ? .8 : .3, rate: .8 }); } if (d.H) { this.oils.set(d.H[0], { x: d.H[1], z: d.H[2], t: now }); g.sfx('splash', { vol: .25 }); } if (d.u) { this.balls.delete(d.u); this.oils.delete(d.u); }
    if (d.N !== undefined) { const b = W.b.get(d.N); if (b) b.nit = 2.3; g.sfx('zap', { vol: d.N === me ? .8 : .25 }); if (d.N === me) g.buzz('heavy'); }
    if (d.G) { this.storm = now; for (const i of d.G) { const b = W.b.get(i); if (b) { if (b.shield) b.shield = false; else b.slow = 2.6; } } g.sfx('boom', { vol: .5 }); if (d.G.includes(me)) { g.buzz('fall'); g.fx.shake(10); big(`Orage de ${g.name(d.w)}`, 6, 24); } }
    if (d.sp !== undefined) { const b = W.b.get(d.sp); if (b) { if (d.ok) b.shield = false; else { b.spin = WHIRL; b.nit = 0; } this.boom(b.x, .6, b.z, d.ok ? giftTone('bulle') : this.col(b.id), 14, 6, .3); } g.sfx(d.ok ? 'pop' : 'crash', { vol: d.sp === me ? .9 : .3 }); if (d.sp === me) { g.buzz('fall'); g.fx.shake(d.ok ? 4 : 13); } else if (d.by === me && !d.ok) { chord(3, 5, .8); big('Touché !', SLOT[d.sp], 30); } }
    if (d.fin === undefined) return; const b = this.W.b.get(d.fin); if (b) b.stop = true; this.fin[d.fin] = d.place; const s = ['', 'Premier', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième', 'Sixième'][d.place]; if (d.fin === g.id) { d.place === 1 ? g.sfx('win') : chord(3, 5, .9); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, s + ' !', { size: 42, color: COL[SLOT[g.id]], dur: 2 }); } else g.fx.text(g.W / 2, g.area.y + g.area.h * .2, `${g.name(d.fin)} a fini`, { size: 22, color: g.color(d.fin) }); }
  ev(e) { const g = this.g; if (e[0] === 'pad' && e[1].id === g.id) { g.sfx('zap', { vol: .6 }); g.buzz('heavy'); g.fx.shake(5); } }
  car(b) {
    const c = this.col(b.id), v = Math.hypot(b.vx, b.vz), put = craft(this.sc, b.x, 0, b.z, b.dir + (b.spin > 0 ? (1 - (1 - b.spin / WHIRL) ** 2) * -TAU * 2 : 0), 1.06), sc = this.sc; if (b.shield) bubble(sc, b, giftTone('bulle'), 2.9); if (b.slow > 0) for (const [x, z, q] of [[0, 0, 1], [.5, .1, .75], [-.5, -.1, .7]]) sc.put('ball', b.x + x, 1.75, b.z + z, q, q * .7, q, rgb(COL[6]), { b: 0 });
    if (b.wind && v > 7) for (const d of [-.7, .7]) { const u = (this.W.t * 3 + d) % 1; put('box', .9 - u * 2.4, .3, d, .7, .05, .05, WHITE, { b: 0, a: .7, pat: 5 }); } put('box', 0, .16, 0, 1.76, .34, .9, c, { b: .12 }); put('box', .62, .2, 0, .5, .2, .7, tint(c, .2), { b: .06 }); put('box', -.16, .46, 0, .78, .32, .68, GLASS, { b: .1 }); put('box', -.2, .7, 0, .6, .09, .56, c, { b: .04 }); put('box', -.86, .58, 0, .16, .08, .98, DARK, { b: .03 }); for (const e of [-.36, .36]) { put('box', -.84, .34, e, .1, .26, .08, DARK, { b: .02 }); put('box', .87, .26, e * .9, .06, .12, .2, LAMP, { b: .02, pat: 5 }); } for (const f of [-.52, .54]) for (const d of [-.44, .44]) put('ball', f, 0, d, .42, .42, .22, DARK, { b: 0 });
    if (b.nit > 0) for (const d of [-.22, .22]) put('cone', -1.05 - Math.random() * .2, .2, d, .3, .34, .3, [1, .72, .3], { b: 0, pat: 5, q: tilt(-Math.sin(b.dir), Math.cos(b.dir), 1.57) }); if (v > 7 && b.a !== null && Math.abs(turn(b.dir, Math.atan2(b.vz, b.vx))) > .22 && Math.random() < .5) this.bits.push({ x: b.x - Math.cos(b.dir) * .8, y: .1, z: b.z - Math.sin(b.dir) * .8, u: 0, w: 0, v: 2, s: .34, c: rgb(T.dark ? '#5A616D' : '#C9CED6'), r: 0, o: 3, l: 0, m: .5 });
  }
  seen2(p) { return this.sc.vp && this.seen(p.x, p.z, 1); }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g, tr } = this, now = performance.now(); this.shoot(w.x + (w.vx ?? 0) * .3, w.z + (w.vz ?? 0) * .3, 15, dt); sc.ground.R = 60; sc.l.rim.n = 0; const road = rgb(T.dark ? '#3A404B' : '#6D7582'), red = rgb(COL[1]);
    for (let i = 0; i < tr.n; i++) { const p = tr.l[i]; if (!this.seen(p.x, p.z, 4)) continue; const s = Math.sin(p.a), k = Math.cos(p.a); sc.put('box', p.x, .005 + (i % 2) * .004, p.z, STEPS * 1.75, .05, HALF * 2, road, { yaw: -p.a, b: 0 }); if (i % 2 === 0) for (const e of [-1, 1]) sc.put('box', p.x - s * e * (HALF + .16), 0, p.z + k * e * (HALF + .16), 1.02, .14, .34, (i / 2) % 2 ? red : [.94, .94, .94], { yaw: -p.a, b: .04 }); if (i % 7 < 3) sc.put('box', p.x, .02, p.z, .5, .045, .1, tint(road, .5), { yaw: -p.a, b: 0 }); }
    { const p = tr.l[0]; for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { const o = (j - 3.5) * HALF / 4, f = i * .5; sc.put('box', p.x + Math.cos(p.a) * f - Math.sin(p.a) * o, .025, p.z + Math.sin(p.a) * f + Math.cos(p.a) * o, .5, .045, HALF / 4, (i + j) % 2 ? [.1, .1, .12] : WHITE, { yaw: -p.a, b: 0 }); } }
    for (const [i, o] of tr.pads) { const p = tr.l[i]; if (!this.seen(p.x, p.z, 3)) continue; const x = p.x - Math.sin(p.a) * o, z = p.z + Math.cos(p.a) * o; for (let j = 0; j < 3; j++) { const f = (j - 1) * .55, on = (now / 110 | 0) % 3 === j; for (const e of [-1, 1]) sc.put('box', x + Math.cos(p.a) * f - Math.sin(p.a) * e * .32, .04, z + Math.sin(p.a) * f + Math.cos(p.a) * e * .32, .24, .07, .92, on ? [1, .95, .6] : rgb(COL[3]), { yaw: -p.a - e * .75, b: .02, pat: 5 }); } }
    const G = [rgb('#86AA5F'), rgb('#9DB86E'), rgb('#C7B26A')]; for (const e of tr.trees) if (this.seen(e.x, e.z, 2)) { sc.put('cyl', e.x, 0, e.z, .2, .5, .2, WOOD, { b: .02 }); if (e.k) sc.put('ball', e.x, .3, e.z, 1.2 + e.h * .5, 1.15 + e.h * .5, 1.2 + e.h * .5, G[e.k], { b: 0 }); else { sc.put('cone', e.x, .3, e.z, 1.3, 1.1, 1.3, G[0], { b: 0 }); sc.put('cone', e.x, .85, e.z, .95, .95, .95, G[0], { b: 0 }); } }
    tr.boxes.forEach((e, n) => { const u = clamp((t - e.off) * 4, 0, 1); if (u <= 0 || !this.seen(e.x, e.z, 2)) return; const y = .3 + Math.sin(now / 280 + n) * .1, a = now / 800 + n, q = .92 * u; sc.put('box', e.x, y, e.z, q, q, q, rgb(COL[[3, 7, 4][n % 3]]), { yaw: a, b: .14, pat: 5 }); sc.put('box', e.x, y + q * .36, e.z, q * 1.04, q * .26, q * 1.04, WHITE, { yaw: a, b: .05, pat: 5 }); });
    for (const [n, e] of this.oils) if (this.seen(e.x, e.z, 2)) { const q = Math.min(1, (now - e.t) / 200); for (const [x, z, r] of [[0, 0, 1.7], [.6, .3, .9], [-.5, .45, .8], [.1, -.65, .8]]) sc.put('cyl', e.x + x * q, .06, e.z + z * q, r * q, .03, r * q, rgb(T.dark ? '#0C0D10' : '#22252C'), { b: 0 }); sc.put('ball', e.x - .3, .09, e.z - .2, .3, .02, .2, WHITE, { b: 0, pat: 5 }); }
    for (const [n, e] of this.balls) { if (t > e.t + 3.2) { this.balls.delete(n); continue; } const p = lure(tr, W, e, t, dt), col = this.col(e.w); sc.put('ball', p.x, 0, p.z, 1.15, 1.15, 1.15, col, { b: 0 }); sc.put('ball', p.x + Math.cos(now / 40) * .3, .55, p.z + Math.sin(now / 40) * .3, .5, .5, .5, tint(col, .6), { b: 0 }); if (Math.random() < .6) this.boom(p.x, .3, p.z, tint(col, .4), 1, 2, .22); }
    for (const b of W.l) { this.car(b); this.name(b.id, b.x, 1.7, b.z); } this.shards(dt);
    this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; c.strokeStyle = T.line; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < tr.n; i += 3) c.lineTo(x + tr.l[i].x * q, y + tr.l[i].z * q); c.closePath(); c.stroke(); }); if (this.demo) return;
    const m = this.me; if (m) { const l = clamp(Math.floor((m.p ?? 0) / tr.n) + 1, 1, LAPS); if (l > this.lap) { if (this.lap) { g.fx.text(g.W / 2, g.area.y + g.area.h * .28, l === LAPS ? 'Dernier tour' : `Tour ${l}`, { size: 32 }); chord(2, l + 3, .8); g.buzz('heavy'); } this.lap = l; } const by = g.area.y + 28; c.fillStyle = T.panel; rrect(c, g.W / 2 - 62, by - 15, 124, 30, 9); c.fill(); text(c, `Tour ${l} sur ${LAPS}`, g.W / 2, by + 1, 16, T.ink, { w: 700 }); }
  }
}
