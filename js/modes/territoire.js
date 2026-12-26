import { T, SLOT } from '../core/theme.js';
import { clamp, lerp, ease, rng, mix, sac } from '../core/util.js';
import { rgb } from '../core/gl.js';
import { chord } from '../core/audio.js';
import { Arena, Ghost, kinds, radius, seat, turn, TAU, PAL, tint } from './arena.js';

/* ---------- Territoire ----------
 * On sort de chez soi en laissant une traînée ; de retour, tout ce qu'elle entoure est à soi. L'hôte tient la carte. */
const CELL = .4, SPEED = 5.5, TOP = .74, REST = 212, BASE = 1.75, SAFE = 1600, VOID = 255, field = n => 12 + n * 1.9;
/** Voisinage en disque, trois cases de rayon. */
const NEAR = []; for (let w = -3; w < 4; w++) for (let u = -3; u < 4; u++) if ((u || w) && u * u + w * w < 10.5) NEAR.push([u, w]);
/** Les rochers du terrain, loin des départs : rien, un gros au centre, une couronne, une allée. Chaque partie a les siens. */
const REEFS = [[], [[0, 0, .16]], [[0, .44, .085, 3]], [[0, .46, .07, 5]], [[0, 0, .1], [0, .46, .07, 4]], [[0, .3, .08, 2], [1.57, .5, .1, 2]], [[0, .24, .08, 3], [.5, .8, .07, 3]], [[0, .78, .1, 4]]];
const reefs = (seed, n) => { const R = field(n), l = [], turn0 = rng(mix(seed, 5100))() * TAU, homes = Array.from({ length: n }, (_, i) => seat(n, i, R * .6)); for (const [a, d, q, m = 1] of sac(seed, REEFS, 1)[0]) for (let i = 0; i < m; i++) { const w = turn0 + a + i / m * TAU, e = { x: Math.cos(w) * d * R, z: Math.sin(w) * d * R, r: q * R }; if (homes.every(([x, z]) => Math.hypot(x - e.x, z - e.z) > e.r + BASE + .8)) l.push(e); } return l; };
export class Land {
  constructor(R, rocks = []) { this.rocks = rocks; this.n = Math.ceil(R / CELL) * 2 + 6; this.a = new Uint8Array(this.n ** 2); this.R = 1e9; this.clip(R); for (let i = 0; i < this.a.length; i++) if (rocks.some(e => Math.hypot(this.x(i) - e.x, this.z(i) - e.z) < e.r)) this.a[i] = VOID; this.total = this.a.reduce((k, v) => k + (v !== VOID), 0); }
  at(x, z) { const n = this.n, i = Math.floor(x / CELL + n / 2), j = Math.floor(z / CELL + n / 2); return i < 0 || j < 0 || i >= n || j >= n ? 0 : j * n + i; }
  who(x, z) { return this.a[this.at(x, z)]; }
  x(i) { return (i % this.n - this.n / 2 + .5) * CELL; }
  z(i) { return ((i / this.n | 0) - this.n / 2 + .5) * CELL; }
  clip(R) { if (R >= this.R) return; this.R = R; for (let i = 0; i < this.a.length; i++) if (this.a[i] !== VOID && Math.hypot(this.x(i), this.z(i)) > R) this.a[i] = VOID; }
  disc(x, z, r, v, l = []) {
    const k = Math.ceil(r / CELL) + 1, n = this.n, c = this.at(x, z), I = c % n, J = c / n | 0;
    for (let j = Math.max(0, J - k); j <= Math.min(n - 1, J + k); j++) for (let i = Math.max(0, I - k); i <= Math.min(n - 1, I + k); i++) { const q = j * n + i; if (this.a[q] !== v && this.a[q] !== VOID && Math.hypot(this.x(q) - x, this.z(q) - z) <= r) { this.a[q] = v; l.push(q); } }
    return l;
  }
  /** La traînée est posée, puis tout ce que le bord n'atteint plus est pris. */
  claim(v, path) {
    const l = [], n = this.n, a = this.a, N = a.length;
    for (let i = 0; i < path.length; i++) { const [x, z] = path[i], [X, Z] = path[i + 1] ?? path[i], m = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / .25)); for (let j = 0; j < m; j++) this.disc(lerp(x, X, j / m), lerp(z, Z, j / m), .36, v, l); }
    const seen = new Uint8Array(N), q = [0], go = d => { if (!seen[d] && a[d] !== v) { seen[d] = 1; q.push(d); } }; seen[0] = 1;
    while (q.length) { const c = q.pop(), x = c % n; if (x) go(c - 1); if (x < n - 1) go(c + 1); if (c >= n) go(c - n); if (c < N - n) go(c + n); }
    for (let i = 0; i < N; i++) if (!seen[i] && a[i] !== v && a[i] !== VOID) { a[i] = v; l.push(i); }
    return this.round(v, l);
  }
  /** Les creux se comblent : une case dont le voisinage est en majorité à v passe à v. */
  round(v, l) {
    const n = this.n, a = this.a; let x0 = n, x1 = 0, z0 = n, z1 = 0; for (const i of l) { const x = i % n, z = i / n | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    x0 = Math.max(3, x0 - 4); z0 = Math.max(3, z0 - 4); x1 = Math.min(n - 4, x1 + 4); z1 = Math.min(n - 4, z1 + 4);
    for (let k = 0; k < 3; k++) { const add = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = z * n + x; if (a[i] === v || a[i] === VOID) continue; let c = 0; for (const [u, w] of NEAR) c += a[i + w * n + u] === v; if (c >= 20) add.push(i); } if (!add.length) break; for (const i of add) { a[i] = v; l.push(i); } }
    return l;
  }
  count() { const c = {}; for (const v of this.a) if (v && v !== VOID) c[v - 1] = (c[v - 1] ?? 0) + 1; return c; }
  /** Case la plus proche tenue par v, et sa distance. */
  near(x, z, v) { let b = -1, top = 1e9; for (let i = 0; i < this.a.length; i++) if (this.a[i] === v) { const d = (this.x(i) - x) ** 2 + (this.z(i) - z) ** 2; if (d < top) { top = d; b = i; } } return b < 0 ? null : [this.x(b), this.z(b), Math.sqrt(top)]; }
  /** Le terrain d'un joueur tombé passe à celui qui l'a eu. */
  fall(id, heir) { const l = []; for (let i = 0; i < this.a.length; i++) if (this.a[i] === id + 1) { l.push(i); this.a[i] = heir; } return l; }
}
// Listes de cases en plages : [écart, longueur, …]
const runs = l => { l.sort((a, b) => a - b); const o = []; let end = 0; for (let i = 0; i < l.length;) { let k = 1; while (l[i + k] === l[i] + k) k++; o.push(l[i] - end, k); end = l[i] + k; i += k; } return o; };
const cells = (r, f) => { let p = 0; for (let i = 0; i < r.length; i += 2) { p += r[i]; for (let k = 0; k < r[i + 1]; k++) f(p++); } };
const pack = a => { const o = []; for (let i = 0; i < a.length;) { let k = 1; while (i + k < a.length && a[i + k] === a[i]) k++; o.push(a[i], k); i += k; } return o; };
const unpack = (o, f) => { let p = 0; for (let i = 0; i < o.length; i += 2) for (let k = 0; k < o[i + 1]; k++) f(p++, o[i]); };
const gap = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, k = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(ax + dx * k - px, az + dz * k - pz); };
const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
const cross = (a, b, c, d) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
function step(o, want, k, R, dt, rocks) {
  if (want !== null) { const d = turn(o.a, want); o.a += Math.sign(d) * Math.min(Math.abs(d), dt * 6.4 * k.fast); }
  const v = SPEED * k.fast * dt; o.x += Math.cos(o.a) * v; o.z += Math.sin(o.a) * v; const d = Math.hypot(o.x, o.z), m = R - .55; if (d > m) { o.x *= m / d; o.z *= m / d; }
  for (const e of rocks) { const dx = o.x - e.x, dz = o.z - e.z, q = Math.hypot(dx, dz) || .01, w = e.r + .5; if (q < w) { const s = Math.sign(Math.cos(o.a) * -dz + Math.sin(o.a) * dx) || 1, X = dx / q, Z = dz / q; o.x = e.x + X * w - Z * s * v * .7; o.z = e.z + Z * w + X * s * v * .7; } }
}

