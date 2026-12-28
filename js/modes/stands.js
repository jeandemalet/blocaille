// Les stands : six épreuves d'adresse, le même déroulé pour tous, celui des autres en petit.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { drawn } from '../core/util.js';
import { Theatre } from './theatre.js';
import { Rush } from './coups.js';
import { aide } from './aide.js';

const TAU = Math.PI * 2, H = 150, near = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(px - ax - dx * k, py - ay - dy * k); };

/* ---------- Tranche ---------- */
const FRUIT = [['#6E9A4A', '#D9534A', 1], ['#DE7B34', '#F4B06A', 0], ['#E4AF33', '#F8E19A', 0], ['#6A5196', '#BBA2DA', 0], ['#C5402D', '#F5E6C8', 1], ['#4B9AB3', '#B5DDE8', 0], ['#E4AF33', '#FFF3C4', 0], ['#8CCBE0', '#EAF7FC', 0], ['#6A5196', '#BBA2DA', 0], ['#4F7A2E', '#D9534A', 1], ['#6A5196', '#BBA2DA', 0]], OR1 = 6, GLACE = 7, GRAPPE = 8, MELON = 9, GRAIN = 10, UP = 118, RUSH = 50, VAGUES = ['gerbe', 'ligne', 'escalier', 'croise', 'averse', 'colonne', 'couronne', 'melon'];
const fruit = (c, x, y, r, k, a) => { const [s] = FRUIT[k]; c.save(); c.translate(x, y); c.rotate(a); dot(c, 0, 0, r, shade(s, -.22)); dot(c, 0, -r * .06, r * .94, s); c.globalAlpha *= .35; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-r * .34, -r * .42, r * .3, r * .16, -.7, 0, 7); c.fill(); c.globalAlpha /= .35; line(c, '#6B4A33', r * .16, [0, -r * .86], [r * .1, -r * 1.2]); c.fillStyle = '#8FB061'; c.beginPath(); c.ellipse(r * .36, -r * 1.12, r * .3, r * .14, -.4, 0, 7); c.fill(); c.restore(); };
const half = (c, x, y, r, k, a) => { const [s, f, seed] = FRUIT[k]; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = s; c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.fill(); c.fillStyle = f; c.beginPath(); c.arc(0, 0, r * .82, 0, Math.PI); c.fill(); if (seed) for (const i of [-1, 0, 1]) dot(c, i * r * .38, r * (.34 - Math.abs(i) * .06), r * .08, '#3A2A24'); else { c.strokeStyle = s; c.lineWidth = r * .07; for (const b of [.8, 1.57, 2.34]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * r * .74, Math.sin(b) * r * .74); c.stroke(); } } c.restore(); };
const petard = (c, x, y, r, t, a = 0) => { dot(c, x, y, r, T.dark ? '#0C0E11' : '#16181D'); c.strokeStyle = COL[1]; c.lineWidth = r * .16; c.beginPath(); c.arc(x, y, r * .92, 0, 7); c.stroke(); c.globalAlpha *= .3; dot(c, x - r * .35, y - r * .35, r * .22, '#fff'); c.globalAlpha /= .3; line(c, T.sub, r * .2, [x + r * .5, y - r * .75], [x + r * .85, y - r * 1.15]); dot(c, x + r * .9, y - r * 1.25, r * (.24 + Math.sin(t * 40 + a) * .08), COL[3]); };
/** Les fruits rares : doré, glacé, en grappe, et le melon géant qui se fend à chaque passage. */
const rare = (c, x, y, o, a, t) => {
  const { k, r } = o; c.save(); c.translate(x, y); if (k === MELON) { c.rotate(a * .3); dot(c, 0, 0, r, '#3B5E22'); dot(c, 0, -r * .04, r * .95, '#5E8F36'); c.strokeStyle = '#3B5E22'; c.lineWidth = r * .11; for (const q of [-.62, -.22, .22, .62]) { c.beginPath(); c.ellipse(0, 0, Math.abs(q) * r, r * .92, 0, q < 0 ? Math.PI / 2 : -Math.PI / 2, q < 0 ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); } for (const [b, z] of o.cuts) { c.save(); c.rotate(b - a * .3); c.fillStyle = '#D9534A'; c.beginPath(); c.ellipse(0, z, r * .86, r * .085, 0, 0, 7); c.fill(); c.restore(); } }
  else if (k === GRAPPE) { c.rotate(Math.sin(a) * .3); line(c, '#6B4A33', r * .16, [0, -r * .7], [r * .1, -r * 1.2]); for (const [u, v] of [[-.55, -.45], [.55, -.45], [0, -.5], [-.3, .1], [.3, .1], [0, .62]]) { dot(c, u * r, v * r + r * .05, r * .42, '#4C3873'); dot(c, u * r, v * r, r * .38, '#7E62B0'); dot(c, u * r - r * .12, v * r - r * .13, r * .09, '#CDBCE8'); } }
  else { c.rotate(a); fruit(c, 0, 0, r, k, 0); c.strokeStyle = '#fff'; c.lineCap = 'round'; if (k === GLACE) { c.lineWidth = r * .13; for (let i = 0; i < 3; i++) { const b = i * Math.PI / 3; c.beginPath(); c.moveTo(-Math.cos(b) * r * .6, -Math.sin(b) * r * .6); c.lineTo(Math.cos(b) * r * .6, Math.sin(b) * r * .6); c.stroke(); } } else { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const b = i * Math.PI / 5 - Math.PI / 2, q = r * (i % 2 ? .24 : .52); c.lineTo(Math.cos(b) * q, Math.sin(b) * q); } c.fill(); } }
  c.restore();
};
class Tranche extends Play {
  constructor(seed) { super(seed, 7001); this.H = H; this.l = []; this.h = []; this.next = .3; this.P = new Map(); this.run = 0; this.last = -9; this.wait = 1; this.c = 0; this.cold = -9; this.n = 0; this.plan = this.r.shuffle([...VAGUES]).slice(0, 5); this.bag = []; }
  /** k < 0 : une bombe. c est l'horloge des fruits, que la glace ralentit. */
  put(o) { this.l.push({ w: this.c, y0: H + 10, g: UP, vx: 0, r: o.k < 0 ? 7 : [10.5, 8.6, 8, 8, 8.8, 7.4, 7.6, 8.4, 9.4, 17, 4.6][o.k], a: this.rb() * 6, va: this.rb() * 6 - 3, ...o }); }
  kind() { const { r } = this, a = r(), k = r.int(6); return this.t < 6 ? k : a < .04 ? OR1 : a < .075 ? GLACE : a < .13 ? GRAPPE : k; }
  toss(d, k, r = this.r) { const x = r.range(16, 84), up = r.range(98, 132), to = r.range(24, 76); this.put({ w: this.c + d, k, x, vx: (to - x) / 1.9, v: Math.sqrt(2 * UP * up) * (k === OR1 ? 1.06 : 1) }); }
  at(o) { const q = this.c - o.w, a = o.R ? o.p + q * o.s : 0; return [o.x + o.vx * q + (o.R ? Math.cos(a) * o.R : 0), o.y0 - o.v * q + o.g * q * q / 2 + (o.R ? Math.sin(a) * o.R : 0)]; }
  recv(n) { for (let i = 0; i < n; i++) this.toss(.3 + i * .2, -1, this.rb); }
  /** Une vague : cinq figures sur huit par partie, dans un ordre tiré au sort, avec des bouquets entre elles. */
  wave() {
    const { r, t } = this, lv = Math.min(1, t / 45), i = this.n++; if (!this.bag.length) this.bag = r.shuffle([...this.plan]); const k = i < 2 || i % 2 === 0 ? 'bouquet' : this.bag.pop(), bad = r() < .16 + lv * .34, at = r(), v = Math.sqrt(2 * UP * r.range(98, 122)), x = r.range(32, 68), way = r() < .5 ? 1 : -1; let gap = 1.75 - lv * .35;
    if (k === 'bouquet') { const n = 1 + r.int(2 + Math.round(lv * 3)); for (let i = 0; i < n; i++) this.toss(i * r.range(.04, .16), this.kind()); gap = lerp(1.35, .8, lv) + n * .09; }
    else if (k === 'gerbe') for (let i = 0; i < 6; i++) this.put({ k: this.kind(), x, vx: (i - 2.5) * 12.5 + (50 - x) * .3, v: v * (1 - Math.abs(i - 2.5) * .03), w: this.c + i * .03 });
    else if (k === 'ligne' || k === 'escalier') { const b = bad && lv > .25 ? at < .5 ? 0 : 4 : -1; for (let i = 0; i < 5; i++) { const q = this.kind(); this.put({ k: i === b ? -1 : q, x: 14 + i * 18, v, w: this.c + (k === 'ligne' ? 0 : (way > 0 ? i : 4 - i) * .13) }); } gap += .25; if (b >= 0) this.skip = true; }
    else if (k === 'croise') for (let i = 0; i < 6; i++) { const d = i % 2 ? 1 : -1; this.put({ k: this.kind(), x: 50 - d * 60, y0: r.range(78, 112), vx: d * r.range(46, 58), v: r.range(72, 96), g: 74, w: this.c + (i >> 1) * .24 }); }
    else if (k === 'averse') { for (let i = 0; i < 7; i++) this.put({ k: this.kind(), x: r.range(12, 88), y0: -12, v: -r.range(8, 24), g: 62, w: this.c + i * .17 }); gap += .5; }
    else if (k === 'colonne') { for (let i = 0; i < 5; i++) this.put({ k: this.kind(), x: x + Math.sin(i * 1.3) * 3, vx: (50 - x) * .16, v, w: this.c + i * .16 }); gap += .3; }
    else if (k === 'couronne') { const s = way * r.range(1.2, 2), V = Math.sqrt(2 * 92 * 88); for (let i = 0; i < 6; i++) this.put({ k: this.kind(), x, vx: (50 - x) * .3, v: V, g: 92, y0: H + 32, R: 21, p: i / 6 * TAU, s }); this.put({ k: -1, x, vx: (50 - x) * .3, v: V, g: 92, y0: H + 32 }); this.skip = true; gap += .6; }
    else { const g = 58; this.put({ k: MELON, x, vx: (50 - x) * .22, v: Math.sqrt(2 * g * 104), g, y0: H + 18, hp: 9, cuts: [], hit: -9 }); this.ev.push(['say', 'Melon géant', 50, 30]); gap += 1.1; }
    if (bad && !this.skip) this.toss(at * .3, -1); this.skip = false; this.next = t + gap;
  }
  gain(v, x, y) { this.add(v * (this.t > RUSH ? 2 : 1), x, y); }
  step(dt) {
    const t = this.t += dt; this.c += dt * (t < this.cold ? .42 : 1); if (t > RUSH && !this.fin) { this.fin = true; this.next = t; this.ev.push(['say', 'Frénésie ! Tout compte double', 50, 50, 1], ['sfx', 'go', { vol: .5 }, 'heavy']); }
    // Les dix dernières secondes : des fruits partout, plus une seule bombe
    if (t > this.next && t < 59) { if (this.fin) { for (let i = 0; i < 3; i++) this.toss(i * .12, this.kind()); this.next = t + .56; } else this.wave(); }
    this.l = this.l.filter(o => this.c < o.w || this.c - o.w < .5 || this.at(o)[1] < H + 14 + (o.R ?? 0)); this.h = this.h.filter(o => t - o.t < 1.1); if (this.run && t - this.last > .32) this.close();
  }
  /** Fin d'un geste : trois fruits ou plus d'un coup valent autant en plus, et un cadeau pour un autre. */
  close() { const n = this.run; this.run = 0; if (n < 3) return; this.gain(n, this.lx, this.ly); this.ev.push(['say', `${n} d'un coup`, this.lx, this.ly - 14]); this.ev.push(['send', n > 4 ? 2 : 1]); }
  cut(ax, ay, bx, by) {
    const an = Math.atan2(by - ay, bx - ax), { t, c } = this; for (const o of [...this.l]) {
      if (c < o.w || t < (o.safe ?? 0)) continue; const [x, y] = this.at(o); if (y > H + 4 || near(x, y, ax, ay, bx, by) > o.r + 1.5) continue; const vx = o.vx, vy = -o.v + o.g * (c - o.w);
      if (o.k === MELON && o.hp > 1) { if (t - o.hit < .13) continue; o.hit = t; o.hp--; o.cuts.push([an, ((bx - x) * -Math.sin(an) + (by - y) * Math.cos(an)) * .7]); this.gain(1); this.lx = x; this.ly = y; this.ev.push(['note', 12 - o.hp, .8], ['juice', MELON, x, y], ['sfx', 'slice', { vol: .5, rate: .8 }, 'click'], ['shake', 2]); continue; }
      this.l.splice(this.l.indexOf(o), 1); if (o.k < 0) { this.run = 0; this.ev.push(['burst', 9, x, y, 22, 420, 11], ['sfx', 'boom', { vol: .8 }]); this.add(-3, x, y); this.hurt(1.1); return; }
      for (const s of [0, 1]) if (o.k !== GRAPPE) this.h.push({ x, y, k: o.k, r: o.r, a: an + s * Math.PI, vx: vx + Math.cos(an + Math.PI / 2 + s * Math.PI) * 22, vy: Math.min(vy, 10) - 14, va: (s ? 1 : -1) * 2.4, t });
      this.run = t - this.last < .32 ? this.run + 1 : 1; this.last = t; this.lx = x; this.ly = y; this.ev.push(['note', 3 + this.run * 2], ['juice', o.k, x, y], ['sfx', 'slice', { vol: .5, rate: .9 + this.run * .08 }, 'click']);
      if (o.k === OR1 || o.k === MELON) { this.gain(5, x, y - 6); this.ev.push(['burst', o.k === OR1 ? 3 : 5, x, y, 20, 340, 9], ['sfx', 'pop', { vol: .7 }, 'heavy']); } else this.gain(1);
      if (o.k === GLACE) { this.cold = t + 3.5; this.ev.push(['ring', 5, x, y, 160], ['say', 'Au ralenti', 50, 40, 5], ['sfx', 'zap', { vol: .4, rate: .6 }]); } if (o.k === GRAPPE) for (let i = 0; i < 5; i++) this.put({ k: GRAIN, x, y0: y, vx: vx + (i - 2) * 17, v: 52 + (i % 2) * 14, safe: t + .16 });
    }
  }
  down(x, y, id) { this.P.set(id, [x, y]); } move(x, y, id) { const p = this.P.get(id); if (!p || Math.hypot(x - p[0], y - p[1]) < 1.2) return; if (!this.out) this.cut(p[0], p[1], x, y); this.P.set(id, [x, y]); this.blade?.push([x, y, this.t]); } up(x, y, id) { if (id < 0) this.P.clear(); else this.P.delete(id); }
  auto() {
    if (this.t < this.wait) return; const { rb, lv } = this, fly = this.l.filter(o => this.c > o.w + .5 && this.t > (o.safe ?? 0) && this.at(o)[1] < H - 22 && this.at(o)[1] > 4), bad = fly.filter(o => o.k < 0).map(o => this.at(o)), big = fly.find(o => o.k === MELON), l = fly.filter(o => o.k >= 0).map(o => this.at(o)); if (!l.length) return; if (!big && l.length < 3 && rb() < lv && !fly.some(o => o.k >= 0 && this.c - o.w > 1.35)) { this.wait = this.t + .09; return; } let [a, b] = [l[0], l[0]]; if (big) a = b = this.at(big); else for (const p of l) for (const q of l) if (p !== q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 62 && Math.hypot(p[0] - q[0], p[1] - q[1]) > Math.hypot(a[0] - b[0], a[1] - b[1]) && rb() < .5 + lv * .5) { a = p; b = q; }
    if (bad.some(p => near(p[0], p[1], a[0], a[1], b[0], b[1]) < 9) && rb() < .6 + lv * .37) { this.wait = this.t + .12; return; } const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = rb() * 3, ux = d > 1 ? (b[0] - a[0]) / d : Math.cos(w), uy = d > 1 ? (b[1] - a[1]) / d : Math.sin(w), e = big ? 20 : 9, x0 = a[0] - ux * e, y0 = a[1] - uy * e, x1 = b[0] + ux * e, y1 = b[1] + uy * e; for (let i = 1; i <= 5; i++) this.blade?.push([lerp(x0, x1, i / 5), lerp(y0, y1, i / 5), this.t]); this.cut(x0, y0, x1, y1); this.wait = this.t + (big ? .22 : .3) + (1 - lv) * (big ? .25 : .75) + rb() * (big ? .12 : .35);
  }
  look() { const l = []; for (const o of this.l) if (this.c > o.w) { const [x, y] = this.at(o); l.push(x, y, o.r * 1.1, o.k < 0 ? 9 : [5, 7, 3, 6, 1, 5, 3, 5, 6, 5, 6][o.k]); } return l; }
}
class TrancheView extends Stand {
  init() { this.s.blade = this.blade = []; this.drops = []; }
  ev([k, i, x, y]) { if (k !== 'juice') return; for (let j = 0; j < 9; j++) this.drops.push({ x, y, vx: (Math.random() - .5) * 90, vy: -Math.random() * 60, r: .6 + Math.random() * 1.5, c: FRUIT[i][1], t: this.s.t }); }
  world(c, s, t, dt) {
    for (let i = 0; i < 5; i++) { c.fillStyle = T.cell; c.globalAlpha = .7; c.fillRect(i * 22 - 5, 0, 11, H); } c.globalAlpha = 1; this.drops = this.drops.filter(d => s.t - d.t < .7); for (const d of this.drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 170 * dt; dot(c, d.x, d.y, d.r * (1 - (s.t - d.t) / .75), d.c); }
    for (const o of s.h) { const q = s.t - o.t; half(c, o.x + o.vx * q, o.y + o.vy * q + UP * q * q / 2 * 1.3, o.r, o.k, o.a + o.va * q); } for (const o of s.l) { if (s.c < o.w) continue; const [x, y] = s.at(o), a = o.a + o.va * (s.c - o.w); if (o.k < 0) petard(c, x, y, o.r, s.t); else if (o.k > 5 && o.k < GRAIN) rare(c, x, y, o, a, s.t); else fruit(c, x, y, o.r, o.k, a); }
    if (s.t < s.cold) { c.strokeStyle = '#8CCBE0'; c.lineWidth = 2.4; c.globalAlpha = Math.min(1, (s.cold - s.t) * 2); c.beginPath(); c.roundRect(1.2, 1.2, 97.6, H - 2.4, 4); c.stroke(); c.globalAlpha = 1; } if (s.fin && !this.demo) { box(c, 83, 4, 14, 9, 3, COL[1]); text(c, '×2', 90, 8.8, 5.6, '#fff', { w: 800 }); }
    const b = this.blade; while (b.length && s.t - b[0][2] > .16) b.shift(); if (b.length > 1) { c.lineCap = c.lineJoin = 'round'; for (let i = 1; i < b.length; i++) { const k = 1 - (s.t - b[i][2]) / .16; if (Math.hypot(b[i][0] - b[i - 1][0], b[i][1] - b[i - 1][1]) > 70 || k <= 0) continue; c.strokeStyle = T.ink; c.lineWidth = .4 + 2.6 * k; c.beginPath(); c.moveTo(b[i - 1][0], b[i - 1][1]); c.lineTo(b[i][0], b[i][1]); c.stroke(); } }
  }
}
export const tranche = stand({
  id: 'tranche', name: 'Tranche', rule: 'Tranche les fruits en l\'air d\'un coup de doigt. Jamais les bombes.', trio: true, aim: true,
  how: 'Un point par fruit. Trois fruits ou plus dans le même geste comptent double et envoient une bombe chez un autre. Trancher une bombe coûte trois points et une seconde. Le doré vaut cinq, le glacé ralentit tout, la grappe éclate en cinq grains, et le melon géant se fend à chaque passage. Les vagues changent à chaque partie. Les dix dernières secondes, plus de bombes et tout compte double.',
  art: '<g transform="rotate(-35 12 12)">' + P('M4.500 11A7.500 7.500 0 0 1 19.500 11Z', 'R') + P('M4.500 14.500A7.500 7.500 0 0 0 19.500 14.500Z', 'O') + '</g>' + L('M3 21L21 3', 'K', 2), demo: booth(Tranche, TrancheView, { seed: 12, from: 14, top: 0, zoom: .667, left: -25 }),
}, Tranche, TrancheView);

