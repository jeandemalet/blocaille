import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, group, craft, aim, dist, kinds, seat, turn, tint, TAU, T, COL, SLOT, clamp, lerp } from '../core/ring.js';
import { rgb, tilt } from '../core/gl.js';
import { ground, floor, ALL, FLAT, SOFT } from '../core/sol.js';
import { gift, bubble, blast, wave, soon, tone as giftTone } from './surprises.js';
import { Fast, fair, ear, Show, pale, chief } from './tumulte.js';

// Des arènes où l'on se bouscule : toupies, couronne, ballon, chars.
const ONE = { fast: 1, one: false }, GOLD = rgb('#E4AF33'), STEEL = rgb('#8D95A2'), DARK = rgb('#2B2F37'), WHITE = [1, 1, 1], r2 = v => Math.round(v * 100) / 100;
export const stone = () => rgb(T.dark ? '#4A515D' : '#B9BFC9');
export const solo = m => ({ arena: true, referee: true, cat: 'arenes', trio: true, ...m, server: s => m.server(s, ONE), client: g => m.client(g, ONE), bot: b => m.bot(b, ONE) });
/** Des obstacles tirés de la graine, loin des départs et du centre. */
/** Les plans : une couronne, une croix, des couloirs, quatre gros blocs, un quadrillage, deux couronnes. Ce qui ne tient pas saute, et le hasard remplit le reste. */
const PLANS = [
  () => [], (r, R) => { const m = 5 + r.int(4), a = r() * TAU, d = R * r.range(.46, .58); return Array.from({ length: m }, (_, i) => { const w = a + i / m * TAU, x = Math.cos(w) * d, z = Math.sin(w) * d; return i % 2 && m % 2 === 0 ? { x, z, w: 2, h: 2 } : { x, z, r: .9 }; }); },
  (r, R) => { const L = R * r.range(.3, .42), d = R * .28 + L / 2; return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => ({ x: x * d, z: z * d, w: x ? L : 1.3, h: x ? 1.3 : L })); },
  (r, R) => { const o = r() < .5, l = []; for (const [k, v] of [[-.5, .3], [-.5, -.3], [0, .62], [0, 0], [0, -.62], [.5, .3], [.5, -.3]]) { const L = r.range(2.6, 4.2), q = { x: v * R, z: k * R, w: L, h: 1.2 }; l.push(o ? q : { x: q.z, z: q.x, w: q.h, h: q.w }); } return l; },
  (r, R) => { const s = r.range(2.8, 3.8), d = R * r.range(.36, .46); return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => ({ x: x * d, z: z * d, w: s, h: s })); },
  (r, R) => { const g = r.range(4, 5), l = []; for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) l.push({ x: (i + (j & 1) / 2) * g, z: j * g * .87, r: .75 }); return r.shuffle(l); },
  (r, R) => [[.36, 3, 1.1], [.72, 7, .85]].flatMap(([d, m, q]) => { const a = r() * TAU; return Array.from({ length: m }, (_, i) => ({ x: Math.cos(a + i / m * TAU) * d * R, z: Math.sin(a + i / m * TAU) * d * R, r: q })); }),
];
export const blocksOf = (seed, R, n, seats, { min = 1.6, max = 3, mid = 3.2, pillar = .4, far = 3.4 } = {}) => {
  const r = rng(mix(seed, 6100)), l = [], plan = sac(seed, PLANS, 1, 47)[0](r, R); for (let i = 0; i < 400 + plan.length && l.length < Math.max(n, i < plan.length ? n + 3 : 0); i++) { const a = r() * TAU, q = Math.sqrt(r()) * (R - 2.4), o = plan[i] ?? (r() < pillar ? { x: Math.cos(a) * q, z: Math.sin(a) * q, r: r.range(min * .45, max * .38) } : { x: Math.cos(a) * q, z: Math.sin(a) * q, w: r.range(min, max), h: r.range(min, max) }), { x, z } = o, d = Math.hypot(x, z), s = o.r ?? Math.hypot(o.w, o.h) / 2; if (d < mid + s || d > R - s - 1.7 || seats.some(([X, Z]) => Math.hypot(X - x, Z - z) < far + s) || l.some(e => Math.hypot(e.x - x, e.z - z) < s + e.s + 1.9)) continue; l.push(Object.assign(o, { s, c: 1 + r.int(7), y: r.range(.8, 1.5) })); } return l;
};
export const seatsOf = (n, R) => Array.from({ length: n }, (_, i) => seat(n, i, R));
/** Un mur du décor, en trame s'il cache quelqu'un. */
export const drawWall = (sc, w, a = 1) => { const c = tint(rgb(COL[w.c]), T.dark ? -.12 : .12); if (w.r) { sc.put('cyl', w.x, 0, w.z, w.r * 2, w.y, w.r * 2, c, { b: .1, a }); sc.put('cyl', w.x, w.y - .02, w.z, w.r * 1.5, .14, w.r * 1.5, tint(c, .3), { b: .05, a }); } else { sc.put('box', w.x, 0, w.z, w.w, w.y, w.h, c, { b: .12, a }); sc.put('box', w.x, w.y - .02, w.z, w.w - .4, .12, w.h - .4, tint(c, .3), { b: .05, a }); } };
/** Une bande de blocs tout autour, colorée selon l'angle. */
export const fence = (sc, R, col, h = .55) => { const n = Math.round(R * 4.4); for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, [c, y] = col(a, i); if (y !== 0) sc.put('box', Math.cos(a) * (R + .28), 0, Math.sin(a) * (R + .28), .56, y ?? h, TAU * R / n * .94, c, { yaw: -a, b: .1 }); } };

/** Une pastille au bord de l'écran vers un point qui en est sorti ; art dessine dedans. */
export function edge(v, c, p, col, art) {
  const g = v.g, A = g.area, s = v.sc.spot(p.x, 1, p.z), m = 34, x0 = g.sl + m, x1 = g.W - g.sr - m, y0 = A.y + m, y1 = A.y + A.h - m; if (s.x > x0 - 20 && s.x < x1 + 20 && s.y > y0 - 20 && s.y < y1 + 20) return;
  const cx = g.W / 2, cy = A.y + A.h / 2, dx = s.x - cx, dy = s.y - cy, k = Math.min(Math.abs((dx > 0 ? x1 - cx : x0 - cx) / (dx || 1)), Math.abs((dy > 0 ? y1 - cy : y0 - cy) / (dy || 1))), a = Math.atan2(dy, dx); c.save(); c.translate(cx + dx * k, cy + dy * k); c.fillStyle = col; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); c.rotate(a); c.beginPath(); c.moveTo(29, 0); c.lineTo(15, -10); c.lineTo(15, 10); c.fill(); c.rotate(-a); art(c); c.restore();
}

/* ---------- Toupies ----------
 * Des toupies sur un plateau sans bord. Les billes les font grossir, le bouton les lance. */
