import { T, COL, SLOT, rrect, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, o as O, q as Q } from '../core/art.js';
import { box, dot } from '../core/mini.js';

/* ---------- Parking ----------
 * Des voitures garées dans tous les sens. On touche, elle sort tout droit si la voie est libre. Le même parking pour tous. */
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], INKS = [1, 2, 3, 5, 6, 7, 4], STUN = .55;
/** Un parking toujours soluble : on gare les voitures dans l'ordre inverse des départs. */
export function lot(seed, k) {
  const r = rng(mix(seed, 7300 + k)), W = 5 + (k > 1) + (k > 4), H = 6 + (k > 0) + (k > 3), want = Math.min(28, 9 + k * 4); let best = null; for (let e = 0; e < 14; e++) {
    const a = new Int8Array(W * H).fill(-1), l = []; for (let i = 0; i < 500 && l.length < want; i++) { const d = r.int(4), n = r() < .28 ? 3 : 2, [dx, dy] = DIR[d], x = r.int(W), y = r.int(H), c = Array.from({ length: n }, (_, j) => [x - dx * j, y - dy * j]); if (c.some(([u, v]) => u < 0 || v < 0 || u >= W || v >= H || a[v * W + u] >= 0)) continue; let u = x + dx, v = y + dy, ok = true, far = 0; while (u >= 0 && v >= 0 && u < W && v < H) { if (a[v * W + u] >= 0) { ok = false; break; } far++; u += dx; v += dy; } if (!ok || !far && r() < .6) continue; for (const [p, q] of c) a[q * W + p] = l.length; l.push({ x, y, d, n, col: INKS[r.int(INKS.length)] }); }
    const hard = l.length * 10 + l.filter((c, i) => { let u = c.x + DIR[c.d][0], v = c.y + DIR[c.d][1]; while (u >= 0 && v >= 0 && u < W && v < H) { if (a[v * W + u] >= 0) return true; u += DIR[c.d][0]; v += DIR[c.d][1]; } return false; }).length * 7; if (!best || hard > best.hard) best = { W, H, l, hard };
  } return best;
}
export class Park {
  constructor(seed) { this.seed = seed; this.k = -1; this.score = 0; this.next(); }
  next() { this.k++; Object.assign(this, lot(this.seed, this.k)); this.l.forEach(e => { e.on = true; }); this.n = this.l.length; }
  /** La voiture qui occupe une case. */
  at(x, y) { return this.l.find(e => { if (!e.on) return false; const [dx, dy] = DIR[e.d]; for (let j = 0; j < e.n; j++) if (e.x - dx * j === x && e.y - dy * j === y) return true; return false; }); }
  /** Cases libres devant elle, et celle qui bloque s'il y en a une. */
  ahead(e) { const [dx, dy] = DIR[e.d]; let x = e.x + dx, y = e.y + dy, n = 0; while (x >= 0 && y >= 0 && x < this.W && y < this.H) { const o = this.at(x, y); if (o) return { n, o }; n++; x += dx; y += dy; } return { n, o: null }; }
  go(e) { e.on = false; this.score++; const done = !this.l.some(o => o.on); if (done) this.score += 5; return done; }
  look() { return [this.W, this.H, ...this.l.filter(e => e.on).flatMap(e => [e.x, e.y, e.d, e.n, e.col])]; }
}
const peek = (c, m, x, y, s) => { const W = m?.[0] ?? 5, H = m?.[1] ?? 6, q = s / Math.max(W, H), X = x + (s - W * q) / 2, Y = y + (s - H * q) / 2; box(c, X, Y, W * q, H * q, 4, T.cell); if (m) for (let i = 2; i < m.length; i += 5) { const [u, v, d, n, k] = m.slice(i, i + 5), [dx, dy] = DIR[d], a = Math.min(u, u - dx * (n - 1)), b = Math.min(v, v - dy * (n - 1)); box(c, X + a * q + .6, Y + b * q + .6, (dx ? n : 1) * q - 1.2, (dy ? n : 1) * q - 1.2, q * .28, COL[k]); } };
export const parking = {
  id: 'parking', name: 'Parking', cat: 'tete', secs: 80, mini: [1, 1], peek, rule: 'Touche une voiture : elle sort tout droit, si rien ne la bloque.',
  how: 'Le même parking pour tous. Chaque voiture sortie vaut un point, un parking vidé cinq de plus, et le suivant est plus rempli. Une voiture bloquée cogne et te fait perdre un instant. Regarde où pointent les phares.',
  art: Q(3.400, 5, 3, 'K', .8) + Q(17.600, 5, 3, 'K', .8) + Q(3.400, 16, 3, 'K', .8) + Q(17.600, 16, 3, 'K', .8) + P('M8 1.500H16Q19 1.500 19 5V19Q19 22.500 16 22.500H8Q5 22.500 5 19V5Q5 1.500 8 1.500Z', 'R') + P('M7.200 7.500Q12 5.500 16.800 7.500L15.800 11H8.200Z', 'K') + P('M8.400 17H15.600L16.400 19.500H7.600Z', 'K') + O(7.600, 3.700, 1.200, 'Y') + O(16.400, 3.700, 1.200, 'Y'),
  client: g => new Garage(g),
  bot(b) { const s = new Park(b.seed); let at = 2, said = 0; return { tick(t) { if (!b.live()) return; if (t - said > .4) { said = t; b.snap(s.look()); } if (t < at) return; at = t + (2 - b.level * 1.25) * (.6 + b.rng() * .8); const l = s.l.filter(e => e.on), ok = l.filter(e => !s.ahead(e).o); if (b.rng() < (1 - b.level) * .3) { at += STUN; return; } if (s.go(b.rng.pick(ok))) { s.next(); at += .9; } b.score(s.score); } }; },
};
/** Une voiture vue du ciel, l'avant vers la droite, longue de n cases. */
export function car(c, x, y, a, n, q, col, { k = 1, lamp = 0 } = {}) {
  const L = n * q - q * .16, B = q * .74, f = COL[col], g = 'rgba(20,24,32,.78)'; c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); box(c, -L / 2 + q * .03, -B / 2 + q * .07, L, B, q * .2, 'rgba(0,0,0,.2)'); for (const u of [-.3, .3]) for (const v of [-1, 1]) box(c, u * L - q * .12, v * B * .5 - q * .06, q * .24, q * .12, q * .04, '#1B1E24'); box(c, -L / 2, -B / 2, L, B, q * .22, shade(f, -.16)); box(c, -L / 2 + q * .03, -B / 2 + q * .05, L - q * .06, B - q * .1, q * .19, f);
  const van = n > 2, w0 = van ? -L * .44 : -L * .34, w1 = van ? L * .3 : L * .16; box(c, w0, -B * .37, w1 - w0 + q * .1, B * .74, q * .13, g); box(c, w0 + q * .1, -B * .4, w1 - w0 - q * .13, B * .8, q * .1, shade(f, .12)); if (van) for (let i = 0; i < 3; i++) box(c, w0 + q * .3 + i * q * .55, -B * .3, q * .06, B * .6, q * .03, shade(f, -.08)); for (const v of [-1, 1]) { box(c, L / 2 - q * .09, v * B * .32 - q * .07, q * .08, q * .14, q * .03, '#FFF3C4'); box(c, -L / 2 + q * .01, v * B * .32 - q * .07, q * .07, q * .14, q * .03, '#B32B1E'); if (lamp > 0) { c.globalAlpha = lamp * .28; c.fillStyle = '#FFE27A'; c.beginPath(); c.moveTo(L / 2, v * B * .32 - q * .05); c.lineTo(L / 2 + q * .9, v * B * .32 - q * .3); c.lineTo(L / 2 + q * .9, v * B * .32 + q * .3); c.lineTo(L / 2, v * B * .32 + q * .05); c.fill(); c.globalAlpha = 1; } }
  // Une flèche sur le toit : on voit d'un coup d'œil où elle va
  c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = q * .085; c.lineCap = c.lineJoin = 'round'; const m = (w0 + w1) / 2, z = q * .13; c.beginPath(); c.moveTo(m - z * 1.5, 0); c.lineTo(m + z * 1.3, 0); c.moveTo(m + z * .3, -z); c.lineTo(m + z * 1.3, 0); c.lineTo(m + z * .3, z); c.stroke(); c.restore();
}
class Garage {
  constructor(g) { this.g = g; this.s = new Park(g.seed); this.out = []; this.stop = 0; this.born = performance.now(); this.puff = []; g.snap?.(this.s.look()); }
  layout() { this.A = this.g.area; this.fit(); }
  fit() { const A = this.A, { W, H } = this.s, lie = this.lie = A.w > A.h * 1.15, nx = lie ? H : W, ny = lie ? W : H; this.q = Math.min((A.w - 60) / nx, (A.h - 56) / ny, 82); this.w = nx * this.q; this.h = ny * this.q; this.x = (A.x ?? 0) + (A.w - this.w) / 2; this.y = A.y + (A.h - this.h) / 2; }
  /** Centre d'une voiture avancée de v cases, et son cap à l'écran. En largeur, le parking est couché. */
  pos(e, v = 0) { const [dx, dy] = DIR[e.d], q = this.q, x = (e.x + .5 - dx * (e.n - 1) / 2 + dx * v) * q, y = (e.y + .5 - dy * (e.n - 1) / 2 + dy * v) * q, a = e.d * Math.PI / 2; return this.lie ? [this.x + y, this.y + x, Math.PI / 2 - a] : [this.x + x, this.y + y, a]; }
  down(p) {
    const g = this.g, s = this.s, n = performance.now(); if (n < this.stop || this.done) return; let x = Math.floor((p.x - this.x) / this.q), y = Math.floor((p.y - this.y) / this.q); if (this.lie) [x, y] = [y, x]; const e = s.at(x, y); if (!e) return; const k = s.ahead(e);
    if (k.o) { e.bump = { t: n, n: k.n + .12 }; k.o.hit = { t: n + 60 + k.n * 45, d: e.d }; this.stop = n + STUN * 1000; setTimeout(() => { if (g.over) return; g.sfx('hit', { vol: .7 }); g.buzz('twice'); g.fx.shake(8); }, 60 + k.n * 45); return; }
    const done = s.go(e); this.out.push({ e, t: n }); g.score(s.score); this.run = n - (this.last ?? 0) < 1600 ? (this.run ?? 0) + 1 : 0; this.last = n; g.note(Math.min(14, this.run), { vol: .7 }); g.sfx('swish', { vol: .5, rate: .8 + Math.random() * .2 }); g.buzz('click'); if (done) { this.done = n; g.gain(5, g.W / 2, this.y + this.h / 2, { size: 46 }); chord(4, 5, .9); g.buzz('heavy'); } g.snap(s.look());
  }
  draw(c, dt) { const n = performance.now(); if (this.done && n - this.done > 780) { this.done = 0; this.out = []; this.s.next(); this.born = n; this.fit(); this.g.sfx('join', { vol: .5 }); this.g.snap(this.s.look()); } this.paint(c, dt, n); }
  paint(c, dt, n) {
    const { q, s } = this, D = T.dark, m = q * .5; box(c, this.x - m, this.y - m, this.w + 2 * m, this.h + 2 * m, q * .34, D ? '#23272E' : '#D3D7DE'); box(c, this.x - m * .3, this.y - m * .3, this.w + m * .6, this.h + m * .6, q * .18, D ? '#2D323B' : '#E6E9ED'); c.fillStyle = D ? '#3A414C' : '#fff'; const nx = this.lie ? s.H : s.W, ny = this.lie ? s.W : s.H; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { c.fillRect(this.x + i * q - q * .09, this.y + j * q - 1, q * .18, 2); c.fillRect(this.x + i * q - 1, this.y + j * q - q * .09, 2, q * .18); }
    s.l.forEach((e, i) => { if (!e.on) return; const k = ease.back(clamp((n - this.born - i * 26) / 260, 0, 1)); if (k <= .02) return; let v = 0, dx = 0, dy = 0, w = 0; if (e.bump) { const u = (n - e.bump.t) / 1000, go = .06 + e.bump.n * .045; if (u < go) v = e.bump.n * (u / go); else if (u < go + .3) v = e.bump.n * (1 - ease.out((u - go) / .3)); else e.bump = null; } if (e.hit && n > e.hit.t) { const u = (n - e.hit.t) / 320; if (u > 1) e.hit = null; else { const z = Math.sin(u * 14) * (1 - u) * q * .07, [a, b] = DIR[e.hit.d]; dx = (this.lie ? b : a) * z; dy = (this.lie ? a : b) * z; w = Math.sin(u * 14) * (1 - u) * .06; } } const [x, y, a] = this.pos(e, v); car(c, x + dx, y + dy, a + w, e.n, q, e.col, { k }); });
    this.out = this.out.filter(o => n - o.t < 900); for (const o of this.out) { const u = (n - o.t) / 1000, v = u * u * 26 + u * 3, [x, y, a] = this.pos(o.e, v); if (n - (o.p ?? 0) > 45 && u < .4) { o.p = n; const L = o.e.n * q * .5; this.puff.push({ x: x - Math.cos(a) * L, y: y - Math.sin(a) * L, t: n }); } c.globalAlpha = clamp((.9 - u) * 5, 0, 1); car(c, x, y, a, o.e.n, q, o.e.col, { lamp: 1 }); c.globalAlpha = 1; }
    this.puff = this.puff.filter(p => n - p.t < 420); for (const p of this.puff) { const u = (n - p.t) / 420; c.globalAlpha = .4 * (1 - u); dot(c, p.x, p.y, q * (.08 + u * .16), T.sub); c.globalAlpha = 1; }
  }
}
{ let v = null, was = 1e9, at = 0; parking.demo = [7, (c, t) => { const n = performance.now(); if (t < was) { v = Object.create(Garage.prototype); Object.assign(v, { s: new Park(4), out: [], puff: [], born: -1e4, A: { x: 0, y: 0, w: 100, h: 100 } }); Object.assign(v.s, lot(4, 0)); v.s.l.forEach(e => { e.on = true; }); v.fit = Garage.prototype.fit; v.q = 88 / Math.max(v.s.W, v.s.H); v.lie = false; v.w = v.s.W * v.q; v.h = v.s.H * v.q; v.x = (100 - v.w) / 2; v.y = (100 - v.h) / 2; at = .8; } was = t; if (t > at) { at = t + .75; const e = v.s.l.find(o => o.on && !v.s.ahead(o).o), b = v.s.l.find(o => o.on && v.s.ahead(o).o); if (b && (t * 10 | 0) % 3 === 0) { const k = v.s.ahead(b); b.bump = { t: n, n: k.n + .12 }; k.o.hit = { t: n + 60 + k.n * 45, d: b.d }; } else if (e) { v.s.go(e); v.out.push({ e, t: n }); } } v.paint(c, .016, n); }]; }