/* ---------- Couteaux ---------- */
const CX = 50, CY = 52, RR = 25, GAP = .235, FLYT = .085, LEN = 17, turnOf = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Ce qu'on trouve planté dans une bûche : pomme, lame d'or, cristal. */
const POMME = 0, OR = 1, CRISTAL = 2, HARD = .5 /* demi-largeur d'une plaque du chef */;
/** Trois chefs, dans un ordre tiré au sort : le blindé et ses plaques, le têtu qui repart à l'envers à chaque couteau, le dormeur qu'un couteau réveille. */
const BLINDE = 1, TETU = 2, DORMEUR = 3, CHEFS = { [BLINDE]: ['Le blindé', '#8B6A8F'], [TETU]: ['Le têtu', '#B5674A'], [DORMEUR]: ['Le dormeur', '#6C8AA6'] };
class Couteaux extends Play {
  constructor(seed) { super(seed, 7002); this.H = H; this.n = 0; const e = rng(mix(seed, 7012)); this.chefs = e.shuffle([BLINDE, TETU, DORMEUR]); this.rare = 5 + e.int(2) + (e() < .5 ? 3 : 0); if (this.rare % 4 === 3) this.rare++; this.fly = []; this.off = []; this.gold = 0; this.cold = 0; this.log(0); this.wait = .8; this.cd = 0; }
  /** Une place libre sur la bûche, loin de tout ce qui y est déjà. */
  free(r, m = .5) { const { o } = this; for (let i = 0; i < 60; i++) { const a = r() * TAU; if ([...o.k, ...o.a].every(b => Math.abs(turnOf(a - b[0])) > m)) return a; } return null; }
  log(t) {
    const { r, n } = this, hard = Math.min(1, n / 9), boss = n % 4 === 3 ? this.chefs[(n >> 2) % 3] : 0, rare = n === this.rare; // une bûche sur quatre est un chef, et une par partie est couverte de pommes
    this.o = { t, q: 0, boss, rare, off: 0, nap: boss === DORMEUR, wake: t + 1.1, kind: n < 1 ? 0 : boss ? 0 : r.int(4), dir: r() < .5 ? -1 : 1, w: r.range(1.5, 2.1) + hard * 1.1, b: n < 1 ? 0 : r.range(.3, 1.1) * (.5 + hard), f: r.range(1.1, 2.2), need: boss ? 8 : Math.min(8, 5 + (n >> 1)), k: [], a: [], miss: 0 };
    const { o } = this, put = (l, v) => { const a = this.free(r); if (a !== null) l.push([a, v]); }; if (boss === DORMEUR) o.w = 3.4 + hard; for (let i = 0; i < (rare ? 0 : Math.min(3, n) - (boss ? 1 : 0)); i++) put(o.k, 0); for (let i = 0; i < (rare ? 6 : 1 + r.int(2)); i++) put(o.a, POMME); if (boss) this.ev.push(['say', CHEFS[boss][0], CX, 104]); if (rare) this.ev.push(['say', 'Bûche aux pommes', CX, 104, 1]); if (n && r() < (boss ? 1 : .42)) put(o.a, r() < .5 ? OR : CRISTAL); o.left = o.need;
  }
  /** Les autres nous envoient des couteaux déjà plantés. */
  recv(k) { const { o } = this; for (let i = 0; i < k && o.k.length < 12; i++) { const a = this.free(this.rb, .42); if (a !== null) o.k.push([a, this.t, 8]); } this.hitAt = this.t; this.ev.push(['burst', 8, CX, CY, 12, 300, 8], ['say', 'Couteau reçu', CX, CY - RR - 17]); }
  /** Quatre façons de tourner : balancée, par à-coups, en va-et-vient, en vagues. */
  turnAt(q) { const { kind, w, b, f, dir } = this.o; if (kind === 1) { const u = q / .95, i = Math.floor(u), k = Math.min(1, (u - i) * 1.55); return dir * w * 1.05 * (i + k * k * (3 - 2 * k)); } if (kind === 2) return dir * (2.5 * Math.sin(q * w * .62) + q * .45); if (kind === 3) return dir * w * (q - Math.sin(q * f * 1.5) / (f * 1.5) * .9); return dir * (w * q + b * Math.sin(f * q) * 1.6); }
  get rate() { return this.o.nap ? 0 : this.t < this.cold ? .3 : 1; }
  angle(t) { return this.o.off + this.turnAt(this.o.q + (t - this.t) * this.rate); }
  /** Un couteau vient de toucher : le têtu repart à l'envers, le dormeur se réveille. */
  stir() { const { o } = this; if (o.boss === TETU) { const a = this.angle(this.t); o.dir = -o.dir; o.off += a - this.angle(this.t); } if (o.nap) { o.nap = false; o.wake = this.t + .9 + this.rb() * .5; } }
  down() { if (this.t < this.cd || this.t < this.o.t || this.o.left - this.fly.length < 1) return; this.cd = this.t + .12; this.fly.push(this.t); this.ev.push(['sfx', 'swish', { vol: .3, rate: 1.7 }]); }
  gap(t) { const a = Math.PI / 2 - this.angle(t); return Math.min(9, ...this.o.k.map(k => Math.abs(turnOf(a - k[0])))); }
  /** Les plaques du chef, d'un côté et de l'autre. */
  plate(t) { const q = this.o.q + (t - this.t) * this.rate; return -this.o.dir * q * 1.25; }
  shut(t) { if (this.o.boss !== BLINDE) return false; const a = Math.PI / 2 - this.plate(t); return Math.abs(Math.sin(a)) < Math.sin(HARD); }
  step(dt) {
    const t = this.t += dt, { o } = this; if (t > o.t) o.q += dt * this.rate; if (o.boss === DORMEUR && t > o.wake) { o.nap = !o.nap; o.wake = t + (o.nap ? 1.1 : .9 + this.rb() * .5); } this.off = this.off.filter(k => t - k.t < .8);
    while (this.fly.length && t >= this.fly[0] + FLYT) {
      this.fly.shift(); const a = turnOf(Math.PI / 2 - this.angle(t)), hot = this.gold > 0, shut = this.shut(t);
      if (shut || !hot && this.gap(t) < GAP) { const y = CY + RR + (shut ? LEN + 5 : 6); this.fly.length = 0; o.miss++; this.off.push({ t, x: CX, y, s: this.rb() < .5 ? -1 : 1 }); this.ev.push(['burst', 8, CX, y - 2, 12, 320, 7], ['sfx', 'zap', { vol: .5 }]); this.hurt(shut ? .6 : .9); break; }
      if (hot) { this.gold--; const had = o.k.length; o.k = o.k.filter(k => Math.abs(turnOf(a - k[0])) >= GAP); if (o.k.length < had) this.ev.push(['burst', 3, CX, CY + RR + 6, 14, 340, 8], ['sfx', 'crash', { vol: .45, rate: 1.7 }]); }
      o.k.push([a, t]); o.left--; this.hitAt = t; this.stir(); this.combo++; let v = 1; o.a = o.a.filter(b => { if (Math.abs(turnOf(a - b[0])) > .27) return true; if (b[1] === POMME) { v += 2; this.ev.push(['burst', 1, CX, CY + RR, 12, 280, 8]); } else { v++; if (b[1] === OR) { this.gold = 4; this.ev.push(['burst', 3, CX, CY + RR, 16, 320, 9], ['say', 'Lames d\'or', CX, 104, 3]); } else { this.cold = t + 4; this.ev.push(['burst', 5, CX, CY + RR, 16, 320, 9], ['say', 'Ralenti', CX, 104, 5]); } this.ev.push(['sfx', 'done', { vol: .7 }, 'twice']); } this.ev.push(['sfx', 'slice', { vol: .7 }]); return false; });
      this.ev.push(['sfx', 'drop', { vol: .55, rate: 1.5 }, 'click'], ['note', Math.min(14, this.combo)]); this.add(v, CX + 14, CY + RR + 14);
      if (!o.left) { const clean = !o.miss, w = (o.boss ? 8 : 3) + (clean ? 2 : 0); this.add(w, CX, CY); this.gone = { ...o, t, at: this.angle(t) }; this.ev.push(['burst', o.boss ? 8 : 7, CX, CY, 26, 420, 13], ['ring', 7, CX, CY, 120], ['sfx', 'boom', { vol: .6, rate: 1.3 }, 'heavy'], ['shake', o.boss ? 12 : 7]); if (clean) this.ev.push(['say', o.boss ? 'Chef vaincu' : 'Sans faute', CX, CY - RR - 14]); if (clean || o.boss) this.ev.push(['send', o.boss ? 2 : 1]); this.n++; this.fly.length = 0; this.log(t + .42); break; }
    }
  }
  auto() { const { t, rb, lv, o } = this; if (t < this.wait || t < o.t || this.fly.length) return; const g = this.gold > 0 ? 9 : this.gap(t + FLYT), shut = this.shut(t + FLYT) || this.shut(t + FLYT + .05); if (!shut && g > GAP + .03 + (rb() < .3 ? .08 : 0) || rb() < (1 - lv) * .006) { this.down(); this.wait = t + .22 + (1 - lv) * .55 + rb() * .3; } }
  look() { const l = [CX, CY, RR, this.o.boss ? 8 : 7], a = this.angle(this.t); if (this.t < this.o.t) return []; for (const k of this.o.k) l.push(CX + Math.cos(a + k[0]) * (RR + 7), CY + Math.sin(a + k[0]) * (RR + 7), 4, 8); for (let i = 0; i < this.o.left; i++) l.push(12, 136 - i * 8, 3, this.gold > i ? 3 : 8); return l; }
}
const INK2 = '#16181D';
/** Pomme, éclair doré ou cristal, posé au bord de la bûche. */
const butin = (c, k, t) => {
  if (k === POMME) { dot(c, 0, 0, 4.4, COL[1]); dot(c, -1.4, -1.4, 1, '#F3B1A6'); c.fillStyle = '#8FB061'; c.beginPath(); c.ellipse(1.6, -4.8, 2, 1, -.5, 0, 7); c.fill(); return; }
  const z = 1 + Math.sin(t * 6) * .07; c.save(); c.scale(z, z); dot(c, 0, 0, 5.2, COL[k === OR ? 3 : 5]); c.fillStyle = k === OR ? INK2 : '#fff'; c.beginPath(); if (k === OR) for (const [x, y] of [[0, -3.6], [1.1, -1.6], [1.1, 1], [2.200, 1], [2.200, 2], [.7, 2], [.7, 3.6], [-.7, 3.6], [-.7, 2], [-2.200, 2], [-2.200, 1], [-1.1, 1], [-1.1, -1.6]]) c.lineTo(x, y); else for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 1.1 : 3.8; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); c.restore();
};
const lame = (c, col, gold) => { c.fillStyle = gold ? '#C58F16' : T.dark ? '#D5DAE2' : '#AEB6C1'; c.beginPath(); c.moveTo(0, -LEN * .56); c.lineTo(2, -LEN * .36); c.lineTo(2, LEN * .1); c.lineTo(-2, LEN * .1); c.lineTo(-2, -LEN * .36); c.fill(); c.fillStyle = gold ? '#F3C94F' : T.dark ? '#F2F4F7' : '#D9DEE5'; c.fillRect(-2, -LEN * .36, 1.6, LEN * .46); box(c, -3, LEN * .08, 6, 1.8, .7, '#2B2F37'); box(c, -1.9, LEN * .17, 3.8, LEN * .42, 1.3, shade(COL[col], -.2)); box(c, -1.9, LEN * .17, 2.8, LEN * .42, 1.2, COL[col]); };
class CouteauxView extends Stand {
  world(c, s, t) {
    const { o } = s, me = SLOT[this.g.id], A = s.angle(s.t), cold = s.t < s.cold, WOOD = '#C79A6C', bump = s.hitAt ? Math.max(0, 1 - (s.t - s.hitAt) / .1) * 1.6 : 0; if (s.t >= o.t) {
      const k = ease.back(clamp((s.t - o.t) / .25, 0, 1)); c.save(); c.translate(CX, CY - bump); c.scale(k, k); c.rotate(A); for (const [a, at, col] of o.k) { c.save(); c.rotate(a + Math.PI / 2 + Math.PI); const far = col ? (1 - ease.out(clamp((s.t - at) / .22, 0, 1))) * 26 : 0; c.translate(0, RR + LEN * .28 + far); lame(c, col ?? me); c.restore(); } for (const [a, kind] of o.a) { c.save(); c.rotate(a); c.translate(RR + 3.4, 0); c.rotate(Math.PI / 2); butin(c, kind, s.t); c.restore(); }
      const wood = o.boss ? CHEFS[o.boss][1] : o.rare ? '#D9A441' : cold ? '#A9B9C4' : WOOD; dot(c, 0, 0, RR, shade(wood, -.35)); dot(c, 0, 0, RR - 2.2, wood); c.strokeStyle = shade(wood, -.16); c.lineWidth = 1; for (const r of [6, 11.5, 17]) { c.beginPath(); c.arc(.6, .4, r, 0, 7); c.stroke(); } line(c, shade(wood, -.16), 1, [0, 0], [RR - 5, -4]); if (o.boss) { c.rotate(-A); eyes(c, 0, -2, 4.6, o.boss === TETU ? o.dir * .9 : Math.sin(s.t * 1.7) * .5, .4, o.nap); if (!o.nap) { line(c, INK2, 2, [-8, -11], [-2.5, -8.500]); line(c, INK2, 2, [8, -11], [2.5, -8.500]); } if (o.nap) dot(c, 0, 9.5, 1.8 + Math.sin(s.t * 5) * .5, INK2); else line(c, INK2, 1.8, [-5, 10], [5, 10]); c.rotate(s.plate(s.t)); if (o.boss === BLINDE) for (const f of [0, Math.PI]) { c.lineCap = 'butt'; c.lineWidth = 4.4; c.strokeStyle = shade(T.dark ? '#9AA3B0' : '#7D8794', -.3); c.beginPath(); c.arc(0, .6, RR + LEN + 3.5, f - HARD, f + HARD); c.stroke(); c.strokeStyle = T.dark ? '#9AA3B0' : '#7D8794'; c.beginPath(); c.arc(0, 0, RR + LEN + 3.5, f - HARD, f + HARD); c.stroke(); for (const e of [-.36, 0, .36]) dot(c, Math.cos(f + e) * (RR + LEN + 3.5), Math.sin(f + e) * (RR + LEN + 3.5), .8, '#fff'); } } c.restore(); }
    const g = s.gone; if (g && s.t - g.t < .6) { const q = s.t - g.t; for (let i = 0; i < 4; i++) { const a = g.at + i * TAU / 4; c.save(); c.globalAlpha = 1 - q / .6; c.translate(CX + Math.cos(a + .78) * q * 80, CY + Math.sin(a + .78) * q * 60 + q * q * 160); c.rotate(a + q * 5 * (i % 2 ? 1 : -1)); const wood = g.boss ? CHEFS[g.boss][1] : g.rare ? '#D9A441' : WOOD; c.fillStyle = shade(wood, -.35); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, RR, 0, TAU / 4); c.fill(); c.fillStyle = wood; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, RR - 2.2, 0, TAU / 4); c.fill(); c.restore(); } c.globalAlpha = 1; }
    for (const k of s.off) { const q = s.t - k.t; c.save(); c.globalAlpha = 1 - q / .8; c.translate(k.x + k.s * q * 60, k.y + q * 40 + q * q * 130); c.rotate(k.s * q * 14); lame(c, me); c.restore(); } for (const f of s.fly) { c.save(); c.translate(CX, lerp(122, CY + RR + LEN * .28, clamp((s.t - f) / FLYT, 0, 1))); lame(c, me, s.gold > 0); c.restore(); }
    const left = o.left - s.fly.length; if (left > 0 && s.t >= o.t) { const k = ease.out(clamp((s.t - s.cd + .12) / .1, 0, 1)); c.save(); c.translate(CX, 122 + (1 - k) * 14); lame(c, me, s.gold > s.fly.length); c.restore(); } for (let i = 0; i < o.need; i++) { c.save(); c.translate(11, 138 - i * 9); c.rotate(Math.PI / 2); c.scale(.62, .62); c.globalAlpha = i < left ? 1 : .16; lame(c, me, i < left && left - i <= s.gold - s.fly.length); c.restore(); } c.globalAlpha = 1;
  }
}
export const couteaux = stand({
  id: 'couteaux', name: 'Couteaux', rule: 'Touche pour planter un couteau dans la bûche. Jamais sur un autre couteau.', secs: 75, trio: true, aim: true,
  how: 'Un point par couteau, trois s\'il coupe une pomme, trois de plus quand la bûche éclate. Une bûche finie sans faute plante un couteau chez un autre. Les lames d\'or fendent les couteaux, le cristal ralentit tout. Une bûche sur quatre est un chef : le blindé a deux plaques qui tournent, le têtu repart à l\'envers à chaque couteau, le dormeur s\'arrête et un couteau le réveille. Une fois par partie, une bûche est couverte de pommes.',
  art: O(12, 8.500, 7, 'O') + O(12, 8.500, 2.600, 'Y') + L('M12 12V17', 'G', 2.600) + L('M12 18.500V22', 'R', 3.400), demo: booth(Couteaux, CouteauxView, { seed: 8, from: 1.2, top: 6, zoom: .85, left: -8.8 }),
}, Couteaux, CouteauxView);