export const tops = (n, k, seed, Kind = World) => { const R = 9 + n * 1.15; return new Kind({ R, sol: ground(seed, R, seatsOf(n, R * .62), ALL), fall: true, acc: 16 * k.fast, v: 7.6 * k.fast, bump: 1.2, dash: 11.5, cool: 1.5 / k.fast }); };
/** Les billes font grossir ; à l'atelier, une pièce peut alourdir (lest) ou élargir (tour). */
export const swell = b => { const m = 1 + b.n * .085; b.m = m * (b.lest ?? 1); b.r = .92 * m ** .42 * (b.tour ?? 1); };
export const toupie = {
  id: 'toupies', name: 'Toupies', arena: true, referee: true, cat: 'arenes', how: 'Ta toupie file là où pointe ton pouce. Ramasse les billes pour peser plus lourd, puis lance-toi sur les autres avec l\'éclair : le plateau n\'a pas de bord. Le terrain change à chaque partie.',
  art: P('M3 7.500H21L16.500 13H7.500Z', 'R') + P('M8.500 14.200H15.500L12 22.500Z', 'Y') + Q(10.6, 1.5, 2.8, 'K', .8) + L('M1.500 18.500H6M18 18.500H22.500', 'B', 2.2),
  server(s, k) {
    const W = tops(s.ids.length, k, s.seed), P = new Map(); let id = 0, next = 0; const want = 5 + s.ids.length * 3, J = judge(s, k, W, {
      fresh: b => ({ n: Math.floor((b.n ?? 0) * .4), r: .92, m: 1 }), born: b => { swell(b); return { n: b.n }; }, dead(i, by) { if (by !== null && by !== undefined) { s.add(by, 5); const f = W.b.get(by); f.n = Math.min(18, f.n + 2); swell(f); } }, more: b => [b.n],
      init() { drop(want); }, tick(t) { for (const b of W.l) for (const [i, [x, z]] of P) if (Math.hypot(b.x - x, b.z - z) < b.r + .3) { P.delete(i); b.n = Math.min(18, b.n + 1); swell(b); s.add(b.id, 1); s.all({ e: i, w: b.id, n: b.n }); } if (t > next && P.size < want) { next = t + .45 / k.fast; drop(1); } },
    }), drop = n => { const l = []; for (let i = 0; i < n; i++) { let e, m = 0; do { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1.1); e = [+(Math.cos(a) * d).toFixed(2), +(Math.sin(a) * d).toFixed(2)]; } while (!W.open(...e) && m++ < 20); P.set(++id, e); l.push([id, ...e]); } s.all({ p: l }); }; return J;
  },
  client: (g, k) => new Tops(g, k),
  bot(b, k) {
    const P = new Map(); let wait = 0; return pilot(b, k, tops(b.ids.length, k, b.seed), (me, l, t) => {
      const W = me.W, d = Math.hypot(me.x, me.z), R = W.R; if (d > R - 2.4 - Math.hypot(me.vx, me.vz) * .16) return [Math.atan2(-me.z, -me.x), 0]; let best = null, top = -1e9;
      for (const o of l) { const q = dist(me, o), out = Math.hypot(o.x, o.z) - d, v = 8 - q + out * 1.1 + (me.r - o.r) * 5 + b.level * 3; if (v > top) { top = v; best = o; } } let p = null, near = 9; for (const [x, z] of P.values()) { const q = Math.hypot(x - me.x, z - me.z) + (Math.hypot(x, z) > R - 1.6 ? 4 : 0); if (q < near) { near = q; p = { x, z }; } }
      if (best && top > 5 + near * .1 || !p && best) { const a = aim(me, best, .16), hit = dist(me, best) < 3.6 + b.level && t > wait && Math.abs(turn(me.dir, a)) < .5; if (hit) wait = t + 1.5 + b.rng() * 1.4; return [a, hit]; } return p ? [aim(me, p), 0] : [b.rng() * TAU, 0];
    }, { on(d, W) { for (const o of W.b.values()) o.W = W; if (d.p) for (const [i, x, z] of d.p) P.set(i, [x, z]); if (d.e) P.delete(d.e); }, more(o, [n]) { o.n = n; swell(o); } });
  },
};
export const toupies = kinds({ ...toupie, demo: reel(() => toupies[0], { span: 8.6, seed: 5 }) }, ['Pousse les autres dehors. Les billes te font grossir, l\'éclair te lance.', 'Trois vies, et le plateau rétrécit. La dernière toupie gagne.', 'Tout tourne plus vite, une minute seulement.']);
export class Tops extends Ring {
  constructor(g, k, W = tops(g.ids.length, k, g.seed)) { super(g, k, W, true); this.P = new Map(); }
  body() { return { n: 0, r: .92 }; } born(b, d) { b.n = d.n ?? 0; swell(b); } more(b, [n]) { b.n = n; swell(b); }
  hear(d, now) { const g = this.g; if (d.p) for (const [i, x, z] of d.p) this.P.set(i, { x, z, t: now, c: 1 + i % 7 }); if (d.e) { const p = this.P.get(d.e), b = this.W.b.get(d.w); this.P.delete(d.e); if (p) { this.boom(p.x, .3, p.z, rgb(COL[p.c]), 4, 3, .16); if (d.w === g.id) { g.note(d.n % 12, { vol: .6 }); g.buzz('tick'); } } if (b) { b.n = d.n; swell(b); } } }
  fell(b, d) { if (d.by === this.g.id) { chord(3, 6, .9); this.g.gain(5, this.g.W / 2, this.g.area.y + this.g.area.h * .34, { size: 42 }); } }
  top(b, y = 0, u = 0) {
    const { sc, W } = this, c = this.col(b.id), v = Math.hypot(b.vx, b.vz), q = tilt(b.vz + .01, -b.vx, clamp(v * .028, 0, .4) + u * 1.6, W.t * (16 + (b.hot > 0 ? 14 : 0)) + b.id), put = group(sc, b.x, y, b.z, q, b.r), a = this.dim(b), o = { a };
    put('cyl', 0, 0, 0, .3, .22, .3, DARK, { b: .04, ...o }); put('cyl', 0, .2, 0, .86, .22, .86, tint(c, -.3), { b: .06, ...o }); put('cyl', 0, .4, 0, 1.46, .22, 1.46, tint(c, -.14), { b: .07, ...o }); put('cyl', 0, .6, 0, 2, .34, 2, c, { b: .1, ...o }); put('cyl', 0, .93, 0, 1.3, .1, 1.3, tint(c, .62), { b: .04, ...o }); put('cyl', 0, 1, 0, .26, .5, .26, DARK, { b: .06, ...o });
    for (let i = 0; i < 3; i++) { const e = i / 3 * TAU; put('ball', Math.cos(e) * .82, .8, Math.sin(e) * .82, .34, .3, .34, tint(c, .62), { b: 0, ...o }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W } = this; this.shoot(w.x, w.z, 10.5 + (w.r ?? 1) * 1.6, dt); fence(sc, this.R - .62, (a, i) => [i % 2 ? tint(rgb(COL[1]), .1) : tint(stone(), .5), .05]); floor(sc, W, (x, z, r) => this.seen(x, z, r));
    const now = performance.now(); for (const p of this.P.values()) if (this.seen(p.x, p.z, 1)) { const s = Math.min(1, (now - p.t) / 200) * .46; sc.put('ball', p.x, .06 + Math.sin(now / 300 + p.x) * .05, p.z, s, s, s, rgb(COL[p.c]), { b: 0, pat: 5 }); }
    for (const b of W.l) { this.top(b); this.name(b.id, b.x, 1.7 * b.r + .5, b.z); if (b.hot > 0) for (let i = 1; i < 4; i++) sc.put('cyl', b.x - Math.cos(b.dir) * i * .5, .05, b.z - Math.sin(b.dir) * i * .5, b.r * (1.5 - i * .3), .06, b.r * (1.5 - i * .3), tint(this.col(b.id), .4), { b: .02 }); }
    this.falls(dt, (b, y, u) => this.top(b, y, u)); this.shards(dt); this.end(c);
  }
}

/* ---------- Couronne ----------
 * Celui qui la porte marque ; un choc suffit pour la prendre. Plus on la garde, plus elle pèse. Le trône double, et il voyage. */
const REIGN = 75, LORDS = ['eclair', 'bulle', 'onde', 'aimant'], THRONE = 2.5;
/** Ce que réserve la partie : quand tombe l'aimant, quand arrive la deuxième couronne, combien de temps dure un trône. */
const fate = (seed, n) => { const r = rng(mix(seed, 5400)); return { magnet: [r.range(15, 25), r.range(44, 57)], two: n > 2 ? r.range(28, 40) : 1e9, stay: r.range(10, 15), first: r.range(4, 8) }; };
const realm = (seed, n) => { const R = 11.5 + n * 1.1, home = seatsOf(n, R * .62), walls = blocksOf(seed, R, 6 + n, home); return Object.assign(new World({ R, acc: 36, v: 8, bump: .9, dash: 9, cool: 1.8, walls, sol: ground(seed, R, home, SOFT, { walls }) }), { fate: fate(seed, n), pace(b) { return this.v * (b.fast > this.t ? 1.32 : 1) * (b.king ? Math.max(.74, .95 - (this.t - (b.took ?? this.t)) * .021) : 1); } }); };
export const couronne = solo({
  id: 'couronne', name: 'Couronne', secs: REIGN, rule: 'Garde la couronne sur ta tête. Un choc, et elle change de porteur.',
  how: 'La couronne rapporte deux points par seconde à qui la porte, quatre s\'il est sur le trône, le grand disque doré qui change de place. Touche le porteur pour la lui prendre. Plus on la garde, plus elle est lourde. La bulle bloque un vol, l\'onde repousse tout le monde, et l\'aimant qui tombe parfois au centre attire la couronne jusqu\'à toi. À partir de trois joueurs, une deuxième couronne arrive en cours de partie. Les dix dernières secondes comptent double.',
  art: P('M3 6L7.500 10.500L12 4L16.500 10.500L21 6L19 17.500H5Z', 'Y') + L('M5.500 21H18.500', 'R', 2.8), demo: reel(() => couronne, { span: 8, seed: 4 }),
  server(s, k) {
    const W = realm(s.seed, s.ids.length), F = W.fate, C = [{ who: null, at: [0, 0], since: -9, on: true }, { who: null, at: [0, 0], since: -9, on: false }]; let pay = 0, seat = null, move = F.first, gifts = [], next = 7, no = 0; const say = () => s.all({ g: gifts }), near = () => W.open(0, 0, 1) ? [0, 0] : W.spot(s.rng, 1.2, W.R * .3).map(r2);
    const tell = (c, f = null) => { for (const b of W.b.values()) { const had = b.king; b.king = C.some(e => e.on && e.who === b.id); if (b.king && !had) b.took = W.t; } s.all({ c: c.who, f, n: C.indexOf(c), ...c.who === null && { at: c.at } }); }, give = (c, id, from = null) => { c.who = id; c.since = W.t; W.b.get(id).took = W.t; tell(c, from); };
    return judge(s, k, W, {
      init() { tell(C[0]); }, fresh: () => ({ shield: false, fast: 0 }),
      hit(a, b) {
        for (const c of C) {
          if (!c.on || c.who === null || W.t - c.since < .9) continue; const [p, q] = c.who === a.id ? [a, b] : c.who === b.id ? [b, a] : []; if (!p || q.king && !(q.hot > 0 && p.hot <= 0)) continue;
          if (p.shield) { p.shield = false; c.since = W.t; blast(W, p, 3.2, 12); s.all({ h: p.id }); return; } give(c, q.id, p.id); return;
        }
      },
      tick(t, dt) {
        if (!C[1].on && t > F.two) { C[1].on = true; C[1].at = W.spot(s.rng, 1.4, W.R * .6).map(r2); tell(C[1]); }
        for (const c of C) if (c.on && c.who === null) for (const b of W.l) if (Math.hypot(b.x - c.at[0], b.z - c.at[1]) < b.r + .6) { give(c, b.id); break; }
        if ((pay += dt) > .5) { pay -= .5; for (const c of C) { const b = c.on && c.who !== null && W.b.get(c.who); if (b) s.add(c.who, (seat && Math.hypot(b.x - seat[0], b.z - seat[1]) < THRONE ? 2 : 1) * (t > REIGN - 10 ? 2 : 1)); } }
        if (t > move && t < REIGN - 5) { move = t + F.stay; let top = -1, best = null; for (let i = 0; i < 24; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 3.2), x = Math.cos(a) * d, z = Math.sin(a) * d, q = (W.open(x, z, 1.8) ? 9 : 0) + Math.min(9, seat ? Math.hypot(x - seat[0], z - seat[1]) : 9); if (q > top) { top = q; best = [r2(x), r2(z)]; } } seat = best; s.all({ tr: seat }); }
        if (F.magnet.length && t > F.magnet[0]) { F.magnet.shift(); gifts.push([++no, ...near(), 3]); say(); } if (t > next && gifts.length < 2 + s.ids.length / 2) { next = t + 4.5; const [x, z] = W.spot(s.rng, 1.2); gifts.push([++no, r2(x), r2(z), s.rng.int(3)]); say(); }
        for (const b of W.l) { const i = gifts.findIndex(([, x, z]) => Math.hypot(b.x - x, b.z - z) < b.r + .55); if (i < 0) continue; const [[, , , q]] = gifts.splice(i, 1); if (q === 1) b.shield = true; else if (q === 2) blast(W, b); else b.fast = W.t + 2.4; s.all({ z: b.id, q }); say(); if (q === 3) for (const c of C) if (c.on && c.who !== b.id) give(c, b.id, c.who); }
      },
      gone(id) { const b = W.b.get(id); for (const c of C) if (c.who === id) { c.who = null; c.at = [r2(b.x), r2(b.z)]; tell(c); } },
    });
  },
  client: (g, k) => new Crown(g, k),
  bot(b, k) {
    let wait = 0, way = null, till = 0, seat = null, gifts = []; const C = [], W = realm(b.seed, b.ids.length); return pilot(b, k, W, (me, l, t) => {
      const mine = C.some(c => c?.who === b.id), near = l.reduce((m, o) => Math.min(m, dist(me, o)), 99); let G = null, q = mine ? 4 : 5; for (const [, x, z, e] of gifts) { const d = Math.hypot(x - me.x, z - me.z) - (e === 3 ? 6 : 0); if (d < q) { q = d; G = { x, z }; } }
      if (mine) { if (t > till || !way || dist(me, way) < 1.5) { till = t + 1.2; let top = -1e9; for (let i = 0; i < 14; i++) { const [x, z] = i || !seat ? W.spot(b.rng, 1.4) : seat, p = { x, z }, v = Math.min(...l.map(o => dist(o, p) * 1.3 - dist(me, p) * .5)) + b.rng() * 4 * (1.2 - b.level) + (i || !seat ? 0 : 5); if (v > top) { top = v; way = p; } } } const go = near < 2.6 && t > wait && b.rng() < b.level * .6; if (go) wait = t + 2.2; return [aim(me, G ?? way), go]; }
      let o = null, top = 1e9; for (const c of C) { const e = !c ? null : c.who === null ? { x: c.at[0], z: c.at[1] } : W.b.get(c.who), d = e ? dist(me, e) : 1e9; if (d < top) { top = d; o = e; } } if (G && q < top - 1) return [aim(me, G), 0]; if (!o) return null; const go = o.id !== undefined && top < 4.2 && t > wait && b.rng() < .3 + b.level * .5; if (go) wait = t + 2; return [aim(me, o, o.id === undefined ? 0 : clamp(top * .07, 0, .45)), go];
    }, { on(d) { if (d.c !== undefined) C[d.n] = { who: d.c, at: d.at }; if (d.g) gifts = d.g; if (d.tr) seat = d.tr; } });
  },
});
class Crown extends Ring {
  constructor(g, k) { super(g, k, realm(g.seed, g.ids.length), true); this.C = []; this.G = new Map(); this.O = []; this.seat = null; this.beat = 0; }
  born(b) { b.shield = false; b.fast = 0; }
  get ty() { const A = this.g.area; return A.y + Math.max(A.h * .3, 96); }
  hear(d, now) {
    const { g, W } = this; if (d.g) { const was = this.G; this.G = new Map(d.g.map(([i, x, z, q]) => [i, was.get(i) ?? { x, z, q, t: now }])); for (const [i, o] of this.G) if (!was.has(i)) g.sfx(o.q === 3 ? 'drop' : 'pop', { rate: 1.2, vol: o.q === 3 ? .6 : .25 }); } if (d.tr) { this.seat = { x: d.tr[0], z: d.tr[1], t: now }; g.sfx('cloche5', { vol: .35 }); }
    if (d.z !== undefined) { const b = W.b.get(d.z), c = giftTone(LORDS[d.q]); if (b) { if (d.q === 1) b.shield = true; else if (d.q === 2) { this.O.push([b.x, b.z, now, 6, c]); blast(W, b); } else b.fast = W.t + 2.4; this.boom(b.x, .5, b.z, c, 7, 4, .2); } if (d.z === g.id) { g.sfx(d.q === 2 ? 'boom' : 'done', { rate: 1.3, vol: .7 }); g.buzz('heavy'); } }
    if (d.h !== undefined) { const b = W.b.get(d.h); if (b) { b.shield = false; this.O.push([b.x, b.z, now, 3.2, giftTone('bulle')]); this.boom(b.x, .8, b.z, giftTone('bulle'), 12, 6, .22); } g.sfx('pop', { vol: d.h === g.id ? .9 : .4 }); }
    if (d.c === undefined) return; const e = this.C[d.n] ??= { pos: null }, was = e.who; if (!e.at && d.n) { g.sfx('cloche4', { vol: .7 }); g.fx.text(g.W / 2, this.ty, 'Deuxième couronne', { size: 28, color: COL[3], dur: 1.3 }); } e.who = d.c; if (d.at) e.at = d.at; e.ch = now; for (const b of W.b.values()) { const had = b.king; b.king = this.C.some(c => c?.who === b.id); if (b.king && (!had || b.id === d.c)) b.took = W.t; }
    if (d.c === g.id) { chord(3, 6, .9); g.buzz('heavy'); g.fx.text(g.W / 2, this.ty, 'Garde-la !', { size: 30, color: COL[3] }); } else if (was === g.id) { g.sfx('steal'); g.buzz('twice'); g.fx.shake(10); } else if (d.c !== null) g.sfx('pick', { vol: .5 });
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g, seat } = this, now = performance.now(), F = W.fate; this.shoot(w.x, w.z, 12.4, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); floor(sc, W, (x, z, r) => this.seen(x, z, r)); for (const e of W.walls) if (!e.k && this.seen(e.x, e.z, 2)) drawWall(sc, e);
    if (seat && this.seen(seat.x, seat.z, 3)) { const u = Math.min(1, (now - seat.t) / 300), left = F.stay - (now - seat.t) / 1000, low = left < 3 && t < REIGN - 6 && left * 3 % 1 < .4 ? .55 : 1, q = THRONE * 2 * u, full = this.C.some(e => e?.who != null && W.b.get(e.who)?.on && dist(W.b.get(e.who), seat) < THRONE); sc.put('cyl', seat.x, 0, seat.z, q, .06, q, GOLD, { b: .02, a: low, pat: 5 }); sc.put('cyl', seat.x, .02, seat.z, q * .84, .06, q * .84, tint(GOLD, T.dark ? -.6 : full ? .3 : .6), { b: .02, a: low, pat: 5 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + now / 2600; sc.put('cone', seat.x + Math.cos(a) * q * .45, .05, seat.z + Math.sin(a) * q * .45, .34, full ? .62 : .4, .34, GOLD, { b: 0, a: low, pat: 5 }); } }
    for (const o of this.G.values()) if (this.seen(o.x, o.z, 1)) gift(sc, LORDS[o.q], o.x, o.z, o.t); this.O = this.O.filter(([x, z, t0, R, col]) => wave(sc, x, z, t0, R, col));
    for (const b of W.l) { hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), { s: 1.35, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim: this.dim(b), squash: b.hot > 0 ? 1 : b.king ? clamp((W.t - b.took) * .06, 0, .7) : 0 }); if (b.shield) bubble(sc, b, giftTone('bulle')); this.name(b.id, b.x, b.king ? 2.9 : 2, b.z); }
    for (const [i, e] of this.C.entries()) {
      if (!e) continue; const both = i && e.who !== null && this.C[0]?.who === e.who ? .62 : 0, h = e.who === null ? null : W.b.get(e.who), o = h ? { x: h.x, z: h.z, y: 1.42 + both } : { x: e.at?.[0] ?? 0, z: e.at?.[1] ?? 0, y: .25 }, k = Math.min(1, dt * 16); e.pos ??= { ...o }; for (const q of ['x', 'y', 'z']) e.pos[q] = lerp(e.pos[q], o[q], k);
      const p = e.pos, up = p.y + Math.sin(now / 240) * .07 + Math.max(0, 1 - (now - (e.ch ?? 0)) / 260) * .6, sp = now / 900; sc.put('cyl', p.x, up, p.z, 1.02, .24, 1.02, GOLD, { b: .05, pat: 5 }); for (let n = 0; n < 5; n++) { const a = sp + n / 5 * TAU; sc.put('cone', p.x + Math.cos(a) * .42, up + .2, p.z + Math.sin(a) * .42, .32, .44, .32, GOLD, { b: 0, pat: 5 }); sc.put('ball', p.x + Math.cos(a) * .42, up + .56, p.z + Math.sin(a) * .42, .16, .16, .16, rgb(COL[i ? 2 : 1]), { b: 0, pat: 5 }); }
    }
    this.falls(dt, (b, y) => hero(sc, b.x, y, b.z, b.dir, this.col(b.id), { s: 1.35 })); this.shards(dt); const L = this.C.filter(e => e?.pos); this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; if (seat) { c.strokeStyle = COL[3]; c.lineWidth = 2.5; c.beginPath(); c.arc(x + seat.x * q, y + seat.z * q, 7, 0, 7); c.stroke(); } c.fillStyle = COL[3]; for (const { pos: p } of L) { c.beginPath(); c.arc(x + p.x * q, y + p.z * q, 7.5, 0, 7); c.fill(); } }); if (this.demo) return;
    for (const { pos: p } of L) this.arrow(c, p); if (g.live() && W.b.get(g.id)?.king && W.b.get(g.id).on && now - this.beat > 500) { this.beat = now; g.sfx('tick', { vol: seat && dist(W.b.get(g.id), seat) < THRONE ? .6 : .28, rate: seat && dist(W.b.get(g.id), seat) < THRONE ? 1.5 : 1 }); }
    if (!this.last10 && t > REIGN - 10 && g.live()) { this.last10 = true; g.sfx('warn'); g.fx.text(g.W / 2, this.ty, 'Points doubles', { size: 34, color: COL[3], dur: 1.3 }); }
    const next = [[F.magnet[0], 'Aimant au centre', 1], [F.magnet[1], 'Aimant au centre', 1], [F.two, 'Deuxième couronne', 3], [REIGN - 10, 'Points doubles', 3]].filter(e => e[0] > t).sort((a, b) => a[0] - b[0])[0]; if (next) soon(c, g, next[1], next[0] - t, g.area.y + (g.land ? 14 : 26), next[2]);
  }
  /** Où est la couronne quand elle sort de l'écran. */
  arrow(c, p) { edge(this, c, p, COL[3], c => { c.fillStyle = '#16181D'; c.beginPath(); for (const [u, v] of [[-9, -5], [-4.5, -.5], [0, -7], [4.5, -.5], [9, -5], [7, 6], [-7, 6]]) c.lineTo(u, v); c.fill(); }); }
}

