// Catapulte : trois boulets par château, et tout s'écroule pour de vrai.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text, rrect } from '../core/stand.js';
import { Corps, Monde } from '../core/corps.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 112, U = 7, GY = 99, G = 14, STEP = 1 / 60, SX = 2, SY = 2.3, TOPV = 17.5, PULL = 32, BALL = [[0, 0, .44, .24], [0, 0, .24, .44], [0, 0, .36, .36]];
/** Ce dont un château est fait : demi-largeur, demi-hauteur, poids. */
const MAT = { post: [.2, .75, .5], beam: [1.32, .17, .5], rock: [.5, .5, 1.5], guard: [.42, .42, .6] }, KEYS = Object.keys(MAT);
class Siege extends Play {
  constructor(seed) { super(seed, 9700); this.H = H; this.n = 0; this.id = 1; this.acc = 0; this.aim = null; this.ready = 0; this.shots = 0; this.walls = 0; this.build(); }
  put(k, x, y, o) { const [w, h, d] = MAT[k]; return this.W.add(new Corps([[0, 0, w, h]], { x, y: y + h, d, fr: .7, id: this.id++, k, ...o })); }
  /** Un nouveau château, plus grand que le précédent. */
  build() {
    const { r, n } = this, W = this.W = new Monde(-G, 12); this.id = 1; W.add(new Corps([[0, 0, 40, 1]], { fixed: true, id: 0, y: -1, x: 10, base: true, fr: .9 })); const m = n ? n < 4 ? 2 : 3 : 1 + r.int(2), X = [[r.range(7.4, 11.8)], [7.8, 11.6], [6.6, 9.5, 12.4]][m - 1].map(x => x + r.range(-.4, .4)); let g = 0; const guard = (x, y) => { this.put('guard', x, y, { c: g++, blink: r() * 4 }); };
    for (const x of X) { const f = 1 + r.int(Math.min(3, 1 + (n + 1) / 2 | 0)); let y = 0; for (let i = 0; i < f; i++) { if (r() < .5 || !n) guard(x, y); else if (n > 3 && r() < .3) this.put('rock', x, y); for (const s of [-.98, .98]) this.put('post', x + s, y); this.put('beam', x, y + 1.5); y += 1.84; } if (g < 7) guard(x + r.range(-.4, .4), y); if (n > 2 && r() < .35 && f < 3) this.put('rock', x + (r() < .5 ? -.85 : .85), y); }
    if (!n || g < 3) guard(X.at(-1) + 1.8, 0); this.left = this.max = n > 4 ? 4 : 3; this.born = this.t; this.ready = this.t + .55; this.end = 0; this.quiet = 0; this.hit = 0; const k = this.walls; this.walls = 0; if (k) this.recv(k); this.n++;
  }
  /** Un mur de pierre tombé du ciel, devant le château. */
  recv(k) { if (this.end) { this.walls = Math.min(3, this.walls + k); return; } const l = this.W.l.filter(b => b.wall).length; for (let i = 0; i < k * 2 && l + i < 5; i++) this.put('rock', 4.1, 6 + (l + i) * 1.4, { wall: true }); this.quiet = 0; }
  get guards() { return this.W.l.filter(b => b.k === 'guard'); }
  down(x, y, id) { if (this.hold !== undefined) return; this.hold = id; this.from = [x, y]; this.aim = null; }
  move(x, y, id) { if (id !== this.hold || !this.from) return; const dx = this.from[0] - x, dy = y - this.from[1], d = Math.hypot(dx, dy); this.aim = d < 4 || dx < -3 && dy < 3 ? null : { a: clamp(Math.atan2(dy, dx), -.35, 1.5), p: clamp((d - 3) / PULL, .15, 1) }; }
  up(x, y, id, off) { if (id !== this.hold && id !== -1) return; const e = this.aim; this.hold = undefined; this.from = null; this.aim = null; if (e && !off) this.fire(e); }
  fire({ a, p }) {
    if (this.t < this.ready || !this.left || this.end) return; const v = TOPV * (.35 + p * .65); this.left--; this.shots++; this.hit = 0; this.ready = this.t + .7; this.shot = this.t; this.quiet = 0; this.W.wake(); this.W.add(new Corps(BALL, { x: SX, y: SY, d: 2.6, fr: .6, id: this.id++, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: -5, ball: true })); this.ev.push(['sfx', 'swish', { vol: .6, rate: .8 }, 'heavy']);
  }
  pop(b, v = 3) { const [x, y] = [b.x * U, GY - b.y * U]; this.W.l = this.W.l.filter(e => e !== b); this.W.wake(); this.hit++; this.add(Math.min(3, this.hit), x, y - 5); this.ev.push(['paf', b.x, b.y, b.c], ['note', 3 + this.hit * 2, .8], ['sfx', 'pop', { vol: .6 }, 'heavy']); }
  step(dt) {
    this.t += dt; this.acc += dt; if (this.acc < STEP - 1e-6) return; this.acc -= STEP; const { W } = this;
    if (this.quiet < 8) {
      const gone = new Set(), split = new Set(); for (let i = 0; i < 2; i++) { W.step(STEP / 2); for (const [a, b, v, x, y] of W.hits) { if (this.t - this.born > .5) for (const [e, o] of [[a, b], [b, a]]) { if (e.k === 'guard' && v > (o.ball ? 1.6 : 3.4)) gone.add(e); else if ((e.k === 'post' || e.k === 'beam') && v > (o.ball ? 8.5 : 12)) split.add(e); } if (v > 2) this.ev.push(['choc', v, x, y]); } }
      let still = true; for (const b of W.l) { if (b.base) continue; if (b.x > 16.5 || b.x < -2 || b.y < -2) (b.k === 'guard' ? gone : split).add(b); else if (b.rest < .2) still = false; } for (const b of split) { if (!W.l.includes(b)) continue; if (b.x < 16.5 && b.x > -2 && !b.ball) this.ev.push(['casse', b.x, b.y, b.a, b.k]); W.l = W.l.filter(e => e !== b); W.wake(); } for (const b of gone) if (W.l.includes(b)) this.pop(b); this.quiet = still ? this.quiet + 1 : 0;
    }
    if (this.end) { if (this.t > this.end) this.build(); return; } const g = this.guards.length; if (!g) { const used = this.max - this.left, k = 1 + this.left * 2; this.add(k, 50, 33); this.ev.push(['say', this.left ? 'Château rasé' : 'De justesse', 50, 22], ['ring', 3, 50, 60, 160], ['sfx', 'done', { vol: .8 }, 'heavy']); if (used < 3) this.ev.push(['send', 1]); this.end = this.t + 1; } else if (!this.left && this.t > this.shot + 1.2 && (this.quiet > 5 || this.t > this.shot + 3.6)) { this.ev.push(['sfx', 'lose', { vol: .4 }]); this.end = this.t + .35; }
  }
  auto() {
    if (this.t < this.ready || this.end || !this.left) return; if (this.quiet < 2 && this.shot > this.born && this.t < this.shot + 1.9) return; this.mind ??= this.t + lerp(1.2, .3, this.lv) + this.rb() * .5; if (this.t < this.mind) { if (this.plan) this.aim = { a: this.plan.a + (this.mind - this.t) * .3, p: this.plan.p * clamp(1.2 - (this.mind - this.t), .3, 1) }; return; }
    if (!this.plan) { const l = this.guards; if (!l.length) return; const b = this.rb() < this.lv ? l.reduce((m, e) => e.x - e.y * .8 < m.x - m.y * .8 ? e : m) : this.rb.pick(l), x = b.x - SX, y = b.y - SY, wall = this.W.l.some(e => e.wall); let a = .5, p = .7 + this.rb() * .3; for (; p <= 1.02; p += .06) { const v = TOPV * (.35 + p * .65), q = v ** 4 - G * (G * x * x + 2 * y * v * v); if (q < 0) continue; a = Math.atan((v * v + (wall ? 1 : -1) * Math.sqrt(q)) / (G * x)); break; } this.plan = { a: clamp(a + (this.rb() + this.rb() - 1) * lerp(.16, .025, this.lv), -.35, 1.5), p: Math.min(1, p) }; this.mind = this.t + .5; return; }
    const e = this.plan; this.plan = null; this.mind = null; this.aim = null; this.fire(e);
  }
  look() { const l = []; for (const b of this.W.l) if (!b.base) l.push(b.x * U, GY - b.y * U, b.a * 57.3 % 360, b.ball ? 9 : KEYS.indexOf(b.k)); return l; }
}
const WOOD = '#C98A55', HUE = [WOOD, WOOD, COL[8], COL[1]];
/** Le château d'un autre, en petit. */
const peek = (c, m, x, y, s) => { const k = s / H, w = 100 * k, X = x + (s - w) / 2; c.save(); rrect(c, X, y, w, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) for (let i = 1; i < m.length; i += 4) { const v = m[i + 3], [a, b] = v === 9 ? [.5, .5] : MAT[KEYS[v]] ?? [.4, .4]; c.save(); c.translate(X + m[i] * k, y + m[i + 1] * k); c.rotate(-m[i + 2] / 57.3); c.fillStyle = v === 9 ? T.ink : HUE[v]; c.fillRect(-a * U * k, -b * U * k, a * U * k * 2, b * U * k * 2); c.restore(); } c.fillStyle = T.sub; c.fillRect(X, y + GY * k, w, s); c.restore(); };
class Champ extends Stand {
  init() { this.bits = []; this.dust = []; }
  bit(x, y, n, col, z, v) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: (Math.random() - .4) * v, vy: Math.random() * v, a: Math.random() * 6, w: (Math.random() - .5) * 14, z: z * (.6 + Math.random() * .7), col, t: 0 }); if (this.bits.length > 90) this.bits.splice(0, 30); }
  ev([k, a, x, y, m]) {
    const g = this.g; if (k === 'choc') { const n = performance.now(); if (n - (this.last ?? 0) > 55) { this.last = n; g.sfx('place', { vol: Math.min(.8, .08 + a * .045), rate: 1.2 - Math.min(.5, a * .03) }); if (a > 5) g.buzz(a > 9 ? 'heavy' : 'click'); } if (a > 6) { for (let i = 0; i < 4; i++) this.dust.push({ x, y, vx: (Math.random() - .5) * 5, vy: Math.random() * 2, r: .2 + Math.random() * .3, t: 0 }); if (a > 9) g.fx.shake(Math.min(9, a * .6)); } }
    else if (k === 'paf') this.bit(a, x, 9, this.hue(y), .34, 9); else if (k === 'casse') { this.bit(a, x, 7, m === 'rock' ? COL[8] : WOOD, .36, 7); g.sfx('hit', { vol: .5, rate: 1.3 }); }
  }
  /** Les gardes portent la couleur des autres. */
  hue(c) { const l = this.g.others; return l?.length ? COL[SLOT[l[c % l.length]]] : COL[[1, 3, 5, 6, 2][c % 5]]; }
  slab(c, w, h, col, lit) { const a = w * U, b = h * U; box(c, -a, -b, a * 2, b * 2, Math.min(a, b) * .35, col); c.globalAlpha = .22; box(c, -a, -b, a * 2, Math.max(.5, b * .36), Math.min(a, b) * .35, lit ?? '#FFFFFF'); c.globalAlpha = .16; box(c, -a, b - Math.max(.4, b * .28), a * 2, Math.max(.4, b * .28), Math.min(a, b) * .3, '#16181D'); c.globalAlpha = 1; }
  stone(c, x, y, a) { c.save(); c.translate(x, y); c.rotate(-a); const r = .46 * U; dot(c, 0, 0, r, T.dark ? '#8D95A2' : '#4B515C'); c.globalAlpha = .28; dot(c, -r * .3, -r * .34, r * .34, '#FFFFFF'); c.globalAlpha = .22; dot(c, r * .36, r * .2, r * .24, '#0E1014'); c.globalAlpha = 1; c.restore(); }
  world(c, s, t, dt) {
    const D = T.dark, u = ease.out(clamp((s.t - s.born) / .45, 0, 1)), out = s.end && s.end - s.t < .3 ? 1 - (s.end - s.t) / .3 : 0, dx = (1 - u) * 90 + out * out * -110; for (const [x, w, h] of [[-4, 34, 40], [22, 40, 25], [54, 30, 50], [78, 44, 33]]) { c.fillStyle = T.cell; c.globalAlpha = .6; box(c, x, GY - h, w, h + 6, 5, T.cell); c.globalAlpha = 1; } c.fillStyle = D ? '#2F353F' : '#C9CFD8'; c.fillRect(0, GY, 100, H - GY); c.fillStyle = D ? '#3C434F' : '#B7BEC9'; c.fillRect(0, GY, 100, 1.3);
    c.save(); c.translate(dx, 0); const ball = s.W.l.findLast(b => b.ball); for (const b of s.W.l) { if (b.base) continue; const x = b.x * U, y = GY - b.y * U; if (b.ball) { this.stone(c, x, y, b.a); continue; } const [w, h] = MAT[b.k]; c.save(); c.translate(x, y); c.rotate(-b.a); if (b.k !== 'guard') this.slab(c, w, h, b.k === 'rock' ? D ? '#7A828F' : COL[8] : WOOD); else { this.slab(c, w, h, this.hue(b.c)); const z = U * .42, q = ball ? Math.atan2(b.y - ball.y, ball.x - b.x) + b.a : Math.PI, shut = (s.t + b.blink) % 3.4 < .12, near = ball && Math.hypot(ball.x - b.x, ball.y - b.y) < 5; for (const o of [-.4, .4]) { box(c, o * z - z * .27, -z * (near ? .5 : .4), z * .54, shut ? z * .12 : z * (near ? .82 : .66), z * .24, '#FFFFFF'); if (!shut) dot(c, o * z + Math.cos(q) * z * .1, -z * .08 + Math.sin(q) * z * .14, z * .16, '#16181D'); } } c.restore(); }
    c.restore();
    this.bits = this.bits.filter(b => (b.t += dt) < .8); for (const b of this.bits) { b.vy -= 22 * dt; b.x += b.vx * dt; b.y = Math.max(.1, b.y + b.vy * dt); const z = b.z * U * (1 - (b.t / .8) ** 3); c.save(); c.translate(b.x * U, GY - b.y * U); c.rotate(b.a + b.w * b.t); box(c, -z / 2, -z / 2, z, z, z * .2, b.col); c.restore(); } this.dust = this.dust.filter(d => (d.t += dt) < .5); for (const d of this.dust) { c.globalAlpha = .4 * (1 - d.t / .5); dot(c, (d.x + d.vx * d.t) * U, GY - (d.y + d.vy * d.t) * U, d.r * U * (1 + d.t * 2), T.sub); } c.globalAlpha = 1;
    if (ball && ball.y * U > GY + 3) { const x = clamp(ball.x * U, 4, 96); c.fillStyle = T.ink; c.beginPath(); c.moveTo(x, 2.500); c.lineTo(x - 2.600, 6.500); c.lineTo(x + 2.600, 6.500); c.fill(); }
    // Le lance-pierre, et le chemin que prendra le boulet
    const e = s.aim, k = e ? e.p : 0, x = SX * U, y = GY - SY * U, bx = x - (e ? Math.cos(e.a) * k * 1.8 * U : 0), by = y + (e ? Math.sin(e.a) * k * 1.8 * U : 0), load = s.left > 0 && !s.end ? clamp((s.t - s.ready + .3) / .3, 0, 1) : 0, wood = D ? '#8A5E39' : '#A86E40'; line(c, wood, 2, [x + 1.6, GY + .6], [x + 1.6, y + 3], [x + 4, y - 2.4]); if (load) line(c, '#5B2B22', 1.1, [x + 4, y - 1.6], [bx, by]); if (load) this.stone(c, bx, lerp(GY - 3, by, ease.out(load)), 0); if (load) line(c, '#5B2B22', 1.1, [x - 2, y - 1.6], [bx, by]); line(c, wood, 2, [x + 1.6, y + 3], [x - 2, y - 2.4]);
    if (e && load) { const v = TOPV * (.35 + k * .65); for (let i = 1; i < 13; i++) { const q = i * .075, X = SX + Math.cos(e.a) * v * q, Y = SY + Math.sin(e.a) * v * q - G * q * q / 2; if (Y < 0) break; c.globalAlpha = 1 - i / 14; dot(c, X * U, GY - Y * U, .95 - i * .03, T.ink); } c.globalAlpha = 1; }
    for (let i = 0; i < s.max; i++) { c.globalAlpha = i < s.left ? 1 : .22; dot(c, 5 + i * 5.4, GY + 8, 2, D ? '#8D95A2' : '#4B515C'); } c.globalAlpha = 1;
    if (!this.demo && !s.shots && !e && t < 7) { const q = (t * .8) % 1; c.globalAlpha = .7 * (1 - q); dot(c, x + 4 - q * 13, y + 2 + q * 9, 2.6, T.ink); c.globalAlpha = 1; }
  }
}
export const catapulte = stand({
  id: 'catapulte', name: 'Catapulte', secs: 80, aim: true, peek, rule: 'Tire en arrière, puis lâche. Fais tomber tous les gardes de leur château.',
  how: 'Glisse n\'importe où sur l\'écran, dans le sens opposé au tir : plus loin, plus fort. Tout pèse vraiment, alors vise les poteaux autant que les gardes. Plusieurs gardes d\'un seul boulet valent de plus en plus. Un château rasé en deux boulets fait tomber un mur de pierre devant celui d\'un autre.',
  art: Q(13, 15, 7, 'O') + Q(13, 7.500, 7, 'B') + O(4.500, 6.500, 3.4, 'K') + L('M2.500 21.500V16.500', 'O', 2.4) + L('M8.500 8L10.500 9.500', 'G', 1.8), demo: booth(Siege, Champ, { seed: 3, from: .6, secs: 9, top: 8, zoom: 1 }),
}, Siege, Champ);