/* ---------- Paniers ----------
 * Le geste ne donne que la direction. Toutes les quatre réussites, ou au bout de onze secondes, la situation change. */
const HY = 40, BY = 126, SHOT = .74, RIM = 9.5, PF = 50, GY = 86, SITES = ['glisse', 'double', 'garde', 'vent', 'monte', 'petit'];
class Paniers extends Play {
  constructor(seed) { super(seed, 7003); this.H = H; this.seed = seed; this.bag = [...this.r.shuffle([...SITES]), ...this.r.shuffle([...SITES])]; this.k = -1; this.shots = 0; this.S = []; this.ready = 0; this.wait = .8; this.hot = 0; this.net = -9; this.guard = -9; this.x = this.r.range(28, 72); this.B = []; this.go(); }
  /** Une situation : un ou deux paniers, qui bougent ou non, un gardien, du vent. */
  go() {
    const r = rng(mix(this.seed, 7100 + ++this.k)), kind = this.kind = this.k ? this.bag[(this.k - 1) % 12] : ''; this.from = this.t; this.n = 0; this.ph = r() * 6; this.way = r() < .5 ? -1 : 1; this.pace = .85 + Math.min(1, this.k / 7) * .75; this.home = r.shuffle([r.range(26, 40), r.range(43, 57), r.range(60, 74), r.range(34, 66)]); this.airs = [1, -1, 1, -1].map(s => s * this.way * r.range(8, 16)); this.sw = r.int(4);
    const l = kind === 'double' ? [[RIM, 0], [6.4, 1]] : kind === 'petit' ? [[6.4, 2]] : [[RIM, 0]]; this.B.length = Math.min(this.B.length, l.length); l.forEach(([w, g], i) => { const p = this.place(i), b = this.B[i] ??= { x: p[0], y: p[1], vx: 0, vy: 0, r: w, born: this.t }; b.R = w; b.g = g; });
  }
  get air() { return this.kind === 'vent' ? this.airs[this.n % 4] : 0; }
  place(i) { const { kind, way } = this, p = this.ph + (this.t - this.from) * this.pace, s = Math.sin(p), h = this.home[this.n % 4]; if (kind === 'double') return i ? [50 + way * 24 + s * 5 * this.pace, 29] : [50 - way * 21, 47]; if (kind === 'glisse') return [50 + (this.sw === 1 ? s * .62 + Math.sin(p * 2.3) * .38 : this.sw === 2 ? clamp(s * 1.5, -1, 1) : this.sw === 3 ? s * Math.cos(p * .37) : s) * (18 + this.pace * 8), HY]; if (kind === 'monte') return [h, 43 + Math.sin(p * 1.4) * 14]; if (kind === 'petit') return [h + s * 6 * this.pace, HY]; return [h, HY]; }
  /** Le gardien passe et repasse devant le ballon : celui de la situation, ou celui qu'un autre envoie. */
  get keeper() { const t = this.t; if (this.kind !== 'garde' && t > this.guard) return null; return 50 + Math.sin(t * (1.25 + this.pace * .35)) * 33; }
  recv() { this.guard = Math.max(this.guard, this.t) + 7; this.ev.push(['say', 'Un gardien !', 50, 66, 1]); }
  down(x, y, id) { this.d = [x, y, id]; } up(x, y, id) { const d = this.d; this.d = null; if (!d || id < 0 || this.t < this.ready) return; const dx = x - d[0], dy = d[1] - y; if (dy < 7) return; this.shoot(dx / dy); }
  /** Le ballon part vers le panier que la direction frôle de plus près. */
  shoot(k) {
    let b = null, best = 1e9; for (const o of this.B) { const y = o.y + o.vy * SHOT, d = this.x + k * (BY - y) + this.air - o.x - o.vx * SHOT; if (Math.abs(d) / o.R < best) { best = Math.abs(d) / o.R; b = { o, y, d }; } } const { o, y, d } = b, e = Math.abs(d) < 9 ? d * .72 : d; this.shots++; this.S.push({ t: this.t, x: this.x, X: o.x + o.vx * SHOT + e, Y: y, w: this.air, b: o, hot: this.hot > 2, or: this.shots % 5 === 0, a: this.rb() * 6 }); this.ready = this.t + .42; this.x = this.r.range(24, 76); this.ev.push(['sfx', 'swish', { vol: .5, rate: 1.1 }, 'click']);
  }
  pos(o) { const k = (this.t - o.t) / SHOT; if (o.end) { const q = this.t - o.end; return [o.ex + (o.vx ?? 0) * q, o.ey + (o.vy ?? 40) * q + 150 * q * q, o.k ?? .62]; } return [lerp(o.x, o.X - o.w, k) + o.w * k * k, BY + (o.Y - BY) * k - 128 * k * (1 - k), lerp(1, .62, ease.out(k))]; }
  step(dt) {
    const t = this.t += dt; if (this.k ? this.n >= 4 || t - this.from > 11 : this.n >= 3) this.go(); if (t > PF && !this.fin) { this.fin = true; this.ev.push(['say', 'Tout compte double', 50, 84, 1], ['sfx', 'go', { vol: .5 }]); }
    this.B.forEach((b, i) => { const [X, Y] = this.place(i), x = b.x, y = b.y, m = Math.min(1, dt * 9); b.x = lerp(x, X, m); b.y = lerp(y, Y, m); b.r = lerp(b.r, b.R, m); b.vx = lerp(b.vx, (b.x - x) / dt, .1); b.vy = lerp(b.vy, (b.y - y) / dt, .1); if (Math.abs(b.vx) > 90) b.vx = 0; if (Math.abs(b.vy) > 60) b.vy = 0; }); const G = this.keeper;
    for (const o of this.S) {
      if (o.end) continue; if (G !== null && !o.by) { const [x, y, k] = this.pos(o); if (y < GY + 5 && y > GY - 8 && t - o.t < .3) { o.by = true; if (Math.abs(x - G) < 11) { o.end = t; o.ex = x; o.ey = y; o.k = k; o.vx = (x < G ? -1 : 1) * 42; o.vy = -8; this.hot = 0; this.hitAt = t; this.ev.push(['sfx', 'hit', { vol: .6 }, 'twice'], ['shake', 4]); continue; } } }
      if (t - o.t < SHOT) continue; const b = o.b, d = o.X - b.x, a = Math.abs(d); o.end = t; o.ex = o.X; o.ey = b.y; if (this.B.includes(b) && a < b.r - 3) {
        this.n++; this.hot++; b.net = t; o.in = true; o.vx = -d * 3; const mid = a < 2.6, w = ((mid ? 3 : 2) + (b.g ? 2 : 0) + (this.hot > 3 ? 1 : 0)) * (o.or ? 2 : 1) * (t > PF ? 2 : 1); this.add(w, b.x, b.y - 14); this.ev.push(['note', Math.min(15, 4 + this.hot * 2)], ['sfx', mid || b.g ? 'done' : 'pop', { vol: .6 }, 'twice']); if (this.hot === 3) this.ev.push(['say', 'En feu', b.x, b.y - 28, 7]); if (this.hot % 4 === 3) this.ev.push(['send', 1]); if (this.hot > 3 || o.or) this.ev.push(['burst', o.or ? 3 : 7, b.x, b.y + 6, 10, 260, 8]);
      } else { this.hot = 0; if (a < b.r + 3.5) { o.vx = Math.sign(d) * 46; o.vy = -46; this.ev.push(['sfx', 'bad', { vol: .5 }, 'click']); b.rim = t; } else { o.vy = 60; this.ev.push(['sfx', 'drop', { vol: .3 }]); } }
    }
    this.S = this.S.filter(o => !o.end || t - o.end < .8);
  }
  auto() {
    const { t, rb, lv } = this; if (t < this.wait || t < this.ready) return; const G = this.keeper; if (G !== null && Math.abs(G - this.x) < 15 && rb() < .5 + lv * .5) { this.wait = t + .06; return; } const b = this.B[1] && rb() < .15 + lv * .6 ? this.B[1] : this.B[0], aim = b.x + b.vx * SHOT - this.air * (.5 + lv * .5), e = (rb() + rb() - 1) * (17 - lv * 9); this.shoot((aim + e - this.x) / (BY - b.y - b.vy * SHOT)); this.wait = t + .85 + (1 - lv) * .7 + rb() * .5;
  }
  look() { const l = []; for (const b of this.B) l.push(b.x - b.r, b.y, 2.5, b.g ? 3 : 1, b.x + b.r, b.y, 2.5, b.g ? 3 : 1); if (this.keeper !== null) l.push(this.keeper, GY, 8, 8); for (const o of this.S) { const [x, y, k] = this.pos(o); l.push(x, y, 8 * k, 7); } if (this.t >= this.ready) l.push(this.x, BY, 8, 7); return l; }
}
const ballon = (c, x, y, r, a, hot, t, or) => { if (hot) for (let i = 0; i < 5; i++) dot(c, x + Math.sin(t * 30 + i * 2) * r * .4, y + r * (.5 + i * .32), r * (.7 - i * .11), i % 2 ? COL[3] : COL[1]); dot(c, x, y, r, or ? '#A87B16' : '#B85F22'); dot(c, x, y - r * .05, r * .93, COL[or ? 3 : 7]); c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = '#4A2A16'; c.lineWidth = r * .1; c.beginPath(); c.moveTo(-r * .93, 0); c.lineTo(r * .93, 0); c.moveTo(0, -r * .93); c.lineTo(0, r * .93); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 1.25, 0, r * .85, s > 0 ? 2.2 : -.94, s > 0 ? 4.08 : .94); c.stroke(); } c.restore(); };
class PaniersView extends Stand {
  after(c, t) { if (this.s.shots || this.s.S.length) this.gestu = true; if (this.g.plays && !this.gestu && t > .2 && t < 7) aide(c, 'Pousse le ballon vers le cercle', this.F.x + this.F.w / 2, this.F.y + this.F.h - 24, 15); }
  /** Le poteau, la planche et le cadre d'un panier. */
  board(c, s, b) { const { x, y } = b, k = b.r / RIM, D = T.dark; c.fillStyle = T.sub; c.fillRect(x - 1.5 * k, y - 4, 3 * k, 112 - y); box(c, x - 19 * k, y - 30 * k, 38 * k, 28 * k, 3, D ? '#2B2F37' : '#C9CFD8'); box(c, x - 17.500 * k, y - 28.500 * k, 35 * k, 25 * k, 2, b.g ? COL[3] : D ? '#D5DAE2' : '#fff'); c.strokeStyle = b.g ? '#16181D' : COL[1]; c.lineWidth = 1.4 * k; c.strokeRect(x - 7 * k, y - 17 * k, 14 * k, 11 * k); }
  hoop(c, s, b) { const { x, y, r } = b, k = r / RIM, sh = b.rim && s.t - b.rim < .25 ? Math.sin(s.t * 90) * .8 : 0, n = Math.max(0, 1 - (s.t - (b.net ?? -9)) / .35), q = Math.sin(n * 9) * 2 * n + s.air * .18; c.strokeStyle = T.dark ? '#C3C9D2' : '#8C95A3'; c.lineWidth = .7; for (let i = 0; i <= 5; i++) { const a = -1 + i * .4; c.beginPath(); c.moveTo(x + a * r, y + sh); c.quadraticCurveTo(x + a * r * .8 + q, y + 7 * k, x + a * r * .58 + q, y + 14 * k + n * 3); c.stroke(); } for (const j of [4.500, 9.500]) { const w = r * (1 - j * .032); c.beginPath(); c.moveTo(x - w + q * j / 12, y + j * k); c.lineTo(x + w + q * j / 12, y + j * k); c.stroke(); } box(c, x - r - 1, y - 1.3 + sh, r * 2 + 2, 2.6, 1.3, b.g ? '#C58F16' : COL[1]); }
  world(c, s, t) {
    const f = T.dark ? '#3A2F29' : '#EBCFB2'; c.fillStyle = f; c.fillRect(0, 112, 100, 38); c.fillStyle = shade(f, T.dark ? .1 : -.08); for (let i = 0; i < 5; i++) c.fillRect(i * 23 - 4, 112, .8, 38); c.fillRect(0, 111, 100, 1.4);
    const w = s.air; if (w) { const n = Math.ceil(Math.abs(w) / 4), S = Math.sign(w); for (let i = 0; i < n; i++) { const X = 50 + (i - (n - 1) / 2) * 7 * S, on = Math.floor(s.t * 6) % (n + 2) === i; line(c, on ? T.ink : T.sub, 1.6, [X - 1.6 * S, 98], [X + 1.6 * S, 101.500], [X - 1.6 * S, 105]); } }
    for (const b of s.B) this.board(c, s, b); const back = s.S.filter(o => !o.end || !o.in), thru = s.S.filter(o => o.end && o.in), ball = o => { const [X, Y, k] = s.pos(o); ballon(c, X, Y, 8 * k, o.a + (s.t - o.t) * 6, o.hot, s.t, o.or); }; for (const o of thru) ball(o); for (const b of s.B) this.hoop(c, s, b);
    const G = s.keeper, low = back.filter(o => !o.end && s.pos(o)[1] < GY - 8), near = back.filter(o => !low.includes(o)); for (const o of low) ball(o); if (G !== null) { const j = s.hitAt && s.t - s.hitAt < .2 ? 2 : 0, v = Math.cos(s.t * (1.25 + s.pace * .35)); for (const q of [-1, 1]) { box(c, G + q * 6.4 - 1.6, GY - 16 - j, 3.2, 12, 1.5, shade(COL[8], -.2)); box(c, G + q * 3 - 1.5, GY + 6, 3, 4, 1, shade(COL[8], -.35)); } this.bl(c, G - 7.5, GY - 8, 15, 8); eyes(c, G + v * 1.2, GY - 2, 2.4, v, .3); } for (const o of near) ball(o);
    if (s.t >= s.ready - .12) { const k = ease.back(clamp((s.t - s.ready + .12) / .2, 0, 1)); c.globalAlpha = .16; c.fillStyle = '#16181D'; c.beginPath(); c.ellipse(s.x, BY + 9, 7 * k, 2 * k, 0, 0, 7); c.fill(); c.globalAlpha = 1; ballon(c, s.x, BY, 8 * k, .5, s.hot > 2, s.t, (s.shots + 1) % 5 === 0); if (s.t < 4 && !s.shots && !this.demo) { const u = s.t % 1.2 / 1.2; c.globalAlpha = .4 * (1 - u); dot(c, s.x, BY - 8 - u * 34, 4, T.ink); c.globalAlpha = 1; } }
    if (s.t > PF && !this.demo) { box(c, 82, 4, 14, 9, 3, COL[1]); text(c, '×2', 89, 8.8, 5.6, '#fff', { w: 800 }); }
  }
}
export const paniers = stand({
  id: 'paniers', name: 'Paniers', trio: true, aim: true, rule: 'Pousse le ballon vers le cercle d\'un coup de doigt.',
  how: 'Seule la direction compte. Trois points au milieu du filet, deux sinon, et deux de plus pour un petit panier doré. À partir de quatre paniers de suite, un point de plus à chaque fois. La situation change sans cesse : panier qui glisse, qui monte, vent, gardien, ou deux paniers au choix. Un ballon sur cinq est doré et compte double. Trois de suite envoient un gardien chez un autre. Les dix dernières secondes, tout compte double.',
  art: O(12, 16, 6.500, 'O') + L('M5.700 16H18.300M12 9.700V22.300', 'K', 1.200) + L('M4 4.500H20', 'R', 3) + L('M6.500 6.500L8 9M17.500 6.500L16 9', 'G', 1.400), demo: booth(Paniers, PaniersView, { seed: 4, from: 6, top: 0, zoom: .667, left: -25 }),
}, Paniers, PaniersView);