const base = {
  id: 'territoire', name: 'Territoire', arena: true, referee: true, unit: '%',
  server(s, k) {
    const R0 = field(s.ids.length), L = new Land(R0, reefs(s.seed, s.ids.length)), S = {}, spot = s.rng.shuffle([...s.ids]); let full = 0, dirty = true; for (const i of s.ids) S[i] = { on: false, trail: [], x: 0, z: 0, safe: 0 };
    const rank = () => { dirty = false; const n = L.count(); for (const i of s.ids) if (S[i].on || !k.one) s.set(i, Math.round((n[i] ?? 0) / L.total * 1000) / 10); return n; };
    const birth = (id, first) => {
      const R = radius(k, R0, s.t()); let [x, z, a] = seat(s.ids.length, spot.indexOf(id), R0 * .6);
      if (!first) { let top = -1e9; for (let i = 0; i < 40; i++) { const b = s.rng() * TAU, d = Math.sqrt(s.rng()) * (R - 3), X = Math.cos(b) * d, Z = Math.sin(b) * d, q = (L.rocks.some(e => Math.hypot(e.x - X, e.z - Z) < e.r + BASE) ? -99 : 0) + (L.who(X, Z) ? -6 : 0) + Math.min(9, ...s.ids.filter(o => S[o].on).map(o => Math.hypot(S[o].x - X, S[o].z - Z))); if (q > top) { top = q; x = X; z = Z; } } a = Math.atan2(-z, -x); }
      Object.assign(S[id], { on: true, x, z, trail: [], safe: (first ? s.at : s.now()) + SAFE }); const l = L.disc(x, z, BASE, id + 1); s.all({ b: [id, +x.toFixed(2), +z.toFixed(2), +a.toFixed(2)], r: runs(l), t: first ? s.at : s.now() }); dirty = true;
    };
    const die = (id, by) => {
      const o = S[id]; if (!o.on) return; o.on = false; o.trail = []; const heir = by !== null && by !== id && S[by].on ? by : null; L.fall(id, heir === null ? 0 : heir + 1);
      s.all({ x: id, by, h: heir, at: s.now() + 2300 }); if (k.one) s.out(id); else s.after(2.3, () => s.alive().includes(id) && birth(id)); rank();
    };
    const poor = by => { const n = rank(); for (const i of s.ids) if (S[i].on && !n[i]) die(i, by); };
    return {
      init() { for (const i of s.ids) birth(i, true); rank(); }, lost: id => S[id].on && die(id, null),
      on(id, d) {
        const o = S[id]; if (!d.p || !o.on) return; const [, x, z] = d.p, now = s.now(), A = [o.x, o.z], B = [x, z]; s.all({ p: d.p, w: id }); o.x = x; o.z = z;
        for (const j of s.ids) { const f = S[j]; if (j === id || !f.on || now < f.safe) continue; for (let i = f.trail.length - 1; i > 0; i--) { const P = f.trail[i], Q = f.trail[i - 1]; if (gap(x, z, ...P, ...Q) < .5 || cross(A, B, P, Q)) { die(j, id); break; } } }
        if (L.who(x, z) !== id + 1) { if (!o.trail.length) o.trail.push(A); o.trail.push(B); return; }
        if (!o.trail.length) return; o.trail.push(B); const l = L.claim(id + 1, o.trail); o.trail = []; s.all({ c: id, r: runs(l), n: l.length }); poor(id);
      },
      tick(t) {
        const R = radius(k, R0, t); if (R < L.R - CELL * .6) { L.clip(R); s.all({ R }); poor(null); }
        if (dirty) rank(); if (t > full + 4) { full = t; s.all({ L: pack(L.a) }); }
      },
    };
  },
  client: (g, k) => new Paper(g, k),
  bot(b, k) {
    const R0 = field(b.ids.length), L = new Land(R0, reefs(b.seed, b.ids.length)), O = {}, my = b.id + 1; for (const i of b.ids) O[i] = { on: false, x: 0, z: 0, a: 0, trail: [] };
    const me = O[b.id], far = (o, x, z) => Math.hypot(o.x - x, o.z - z); let old = 0, think = 0, said = 0, want = null, plan = [], wait = 0;
    const loop = (R, foe) => { // une sortie : un point dehors, puis un virage avant de rentrer
      let best = null, v = -1e9; for (let i = 0; i < 18; i++) { const a = b.rng() * TAU, d = 2.5 + b.rng() * (3.5 + b.level * 4), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d; if (Math.hypot(x, z) > R - 1) continue; const o = L.who(x, z), w = (o === VOID ? -30 : o === my ? -8 : o ? 3 : 1) - d * .12 + Math.min(5, ...foe.map(f => far(f, x, z))) * .5 + b.rng() * 2; if (w > v) { v = w; best = [x, z, a]; } }
      if (!best) return []; const d = 2.4 + b.rng() * (2 + b.level * 3), a = best[2] + (b.rng() < .5 ? 1 : -1) * 1.75; return [[best[0], best[1]], [best[0] + Math.cos(a) * d, best[1] + Math.sin(a) * d]].filter(q => Math.hypot(...q) < R - .7);
    };
    return {
      on(_, d) {
        if (d.R) L.clip(d.R); if (d.L) unpack(d.L, (i, v) => { L.a[i] = v; }); if (d.c !== undefined) { cells(d.r, i => { L.a[i] = d.c + 1; }); O[d.c].trail = []; if (d.c === b.id) plan = []; }
        if (d.p && d.w !== b.id) { const o = O[d.w]; o.x = d.p[1]; o.z = d.p[2]; if (L.who(o.x, o.z) === d.w + 1) o.trail = []; else o.trail.push([o.x, o.z]); }
        if (d.b) { const [i, x, z, a] = d.b; cells(d.r, c => { L.a[c] = i + 1; }); Object.assign(O[i], { on: true, x, z, a, trail: [] }); if (i === b.id) { want = a; plan = []; wait = d.t; } }
        if (d.x !== undefined) { O[d.x].on = false; O[d.x].trail = []; L.fall(d.x, d.h === null ? 0 : d.h + 1); }
      },
      tick(t) {
        const now = b.now(), dt = Math.min(.1, old ? (now - old) / 1000 : 0); old = now; if (!b.live() || !me.on || now < wait) return;
        const R = radius(k, R0, t), home = L.who(me.x, me.z) === my, foe = b.ids.filter(i => i !== b.id && O[i].on).map(i => O[i]);
        if (now > think) {
          think = now + 90 + (1 - b.level) * 160; const go = (x, z) => { want = Math.atan2(z - me.z, x - me.x); }; let hunt = null, top = 3 + b.level * 6;
          if (b.level > .3) for (const f of foe) for (let i = 0; i < f.trail.length - 2; i += 2) { const d = far(me, ...f.trail[i]); if (d < top) { top = d; hunt = f.trail[i]; } }
          const back = home ? null : L.near(me.x, me.z, my), risk = home ? 99 : Math.min(99, ...foe.map(f => Math.min(far(f, me.x, me.z), ...me.trail.filter((_, i) => i % 3 === 0).map(q => far(f, ...q)))));
          if (back && (risk < back[2] * (.55 + b.level * .6) + .8 || me.trail.length > 46 + b.level * 60)) { plan = []; go(back[0], back[1]); }
          else if (hunt && (home || top < (back?.[2] ?? 9) + 2)) go(...hunt);
          else { while (plan.length && far(me, ...plan[0]) < .9) plan.shift(); if (!plan.length && home) plan = loop(R, foe); if (plan.length) go(...plan[0]); else if (back) go(back[0], back[1]); }
        }
        step(me, want, k, R, dt, L.rocks); if (now - said > 75) { said = now; if (L.who(me.x, me.z) === my) me.trail = []; else me.trail.push([me.x, me.z]); b.send({ p: [Math.round(now), +me.x.toFixed(2), +me.z.toFixed(2), +me.a.toFixed(2)] }); }
      },
    };
  },
};
export const territoire = kinds(base, ['Sors, fais une boucle, rentre : elle est à toi. Coupe la traînée d\'un autre et prends tout son terrain.', 'Une seule vie, et la carte rétrécit. Le dernier debout gagne.', 'Tout va plus vite, une minute pour prendre le plus de terrain.']);

