// Un petit moteur de corps rigides, à plat : des corps faits de rectangles, qui s'empilent, basculent et glissent. y monte.
import { clamp } from './util.js';

const SLOP = .012, PUSH = .22;
/** Un corps : l est la liste de ses rectangles [x, y, demi-largeur, demi-hauteur], autour de son centre de masse. */
export class Corps {
  constructor(l, { x = 0, y = 0, a = 0, d = 1, fr = .75, fixed = false, ...o } = {}) {
    let m = 0, cx = 0, cy = 0; for (const [X, Y, w, h] of l) { const k = w * h * 4 * d; m += k; cx += X * k; cy += Y * k; } cx /= m; cy /= m; let I = 0; for (const [X, Y, w, h] of l) { const k = w * h * 4 * d; I += k * ((w * w + h * h) / 3 + (X - cx) ** 2 + (Y - cy) ** 2); }
    this.l = l.map(([X, Y, w, h]) => [X - cx, Y - cy, w, h]); this.cx = cx; this.cy = cy; this.m = m; this.x = x; this.y = y; this.a = a; this.vx = .5; this.vy = .5; this.w = .5; this.fr = fr; this.im = .5; this.ii = .5; this.m0 = 1 / m; this.i0 = 1 / I; this.rest = 0; this.vx = this.vy = this.w = 0; this.im = fixed ? 0 : this.m0; this.ii = fixed ? 0 : this.i0; this.id = 0; this.nap = this.free = this.ghost = this.base = this.air = this.soap = false; this.k = this.col = 0; this.born = this.flash = this.stone = this.calm = .5; this.born = this.flash = this.stone = this.calm = 0; this.p = null; this.x0 = this.x1 = this.y0 = this.y1 = .5; for (const k in o) this[k] = o[k]; this.set();
  }
  /** Figé là où il est, ou rendu à la pesanteur. */
  fix(on = true) { this.im = on ? 0 : this.m0; this.ii = on ? 0 : this.i0; if (on) this.vx = this.vy = this.w = 0; }
  /** Les coins et les normales de chaque rectangle, dans le monde. */
  set() {
    const c = Math.cos(this.a), s = Math.sin(this.a); this.p ??= this.l.map(() => ({ v: new Float64Array(8), n: new Float64Array(8) })); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const N = [0, -1, 1, 0, 0, 1, -1, 0];
    this.l.forEach(([X, Y, w, h], i) => { const { v, n } = this.p[i], C = [X - w, Y - h, X + w, Y - h, X + w, Y + h, X - w, Y + h]; for (let k = 0; k < 8; k += 2) { const x = v[k] = this.x + C[k] * c - C[k + 1] * s, y = v[k + 1] = this.y + C[k] * s + C[k + 1] * c; n[k] = N[k] * c - N[k + 1] * s; n[k + 1] = N[k] * s + N[k + 1] * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }); this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1;
  }
  hit(X, Y, px, py) { this.vx += px * this.im; this.vy += py * this.im; this.w += ((X - this.x) * py - (Y - this.y) * px) * this.ii; }
}
/** Le côté de a qui sépare le mieux les deux rectangles. */
const gap = (a, b) => { let best = -1e9, e = 0; for (let i = 0; i < 8; i += 2) { const nx = a.n[i], ny = a.n[i + 1], vx = a.v[i], vy = a.v[i + 1]; let m = 1e9; for (let j = 0; j < 8; j += 2) { const d = nx * (b.v[j] - vx) + ny * (b.v[j + 1] - vy); if (d < m) m = d; } if (m > best) { best = m; e = i; } } return [best, e]; };
/** Où deux rectangles se touchent : une normale de A vers B, un ou deux points. */
function touch(A, B) {
  const [sa, ea] = gap(A, B); if (sa > 0) return null; const [sb, eb] = gap(B, A); if (sb > 0) return null; const flip = sb > sa + .004, R = flip ? B : A, O = flip ? A : B, e = flip ? eb : ea, nx = R.n[e], ny = R.n[e + 1]; let k = 0, m = 1e9; for (let j = 0; j < 8; j += 2) { const d = nx * O.n[j] + ny * O.n[j + 1]; if (d < m) { m = d; k = j; } }
  const f = (e + 2) % 8, x1 = R.v[e], y1 = R.v[e + 1], x2 = R.v[f], y2 = R.v[f + 1], g = (k + 2) % 8, L = Math.hypot(x2 - x1, y2 - y1), tx = (x2 - x1) / L, ty = (y2 - y1) / L; let P = [[O.v[k], O.v[k + 1], k], [O.v[g], O.v[g + 1], g]];
  for (const [qx, qy, s] of [[x1, y1, -1], [x2, y2, 1]]) { const D = P.map(([x, y]) => s * ((x - qx) * tx + (y - qy) * ty)), o = []; for (let i = 0; i < 2; i++) { if (D[i] <= 0) o.push(P[i]); } if (D[0] * D[1] < 0) { const u = D[0] / (D[0] - D[1]); o.push([P[0][0] + (P[1][0] - P[0][0]) * u, P[0][1] + (P[1][1] - P[0][1]) * u, 10 + s]); } if (o.length < 2) return null; P = o; }
  const pts = []; for (const [x, y, id] of P) { const d = nx * (x - x1) + ny * (y - y1); if (d <= 0) pts.push(new Point(x, y, d, (flip ? 100 : 0) + e * 13 + id)); } return pts.length ? { nx: flip ? -nx : nx, ny: flip ? -ny : ny, pts } : null;
}
/** Un point de contact, tous ses nombres rangés d'avance. */
class Point { constructor(x, y, d, id) { this.x = x; this.y = y; this.d = d; this.id = id; this.A = null; this.B = null; this.nx = 0; this.ny = 0; this.ax = 0; this.ay = 0; this.bx = 0; this.by = 0; this.fr = 0; this.mn = 0; this.mt = 0; this.bias = 0; this.pn = 0; this.pt = 0; } }
export class Monde {
  constructor(g = -14, turns = 10) { this.g = g; this.turns = turns; this.push = 1.2; this.l = []; this.old = new Map(); this.hits = []; }
  add(b) { this.l.push(b); return b; }
  wake() { for (const b of this.l) b.nap = false; for (const [k, v] of this.nap || []) if (!this.old.has(k)) this.old.set(k, v); this.nap = null; }
  /** Un pas de temps. hits : les chocs de ce pas, [a, b, vitesse, x, y]. */
  step(dt) {
    const { l } = this, now = new Map(), C = []; this.hits.length = 0;
    // Ce qui dort ne coûte rien ; on le réveille d'un bloc dès que quelque chose l'approche
    if (this.nap && l.some(a => a.im && !a.nap && l.some(b => b.nap && a.x0 < b.x1 + .1 && a.x1 > b.x0 - .1 && a.y0 < b.y1 + .1 && a.y1 > b.y0 - .1))) this.wake(); for (const b of l) if (b.im && !b.free && !b.nap) { b.vy += this.g * dt; b.vx *= 1 - .06 * dt; b.w *= 1 - .3 * dt; }
    const S = [...l].sort((a, b) => a.x0 - b.x0); for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      let A = S[i], B = S[j]; if (B.x0 > A.x1 + .02) break; if ((!A.im || A.nap) && (!B.im || B.nap) || A.y0 > B.y1 || B.y0 > A.y1 || A.ghost || B.ghost) continue; if (A.id > B.id) [A, B] = [B, A];
      for (let p = 0; p < A.p.length; p++) for (let q = 0; q < B.p.length; q++) {
        const m = touch(A.p[p], B.p[q]); if (!m) continue; const key = (A.id * 4096 + B.id) * 16 + p * 4 + q, was = this.old.get(key), fr = Math.sqrt(A.fr * B.fr), { nx, ny } = m; for (const c of m.pts) {
          const ax = c.x - A.x, ay = c.y - A.y, bx = c.x - B.x, by = c.y - B.y, an = ax * ny - ay * nx, bn = bx * ny - by * nx, at = ax * nx + ay * ny, bt = bx * nx + by * ny, im = A.im + B.im, o = was && (was[0].id === c.id ? was[0] : was[1]?.id === c.id ? was[1] : null); c.A = A; c.B = B; c.nx = nx; c.ny = ny; c.ax = ax; c.ay = ay; c.bx = bx; c.by = by; c.fr = fr; c.mn = 1 / (im + an * an * A.ii + bn * bn * B.ii); c.mt = 1 / (im + at * at * A.ii + bt * bt * B.ii); c.bias = Math.min(this.push, PUSH / dt * Math.max(0, -c.d - SLOP)); if (o) { c.pn = o.pn; c.pt = o.pt; }
          if (!o) { const v = (B.vx - B.w * by - A.vx + A.w * ay) * nx + (B.vy + B.w * bx - A.vy - A.w * ax) * ny; if (v < -.6) this.hits.push([A, B, -v, c.x, c.y]); } const x = c.pn * nx + c.pt * ny, y = c.pn * ny - c.pt * nx; A.vx -= x * A.im; A.vy -= y * A.im; A.w -= (ax * y - ay * x) * A.ii; B.vx += x * B.im; B.vy += y * B.im; B.w += (bx * y - by * x) * B.ii; C.push(c);
        } now.set(key, m.pts);
      }
    }
    for (let k = 0; k < this.turns; k++) for (let i = 0; i < C.length; i++) {
      const c = C[i], { A, B, nx, ny, ax, ay, bx, by } = c; let vx = B.vx - B.w * by - A.vx + A.w * ay, vy = B.vy + B.w * bx - A.vy - A.w * ax; let d = c.mn * (c.bias - vx * nx - vy * ny), o = c.pn; c.pn = Math.max(0, o + d); d = c.pn - o; let x = d * nx, y = d * ny; A.vx -= x * A.im; A.vy -= y * A.im; A.w -= (ax * y - ay * x) * A.ii; B.vx += x * B.im; B.vy += y * B.im; B.w += (bx * y - by * x) * B.ii;
      vx = B.vx - B.w * by - A.vx + A.w * ay; vy = B.vy + B.w * bx - A.vy - A.w * ax; const M = c.fr * c.pn; d = c.mt * -(vx * ny - vy * nx); o = c.pt; c.pt = clamp(o + d, -M, M); d = c.pt - o; x = d * ny; y = -d * nx; A.vx -= x * A.im; A.vy -= y * A.im; A.w -= (ax * y - ay * x) * A.ii; B.vx += x * B.im; B.vy += y * B.im; B.w += (bx * y - by * x) * B.ii;
    }
    for (const b of l) { if (!b.im && !b.free) continue; if (b.nap) { b.rest += dt; continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; b.set(); b.rest = Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w) < .12 ? b.rest + dt : 0; } this.old = now; this.n = C.length; if (!this.nap && l.some(b => b.im && b.rest > .25) && !C.some(c => c.A.im && c.A.rest < .25 || c.B.im && c.B.rest < .25)) { for (const b of l) if (b.im && b.rest > .25) b.nap = true; this.nap = now; }
  }
}