/* ---------- Envahisseurs ---------- */
const hyp = Math.hypot, SHIP = 136, BOSS = [27, 57];
/** Les armes des caisses : leur nom, leur cadence, leur couleur. */
const ARMS = { triple: ['Triple tir', .2, 3], rayon: ['Rayon', .3, 5], bombe: ['Bombes', .5, 7], tete: ['Têtes chercheuses', .21, 6], rafale: ['Rafale', .11, 1], bulle: ['Bouclier', 0, 2] };
const WAVES = { rang: 'En rangs', plonge: 'Les plongeurs', ronde: 'La ronde', serpent: 'Le serpent', mur: 'Derrière le mur', scinde: 'Ils se coupent en deux' };
class Invasion extends Play {
  constructor(seed) {
    super(seed, 7004); this.sd = seed; this.H = H; this.x = 50; this.X = 50; this.E = []; this.B = []; this.F = []; this.G = []; this.n = 0; this.gun = 0; this.fire = 0; this.safe = 0; this.arm = null; this.bulle = false; this.kills = 0; this.wait = 0; this.rays = []; const d = rng(mix(seed, 431)), bag = []; this.plan = ['rang']; while (this.plan.length < 30) { if (!bag.length) bag.push(...d.shuffle(Object.keys(WAVES).slice(this.plan.length < 2 ? 1 : 0))); this.plan.push(bag.pop()); }
    this.gifts = Array.from({ length: 30 }, () => { const l = d.shuffle(Object.keys(ARMS)); return [l[0], l[1]]; }); this.bosses = d.shuffle(['pluie', 'laser', 'nid']).slice(0, 2).map((k, i) => [BOSS[i], k]); this.ufo = [d.range(9, 16), d.range(36, 44), d.range(49, 54)].map(t => [t, d() < .5 ? -1 : 1]); this.wave();
  }
  /** Une vague : la même pour tous, chacune avec sa façon de bouger. */
  wave() {
    const { n } = this, d = rng(mix(this.sd, 600 + n)), k = this.kind = this.plan[n % 30], col = 1 + d.int(7), E = this.E; this.w0 = this.t; this.sway = d.range(.6, 1.1); const put = o => E.push({ x: 50, y: -30, hp: 1, s: 8.6, c: col, i: E.length, ...o }), tough = () => n > 1 && d() < .08 + n * .03;
    const rows = (w, h, y0, shape = 0) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (shape === 1 && (x + y) % 2 && w > 4) continue; if (shape === 2 && Math.abs(x - (w - 1) / 2) < y - 1) continue; const t = tough(); put({ gx: (x - (w - 1) / 2) * 13, gy: y0 + y * 12, y: -40 + y * 12, c: (col + y) % 7 + 1, hp: t ? 3 : 1, s: t ? 10 : 8.6 }); } };
    if (k === 'rang') rows(4 + d.int(3), Math.min(4, 2 + (n >> 1)), 16, d.int(3)); else if (k === 'plonge') rows(5, n > 3 ? 3 : 2, 16); else if (k === 'mur') { rows(5, 2, 16); const gap = d.int(6); for (let x = 0; x < 6; x++) if (x !== gap && x !== (gap + 3) % 6) put({ wall: true, gx: (x - 2.5) * 13, gy: 42, hp: 4, s: 11, c: 8 }); }
    else if (k === 'ronde') { const m = Math.min(12, 8 + n); for (let i = 0; i < m; i++) put({ a: i / m * TAU, c: i % 2 ? col : col % 7 + 1 }); put({ core: true, hp: 5, s: 13, c: (col + 2) % 7 + 1 }); } else if (k === 'serpent') { const m = Math.min(15, 9 + n); for (let i = 0; i < m; i++) put({ u: -i * 9.5, x: -12, y: 14, c: i ? i % 2 ? col : col % 7 + 1 : 1, hp: i ? 1 : 3, s: i ? 8.6 : 10.5 }); }
    else for (let i = 0; i < 3; i++) put({ free: 2, x: 20 + i * 30, hp: 2, s: 16, vx: (i % 2 ? 1 : -1) * d.range(9, 15), vy: 24, c: (col + i) % 7 + 1 }); this.n++; if (n) this.ev.push(['say', WAVES[k], 50, 66]);
  }
  recv(k) { if (k > 50) { this.E.push({ kam: true, big: true, x: 22 + this.rb() * 56, y: -12, hp: 7, c: 8, s: 17, v: 17 }); this.ev.push(['say', 'Un gros morceau !', 50, 40]); return; } for (let i = 0; i < k; i++) this.E.push({ kam: true, x: 14 + this.rb() * 72, y: -8 - i * 14, hp: 1, c: 9, s: 8, v: 44 + this.rb() * 16 }); }
  down(x) { this.X = clamp(x, 6, 94); this.dr = [x, this.x]; } move(x) { if (this.dr) this.X = clamp(this.dr[1] + (x - this.dr[0]) * 1.25, 6, 94); } up() { this.dr = null; }
  /** Où va un envahisseur, selon sa vague. */
  fly(e, q, dt) {
    const t = this.t, n = this.n, low = Math.max(0, q - 1) * (2.2 + n * .3), ease1 = (X, Y, k = 6) => { e.x = lerp(e.x, X, Math.min(1, dt * k)); e.y = lerp(e.y, Y, Math.min(1, dt * k * .7)); };
    if (e.flee) { e.y -= 90 * dt; if (e.y < -20) e.hp = 0; return; } if (e.kam) { e.y += e.v * dt; if (!e.big) e.x += Math.sin(t * 3 + e.v) * 14 * dt; if (e.y > H + 10) e.hp = 0; return; } if (e.ufo) { e.x += e.v * dt; if (e.x < -12 || e.x > 112) e.hp = 0; return; }
    if (e.boss) return ease1(50 + Math.sin(q * .75) * 29, (e.s > 30 ? 37 : 33) + Math.sin(q * 1.3) * 4, 3); if (e.a !== undefined) { const R = 25 + Math.sin(q * 1.4) * 6; return ease1(50 + Math.sin(q * .5) * 14 + Math.cos(e.a + q * 1.1) * R, 38 + low + Math.sin(e.a + q * 1.1) * R * .72); } if (e.core) return ease1(50 + Math.sin(q * .5) * 14, 38 + low);
    if (e.u !== undefined) { const u = e.u + q * (30 + n * 2.5), row = Math.floor(u / 80), w = u - row * 80; if (u < 0) { e.x = 10 + u; e.y = 14; return; } e.x = row % 2 ? 90 - w : 10 + w; e.y = lerp(e.y, 14 + row * 11, Math.min(1, dt * 9)); return; }
    if (e.free !== undefined) { e.x += e.vx * dt; e.y += e.vy * dt; const m = e.s / 2; if (e.x < m || e.x > 100 - m) { e.x = clamp(e.x, m, 100 - m); e.vx *= -1; } if (e.y < m + 3 && e.vy < 0 || e.y > 58 + q * 2.6 && e.vy > 0) e.vy *= -1; return; }
    if (e.dive) { const u = (t - e.dive) / 2.7; if (u < 1) { e.y = e.dy + u * (H + 12 - e.dy); e.x = clamp(e.dx + (e.to - e.dx) * Math.min(1, u * 1.5) + Math.sin(u * 6.3) * 15, 5, 95); return; } e.dive = 0; e.y = -14; } const slide = this.kind === 'mur' && e.wall ? Math.sin(q * .9) * 13 : Math.sin(q * this.sway) * 12; ease1(50 + e.gx + slide, e.gy + low);
  }
  /** Un ennemi touché : v dégâts. */
  hit(e, v) {
    const t = this.t; e.hp -= v; e.hit = t; if (e.boss) for (this.hurtB = (this.hurtB ?? 0) + v; this.hurtB >= 3; this.hurtB -= 3) this.score++; if (e.hp > 0) { this.ev.push(['sfx', 'tap', { vol: .25 }]); return; } this.kills++;
    if (e.boss) { const fin = this.bosses.length === 0; this.add(fin ? 30 : 18, e.x, e.y); this.F = []; this.rays = []; this.ev.push(['burst', e.c, e.x, e.y, 40, 460, 13], ['ring', 3, e.x, e.y, 200], ['sfx', 'boom', { vol: .8 }, 'heavy'], ['shake', 14], ['send', 60], ['say', 'Chef abattu !', 50, 66, 3]); this.after = t + 1; this.G.push(...this.pair(50, 30)); return; }
    this.add(e.ufo ? 8 : e.big ? 5 : e.kam || e.core ? 2 : e.s > 9 ? 3 : 1, ...(e.ufo || e.big ? [e.x, e.y + 8] : [])); this.ev.push(['burst', e.c, e.x, e.y, e.s > 12 ? 16 : 9, 240, 8], ['note', this.kills % 12, .45]); if (e.ufo) this.ev.push(['sfx', 'win', { vol: .4, rate: 1.3 }], ['burst', 3, e.x, e.y, 18, 340, 9]);
    if (e.free) for (const s of [-1, 1]) this.E.push({ free: e.free - 1, x: e.x + s * 4, y: e.y, hp: e.free > 1 ? 2 : 1, s: e.free > 1 ? 11 : 7.6, vx: s * (16 + (e.i * 7 % 9)), vy: e.free > 1 ? -18 : 20, c: e.c, i: e.i * 2 + (s > 0 ? 1 : 0) });
  }
  /** Deux caisses tombent, on n'en prend qu'une. */
  pair(x, y) { const k = this.gifts[this.n % 30]; return [-1, 1].map((s, i) => ({ x: x + s * 24, y, k: k[i], n: this.n })); }
  shoot() { const t = this.t, a = this.arm, x = this.x; this.gun = t + (a ? ARMS[a][1] : .2); for (const d of a === 'triple' ? [-4, 0, 4] : [0]) this.B.push({ x: x + d, y: 131, vx: d * 3, k: a, v: a === 'bombe' ? 120 : 190, seen: a === 'rayon' ? new Set() : null }); this.ev.push(['sfx', 'pop', { vol: .1, rate: a === 'bombe' ? 1.1 : 2 }]); }
  step(dt) {
    const t = this.t += dt, { r, B } = this, q = t - this.w0; if (!this.out) this.x += clamp(this.X - this.x, -190 * dt, 190 * dt); if (t > this.gun && !this.out) this.shoot();
    if (this.ufo.length && t > this.ufo[0][0]) { const s = this.ufo.shift()[1]; this.E.push({ ufo: true, x: 50 - s * 60, y: 8, v: s * 30, hp: 1, s: 10, c: 3 }); this.ev.push(['sfx', 'zap', { vol: .35, rate: 1.3 }]); }
    if (this.bosses.length && t > this.bosses[0][0]) { const [, k] = this.bosses.shift(), fin = !this.bosses.length, old = this.E.find(e => e.boss); for (const e of this.E) if (!e.kam && !e.ufo && !e.boss) e.flee = true; if (old) old.hp = old.max; else this.E.push({ boss: true, k, x: 50, y: -30, hp: fin ? 62 : 36, max: fin ? 62 : 36, s: fin ? 34 : 28, c: { pluie: 6, laser: 1, nid: 7 }[k], f: t + 2 }); this.w0 = t; if (fin) this.G.push(...this.pair(50, -6)); this.ev.push(['say', fin ? 'Le grand chef !' : 'Un chef !', 50, 66, 1], ['sfx', 'warn', { vol: .7 }, 'heavy']); }
    const E = this.E, main = E.filter(e => !e.kam && !e.ufo && !e.flee), boss = main.find(e => e.boss); for (const e of E) { this.fly(e, q, dt); if (!e.kam && !e.ufo && !e.flee && !e.dive && e.y > 128) { e.hp = 0; this.add(-1, e.x, 124); } }
    if (this.kind === 'plonge' && !boss && t > (this.dive ?? 0) && q > 1.6) { const l = main.filter(e => !e.dive && e.gx !== undefined); this.dive = t + Math.max(.7, 1.5 - this.n * .08); if (l.length) { const e = r.pick(l); Object.assign(e, { dive: t, dx: e.x, dy: e.y, to: this.x }); this.ev.push(['sfx', 'swish', { vol: .25 }]); } }
    if (boss) this.chief(boss, q); else if (t > this.fire && main.length && q > 1.2) { const e = r.pick(main); if (!e.wall && e.x > 0) F1(this.F, e, 52 + this.n * 3); this.fire = t + Math.max(.35, 1.25 - this.n * .1) * (.7 + r() * .6); }
    for (const b of B) {
      b.y -= b.v * dt; if (b.k === 'tete') { let g = null, m = 60; for (const e of E) if (e.y < b.y && e.y > 0) { const d = Math.abs(e.x - b.x) + (b.y - e.y) * .25; if (d < m) { m = d; g = e; } } if (g) b.vx += clamp((g.x - b.x) * 14 - b.vx, -260 * dt, 260 * dt); } b.x += b.vx * dt;
      for (const e of E) if (e.hp > 0 && Math.abs(e.x - b.x) < e.s / 2 + 1 && Math.abs(e.y - b.y) < e.s / 2 + 2 && !b.seen?.has(e)) { if (b.k === 'bombe') { this.ev.push(['burst', 7, b.x, b.y, 8, 260, 8], ['ring', 7, b.x, b.y, 62], ['sfx', 'boom', { vol: .25, rate: 1.7 }]); for (const o of [...E]) if (o.hp > 0 && hyp(o.x - b.x, o.y - b.y) < 15 + o.s / 2) this.hit(o, 2); b.y = -99; } else if (b.seen) { b.seen.add(e); this.hit(e, 1); continue; } else { b.y = -99; this.hit(e, 1); } break; }
    } this.B = B.filter(b => b.y > -4); this.E = this.E.filter(e => e.hp > 0);
    if (!this.E.some(e => !e.kam && !e.ufo) && t > (this.after ?? 0)) { if (!boss && this.n && q > 2) { this.add(4, 50, 50); this.ev.push(['send', 3]); this.G.push(...this.pair(50, -6)); } this.wave(); }
    for (const f of this.F) { f.y += f.v * dt; f.x += (f.vx ?? 0) * dt; } for (const o of this.G) { o.y += 30 * dt; if (Math.abs(o.x - this.x) < 9.5 && Math.abs(o.y - SHIP) < 9) { this.G = this.G.filter(g => g.n !== o.n); if (o.k === 'bulle') this.bulle = true; else this.arm = o.k; this.ev.push(['sfx', 'done', { vol: .7 }, 'twice'], ['say', ARMS[o.k][0], 50, 104, ARMS[o.k][2]], ['ring', ARMS[o.k][2], this.x, SHIP, 90]); break; } } this.G = this.G.filter(o => o.y < H + 6);
    this.rays = this.rays.filter(l => t < l.t + 1.5); const ray = this.rays.find(l => t > l.t + .9 && Math.abs(l.x - this.x) < 8);
    if (t > this.safe && !this.out) { const f = this.F.find(f => Math.abs(f.x - this.x) < 5 && Math.abs(f.y - SHIP) < 5), e = this.E.find(e => Math.abs(e.x - this.x) < 4.5 + e.s / 2 && Math.abs(e.y - SHIP) < 4 + e.s / 2); if (f || e || ray) { if (f) f.y = 999; if (e) e.hp = 0; if (this.bulle) { this.bulle = false; this.safe = t + 1.2; this.ev.push(['burst', 2, this.x, SHIP, 14, 300, 8], ['sfx', 'pop', { vol: .8, rate: .7 }, 'heavy']); } else { this.safe = t + 2.4; this.arm = null; this.add(-3, this.x, 124); this.ev.push(['burst', 0, this.x, SHIP, 16, 340, 10]); this.hurt(1); } } } this.F = this.F.filter(f => f.y < H + 6);
  }
  /** Le chef : il arrose, il vise d'un rayon, ou il pond. */
  chief(e, q) {
    const t = this.t; if (t < e.f || e.y < 10) return; const mad = e.hp < e.max * .4 ? .7 : 1; if (e.k === 'pluie') { e.f = t + 1.25 * mad; e.o = -(e.o ?? 1); for (let i = -2; i <= 2; i++) this.F.push({ x: e.x + i * 4, y: e.y + 12, v: 50, vx: i * 11 + e.o * 5 }); this.ev.push(['sfx', 'swish', { vol: .3 }]); }
    else if (e.k === 'laser') { e.f = t + 2.1 * mad; this.rays.push({ x: clamp(this.x + (this.r() - .5) * 8, 8, 92), t }); if (mad < 1) this.rays.push({ x: 8 + this.r() * 84, t }); this.ev.push(['sfx', 'zap', { vol: .4, rate: .8 }]); } else { e.f = t + 1.15 * mad; const s = this.r() < .5 ? -1 : 1; this.E.push({ kam: true, x: e.x + s * 9, y: e.y + 10, hp: 1, c: 7, s: 8, v: 40 + this.r() * 14 }); this.ev.push(['sfx', 'pop', { vol: .4, rate: .7 }]); }
  }
  /** Se met sous la cible la plus basse, au plus près sans se faire toucher. */
  auto() {
    const { t, rb, lv } = this; if (t < this.wait) return; this.wait = t + .07 + (1 - lv) * .25; const bad = [...this.F.map(f => [f.x + (f.vx ?? 0) * (SHIP - f.y) / f.v, f.y, f.v, 6.5]), ...this.E.filter(e => e.kam || e.dive).map(e => [e.x, e.y, e.v ?? 52, 6 + e.s / 2]), ...this.rays.filter(l => t > l.t + .2 + (1 - lv) * .4).map(l => [l.x, 130, 50, 10])].filter(([x, y, v]) => y < 146 && (SHIP - y) / v < .8), hot = X => bad.some(b => Math.abs(b[0] - X) < b[3]);
    const g = this.G.filter(o => o.y > 60).sort((a, b) => (a.k === this.arm) - (b.k === this.arm) || Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0], l = this.E.filter(e => e.y > 0 && !e.ufo).sort((a, b) => b.y - a.y || Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0], u = lv > .4 && this.E.find(e => e.ufo && Math.abs(e.x - 50) < 45); let X = g ? g.x : u ? u.x + u.v * .66 : l ? l.x + (rb() - .5) * (1 - lv) * 14 : 50; if (bad.length && rb() < .3 + lv * .68) { let best = 1e9, to = X; for (let x = 6; x <= 94; x += 2) { const c = (hot(x) ? 90 : 0) + Math.abs(x - X) + Math.abs(x - this.x) * .3; if (c < best) { best = c; to = x; } } X = to; } this.X = clamp(X, 6, 94);
  }
  look() { const l = [this.x, SHIP, 6, 0]; for (const e of this.E) l.push(e.x, e.y, e.s * .56, e.c); for (const f of this.F) l.push(f.x, f.y, 2, 1); for (const o of this.G) l.push(o.x, o.y, 5, 3); return l; }
}
const F1 = (F, e, v) => F.push({ x: e.x, y: e.y + 5, v });
/** L'image d'une arme, dans sa caisse. */
const armPic = (c, k, x, y, z, col) => {
  c.save(); c.translate(x, y); c.scale(z, z); c.fillStyle = c.strokeStyle = col; c.lineWidth = 1.5; c.lineCap = 'round';
  if (k === 'triple') for (const d of [-3, 0, 3]) box(c, d - .8, -3, 1.6, 6, .8, col); else if (k === 'rayon') { box(c, -1, -4, 2, 8, 1, col); box(c, -3.6, -.8, 7.2, 1.6, .8, col); } else if (k === 'bombe') { dot(c, -.4, .8, 3.2, col); c.beginPath(); c.moveTo(1.6, -1.8); c.lineTo(3.4, -3.6); c.stroke(); }
  else if (k === 'tete') { c.beginPath(); c.arc(0, 0, 3.2, 0, 7); c.stroke(); dot(c, 0, 0, 1.2, col); } else if (k === 'rafale') for (const d of [-3, 0, 3]) box(c, -.8, d - 1, 1.6, 2, .8, col); else { c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(-3.8, 2, -3.6, -3); c.lineTo(0, -4.200); c.lineTo(3.6, -3); c.quadraticCurveTo(3.8, 2, 0, 4); c.fill(); } c.restore();
};
class InvasionView extends Stand {
  init() { this.st = Array.from({ length: 26 }, (_, i) => [i * 37 % 100, i * 61 % 150, 4 + i % 3 * 5]); }
  world(c, s, t) {
    for (const [x, y, v] of this.st) { c.globalAlpha = .5; dot(c, x, (y + s.t * v) % H, .3 + v * .045, T.sub); } c.globalAlpha = 1;
    for (const l of s.rays) { const u = s.t - l.t; if (u < .9) { c.globalAlpha = .35 + .3 * Math.sin(u * 30); box(c, l.x - .7, 40, 1.4, H, .7, COL[1]); c.globalAlpha = 1; } else { const w = 7 * Math.sin(clamp((u - .9) / .6, 0, 1) * Math.PI); box(c, l.x - w, 36, w * 2, H, 3, COL[1]); box(c, l.x - w * .4, 36, w * .8, H, 2, '#fff'); } }
    for (const b of s.B) { const k = b.k; if (k === 'bombe') { dot(c, b.x, b.y, 2.8, COL[7]); dot(c, b.x - .8, b.y - .9, .8, '#fff'); } else if (k === 'rayon') box(c, b.x - 1.4, b.y - 6, 2.8, 12, 1.4, COL[5]); else if (k === 'tete') dot(c, b.x, b.y, 1.7, COL[6]); else box(c, b.x - .9, b.y - 3, 1.8, 6, .9, T.ink); }
    for (const e of s.E) {
      const w = e.hit && s.t - e.hit < .07 ? 1.12 : 1, z = e.s * w, b = Math.sin(s.t * 5 + e.x * .2); if (e.kam && !e.big) { c.globalAlpha = .35; for (let i = 1; i < 4; i++) dot(c, e.x, e.y - 3 - i * 3.500, 2.8 - i * .6, COL[1]); c.globalAlpha = 1; }
      if (e.ufo) { dot(c, e.x, e.y - 2.4, 4, T.dark ? '#8CCBE0' : '#B5DDE8'); box(c, e.x - 9, e.y - 2.4, 18, 5.4, 2.7, shade(COL[3], -.25)); box(c, e.x - 9, e.y - 2.4, 18, 4.4, 2.2, COL[3]); for (const q of [-5, 0, 5]) dot(c, e.x + q, e.y, .9, (s.t * 5 + q | 0) % 2 ? '#fff' : COL[1]); continue; }
      if (e.wall) { this.bl(c, e.x - z / 2, e.y - z / 2, z, 8); for (let i = 0; i < 4 - e.hp; i++) line(c, shade(COL[8], -.4), .9, [e.x - 3 + i * 3, e.y - 5], [e.x - 1 + i * 2, e.y], [e.x - 3 + i * 3, e.y + 4]); continue; }
      for (const q of [-1, 1]) box(c, e.x + q * z * .28 - 1, e.y + z * .4 + b * q * .5, 2, 2.6, .8, shade(COL[e.c], -.3)); this.bl(c, e.x - z / 2, e.y - z / 2, z, e.c); eyes(c, e.x, e.y - z * .04, z * (e.boss ? .15 : .19), clamp((s.x - e.x) / 30, -1, 1), .8, Math.sin(s.t * 1.7 + (e.gx ?? e.i ?? 0)) > .97);
      if (e.boss) { const h = e.y - z / 2; c.fillStyle = COL[3]; c.beginPath(); c.moveTo(e.x - 8, h + .4); c.lineTo(e.x - 8.500, h - 7); c.lineTo(e.x - 3.8, h - 3.4); c.lineTo(e.x, h - 8.500); c.lineTo(e.x + 3.8, h - 3.4); c.lineTo(e.x + 8.500, h - 7); c.lineTo(e.x + 8, h + .4); c.fill(); if (e.hp < e.max * .4) line(c, '#16181D', 1.6, [e.x - 9, e.y - 7], [e.x - 3, e.y - 5]), line(c, '#16181D', 1.6, [e.x + 9, e.y - 7], [e.x + 3, e.y - 5]); box(c, 20, 4, 60, 3.4, 1.7, T.cell); box(c, 20, 4, Math.max(3.4, 60 * e.hp / e.max), 3.4, 1.7, COL[1]); } else if (e.hp > 1) for (let i = 0; i < e.hp; i++) dot(c, e.x + (i - (e.hp - 1) / 2) * 2.4, e.y - z / 2 - 1.8, .8, T.ink);
    }
    for (const f of s.F) { dot(c, f.x, f.y, 2, COL[1]); dot(c, f.x, f.y, 1, '#fff'); } for (const o of s.G) { const a = 1 + Math.sin(s.t * 8) * .06, k = ARMS[o.k][2]; this.bl(c, o.x - 6 * a, o.y - 6 * a, 12 * a, k); armPic(c, o.k, o.x, o.y, 1, k === 3 ? '#16181D' : '#fff'); }
    if (!s.out && (s.t > s.safe || s.t % .2 < .12)) { const x = s.x, k = clamp((s.X - s.x) / 12, -1, 1), me = SLOT[this.g.id], a = s.arm; c.save(); c.translate(x, SHIP); if (s.bulle) { c.globalAlpha = .22; dot(c, 0, 0, 11.5, COL[2]); c.globalAlpha = 1; c.strokeStyle = COL[2]; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 11.5, 0, 7); c.stroke(); } c.rotate(k * .14); for (const q of [-1, 1]) { box(c, q * 7 - 2, -1, 4, 8, 1.4, shade(COL[me], -.25)); dot(c, q * 7, 8.2 + Math.random(), 1.3, COL[3]); } box(c, a === 'bombe' ? -2.6 : -1.6, -9, a === 'bombe' ? 5.2 : 3.2, 7, 1.2, a ? COL[ARMS[a][2]] : T.sub); if (a === 'triple') for (const q of [-4, 4]) box(c, q - 1, -7, 2, 5, 1, COL[3]); this.bl(c, -5, -5, 10, me); c.restore(); }
  }
}
export const invasion = stand({
  id: 'invasion', name: 'Invasion', rule: 'Glisse pour bouger, ça tire tout seul. Esquive ce qui tombe, choisis tes armes.', secs: 75, trio: true, aim: true,
  how: 'Six sortes de vagues, dans un ordre tiré au sort : des rangs, des plongeurs, une ronde, un serpent, un mur, et des blocs qui se coupent en deux. Vague nettoyée : quatre points, trois kamikazes chez un autre, et deux caisses tombent. Tu n\'en prends qu\'une, et tu gardes l\'arme jusqu\'à ce qu\'on te touche ; touché, tu perds aussi trois points. Une soucoupe dorée vaut huit points. Un chef arrive au milieu de la partie, un plus grand à la fin : chaque coup porté compte.',
  art: Q(2, 2.500, 5.500, 'R', 1.300) + Q(9.250, 2.500, 5.500, 'Y', 1.300) + Q(16.500, 2.500, 5.500, 'B', 1.300) + L('M12 11.500V14', 'K', 2) + P('M12 15.500L18 22H6Z', 'V'), demo: booth(Invasion, InvasionView, { seed: 9, from: 3, top: 0, zoom: .667, left: -25 }),
}, Invasion, InvasionView);
export { Invasion };

