// Les abeilles : un seul trait, peu d'encre. Le trait devient dur, il tombe, et il doit tenir le temps que l'essaim s'acharne dessus.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { Corps, Monde } from '../core/corps.js';
import { q as Q, l as L } from '../core/art.js';

// Le décor est en mètres, y monte : 8 de large, 12 de haut.
const W = 8, H = 12, K = 12.5, PEN = .13, BEE = .15, DOG = .5, POT = .34, SLOW = 8, SIEGE = 4.2, G = .25, NX = W / G, NY = H / G, LATE = 58, hyp = Math.hypot, TAU = Math.PI * 2;

/* ---------- Les endroits ---------- */
const R = (x, y, w, h, a = 0) => ({ x, y, w, h, a }), bloc = (x0, x1, h, y0 = -1) => R((x0 + x1) / 2, (y0 + h) / 2, (x1 - x0) / 2, (h - y0) / 2);
/** Une arche posée sur deux pieds, à peu près carrée. */
const arche = (x0, x1, y0, top, y1 = y0) => Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1 - i / 16), c = Math.cos(a), s = Math.sin(a), b = lerp(y0, y1, i / 16); return [(x0 + x1) / 2 + Math.sign(c) * Math.abs(c) ** .55 * (x1 - x0) / 2, b + s ** .55 * (top - b)]; });
/** Un capuchon : il passe par-dessus et descend le long des deux côtés. */
const capuchon = (x0, x1, top, foot) => [[x0, foot], [x0, top - .25], [x0 + .25, top], [x1 - .25, top], [x1, top - .25], [x1, foot]];
/** Chaque endroit : le dur (s), le mobile (m), les bêtes (d), le miel (p), les piques, et un trait qui marche, serré ou large. */
const LIEUX = {
  plat(r) { const h = 2 + r() * 1.2, x = 2.6 + r() * 2.8, k = x > 4 ? -1 : 1, p = x + k * (1.2 + r() * .5); return { s: [bloc(-1, 9, h)], d: [[x, h]], p: [p, h], tight: arche(x - .9, x + .9, h + .16, h + 1.45), wide: arche(Math.min(x - .85, p - .7), Math.max(x + .85, p + .7), h + .16, h + 1.5) }; },
  socle(r) { const h = 3.8 + r() * 1.5, x = 2.6 + r() * 2.8, w = .72 + r() * .2, two = r() < .5; if (!two) return { s: [bloc(-1, 9, 1.2), bloc(x - w, x + w, h)], d: [[x, h]], tight: capuchon(x - w - .2, x + w + .2, h + 1.3, h - .8) }; const z = 1.5; return { s: [bloc(-1, 9, 1.2), bloc(x - z, x + z, h)], d: [[x - .62, h]], p: [x + .8, h], tight: capuchon(x - z - .2, x + .22, h + 1.3, h + .16), wide: capuchon(x - z - .2, x + z + .2, h + 1.3, h - .7) }; },
  fosse(r) { const h = 4 + r(), x = 3 + r() * 2, w = .8 + r() * .5, k = r() < .5 ? -1 : 1, p = x + k * (w + .85); return { s: [bloc(-1, 9, h - 1.9 - r() * .5), bloc(-1, x - w, h), bloc(x + w, 9, h)], d: [[x, h - 1.9]], fall: true, p: [p, h], tight: [[x - w - .3, h + .2], [x + w + .3, h + .2]], wide: [[x - k * (w + .5), h + .2], [x + k * (w - .1), h + 1], [p + k * .3, h + 1.05], [p + k * .58, h + .8], [p + k * .62, h + .18]] }; },
  grotte(r) { const h = 2.2 + r(), z = h + 1.75 + r() * .3; return { s: [bloc(-1, 9, h), bloc(-1, .9, z + .1), bloc(-1, 4.5 + r() * .6, z + 1.1, z)], d: [[1.85 + r() * .2, h]], p: [3.35, h], tight: arche(1.1, 2.75, h + .16, h + 1.35), wide: arche(1.1, 4.1, h + .16, h + 1.4) }; },
  ilot(r) { const h = 4.6 + r() * 1.6, x = 2.8 + r() * 2.4, w = .95 + r() * .2; return { s: [R(x, h - .2, w, .2)], piques: true, low: true, d: [[x, h]], tight: capuchon(x - w - .2, x + w + .2, h + 1.3, h - .75) }; },
  escalier(r) { const h = 1.8 + r() * .8, a = h + 1.15, b = a + 1.15; return { s: [bloc(-1, 9, h), bloc(2.9, 9, a), bloc(5.4, 9, b)], d: [[4.35, a]], p: [6.05, b], tight: arche(3.45, 5.2, a + .16, a + 1.45), wide: [[3.45, a + .16], [3.45, a + 1.1], [4, b + .95], [4.7, b + 1.25], [6.2, b + 1.2], [6.65, b + .9], [6.72, b + .18]] }; },
  duo(r) { const h = 2 + r(), d = 1.25 + r() * 1.1, x = 2.1 + r() * (3.6 - d); return { s: [bloc(-1, 9, h)], d: [[x, h], [x + d, h]], tight: arche(x - .85, x + d + .85, h + .16, h + 1.5) }; },
  mur(r) { const h = 2 + r(), x = 1.2 + r() * .6, d = x + .78, p = d + 1.1 + r() * .3; return { s: [bloc(-1, 9, h), bloc(-1, x, h + 4.6)], d: [[d, h]], p: [p, h], tight: arche(x + .18, d + .85, h + .16, h + 1.45), wide: [[x + .2, h + 1.7], [x + .9, h + 1.7], [p + .2, h + 1.35], [p + .65, h + .95], [p + .7, h + .16]] }; },
  pente(r) { const a = .2 + r() * .14, x = 4, h = 4.2 + r(), at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, h + Math.sin(a) * u + Math.cos(a) * v], u = -.5 + r() * 1.2, go = l => l.map(([p, q]) => at(p, q)); return { s: [bloc(-1, 9, 1.2), R(x, h, 3, .3, a)], d: [[...at(u, .3), a]], p: [...at(u + 1.25, .3), a], tight: go(arche(u - .9, u + .85, .46, 1.75)), wide: go(arche(u - .9, u + 1.9, .46, 1.8)) }; },
  bascule(r) { const h = 3.6 + r() * 1.2, x = 3 + r() * 2; return { s: [bloc(-1, 9, h - 1.5), bloc(x - .45, x + .45, h)], m: [{ ...R(x, h + .16, 2, .16), d: 1.6 }], d: [[x, h + .32]], tight: arche(x - .9, x + .9, h + .5, h + 1.8) }; },
  rocher(r) { const h = 2 + r(), x = 2.6 + r() * 2.8, k = x > 4 ? -1 : 1, p = x + k * 1.3; return { s: [bloc(-1, 9, h)], roc: x + (r() - .5) * .6, d: [[x, h]], p: [p, h], tight: arche(x - .9, x + .9, h + .16, h + 1.5), wide: arche(Math.min(x - .85, p - .7), Math.max(x + .85, p + .7), h + .16, h + 1.55) }; },
  caisses(r) { const h = 1.8 + r() * .6, x = 2.6 + r() * 2.8, w = .72, n = 2 + r.int(2); return { s: [bloc(-1, 9, h)], m: Array.from({ length: n }, (_, i) => ({ ...R(x, h + .5 + i, w, .5), d: 2, crate: 1 })), d: [[x, h + n]], tight: capuchon(x - w - .2, x + w + .2, h + n + 1.3, h + n - .85) }; },
  tunnel(r) { const h = 2.4 + r(), x = 4, z = h + 1.8; return { s: [bloc(-1, 9, h), R(x, z + .3, 1.9 + r() * .4, .3)], d: [[x - .7, h]], p: [x + .7, h], both: true, tight: arche(x - 1.55, x + .15, h + .16, h + 1.4), wide: arche(x - 1.55, x + 1.35, h + .16, h + 1.45) }; },
  rebord(r) { const h = 4 + r() * 1.2, e = 3.4 + r() * 1.4, x = e - .62, p = x - 1.25; return { s: [bloc(-1, 9, 1), bloc(-1, e, h)], piques: true, d: [[x, h]], p: [p, h], tight: [[x - .9, h + .16], [x - .9, h + 1.1], [x - .65, h + 1.35], [e, h + 1.35], [e + .2, h + 1.1], [e + .2, h - .6]], wide: [[p - .65, h + .16], [p - .65, h + 1.1], [p - .4, h + 1.35], [e, h + 1.35], [e + .2, h + 1.1], [e + .2, h - .6]] }; },
};
const NOMS = Object.keys(LIEUX), DOUX = ['plat', 'fosse', 'mur', 'grotte'], long = l => l.reduce((a, p, i) => a + (i ? hyp(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
/** Le k-ième endroit de la manche : le même pour tous, un lieu différent à chaque fois, dans un sens ou dans l'autre. */
export function lieu(seed, k) {
  const o = rng(mix(seed, 8300)), first = o.pick(DOUX), order = [first, ...o.shuffle(NOMS.filter(n => n !== first))], r = rng(mix(seed, 8301 + k)), name = order[k % order.length], flip = r() < .5, hx = r(), hy = r(), honey = r() < .72, z = LIEUX[name](r); if (!honey) { z.p = null; z.wide = null; }
  const f = flip ? x => W - x : x => x, pts = l => l && l.map(([x, y]) => [f(x), y]), sg = flip ? -1 : 1; z.s = z.s.map(e => ({ ...e, x: f(e.x), a: e.a * sg })); z.m = (z.m ?? []).map(e => ({ ...e, x: f(e.x) })); z.d = z.d.map(([x, y, a = 0]) => [f(x), y, a * sg]); if (z.p) z.p = [f(z.p[0]), z.p[1], (z.p[2] ?? 0) * sg]; z.tight = pts(z.tight); z.wide = pts(z.wide); if (z.roc) z.roc = f(z.roc);
  const a = 1.1 + hx * 5.8, y = 9.7 + hy * .9; z.h = [[a, y]]; if (z.low) z.h.push([z.d[0][0] > 4 ? 1.1 : 6.9, 2.6]); else if (z.both || k > 4 && hy < .5) z.h.push([W - a, y]); z.name = name; z.ink = Math.max(long(z.tight) * 1.55, z.wide ? long(z.wide) * 1.18 : 0) + .6; return z;
}

/* ---------- Le trait ---------- */
/** Une file de rectangles soudés, chacun avec son angle. */
class Trait extends Corps {
  set() {
    this.p ??= this.l.map(() => ({ v: new Float64Array(8), n: new Float64Array(8) })); const c0 = Math.cos(this.a), s0 = Math.sin(this.a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    this.l.forEach(([X, Y, w, h], i) => { const { v, n } = this.p[i], a = this.a + this.ang[i], c = Math.cos(a), s = Math.sin(a), ox = this.x + X * c0 - Y * s0, oy = this.y + X * s0 + Y * c0; for (let k = 0; k < 4; k++) { const u = k === 1 || k === 2 ? w : -w, t = k > 1 ? h : -h, x = v[k * 2] = ox + u * c - t * s, y = v[k * 2 + 1] = oy + u * s + t * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } n[0] = s; n[1] = -c; n[2] = c; n[3] = s; n[4] = -s; n[5] = c; n[6] = -c; n[7] = -s; }); this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1;
  }
}
/** Le moins de points possible sans changer le dessin. */
const simple = (l, e) => { if (l.length < 3) return l; const [a, b] = [l[0], l.at(-1)], d = hyp(b[0] - a[0], b[1] - a[1]) || 1e-6; let m = 0, k = 0; for (let i = 1; i < l.length - 1; i++) { const p = l[i], v = d < 1e-3 ? hyp(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / d; if (v > m) { m = v; k = i; } } return m > e ? [...simple(l.slice(0, k + 1), e).slice(0, -1), ...simple(l.slice(k), e)] : [a, b]; };
const durcir = pts => { const l = simple(pts, .05), rects = [], ang = []; for (let i = 1; i < l.length; i++) { const [x, y] = l[i - 1], [X, Y] = l[i], d = hyp(X - x, Y - y); if (d < .02) continue; rects.push([(x + X) / 2, (y + Y) / 2, d / 2 + PEN * .7, PEN]); ang.push(Math.atan2(Y - y, X - x)); } const b = new Trait(rects, { ang, d: 1, fr: .8 }); b.x = b.cx; b.y = b.cy; b.set(); b.pts = pts.map(([x, y]) => [x - b.cx, y - b.cy]); return b; };
/** Du point au rectangle : le point le plus proche, en coordonnées du rectangle. */
const near = (v, x, y) => { const ux = v[2] - v[0], uy = v[3] - v[1], wx = v[6] - v[0], wy = v[7] - v[1], a = clamp(((x - v[0]) * ux + (y - v[1]) * uy) / (ux * ux + uy * uy), 0, 1), b = clamp(((x - v[0]) * wx + (y - v[1]) * wy) / (wx * wx + wy * wy), 0, 1); return [v[0] + ux * a + wx * b, v[1] + uy * a + wy * b]; };

/* ---------- Une partie ---------- */
class Essaim extends Play {
  constructor(seed) { super(seed, 8310); this.H = 150; this.seed = seed; this.k = -1; this.angry = 0; this.near = new Uint16Array(NX * NY); this.next(); }
  next() {
    const z = this.z = lieu(this.seed, ++this.k), M = this.M = new Monde(-14, 10); let id = 0; const put = (e, o) => { const b = new Corps([[0, 0, e.w, e.h]], { x: e.x, y: e.y, a: e.a ?? 0, ...o }); b.id = ++id; return M.add(b); }; this.solid = z.s.map(e => put(e, { fixed: true, fr: .8 })); this.loose = z.m.map(e => put(e, { d: e.d, fr: .8, crate: e.crate ?? 0 }));
    const up = ([x, y, a = 0], h) => ({ x: x - Math.sin(a) * h, y: y + Math.cos(a) * h, w: h, h, a }); this.dogs = z.d.map(p => { if (z.fall) p = [p[0], Math.max(...z.s.filter(e => Math.abs(e.x - p[0]) < e.w).map(e => e.y + e.h)), 0]; return put(up(p, DOG), { d: 2, fr: .9 }); }); this.pot = z.p ? put(up(z.p, POT), { d: 1.5, fr: .9 }) : null; this.last = id;
    this.phase = 'trait'; this.at = this.t; this.pts = []; this.used = 0; this.pen = null; this.trait = null; this.bees = []; this.hit = -9; this.fresh = 0; this.way = null; this.spilt = 0;
  }
  /** Un autre s'en est trop bien tiré : ses abeilles arrivent à la prochaine attaque. */
  recv(n) { this.angry = Math.min(9, this.angry + 4); this.ev.push(['say', 'Des abeilles en plus', 50, 30]); }
  get left() { return clamp(1 - this.used / this.z.ink, 0, 1); }
  free(x, y) { if (x < PEN || x > W - PEN || y < PEN || y > H - .3) return false; for (const b of this.M.l) { const m = PEN + (b.im ? .04 : .02); if (x < b.x0 - m || x > b.x1 + m || y < b.y0 - m || y > b.y1 + m) continue; const [a, c] = near(b.p[0].v, x, y); if (hyp(a - x, c - y) < m) return false; } return true; }
  down(x, y, id) { if (this.phase !== 'trait' || this.pen) return; this.pen = { id, p: null }; this.pts = []; this.used = 0; this.move(x, y, id); this.ev.push(['sfx', 'tap', { vol: .4 }]); }
  /** La plume suit le doigt, longe ce qui est dur, et s'arrête quand l'encre est finie. */
  move(x, y, id) {
    const n = this.pen; if (!n || n.id !== id || this.phase !== 'trait') return; const X = x / K, Y = H - y / K; if (!n.p) { if (!this.free(X, Y)) return; n.p = [X, Y]; this.pts.push([X, Y]); return; }
    for (let i = 0; i < 90; i++) { const [a, b] = n.p, d = hyp(X - a, Y - b); if (d < .06) return; if (this.used >= this.z.ink) { if (!n.dry) { n.dry = true; this.ev.push(['sfx', 'bad', { vol: .35 }, 'twice']); } return; } const s = Math.min(.1, d), dx = (X - a) / d * s, dy = (Y - b) / d * s, q = this.free(a + dx, b + dy) ? [a + dx, b + dy] : Math.abs(dx) > .02 && this.free(a + Math.sign(dx) * s, b) ? [a + dx, b] : Math.abs(dy) > .02 && this.free(a, b + Math.sign(dy) * s) ? [a, b + dy] : null; if (!q) return; this.used += hyp(q[0] - a, q[1] - b); n.p = q; this.pts.push(q); }
  }
  up(x, y, id, cut) { const n = this.pen; if (!n || !cut && n.id !== id) return; this.pen = null; if (this.phase !== 'trait') return; if (this.used < .5) { this.pts = []; this.used = 0; return; } this.lacher(); }
  /** Le trait durcit, les abeilles sortent. */
  lacher() {
    this.phase = 'siege'; this.at = this.t; this.pen = null; if (this.pts.length > 1 && this.used >= .5) { const b = this.trait = durcir(this.pts); b.id = ++this.last; this.M.add(b); } if (this.z.roc) { const b = new Corps([[0, 0, .5, .5]], { x: this.z.roc, y: 11.5, a: .5, d: 1.6, fr: .6 }); b.id = ++this.last; b.roc = 1; b.vy = -2; this.roc = this.M.add(b); } else this.roc = null;
    const n = Math.min(14, 6 + this.k), all = n + this.angry, r = rng(mix(this.seed, 8400 + this.k)); this.bees = Array.from({ length: all }, (_, i) => { const h = this.z.h[i % this.z.h.length]; return { x: h[0], y: h[1] - .35, vx: (r() - .5) * 4, vy: -1 - r() * 2, wait: i * .055, s: 3.5 + r() * 1.2 + Math.min(1.2, this.k * .14), w: r() * TAU, f: r() * 9, pot: r() < .3 && !!this.pot, red: i >= n }; }); this.angry = 0; this.wasAngry = all > n; this.ev.push(['sfx', 'swish', { vol: .5 }], ['sfx', 'go', { vol: .35, rate: 1.7 }]); this.fresh = 0;
  }
  /** Où une abeille peut passer : la distance à la bête, case par case, en contournant tout ce qui est dur. */
  chart() {
    const wall = new Uint8Array(NX * NY), m = BEE + .015; for (const b of this.M.l) { if (this.dogs.includes(b) || b === this.pot) continue; for (const { v } of b.p) { const x0 = Math.min(v[0], v[2], v[4], v[6]) - m, x1 = Math.max(v[0], v[2], v[4], v[6]) + m, y0 = Math.min(v[1], v[3], v[5], v[7]) - m, y1 = Math.max(v[1], v[3], v[5], v[7]) + m; for (let j = Math.max(0, Math.floor(y0 / G)); j <= Math.min(NY - 1, Math.floor(y1 / G)); j++) for (let i = Math.max(0, Math.floor(x0 / G)); i <= Math.min(NX - 1, Math.floor(x1 / G)); i++) { if (wall[j * NX + i]) continue; const X = (i + .5) * G, Y = (j + .5) * G, [a, c] = near(v, X, Y); if (hyp(a - X, c - Y) < m) wall[j * NX + i] = 1; } } }
    const f = this.near.fill(0), q = []; for (const d of this.dogs) { const i = clamp(Math.floor(d.x / G), 0, NX - 1), j = clamp(Math.floor(d.y / G), 0, NY - 1), k = j * NX + i; if (!f[k]) { f[k] = 1; q.push(k); } } for (let h = 0; h < q.length; h++) { const k = q[h], i = k % NX, j = k / NX | 0, v = f[k] + 1; if (i && !f[k - 1] && !wall[k - 1]) { f[k - 1] = v; q.push(k - 1); } if (i < NX - 1 && !f[k + 1] && !wall[k + 1]) { f[k + 1] = v; q.push(k + 1); } if (j && !f[k - NX] && !wall[k - NX]) { f[k - NX] = v; q.push(k - NX); } if (j < NY - 1 && !f[k + NX] && !wall[k + NX]) { f[k + NX] = v; q.push(k + NX); } }
  }
  fly(dt) {
    const t = this.t, over = this.phase === 'fin', won = over && this.won; for (const b of this.bees) {
      if ((b.wait -= dt) > 0) continue; const to = b.pot && this.pot && !this.spilt ? this.pot : this.dogs.reduce((a, d) => hyp(d.x - b.x, d.y - b.y) < hyp(a.x - b.x, a.y - b.y) ? d : a); let gx = to.x - b.x, gy = to.y - b.y, d = hyp(gx, gy) || 1; gx /= d; gy /= d;
      if (won) { gx = b.x > 4 ? .7 : -.7; gy = 1; } else if (!b.pot || this.spilt) { const i = clamp(Math.floor(b.x / G), 0, NX - 1), j = clamp(Math.floor(b.y / G), 0, NY - 1), f = this.near, o = f[j * NX + i]; if (o > 2) { let best = o, X = 0, Y = 0; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (i + u < 0 || j + v < 0 || i + u >= NX || j + v >= NY) continue; const e = f[(j + v) * NX + i + u]; if (e && e < best) { best = e; X = u; Y = v; } } if (X || Y) { const e = hyp((i + X + .5) * G - b.x, (j + Y + .5) * G - b.y) || 1; gx = ((i + X + .5) * G - b.x) / e; gy = ((j + Y + .5) * G - b.y) / e; } } }
      b.w += dt * (7 + b.f); const s = b.s * (won ? 1.9 : 1), wx = Math.cos(b.w) * .55, wy = Math.sin(b.w * 1.3) * .55, a = Math.min(1, dt * 5.5); b.vx += ((gx + wx) * s - b.vx) * a; b.vy += ((gy + wy) * s - b.vy) * a; b.x += b.vx * dt; b.y += b.vy * dt; if (!won) { b.x = clamp(b.x, .1, W - .1); b.y = clamp(b.y, .1, H + .5); }
      if (over) continue; for (const o of this.M.l) { if (o === this.pot && !b.pot || b.x < o.x0 - BEE || b.x > o.x1 + BEE || b.y < o.y0 - BEE || b.y > o.y1 + BEE) continue; for (const { v } of o.p) { const [X, Y] = near(v, b.x, b.y), nx = b.x - X, ny = b.y - Y, e = hyp(nx, ny); if (e >= BEE) continue; if (this.dogs.includes(o)) { this.sting(o, b); return; } if (o === this.pot) { this.spill(); break; } if (e < 1e-6) { b.x -= b.vx * dt * 2; b.y -= b.vy * dt * 2; b.vx *= -.5; b.vy *= -.5; continue; } const ux = nx / e, uy = ny / e, vn = b.vx * ux + b.vy * uy; b.x = X + ux * BEE; b.y = Y + uy * BEE; if (vn < 0) { b.vx -= 1.6 * vn * ux; b.vy -= 1.6 * vn * uy; if (o.im) { o.hit(X, Y, ux * vn * .045, uy * vn * .045); if (o.nap) this.M.wake(); if (vn < -1.5 && t - this.hit > .07) { this.hit = t; this.ev.push(['sfx', 'tick', { vol: .22, rate: 1.5 + Math.random() * .4 }]); } } } } }
    }
  }
  spill() { if (this.spilt) return; this.spilt = this.t; const p = this.pot; this.ev.push(['sfx', 'splash', { vol: .4 }], ['burst', 3, p.x * K, (H - p.y) * K, 8, 200, 7]); }
  sting(d) { if (this.phase !== 'siege') return; this.phase = 'fin'; this.won = false; this.at = this.t; this.bad = d; this.combo = 0; this.ev.push(['sfx', 'crash', { vol: .5, rate: 1.3 }, 'fall'], ['shake', 9], ['burst', 1, d.x * K, (H - d.y) * K, 10, 240, 8], ['say', 'Aïe', d.x * K, (H - d.y) * K - 8]); }
  win() {
    const x = this.t > LATE ? 2 : 1, d = this.dogs[0]; this.phase = 'fin'; this.won = true; this.at = this.t; this.combo++; const v = (4 + (this.dogs.length - 1) * 2) * x; this.add(v, d.x * K, (H - d.y) * K - 9); const e = Math.min(4, Math.floor(this.left * 7)) * x; if (e > 0) this.add(e, 50, 9); this.ev.push(['sfx', 'win', { vol: .45 }, 'heavy'], ['note', Math.min(14, 4 + this.combo), .7], ['burst', 0, d.x * K, (H - d.y) * K, 12, 280, 8]);
    if (this.pot && !this.spilt) { this.add(4 * x, this.pot.x * K, (H - this.pot.y) * K - 6); this.ev.push(['send', 1], ['ring', 3, this.pot.x * K, (H - this.pot.y) * K, 50]); }
  }
  step(dt) {
    const t = this.t += dt, u = t - this.at; if (this.phase === 'trait') { if (u > SLOW) this.lacher(); return; }
    this.M.step(dt); if (this.phase === 'siege') { if (t > this.fresh) { this.fresh = t + .16; this.chart(); } this.fly(dt); if (this.phase !== 'siege') return; for (const [a, b, v] of this.M.hits) if (v > 1.5 && (a === this.trait || b === this.trait || a.roc || b.roc)) this.ev.push(['sfx', 'place', { vol: Math.min(.6, v * .1), rate: a.roc || b.roc ? .7 : 1.1 }]); const low = this.dogs.find(d => d.y < (this.z.piques ? 1.5 : -1)); if (low) return this.sting(low); if (u > SIEGE) this.win(); } else { this.fly(dt); if (u > (this.won ? 1 : 1.35)) { this.next(); this.ev.push(['sfx', 'swish', { vol: .4 }]); } }
  }
  /** Le robot connaît un trait qui marche : plus il est faible, plus sa main tremble. */
  auto(dt) {
    if (this.phase !== 'trait') return; const u = this.t - this.at, { lv, rb } = this; if (!this.way) { const wide = this.z.wide && rb() < .25 + lv * .6, l = wide ? this.z.wide : this.z.tight, e = (1 - lv) * .42, end = rb() < (1 - lv) * .4 ? .62 + rb() * .2 : 1; this.way = { l: l.map(([x, y]) => [x + (rb() - .5) * e, y + (rb() - .3) * e]), s: 0, L: long(l) * end, wait: lerp(2.6, .8, lv) * (.7 + rb() * .6) }; } const w = this.way; if (u < w.wait) return;
    w.s += dt * lerp(5, 10, lv); let s = Math.min(w.s, w.L), i = 1; while (i < w.l.length - 1 && s > hyp(w.l[i][0] - w.l[i - 1][0], w.l[i][1] - w.l[i - 1][1])) { s -= hyp(w.l[i][0] - w.l[i - 1][0], w.l[i][1] - w.l[i - 1][1]); i++; } const [a, b] = w.l[i - 1], [c, d] = w.l[i], q = clamp(s / (hyp(c - a, d - b) || 1), 0, 1), x = lerp(a, c, q) * K, y = (H - lerp(b, d, q)) * K; if (!this.pen) this.down(w.l[0][0] * K, (H - w.l[0][1]) * K, 9); else this.move(x, y, 9); if (w.s > w.L + .5) { this.up(x, y, 9); if (this.phase === 'trait' && u > 5) this.lacher(); }
  }
  /** Pour les autres : l'endroit, la bête, et le trait. */
  look() {
    const l = [this.phase === 'fin' ? this.won ? 2 : 3 : 1, this.dogs[0].x * 10, this.dogs[0].y * 10, this.solid.length]; for (const b of this.solid) l.push(b.x * 10, b.y * 10, b.l[0][2] * 10, b.l[0][3] * 10, b.a * 100); const n = this.trait, p = n ? n.pts : this.pts, c = n ? Math.cos(n.a) : 1, s = n ? Math.sin(n.a) : 0, e = Math.max(1, Math.ceil(p.length / 14)); p.forEach(([x, y], i) => { if (i % e === 0 || i === p.length - 1) l.push(((n?.x ?? 0) + x * c - y * s) * 10, ((n?.y ?? 0) + x * s + y * c) * 10); }); return l;
  }
}

/* ---------- Dessin ---------- */
const peek = (c, m, x, y, s) => {
  const k = s / 120, X = x + (s - 80 * k) / 2; c.save(); c.beginPath(); c.roundRect(X, y, 80 * k, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) { const [, st, dx, dy, n] = m; let i = 5; for (let a = 0; a < n; a++, i += 5) { c.save(); c.translate(X + m[i] * k, y + s - m[i + 1] * k); c.rotate(-m[i + 4] / 100); c.fillStyle = T.sub; c.fillRect(-m[i + 2] * k, -m[i + 3] * k, m[i + 2] * 2 * k, m[i + 3] * 2 * k); c.restore(); } box(c, X + (dx - 7) * k, y + s - (dy + 7) * k, 14 * k, 14 * k, 2, COL[st === 3 ? 1 : st === 2 ? 5 : 7]); c.strokeStyle = T.ink; c.lineWidth = Math.max(1.5, 3.4 * k); c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (; i + 1 < m.length; i += 2) c.lineTo(X + m[i] * k, y + s - m[i + 1] * k); c.stroke(); } c.restore();
};
/** Une abeille : un petit bloc rayé et deux ailes. */
const abeille = (c, x, y, z, a, t, red) => { c.save(); c.translate(x, y); if (a) c.scale(-1, 1); const f = Math.sin(t * 60 + x) * .5; c.fillStyle = T.dark ? 'rgba(255,255,255,.55)' : 'rgba(120,130,150,.5)'; for (const k of [-.18, .22]) { c.beginPath(); c.ellipse(k * z, -z * .52, z * .2, z * (.34 + f * .14), k * 1.6, 0, 7); c.fill(); } box(c, -z * .5, -z * .36, z, z * .74, z * .3, COL[red ? 1 : 3]); c.fillStyle = '#16181D'; c.fillRect(-z * .16, -z * .36, z * .15, z * .74); c.fillRect(z * .14 - z * .4, -z * .3, z * .1, z * .62); dot(c, z * .3, -z * .06, z * .1, '#16181D'); c.restore(); };
class EssaimView extends Stand {
  /** Le bloc à protéger : il a peur, il rit, ou il gonfle. */
  bete(c, s, b, t) {
    const z = DOG * K, fin = s.phase === 'fin', bad = fin && !s.won && s.bad === b, joy = fin && s.won, u = t - s.at, col = COL[this.demo ? 7 : SLOT[this.g.id]], jump = joy ? Math.abs(Math.sin(u * 9)) * 2.6 : 0; let nx = 0, ny = -.4, far = 1e9; for (const e of s.bees) { const d = hyp(e.x - b.x, e.y - b.y); if (e.wait <= 0 && d < far) { far = d; nx = (e.x - b.x) / d; ny = -(e.y - b.y) / d; } } const fear = s.phase === 'siege' ? clamp(1 - (far - .6) / 2.4, 0, 1) : 0, sh = fear * Math.sin(t * 55) * .35, k = bad ? 1 + .3 * ease.back(clamp(u * 3, 0, 1)) : 1 + Math.sin(t * 3) * .015;
    c.save(); c.translate(b.x * K + sh, (H - b.y) * K - jump); c.rotate(-b.a); c.scale(k, k); for (const e of [-1, 1]) { c.save(); c.translate(e * z * .62, -z * .92); c.rotate(e * (.25 + (joy ? Math.sin(u * 18) * .3 : 0) - fear * .3)); box(c, -z * .22, -z * .42, z * .44, z * .7, z * .18, shade(col, -.22)); c.restore(); } box(c, -z, -z, z * 2, z * 2, z * .42, shade(col, -.24)); box(c, -z, -z, z * 2, z * 1.88, z * .42, bad ? shade(COL[1], .1) : col);
    for (const e of [-1, 1]) { if (joy) { c.strokeStyle = '#16181D'; c.lineWidth = z * .13; c.lineCap = 'round'; c.beginPath(); c.arc(e * z * .42, -z * .1, z * .2, Math.PI, 0); c.stroke(); } else if (bad) { line(c, '#16181D', z * .13, [e * z * .42 - z * .16, -z * .3], [e * z * .42 + z * .16, -z * .02]); line(c, '#16181D', z * .13, [e * z * .42 + z * .16, -z * .3], [e * z * .42 - z * .16, -z * .02]); } else { dot(c, e * z * .42, -z * .16, z * (.27 + fear * .05), '#fff'); dot(c, e * z * .42 + nx * z * .11, -z * .16 + ny * z * .11, z * .13, '#16181D'); } }
    c.fillStyle = '#16181D'; c.beginPath(); if (joy) { c.arc(0, z * .28, z * .3, 0, Math.PI); c.fill(); } else if (bad || fear > .35) { c.ellipse(0, z * .42, z * .17, z * (bad ? .24 : .1 + fear * .12), 0, 0, 7); c.fill(); } else box(c, -z * .16, z * .34, z * .32, z * .1, z * .05, '#16181D'); if (bad) for (const [a, d] of [[-.6, -.6], [.7, .1], [.1, -.75]]) dot(c, a * z, d * z, z * .16, shade(COL[1], -.25)); c.restore();
  }
  world(c, s, _, dt) {
    const t = s.t, z = s.z, D = T.dark, u = t - s.at, go = s.phase === 'trait' && s.k > 0 ? 1 - ease.out(clamp(u / .35, 0, 1)) : 0; c.save(); c.translate(go * 100, 0); const earth = D ? '#3A404B' : '#BCC3CE', lip = D ? '#525B69' : '#A3ACB9';
    // Les piques, derrière le décor
    if (z.piques) { const y = (H - 1) * K; c.fillStyle = COL[1]; c.beginPath(); for (let i = 0; i < 13; i++) { c.moveTo(i * 8 - 2, y + 14); c.lineTo(i * 8 + 2, y - 5); c.lineTo(i * 8 + 6, y + 14); } c.fill(); c.fillStyle = earth; c.fillRect(0, y + 5, 100, 20); }
    const slab = (b, col, top) => { const [, , w, h] = b.l[0]; c.save(); c.translate(b.x * K, (H - b.y) * K); c.rotate(-b.a); box(c, -w * K, -h * K, w * 2 * K, h * 2 * K, 1.4, col); if (top) { box(c, -w * K, -h * K, w * 2 * K, Math.min(1.6, h * K), 1.2, top); } c.restore(); };
    for (const b of s.solid) slab(b, earth, lip); for (const b of s.loose) { slab(b, b.crate ? '#B98A5A' : COL[8], b.crate ? '#CDA072' : null); if (b.crate) { c.save(); c.translate(b.x * K, (H - b.y) * K); c.rotate(-b.a); line(c, '#8F6740', 1.1, [-7, -4], [7, 4]); c.restore(); } }
    // Les ruches : elles tremblent avant de lâcher tout le monde
    const wake = s.phase === 'trait' ? clamp((u - SLOW + 3) / 3, 0, 1) : 0; z.h.forEach(([x, y], i) => { const X = x * K + Math.sin(t * 40 + i) * (wake * 1.2 + (s.phase === 'siege' && u < .8 ? .7 : 0)), Y = (H - y) * K; line(c, lip, 1.2, [X, z.low && i ? Y : -4], [X, Y - 6]); [[5, -7], [8, -3.2], [9, .8], [7, 4.8]].forEach(([w, d], j) => box(c, X - w, Y + d, w * 2, 4.4, 2, j % 2 ? COL[3] : shade(COL[3], -.14))); dot(c, X, Y + 2.8, 2.5, '#16181D'); if (s.angry && s.phase === 'trait' && !i) { for (let k = 0; k < Math.min(8, s.angry); k++) { const a = t * 3 + k * TAU / Math.min(8, s.angry); abeille(c, X + Math.cos(a) * 13, Y + Math.sin(a) * 7, 3.4, Math.sin(a) > 0, t, true); } } });
    if (s.pot) { const b = s.pot, r = POT * K, gone = s.spilt; c.save(); c.translate(b.x * K, (H - b.y) * K); c.rotate(-b.a); if (gone) c.globalAlpha = .45; box(c, -r, -r * .7, r * 2, r * 1.7, r * .5, shade(COL[7], -.12)); box(c, -r * 1.05, -r, r * 2.1, r * .6, r * .28, COL[7]); if (!gone) { box(c, -r * .8, -r * 1.3, r * 1.6, r * .5, r * .25, COL[3]); box(c, -r * .5, -r, r * .4, r * 1.1, r * .2, COL[3]); } c.restore(); }
    for (const b of s.dogs) this.bete(c, s, b, t); if (s.roc && s.phase !== 'trait') { const b = s.roc; c.save(); c.translate(b.x * K, (H - b.y) * K); c.rotate(-b.a); box(c, -.5 * K, -.5 * K, K, K, 3, D ? '#6C7482' : '#7B8390'); box(c, -.3 * K, -.32 * K, .3 * K, .22 * K, 1, D ? '#858E9D' : '#959DAA'); c.restore(); } else if (z.roc && s.phase === 'trait') { const X = z.roc * K, y = 8 + Math.sin(t * 5) * 1.5; c.fillStyle = COL[1]; c.beginPath(); c.moveTo(X - 4, y); c.lineTo(X + 4, y); c.lineTo(X, y + 6); c.fill(); box(c, X - 3.2, y - 8, 6.4, 6.4, 1.6, D ? '#858E9D' : '#7B8390'); }
    // Le trait : à la plume, puis dur
    const n = s.trait, p = n ? n.pts : s.pts, ink = COL[this.demo ? 2 : SLOT[this.g.id]]; if (p.length) { c.save(); if (n) { c.translate(n.x * K, (H - n.y) * K); c.rotate(-n.a); } else c.translate(0, H * K); const path = () => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x * K, -y * K)); if (p.length === 1) c.lineTo(p[0][0] * K + .1, -p[0][1] * K); }; c.lineCap = c.lineJoin = 'round'; path(); c.strokeStyle = n ? shade(ink, D ? .35 : -.35) : ink; c.lineWidth = PEN * 2 * K + (n ? .9 : 0); c.stroke(); if (n) { path(); c.strokeStyle = ink; c.lineWidth = PEN * 2 * K - .7; c.stroke(); } c.restore(); }
    for (const b of s.bees) if (b.wait <= 0) abeille(c, b.x * K, (H - b.y) * K, 5.2, b.vx < 0, t + b.f, b.red); c.restore();
    // L'encre, puis le temps à tenir
    const siege = s.phase === 'siege', k = siege ? clamp(1 - u / SIEGE, 0, 1) : s.left; box(c, 14, 4, 72, 4.6, 2.3, D ? '#2A2E36' : '#DADDE2'); if (k > .02) box(c, 14, 4, 72 * k, 4.6, 2.3, siege ? COL[3] : k < .25 ? COL[1] : ink); if (!siege) for (let i = 1; i < 5; i++) if (i / 7 < .99) box(c, 14 + 72 * i / 7 - .3, 4, .6, 4.6, 0, D ? '#1D2025' : '#F7F8F9');
  }
  after(c, t) { const g = this.g, s = this.s, { F } = this; if (!g.live()) return; if (s.k === 0 && s.phase === 'trait' && !s.pts.length) text(c, 'Dessine-lui un abri', g.W / 2, F.y + F.h * .36, 19, T.ink, { w: 700, max: g.W - 40 }); else if (s.k === 0 && s.phase === 'trait' && s.pts.length) text(c, 'Lâche, et ça commence', g.W / 2, F.y + F.h * .36, 17, T.ink, { w: 700, max: g.W - 40 }); if (t > LATE && !this.dbl) { this.dbl = true; g.fx.text(g.W / 2, F.y + F.h * .3, 'Points doublés', { size: 28, dur: 1.5 }); g.sfx('warn', { vol: .5 }); g.buzz('twice'); } }
}

export const abeilles = stand({
  id: 'abeilles', name: 'Les abeilles', secs: 80, trio: true, aim: true, peek, rule: 'Dessine d\'un trait un abri autour de ton bloc. Quand tu lâches, les abeilles arrivent.',
  how: 'Le trait devient dur et tombe : il doit bien se poser, et ne laisser aucun trou. Tiens quatre secondes, et c\'est quatre points. L\'encre qui reste en rapporte jusqu\'à quatre de plus. Abrite aussi le pot de miel : quatre points, et des abeilles de plus chez un autre. Une piqûre, et tu passes à l\'endroit suivant sans rien. Tout le monde a les mêmes endroits, et les vingt dernières secondes comptent double.',
  art: L('M4 21V13C4 7 8 5 12 5C16 5 20 7 20 13V21', 'B', 2.8) + Q(8, 13, 8, 'O', 2.2) + Q(10, 15.4, 1.6, 'K', .8) + Q(12.6, 15.4, 1.6, 'K', .8) + Q(17.6, 1.4, 4.6, 'Y', 1.6) + Q(19.4, 1.4, 1.2, 'K', 0) + Q(2, 3.4, 4, 'Y', 1.4) + Q(3.5, 3.4, 1.1, 'K', 0),
  demo: booth(Essaim, EssaimView, { seed: 3, from: .2, secs: 7, top: 46, zoom: 1, left: 5 }),
}, Essaim, EssaimView);
export { Essaim, LIEUX, SIEGE };
