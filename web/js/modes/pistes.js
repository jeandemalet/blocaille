// Mini-golf et quilles : une bille qu'on lance, et des rebonds.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease, sac } from '../core/util.js';
import { line } from '../core/mini.js';
import { aide } from './aide.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const TAU = Math.PI * 2, H = 150;

/* ---------- Mini-golf ----------
 * w murs, p plots, s sable, e eau, m blocs mobiles [x, y, w, h, course, durée], k barres qui tournent [x, y, demi-longueur, vitesse] */
const BR = 2.3, HR = 4, IN = 5, FORCE = 190, PULL = 40, LID = 3;
const MAPS = [
  [r => ({ b: [50, 124], h: [r.range(28, 72), 34] })],
  [r => ({ b: [50, 124], h: [50, 28], w: [[30, 70, 40, 7]] }), r => ({ b: [r.range(25, 75), 126], h: [50, 26], w: [[5, 72, 32, 7], [63, 72, 32, 7]] }), r => ({ b: [50, 126], h: [r.range(30, 70), 26], p: [[30, 66, 5], [50, 56, 5], [70, 66, 5], [40, 86, 5], [60, 86, 5]] })],
  [r => ({ b: [50, 126], h: [r.range(28, 72), 28], e: [[5, 66, 32, 17], [63, 66, 32, 17]] }), r => ({ b: [r.range(30, 70), 126], h: [50, 24], s: [[24, 40, 52, 22]], p: [[16, 50, 5], [84, 50, 5]] }), () => ({ b: [24, 126], h: [22, 30], w: [[5, 62, 58, 7]] })],
  [r => ({ b: [24, 128], h: [r.range(60, 80), 22], w: [[5, 94, 54, 7], [41, 54, 54, 7]] }), () => ({ b: [50, 126], h: [50, 26], m: [[33, 70, 34, 7, 26, 3]] }), r => ({ b: [50, 128], h: [r.range(35, 65), 24], k: [[50, 72, 24, r.pick([-1.5, 1.5])]] })],
  [() => ({ b: [50, 128], h: [50, 24], m: [[20, 92, 30, 7, 24, 3.2], [50, 56, 30, 7, -24, 2.6]] }), () => ({ b: [50, 128], h: [50, 28], e: [[30, 52, 40, 22]], p: [[17, 63, 5], [83, 63, 5]] }), () => ({ b: [50, 128], h: [50, 36], w: [[30, 52, 41, 6], [65, 18, 6, 35]], p: [[16, 78, 5]] }), r => ({ b: [50, 128], h: [50, 24], k: [[28, 74, 17, 1.8], [72, 74, 17, -1.8]], s: [[36, 44, 28, 12]] })],
];
const flip = m => { const f = l => (l ?? []).map(([x, y, w, ...o]) => [100 - x - w, y, w, ...o]); return { b: [100 - m.b[0], m.b[1]], h: [100 - m.h[0], m.h[1]], w: f(m.w), s: f(m.s), e: f(m.e), m: (m.m ?? []).map(([x, y, w, h, a, p]) => [100 - x - w, y, w, h, -a, p]), p: (m.p ?? []).map(([x, y, r]) => [100 - x, y, r]), k: (m.k ?? []).map(([x, y, l, w]) => [100 - x, y, l, -w]) }; };
const within = (l, x, y) => l.some(([a, b, w, h]) => x > a && x < a + w && y > b && y < b + h);
class Golf extends Play {
  constructor(seed) { super(seed, 7301); this.H = H; this.n = -1; this.wait = 1; this.lid = -9; this.tee(0); }
  tee(t) { const { r } = this; this.n++; const l = MAPS[Math.min(this.n, MAPS.length - 1)]; let m = this.n < MAPS.length ? r.pick(l) : r.pick(r.pick(MAPS.slice(1))); m = flip(m(r)); this.o = r() < .5 ? flip(m) : m; this.b = { x: this.o.b[0], y: this.o.b[1], vx: 0, vy: 0 }; this.hits = 0; this.at = t; this.done = 0; this.wet = 0; this.from = [this.b.x, this.b.y]; this.A = null; }
  slide(m, t) { const [x, y, w, h, a, p] = m, q = t / p * TAU; return [x + a * Math.sin(q), y, w, h, a * Math.cos(q) * TAU / p]; }
  /** Un pas de la bille. Rend 'trou', 'eau', ou la force d'un choc. */
  roll(b, t, dt) {
    const o = this.o; let sp = Math.hypot(b.vx, b.vy), hit = 0; if (sp > 0) { const f = (34 + .5 * sp) * (within(o.s, b.x, b.y) ? 4.5 : 1), k = Math.max(0, sp - f * dt) / sp; b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; }
    const away = (nx, ny, d, e, ux = 0, uy = 0) => { b.x += nx * d; b.y += ny * d; const v = (b.vx - ux) * nx + (b.vy - uy) * ny; if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; hit = Math.max(hit, -v); } }, lo = IN + BR; if (b.x < lo) away(1, 0, lo - b.x, .8); if (b.x > 100 - lo) away(-1, 0, b.x - 100 + lo, .8); if (b.y < lo) away(0, 1, lo - b.y, .8); if (b.y > H - lo) away(0, -1, b.y - H + lo, .8);
    const rect = ([x, y, w, h], u = 0) => { const cx = clamp(b.x, x, x + w), cy = clamp(b.y, y, y + h), dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy); if (d >= BR) return; if (d > .001) return away(dx / d, dy / d, BR - d, .8, u); const l = [[b.x - x, -1, 0], [x + w - b.x, 1, 0], [b.y - y, 0, -1], [y + h - b.y, 0, 1]].sort((p, q) => p[0] - q[0])[0]; away(l[1], l[2], l[0] + BR, .8, u); };
    for (const w of o.w) rect(w); for (const m of o.m) { const s = this.slide(m, t); rect(s, s[4]); } for (const [x, y, r] of o.p) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1; if (d < r + BR) away(dx / d, dy / d, r + BR - d, 1); }
    for (const [x, y, l, w] of o.k) { const a = w * t, ux = Math.cos(a), uy = Math.sin(a), k = clamp((b.x - x) * ux + (b.y - y) * uy, -l, l), dx = b.x - x - ux * k, dy = b.y - y - uy * k, d = Math.hypot(dx, dy) || 1; if (d < BR + 2.4) away(dx / d, dy / d, BR + 2.4 - d, .75, -uy * k * w, ux * k * w); }
    sp = Math.hypot(b.vx, b.vy); if (sp < 3) b.vx = b.vy = 0; if (within(o.e, b.x, b.y)) return 'eau'; const dx = o.h[0] - b.x, dy = o.h[1] - b.y, d = Math.hypot(dx, dy); if (t > this.lid) { if (d < HR - .4 && sp < 112) return 'trou'; if (d < HR + 2 && sp < 45 && d > .1) { b.vx += dx / d * 110 * dt; b.vy += dy / d * 110 * dt; } } return hit;
  }
  recv() { this.lid = Math.max(this.lid, this.t) + LID; }
  get rest() { return !this.done && !this.wet && !this.b.vx && !this.b.vy && this.t > this.at + .3; }
  hit(a, k) { this.b.vx = Math.cos(a) * FORCE * k; this.b.vy = Math.sin(a) * FORCE * k; this.from = [this.b.x, this.b.y]; this.hits++; this.ev.push(['sfx', 'drop', { vol: .4 + k * .4, rate: 1.7 }, 'click']); }
  /** Direction et force du tir en cours. */
  get pull() { const A = this.A; if (!A) return null; const dx = A.x - A.X, dy = A.y - A.Y, l = Math.hypot(dx, dy); return l < 4 ? null : [Math.atan2(dy, dx), Math.min(1, l / PULL)]; }
  down(x, y) { this.A = { x, y, X: x, Y: y }; } move(x, y) { if (this.A) { this.A.X = x; this.A.Y = y; } } up(x, y, id, off) { const p = this.pull; this.A = null; if (p && !off && this.rest) this.hit(...p); }
  step(dt) {
    const t = this.t += dt, { b } = this; if (this.done) { if (t > this.done) this.tee(t); return; } if (this.wet) { if (t > this.wet) { this.wet = 0; [b.x, b.y] = this.from; this.at = t - .1; } return; }
    const e = this.roll(b, t, dt); if (e === 'eau') { b.vx = b.vy = 0; this.wet = t + .55; this.hits++; this.ev.push(['ring', 5, b.x, b.y, 40], ['burst', 5, b.x, b.y, 14, 200, 7], ['sfx', 'splash', { vol: .7 }, 'twice']); return; }
    if (e === 'trou') { const n = this.hits, v = [0, 6, 4, 3, 2][n] ?? 1, [x, y] = this.o.h; b.vx = b.vy = 0; this.sunk = t; this.done = t + .8; this.add(v, x, y); this.ev.push(['burst', 0, x, y, n < 2 ? 34 : 14, n < 2 ? 420 : 260, 9], ['ring', 3, x, y, n < 2 ? 120 : 60], ['sfx', n < 2 ? 'win' : 'done', { vol: .7 }, 'heavy']); if (n < 2) this.ev.push(['say', 'En un coup', 50, y + 16, 3], ...this.n ? [['send', 1]] : []); return; }
    if (e > 6) this.ev.push(['sfx', 'tap', { vol: Math.min(.7, e / 160), rate: 1.2 }, e > 40 ? 'tick' : undefined]); if (this.hits > 7 && this.rest) { this.done = t + .5; this.sunk = 0; this.ev.push(['say', 'Trou suivant', 50, 70]); }
  }
  /** Un essai imaginé par appel ; le meilleur est joué, avec un peu de tremblement. */
  auto() {
    if (this.t < this.wait || !this.rest) return; const { rb, lv, o, b } = this, i = this.nth ?? 0; if (i < 12 + lv * 20) {
      this.nth = i + 1; if (!i) this.top = null; const to = Math.atan2(o.h[1] - b.y, o.h[0] - b.x), D = Math.hypot(o.h[1] - b.y, o.h[0] - b.x), a = i < 6 ? to + (i - 2.5) * .02 : i < 14 ? to + (rb() - .5) * 1.2 : rb() * TAU, k = clamp(i < 6 ? (D + 12 + i * 8) / 175 : .3 + rb() * .7, .08, 1), c = { ...b, vx: Math.cos(a) * FORCE * k, vy: Math.sin(a) * FORCE * k }; let q = this.t, e; for (let j = 0; j < 160; j++) { q += 1 / 50; e = this.roll(c, q, 1 / 50); if (typeof e === 'string' || !c.vx && !c.vy) break; }
      const v = e === 'trou' ? -200 + rb() * 20 : e === 'eau' ? 300 : Math.hypot(c.x - o.h[0], c.y - o.h[1]) + (o.w.length && c.y > 75 ? 40 : 0); if (!this.top || v < this.top.v) this.top = { v, a, k }; return;
    }
    const m = this.top, z = .03 + (1 - lv) * .2; this.nth = 0; this.hit(m.a + (rb() - .5) * z, clamp(m.k * (1 + (rb() - .5) * z * 1.5), .05, 1)); this.wait = this.t + .4 + (1 - lv) * 1.2 + rb() * .5;
  }
  look() { const { o, b } = this, l = [o.h[0], o.h[1], 5, 9, b.x, b.y, 4.5, 7]; for (const [x, y, w, h] of [...o.w, ...o.m.map(m => this.slide(m, this.t))]) for (let i = 0; i < 4; i++) w > h ? l.push(x + w * (i + .5) / 4, y + h / 2, 3.5, 8) : l.push(x + w / 2, y + h * (i + .5) / 4, 3.5, 8); for (const [x, y] of o.p) l.push(x, y, 5, 7); for (const [x, y, k, w] of o.k) for (let i = -2; i < 3; i++) l.push(x + Math.cos(w * this.t) * k * i / 2, y + Math.sin(w * this.t) * k * i / 2, 3, 1); return l; }
}
const GREEN = () => T.dark ? ['#587549', '#527044'] : ['#C5D9A4', '#BBD198'], WOOD = '#B98A5E';
const slab = (c, x, y, w, h, col) => { c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.roundRect(x + .8, y + 2, w, h, 1.6); c.fill(); box(c, x, y, w, h, 1.6, shade(col, -.28)); box(c, x, y - 1.2, w, h, 1.6, col); };
class GolfView extends Stand {
  after(c, t) { if (this.s.A || this.s.n) this.gestu = true; if (this.g.plays && !this.gestu && t > .2 && t < 7) aide(c, 'Tire en arrière, puis lâche', this.F.x + this.F.w / 2, this.F.y + this.F.h - 24, 15); }
  world(c, s, t) {
    const o = s.o, G = GREEN(), k = ease.out(clamp((s.t - s.at) / .32, 0, 1)); box(c, 0, 0, 100, H, 0, WOOD); box(c, 1.6, 1.6, 96.8, H - 3.2, 4, shade(WOOD, -.2)); box(c, IN, IN, 90, H - IN * 2, 2.5, G[0]); c.save(); c.beginPath(); c.roundRect(IN, IN, 90, H - IN * 2, 2.5); c.clip(); c.fillStyle = G[1]; for (let i = 0; i < 5; i++) c.fillRect(IN, IN + i * 28 + 14, 90, 14); c.translate((1 - k) * 100, 0);
    for (const [x, y, w, h] of o.s) { box(c, x, y, w, h, 7, T.dark ? '#B9A26C' : '#DCC58A'); box(c, x + 1, y + 1.6, w - 2, h - 2.4, 6, T.dark ? '#CDB67F' : '#EBD7A0'); for (let i = 0; i < w * h / 60; i++) dot(c, x + 5 + (i * 37 % (w - 9)), y + 4 + (i * 23 % (h - 7)), .45, 'rgba(120,90,40,.35)'); }
    for (const [x, y, w, h] of o.e) { box(c, x, y, w, h, 5, T.dark ? '#35718A' : '#6FB0C4'); box(c, x + .8, y + 1.8, w - 1.6, h - 2.4, 4.4, T.dark ? '#418199' : '#8CC3D3'); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = .7; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const X = x + 5 + (i * 11 + Math.sin(s.t + i * 2) * 2) % (w - 10), Y = y + 5 + i * (h - 9) / 2.4; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + 2, Y - 1.4, X + 4, Y); c.stroke(); } }
    const [hx, hy] = o.h, lid = clamp((s.lid - s.t) * 5, 0, 1); dot(c, hx, hy + .5, HR + .5, shade(G[1], -.14)); dot(c, hx, hy, HR, '#23272E'); if (lid) { dot(c, hx, hy, (HR + .8) * lid, shade(COL[8], -.2)); dot(c, hx, hy - .5, (HR + .4) * lid, COL[8]); line(c, T.panel, .9, [hx - 1.6 * lid, hy - 2.1 * lid], [hx + 1.6 * lid, hy + 1.1 * lid]); line(c, T.panel, .9, [hx + 1.6 * lid, hy - 2.1 * lid], [hx - 1.6 * lid, hy + 1.1 * lid]); }
    const p = s.pull ?? null, b = s.b; if (p && s.rest) { const [a, f] = p, n = 4 + Math.round(f * 9), col = f > .8 ? COL[1] : f > .45 ? COL[7] : COL[3]; for (let i = 1; i <= n; i++) dot(c, b.x + Math.cos(a) * (3 + i * 3.6), b.y + Math.sin(a) * (3 + i * 3.6), 1.15 - i / n * .55, col); line(c, 'rgba(255,255,255,.55)', 1, [b.x, b.y], [b.x - Math.cos(a) * f * 14, b.y - Math.sin(a) * f * 14]); }
    if (s.done && s.sunk) { const q = clamp((s.t - s.sunk) / .22, 0, 1); if (q < 1) { const x = lerp(b.x, hx, q), y = lerp(b.y, hy, q); dot(c, x, y, BR * (1 - q * .6), '#fff'); } } else if (s.wet) dot(c, b.x, b.y, BR * clamp((s.wet - s.t) / .55, 0, 1), '#fff'); else { c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(b.x + .6, b.y + 1.3, BR, BR * .8, 0, 0, 7); c.fill(); dot(c, b.x, b.y, BR, '#D5DAE2'); dot(c, b.x - .15, b.y - .3, BR * .9, '#fff'); if (s.rest && !s.A) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .6; c.beginPath(); c.arc(b.x, b.y, BR + 1.6 + Math.sin(s.t * 5) * .5, 0, 7); c.stroke(); } }
    for (const w of o.w) slab(c, ...w.slice(0, 4), WOOD); for (const m of o.m) slab(c, ...s.slide(m, s.t).slice(0, 4), COL[6]); for (const [x, y, r] of o.p) { dot(c, x + .8, y + 1.8, r, 'rgba(0,0,0,.16)'); dot(c, x, y, r, shade(COL[7], -.28)); dot(c, x, y - 1, r, COL[7]); dot(c, x, y - 1, r * .45, '#fff'); }
    for (const [x, y, l, w] of o.k) { const a = w * s.t, X = Math.cos(a) * l, Y = Math.sin(a) * l; line(c, 'rgba(0,0,0,.16)', 5, [x - X + .8, y - Y + 2], [x + X + .8, y + Y + 2]); line(c, shade(COL[1], -.28), 5, [x - X, y - Y], [x + X, y + Y]); line(c, COL[1], 5, [x - X, y - Y - 1.2], [x + X, y + Y - 1.2]); dot(c, x, y - 1.2, 1.7, '#fff'); }
    line(c, '#EEF1F5', .9, [hx, hy], [hx, hy - 17]); const f = COL[SLOT[this.g?.id ?? 1]], g = Math.sin(s.t * 4) * .8; c.fillStyle = f; c.beginPath(); c.moveTo(hx, hy - 17); c.quadraticCurveTo(hx + 4.5, hy - 17.5 + g, hx + 9.5, hy - 13.6 + g); c.lineTo(hx, hy - 10.4); c.fill(); c.restore();
    for (let i = 0; i < s.hits; i++) dot(c, 8 + i * 4.2, H - 2.6, 1.4, '#fff');
  }
}
export const golf = stand({
  id: 'golf', name: 'Mini-golf', rule: 'Tire en arrière comme un lance-pierre, puis lâche. Le moins de coups possible.', secs: 90, aim: true, trio: true,
  how: 'Six points en un coup, quatre en deux, trois en trois. Un trou en un coup bouche celui d\'un adversaire pendant trois secondes. L\'eau coûte un coup de plus.',
  art: P('M2 19Q12 14 22 19V22.500H2Z', 'G') + L('M15 18V3', 'K', 1.800) + P('M15 2.500L22 5.800L15 9Z', 'R') + O(6.500, 15.500, 2.600, 'Y'), demo: booth(Golf, GolfView, { seed: 3, from: 6, secs: 8, zoom: .667, left: -25 }),
}, Golf, GolfView);