/* ---------- Billes ----------
 * Un bocal déjà garni, jamais pareil, qu'on penche ou qu'on secoue pour tous à la fois. Prisme : il grandit la bille qu'il touche. Bombe : elle vide autour. */
const BR = [4.300, 5.700, 7.400, 9.300, 11.400, 13.800, 16.500, 19.500], BC = [4, 1, 7, 3, 5, 2, 6, 9], TOP = 30, WL = 3, WR = 97, FL = 147, PRISM = -2, BOMB = -3, LATE = 15;
const JAR = { penche: ['Le bocal penche', 7, 5], secousse: ['Secousse', 3], pluie: ['Pluie de billes', 4], leger: ['Tout devient léger', 5, 6] };
/** Les bocaux de départ, du bas vers le haut : la taille de chaque bille, un point pour un vide. */
const FILL = ['5..5 .2.1. 0', '44 33 22 11', '6 .4. 2..1', '012345', '3333. 1.1.1', '. 5 .0101. 3', '2.2.2.2 1.1.1', '45. .23 1', '7 .1.2.', '.6. 0123', '343 121 0', '00112233'];
class Billes extends Play {
  constructor(seed) { super(seed, 7005); this.H = H; this.b = []; this.x = 50; this.cur = 0; this.nx = this.r.int(3); this.cd = 0; this.wait = .5; this.over = 0; this.no = 0; this.k = 0; this.n = 0; this.th = new Theatre(seed, JAR, { first: 14, gap: 16, n: 5, until: 80, salt: 7796 });
    const q = rng(mix(seed, 7006)), left = q() < .5; FILL[drawn(seed, FILL.length, 1, 7007)[0]].split(' ').forEach((s, j) => { const l = left ? [...s] : [...s].reverse(); l.forEach((h, i) => { if (h !== '.') this.put(WL + (i + .5) / l.length * (WR - WL) + (q() - .5) * 3, FL - 14 - j * 24, +h).t = -9; }); }); for (let i = 0; i < 150; i++) this.step(1 / 60, true); this.t = 0; this.ev.length = 0; this.score = 0; for (const o of this.b) { o.pop = false; o.t = 0; }
  }
  get late() { return this.t > 90 - LATE ? 2 : 1; }
  /** La bille suivante : des petites, et de temps en temps un prisme ou une bombe. */
  deal() { const a = Math.min(3, Math.floor(this.r() * this.r() * 5)), u = this.r(); return ++this.n > 4 && u < .13 ? u < .075 ? PRISM : BOMB : a; }
  put(x, y, l) { const r = l < 0 ? 5.5 : BR[l]; this.b.push({ i: ++this.no, x: clamp(x, WL + r, WR - r), y, px: x, py: y, vx: 0, vy: 0, l, r, t: this.t, a: this.rb() * 6 }); return this.b.at(-1); }
  recv(k) { for (let i = 0; i < k; i++) this.put(15 + this.rb() * 70, -8 - i * 12, -1); }
  down(x) { this.hold = true; this.x = clamp(x, 5, 95); } move(x) { if (this.hold) this.x = clamp(x, 5, 95); } up(x, y, id) { if (!this.hold) return; this.hold = false; if (id >= 0) this.drop(); }
  drop() { if (this.t < this.cd || this.out) return; const r = BR[this.cur] ?? 5.5; this.put(clamp(this.x, WL + r, WR - r), 14, this.cur).vy = 40; this.cur = this.nx; this.nx = this.deal(); this.cd = this.t + .45; this.ev.push(['sfx', 'drop', { vol: .35, rate: 1.4 }, 'tick']); }
  /** Ce qui arrive au bocal, pareil et au même moment chez tout le monde. */
  drama(e) { if (e === 'secousse') { for (const o of this.b) { const a = (o.i * 2.4) % TAU; o.vx += Math.cos(a) * 95; o.vy -= 70 + Math.sin(a) * 40; } this.ev.push(['shake', 18], ['sfx', 'crash', { vol: .6 }, 'fall']); } if (e === 'pluie') for (let i = 0; i < 6; i++) this.put(10 + i * 16, -6 - (i * 7 % 5) * 9, i % 3); if (e === 'penche') { this.lean = this.lean > 0 ? -1 : 1; this.ev.push(['sfx', 'swish', {}, 'heavy']); } }
  /** Prismes et bombes agissent dès qu'ils touchent une bille ou le fond. */
  rare() {
    for (const o of this.b) { if (o.l > BOMB - 1 && o.l < -1) { const n = this.b.filter(q => q !== o && q.l > -2 && Math.hypot(q.x - o.x, q.y - o.y) < q.r + o.r + .7).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - a.r - Math.hypot(b.x - o.x, b.y - o.y) + b.r); if (!n.length && o.y < FL - o.r - .5) continue;
      if (o.l === BOMB) { const d = this.b.filter(q => q !== o && Math.hypot(q.x - o.x, q.y - o.y) < q.r + 19); for (const q of d) this.ev.push(['burst', q.l < 0 ? 8 : BC[q.l], q.x, q.y, 8, 300, 9]); this.b = this.b.filter(q => q !== o && !d.includes(q)); this.add(d.length * this.late, o.x, o.y); this.ev.push(['ring', 1, o.x, o.y, 90], ['shake', 14], ['sfx', 'boom', { vol: .6 }, 'heavy']); return; }
      const q = n.find(q => q.l >= 0 && q.l < BR.length - 1); if (!q) { if (o.y > FL - o.r - .5 && !n.length) { o.l = 1; o.r = BR[1]; } else if (n.length) { this.b = this.b.filter(e => e !== o); this.ev.push(['burst', 4, o.x, o.y, 8, 220, 7]); } return; } this.b = this.b.filter(e => e !== o && e !== q); const w = this.put(q.x, q.y, q.l + 1); w.pop = true; this.add((q.l + 1) * this.late, q.x, q.y); this.ev.push(['ring', BC[Math.min(7, q.l + 1)], q.x, q.y, 80], ['sfx', 'zap', { vol: .5 }, 'click']); return; } }
  }
  step(dt, quiet) {
    if (!quiet) this.drama(this.th.tick(this.t)); const t = this.t += dt, B = this.b, g = this.th.has('leger') ? 70 : 210, w = this.th.has('penche') ? this.lean * 150 : 0; for (const o of B) { o.vy += g * dt; o.vx += w * dt; o.px = o.x; o.py = o.y; o.x += o.vx * dt; o.y += o.vy * dt; }
    let mg = null; for (let it = 0; it < 4; it++) for (let i = 0; i < B.length; i++) { const p = B[i]; for (let j = i + 1; j < B.length; j++) { const q = B[j], dx = q.x - p.x, dy = q.y - p.y, m = p.r + q.r; if (Math.abs(dx) > m || Math.abs(dy) > m) continue; const d = Math.hypot(dx, dy) || .01; if (d >= m) continue; if (p.l === q.l && p.l >= 0 && !mg) mg = [p, q]; const mp = p.r * p.r, mq = q.r * q.r, o = (m - d) * .9 / d / (mp + mq); p.x -= dx * o * mq; p.y -= dy * o * mq; q.x += dx * o * mp; q.y += dy * o * mp; } if (p.x < WL + p.r) p.x = WL + p.r; else if (p.x > WR - p.r) p.x = WR - p.r; if (p.y > FL - p.r) p.y = FL - p.r; }
    const f = Math.exp(-dt * 1.6); for (const o of B) { o.vx = clamp((o.x - o.px) / dt, -160, 160) * f; o.vy = clamp((o.y - o.py) / dt, -90, 220) * f; if (Math.abs(o.vx) < .6) o.vx *= .8; o.a += o.vx * dt / o.r; }
    if (mg) { const [p, q] = mg, x = (p.x + q.x) / 2, y = (p.y + q.y) / 2, l = p.l + 1; this.b = B.filter(o => o !== p && o !== q && !(o.l < 0 && Math.hypot(o.x - x, o.y - y) < o.r + p.r * 2 + 3 && (this.ev.push(['burst', 8, o.x, o.y, 10, 240, 8]), true))); this.k = t - (this.mt ?? -9) < .9 ? this.k + 1 : 0; this.mt = t; if (l < BR.length) { const o = this.put(x, y, l); o.pop = true; o.vy = -12; } this.add((l * (l + 1) / 2 + this.k) * this.late, x, y); this.ev.push(['burst', BC[p.l], x, y, 6 + l * 2, 200 + l * 25, 7 + l], ['note', l * 2 + this.k], ['sfx', 'pop', { vol: .4, rate: 1.5 - l * .11 }]); if (l >= 4) this.ev.push(['send', l - 3], ['ring', BC[Math.min(7, l)], x, y, 60 + l * 12], ['shake', l]); }
    if (quiet) return; this.rare(); const high = this.b.some(o => t - o.t > 1.3 && o.y - o.r < TOP && Math.abs(o.vy) < 14); this.over = high ? this.over + dt : Math.max(0, this.over - dt * 2); if (this.over > 2) { for (const o of this.b) this.ev.push(['burst', o.l < 0 ? 8 : BC[o.l], o.x, o.y, 4, 300, 8]); this.b = []; this.over = 0; this.ev.push(['say', 'Trop plein', 50, 60]); this.hurt(2); }
  }
  auto() { const { t, rb, lv } = this; if (t < this.wait || t < this.cd) return; const l = this.cur, r = BR[l] ?? 5.5, clear = o => !this.b.some(q => q !== o && q.y < o.y - 1 && Math.abs(q.x - o.x) < q.r + r - 1.5), s = this.b.filter(o => o.l === l && clear(o)), up = this.b.filter(o => o.l === l + 1 && clear(o)); let x; if (l < 0) { const m = this.b.filter(clear).sort((a, b) => l === PRISM ? b.l - a.l : a.y - b.y)[0]; x = m ? m.x : 50; } else if (s.length) x = s.sort((a, b) => a.y - b.y)[0].x; else if (up.length && rb() < .8) x = rb.pick(up).x; else { let best = -1e9; for (let i = 0; i < 9; i++) { const X = 6 + i * 11, h = Math.min(FL, ...this.b.filter(o => Math.abs(o.x - X) < o.r + r).map(o => o.y - o.r)) + rb() * 8; if (h > best) { best = h; x = X; } } } this.x = clamp(x + (rb() - .5) * (1 - lv) * 10, 5, 95); this.drop(); this.wait = t + .5 + (1 - lv) * .6 + rb() * .3; }
  look() { return this.b.flatMap(o => [o.x, o.y, o.r, o.l < -1 ? 9 : o.l < 0 ? 8 : BC[o.l]]); }
}
const bille = (c, x, y, r, l, a, t, pop = 1) => { if (l < -1) { r *= pop; dot(c, x, y, r, T.ink); if (l === PRISM) [1, 3, 2, 5].forEach((v, i) => dot(c, x + Math.cos(t * 2 + i * 1.57) * r * .46, y + Math.sin(t * 2 + i * 1.57) * r * .46, r * .3, COL[v])); else { dot(c, x, y + r * .08, r * .58, COL[1]); line(c, COL[7], r * .2, [x + r * .28, y - r * .4], [x + r * .5, y - r * .72]); } return; } const k = l < 0 ? COL[8] : l === 7 ? (T.dark ? '#E8EBEF' : '#16181D') : COL[BC[l]]; c.save(); c.translate(x, y); c.scale(pop, pop); dot(c, 0, 0, r, shade(k, l === 7 && T.dark ? -.25 : -.22)); dot(c, 0, -r * .05, r * .93, k); c.globalAlpha *= .28; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-r * .36, -r * .5, r * .3, r * .16, -.6, 0, 7); c.fill(); c.globalAlpha /= .28; if (l < 0) { c.rotate(a); line(c, shade(k, -.3), r * .14, [-r * .4, -r * .4], [r * .4, r * .4]); line(c, shade(k, -.3), r * .14, [r * .4, -r * .4], [-r * .4, r * .4]); } else { c.rotate(Math.sin(a) * .7); eyes(c, 0, r * .05, r * .25, 0, .4, Math.sin(t * 1.3 + r * 7 + a) > .985); } c.restore(); };
class BillesView extends Stand {
  world(c, s, t) {
    box(c, 1, TOP - 4, 98, H - TOP + 3, 5, T.cell); const w = s.over > 0; c.strokeStyle = w ? COL[1] : T.line; c.lineWidth = w ? 1 + Math.sin(s.t * 14) * .3 : .7; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(3, TOP); c.lineTo(97, TOP); c.stroke(); c.setLineDash([]); if (!s.out) { const r = BR[s.cur] ?? 5.5, x = clamp(s.x, WL + r, WR - r), k = ease.back(clamp((s.t - s.cd + .22) / .22, 0, 1)); if (s.t > s.cd - .22) { c.globalAlpha = .25; line(c, T.sub, .7, [x, 14 + r], [x, FL]); c.globalAlpha = 1; bille(c, x, 14, r, s.cur, 0, s.t, k); } this.side = lerp(this.side ?? 92, clamp(s.x, WL + r, WR - r) > 72 ? 8 : clamp(s.x, 0, 100) < 28 ? 92 : this.side ?? 92, .15); bille(c, this.side, 8, (BR[s.nx] ?? 5.5) * .62, s.nx, 0, s.t); }
    for (const o of s.b) bille(c, o.x, o.y, o.r, o.l, o.a, s.t, o.pop ? ease.back(clamp((s.t - o.t) / .2, .3, 1)) : 1); if (w) { c.globalAlpha = .12; c.fillStyle = COL[1]; c.fillRect(1, TOP - 4, 98 * s.over / 2, 3); c.globalAlpha = 1; }
    if (s.th.has('penche')) { const u = s.lean > 0 ? 1 : -1, k = Math.sin(s.t * 6) * 3; c.globalAlpha = .3; for (let i = -1; i < 2; i++) line(c, T.sub, 2.4, [50 + (i * 11 - 3) * u + k * u, 40], [50 + (i * 11 + 3) * u + k * u, 46], [50 + (i * 11 - 3) * u + k * u, 52]); c.globalAlpha = 1; }
  }
  after(c, t) { const g = this.g; this.rush ??= new Rush(g, g.secs, LATE); this.rush.look(t); const p = this.px(50, 0); this.s.th.draw(c, g, t, p.y + this.u * TOP * .22 + 14, p.x); this.rush.draw(c, this.px(8, 0).x, p.y + 16, 20); }
}
export const billes = stand({
  id: 'billes', name: 'Billes', rule: 'Lâche des billes. Deux pareilles qui se touchent en font une plus grosse.', secs: 90, cat: 'blocs', trio: true, aim: true,
  how: 'Plus la bille est grosse, plus elle rapporte. Les grosses fusions envoient des cailloux chez un autre : ils partent quand une fusion se fait à côté. Le prisme fait grandir la bille qu\'il touche, la bombe vide autour d\'elle. Le bocal penche ou tremble pour tous à la fois. Au-dessus du trait deux secondes, tout est perdu. Les quinze dernières secondes comptent double.',
  art: O(8, 15, 7, 'B') + O(18, 17.500, 4.500, 'Y') + O(16, 7, 5, 'R') + O(6.500, 4, 2.500, 'P'), demo: booth(Billes, BillesView, { seed: 6, from: 22, top: 0, zoom: .667, left: -25 }),
}, Billes, BillesView);

