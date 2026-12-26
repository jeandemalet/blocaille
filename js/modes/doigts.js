// Les doigts croisés : un doigt par rond, et les ronds se promènent. Il ne faut plus rien lâcher.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { o as O, l as L } from '../core/art.js';

const H = 150, R = 12, PAY = 1.2, SLACK = .28, ALL = 6, MAX = 5, hyp = Math.hypot, CO = [1, 2, 3, 6, 5];
class Fingers extends Play {
  constructor(seed) { super(seed, 7763); this.H = H; this.l = []; this.f = new Map(); this.free = [0, 1, 2, 3, 4]; this.next = .3; this.all = 0; this.rush = 0; this.beat = this.r.range(7, 9.5); }
  get want() { return Math.min(MAX, 1 + Math.floor(this.t / this.beat)); }
  /** Un nouveau rond, loin des autres. */
  add1() { const { r } = this, k = this.free.shift(); let best = [50, 75], top = -1; for (let i = 0; i < 12; i++) { const x = 16 + r() * 68, y = 22 + r() * 108, d = Math.min(99, ...this.l.map(o => hyp(o.x - x, o.y - y))); if (d > top) { top = d; best = [x, y]; } } this.l.push({ k, x: best[0], y: best[1], u: 0, v: 0, goal: null, id: null, held: 0, off: 0, born: this.t, w: r() * 7 }); this.ev.push(['sfx', 'pop', { vol: .5, rate: 1 + k * .1 }]); }
  recv() { this.rush = this.t + 4.5; this.ev.push(['say', 'Ça secoue !', 50, 20]); }
  down(x, y, id) { this.f.set(id, [x, y]); let best = null, top = R + 4; for (const o of this.l) { const d = hyp(o.x - x, o.y - y); if (o.id === null && d < top) { top = d; best = o; } } if (!best) return; best.id = id; best.off = 0; best.took = this.t; this.ev.push(['note', 3 + best.k * 2, .6], ['ring', CO[best.k], best.x, best.y, 90]); }
  move(x, y, id) { const p = this.f.get(id); if (p) { p[0] = x; p[1] = y; } }
  up(x, y, id, all) { if (all) { for (const k of [...this.f.keys()]) this.up(0, 0, k); return; } this.f.delete(id); const o = this.l.find(o => o.id === id); if (o) this.drop(o); }
  drop(o) { this.l.splice(this.l.indexOf(o), 1); this.free.push(o.k); this.free.sort(); this.next = Math.max(this.next, this.t + .9); this.all = 0; this.ev.push(['burst', CO[o.k], o.x, o.y, 12, 280, 9], ['sfx', 'bad', { vol: .6 }, 'twice'], ['shake', 7]); }
  step(dt) {
    const { r } = this, t = this.t += dt, fast = lerp(8, 25, clamp(t / 60, 0, 1)) * (t < this.rush ? 2.1 : 1); if (this.l.length < this.want && t > this.next) { this.next = t + .5; this.add1(); }
    for (const o of this.l) { if (o.id === null) { o.u *= .9; o.v *= .9; } else { if (!o.goal || hyp(o.goal[0] - o.x, o.goal[1] - o.y) < 5 || t > o.till) { o.goal = [13 + r() * 74, 15 + r() * 120]; o.till = t + 3 + r() * 3; } const d = hyp(o.goal[0] - o.x, o.goal[1] - o.y) || 1, k = 1 - Math.exp(-dt * 2.6), q = ease.out(clamp((t - o.took - .3) / 1.2, 0, 1)); o.u += ((o.goal[0] - o.x) / d * fast * q - o.u) * k; o.v += ((o.goal[1] - o.y) / d * fast * q - o.v) * k; } }
    for (const a of this.l) for (const b of this.l) if (a !== b) { const d = hyp(a.x - b.x, a.y - b.y) || .1, q = 21 - d; if (q > 0) { a.x += (a.x - b.x) / d * q * 5 * dt; a.y += (a.y - b.y) / d * q * 5 * dt; } }
    for (const o of [...this.l]) { o.x = clamp(o.x + o.u * dt, 12, 88); o.y = clamp(o.y + o.v * dt, 13, 137); if (o.id === null) continue; const p = this.f.get(o.id); if (!p) { this.drop(o); continue; } o.far = hyp(p[0] - o.x, p[1] - o.y); o.off = o.far > R ? o.off + dt : 0; if (o.off > SLACK) { this.drop(o); continue; } if ((o.held += dt) > PAY) { o.held -= PAY; this.score++; o.paid = t; this.ev.push(['note', 2 + this.l.filter(o => o.id !== null).length * 2, .3]); } }
    if (this.want > 1 && this.l.length === this.want && this.l.every(o => o.id !== null)) { if ((this.all += dt) > ALL) { this.all = 0; this.add(this.want, 50, 70); this.ev.push(['send', 1], ['sfx', 'done', { vol: .5 }]); } } else this.all = 0;
  }
  /** Le robot : cinq doigts qui suivent, avec du retard, et qui glissent parfois. */
  auto(dt) {
    const { rb, lv, t } = this; for (const o of this.l) { const id = 100 + o.k; if (o.id === null) { if (t - o.born > lerp(1.1, .45, lv) && rb() < dt * 5) this.down(o.x, o.y, id); continue; } const p = this.f.get(id); if (!p) continue; const k = 1 - Math.exp(-dt * lerp(4, 11, lv)); p[0] += (o.x - p[0]) * k; p[1] += (o.y - p[1]) * k; if (rb() < dt * (1.15 - lv) * .05 * this.l.length) this.up(0, 0, id); }
  }
  look() { return this.l.flatMap(o => [o.x, o.y, o.id === null ? 6 : 11, o.id === null ? 0 : CO[o.k]]); }
}
class FingersView extends Stand {
  world(c, s) {
    const t = s.t, all = s.want > 1 && s.l.length === s.want && s.l.every(o => o.id !== null); if (all) { const k = s.all / ALL; box(c, 14, 4, 72, 3, 1.5, T.cell); box(c, 14, 4, 72 * k, 3, 1.5, COL[3]); }
    const held = s.l.filter(o => o.id !== null); for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) { c.globalAlpha = .35; line(c, T.line, 1.6, [held[i].x, held[i].y], [held[j].x, held[j].y]); c.globalAlpha = 1; }
    for (const o of s.l) {
      const col = COL[CO[o.k]], on = o.id !== null, k = ease.back(clamp((t - o.born) / .35, 0, 1)), slip = on ? clamp((o.far ?? 0) / R - .55, 0, .45) / .45 : 0;
      if (!on) { const w = (t * 1.1 + o.w) % 1; c.globalAlpha = (1 - w) * .7; c.strokeStyle = col; c.lineWidth = 1.2; c.beginPath(); c.arc(o.x, o.y, R + w * 9, 0, 7); c.stroke(); c.globalAlpha = 1; dot(c, o.x, o.y + 1.2, R * k, shade(col, -.25)); dot(c, o.x, o.y, R * k, col); c.fillStyle = CO[o.k] === 3 ? '#16181D' : '#fff'; c.beginPath(); c.arc(o.x, o.y - 1.2, 3.4 * k, 0, 7); c.fill(); c.beginPath(); c.roundRect(o.x - 3.4 * k, o.y - 1.2, 6.8 * k, 7.6 * k, [0, 0, 1.6, 1.6]); c.fill(); continue; }
      const X = o.x + (slip > .5 ? Math.sin(t * 55) * .7 : 0), pay = clamp(1 - (t - (o.paid ?? -9)) / .3, 0, 1); c.globalAlpha = .22 + pay * .3; dot(c, X, o.y, R + 4, col); c.globalAlpha = 1; c.lineCap = 'round'; c.strokeStyle = T.cell; c.lineWidth = 3; c.beginPath(); c.arc(X, o.y, R + 2.4, 0, 7); c.stroke(); c.strokeStyle = slip > .5 ? COL[1] : col; c.beginPath(); c.arc(X, o.y, R + 2.4, -Math.PI / 2, -Math.PI / 2 + Math.max(.01, o.held / PAY) * Math.PI * 2); c.stroke(); dot(c, X, o.y, R * .82, col);
      const g = o.goal; if (g && t > 0) { const a = Math.atan2(o.v, o.u), v = hyp(o.u, o.v); if (v > 3) { c.save(); c.translate(X, o.y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(R + 9.5, 0); c.lineTo(R + 5.6, -3); c.lineTo(R + 5.6, 3); c.fill(); c.restore(); } }
      if (s.robot) { const p = s.f.get(o.id); if (p) { c.globalAlpha = .9; dot(c, p[0], p[1], 5.4, '#fff'); dot(c, p[0], p[1], 4.1, T.dark ? '#3A3F49' : '#C9CED6'); c.globalAlpha = 1; } }
    }
  }
  after(c, t) { const g = this.g, s = this.s; if (g.live() && t > .3 && t < 9 && s.score < 2) text(c, 'Un doigt sur chaque rond, sans le lâcher', g.W / 2, this.F.y + this.F.h - 18, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const doigts = stand({
  id: 'doigts', name: 'Les doigts croisés', secs: 70, trio: true, rule: 'Pose un doigt sur chaque rond et suis-le partout. Ne lâche rien.',
  how: 'Pose le téléphone à plat. Un rond, puis deux, jusqu\'à cinq, et ils se promènent en se croisant : à toi de te tordre la main. Chaque rond tenu rapporte sans arrêt. Si un doigt glisse, son rond éclate et il faut en attendre un autre. Tous tenus assez longtemps, tu gagnes un bonus et tu secoues ceux d\'un autre.',
  art: O(7, 7, 5, 'R') + O(17, 8.5, 5, 'B') + O(8.5, 17.5, 5, 'Y') + O(18, 18.5, 4, 'V') + L('M7 7H7.010M17 8.5H17.010M8.5 17.5H8.510M18 18.5H18.010', 'W', 3.2),
  demo: booth(Fingers, FingersView, { seed: 4, from: 30, secs: 8, top: 26, zoom: 1, left: 0 }),
}, Fingers, FingersView);
export { Fingers };
