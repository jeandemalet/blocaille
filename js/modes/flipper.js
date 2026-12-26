import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, text, box, dot, rrect } from '../core/stand.js';
import { rng, mix, sac } from '../core/util.js';
import { shade } from '../core/theme.js';
import { o as O, l as L, p as P } from '../core/art.js';

/* ---------- Flipper ----------
 * Une table par joueur, la même pour tous. Un pouce par batteur. */
const H = 158, G = 112, RB = 2.7, PY = 135, PX = 28.5, LEN = 17, REST = .5, UP = -.52, DOME = 47, KICK = 118;
const LANES = [31, 50, 69], STARS = [[50, 96], [22, 66], [78, 66], [50, 48], [50, 60], [30, 90], [70, 90], [24, 47], [76, 47], [50, 84]];
/** Les tables : des plots ronds x, y, rayon, et parfois des rails. Une par partie, en miroir une fois sur deux, avec ses cibles et sa couleur. */
const PLANS = [
  { b: [[32, 52, 7.4], [68, 52, 7.4], [50, 70, 7.4]] },
  { b: [[50, 47, 6.4], [30, 62, 6.4], [70, 62, 6.4], [50, 77, 6.4]] },
  { b: [[26, 48, 6], [42, 59, 6], [58, 70, 6], [74, 81, 6]] },
  { b: [0, 1, 2, 3, 4].map(i => [50 + Math.sin(i / 5 * 6.2832) * 19, 64 - Math.cos(i / 5 * 6.2832) * 19, 5.2]) },
  { b: [[50, 62, 13], [21, 49, 5], [79, 49, 5]] },
  { b: [[33, 74, 7], [67, 74, 7], [50, 53, 6]], w: [[19, 52, 33, 58, .6], [81, 52, 67, 58, .6]] },
  { b: [[28, 60, 6.4], [28, 82, 6.4], [72, 60, 6.4], [72, 82, 6.4]], w: [[50, 48, 50, 60, .7]] },
  { b: [[50, 82, 8], [30, 54, 5.6], [70, 54, 5.6]], w: [[42, 62, 50, 57, .7], [58, 62, 50, 57, .7]] },
  { b: [[24, 74, 6], [50, 50, 6], [58, 74, 9]], w: [[72, 48, 84, 58, .6]] },
];
const plan = seed => { const P = sac(seed, PLANS, 1)[0], r = rng(mix(seed, 9150)), f = r() < .5 ? x => 100 - x : x => x, y = [r.pick([58, 68, 78]), r.pick([58, 68, 78])], bump = P.b.map(([x, y, q]) => [f(x), y, q]); return { bump, walls: [...WALLS, ...(P.w ?? []).map(([x, y, X, Y, e]) => [f(x), y, f(X), Y, e, 0, 1])], aims: [-1, 1].flatMap((s, k) => [0, 1, 2].map(i => ({ s, y: y[k] + i * 10 }))), stars: STARS.filter(([x, y]) => bump.every(b => Math.hypot(b[0] - x, b[1] - y) > b[2] + 8)), hue: r.pick([5, 2, 6, 1]) }; };
/** Traits durs : x, y, X, Y, rebond ; kick : la bande élastique renvoie fort. */
const WALLS = [[3, 50, 3, 114, .5], [97, 50, 97, 114, .5], [3, 114, PX - 1, PY - 2.2, .32], [97, 114, 101 - PX, PY - 2.2, .32], [40.5, 22, 40.5, 32, .5], [59.5, 22, 59.5, 32, .5], [15, 99, 15, 112, .4], [15, 112, 24.5, 120, .4], [85, 99, 85, 112, .4], [85, 112, 75.5, 120, .4], [15, 99, 24.5, 120, .5, 1], [85, 99, 75.5, 120, .5, 1]];
class Table extends Play {
  constructor(seed) { super(seed, 9100); this.H = H; this.P = plan(seed); this.b = []; this.a = [REST, REST]; this.w = [0, 0]; this.on = [0, 0]; this.lit = [0, 0, 0]; this.aims = this.P.aims.map(() => 1); this.pop = this.P.bump.map(() => 0); this.sl = [0, 0]; this.mult = 1; this.till = 0; this.zap = [0, 0]; this.wait = .3; this.star = null; this.nextStar = 9; this.ids = new Map(); this.fall = this.aims.map(() => 0); }
  serve() { const e = this.r() < .5 ? -1 : 1; this.b.push({ x: 50 + e * this.r.range(2, 9), y: 9, vx: e * this.r.range(18, 40), vy: 12, id: this.no = (this.no ?? 0) + 1, tr: [], z: 0 }); this.ev.push(['sfx', 'pop', { vol: .5 }]); }
  recv(k) { this.zap[k] = this.t + 3; this.ev.push(['say', 'Batteur bloqué', 50, 112, 1], ['shake', 8]); }
  down(x, y, id) { const k = x < 50 ? 0 : 1; this.ids.set(id, k); this.press(k); } up(x, y, id) { if (id === -1) { this.ids.clear(); this.on = [0, 0]; return; } const k = this.ids.get(id); this.ids.delete(id); if (k !== undefined && ![...this.ids.values()].includes(k)) this.on[k] = 0; }
  press(k) { if (this.zap[k] > this.t) { this.ev.push(['sfx', 'bad', { vol: .4 }]); return; } if (!this.on[k]) this.ev.push(['bat', k]); this.on[k] = 1; }
  gain(v, x, y) { this.add(v * this.mult, x, y); }
  /** Rebond sur un point (X, Y) : on sort la balle, puis on renvoie sa vitesse. */
  knock(b, X, Y, r, e, sx = 0, sy = 0) { const dx = b.x - X, dy = b.y - Y, d = Math.hypot(dx, dy); if (d >= RB + r || d < 1e-6) return 0; const nx = dx / d, ny = dy / d; b.x = X + nx * (RB + r); b.y = Y + ny * (RB + r); const v = (b.vx - sx) * nx + (b.vy - sy) * ny; if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; } this.n = [nx, ny]; return v < 0 ? -v : .01; }
  near(b, [x, y, X, Y]) { const ex = X - x, ey = Y - y, k = clamp(((b.x - x) * ex + (b.y - y) * ey) / (ex * ex + ey * ey), 0, 1); return [x + ex * k, y + ey * k, k]; }
  bat(k) { const s = k ? -1 : 1, x = k ? 100 - PX : PX, a = this.a[k]; return [x, PY, x + s * Math.cos(a) * LEN, PY + Math.sin(a) * LEN]; }
  step(dt) {
    const t = this.t += dt; if ((this.wait -= dt) <= 0 && !this.b.length) { this.wait = 9; this.serve(); } for (const k of [0, 1]) { const to = this.on[k] && this.zap[k] <= t ? UP : REST, was = this.a[k], v = to === UP ? 15 : 9; this.a[k] += clamp(to - was, -v * dt, v * dt); this.w[k] = (this.a[k] - was) / dt; this.sl[k] = Math.max(0, this.sl[k] - dt * 5); }
    if (this.mult > 1 && t > this.till) { this.mult = 1; this.lit = [0, 0, 0]; } this.pop = this.pop.map(v => Math.max(0, v - dt * 5)); this.fall = this.fall.map((v, i) => clamp(v + (this.aims[i] ? -dt : dt) * 7, 0, 1));
    if (!this.star && t > this.nextStar) { const [x, y] = this.r.pick(this.P.stars); this.star = { x, y, t: 0 }; } else if (this.star && (this.star.t += dt) > 7) { this.star = null; this.nextStar = t + 5; }
    for (const b of this.b) { b.z = Math.min(1, b.z + dt * 5); for (let i = 0; i < 2; i++) this.roll(b, dt / 2); if ((b.k = (b.k ?? 0) + 1) % 2 === 0) { b.tr.push(b.x, b.y); if (b.tr.length > 18) b.tr.splice(0, 2); } }
    for (let i = 0; i < this.b.length; i++) for (let j = i + 1; j < this.b.length; j++) { const a = this.b[i], b = this.b[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= RB * 2 || !d) continue; const x = dx / d, y = dy / d, q = (RB * 2 - d) / 2, v = (a.vx - b.vx) * x + (a.vy - b.vy) * y; a.x -= x * q; a.y -= y * q; b.x += x * q; b.y += y * q; if (v > 0) { a.vx -= v * x; a.vy -= v * y; b.vx += v * x; b.vy += v * y; this.ev.push(['tac', v]); } }
    const n = this.b.length; this.b = this.b.filter(b => b.y < H + 6); if (n && !this.b.length) { this.wait = 1.4; this.mult = 1; this.lit = [0, 0, 0]; this.ev.push(['perdue']); }
  }
  roll(b, dt) {
    b.vy += G * dt; const y0 = b.y, v = Math.hypot(b.vx, b.vy); if (v > 215) { b.vx *= 215 / v; b.vy *= 215 / v; } b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y < 50) { const dx = b.x - 50, dy = b.y - 50, d = Math.hypot(dx, dy); if (d > DOME - RB) { const x = dx / d, y = dy / d, u = b.vx * x + b.vy * y; b.x = 50 + x * (DOME - RB); b.y = 50 + y * (DOME - RB); if (u > 0) { b.vx -= 1.35 * u * x; b.vy -= 1.35 * u * y; if (u > 30) this.ev.push(['tac', u * .6]); } } }
    for (const w of this.P.walls) { const [X, Y, k] = this.near(b, w), f = this.knock(b, X, Y, .9, w[4]); if (!f) continue; if (w[5] && k > .08 && k < .92 && f > 9) { const [x, y] = this.n, u = b.vx * x + b.vy * y; b.vx += (88 - Math.min(88, u)) * x; b.vy += (88 - Math.min(88, u)) * y; this.sl[X < 50 ? 0 : 1] = 1; this.gain(1); this.ev.push(['sfx', 'pop', { vol: .5, rate: 1.4 }, 'tick']); } else if (f > 25) this.ev.push(['tac', f * .7]); }
    this.P.bump.forEach(([x, y, r], i) => { if (!this.knock(b, x, y, r, .4)) return; const [nx, ny] = this.n, u = b.vx * nx + b.vy * ny; if (u < KICK) { b.vx += (KICK - u) * nx; b.vy += (KICK - u) * ny; } this.pop[i] = 1; this.gain(2, x, y - 9); this.ev.push(['bump', i, x, y]); });
    this.P.aims.forEach((e, i) => { if (!this.aims[i] || Math.abs(b.y - e.y) > 4.6 || (e.s < 0 ? b.x > 3 + 2.6 + RB : b.x < 97 - 2.6 - RB)) return; this.aims[i] = 0; const u = Math.abs(b.vx); b.x = e.s < 0 ? 5.6 + RB : 94.4 - RB; b.vx = -e.s * Math.max(26, u * .6); this.gain(3, e.s < 0 ? 14 : 86, e.y); this.ev.push(['note', 4 + this.aims.filter(v => !v).length * 2, .8], ['burst', 7, e.s < 0 ? 5 : 95, e.y, 8, 200, 7]); if (this.aims.every(v => !v)) { this.aims.fill(1); if (this.b.length < 3) this.serve(); this.gain(10, 50, 60); this.ev.push(['say', this.b.length > 1 ? 'Multibille !' : 'Tout touché !', 50, 84], ['send', this.r.int(2)], ['shake', 10], ['sfx', 'done', { vol: .8 }, 'heavy']); } });
    if (y0 > 27 !== b.y > 27 && b.y < 40 && Math.abs(b.x - 50) < 28) { const i = b.x < 40.5 ? 0 : b.x < 59.5 ? 1 : 2; if (!this.lit[i] && this.mult < 3) { this.lit[i] = 1; this.gain(1, LANES[i], 40); this.ev.push(['note', 2 + i * 2, .7]); if (this.lit.every(Boolean)) { this.mult++; this.till = this.t + 18; if (this.mult < 3) this.lit = [0, 0, 0]; this.ev.push(['say', 'Points × ' + this.mult, 50, 60, 3], ['sfx', 'done', { vol: .6, rate: 1.2 }, 'heavy']); } } }
    if (this.star && Math.hypot(b.x - this.star.x, b.y - this.star.y) < 7) { const s = this.star; this.star = null; this.nextStar = this.t + 8; this.gain(8, s.x, s.y); this.ev.push(['burst', 3, s.x, s.y, 16, 280, 9], ['note', 14, .8]); }
    for (const k of [0, 1]) { const w = this.bat(k), [X, Y, q] = this.near(b, w), s = k ? -1 : 1, u = this.w[k], rx = X - w[0], ry = Y - w[1], f = this.knock(b, X, Y, lerp(2.6, 1.7, q), .3, -s * u * ry, s * u * rx); if (f > 30) this.ev.push(['tac', f * .5]); }
  }
  /** Le robot attend que la balle soit sur le batteur, près du bout. */
  auto() { for (const k of [0, 1]) { const m = this.b.find(b => { const x = k ? 100 - b.x : b.x, q = (x - PX) / LEN; return q > -.05 && q < 1.18 && b.y > PY - 12 && b.y < PY + 12 && (q > .45 || b.vy > 30) && b.y + b.vy * .03 > PY + Math.sin(REST) * LEN * q - 7.5; }); this.nerve ??= [0, 0]; if (m && !this.on[k] && this.t > this.nerve[k]) { if (this.rb() < .1 + this.lv * .55) { this.press(k); this.nerve[k] = this.t + .16; } else this.nerve[k] = this.t + (1 - this.lv) * .09; } else if (this.on[k] && this.t > this.nerve[k]) { this.on[k] = 0; this.nerve[k] = this.t + .1; } } }
  look() { const l = []; for (const [x, y, r] of this.P.bump) l.push(x, y, r, this.P.hue); for (const b of this.b) l.push(b.x, b.y, 6, 9); return l; }
}
const cap = (c, x, y, X, Y, r, R, col) => { const a = Math.atan2(Y - y, X - x), n = Math.PI / 2; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, a + n, a - n); c.arc(X, Y, R, a - n, a + n); c.fill(); };
class Pinball extends Stand {
  ev(e) { const g = this.g, n = performance.now(); if (e[0] === 'bat') { g.sfx('tap', { vol: .6, rate: .8 }); g.buzz('tick'); } else if (e[0] === 'tac') { if (n - (this.tac ?? 0) > 60) { this.tac = n; g.sfx('drop', { vol: clamp(e[1] / 260, .08, .4), rate: 1.5 }); } } else if (e[0] === 'bump') { this.row = n - (this.bp ?? 0) < 700 ? (this.row ?? 0) + 1 : 0; this.bp = n; g.note(Math.min(14, 3 + this.row), { vol: .7 }); g.buzz('click'); const p = this.px(e[2], e[3]); g.fx.ring(p.x, p.y, 15 * this.u, 5); } else if (e[0] === 'perdue') { g.sfx('bad', { vol: .7 }); g.buzz('fall'); g.fx.shake(8); } }
  world(c, s, t) {
    const me = COL[SLOT[this.g.id]], D = T.dark, low = D ? '#0C0E11' : '#B9BFCA', side = T.cell, rim = T.line; c.fillStyle = side; c.fillRect(0, 0, 100, H); // le bois, puis le tapis
    const field = d => { c.beginPath(); c.arc(50, 50 + d, DOME + .6, Math.PI, 0); c.lineTo(97.6, 114 + d); c.lineTo(72, 133.500 + d); c.lineTo(72, H + 2); c.lineTo(28, H + 2); c.lineTo(28, 133.500 + d); c.lineTo(2.4, 114 + d); c.closePath(); }; c.fillStyle = low; field(0); c.fill(); c.save(); field(0); c.clip(); c.fillStyle = T.panel; field(1.8); c.fill();
    for (let i = 0; i < 3; i++) { const on = s.lit[i] || s.mult > 2; box(c, LANES[i] - 5, 34.500, 10, 2.6, 1.3, on ? COL[3] : T.cell); dot(c, LANES[i], 27, 2.5, on ? COL[3] : T.cell); } if (s.mult > 1) { c.globalAlpha = s.till - s.t < 3 && s.t % .4 < .2 ? .35 : 1; text(c, '× ' + s.mult, 50, 112, 13, COL[3], { w: 800 }); c.globalAlpha = 1; box(c, 36, 120, 28 * clamp((s.till - s.t) / 18, 0, 1), 1.8, .9, COL[3]); }
    if (s.star) { const e = s.star, k = Math.min(1, e.t * 5), r = (6 + Math.sin(s.t * 6) * .5) * k; if (e.t < 5.5 || e.t % .3 < .16) { for (const [d, col] of [[1.2, D ? '#7A5B12' : '#C08F22'], [0, COL[3]]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + s.t * .7, q = i % 2 ? r * .5 : r; c.lineTo(e.x + Math.cos(a) * q, e.y + d + Math.sin(a) * q); } c.fill(); } } }
    s.P.aims.forEach((e, i) => { const k = 1 - s.fall[i], x = e.s < 0 ? 3 : 97, w = 2.8 * k; if (k < .05) return; box(c, e.s < 0 ? x : x - w, e.y - 3.6, w, 8.4, .7, D ? '#8A4A18' : '#B4602A'); box(c, e.s < 0 ? x : x - w, e.y - 4.2, w, 7.8, .7, COL[7]); });
    for (const k of [0, 1]) { const m = k ? x => 100 - x : x => x, u = s.sl[k]; for (const [d, col] of [[1.8, low], [0, T.ink]]) { c.fillStyle = col; c.beginPath(); c.moveTo(m(14.4), 98 + d); c.lineTo(m(14.4), 112.500 + d); c.lineTo(m(24.8), 121 + d); c.closePath(); c.fill(); } c.lineCap = 'round'; c.lineWidth = 1.7; c.strokeStyle = COL[1]; c.beginPath(); c.moveTo(m(15.4), 99.500); c.quadraticCurveTo(m(20.500 + u * 5), 108.500 - u * 2, m(24.6), 119.500); c.stroke(); }
    for (const x of [40.5, 59.5]) { box(c, x - 1.1, 21.500, 2.2, 12.6, 1.1, low); box(c, x - 1.1, 20.500, 2.2, 11.8, 1.1, T.ink); }
    for (const [x, y, X, Y, , , own] of s.P.walls) if (own) { c.lineCap = 'round'; for (const [d, col] of [[1.6, low], [0, T.ink]]) { c.strokeStyle = col; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y + d); c.lineTo(X, Y + d); c.stroke(); } }
    const hue = COL[s.P.hue]; s.P.bump.forEach(([x, y, r], i) => { const u = s.pop[i], q = r * (1 + u * .12); c.globalAlpha = .14; dot(c, x + 1, y + 3.4, q, T.ink); c.globalAlpha = 1; dot(c, x, y + 1.7, q, shade(hue, D ? -.4 : -.28)); dot(c, x, y, q, hue); dot(c, x, y, q * .72, '#FFFFFF'); dot(c, x, y, q * (.5 + u * .14), u > .3 ? COL[3] : hue); });
    c.restore();
    for (const k of [0, 1]) { const [x, y, X, Y] = s.bat(k), z = s.zap[k] > s.t, q = z ? Math.sin(s.t * 70) * .5 : 0; c.globalAlpha = .16; cap(c, x + .8, y + 3.4, X + .8, Y + 3.4, 3, 2, T.ink); c.globalAlpha = 1; cap(c, x + q, y + 1.5, X + q, Y + 1.5, 3, 2, D ? '#000' : '#5E6470'); cap(c, x + q, y, X + q, Y, 3, 2, z ? COL[8] : me); dot(c, x + q, y, 1.2, '#FFFFFF'); if (z) { c.strokeStyle = COL[3]; c.lineWidth = .9; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(lerp(x, X, i / 6), lerp(y, Y, i / 6) + (i % 2 ? 1 : -1) * (1.6 + Math.sin(s.t * 60 + i * 9))); c.stroke(); } }
    for (const b of s.b) { for (let i = 0; i < b.tr.length; i += 2) { c.globalAlpha = i / b.tr.length * .2; dot(c, b.tr[i], b.tr[i + 1], RB * (.35 + i / b.tr.length * .6), me); } c.globalAlpha = .18; dot(c, b.x + 1, b.y + 2.6, RB, T.ink); c.globalAlpha = 1; const r = RB * b.z; dot(c, b.x, b.y, r, D ? '#C9CFD9' : '#59606C'); dot(c, b.x - .3, b.y - .3, r * .8, D ? '#E9ECF2' : '#8B93A1'); dot(c, b.x - .9, b.y - 1, r * .3, '#FFFFFF'); }
    if (!this.demo && s.t < 2.4 && !this.g.demo) { const k = clamp((2.4 - s.t) * 2, 0, 1); c.globalAlpha = k * .8; for (const x of [16, 84]) { const u = Math.max(0, Math.sin(s.t * 5 + (x > 50 ? 3 : 0))); dot(c, x, 145, 5.5 - u, T.ink); } c.globalAlpha = 1; }
  }
}
export const flipper = stand({
  id: 'flipper', name: 'Flipper', secs: 80, trio: true, rule: 'Un pouce par batteur. Garde la balle en jeu et vise les cibles.',
  how: 'Appuie à gauche ou à droite pour lever le batteur. Les gros plots valent deux, les cibles orange trois. Les six cibles touchées ajoutent une balle et bloquent un batteur chez un autre. Les trois couloirs du haut doublent tes points. Une balle perdue fait perdre du temps, jamais la partie. La table change à chaque partie.',
  art: O(12, 6.500, 4.6, 'B') + O(12, 6.500, 2, 'Y') + L('M4 15.500L10 19.500', 'R', 3.6) + L('M20 15.500L14 19.500', 'R', 3.6) + O(17.5, 11.500, 1.9, 'K'), demo: booth(Table, Pinball, { seed: 4, from: 3, secs: 8, top: 33, zoom: .8, left: -12.5 }),
}, Table, Pinball);
export { Table };