/* ---------- Passerelle ----------
 * Appuyer allonge la planche, lâcher la pose. Assez longue, elle enjambe un pilier. Pendant la marche, appuyer fait passer dessous, là où pendent les pommes. */
const PY = 92, EDGE = 26, GROW = 66, LONG = 78, LENT = 56, HUE = [5, 6, 7, 2, 4];
class Passerelle extends Play {
  constructor(seed) {
    super(seed, 7006); this.H = 130; const { r } = this, P = this.P = [{ a: 0, b: 20, c: 5 }], from = r.int(5); let bag = [];
    // Des tronçons de cinq piliers, chacun avec sa particularité, dans un ordre neuf à chaque partie
    for (let n = 0; P.length < 100; n++) { if (!bag.length) bag = r.shuffle(['mobile', 'use', 'pomme', 'serre', 'large']); const kind = n ? bag.pop() : '', hard = Math.min(1, n / 6), gold = r.int(5); for (let i = 0; i < (n ? 5 : 2); i++) { const [u, v, z, q] = [r(), r(), r(), r()], p = P.at(-1), g = kind === 'serre' ? lerp(9, 14, u) : kind === 'large' ? lerp(32, 48, u) : kind === 'pomme' ? lerp(32, 44, u) : lerp(kind === 'mobile' ? 20 : 12, 32 + hard * 8, u), w = i === gold && n ? 7 : kind === 'serre' ? lerp(7, 10, v) : lerp(17 - hard * 6, 24 - hard * 11, v), o = { a: p.b + g, b: p.b + g + w, c: HUE[(n + from) % 5] }; if (i === gold && n) o.or = true; if (kind === 'mobile') Object.assign(o, { amp: lerp(5, 8, z), sp: lerp(1.5, 2.3, q) + hard * .5, ph: z * 40 }); if (kind === 'use') o.use = 2.5 - hard * .7; if (kind === 'pomme') o.p = p.b + g * lerp(.34, .56, z); P.push(o); } }
    this.i = 0; this.cam = 20 - EDGE; this.m = 'wait'; this.L = 0; this.x = 15; this.wait = .6; this.best = 0; this.old = []; this.gust = -9; this.crk = 0;
  }
  set(m) { this.m = m; this.mt = this.t; } get q() { return this.t - this.mt; }
  /** Le décalage d'un pilier : il glisse tout seul, ou parce que le vent d'un autre le pousse. */
  off(j, t = this.t) { const p = this.P[j]; if (j <= this.i || p.fix) return 0; return (p.amp ? Math.sin(t * p.sp + p.ph) * p.amp : 0) + (t < this.gust ? Math.sin(t * 2.9 + j * 1.7) * 4.5 * clamp(Math.min((this.gust - t) * 2, (t - this.gale) * 2), 0, 1) : 0); }
  mid(j, t) { const p = this.P[j]; return (p.a + p.b) / 2 + this.off(j, t); }
  recv() { if (this.t > this.gust) this.gale = this.t; this.gust = this.t + 6; this.ev.push(['say', 'Du vent !', 50, 40, 1]); }
  down() { this.low = true; if (this.m === 'wait' && !this.out) { this.L = 0; this.set('grow'); } } up() { this.low = false; if (this.m === 'grow') { this.set('fall'); this.ev.push(['sfx', 'swish', { vol: .4 }]); } }
  /** Le pilier dont on franchit le vide, tant qu'on n'est au-dessus d'aucun. */
  get gap() { for (let j = this.i + 1; j <= this.to; j++) if (this.x < this.P[j].b) return this.x < this.P[j].a && this.x > this.P[j - 1].b ? this.P[j] : null; return null; }
  get under() { return this.m === 'walk' && this.good && this.low && !!this.gap?.p; }
  fall() { this.best = 0; this.set('drop'); this.hurt(1); }
  step(dt) {
    const t = this.t += dt, p = this.P[this.i]; this.cam = lerp(this.cam, p.b - EDGE, 1 - Math.exp(-dt * 9)); if (this.crk && t > this.crk && (this.m === 'wait' || this.m === 'grow')) { this.crk = 0; p.use = 0; p.fell = t; this.fall(); return; }
    if (this.m === 'grow') { this.L += GROW * dt; const k = Math.floor(this.L / 6); if (k !== this.kk) { this.kk = k; this.ev.push(['sfx', 'tick', { vol: .25, rate: .8 + this.L * .012 }]); } if (this.L > LONG) this.up(); }
    else if (this.m === 'fall' && this.q > .17) {
      const e = p.b + this.L; this.to = this.i + 1; this.good = false; for (let j = this.i + 1; j < this.i + 5; j++) { const o = this.P[j], d = this.off(j); if (e >= o.a + d - .4 && e <= o.b + d + .4) { this.good = true; this.to = j; } } const mid = this.mid(this.to);
      if (this.good) for (let j = this.i + 1; j <= this.to; j++) { const o = this.P[j], d = this.off(j); o.a += d; o.b += d; o.fix = true; }
      if (this.good && Math.abs(e - mid) < 1.9) { this.best++; const v = 1 + Math.min(4, this.best); this.add(v, EDGE + mid - p.b, PY - 16); this.ev.push(['note', 5 + this.best * 2], ['burst', 3, EDGE + mid - p.b, PY, 10, 260, 7], ['sfx', 'done', { vol: .5 }, 'twice']); if (this.best > 1) this.ev.push(['say', `Au milieu, ${this.best} de suite`, 50, 30]); if (this.best % 3 === 0) this.ev.push(['send', 1]); } else { this.best = 0; this.ev.push(['sfx', 'drop', { vol: .5 }, 'click']); } this.set('walk');
    }
    else if (this.m === 'walk') {
      const n = this.P[this.to], to = this.good ? n.b - 5 : p.b + this.L, g = this.good ? this.gap : null, was = this.under; this.x += (g?.p ? LENT : 118) * dt; if (g?.p && !g.ate && was && Math.abs(this.x - g.p) < 3.6) { g.ate = t; this.add(3, EDGE + g.p - p.b, PY + 20); this.ev.push(['sfx', 'slice', { vol: .6 }, 'heavy'], ['burst', 1, EDGE + g.p - p.b, PY + 9, 12, 260, 7], ['note', 9, .7]); }
      if (was && this.x > g.a - 4) { this.ev.push(['sfx', 'hit', { vol: .5 }]); this.fall(); return; }
      if (this.x >= to) { this.x = to; if (!this.good) return this.fall(); const far = this.to - this.i - 1; this.old.push([p.b, this.L]); if (this.old.length > 4) this.old.shift(); this.i = this.to; this.L = 0; this.crk = n.use ? t + n.use : 0; const v = 1 + far * 3 + (n.or ? 4 : 0); this.add(v, EDGE + 8, PY - 26); if (far) this.ev.push(['say', far > 1 ? 'Deux piliers enjambés' : 'Pilier enjambé', 50, 44]); if (n.or) this.ev.push(['burst', 3, EDGE - 4, PY - 4, 18, 320, 8], ['sfx', 'done', { vol: .6 }, 'twice']); this.ev.push(['note', this.i % 9 + far * 3, .5]); this.set('wait'); }
    }
    else if (this.m === 'drop' && this.q > .95) { this.x = p.b - 5; this.L = 0; this.set('wait'); }
  }
  auto() {
    const { t, rb, lv, i } = this; if (this.m === 'wait' && t > this.wait) { const p = this.P[i], far = j => this.mid(j, t + .8) - p.b; this.aim = i + 1; if (rb() < .25 + lv * .4) for (const j of [i + 2, i + 3]) if (far(j) < LONG - 6 && this.P[j].b - this.P[j].a > 6.5) this.aim = j; this.slip = (rb() + rb() - 1) * (15 - lv * 11); this.greed = rb() < lv * .9; this.down(); }
    else if (this.m === 'grow' && this.L >= this.mid(this.aim, t + .17) - this.P[i].b + this.slip) { this.up(); this.wait = t + .3 + (1 - lv) * .5 + rb() * .25; } else if (this.m === 'walk') { const g = this.gap; this.low = !!g?.p && this.greed && this.x > g.p - 6 && this.x < g.p + 3; }
  }
  look() { const l = [this.x - this.cam, PY - 6, 6, 0]; for (let j = Math.max(0, this.i - 1); j < this.i + 5; j++) { const p = this.P[j], x = (p.a + p.b) / 2 - this.cam + this.off(j); if (x < 108) for (let y = PY + 5; y < 126; y += 11) l.push(x, y, Math.min(9, (p.b - p.a) / 2), p.or ? 3 : p.c); } l.push(this.cam, -999, 0, 8); return l; }
}
class PasserelleView extends Stand {
  world(c, s, t) {
    for (const [v, y, k] of [[.12, 58, .5], [.3, 72, .85]]) { c.fillStyle = T.cell; c.globalAlpha = k; for (let i = -1; i < 6; i++) { const x = ((i * 34 - s.cam * v) % 204 + 204) % 204 - 34; c.beginPath(); c.moveTo(x - 26, 130); c.lineTo(x + 6, y - (i * 7 + 9) % 13); c.lineTo(x + 40, 130); c.fill(); } } c.globalAlpha = 1; const X = x => x - s.cam, wood = '#B98A5E', D = T.dark;
    if (s.t < s.gust) { c.globalAlpha = .55; for (let i = 0; i < 6; i++) { const x = (s.t * 150 + i * 47) % 150 - 30; line(c, COL[5], 1, [x, 24 + i * 31 % 60], [x + 15, 24 + i * 31 % 60]); } c.globalAlpha = 1; }
    for (const [a, l] of s.old) if (X(a + l) > -5) box(c, X(a) - .5, PY - .2, l + 1, 1.8, .6, wood);
    for (let j = Math.max(0, s.i - 3); j < s.i + 7 && j < s.P.length; j++) {
      const p = s.P[j], w = p.b - p.a, here = j === s.i, late = here && s.crk ? clamp(1 - (s.crk - s.t) / 1.6, 0, 1) : 0, down = here && p.fell ? Math.min(1, (s.t - p.fell) * 2.2) * (s.m === 'drop' ? 1 : 0) * 46 : 0, x = X(p.a) + s.off(j) + Math.sin(s.t * 60) * late * .7, y = PY + down; if (x > 104) break; const k = COL[p.or ? 3 : p.c]; box(c, x, y, w, 60, 2, shade(k, D ? -.45 : -.25)); box(c, x, y, w, 5, 1.6, k);
      if (p.use) { const e = shade(k, -.6), m = x + w / 2; line(c, e, .8, [m - w * .3, y + .4], [m - w * .12, y + 5], [m - w * .26, y + 9], [m, y + 15]); line(c, e, .8, [m + w * .3, y + .4], [m + w * .16, y + 6], [m + w * .3, y + 12]); }
      if (p.amp && !p.fix) for (const q of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + w / 2 + q * 4.4, y + 12); c.lineTo(x + w / 2 + q * 1.4, y + 9.6); c.lineTo(x + w / 2 + q * 1.4, y + 14.4); c.fill(); }
      if (j > s.i) box(c, x + w / 2 - 1.9, y, 3.8, 1.8, .7, COL[1]); if (p.p && !p.ate && X(p.p) < 104) { line(c, T.sub, .5, [X(p.p), PY + 2], [X(p.p), PY + 7]); c.save(); c.translate(X(p.p), PY + 11 + Math.sin(s.t * 3 + j) * .5); c.scale(.8, .8); butin(c, POMME, s.t); c.restore(); }
    }
    // Les autres suivent le même chemin : on les voit, en plus pâle
    for (const id of this.demo ? [] : this.g.others) { const m = this.g.mini?.[id]; if (!m || m.length < 9 || this.g.outs?.includes(id)) continue; const x = m[1] + m[m.length - 4], e = (this.far ??= {})[id] ??= x; this.far[id] = Math.abs(e - x) > 90 ? x : lerp(e, x, .2); const q = X(this.far[id]); if (q > -6 && q < 106) this.bl(c, q - 3.8, PY - 7.6, 7.6, SLOT[id], 1, .4); }
    const p = s.P[s.i], ang = s.m === 'fall' ? ease.io(clamp(s.q / .17, 0, 1)) * Math.PI / 2 : s.m === 'walk' ? Math.PI / 2 : s.m === 'drop' ? Math.PI / 2 + Math.min(1, s.q * 3) * Math.PI / 2 : 0; if (s.L > 0) { c.save(); c.translate(X(p.b), PY + .6); c.rotate(ang); box(c, -.9, -s.L, 1.8, s.L, .7, wood); c.restore(); }
    const z = 10, run = s.m === 'walk' ? Math.abs(Math.sin(s.t * 19)) * 2 : 0, sq = s.m === 'grow' ? .9 + Math.sin(s.t * 40) * .02 : 1, dy = s.m === 'drop' ? s.q * s.q * 190 : 0, me = SLOT[this.g.id], low = s.under; this.turn = lerp(this.turn ?? 0, low ? 1 : 0, .5); const f = this.turn > .5 ? -1 : 1; c.save(); c.translate(X(s.x), PY - run * f + dy + (f < 0 ? 2 : 0)); c.rotate(s.m === 'drop' ? s.q * 5 : 0); c.scale(1, f); for (const q of [-1, 1]) box(c, q * 2.4 - 1.2, -1.6 + (s.m === 'walk' ? Math.sin(s.t * 19 + q) * .8 : 0), 2.4, 2, .7, shade(COL[me], -.35)); c.scale(2 - sq, sq); this.bl(c, -z / 2, -z - .8, z, me); eyes(c, 1.6, -z * .6, 1.7, 1, s.m === 'grow' ? -.8 : 0); c.restore();
  }
  after(c, t) { const { g, s } = this, n = s.P[s.i + 1]; if (!g.live() || !n?.p || this.knew > 2) return; if (this.seen !== s.i) { this.seen = s.i; this.knew = (this.knew ?? 0) + 1; } if (s.under) this.knew = 3; text(c, 'Reste appuyé en marchant : tu passes dessous', g.W / 2, this.F.y + 22, 15, T.ink, { w: 700, max: this.F.w - 16 }); }
}
export const passerelle = stand({
  id: 'passerelle', name: 'Passerelle', trio: true, aim: true, rule: 'Reste appuyé pour allonger la planche, lâche quand elle est à la bonne longueur.',
  how: 'Un point par pilier, quatre de plus sur un pilier doré. Une planche assez longue en enjambe un, et rapporte trois points de plus. Sur le trait rouge, des points en plus, et trois fois de suite envoient du vent chez un autre. Une pomme pend sous la planche : reste appuyé pendant la marche pour passer dessous, et relâche avant le pilier. Un pilier fendu ne tient pas longtemps. Une chute coûte une seconde.',
  art: Q(1, 13, 6, 'L', 1.200) + Q(1, 17.500, 6, 'L', 1.200) + Q(17, 13, 6, 'L', 1.200) + Q(17, 17.500, 6, 'L', 1.200) + L('M6 12.500H18', 'O', 2.200) + Q(2, 5.500, 5.500, 'R', 1.300), demo: booth(Passerelle, PasserelleView, { seed: 7, from: 3, top: 26 }),
}, Passerelle, PasserelleView);
