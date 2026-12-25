import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text, rrect } from '../core/stand.js';
import { Corps, Monde } from '../core/corps.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, p as P } from '../core/art.js';

/* ---------- Bancal ----------
 * Des pièces lourdes qu'on empile pour de vrai : elles basculent, glissent et tombent. La plus haute tour gagne. */
const H = 150, U = 8.2, HALF = 2.6, DEEP = 7, STEP = 1 / 60, QUART = Math.PI / 2, FOAM = 4, NONE = [];
/** Les pièces, en rectangles [x, y, demi-largeur, demi-hauteur], avec leur poids au tirage. */
const KIND = [
  [[[0, 0, 2, .5]], 3], [[[0, 0, 1, 1]], 4], [[[0, 0, 1.5, .5], [0, 1, .5, .5]], 4], [[[0, 0, 1.5, .5], [1, 1, .5, .5]], 3], [[[0, 0, 1.5, .5], [-1, 1, .5, .5]], 3], [[[0, 0, 1, .5], [1, 1, 1, .5]], 2], [[[0, 0, 1, .5], [-1, 1, 1, .5]], 2],
  [[[0, 0, 1.5, .5]], 3], [[[0, 0, 1, .5]], 2], [[[0, 0, .5, .5], [.5, 1, 1, .5]], 2], [[[0, 0, 1.5, .5], [-1, 1, .5, .5], [1, 1, .5, .5]], 2], [[[0, 0, 2.5, .5]], 1.5],
];
const HUES = [1, 2, 3, 5, 6, 7], TOTAL = KIND.reduce((a, k) => a + k[1], 0), SIZES = [[.5, .5], [1, .5], [1.5, .5], [2, .5], [2.5, .5], [1, 1]];