/* ---------- Ballon ----------
 * Un but par joueur, posé sur le bord du rond. Celui du meneur s'élargit, celui du dernier rétrécit.
 * 90 à 92 : les ballons du jeu ; 93 à 96 : la pluie ; 97 : le géant ; 98 : le ballon d'or. */
const PLAY = { geant: ['Le ballon géant', 1, 18], or: ['Le ballon d\'or', 3, 16], pluie: ['Pluie de ballons', 5, 14], tourne: ['Les buts tournent', 6, 15] };
const HALF = n => n < 4 ? .42 : n < 5 ? .36 : n < 6 ? .3 : .26, pitch = (n, seed) => { const R = 8 + n * .85; return new Fast({ R, sol: ground(seed, R, seatsOf(n, R * .55), FLAT, { mid: 2.6 }), acc: 38, v: 8.2, bump: .95, dash: 9, cool: 1.4 }); };
const goals = ids => { const n = ids.length; return n < 2 ? [0, 1, 2].map(i => ({ id: null, a: -Math.PI / 2 + i / 3 * TAU })) : ids.map((id, i) => ({ id, a: Math.PI / 2 + i * TAU / n })); }, balls = n => n > 4 ? 3 : n > 2 ? 2 : 1, ballOf = id => id === 97 ? { r: 1.55, m: 1.5, free: .22 } : { r: .68, m: .26, free: .3 }, worth = id => id > 96 ? 3 : 1;
/** De combien les buts ont tourné, le même calcul partout. */
const spin = (plan, t) => { const e = plan.find(e => e[0] === 'tourne'); return e ? clamp(t - e[1], 0, e[2] - e[1]) * .38 : 0; };
const wide = (hw, id, ids, sc) => { if (id === null) return hw; const v = ids.map(i => sc[i] ?? 0), m = sc[id] ?? 0; return id === chief(ids, sc, 3) ? hw * 1.4 : m === Math.min(...v) && Math.max(...v) > m + 2 ? hw * .7 : hw; };
const kick = (W, i, x, z) => W.add(90 + i, x, z, ballOf(90 + i));
export const ballon = solo({
  id: 'ballon', name: 'Ballon', secs: 90, rule: 'Pousse le ballon dans le but d\'un autre. Garde le tien.',
  how: 'Chacun a son but, de sa couleur, sur le bord du terrain. Le ballon part quand tu le touches, et l\'éclair donne une vraie frappe. Un but rapporte un point, deux contre le meneur ; contre ton camp, il en donne un à tous les autres. Le but du meneur s\'élargit, celui du dernier rétrécit. Le terrain change à chaque partie, et deux moments sont annoncés : un ballon géant ou un ballon d\'or à trois points, une pluie de ballons, ou des buts qui tournent. À la fin, tout compte double.',
  art: O(12, 12, 8.5, 'K') + O(9.500, 9.500, 2.6, 'P') + L('M1.800 5V19', 'R', 2.8) + L('M22.200 5V19', 'B', 2.8), demo: reel(() => ballon, { span: 10.5, seed: 3 }),
  server(s, k) {
    const n = s.ids.length, W = pitch(n, s.seed), G = goals(s.ids), hw = HALF(Math.max(3, n)), put = i => { if (i > 2 && !(W.now === 'pluie' && i < 7 || W.now === 'geant' && i === 7 || W.now === 'or' && i === 8)) return; const a = s.rng() * TAU, b = W.b.get(90 + i) ?? kick(W, i, 0, 0); Object.assign(b, { x: i > 2 ? Math.cos(a) * 2.5 : (i - (balls(n) - 1) / 2) * 2, z: i > 2 ? Math.sin(a) * 2.5 : 0, vx: Math.cos(a) * 4, vz: Math.sin(a) * 4, on: true, by: null }); s.all({ b: [b.id, r2(b.x), r2(b.z), 0] }); };
    const off = l => { for (const i of l) { const b = W.b.get(90 + i); if (b?.on) { b.on = false; s.all({ x: b.id, by: null, at: 0 }); } } }, pot = fair(s, k, W, { ev: PLAY, gifts: ['eclair', 'onde'], gap: 10, min: 3, push: 13, start(e) { if (e === 'geant') put(7); if (e === 'or') put(8); if (e === 'pluie') for (let i = 3; i < 7; i++) put(i); }, stop(e) { if (e === 'geant') off([7]); if (e === 'or') off([8]); if (e === 'pluie') off([3, 4, 5, 6]); } });
    return pot.judge({
      seat: (id, i) => seat(n, i, W.R * .55), init() { for (let i = 0; i < balls(n); i++) put(i); },
      tick(t) { const turned = spin(pot.plan, t); for (const b of W.l) { if (b.id < 90) continue; const d = Math.hypot(b.x, b.z), a = Math.atan2(b.z, b.x); if (d < W.R - b.r - .06) continue; const g = G.find(g => Math.abs(turn(g.a + turned, a)) < wide(hw, g.id, s.ids, s.score) && (g.id === null || s.alive().includes(g.id))); if (!g) continue; const by = b.by !== null && b.by !== g.id && b.by < 90 && s.alive().includes(b.by) ? b.by : null; const v = worth(b.id); let p = 0; if (by !== null) p = pot.pay(by, v, g.id); else if (g.id !== null) for (const i of s.alive()) if (i !== g.id) p = pot.pay(i, v); b.on = false; s.all({ x: b.id, by: null, at: 0, goal: g.id, sc: by, p }); s.after(1.3, () => put(b.id - 90)); } },
    });
  },
  client: (g, k) => new Pitch(g, k),
  bot(b, k) {
    const W = pitch(b.ids.length, b.seed), G = goals(b.ids), n = b.ids.length, E = ear(W, PLAY, b); let wait = 0; return pilot(b, k, W, (me, l, t) => {
      const S = spin(E.plan, t), B = l.filter(o => o.id >= 90).sort((x, y) => dist(me, x) - worth(x.id) * 2 - dist(me, y) + worth(y.id) * 2)[0]; if (!B) return [Math.atan2(-me.z, -me.x), 0]; const own = G.find(g => g.id === b.id), at = g => ({ x: Math.cos(g.a + S) * W.R, z: Math.sin(g.a + S) * W.R }), p = { x: B.x + B.vx * .2, z: B.z + B.vz * .2 }; let to = null, top = -1e9;
      for (const g of G) { if (g === own || g.id !== null && !b.foes().includes(g.id)) continue; const q = at(g), v = -dist(p, q) + Math.cos(turn(aim(me, p), aim(p, q))) * 5; if (v > top) { top = v; to = q; } } if (!to) return [aim(me, p), 0]; const a = aim(p, to), off = Math.abs(turn(aim(me, p), a)), home = own && at(own); if (home && dist(p, home) < 5 && off > 1.6) { const s = { x: lerp(home.x, p.x, .35), z: lerp(home.z, p.z, .35) }; return [aim(me, s), 0]; }
      if (off < .55) { const go = dist(me, p) < 3 && t > wait && b.rng() < b.level; if (go) wait = t + 2; return [aim(me, p), go]; } const side = Math.sign(turn(a, aim(p, me))) || 1, q = { x: p.x - Math.cos(a) * 1.7 + Math.cos(a + side * Math.PI / 2) * (off > 2 ? 1.7 : .2), z: p.z - Math.sin(a) * 1.7 + Math.sin(a + side * Math.PI / 2) * (off > 2 ? 1.7 : .2) }; return [aim(me, q), 0];
    }, { on(d) { E.hear(d); } });
  },
});
class Pitch extends Ring {
  constructor(g, k) { super(g, k, pitch(g.ids.length, g.seed), true); this.G = goals(g.ids); this.hw = HALF(Math.max(3, g.ids.length)); this.lit = {}; this.S = new Show(this, PLAY, k); this.S.push = 13; }
  body(id) { return id >= 90 ? ballOf(id) : {}; } born(b) { if (b.id < 90) this.S.born(b); else b.safe = 0; }
  hear(d, now) { this.S.hear(d, now); if (d.b?.[0] > 96) this.g.sfx('join', { vol: .7, rate: .8 }); }
  fell(b, d) {
    if (d.goal === undefined) { this.gone = this.gone.filter(e => e.id < 90); this.boom(b.x, .5, b.z, STEEL, 12, 5, .3); return; } const g = this.g, now = performance.now(); this.gone = this.gone.filter(e => e.id < 90); this.lit[d.goal] = now; this.boom(b.x, .5, b.z, d.sc !== null ? this.col(d.sc) : STEEL, 34, 8, .4); g.sfx('boom', { vol: .7 }); if (d.sc === g.id) { chord(3, 7, .9); g.buzz('heavy'); g.gain(d.p, g.W / 2, g.area.y + g.area.h * .34, { size: 46 }); } else if (d.goal === g.id) { g.sfx('lose', { vol: .5 }); g.buzz('fall'); g.fx.shake(14); g.fx.text(g.W / 2, g.area.y + g.area.h * .34, 'Encaissé', { size: 30, color: COL[1] }); }
  }
  ev(e) { if (e[0] === 'rim') this.g.sfx('hit', { vol: clamp(e[2] / 30, .1, .4), rate: 1.5 }); }
  draw(c, dt, t) {
    this.run(dt, t); const S = spin(this.S.plan, t), HW = {}; for (const o of this.G) HW[o.id] = wide(this.hw, o.id, this.g.ids, this.g.scores ?? {}); const w = this.view, { sc, W, g, R } = this, now = performance.now(); const B = W.l.filter(b => b.id >= 90).sort((a, b) => dist(w, a) - worth(a.id) * 2 - dist(w, b) + worth(b.id) * 2)[0]; this.shoot(lerp(w.x, B?.x ?? w.x, .3), lerp(w.z, B?.z ?? w.z, .3), 13.4, dt); const Gd = sc.ground; Gd.a = rgb(T.dark ? '#2A323A' : '#EDF1F4'); Gd.b = rgb(T.dark ? '#33404A' : '#D3DCE2');
    floor(sc, W, (x, z, r) => this.seen(x, z, r)); fence(sc, R, a => { const o = this.G.find(o => Math.abs(turn(o.a + S, a)) < HW[o.id] && !g.outs.includes(o.id)); return o ? [tint(o.id === null ? GOLD : this.col(o.id), .1), .1] : [stone(), .7]; });
    this.S.floor(sc); for (const o of this.G) { if (g.outs.includes(o.id)) continue; const hw = HW[o.id], A = o.a + S, col = o.id === null ? GOLD : this.col(o.id), f = Math.max(0, 1 - (now - (this.lit[o.id] ?? -1e6)) / 700); for (const e of [-1, 1]) { const a = A + e * hw; sc.put('cyl', Math.cos(a) * (R + .2), 0, Math.sin(a) * (R + .2), .42, 1.9, .42, col, { b: .1 }); } const m = 7, back = R + 1.1; for (let i = 0; i < m; i++) { const a = A + (i / (m - 1) - .5) * 2 * hw; sc.put('box', Math.cos(a) * back, 0, Math.sin(a) * back, .22, 1.25 + f * .8, 2 * hw * back / m * .8, tint(col, .25 + f * .5), { yaw: -a, b: .07 }); } sc.put('halo', Math.cos(A) * (R - .4), .03, Math.sin(A) * (R - .4), 4.4, .01, 4.4, col, { pat: 6, a: .35 + f * .5 }); }
    for (const b of W.l) { if (b.id >= 90) { const v = Math.hypot(b.vx, b.vz); b.sp = (b.sp ?? 0) + v * dt / b.r; if (v > .2) b.ax = [b.vz / v, -b.vx / v]; const q = tilt(b.ax?.[0] ?? 1, b.ax?.[1] ?? 0, b.sp), put = group(sc, b.x, b.r, b.z, q, b.r); const gold = b.id === 98; put('ball', 0, -1, 0, 2, 2, 2, gold ? GOLD : [.96, .96, .94], { b: 0, pat: gold ? 5 : 0 }); for (const [x, y, z] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) put('ball', x * .82, y * .82 - .2, z * .82, .58, .4, .58, DARK, { b: 0 }); if (v > 9) for (let i = 1; i < 4; i++) sc.put('ball', b.x - b.vx * i * .03, .25 + i * .06, b.z - b.vz * i * .03, .9 - i * .2, .9 - i * .2, .9 - i * .2, tint(b.by != null && b.by < 90 ? this.col(b.by) : WHITE, .3), { b: 0, a: .5 }); continue; } this.S.worn(sc, b); hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), { s: 1.35, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, squash: b.hot > 0 ? 1 : 0 }); this.name(b.id, b.x, 2.1, b.z); }
    this.shards(dt); this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; this.S.dots(c, x, y, r); c.lineWidth = 5; for (const o of this.G) { c.strokeStyle = o.id === null ? COL[3] : COL[SLOT[o.id]]; c.beginPath(); c.arc(x, y, r, o.a + S - HW[o.id], o.a + S + HW[o.id]); c.stroke(); } for (const b of W.l) if (b.id >= 90) { c.fillStyle = b.id === 98 ? COL[3] : T.ink; c.beginPath(); c.arc(x + b.x * q, y + b.z * q, b.id === 97 ? 6 : 3.2, 0, 7); c.fill(); } }); if (this.demo) return; this.S.top(c, t);
    const big = W.l.find(b => b.id > 96); if (big && this.me?.on && g.live()) edge(this, c, big, big.id === 98 ? COL[3] : COL[1], c => { c.fillStyle = big.id === 98 ? '#16181D' : '#fff'; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); });
  }
}

