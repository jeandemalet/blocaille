// L'ascenseur : une cabine, quatre places, et des gens pressés à tous les étages.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, l as L, p as P } from '../core/art.js';

const TOP = 8, CAP = 4, SX = 60, SW = 27, STEP = .14, ink = k => k === 3 || k === 4 ? '#16181D' : '#fff';
class Lift extends Play {
  constructor(seed) {
    super(seed, 7711); this.H = 150; const { r } = this; this.n = 5 + r.int(3); this.h = (150 - TOP) / this.n; this.cols = r.shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, this.n); this.rush = r.shuffle(['matin', 'soir', 'mêlée', 'mêlée']); this.y = 0; this.goal = 0; this.in = []; this.queue = Array.from({ length: this.n }, () => []); this.walk = []; this.next = .2; this.no = 0; this.gate = 0; this.due = 0; this.cnt = 0; for (let i = 0; i < 6; i++) this.spawn();
  }
  /** Le haut de l'étage i. */
  fy(i) { return TOP + (this.n - 1 - i) * this.h; }
  spawn() {
    const { r, t, n } = this, k = this.rush[Math.floor(t / 16) % 4], a = r(), b = r.int(n), d = 1 + r.int(n - 1), gold = r() < .07; let from = b, to = (b + d) % n; if (k === 'matin' && a < .75) { from = 0; to = d; } if (k === 'soir' && a < .75) { from = d; to = 0; }
    this.next = t + lerp(.92, .4, clamp(t / 60, 0, 1)) * (.6 + r() * .8); const q = this.queue[from]; if (q.length < 5) q.push({ id: ++this.no, to, t, gold, pat: gold ? 11 : lerp(19, 13, clamp(t / 60, 0, 1)), x: -8 });
  }
  floorAt(y) { return clamp(this.n - 1 - Math.floor((y - TOP) / this.h), 0, this.n - 1); }
  call(f) { if (f === this.goal) return; this.goal = f; this.ev.push(['sfx', 'tap', { vol: .5, rate: .8 + f * .08 }, 'click']); }
  down(x, y, id) { this.pen = id; this.call(this.floorAt(y)); } move(x, y, id) { if (this.pen === id) this.call(this.floorAt(y)); } up() { this.pen = null; }
  recv() { this.stun = this.t + 1.9; this.ev.push(['say', 'En panne !', 50, 60]); }
  get busy() { const f = this.y; return Number.isInteger(f) && (this.in.some(p => p.to === f) || this.in.length < CAP && this.queue[f].length > 0); }
  step(dt) {
    const t = this.t += dt; if (t > this.next && t > 0) this.spawn(); const k = 1 - Math.exp(-dt * 11);
    this.queue.forEach((q, f) => { q.forEach((p, i) => { p.x += (SX - 5.4 - i * 8.2 - p.x) * k; }); const l = q.filter(p => t - p.t > p.pat); if (l.length) { this.queue[f] = q.filter(p => !l.includes(p)); for (const p of l) { this.walk.push({ ...p, f, d: -1, from: t }); this.combo = 0; this.add(-1, p.x, this.fy(f) + this.h / 2); this.ev.push(['sfx', 'pass', { vol: .5 }]); } } });
    this.in.forEach((p, i) => { p.x += (SX + 4.4 + i * 6.1 - p.x) * k; }); this.walk = this.walk.filter(p => t - p.from < .9); if (this.out) return;
    if (this.y !== this.goal) { if (this.gate && this.in.some(p => p.to === this.y)) return this.swap(t); this.gate = 0; this.cnt = 0; const d = this.goal - this.y, v = clamp(Math.abs(d) * 9, 1.6, 6.4) * dt; if (Math.abs(d) <= v) { this.y = this.goal; this.due = t + .1; this.ev.push(['sfx', 'pick', { vol: .4, rate: 1.4 }]); } else this.y += Math.sign(d) * v; return; }
    if (this.busy) { this.gate = 1; this.swap(t); } else if (this.gate && t > this.due) { this.gate = 0; this.cnt = 0; }
  }
  /** Porte ouverte : on descend d'abord, un par un, puis on monte. */
  swap(t) {
    if (t < this.due) return; const f = this.y, i = this.in.findIndex(p => p.to === f); this.due = t + STEP;
    if (i >= 0) { const [p] = this.in.splice(i, 1), v = ++this.cnt + (p.gold ? 3 : 0); this.walk.push({ ...p, f, d: 1, from: t }); this.add(v, 93, this.fy(f) + this.h * .4); this.ev.push(['note', 2 + this.cnt * 3 + (p.gold ? 4 : 0), .7]); if (this.cnt === 4) this.ev.push(['send', 1], ['sfx', 'done', { vol: .5 }], ['burst', 3, 92, this.fy(f) + this.h / 2, 16, 320, 9]); return; }
    if (this.goal === f && this.in.length < CAP && this.queue[f].length) { const p = this.queue[f].shift(); this.in.push(p); this.ev.push(['sfx', 'pop', { vol: .4, rate: 1 + this.in.length * .12 }, 'tick']); }
  }
  /** Le robot : là où il descend et monte le plus de monde, sans trop de chemin. */
  auto() {
    const { t, rb, lv } = this; if (this.y !== this.goal || this.busy || t < (this.wt ?? 0)) return; let best = -1, top = .1; for (let f = 0; f < this.n; f++) { if (f === this.y) continue; const e = this.in.filter(p => p.to === f).length, q = this.queue[f], v = e * (e + 1) + (CAP - this.in.length > 0 ? Math.min(CAP - this.in.length + e, q.length) * 1.3 : 0) + q.filter(p => t - p.t > p.pat * .6).length - Math.abs(f - this.y) * .45 + rb() * (1 - lv) * 4; if (v > top) { top = v; best = f; } }
    this.wt = t + lerp(.85, .16, lv) * (.6 + rb() * .8); if (best >= 0) this.goal = best;
  }
  look() { return [SX + SW / 2, this.fy(this.y) + this.h / 2, 9, 9, ...this.queue.flatMap((q, f) => q.map((p, i) => [SX - 6 - i * 8, this.fy(f) + this.h / 2, 3.4, this.cols[p.to]]).flat())]; }
}
/** Quelqu'un : la couleur et le numéro de l'étage où il va. */
const folk = (c, x, y, k, col, n, o = {}) => { const { gold, sad, a = 1, look = 0 } = o; c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(k, k); box(c, -3.7, -11.6, 7.4, 11.6, 2.4, shade(COL[col], -.2)); box(c, -3.7, -11.9, 7.4, 11, 2.4, COL[col]); for (const d of [-1.45, 1.45]) { dot(c, d + look * .4, -9.2, 1.05, '#fff'); dot(c, d + look * .8, -9.1, .55, '#16181D'); } text(c, String(n), 0, -4.3, 5.8, ink(col), { w: 800 }); if (gold) { c.fillStyle = '#E4AF33'; c.strokeStyle = '#9A7112'; c.lineWidth = .4; c.beginPath(); for (const [X, Y] of [[-3.2, -11.6], [-3.6, -15.2], [-1.6, -13.4], [0, -15.9], [1.6, -13.4], [3.6, -15.2], [3.2, -11.6]]) c.lineTo(X, Y); c.closePath(); c.fill(); c.stroke(); } if (sad > 0) { box(c, -3.7, -14.4, 7.4, 1.5, .75, T.line); box(c, -3.7, -14.4, 7.4 * sad, 1.5, .75, COL[1]); } c.restore(); };
class LiftView extends Stand {
  world(c, s) {
    const { n, h, t } = s, k = Math.min(1.12, h / 17.5), here = Number.isInteger(s.y) ? s.y : -1; c.fillStyle = T.bg; c.fillRect(0, 0, 100, s.H);
    for (let f = 0; f < n; f++) { const y = s.fy(f), col = s.cols[f], on = f === s.goal; box(c, 1.4, y + .8, 97.2, h - 1.6, 3.4, on ? T.cell : T.panel); box(c, 4, y + h / 2 - 5, 10, 10, 3, COL[col]); text(c, String(f), 9, y + h / 2 + .4, 7, ink(col), { w: 800 }); }
    box(c, SX - .6, TOP - 6, SW + 1.2, s.H - TOP + 5, 3, T.dark ? '#0B0C0F' : '#C9CED6'); const cy = s.fy(s.y), out = s.out; for (const x of [SX + 9, SX + 18]) line(c, T.dark ? '#5B626E' : '#8B929E', .7, [x, TOP - 5], [x, cy + 2]);
    const shake = out ? Math.sin(t * 60) * .5 : 0; box(c, SX + 1 + shake, cy + 1.4, SW - 2, h - 2.8, 2.6, T.dark ? '#D9DDE4' : '#2B2F37'); box(c, SX + 2.2 + shake, cy + 2.8, SW - 4.4, h - 5.6, 1.6, T.panel); for (let i = 0; i < CAP; i++) if (i >= s.in.length) dot(c, SX + 4.4 + i * 6.1, cy + h - 6, .9, T.line);
    for (const p of s.in) folk(c, p.x + shake, cy + h - 3, k * .74, s.cols[p.to], p.to, { gold: p.gold });
    s.queue.forEach((q, f) => { for (const p of [...q].reverse()) { const u = 1 - (t - p.t) / p.pat, sad = u < .42 ? u / .42 : 0, X = p.x + (sad && sad < .5 ? Math.sin(t * 38 + p.id) * .35 : 0); folk(c, X, s.fy(f) + h - 1.4, k, s.cols[p.to], p.to, { gold: p.gold, sad, look: 1, a: clamp((p.x + 8) / 12, 0, 1) }); } });
    for (const p of s.walk) { const u = (t - p.from) / .9, y = s.fy(p.f) + h - 1.4; folk(c, p.d > 0 ? SX + SW + 1 + ease.out(u) * 14 : p.x - u * 26, y - Math.abs(Math.sin(u * 16)) * 1.4, k, s.cols[p.to], p.to, { gold: p.gold, a: 1 - u * u, look: p.d }); }
    if (here >= 0 && s.gate) { c.globalAlpha = .9; box(c, SX - .6, cy + 2, 1.6, h - 4, .8, COL[3]); if (s.in.some(p => p.to === s.y) || s.walk.some(p => p.d > 0 && t - p.from < .3)) box(c, SX + SW - 1, cy + 2, 1.6, h - 4, .8, COL[3]); c.globalAlpha = 1; }
  }
  after(c, t) { const g = this.g; if (g.live() && t > .3 && t < 9 && !this.s.score && this.s.in.length < 2) text(c, 'Touche un étage, la cabine y va', g.W / 2, this.F.y + 16, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const ascenseur = stand({
  id: 'ascenseur', name: 'L\'ascenseur', secs: 75, trio: true, rule: 'Touche un étage pour y envoyer la cabine. Dépose chacun à l\'étage de sa couleur.',
  how: 'Quatre places dans la cabine. Plus on descend nombreux au même arrêt, plus ça rapporte : un, deux, trois, puis quatre points. Ceux qui attendent trop s\'en vont et t\'en coûtent un. La couronne vaut trois de plus, mais elle est pressée. Quatre personnes déposées d\'un coup mettent l\'ascenseur d\'un autre en panne. L\'immeuble et l\'heure de pointe changent à chaque partie.',
  art: Q(4, 2, 16, 'L', 3) + Q(4, 6, 16, 'L', 3) + Q(6.5, 4.5, 11, 'W', 1.5) + Q(6.5, 8.5, 11, 'W', 1.5) + L('M12 4.5V19.5', 'L', 1.4) + P('M9.2 8.4L11 11.6H7.4Z', 'R') + P('M14.8 15.6L16.6 12.4H13Z', 'B'),
  demo: booth(Lift, LiftView, { seed: 6, from: 24, secs: 9, top: 0, zoom: .667, left: -25 }),
}, Lift, LiftView);
export { Lift };
