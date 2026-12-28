// Les doigts croisés : un doigt par rond, et les ronds dansent. Tout tenir remplit un pot, tout lever d'un coup le prend.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { o as O, l as L } from '../core/art.js';

const H = 150, R = 12, PAY = 1.2, SLACK = .28, LIFT = .36, FULL = 10, SECS = 70, MAX = 5, TOP = 34, LOW = 136, hyp = Math.hypot, CO = [1, 2, 7, 6, 5], TAU = Math.PI * 2;
/** Les danses : où va le rond i sur n, u secondes après le début, à la vitesse w. */
const DANCE = {
  ronde: ['La ronde !', (i, n, u, f, w) => { const a = f.a + i / n * TAU + f.d * u * w / 34; return [50 + Math.cos(a) * 33, 85 + Math.sin(a) * 40]; }],
  change: ['On échange !', (i, n, u, f) => { const a = f.a + ((i + Math.floor(u / 2.7) * (n > 3 ? 2 : 1)) % n) / n * TAU; return [50 + Math.cos(a) * 31, 83 + Math.sin(a) * 38]; }],
  serre: ['Serrés !', (i, n, u, f) => { const a = f.a + i / n * TAU + u * .5 * f.d; return [50 + Math.sin(u * .8) * 16 + Math.cos(a) * 17, 82 + Math.cos(u * .6) * 22 + Math.sin(a) * 17]; }],
  ecart: ['Grand écart !', (i, n, u, f) => { const s = (i + Math.floor(u / 3.6) * (f.d > 0 ? 1 : 3)) % 4; return i === 4 ? [50, 83] : [s === 0 || s === 3 ? 15 : 85, s < 2 ? 36 : 131]; }],
  vague: ['La vague !', (i, n, u, f, w) => [50 + Math.sin(u * w / 26 + i * 1.5 + f.a) * 33, 38 + (n > 1 ? i / (n - 1) : .5) * 92]],
};
class Fingers extends Play {
  constructor(seed) {
    super(seed, 7763); this.H = H; this.l = []; this.f = new Map(); this.free = [0, 1, 2, 3, 4]; this.next = .3; this.all = 0; this.pots = 0; this.balls = []; this.beat = this.r.range(7, 9);
    const d = rng(mix(seed, 5521)), bag = [], names = Object.keys(DANCE); this.figs = []; for (let t = d.range(9, 11); t < 90;) { if (!bag.length) bag.push(...d.shuffle([...names])); this.figs.push({ t, k: bag.pop(), a: d() * TAU, d: d() < .5 ? -1 : 1 }); t += d.range(7.5, 10); }
    this.golds = [d.range(17, 27), d.range(36, 46), d.range(53, 60)].map(t => [t, d()]);
  }
  get want() { return Math.min(MAX, 1 + Math.floor(this.t / this.beat)); }
  get fig() { return this.figs.findLast(f => f.t <= this.t); }
  get held() { return this.l.filter(o => o.id !== null); }
  /** Le pot : il monte de plus en plus vite tant que tout est tenu. */
  get pot() { return Math.floor(this.want * Math.min(this.all, FULL) ** 2 / 10); }
  /** Un nouveau rond, loin des autres. */
  add1() { const { r } = this, k = this.free.shift(); let best = [50, 80], top = -1; for (let i = 0; i < 12; i++) { const x = 16 + r() * 68, y = 36 + r() * 94, d = Math.min(99, ...this.l.map(o => hyp(o.x - x, o.y - y))); if (d > top) { top = d; best = [x, y]; } } this.l.push({ k, x: best[0], y: best[1], u: 0, v: 0, goal: null, id: null, held: 0, off: 0, born: this.t, gold: -9, w: r() * 7 }); this.ev.push(['sfx', 'pop', { vol: .5, rate: 1 + k * .1 }]); }
  /** Une boule envoyée par un autre : elle traverse et pousse tout. */
  recv() { const a = this.r() * TAU, k = this.balls.filter(b => b.t > this.t - 5).length; this.balls.push({ t: this.t + .5 + k * 2.2, x: 50 + Math.cos(a) * 80, y: 80 + Math.sin(a) * 100, a: 0, u: -Math.cos(a) * 31, v: -Math.sin(a) * 39 }); this.ev.push(['say', 'Une boule !', 50, 46]); }
  down(x, y, id) { this.f.set(id, [x, y]); let best = null, top = R + 4; for (const o of this.l) { const d = hyp(o.x - x, o.y - y); if (o.id === null && d < top) { top = d; best = o; } } if (!best) return; best.id = id; best.off = best.lift = 0; best.took = this.t; this.ev.push(['note', 3 + best.k * 2, .6], ['ring', this.t < best.gold ? 3 : CO[best.k], best.x, best.y, 90]); }
  move(x, y, id) { const p = this.f.get(id); if (p) { p[0] = x; p[1] = y; } }
  up(x, y, id, all) { if (all) { for (const k of [...this.f.keys()]) this.up(0, 0, k); return; } this.f.delete(id); const o = this.l.find(o => o.id === id); if (o) o.lift = this.t; const l = this.held; if (l.length && l.every(o => o.lift)) this.take(l); }
  /** Tout est levé d'un coup : le pot est pris, et un gros pot envoie une boule. */
  take(l) { const v = this.l.length === this.want ? this.pot : 0; for (const o of l) { o.id = null; o.lift = 0; } this.all = 0; if (!v) return; this.pots++; this.add(v, 50, 60); this.ev.push(['sfx', 'steal', { vol: .7 }, 'heavy'], ['burst', 3, 50, 18, 8 + Math.min(14, v), 300, 10]); if (v >= 10) this.ev.push(['send', 1]); }
  drop(o) { const p = this.pot; this.l.splice(this.l.indexOf(o), 1); this.free.push(o.k); this.free.sort(); this.next = Math.max(this.next, this.t + .9); this.all = 0; this.ev.push(['burst', CO[o.k], o.x, o.y, 12, 280, 9], ['sfx', 'bad', { vol: .6 }, 'twice'], ['shake', 7]); if (p > 2) this.ev.push(['say', 'Pot perdu', 50, 40]); }
  step(dt) {
    const { r } = this, t = this.t += dt, fast = lerp(8, 25, clamp(t / 60, 0, 1)), n = this.l.length, fig = this.fig, K = 1 - Math.exp(-dt * 2.6); if (n < this.want && t > this.next) { this.next = t + .5; this.add1(); }
    if (fig && fig !== this.seen) { this.seen = fig; if (this.want > 1) this.ev.push(['say', DANCE[fig.k][0], 50, 44], ['sfx', 'swish', { vol: .4 }]); }
    if (this.golds.length && t > this.golds[0][0] && n) { const o = this.l[Math.floor(this.golds.shift()[1] * n)]; o.gold = t + 8; o.goal = null; this.ev.push(['say', 'Un rond en or !', o.x, o.y - 18, 3], ['sfx', 'done', { vol: .4 }], ['ring', 3, o.x, o.y, 120]); }
    this.l.forEach((o, i) => {
      if (o.id === null) { o.u *= .9; o.v *= .9; return; } const gold = t < o.gold, w = fast * (gold ? 1.35 : 1);
      if (fig && this.want > 1 && !gold) o.goal = DANCE[fig.k][1](i, n, t - fig.t, fig, fast); else if (!o.goal || o.till === undefined || hyp(o.goal[0] - o.x, o.goal[1] - o.y) < 5 || t > o.till) { o.goal = [13 + r() * 74, TOP + r() * 100]; o.till = t + 3 + r() * 3; }
      const d = hyp(o.goal[0] - o.x, o.goal[1] - o.y) || 1, q = ease.out(clamp((t - o.took - .3) / 1.2, 0, 1)) * Math.min(1, d / 4); o.u += ((o.goal[0] - o.x) / d * w * q - o.u) * K; o.v += ((o.goal[1] - o.y) / d * w * q - o.v) * K;
    });
    for (const b of this.balls) if (t > b.t) { b.x += b.u * dt; b.y += b.v * dt; b.a += b.u * dt / 13; for (const o of this.l) { const d = hyp(o.x - b.x, o.y - b.y) || .1, q = 27 - d; if (q > 0) { o.x += (o.x - b.x) / d * q * 7 * dt; o.y += (o.y - b.y) / d * q * 7 * dt; } } } this.balls = this.balls.filter(b => t < b.t + 5.4);
    for (const a of this.l) for (const b of this.l) if (a !== b) { const d = hyp(a.x - b.x, a.y - b.y) || .1, q = 21 - d; if (q > 0) { a.x += (a.x - b.x) / d * q * 5 * dt; a.y += (a.y - b.y) / d * q * 5 * dt; } }
    for (const o of [...this.l]) {
      o.x = clamp(o.x + o.u * dt, 12, 88); o.y = clamp(o.y + o.v * dt, TOP - 1, LOW); if (o.id === null) continue; if (o.lift) { if (t - o.lift > LIFT) this.drop(o); continue; }
      const p = this.f.get(o.id); if (!p) { o.lift = t; continue; } o.far = hyp(p[0] - o.x, p[1] - o.y); o.off = o.far > R ? o.off + dt : 0; if (o.off > SLACK) { this.drop(o); continue; }
      if ((o.held += dt) > PAY) { o.held -= PAY; this.score += t < o.gold ? 3 : 1; o.paid = t; this.ev.push(['note', 2 + this.held.length * 2, .3]); }
    }
    if (this.l.length === this.want && this.l.every(o => o.id !== null && !o.lift)) { const was = this.all; this.all += dt; if (was < FULL && this.all >= FULL) this.ev.push(['say', 'Pot plein !', 50, 40, 3], ['sfx', 'done', { vol: .5 }]); } else if (!this.held.some(o => o.lift)) this.all = 0;
  }
  /** Le robot : des doigts qui suivent avec du retard, glissent parfois, et lèvent tout quand le pot leur plaît. */
  auto(dt) {
    const { rb, lv, t } = this; this.nerve ??= lerp(3, 7, rb()) + lv * 2.4; if (this.all > this.nerve || (this.pot > 1 && t > SECS - 1.2 - (1 - lv) * 1.4)) { this.nerve = null; this.up(0, 0, 0, true); this.wait = t + lerp(.7, .35, lv); return; }
    if (t < this.wait) return; for (const o of this.l) { const id = 100 + o.k; if (o.id === null) { if (t - o.born > lerp(1.1, .45, lv) && rb() < dt * 5) this.down(o.x, o.y, id); continue; } const p = this.f.get(id); if (!p) continue; const k = 1 - Math.exp(-dt * lerp(4, 11, lv)); p[0] += (o.x - p[0]) * k; p[1] += (o.y - p[1]) * k; if (rb() < dt * (1.15 - lv) * .032 * this.l.length) this.up(0, 0, id); }
  }
  look() { return [...this.l.flatMap(o => [o.x, o.y, o.id === null ? 6 : 11, o.id === null ? 0 : this.t < o.gold ? 3 : CO[o.k]]), ...this.balls.filter(b => this.t > b.t).flatMap(b => [b.x, b.y, 14, 8])]; }
}
class FingersView extends Stand {
  world(c, s) {
    const t = s.t, held = s.held, all = s.l.length === s.want && held.length === s.want, pot = s.pot, full = s.all >= FULL;
    if (pot) { const k = Math.min(1, s.all / FULL), z = full ? 1 + Math.sin(t * 14) * .08 : 1; box(c, 24, 11.5, 62, 5, 2.5, T.cell); if (k > .04) box(c, 24, 11.5, 62 * k, 5, 2.5, COL[3]); box(c, 6, 6, 21, 16, 5, shade(COL[3], -.22)); box(c, 6, 5, 21, 15.5, 5, COL[3]); text(c, '+' + pot, 16.5, 13.2, 9.5 * z, '#16181D', { w: 800, max: 18 }); }
    for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) { c.globalAlpha = .35; line(c, T.line, 1.6, [held[i].x, held[i].y], [held[j].x, held[j].y]); c.globalAlpha = 1; }
    for (const b of s.balls) if (t > b.t) { dot(c, b.x, b.y + 1.6, 15, shade(COL[8], -.25)); dot(c, b.x, b.y, 15, COL[8]); for (const a of [0, 2.1, 4.2]) dot(c, b.x + Math.cos(b.a + a) * 8.5, b.y + Math.sin(b.a + a) * 8.5, 2.4, shade(COL[8], -.25)); }
    for (const o of s.l) {
      const gold = t < o.gold, col = gold ? COL[3] : COL[CO[o.k]], on = o.id !== null, k = ease.back(clamp((t - o.born) / .35, 0, 1)), slip = on ? clamp((o.far ?? 0) / R - .55, 0, .45) / .45 : 0;
      if (!on) { const w = (t * 1.1 + o.w) % 1; c.globalAlpha = (1 - w) * .7; c.strokeStyle = col; c.lineWidth = 1.2; c.beginPath(); c.arc(o.x, o.y, R + w * 9, 0, 7); c.stroke(); c.globalAlpha = 1; dot(c, o.x, o.y + 1.2, R * k, shade(col, -.25)); dot(c, o.x, o.y, R * k, col); c.fillStyle = gold ? '#16181D' : '#fff'; c.beginPath(); c.arc(o.x, o.y - 1.2, 3.4 * k, 0, 7); c.fill(); c.beginPath(); c.roundRect(o.x - 3.4 * k, o.y - 1.2, 6.8 * k, 7.6 * k, [0, 0, 1.6, 1.6]); c.fill(); continue; }
      const X = o.x + (slip > .5 ? Math.sin(t * 55) * .7 : 0), pay = clamp(1 - (t - (o.paid ?? -9)) / .3, 0, 1); c.globalAlpha = .22 + pay * .3; dot(c, X, o.y, R + 4 + (gold ? 1.5 + Math.sin(t * 9) : 0), col); c.globalAlpha = 1; c.lineCap = 'round'; c.strokeStyle = T.cell; c.lineWidth = 3; c.beginPath(); c.arc(X, o.y, R + 2.4, 0, 7); c.stroke(); c.strokeStyle = slip > .5 ? COL[1] : col; c.beginPath(); c.arc(X, o.y, R + 2.4, -Math.PI / 2, -Math.PI / 2 + Math.max(.01, o.held / PAY) * TAU); c.stroke(); dot(c, X, o.y, R * .82, col); if (gold) text(c, '×3', X, o.y + .6, 8.5, '#16181D', { w: 800 });
      const a = Math.atan2(o.v, o.u), v = hyp(o.u, o.v); if (v > 3) { c.save(); c.translate(X, o.y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(R + 9.5, 0); c.lineTo(R + 5.6, -3); c.lineTo(R + 5.6, 3); c.fill(); c.restore(); }
      if (s.robot) { const p = s.f.get(o.id); if (p) { c.globalAlpha = .9; dot(c, p[0], p[1], 5.4, '#fff'); dot(c, p[0], p[1], 4.1, T.dark ? '#3A3F49' : '#C9CED6'); c.globalAlpha = 1; } }
    }
  }
  /** Une consigne à la fois : poser, puis lever, puis lever avant la fin. */
  after(c, t) { const g = this.g, s = this.s, say = !g.live() ? 0 : t < 9 && s.score < 2 ? 'Un doigt sur chaque rond, sans le lâcher' : !s.pots && s.pot > 1 && t < 40 ? 'Lève tout d\'un coup pour prendre le pot' : s.pot && t > SECS - 7 ? 'Lève tout avant la fin !' : 0; if (say) text(c, say, g.W / 2, this.F.y + this.F.h - 13, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const doigts = stand({
  id: 'doigts', name: 'Les doigts croisés', secs: SECS, trio: true, rule: 'Un doigt sur chaque rond, et suis-les. Lève tout d\'un coup pour prendre le pot.',
  how: 'Pose le téléphone à plat. Un rond, puis deux, jusqu\'à cinq, et ils dansent : la ronde, l\'échange, le grand écart. Chaque rond tenu rapporte sans arrêt, trois fois plus quand il est en or. Tant que tout est tenu, le pot monte de plus en plus vite : lève tous tes doigts d\'un coup pour le prendre. Si un seul glisse, son rond éclate et le pot est perdu, comme à la fin de la partie. Un pot d\'au moins 10 envoie une grosse boule pousser les ronds d\'un autre.',
  art: O(7, 7, 5, 'R') + O(17, 8.5, 5, 'B') + O(8.5, 17.5, 5, 'Y') + O(18, 18.5, 4, 'V') + L('M7 7H7.010M17 8.5H17.010M8.5 17.5H8.510M18 18.5H18.010', 'W', 3.2),
  demo: booth(Fingers, FingersView, { seed: 4, from: 30, secs: 8, top: 40, zoom: 1, left: 0 }),
}, Fingers, FingersView);
export { Fingers };