/* ---------- Chars ----------
 * La tourelle vise toute seule, les obus rebondissent une fois. */
const WAR = { rebonds: ['Obus en caoutchouc', 4, 14], triple: ['Triple tir pour tous', 6, 12], colosse: ['Le dernier est géant', 1, 16], caisses: ['Pluie de caisses', 3, 9] }, BIGHP = 9;
const war = (seed, n, k) => { const R = 11 + n * 1.25; return Object.assign(new Fast({ R, acc: 26 * k.fast, v: 5.6 * k.fast, bump: .25, walls: blocksOf(seed, R, 8 + n * 2, seatsOf(n, R * .7), { min: 1.8, max: 3.8, mid: 1.4, pillar: .25, far: 2.6 }), auto: true }), { press(b) { b.cd = (b.up === 2 && b.till > this.t ? .34 : .78) / k.fast; this.ev.push(['shot', b]); } }); };
const SHELL = 12.5, ALIVE = 1.6, HP = 4, eye = (W, me, l) => { let o = null, top = 14; for (const e of l) { if (e === me || e.id >= 90) continue; const d = dist(me, e); if (d < top && W.clear(me.x, me.z, e.x, e.z, .05)) { top = d; o = e; } } return o; };
const roll = (W, s, dt) => { s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; const m = Math.hypot(s.x, s.z), b = { x: s.x, z: s.z, vx: s.vx, vz: s.vz, r: .16, free: 1 }; let hit = false; if (m > W.R - .1) { const x = s.x / m, z = s.z / m, v = s.vx * x + s.vz * z; s.x = x * (W.R - .12); s.z = z * (W.R - .12); if (v > 0) { s.vx -= 2 * v * x; s.vz -= 2 * v * z; hit = true; } } else for (const w of W.walls) { const vx = b.vx, vz = b.vz; W.wall(b, w); if (vx !== b.vx || vz !== b.vz) { const k = SHELL / (Math.hypot(b.vx, b.vz) || 1); s.x = b.x; s.z = b.z; s.vx = b.vx * k; s.vz = b.vz * k; hit = true; break; } } if (hit) { W.ev.length = Math.min(W.ev.length, 40); s.n++; } return hit; };
const BONUS = [[1, 'Réparé'], [6, 'Triple tir'], [3, 'Tir rapide'], [2, 'Bouclier']];
const char = {
  id: 'chars', name: 'Chars', arena: true, referee: true, cat: 'arenes', how: 'Un pouce conduit, l\'autre tire. La tourelle vise d\'elle-même l\'ennemi le plus proche qu\'elle voit, et les obus rebondissent une fois sur les murs. Quatre coups et tu sautes ; toucher le meneur, qui porte la couronne, compte double. Les caisses réparent, triplent le tir ou protègent. Deux moments sont annoncés : des obus en caoutchouc qui rebondissent partout, le triple tir pour tous, le dernier changé en char géant, ou une pluie de caisses. À la fin, tout compte double.',
  art: Q(3, 10, 14, 'R', 2.5) + L('M10 12L20.500 4.500', 'K', 3.2) + O(10, 13, 4, 'Y') + L('M4 21.500H16', 'K', 2.6),
  server(s, k) {
    const W = war(s.seed, s.ids.length, k), S = [], box = new Map(); let no = 0, bid = 0, next = 6;
    const lay = () => { const [x, z] = W.spot(s.rng, 1.4), q = s.rng.int(4); box.set(++bid, { x, z, q }); s.all({ g: [bid, +x.toFixed(2), +z.toFixed(2), q] }); };
    const pot = fair(s, k, W, { ev: WAR, start(e) { if (e === 'caisses') for (let i = 0; i < 4 + s.ids.length; i++) s.after(i * .35, lay); if (e === 'colosse') { const v = W.l.filter(b => b.id < 90), b = pot.last() ?? (k.one && v.length > 1 ? v.sort((x, y) => (s.score[x.id] ?? 0) - (s.score[y.id] ?? 0))[0] : null); if (b) { b.hp = BIGHP; b.big = 1; b.r = 1.15; s.all({ co: b.id }); } } }, stop(e) { if (e === 'colosse') for (const b of W.l) if (b.big) { b.big = 0; b.r = .82; b.hp = Math.min(b.hp, HP); s.all({ co: -1 }); } } });
    const J = pot.judge({
      seat: (id, _, i) => seat(s.ids.length, i, W.R * .7), fresh: () => ({ hp: HP, up: 0, till: 0, r: .82, big: 0 }), more: b => [b.hp, b.till > W.t ? b.up : 0, b.big ? 1 : 0], dead(id, by) { if (by !== null && by !== id) s.all({ kp: [by, pot.pay(by, 3, id)] }); },
      ev(e) { if (e[0] !== 'shot') return; const b = e[1], o = eye(W, b, W.l), a = o ? aim(b, o) : b.dir, l = b.up === 1 && b.till > W.t || W.now === 'triple' ? [-.2, 0, .2] : [0], far = b.big ? 1.45 : 1.05; b.safe = 0; for (const q of l) { const u = a + q, x = b.x + Math.cos(u) * far, z = b.z + Math.sin(u) * far; S.push({ id: ++no, w: b.id, x, z, vx: Math.cos(u) * SHELL, vz: Math.sin(u) * SHELL, t: 0, n: 0, m: W.now === 'rebonds' ? 5 : 1 }); s.all({ f: [no, b.id, +x.toFixed(2), +z.toFixed(2), +u.toFixed(3)], t: Math.round(s.now()) }); } b.vx -= Math.cos(a) * 1.6; b.vz -= Math.sin(a) * 1.6; },
      tick(t, dt) {
        for (let i = S.length - 1; i >= 0; i--) { const e = S[i]; let off = false; for (let j = 0; j < 2 && !off; j++) { roll(W, e, dt / 2); if (e.n > e.m || e.t > ALIVE * (e.m > 1 ? 2 : 1)) off = true; else for (const b of W.l) if (Math.hypot(b.x - e.x, b.z - e.z) < b.r + .16 && (b.id !== e.w || e.n) && b.safe < W.t) { off = true; if (b.up === 3 && b.till > W.t) { b.till = 0; s.all({ h: b.id, n: e.id, hp: b.hp, sh: 1 }); break; } b.hp--; b.vx += e.vx * (b.big ? .08 : .22); b.vz += e.vz * (b.big ? .08 : .22); s.all({ h: b.id, n: e.id, hp: b.hp, by: e.w, p: e.w !== b.id ? pot.pay(e.w, 1, b.id) : 0 }); if (b.hp < 1) J.kill(b.id, e.w === b.id ? null : e.w); break; } } if (off) { S.splice(i, 1); s.all({ z: e.id }); } } W.ev.length = 0;
        if (t > next && box.size < 2 + s.ids.length / 2) { next = t + 5; lay(); }
        for (const b of W.l) for (const [i, o] of box) if (Math.hypot(b.x - o.x, b.z - o.z) < b.r + .55) { box.delete(i); if (o.q === 0) b.hp = Math.max(b.hp, HP); else { b.up = o.q; b.till = W.t + (o.q === 3 ? 12 : 8); } s.all({ u: i, w: b.id, q: o.q, hp: b.hp }); }
      },
    }); return J;
  },
  client: (g, k) => new Tanks(g, k),
  bot(b, k) {
    const W = war(b.seed, b.ids.length, k), box = new Map(), E = ear(W, WAR, b); let way = null, till = 0; return pilot(b, k, W, (me, l, t) => {
      const o = eye(W, me, l), near = l.sort((x, y) => dist(me, x) - dist(me, y))[0], shoot = !!o && b.rng() < .35 + b.level * .6; if (t > till || !way || dist(me, way) < 1) { till = t + 1 + b.rng() * 1.4; way = null; let best = 9; for (const e of box.values()) { const d = dist(me, e); if (d < best) { best = d; way = e; } } if (!way && near) { const a = aim(near, me) + (b.rng() - .5) * 2.2, r = 4.5 + b.rng() * 3; let x = near.x + Math.cos(a) * r, z = near.z + Math.sin(a) * r; const d = Math.hypot(x, z); if (d > W.R - 1.5) { x *= (W.R - 1.5) / d; z *= (W.R - 1.5) / d; } way = { x, z }; } way ??= { x: 0, z: 0 }; } return [aim(me, way), shoot];
    }, { on(d) { E.hear(d); if (d.g) box.set(d.g[0], { x: d.g[1], z: d.g[2] }); if (d.u) box.delete(d.u); } });
  },
};
export const chars = kinds({ ...char, demo: reel(() => chars[0], { span: 8, seed: 9 }) }, ['Conduis d\'un pouce, tire de l\'autre. Les obus rebondissent une fois.', 'Trois vies, et le terrain rétrécit. Sans vie, détruis un char pour lui prendre la sienne.', 'Chars et tirs accélérés, une minute seulement.']); chars[1].secs = 90;
class Tanks extends Ring {
  constructor(g, k) { super(g, k, war(g.seed, g.ids.length, k), true); this.S = new Map(); this.box = new Map(); this.th.icon = 'shot'; this.K = new Show(this, WAR, k); }
  dim(b) { return super.dim(b) * (b.rev ? .72 : 1); }
  body() { return { r: .82, hp: HP, up: 0, tur: 0 }; } born(b) { this.K.born(b); b.hp = HP; b.up = 0; b.big = 0; b.r = .82; b.tur = b.dir; } more(b, [hp, up, big]) { b.big = big; b.r = big ? 1.15 : .82; b.hp = hp; b.up = up; b.till = up ? this.W.t + .3 : 0; }
  hear(d, now) {
    const { g, W } = this; this.K.hear(d, now); if (d.kp && d.kp[0] === g.id && d.kp[1]) { chord(3, 6, .9); g.gain(d.kp[1], g.W / 2, g.area.y + g.area.h * .34, { size: 42 }); } if (d.co >= 0) { const b = W.b.get(d.co); if (b) this.boom(b.x, .8, b.z, this.col(d.co), 20, 7, .36); g.sfx('join', { vol: .8, rate: .6 }); if (d.co === g.id) { g.buzz('heavy'); this.K.pop('Tu es géant', COL[1], 30); } else if (g.live()) this.K.pop(`${g.name(d.co)} est géant`, g.color(d.co), 24); }
    if (d.f) { const [n, w, x, z, a] = d.f, e = { w, x, z, vx: Math.cos(a) * SHELL, vz: Math.sin(a) * SHELL, t: 0, n: 0, m: W.now === 'rebonds' ? 5 : 1 }; this.S.set(n, e); const late = clamp((g.now() - d.t) / 1000, 0, .15); roll(W, e, late); const b = W.b.get(w); if (b) { b.tur = a; b.shot = now; } g.sfx('pop', { vol: w === g.id ? .7 : .3, rate: .8 }); if (w === g.id) g.buzz('click'); this.boom(x, .7, z, [1, .85, .45], 3, 3, .18); }
    if (d.z) { const e = this.S.get(d.z); if (e) { this.S.delete(d.z); this.boom(e.x, .6, e.z, STEEL, 4, 3, .16); } }
    if (d.h !== undefined) { const b = W.b.get(d.h), e = this.S.get(d.n); this.S.delete(d.n); b.hp = d.hp; b.ouch = now; this.boom(b.x, .7, b.z, d.sh ? rgb(COL[2]) : this.col(d.h), 9, 5, .24); if (d.h === g.id) { g.sfx('hit'); g.buzz('heavy'); g.fx.shake(10); } else if (d.by === g.id) { g.sfx('hit', { vol: .7, rate: 1.3 }); g.buzz('tick'); const p = this.sc.vp && this.sc.spot(b.x, 1.6, b.z); if (p && d.hp > 0 && d.p) g.gain(d.p, p.x, p.y, { size: 24 }); } else g.sfx('hit', { vol: .25 }); }
    if (d.g) { const [i, x, z, q] = d.g; this.box.set(i, { x, z, q, t: now }); g.sfx('drop', { vol: .3 }); } if (d.u) { const o = this.box.get(d.u); this.box.delete(d.u); if (d.w === g.id) { chord(2, 5, .7); g.buzz('click'); g.fx.text(g.W / 2, g.area.y + g.area.h * .32, BONUS[d.q][1], { size: 26, color: COL[BONUS[d.q][0]] }); } if (o) this.boom(o.x, .5, o.z, rgb(COL[BONUS[o.q][0]]), 9, 4, .22); }
  }
  fell(b, d) { this.boom(b.x, .6, b.z, this.col(b.id), 26, 8, .42); this.boom(b.x, .6, b.z, DARK, 12, 6, .36); this.gone.length = 0; }
  tank(b, now) {
    const { sc } = this, c = pale(b, this.col(b.id)), a = this.dim(b), o = { a }, Z = b.sz = lerp(b.sz ?? 1, b.big ? 1.42 : 1, .12), hurt = now - (b.ouch ?? 0) < 90, H = hurt ? WHITE : c, put = craft(sc, b.x, 0, b.z, b.dir, Z); for (const d of [-.62, .62]) { put('box', 0, 0, d, 1.74, .46, .38, DARK, { b: .14, ...o }); for (let i = -1; i < 2; i++) put('box', ((i * .55 + this.W.t * Math.hypot(b.vx, b.vz) * .9) % .55 + .55) % .55 + i * .55 - .27, .4, d, .1, .1, .4, STEEL, { b: .02, ...o }); } put('box', 0, .16, 0, 1.52, .44, .92, H, { b: .1, ...o }); put('box', -.62, .5, 0, .24, .2, .6, tint(c, -.3), { b: .04, ...o });
    const kick = Math.max(0, 1 - (now - (b.shot ?? 0)) / 140) * .22, tur = craft(sc, b.x, 0, b.z, b.tur ?? b.dir, Z); tur('cyl', 0, .56, 0, .86, .36, .86, tint(H, .28), { b: .08, ...o }); tur('box', .72 - kick, .64, 0, .86, .2, .2, DARK, { b: .05, ...o }); tur('box', 1.12 - kick, .6, 0, .2, .28, .28, DARK, { b: .05, ...o }); if (b.up === 1) for (const d of [-.26, .26]) tur('box', .6 - kick, .66, d, .62, .15, .15, DARK, { b: .04, ...o }); if (b.up === 3) sc.put('halo', b.x, .04, b.z, 3.8, .01, 3.8, rgb(COL[2]), { pat: 6, a: .9 });
  }
  draw(c, dt, t) {
    this.run(dt, t); this.K.floor(this.sc); const w = this.view, { sc, W, g } = this, now = performance.now(); this.shoot(w.x, w.z, 12.6, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); for (const e of W.walls) if (Math.hypot(e.x, e.z) < this.R && this.seen(e.x, e.z, 3)) drawWall(sc, e);
    for (const [i, e] of this.S) { if (roll(W, e, Math.min(.05, dt))) { this.boom(e.x, .6, e.z, [1, .85, .45], 3, 3, .14); g.sfx('tick', { vol: .25 }); } if (e.t > ALIVE * (e.m > 1 ? 2 : 1) + .2 || e.n > e.m) { this.S.delete(i); continue; } const col = this.col(e.w); sc.put('ball', e.x, .5, e.z, .42, .42, .42, e.m > 1 ? rgb(COL[4]) : tint(col, .35), { b: 0, pat: 5 }); for (let j = 1; j < 4; j++) sc.put('ball', e.x - e.vx * j * .016, .54, e.z - e.vz * j * .016, .34 - j * .07, .34 - j * .07, .34 - j * .07, tint(col, .5), { b: 0, pat: 5 }); }
    for (const [, o] of this.box) { const k = Math.min(1, (now - o.t) / 260), y = (1 - k) * 5 + Math.sin(now / 350 + o.x) * .08 + .12, col = rgb(COL[BONUS[o.q][0]]); sc.put('box', o.x, y, o.z, .92, .92, .92, col, { b: .14, yaw: now / 900 }); sc.put('box', o.x, y + .34, o.z, .98, .22, .98, tint(col, .6), { b: .05, yaw: now / 900 }); sc.put('halo', o.x, .03, o.z, 2.6, .01, 2.6, col, { pat: 6, a: .6 }); }
    for (const b of W.l) { const o = eye(W, b, W.l); b.tur ??= b.dir; if (now - (b.shot ?? 0) > 160) b.tur += turn(b.tur, o ? aim(b, o) : b.dir) * Math.min(1, dt * 10); this.tank(b, now); this.name(b.id, b.x, 1.9, b.z); } this.shards(dt); this.end(c); if (this.demo) return; this.K.top(c, t);
    for (const b of W.l) { const p = sc.spot(b.x, 0, b.z + (b.big ? 1.9 : 1.35)); if (b.big) { c.fillStyle = T.line; c.fillRect(p.x - 32, p.y, 64, 5); c.fillStyle = this.g.color(b.id); c.fillRect(p.x - 32, p.y, 64 * clamp(b.hp / BIGHP, 0, 1), 5); continue; } for (let i = 0; i < HP; i++) { c.fillStyle = i < b.hp ? this.g.color(b.id) : T.line; c.fillRect(p.x - 21 + i * 11, p.y, 9, 4.5); } }
  }
}