class Tas extends Play {
  constructor(seed) {
    super(seed, 7900); this.H = H; this.W = new Monde(-26, 12); this.id = 1; this.W.add(new Corps([[0, 0, HALF, .5]], { fixed: true, id: 0, y: -.5, base: true, fr: .9 })); this.c0 = this.cam = -22 / U; this.top = 0; this.foam = 0; this.n = 0; this.next = 0; this.acc = 0; this.P = null; this.lost = 0; this.queue = [this.pick(), this.pick()]; this.pose = 0; this.deal();
  }
  pick() { let x = this.r() * TOTAL, k = 0; for (; k < KIND.length - 1 && (x -= KIND[k][1]) > 0; k++); return { k, col: HUES[this.r.int(6)] }; }
  deal() { const p = this.queue.shift(); this.queue.push(this.pick()); const soap = this.foam > 0; if (soap) this.foam--; this.hand = { ...p, col: soap ? FOAM : p.col, soap, x: 0, q: 0, a: 0, t: this.t, b: new Corps(KIND[p.k][0]) }; this.n++; this.plan = null; if (soap) this.ev.push(['sfx', 'pop', { vol: .6, rate: .7 }, 'twice']); }
  recv(k) { this.foam = Math.min(4, this.foam + k); }
  /** Du monde au plan. */
  px(x, y) { return [50 + x * U, H - (y - this.cam) * U]; }
  get high() { return this.cam + (H - 17) / U; }
  drop() { const h = this.hand; if (!h) return; this.W.add(new Corps(KIND[h.k][0], { x: h.x, y: this.high, a: h.q * QUART, vy: -5, id: this.id++, k: h.k, col: h.col, soap: h.soap, fr: h.soap ? .05 : .8, air: true, born: this.t })); this.hand = null; this.next = this.t + .42; this.quiet = 0; this.ev.push(['sfx', 'swish', { vol: .35, rate: .8 }, 'tick']); }
  turn() { const h = this.hand; if (!h) return; h.q++; h.a = -QUART; this.ev.push(['sfx', 'tick', { vol: .6 }, 'tick']); this.keep(); }
  keep() { const h = this.hand; if (h) h.x = clamp(h.x, -5.4, 5.4); }
  down(x, y, id) { if (!this.P) this.P = { id, x, y, x0: x, y0: y, far: false }; }
  move(x, y, id) { const p = this.P; if (!p || p.id !== id) return; if (!p.far && Math.hypot(x - p.x0, y - p.y0) > 3) p.far = true; if (p.far && this.hand) { this.hand.x += (x - p.x) / U * 1.15; this.keep(); } p.x = x; p.y = y; }
  up(x, y, id, cancel) { const p = this.P; if (!p || p.id !== id && !cancel) return; this.P = null; if (cancel) return; if (p.far) this.drop(); else this.turn(); }
  step(dt) {
    this.t += dt; const h = this.hand; if (h) h.a *= Math.exp(-dt * 22); else if (this.t > this.next) this.deal(); this.acc += dt; if (this.acc < STEP - 1e-6) return; this.acc -= STEP; const { W } = this;
    // Quand plus rien ne bouge, on ne calcule plus rien
    if (this.quiet < 6) { let still = true, top = 0; for (let i = 0; i < 2; i++) { W.step(STEP / 2); for (const [a, b, v, x, y] of W.hits) { for (const e of [a, b]) if (e.air) { e.air = false; e.flash = this.t; } if (v > 2) this.ev.push(['choc', v, x, y]); } } for (const b of W.l) { if (b.base) continue; if (!b.im) { top = Math.max(top, b.y1); continue; } if (b.rest < .15 && Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w) < .5) b.calm += STEP; else if (b.rest < .15) b.calm = 0; if (b.air || b.rest < .25) still = false; if (!b.air && b.calm > .2) top = Math.max(top, b.y1); if (b.rest > .5 && b.y1 < this.top - DEEP) { b.fix(); b.stone = this.t; } }
      this.quiet = still ? this.quiet + 1 : 0; if (top !== this.top) this.top = top; const low = Math.max(-12, this.cam - 1.5), out = W.l.some(b => b.y1 < low && b.im) ? W.l.filter(b => b.y1 < low && b.im) : NONE; if (out.length) { W.l = W.l.filter(b => !out.includes(b)); this.lost += out.length; for (const b of out) this.ev.push(['chute', b.x]); } const s = Math.round(top * 10); if (s > this.score) { const w = this.score; this.score = s; if (Math.floor(s / 50) > Math.floor(w / 50)) { this.ev.push(['palier', Math.floor(s / 50) * 50], ['send', 1]); } } }
    let m = 0; for (const b of this.W.l) if (!b.air && b.y1 > m && Math.abs(b.vy) < 6) m = b.y1; const to = Math.max(this.c0, m - 72 / U); this.cam += (to - this.cam) * Math.min(1, STEP * (to < this.cam ? 1.6 : 3.4));
  }
  /** Le dessus du tas, à cette abscisse. */
  roof(x) { let m = -99; for (const b of this.W.l) { if (b.air || x < b.x0 || x > b.x1) continue; for (const { v } of b.p) for (let i = 0; i < 8; i += 2) { const j = (i + 2) % 8, a = v[i], c = v[j]; if (x < Math.min(a, c) || x > Math.max(a, c) || a === c) continue; m = Math.max(m, v[i + 1] + (v[j + 1] - v[i + 1]) * (x - a) / (c - a)); } } return m; }
  auto() {
    const h = this.hand; if (!h) return; if (!this.plan) { if (this.t < h.t + .12) return; this.plan = this.think(h); this.plan.at = this.t + lerp(1.15, .32, this.lv) + this.rb() * lerp(.7, .25, this.lv); } const p = this.plan; if (this.t < p.at) return; if (h.q % 4 !== p.q) { this.turn(); p.at = this.t + .13; return; }
    const d = p.x - h.x, m = .055 + this.lv * .05; if (Math.abs(d) > .02) { h.x += clamp(d, -m, m); return; } if (this.quiet < 4 && this.t < h.t + 1.5 + this.lv) return; this.drop();
  }
  think(h) {
    const R = [], at = x => R[Math.round((x + 9) * 8)] ?? -99; for (let i = 0; i <= 144; i++) R.push(this.roof(i / 8 - 9 + .001)); let best = null; for (let q = 0; q < 4; q++) {
      const b = new Corps(KIND[h.k][0], { a: q * QUART }), L = []; for (let x = Math.ceil((b.x0 + .06) * 8) / 8; x < b.x1 - .05; x += .125) { let m = 99; for (const { v } of b.p) { const l = Math.min(v[0], v[2], v[4], v[6]), r = Math.max(v[0], v[2], v[4], v[6]); if (x >= l && x <= r) m = Math.min(m, v[1], v[3], v[5], v[7]); } L.push([x, m]); }
      for (let x = -3; x <= 3; x += .125) { let y = -99; for (const [a, m] of L) y = Math.max(y, at(a + x) - m); if (y < -20) continue; let s0 = 9, s1 = -9, n = 0; for (const [a, m] of L) if (y - (at(a + x) - m) < .07) { s0 = Math.min(s0, a); s1 = Math.max(s1, a); n++; } const hold = Math.min(-s0, s1), v = Math.min(hold, 1.5) * 4 + n * .16 - Math.abs(x) * .7 + (y + b.y1 - this.top) * .1 + (this.rb() - .5) * lerp(5, .5, this.lv); if (!best || v > best.v) best = { v, q, x: x + (this.rb() - .5) * lerp(1, .12, this.lv) }; }
    } return best ?? { q: 0, x: 0 };
  }
  look() { const l = []; for (const b of [...this.W.l].reverse()) { if (l.length > 150) break; const c = Math.cos(b.a), s = Math.sin(b.a); if (b.base) continue; for (const [X, Y, w, h] of b.l) { const [x, y] = this.px(b.x + X * c - Y * s, b.y + X * s + Y * c); if (y > H + 14 || y < -10) continue; l.push(x, y, b.a * 57.3 % 360, (b.im ? b.col : 8) + 10 * SIZES.findIndex(e => e[0] === w && e[1] === h)); } } const [, y] = this.px(0, -.5); if (y < H + 9) l.push(50, y, 0, 60); return l; }
}
/** La tour d'un autre, en petit. */
const peek = (c, m, x, y, s) => { const k = s / H, w = 100 * k, X = x + (s - w) / 2; c.save(); rrect(c, X, y, w, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) for (let i = 1; i < m.length; i += 4) { const v = m[i + 3], z = Math.floor(v / 10), [a, b] = SIZES[z] ?? [HALF, .5]; c.save(); c.translate(X + m[i] * k, y + m[i + 1] * k); c.rotate(-m[i + 2] / 57.3); c.fillStyle = z > 5 ? T.sub : COL[v % 10]; c.fillRect(-a * U * k, -b * U * k, a * U * k * 2, b * U * k * 2); c.restore(); } c.restore(); };