/* ---------- Quilles ---------- */
const LX = 12, RX = 88, PR = 3.9, FR = 7, BY = 134, RACKS = [
  () => [[50, 52], [42.5, 39], [57.5, 39], [35, 26], [50, 26], [65, 26], [27.5, 13], [42.5, 13], [57.5, 13], [72.5, 13]],
  () => Array.from({ length: 10 }, (_, i) => [50 + Math.cos(i / 10 * TAU) * 20, 32 + Math.sin(i / 10 * TAU) * 20]),
  () => [[50, 52], [41, 42], [59, 42], [32, 32], [50, 32], [68, 32], [41, 22], [59, 22], [50, 12], [50, 42]],
  () => [[30, 48], [38, 40], [46, 32], [54, 24], [62, 16], [70, 48], [62, 40], [54, 40], [38, 24], [30, 16]],
  () => [0, 1, 2, 3, 4].flatMap(i => [[28 + i * 11, 40 + (i % 2) * 5], [28 + i * 11, 20 + (i % 2) * 5]]),
  () => [[38, 20], [50, 20], [62, 20], [38, 32], [50, 32], [62, 32], [38, 44], [50, 44], [62, 44], [50, 9]], () => [0, 1, 2, 3, 4].flatMap(i => [[36, 11 + i * 10], [64, 11 + i * 10]]), () => [[30, 12], [40, 22], [60, 22], [70, 12], [50, 32], [40, 42], [60, 42], [30, 52], [70, 52], [50, 12]],
  () => [[50, 13], [42.5, 26], [57.5, 26], [35, 39], [50, 39], [65, 39], [27.5, 52], [42.5, 52], [57.5, 52], [72.5, 52]], () => [[28, 16], [36, 16], [32, 25], [64, 16], [72, 16], [68, 25], [46, 40], [54, 40], [50, 49], [50, 12]], () => [[28, 50], [36, 44], [44, 38], [52, 32], [60, 26], [68, 20], [28, 20], [36, 14], [60, 48], [68, 42]],
];
/** La grande dernière, les boules qui sortent de l'ordinaire, et ce qu'on glisse sur la piste d'un autre. */
const BIG = [0, 1, 2, 3, 4].flatMap(i => Array.from({ length: i + 1 }, (_, j) => [50 + (j - i / 2) * 13, 52 - i * 10.4])), BOWL = { geante: ['Boule géante !', 11.5], feu: ['Boule de feu !', FR], triple: ['Trois boules !', 5.4] }, TRAP = [0, 'Un bloc sur ta piste', 'De l\'huile sur ta piste', 'Des quilles de plomb'], QS = 65;
class Quilles extends Play {
  constructor(seed) { super(seed, 7302); this.H = H; this.plan = sac(seed, RACKS, 10, 5); this.n = -1; this.wait = 1; this.bx = 50; this.sd = seed; this.traps = []; this.dbl = false; this.sent = 0; const d = rng(mix(seed, 303)); this.bowls = d.shuffle(Object.keys(BOWL)); this.gifts = d.shuffle([1, 2, 3]); this.rack(0); }
  /** Un jeu de quilles : l'or dès le deuxième, une bombe de temps en temps, et la grande figure pour finir. */
  rack(t) {
    const n = ++this.n, d = rng(mix(this.sd, 80 + n)), big = this.big = !this.last && t > QS - 18; if (big) this.last = true; const l = big ? BIG : this.plan[n % 10](), or = big ? [4, 12] : n ? [d.int(10)] : [], bomb = big ? 7 : n > 1 && d() < .6 ? d.int(10) : -1; this.trap = this.traps.shift() ?? 0;
    this.p = l.map(([x, y], i) => ({ x: 50 + (x - 50) * 1.28, y: y * 1.12 + 3, vx: 0, vy: 0, d: 0, a: 0, k: or.includes(i) ? 'or' : i === bomb ? 'bombe' : this.trap === 3 && i < 3 ? 'plomb' : '' })); this.turn = 0; this.at = t; this.b = null; this.more = []; this.block = this.trap === 1; this.oil = this.trap === 2 ? { x: 50 + (d() - .5) * 30, s: d() < .5 ? -1 : 1 } : null; this.bowl = n % 3 === 2 ? this.bowls[(n / 3 | 0) % 3] : null;
    if (big) this.ev.push(['say', 'La grande figure !', 50, 78, 3], ['sfx', 'done', { vol: .5 }]); else if (this.trap) this.ev.push(['say', TRAP[this.trap], 50, 100, 1]); if (this.bowl && !big) this.ev.push(['say', BOWL[this.bowl][0], 50, 118, 7]);
  }
  get ready() { return !this.b && !this.end && this.t > this.at + .35; }
  stone(t) { return 50 + Math.sin(t * 1.7) * 25; }
  recv(k) { this.traps.push(k); }
  throwIt(x, a, v, e) { if (!this.ready) return; const w = this.turn ? null : this.bowl, mk = q => ({ x: x + q * 9, y: BY, vx: Math.sin(a + q * .07) * v, vy: -Math.cos(a) * v, e, rot: 0, w, r: w ? BOWL[w][1] : FR }); this.b = mk(0); this.more = w === 'triple' ? [mk(-1), mk(1)] : []; this.low = 0; if (w === 'feu') this.ev.push(['sfx', 'zap', { vol: .4, rate: .7 }]); this.ev.push(['sfx', 'swish', { vol: .5, rate: .7 }, 'click']); }
  down(x, y) { this.F = [[x, y, this.t]]; if (this.ready) this.bx = clamp(x, LX + FR, RX - FR); }
  move(x, y) { const F = this.F; if (!F) return; F.push([x, y, this.t]); if (F.length > 40) F.shift(); if (this.ready && Math.abs(y - F[0][1]) < 7) this.bx = clamp(x, LX + FR, RX - FR); }
  /** Direction, vitesse et effet lus sur la fin du geste. */
  up(x, y, id, off) { const F = this.F; this.F = null; if (!F || off || !this.ready) return; const l = F.filter(p => this.t - p[2] < .2), a = l[0] ?? F[0], dx = x - a[0], dy = y - a[1], d = Math.hypot(dx, dy); if (dy > -6) return; const m = l[l.length >> 1] ?? a, a1 = Math.atan2(m[0] - a[0], Math.max(.5, a[1] - m[1])), a2 = Math.atan2(x - m[0], Math.max(.5, m[1] - y)), ang = Math.atan2(dx, -dy); this.throwIt(this.bx, clamp(ang * .8, -.36, .36), clamp(70 + d / Math.max(.05, this.t - a[2]) * .32, 125, 205), clamp((a2 - a1) * 34, -46, 46)); }
  /** La boule, les quilles, et tous leurs chocs. Rend le nombre de quilles touchées. */
  roll(bs, p, t, dt) {
    let n = 0; const knock = (q, vx, vy) => { const m = q.k === 'plomb' ? .3 : 1; q.vx += vx * m; q.vy += vy * m; if (!q.d && Math.hypot(q.vx, q.vy) > 9) { q.d = t; q.a = Math.atan2(q.vx, -q.vy); n++; if (q.k === 'bombe') { q.boom = t; for (const o of p) { const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy); if (o !== q && !o.gone && d < 30) knock(o, dx / d * 95, dy / d * 95); } } } };
    for (const b of bs) {
      if (!b.g) { b.vx += (b.e ?? 0) * dt; if (this.oil && b.y < 104 && b.y > 76 && Math.abs(b.x - this.oil.x) < 21) b.vx += this.oil.s * 125 * dt; if (b.x < LX || b.x > RX) { b.g = b.x < 50 ? 6.5 : 93.5; b.vx = 0; } } else b.x += (b.g - b.x) * Math.min(1, dt * 14); b.x += b.vx * dt; b.y += b.vy * dt;
      if (this.block && !b.g) { const x = this.stone(t), dx = b.x - x, dy = b.y - 88, d = Math.hypot(dx, dy) || 1; if (d < b.r + 7) { const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = x + nx * (b.r + 7); b.y = 88 + ny * (b.r + 7); if (v < 0) { b.vx -= 1.7 * v * nx; b.vy -= 1.7 * v * ny; b.vy = Math.min(b.vy, -45); b.k = 1; } } }
    }
    for (const q of p) if (q.vx || q.vy) { const f = Math.exp(-1.5 * dt); q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt; if (Math.hypot(q.vx, q.vy) < 3) q.vx = q.vy = 0; if (q.y < 2 && q.vy < 0) q.vy *= -.35; }
    for (const b of bs) if (!b.g) for (const q of p) { if (q.gone) continue; const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy) || 1; if (d > b.r + PR) continue; const nx = dx / d, ny = dy / d, v = (b.vx - q.vx) * nx + (b.vy - q.vy) * ny, back = b.w === 'feu' ? 0 : b.w === 'geante' ? 14 : 6; q.x = b.x + nx * (b.r + PR); q.y = b.y + ny * (b.r + PR); if (v > 0) { const j = v * 1.6 / (1 + (back ? 1 / back : 0)); knock(q, j * nx, j * ny); if (back) { b.vx -= j / back * nx; b.vy -= j / back * ny; } } }
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { const A = p[i], B = p[j]; if (A.gone || B.gone || !A.vx && !A.vy && !B.vx && !B.vy) continue; const R = PR * 2 + (A.d ? 1.3 : 0) + (B.d ? 1.3 : 0), dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1; if (d > R) continue; const nx = dx / d, ny = dy / d, v = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny; if (v > 0) { const k = v * .82; knock(A, -k * nx, -k * ny); knock(B, k * nx, k * ny); } const e = (R - d) / 2; if (A.d) { A.x -= nx * e; A.y -= ny * e; } if (B.d) { B.x += nx * e; B.y += ny * e; } } return n;
  }
  step(dt) {
    const t = this.t += dt, { b, p } = this; if (this.end) { for (const q of p) if (q.d && !q.gone) { q.x += q.vx * dt; q.y += q.vy * dt; } if (t > this.end) { this.end = 0; this.b = null; if (this.over) this.rack(t); else { for (const q of p) if (q.d) q.gone = true; this.turn = 1; this.at = t - .2; } } return; } if (!b) return;
    const bs = [b, ...this.more], g = b.g, n = this.roll(bs, p, t, dt); for (const o of bs) o.rot += -o.vy * dt / o.r; for (const q of p) if (q.boom && !q.heard) { q.heard = true; this.ev.push(['burst', 7, q.x, q.y, 24, 400, 11], ['ring', 7, q.x, q.y, 130], ['sfx', 'boom', { vol: .7 }, 'heavy'], ['shake', 11]); } if (bs.some(o => o.k)) { for (const o of bs) o.k = 0; this.ev.push(['sfx', 'hit', { vol: .7 }, 'heavy'], ['shake', 5]); } if (!g && b.g) this.ev.push(['sfx', 'bad', { vol: .5 }], ['sfx', 'drop', { vol: .5, rate: .6 }, 'twice']); if (n) { this.low += n; this.ev.push(['note', this.low + 2, .55], ['sfx', 'drop', { vol: .35 + n * .15, rate: 1.4 }, 'click'], ['shake', 2 + n]); }
    if (bs.every(b => b.y < -12 || b.y < 60 && Math.hypot(b.vx, b.vy) < 12)) { b.off ??= t; if (t - b.off > .3 && (t - b.off > 1.1 || p.every(q => q.gone || Math.hypot(q.vx, q.vy) < 14))) this.count(t); }
  }
  /** Le compte : une quille un point, l'or cinq, et double juste après un carreau. */
  count(t) {
    const down = this.p.filter(q => q.d && !q.gone), left = this.p.some(q => !q.d), pts = down.reduce((a, q) => a + (q.k === 'or' ? 5 : 1), 0) * (this.dbl ? 2 : 1), s = !left && !this.turn; this.over = !left || this.turn === 1; this.end = t + (this.over ? .5 : .3); if (pts) this.add(pts, 50, 66); this.dbl = s; if (left) return;
    this.add(s ? 5 : 3, 50, 82); this.ev.push(['say', s ? 'Carreau' : 'Réserve', 50, 46, 3], ['burst', 0, 50, 30, 34, 460, 11], ['ring', 3, 50, 30, 130], ['sfx', s ? 'win' : 'done', { vol: .7 }, 'heavy']); if (s) this.ev.push(['send', this.gifts[this.sent++ % 3]]);
  }
  auto() {
    if (this.t < this.wait || !this.ready) return; const { rb, lv } = this, i = this.nth ?? 0; if (i < 14) {
      this.nth = i + 1; if (!i) this.top = null; const up = this.p.filter(q => !q.d), x = clamp(50 + (rb() - .5) * 60, LX + FR, RX - FR), q = rb.pick(up), v = 150 + rb() * 50, a = clamp(Math.atan2(q.x + (rb() - .5) * 7 - x, BY - q.y), -.36, .36), B = { x, y: BY, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, e: 0, w: this.turn ? null : this.bowl, r: FR }, P2 = this.p.map(o => ({ ...o })); let n = 0, t = this.t; B.r = B.w ? BOWL[B.w][1] : FR; while (!this.block && !this.oil && B.y > 72) { B.x += B.vx / 60; B.y += B.vy / 60; t += 1 / 60; } for (let j = 0; j < 80 && B.y > -12; j++) { t += 1 / 60; this.roll([B], P2, t, 1 / 60); } n = P2.reduce((a, q) => a + (q.d && !q.gone ? q.k === 'or' ? 4 : 1 : 0), 0); n += rb() * (1 - lv) * 5; if (!this.top || n > this.top.n) this.top = { n, x, a, v }; return;
    }
    const m = this.top; this.nth = 0; this.bx = m.x; this.throwIt(m.x, m.a + (rb() - .5) * (.012 + (1 - lv) * .11), m.v, 0); this.wait = this.t + 2 + (1 - lv) * 1.1 + rb() * .5;
  }
  look() { const l = []; for (const q of this.p) if (!q.d) l.push(q.x, q.y, 4.6, q.k === 'or' ? 3 : q.k ? 9 : 0); if (this.b) l.push(this.b.x, this.b.y, 7.5, 7); else l.push(this.bx, BY, 7.5, 7); if (this.block) l.push(this.stone(this.t), 88, 7, 8); if (this.oil) l.push(this.oil.x, 90, 11, 6); return l; }
}
const SKIN = { '': ['#F8F9FB', 1], or: [COL[3], 9], bombe: ['#2A2E37', 1], plomb: ['#8B929E', 8] };
const quille = (c, x, y, k = 1, rot = 0, a = 1, kind = '', t = 0) => { c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) { c.translate(0, -1); c.rotate(rot); c.translate(0, 6); } c.scale(k, k); const body = d => { c.beginPath(); c.moveTo(-1.9 - d, 1.6); c.bezierCurveTo(-4.3 - d, -3.6, -3.1 - d, -5.4, -1.35 - d, -8.6); c.bezierCurveTo(-2.4 - d, -11.8, -1.4, -13.4 - d, 0, -13.4 - d); c.bezierCurveTo(1.4, -13.4 - d, 2.4 + d, -11.8, 1.35 + d, -8.6); c.bezierCurveTo(3.1 + d, -5.4, 4.3 + d, -3.6, 1.9 + d, 1.6); c.closePath(); c.fill(); }; c.fillStyle = 'rgba(30,24,20,.28)'; body(.45); c.fillStyle = SKIN[kind][0]; body(0); c.save(); c.clip(); c.fillStyle = 'rgba(40,50,70,.12)'; c.fillRect(1, -14, 5, 18); c.fillStyle = kind === 'or' ? '#8A6410' : kind === 'plomb' ? '#5D6470' : COL[1]; c.fillRect(-4, -9.5, 8, 1.1); c.fillRect(-4, -7.6, 8, 1.1); c.restore(); if (kind === 'bombe') { dot(c, 0, -14.4, 1.2 + Math.sin(t * 20) * .3, COL[7]); dot(c, 0, -14.4, .6, COL[3]); } c.restore(); };
class QuillesView extends Stand {
  after(c, t) { if (this.s.F) this.gestu = true; if (this.g.plays && !this.gestu && t > .2 && t < 7) aide(c, 'Lance la boule vers le haut', this.F.x + this.F.w / 2, this.F.y + this.F.h - 24, 15); }
  world(c, s, t) {
    const W1 = T.dark ? ['#9A7650', '#91704B'] : ['#E6C595', '#DFBC8A']; c.fillStyle = T.cell; c.fillRect(0, 0, 100, H); for (const x of [LX - 11, RX]) { box(c, x, -5, 11, H + 10, 0, T.dark ? '#16191E' : '#A9B0BC'); box(c, x + 1.8, -5, 7.4, H + 10, 0, T.dark ? '#0F1114' : '#98A0AD'); } for (let i = 0; i < 8; i++) { c.fillStyle = W1[i % 2]; c.fillRect(LX + i * 9.5, 0, 9.55, H); } c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(LX, 0, RX - LX, 3); c.fillStyle = COL[1]; c.globalAlpha = .6; c.fillRect(LX, 120, RX - LX, .8); c.globalAlpha = .45; for (let i = -2; i <= 2; i++) { const x = 50 + i * 14.5, y = 100 + Math.abs(i) * 4; c.fillStyle = shade(W1[0], -.4); c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 2, y); c.lineTo(x - 2, y); c.fill(); } c.globalAlpha = 1;
    const k = clamp((s.t - s.at) / .3, 0, 1), neu = !s.turn, me = COL[SLOT[this.g?.id ?? 1]], ball = (x, y, rot, sc = 1, w = null) => { const FR = w ? BOWL[w][1] : 7; if (w === 'feu') for (let i = 5; i > 0; i--) { c.globalAlpha = .5 - i * .07; dot(c, x + Math.sin(s.t * 30 + i) * 1.2, y + i * 3.4, FR * (1 - i * .11), COL[i % 2 ? 7 : 3]); c.globalAlpha = 1; } c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x + 1, y + 2, FR * sc, FR * .85 * sc, 0, 0, 7); c.fill(); const m = w === 'feu' ? COL[1] : me; dot(c, x, y, FR * sc, shade(m, -.28)); dot(c, x, y - .4, FR * .93 * sc, m); c.save(); c.beginPath(); c.arc(x, y - .4, FR * .93 * sc, 0, 7); c.clip(); for (const [a, b] of [[-1.7, 0], [1.7, 0], [0, 1.9]]) { const h = Math.sin(rot + b * .22), z = Math.cos(rot + b * .22); if (z > 0) dot(c, x + a, y - h * FR * .8, 1.1, 'rgba(0,0,0,.45)'); } c.globalAlpha *= .3; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - 2.6, y - 3.5, 1.9, 1.1, -.6, 0, 7); c.fill(); c.restore(); };
    const it = s.p.filter(q => !q.gone).map(q => [q.y, () => { if (!q.d) return quille(c, q.x, q.y - (neu ? (1 - ease.out(k)) * 26 : 0), 1.24, 0, neu ? k : 1, q.k, s.t); if (q.boom && s.t - q.boom > .1) return; const f = clamp((s.t - q.d) / .16, 0, 1), a = 1 - clamp((s.t - q.d - .65) / .35, 0, 1), e = Math.atan2(Math.sin(q.a), Math.cos(q.a)); if (a > 0) quille(c, q.x, q.y, 1.24, lerp(0, Math.abs(e) < .3 ? (q.x < 50 ? -1 : 1) * 1.25 : e, f), a, q.k, s.t); }]); if (s.block) { const x = s.stone(s.t); it.push([88, () => { dot(c, x + 1, 91, 7, 'rgba(0,0,0,.2)'); box(c, x - 6.8, 82.6, 13.6, 13.6, 2.8, shade(COL[8], -.28)); box(c, x - 6.8, 81, 13.6, 13.6, 2.8, COL[8]); line(c, T.panel, 1.3, [x - 2.7, 85.1], [x + 2.7, 90.5]); line(c, T.panel, 1.3, [x + 2.7, 85.1], [x - 2.7, 90.5]); }]); }
    if (s.oil) { const x = s.oil.x; c.fillStyle = T.dark ? 'rgba(80,60,130,.75)' : 'rgba(106,81,150,.5)'; c.beginPath(); c.ellipse(x, 90, 21, 13, 0, 0, 7); c.ellipse(x + 13, 82, 8, 5, 0, 0, 7); c.fill(); for (let i = 0; i < 3; i++) { const u = (s.t * .9 + i / 3) % 1, X = x + s.oil.s * (u * 24 - 12); c.globalAlpha = Math.sin(u * Math.PI); line(c, '#fff', 1.4, [X - 2 * s.oil.s, 86.500], [X + 1.4 * s.oil.s, 90], [X - 2 * s.oil.s, 93.500]); c.globalAlpha = 1; } }
    const b = s.b, w = s.turn ? null : s.bowl; if (b && !s.end) for (const o of [b, ...s.more]) it.push([o.y, () => ball(o.x, o.y, o.rot, 1, o.w)]); it.sort((p, q) => p[0] - q[0]).forEach(p => p[1]()); if (!b || s.end) { const f = s.F, e = s.end ? 0 : ease.back(clamp((s.t - s.at) / .3, 0, 1)); if (e > .02) { if (w === 'triple' && !s.end) for (const q of [-1, 1]) ball(s.bx + q * 9, BY + 2, .3, e, w); ball(s.bx, BY, .3, e, s.end ? null : w); if (s.dbl && !s.end) { const x = s.bx + 11, y = BY - 9; box(c, x - 6, y - 4.500, 12, 9.500, 3, shade(COL[3], -.25)); box(c, x - 6, y - 5, 12, 9, 3, COL[3]); text(c, '×2', x, y - .3, 6.5, '#16181D', { w: 800 }); } } if (s.ready && !f && !this.demo) for (let i = 0; i < 3; i++) { c.globalAlpha = clamp(Math.sin(s.t * 4 - i * .7), 0, 1) * .6; line(c, shade(W1[0], -.5), 1.1, [s.bx - 2.6, BY - 11.5 - i * 4.5], [s.bx, BY - 13.9 - i * 4.5], [s.bx + 2.6, BY - 11.5 - i * 4.5]); } c.globalAlpha = 1; }
  }
}
export const quilles = stand({
  id: 'quilles', name: 'Quilles', secs: QS, rule: 'Place la boule, puis lance-la d\'un coup de doigt vers le haut.', aim: true, trio: true,
  how: 'Deux lancers par jeu, un point par quille, cinq pour celle en or ; la quille noire explose et couche ses voisines. Tout d\'un coup, c\'est un carreau : cinq points de plus, la boule suivante compte double, et un adversaire hérite d\'un bloc, d\'une flaque d\'huile ou de quilles de plomb. Tout en deux : trois points de plus. Un jeu sur trois, la première boule est géante, en feu ou triple. Vers la fin arrive une grande figure de quinze quilles. Un geste courbé donne de l\'effet.',
  art: P('M8 13C6.300 9.500 7.300 8 8.500 6C7.700 3.500 8.600 1.500 10 1.500S12.300 3.500 11.500 6C12.700 8 13.700 9.500 12 13Z', 'K') + Q(8.200, 5, 3.600, 'R', .6) + O(15, 17, 5.800, 'B') + O(13.500, 15.200, .9, 'K') + O(16.200, 15.200, .9, 'K'), demo: booth(Quilles, QuillesView, { seed: 8, from: 3.2, secs: 7, zoom: .667, left: -25 }),
}, Quilles, QuillesView);
export { Quilles };