class Paper extends Arena {
  constructor(g, k) {
    super(g, k, field(g.ids.length)); this.L = new Land(this.R0, reefs(g.seed, g.ids.length)); const n = this.L.a.length; this.px = new Uint8Array(n * 2); this.pop = new Float64Array(n); this.low = new Uint8Array(n); this.hot = new Set(); this.dirty = true;
    this.S = Object.fromEntries(g.ids.map(i => [i, { on: false, trail: [], gh: new Ghost(), x: 0, z: 0, a: 0, y: 0, safe: 0 }])); Object.assign(this.sc.ground, { mode: 2, top: TOP, cell: CELL, pal: PAL.slice(0, 8) });
  }
  /** Une case change de main : elle monte, ou s'enfonce si elle n'est plus à personne. */
  mark(i, wait = 0) { this.low[i] = this.px[i * 2 + 1]; this.pop[i] = performance.now() + wait; this.hot.add(i); }
  wave(l, x, z) { for (const i of l) this.mark(i, Math.min(520, Math.hypot(this.L.x(i) - x, this.L.z(i) - z) * 46)); }
  rise() {
    if (!this.hot.size) return; const now = performance.now(), px = this.px; this.dirty = true;
    for (const i of this.hot) {
      const k = (now - this.pop[i]) / 340, v = this.L.a[i]; if (k < 0) continue;
      if (v && v !== VOID) { const c = SLOT[v - 1]; if (px[i * 2] !== c) { px[i * 2] = c; this.low[i] = Math.min(this.low[i], 90); } px[i * 2 + 1] = clamp(lerp(this.low[i], REST, ease.back(Math.min(1, k))), 1, 255); }
      else { px[i * 2 + 1] = this.low[i] * (1 - Math.min(1, k)); if (k >= 1) px[i * 2] = 0; }
      if (k >= 1) this.hot.delete(i);
    }
  }
  high(x, z) { return this.px[this.L.at(x, z) * 2 + 1] / 255 * TOP; }
  on(_, d) {
    const g = this.g, now = performance.now(), L = this.L;
    if (d.p && d.w !== g.id) { const o = this.S[d.w], [t, x, z, a] = d.p; o.gh.add(t, x, z, a); if (L.who(x, z) !== d.w + 1 || o.trail.length) o.trail.push([x, z, t]); }
    if (d.R) L.clip(d.R); if (d.L) unpack(d.L, (i, v) => { if (L.a[i] !== v) { L.a[i] = v; this.mark(i); } });
    if (d.c !== undefined) {
      const o = this.S[d.c], l = []; cells(d.r, i => { l.push(i); L.a[i] = d.c + 1; }); this.wave(l, o.x, o.z); o.trail = []; const pc = d.n / L.total * 100;
      if (d.c === g.id && pc > .15) {
        chord(Math.min(6, pc | 0), clamp(Math.round(2 + pc / 2), 2, 8), .8); g.sfx('splash', { vol: clamp(pc / 8, .25, 1) }); g.buzz(pc > 3 ? 'heavy' : 'click'); if (pc > 6) g.fx.shake(Math.min(14, pc));
        if (this.sc.vp) { const p = this.sc.spot(o.x, 1.6, o.z); g.fx.text(p.x, p.y - 24, '+' + pc.toFixed(pc < 9.95 ? 1 : 0).replace('.', ',') + ' %', { size: clamp(20 + pc * 1.6, 22, 50) }); }
      }
    }
    if (d.b) { const [i, x, z, a] = d.b, o = this.S[i], l = []; cells(d.r, c => { l.push(c); L.a[c] = i + 1; }); this.wave(l, x, z); Object.assign(o, { on: true, x, z, a, trail: [], safe: d.t + SAFE, born: now }); o.gh.jump(d.t, x, z, a); if (i === g.id) { this.th.a = a; this.by = null; this.cam = null; } }
    if (d.x !== undefined) {
      const o = this.S[d.x]; this.wave(L.fall(d.x, d.h === null ? 0 : d.h + 1), o.x, o.z); for (const [i, q] of o.trail.entries()) if (i % 2) this.boom(q[0], .2, q[1], this.col(d.x), 2, 3, .28); this.boom(o.x, .5, o.z, this.col(d.x), 26, 7, .4); o.on = false; o.trail = [];
      if (d.x === g.id) { this.by = d.by; this.wait = d.at; g.sfx('crash'); g.buzz('fall'); g.fx.shake(18); }
      else if (d.by === g.id) { chord(3, 7, .9); g.sfx('boom', { vol: .5 }); g.buzz('heavy'); g.fx.shake(12); g.fx.text(g.W / 2, g.area.y + g.area.h * .32, 'Tout est à toi', { size: 36, dur: 1.5 }); } else g.sfx('hit', { vol: .5 });
    }
  }
  draw(c, dt, t) {
    const g = this.g, me = this.S[g.id], now = performance.now(), gn = g.now(), k = this.k, L = this.L; this.R = radius(k, this.R0, t);
    for (const id of g.ids) { const o = this.S[id]; if (id === g.id || !o.on) continue; const p = o.gh.read(gn); if (p) { o.x = p[1]; o.z = p[2]; o.a = p[3]; } }
    if (me?.on && g.live()) {
      step(me, this.th.a, k, this.R, dt, L.rocks); const l = me.trail, q = l.at(-1);
      if (L.who(me.x, me.z) === g.id + 1) { me.in ??= now; if (l.length && me.in < now - 260) me.trail = []; } else { me.in = null; if (!q) g.sfx('swish', { vol: .22, rate: 1.5 }); if (!q || Math.hypot(q[0] - me.x, q[1] - me.z) > .3) l.push([me.x, me.z, 0]); }
      this.tell(() => g.send({ p: [Math.round(gn), +me.x.toFixed(2), +me.z.toFixed(2), +me.a.toFixed(2)] }));
    }
    this.rise(); const w = me && !g.outs.includes(g.id) ? me : g.ids.map(i => this.S[i]).find(o => o.on) ?? this.S[g.ids[0]]; this.shoot(w.x, w.z, 13 + Math.sqrt(g.scores[g.id] ?? 0) * .75, dt, 1); const s = this.sc; if (this.dirty) { this.dirty = false; s.land(L.n, this.px); }
    for (const e of L.rocks) if (Math.hypot(e.x, e.z) < this.R + e.r && this.seen(e.x, e.z, e.r + 2)) { const q = rgb(T.dark ? '#565E6B' : '#A3ABB7'); s.put('cyl', e.x, 0, e.z, e.r * 2, 1.05, e.r * 2, q, { b: .16 }); s.put('cyl', e.x + e.r * .08, .9, e.z - e.r * .06, e.r * 1.5, .5, e.r * 1.5, tint(q, .16), { b: .16 }); }
    // Quelqu'un approche de ma traînée : elle clignote
    const risk = me?.on && me.trail.length && g.others.some(i => { const o = this.S[i]; return o.on && me.trail.some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < 2.6); }); if (risk && now - (this.rang ?? 0) > 420) { this.rang = now; g.sfx('warn', { vol: .35 }); g.buzz('click'); }
    const dots = []; for (const id of g.ids) {
      const o = this.S[id]; if (!o.on) continue; const col = this.col(id), safe = gn < o.safe && now / 120 % 2 < 1, l = id === g.id ? [...o.trail] : o.trail.filter(q => q[2] <= gn - o.gh.late), tc = id === g.id && risk && now / 110 % 2 < 1 ? [1, 1, 1] : tint(col, T.dark ? .22 : .3); if (l.length) l.push([o.x, o.z]);
      for (let i = 1; i < l.length; i++) { const [x, z] = l[i - 1], [X, Z] = l[i], d = Math.hypot(X - x, Z - z), mx = (x + X) / 2, mz = (z + Z) / 2; if (d > .02 && this.seen(mx, mz, 1)) { s.put('cyl', X, this.high(X, Z) + .02, Z, .62, .15, .62, tc, { b: .05 }); s.put('box', mx, this.high(mx, mz) + .02, mz, d, .15, .62, tc, { b: .05, yaw: -Math.atan2(Z - z, X - x) }); } }
      dots.push([id, o.x, o.z, id === g.id ? 5 : 4]); o.y = lerp(o.y, this.high(o.x, o.z), Math.min(1, dt * 14)); const z = .98 * ease.back(clamp((now - o.born) / 420, 0, 1)); if (z <= 0) continue;
      const ca = Math.cos(o.a), sa = Math.sin(o.a), y = o.y + .05 + Math.abs(Math.sin(now / 130 + id)) * .07;
      s.put('box', o.x, y, o.z, z, z, z, tint(col, safe ? .5 : -.06), { b: z * .2, yaw: -o.a }); s.put('box', o.x, y + z * .96, o.z, z * .62, z * .2, z * .62, tint(col, .4), { b: z * .07, yaw: -o.a });
      for (const e of [-1, 1]) { const ex = o.x + ca * z * .47 - sa * e * z * .22, ez = o.z + sa * z * .47 + ca * e * z * .22; s.put('ball', ex, y + z * .48, ez, z * .28, z * .32, z * .28, [1, 1, 1], { b: 0 }); s.put('ball', ex + ca * z * .1, y + z * .53, ez + sa * z * .1, z * .16, z * .2, z * .16, [.07, .08, .1], { b: 0 }); }
      this.name(id, o.x, y + z + 1, o.z);
    }
    this.shards(dt); this.finish(c); this.map(c, dots, (x, y, r) => this.chart(c, x, y, r)); this.th.draw(c); if (me && !me.on && !k.one) this.back(c, this.by, this.wait);
  }
  /** La carte entière, en petit : le terrain de chacun d'un coup d'œil. */
  chart(c, x, y, r) {
    const n = this.L.n, now = performance.now(); if (!this.mc) { this.mc = document.createElement('canvas'); this.mc.width = this.mc.height = n; }
    if (now - (this.mt ?? 0) > 260) { this.mt = now; const q = this.mc.getContext('2d'), im = q.createImageData(n, n), d = im.data; for (let i = 0; i < n * n; i++) { const v = this.L.a[i]; if (!v || v === VOID) continue; const p = PAL[SLOT[v - 1]]; d[i * 4] = p[0] * 255; d[i * 4 + 1] = p[1] * 255; d[i * 4 + 2] = p[2] * 255; d[i * 4 + 3] = 255; } q.putImageData(im, 0, 0); }
    const s = r * n * CELL / this.R0; c.drawImage(this.mc, x - s / 2, y - s / 2, s, s); c.fillStyle = T.sub; for (const e of this.L.rocks) { c.beginPath(); c.arc(x + e.x * r / this.R0, y + e.z * r / this.R0, e.r * r / this.R0, 0, 7); c.fill(); }
  }
}