class Chantier extends Stand {
  init() { this.dust = []; }
  key(e) { const s = this.s, h = s.hand; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (h) { h.x += e.key === 'ArrowLeft' ? -.4 : .4; s.keep(); } } else if (e.key === 'ArrowUp') s.turn(); else if (e.key === ' ' || e.key === 'ArrowDown') s.drop(); }
  ev([k, a, x, y]) {
    const g = this.g, s = this.s; if (k === 'choc') { const n = performance.now(); if (n - (this.hitAt ?? 0) > 70) { this.hitAt = n; g.sfx('place', { vol: Math.min(.8, .15 + a * .05), rate: 1.15 - Math.min(.45, a * .03) }); g.buzz(a > 9 ? 'heavy' : 'click'); } if (a > 6) for (let i = 0; i < 5; i++) this.dust.push({ x, y, vx: (Math.random() - .5) * 5, vy: Math.random() * 1.6, t: 0, r: .1 + Math.random() * .16 }); }
    else if (k === 'chute') { g.sfx('drop', { vol: .6, rate: .8 }); g.buzz('fall'); g.fx.shake(5); } else if (k === 'palier') { for (let i = 0; i < 3; i++) g.note(4 + i * 2 + Math.min(8, a / 50), { vol: .5 }); const p = this.px(50, 44); g.fx.text(p.x, p.y, a % 100 ? `${a} cm` : `${a / 100} m`, { size: 30 }); g.fx.ring(p.x, p.y, 90, 3); g.buzz('heavy'); }
  }
  /** Une pièce : des blocs collés, qui penchent d'un seul tenant. */
  piece(c, l, x, y, a, col, soap, z = U) { c.save(); c.translate(x, y); c.rotate(-a); for (const [X, Y, w, h] of l) for (let i = 0; i < w * 2; i++) for (let j = 0; j < h * 2; j++) this.bl(c, (X - w + i) * z, (-Y - h + j) * z, z, col); if (soap) for (const [X, Y, w] of l) for (const [i, j, r] of [[-.6, -.15, .17], [.3, .2, .11], [.62, -.22, .13]]) { dot(c, (X + i * w) * z, (-Y + j) * z, r * z, 'rgba(255,255,255,.85)'); } c.restore(); }
  world(c, s, t, dt) {
    const g = this.g, X = x => 50 + x * U, Y = y => H - (y - s.cam) * U, grow = 5; for (let i = Math.max(1, Math.floor(s.cam / grow)); Y(i * grow) > 9; i++) { const y = Y(i * grow); c.fillStyle = T.cell; c.fillRect(0, y - .4, 100, .8); text(c, i * grow * 10 % 100 ? `${i * grow * 10}` : `${i * grow / 10} m`, 3, y - 4.4, 4.6, T.sub, { al: 'left', w: 700 }); }
    const y0 = Y(0); if (y0 < H + 2) { box(c, 50 - 9, y0 + U * .6, 18, H, 2, T.cell); box(c, X(-HALF), y0, HALF * 2 * U, U, 2.6, T.sub); }
    // Jusqu'où montent les autres
    (g.others ?? []).forEach((id, i) => { const y = Y((g.scores?.[id] ?? 0) / 10); if (y < -3 || y > H + 3 || !g.scores?.[id]) return; const k = COL[SLOT[id]]; line(c, k, .7, [90 - i * 2, y], [100, y]); c.fillStyle = k; c.beginPath(); c.moveTo(100, y - 3.6); c.lineTo(94, y - 1.8); c.lineTo(100, y); c.fill(); });
    const best = Y(s.score / 10); if (s.score > 5) { c.setLineDash([2.4, 2.4]); line(c, T.ink, .5, [0, best], [100, best]); c.setLineDash([]); }
    const h = s.hand; if (h) { const b = h.b; b.x = h.x; b.y = 0; b.a = h.q * QUART; b.set(); let m = -99; for (let i = 0; i <= 8; i++) m = Math.max(m, s.roof(lerp(b.x0 + .05, b.x1 - .05, i / 8))); const y = Y(s.high) + 6, e = Math.min(H + 4, Y(Math.max(m, s.cam - 2))); c.globalAlpha = T.dark ? .16 : .1; c.fillStyle = COL[h.col]; c.fillRect(X(b.x0), y, (b.x1 - b.x0) * U, Math.max(0, e - y)); c.globalAlpha = 1; }
    for (const b of s.W.l) { if (b.base || Y(b.y0) < -30) continue; const k = b.stone ? clamp((s.t - b.stone) * 2.5, 0, 1) : 0; if (k < 1) this.piece(c, b.l, X(b.x), Y(b.y), b.a, b.col, b.soap); if (k > 0) { c.globalAlpha = k; this.piece(c, b.l, X(b.x), Y(b.y), b.a, 8, false); c.globalAlpha = 1; } }
    if (h) { const u = ease.out(clamp((s.t - h.t) / .16, 0, 1)), x = X(h.x), y = Y(s.high) - (1 - u) * 24; line(c, T.sub, .8, [x, -4], [x, y]); this.piece(c, h.b.l, x, y, h.q * QUART + h.a, h.col, h.soap); dot(c, x, y, 1.5, T.bg); }
    this.dust = this.dust.filter(d => (d.t += dt) < .5); c.fillStyle = T.sub; for (const d of this.dust) { c.globalAlpha = .5 * (1 - d.t / .5); c.beginPath(); c.arc(X(d.x + d.vx * d.t), Y(d.y + d.vy * d.t), d.r * U * (1 + d.t * 2), 0, 7); c.fill(); } c.globalAlpha = 1;
    // La suivante, et les savonnées qui attendent
    const n = s.queue[0], z = 2.3; if (n && !this.demo) { box(c, 82, 4, 15, 13, 3, T.cell); const b = new Corps(KIND[n.k][0]); this.piece(c, b.l, 89.5, 10.5, 0, s.foam ? FOAM : n.col, false, z); }
    if (t < 7 && s.n < 3 && g.plays) text(c, h && !s.P ? 'Glisse et lâche. Touche pour tourner' : 'Lâche', 50, 142, 5, T.ink, { w: 700 });
  }
}
export const bancal = stand({
  id: 'bancal', name: 'Bancal', cat: 'blocs', secs: 90, aim: true, unit: 'cm', peek, rule: 'Empile sans que ça tombe. La plus haute tour gagne.',
  how: 'Glisse pour viser puis lâche, ou touche pour tourner la pièce. Tout pèse vraiment : ça penche, ça glisse, ça tombe. Seul compte le plus haut point atteint, et la base devient de la pierre quand la tour monte. Tous les cinquante centimètres, tu envoies une pièce savonnée chez un autre.',
  art: Q(6, 16, 6, 'B') + Q(12, 16, 6, 'B') + `<g transform="rotate(-9 12 12)">${Q(8, 9.6, 6, 'Y')}${Q(14, 9.6, 6, 'Y')}</g>` + `<g transform="rotate(14 12 5)">${Q(9.4, 2.4, 6, 'R')}</g>` + P('M2 22H22V23.500H2Z', 'G'),
  demo: booth(Tas, Chantier, { seed: 4, from: 9, secs: 7, top: 30, zoom: 1 }),
}, Tas, Chantier);
