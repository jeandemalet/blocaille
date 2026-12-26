// Alunissage : appuyer freine la chute, glisser penche la capsule. Un nouveau relief à chaque descente.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const H = 150, FOOT = 4.4, LEG = 6, PUSH = 27, SOFT = 17, SIDE = 9, FUEL = 100, WIDE = [0, 11.5, 8.6, 6.8], WORTH = [0, 5, 10, 15], PAD = [0, 5, 3, 1];
class Lune extends Play {
  constructor(seed) { super(seed, 7601); this.H = H; this.n = -1; this.on = false; this.goal = 0; this.gust = null; this.think = 0; this.fresh(); }
  /** Un relief : des pistes de trois largeurs, et des pics entre elles. */
  fresh() {
    const { r } = this, n = ++this.n, pads = r.shuffle(n < 1 ? [1, 2] : n < 3 ? [1, 2, 3] : r.pick([[1, 2, 3], [2, 3], [1, 3, 3], [2, 2, 3]])), w = 100 / pads.length, S = [[-6, H - r.range(24, 52)]]; this.pads = pads.map((k, i) => { const h = WIDE[k], x = w * (i + .5) + r.range(-1, 1) * Math.max(0, w / 2 - h - 5), y = H - r.range(9, 46); return { x, y, k, h }; });
    this.pads.forEach((p, i) => { const q = this.pads[i + 1]; S.push([p.x - p.h, p.y], [p.x + p.h, p.y]); if (!q) return; const a = p.x + p.h, b = q.x - q.h, m = Math.max(1, Math.min(3, Math.round((b - a) / 9))), top = Math.min(p.y, q.y); for (let j = 1; j <= m; j++) S.push([lerp(a, b, j / (m + 1)), Math.max(H - 66, (m === 1 || j % 2 ? top : lerp(p.y, q.y, j / (m + 1))) - r.range(-3, 7 + Math.min(14, n * 2)))]); }); S.push([106, H - r.range(24, 52)]); this.S = S;
    this.rocks = Array.from({ length: n < 2 ? 0 : Math.min(3, 1 + (n - 2 >> 1)) }, (_, i) => ({ x: r.range(0, 100), y: 40 + i * 13 + r.range(-3, 3), v: r.range(6, 11 + n) * (r() < .5 ? -1 : 1), s: r.range(3.4, 5.2), a: r() * 6 })); this.craters = Array.from({ length: 7 }, () => [r.range(4, 96), r.range(4, 40), r.range(1.4, 3.6)]);
    this.g = 10 + Math.min(6, n * .7); const side = r() < .5 ? -1 : 1; this.x = 50 - side * r.range(18, 36); this.y = 12; this.vx = side * r.range(5, 11 + Math.min(6, n)); this.vy = 3; this.a = 0; this.fuel = FUEL; this.st = 'vol'; this.from = this.t; this.plan = null;
  }
  ground(x) { const { S } = this; for (let i = 1; i < S.length; i++) if (x <= S[i][0]) { const [a, b] = S[i - 1], [c, d] = S[i]; return lerp(b, d, clamp((x - a) / Math.max(.01, c - a), 0, 1)); } return S.at(-1)[1]; }
  corner(f, d) { const s = Math.sin(this.a), c = Math.cos(this.a); return [this.x + f * c - d * s, this.y + f * s + d * c]; }
  recv(k) { this.gust = { d: this.rb() < .5 ? -1 : 1, till: this.t + 2.4 + k * .3 }; this.ev.push(['say', 'Bourrasque', 50, 40]); }
  down(x) { if (this.st !== 'vol') return; this.on = true; this.x0 = x; this.goal = 0; } move(x) { if (!this.on) return; const d = x - this.x0; this.goal = clamp(d / 17, -1, 1) * .8; if (Math.abs(d) > 20) this.x0 = x - Math.sign(d) * 20; } up() { this.on = false; this.goal = 0; }
  boom() { this.st = 'casse'; this.from = this.t; this.on = false; this.goal = 0; this.ev.push(['burst', 7, this.x, this.y, 26, 460, 12], ['sfx', 'boom', { vol: .8 }]); this.hurt(1.25); }
  land(p, v) {
    this.st = 'pose'; this.from = this.t; this.on = false; this.y = p.y - LEG; this.a = 0; this.vx = this.vy = 0; const soft = Math.round(5 * clamp(1 - (v - 4) / (SOFT - 4), 0, 1)); this.combo++; this.add(WORTH[p.k] + soft, this.x, p.y - 14); this.ev.push(['note', 4 + p.k * 3, .8], ['ring', PAD[p.k], this.x, p.y, 70], ['sfx', 'place', { vol: .6, rate: .8 }, 'heavy']); if (soft === 5) this.ev.push(['say', 'Tout en douceur', this.x, p.y - 26]); if (p.k === 3) this.ev.push(['send', 1]);
  }
  step(dt) {
    const t = this.t += dt; for (const o of this.rocks) { o.x += o.v * dt; o.a += dt * .5; if (o.x > 108) o.x = -8; if (o.x < -8) o.x = 108; } if (this.st !== 'vol') { if (t - this.from > (this.st === 'pose' ? 1.05 : 1.25)) this.fresh(); return; }
    const w = this.gust && t < this.gust.till ? this.gust.d * 9 : 0, fire = this.fire = this.on && this.fuel > 0; this.a += clamp((this.on ? this.goal : 0) - this.a, -5 * dt, 5 * dt); if (fire) { this.fuel -= 19 * dt; this.vx += Math.sin(this.a) * PUSH * dt; this.vy -= Math.cos(this.a) * PUSH * dt; } this.vy += this.g * dt; this.vx += w * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.x < 5) { this.x = 5; this.vx = Math.max(0, this.vx); } if (this.x > 95) { this.x = 95; this.vx = Math.min(0, this.vx); } if (this.y < 7) { this.y = 7; this.vy = Math.max(0, this.vy); }
    if (this.rocks.some(o => Math.hypot(o.x - this.x, o.y - this.y) < o.s + 4.5)) return this.boom(); const feet = [this.corner(-FOOT, LEG), this.corner(FOOT, LEG)], hull = [this.corner(-4.7, -2.4), this.corner(4.7, -2.4), this.corner(0, -6)];
    if (hull.some(([x, y]) => y > this.ground(x))) return this.boom(); if (!feet.some(([x, y]) => y >= this.ground(x))) return; const p = this.pads.find(p => Math.abs(this.x - p.x) < p.h - FOOT * .35 && Math.abs(this.y + LEG - p.y) < 2.4), v = this.vy; p && Math.abs(this.a) < .34 && v < SOFT && Math.abs(this.vx) < SIDE ? this.land(p, Math.hypot(v, this.vx)) : this.boom();
  }
  auto() {
    if (this.st !== 'vol') { this.on = false; return; } const { rb, lv, t } = this; if (t < this.think) return; this.think = t + .04 + (1 - lv) * .13 * rb(); if (!this.plan) { const l = [...this.pads].sort((a, b) => a.k - b.k); this.plan = rb() < .25 + lv * .5 ? l.at(-1) : rb() < .5 ? l[0] : l[l.length >> 1]; this.off = (rb() - .5) * (1 - lv) * 17; }
    const p = this.plan, dx = p.x + this.off - this.x, dy = p.y - LEG - this.y, far = Math.abs(dx) > p.h, e = clamp(dx * 1.05, -17, 17) - this.vx, near = rb() < lv && this.rocks.some(o => { const u = o.x + o.v * .5 - this.x, v = o.y - this.y; return v > -8 && v < 24 && Math.abs(u) < 13; }), ask = near ? -3 : far ? clamp((dy - 30) * .6, -4, 16) : clamp(dy * .6, 4.5, 23), tilt = dy < 9 ? .12 : .62; this.goal = clamp(e * .1, -tilt, tilt); this.on = this.vy > ask || far && Math.abs(e) > 6 && this.vy > -5 || !far && dy > 9 && Math.abs(e) > 4 && this.vy > ask - 7;
  }
  look() { return [...this.pads.flatMap(p => [p.x, p.y, p.h * .55, PAD[p.k]]), ...this.rocks.flatMap(o => [o.x, o.y, o.s, 0]), ...this.st === 'casse' ? [] : [this.x, this.y, 5, 8]]; }
}
class LuneView extends Stand {
  init() { this.puffs = []; const n = this.g.id * 7 + 3; this.sky = Array.from({ length: 34 }, (_, i) => [(i * 61.8 + n) % 100, (i * i * 7.3 + n * 3) % 104, .22 + i % 4 * .11]); }
  ship(c, s, t) {
    c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.scale(1.19, 1.19); const k = COL[SLOT[this.g.id]], leg = T.dark ? '#9AA3B2' : '#5B6371'; for (const q of [-1, 1]) { line(c, leg, .9, [q * 2.4, 1.6], [q * 3.7, 4.5]); line(c, leg, 1.1, [q * 2.6, 4.6], [q * 4.7, 4.6]); } if (s.fire && s.st === 'vol') { const f = 5.5 + Math.sin(t * 60) * 1.2; c.fillStyle = COL[7]; c.beginPath(); c.moveTo(-2, 3.2); c.lineTo(0, 3.6 + f * 1.25); c.lineTo(2, 3.2); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.moveTo(-1.1, 3.2); c.lineTo(0, 3.2 + f * .7); c.lineTo(1.1, 3.2); c.fill(); } box(c, -1.9, 2.2, 3.8, 1.5, .5, leg); box(c, -4.1, -5.2, 8.2, 8, 2.4, shade(k, -.28)); box(c, -4.1, -5.2, 8.2, 7.1, 2.4, k); eyes(c, 0, -1.9, 1.45, clamp(s.vx / 14, -1, 1), clamp(s.vy / 14, -1, 1), false); c.restore();
  }
  world(c, s, t, dt) {
    const dark = T.dark, moon = dark ? '#4A5262' : '#A9B1BE', rim = dark ? '#69748A' : '#C6CCD6'; for (const [x, y, r] of this.sky) dot(c, x, y, r, dark ? '#6E7787' : '#C3C9D3'); dot(c, 83, 21, 8, dark ? '#2F6473' : '#A5CDD9'); c.save(); c.beginPath(); c.arc(83, 21, 8, 0, 7); c.clip(); c.fillStyle = dark ? '#3B4452' : '#fff'; c.beginPath(); c.ellipse(80, 18, 6, 2, -.3, 0, 7); c.ellipse(87, 24, 5, 1.6, -.2, 0, 7); c.fill(); c.restore();
    const w = s.gust && s.t < s.gust.till; if (w) for (let i = 0; i < 9; i++) { const x = (i * 37 + s.t * 150 * s.gust.d) % 130, X = (x + 130) % 130 - 15, y = 12 + i * 11; line(c, dark ? '#59637A' : '#BCC4D0', .7, [X, y], [X + 13, y]); }
    c.beginPath(); c.moveTo(-6, H + 4); for (const [x, y] of s.S) c.lineTo(x, y); c.lineTo(106, H + 4); c.fillStyle = moon; c.fill(); c.save(); c.clip(); for (const [x, y, r] of s.craters) { const Y = s.ground(x) + y; c.fillStyle = shade(moon, -.14); c.beginPath(); c.ellipse(x, Y, r * 1.5, r * .8, 0, 0, 7); c.fill(); c.fillStyle = shade(moon, .1); c.beginPath(); c.ellipse(x + .3, Y + r * .28, r * 1.3, r * .55, 0, 0, 7); c.fill(); } c.restore(); line(c, rim, 1.1, ...s.S);
    for (const p of s.pads) { const k = COL[PAD[p.k]], b = Math.sin(s.t * 6 + p.x) > 0; box(c, p.x - p.h, p.y - .6, p.h * 2, 2.6, 1, shade(k, -.25)); box(c, p.x - p.h, p.y - .9, p.h * 2, 1.7, .8, k); for (const q of [-1, 1]) dot(c, p.x + q * (p.h - .9), p.y - 1.9, .8, b ? '#fff' : shade(k, .3)); text(c, WORTH[p.k], p.x, p.y + 6.4, 6, dark ? '#fff' : '#16181D', { w: 800 }); }
    for (const o of s.rocks) { c.save(); c.translate(o.x, o.y); c.rotate(o.a); c.fillStyle = shade(moon, -.22); c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = o.s * (.86 + (i * 37 % 10) / 40); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); dot(c, -o.s * .3, -o.s * .25, o.s * .24, shade(moon, -.36)); dot(c, o.s * .35, o.s * .2, o.s * .17, shade(moon, -.36)); c.restore(); }
    if (s.fire && s.st === 'vol' && !this.demo && Math.random() < dt * 40) this.puffs.push({ x: s.x - Math.sin(s.a) * 8, y: s.y + 8, vx: s.vx * .3 - Math.sin(s.a) * 16 + (Math.random() - .5) * 8, vy: 18, t: s.t }); this.puffs = this.puffs.filter(p => s.t - p.t < .5); for (const p of this.puffs) { const q = (s.t - p.t) / .5; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = .5 * (1 - q); dot(c, p.x, p.y, 1 + q * 1.8, dark ? '#8B94A5' : '#B9C0CB'); c.globalAlpha = 1; }
    if (s.st !== 'casse') { this.ship(c, s, s.t); if (s.st === 'vol') { const v = clamp(s.vy / SOFT, 0, 1.6), ok = s.vy < SOFT; box(c, s.x + 7, s.y - 6, 1.5, 12, .7, dark ? '#2B303A' : '#D5D9E0'); box(c, s.x + 7, s.y + 6 - 12 * Math.min(1, v / 1.6), 1.5, 12 * Math.min(1, v / 1.6), .7, ok ? '#8DB52B' : COL[1]); } }
    const f = clamp(s.fuel / FUEL, 0, 1); c.fillStyle = COL[7]; c.beginPath(); c.moveTo(6.5, 3.2); c.quadraticCurveTo(10.2, 7, 8.8, 9.4); c.quadraticCurveTo(6.5, 11.6, 4.2, 9.4); c.quadraticCurveTo(3, 7.4, 5.2, 6.1); c.fill(); dot(c, 6.5, 8.7, 1.3, COL[3]); box(c, 12, 5.5, 34, 3, 1.5, dark ? '#2B303A' : '#D5D9E0'); if (f > .02) box(c, 12, 5.5, 34 * f, 3, 1.5, f < .25 && Math.sin(s.t * 14) > 0 ? COL[1] : COL[7]);
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 5.5 && !this.used) { if (this.s.on) this.used = t; text(c, 'Appuie pour freiner, glisse pour pencher', g.W / 2, this.F.y + this.F.h * .36, 17, T.ink, { w: 700, max: g.W - 30 }); } }
}
export const lune = stand({
  id: 'lune', name: 'Alunissage', secs: 75, rule: 'Pose ta capsule sur une piste, sans la casser. Appuie pour freiner, glisse pour pencher.', trio: true,
  how: 'Plus la piste est étroite, plus elle rapporte : cinq, dix ou quinze points. Se poser tout en douceur en ajoute cinq. La jauge à côté de la capsule doit être verte au moment de toucher. Se poser sur la plus petite piste envoie une bourrasque chez un autre. Le relief change à chaque descente.',
  art: O(12, 27, 12, 'G') + Q(8, 4.5, 8, 'R') + O(10.3, 8.4, 1.3, 'W') + O(13.7, 8.4, 1.3, 'W') + L('M9.5 13L7 16.5', 'K', 1.6) + L('M14.5 13L17 16.5', 'K', 1.6) + P('M10.3 13.200H13.700L12 17.500Z', 'O'), demo: booth(Lune, LuneView, { seed: 9, from: 2.2, secs: 7, top: 42, zoom: .94, left: -3 }),
}, Lune, LuneView);
export { Lune };
