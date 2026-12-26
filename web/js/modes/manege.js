// Le manège de dix : un anneau de nombres, on glisse le sien entre deux autres. Deux voisins qui font dix s'en vont, et l'anneau se referme.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { o as O, l as L } from '../core/art.js';

const H = 150, TAU = Math.PI * 2, CX = 50, CY = 62, RING = 37, FULL = 14, STAR = 0, ROCK = 11, BEAT = .3;
const near = (a, b) => ((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI, hue = v => v === STAR ? 9 : v === ROCK ? 8 : 1 + v % 7, ink = h => h === 3 || h === 4 ? '#16181D' : '#fff';
class Manege extends Play {
  constructor(seed) { super(seed, 7617); this.H = H; this.k = 0; this.n = 0; this.pop = []; this.l = []; this.link = null; this.turns = 0; this.fill(6); this.hand = this.deal(); this.next = this.deal(); this.think = .8; this.due = 0; }
  ball(v, a) { return { v, a, z: 0, id: ++this.k }; }
  /** Un nouvel anneau, sans deux voisins qui font déjà dix. */
  fill(n) { this.l = []; for (let i = 0; i < n; i++) { let v, q = 0; do v = 1 + this.r.int(9); while (q++ < 30 && (this.l.at(-1)?.v + v === 10 || i === n - 1 && this.l[0]?.v + v === 10)); this.l.push(this.ball(v, i / n * TAU)); } this.base = 0; }
  deal() { const { r } = this, l = this.l.filter(b => b.v > 0 && b.v < 10); if (++this.turns % 9 === 0) return STAR; if (r() < .72 && l.length) return 10 - r.pick(l).v; return 1 + r.int(9); }
  recv() { this.due++; }
  slot(i, n = this.l.length) { return this.base + i / n * TAU; }
  /** Le creux visé par ce doigt : l'indice de la bille qui sera juste après. */
  gap(a) { const n = this.l.length; if (!n) return 0; let best = 0, z = 9; for (let i = 0; i < n; i++) { const d = Math.abs(near(this.slot(i) - TAU / n / 2, a)); if (d < z) { z = d; best = i; } } return best; }
  aimAt(x, y) { const dx = x - CX, dy = y - CY; return Math.hypot(dx, dy) < 9 ? null : Math.atan2(dy, dx); }
  down(x, y) { this.held = true; this.aim = this.aimAt(x, y); } move(x, y) { if (this.held) this.aim = this.aimAt(x, y); } up(x, y, id, off) { const a = this.aim; this.held = false; this.aim = null; if (a !== null && a !== undefined && !off) this.put(a); }
  put(a) {
    if (this.link || this.out || this.t < (this.ready ?? 0)) return; const n = this.l.length, i = this.gap(a), at = n ? this.slot(i) - TAU / n / 2 : a, b = this.ball(this.hand, at); b.from = this.t; this.l.splice(i, 0, b); this.base = at - i / (n + 1) * TAU; this.hand = this.next; this.next = this.deal(); this.ready = this.t + .12; this.link = { i, at: this.t + .2, c: 0, star: b.v === STAR }; this.ev.push(['sfx', 'place', { vol: .5 }, 'click']);
  }
  /** Retire les billes i et j, voisines, et referme l'anneau autour du trou. */
  cut(ids, a) { for (const b of this.l) if (ids.includes(b.id)) this.pop.push({ v: b.v, a: b.a, t: this.t }); this.l = this.l.filter(b => !ids.includes(b.id)); void a; }
  chain() {
    const q = this.link, l = this.l, n = l.length, P = i => l[((i % n) + n) % n], t = this.t; let ids = null, after = null; if (n < 2) return this.done();
    if (q.star) { const [a, b, c] = [P(q.i - 1), P(q.i), P(q.i + 1)]; ids = [...new Set([a.id, b.id, c.id])]; after = P(q.i + 2); q.star = false; } else if (q.c === 0) { const m = P(q.i), a = P(q.i - 1), c = P(q.i + 1), u = a !== m && a.v + m.v === 10, w = c !== m && c !== a && c.v + m.v === 10; if (u && w) { ids = [a.id, m.id, c.id]; after = P(q.i + 2); this.both = true; } else if (u) { ids = [a.id, m.id]; after = c; } else if (w) { ids = [m.id, c.id]; after = P(q.i + 2); } } else { const a = P(q.i - 1), c = P(q.i); if (a !== c && a.v + c.v === 10) { ids = [a.id, c.id]; after = P(q.i + 1); } }
    if (!ids) return this.done(); q.c++; const mid = l.filter(b => ids.includes(b.id)), sx = mid.reduce((s, b) => s + Math.cos(b.a), 0), sy = mid.reduce((s, b) => s + Math.sin(b.a), 0), A = Math.atan2(sy, sx), X = CX + Math.cos(A) * RING, Y = CY + Math.sin(A) * RING; for (const b of mid) this.ev.push(['burst', hue(b.v), CX + Math.cos(b.a) * RING, CY + Math.sin(b.a) * RING, 8, 260, 8]);
    this.cut(ids); const left = this.l; for (const s of [-1, 1]) { const o = left.find(b => b.v === ROCK && Math.abs(near(b.a, A)) < TAU / n * 2.1 * (s > 0 ? 1 : 1)); if (o) { this.cut([o.id]); this.ev.push(['burst', 8, X, Y, 8, 240, 8]); if (after === o) after = null; } } const m = this.l.length; let i = after ? this.l.indexOf(after) : -1; if (i < 0 && m) { let z = 9; this.l.forEach((b, j) => { const d = (near(b.a, A) + TAU) % TAU; if (d < z) { z = d; i = j; } }); } q.i = Math.max(0, i); if (m) this.base = A + TAU / m / 2 - q.i / m * TAU;
    this.combo = Math.max(this.combo, q.c); this.add(q.c * 2 + (this.both ? 2 : 0), X, Y); this.both = false; this.ev.push(['note', 2 + q.c * 3, .8], ['ring', hue(mid[0].v), X, Y, 60 + q.c * 14], ['sfx', 'pop', { vol: .6 }, q.c > 1 ? 'heavy' : 'click']); if (q.c === 3) this.ev.push(['send', 1], ['say', 'En chaîne', 50, CY]); else if (q.c > 3) this.ev.push(['send', 1]); q.at = t + BEAT;
  }
  done() {
    this.link = null; const n = this.l.length; if (n < 2) { this.add(8, CX, CY); this.ev.push(['say', 'Anneau vide', 50, CY - 12], ['sfx', 'done', { vol: .7 }, 'heavy']); this.fill(Math.min(9, 6 + (++this.n))); return; } if (n > FULL) { for (const b of this.l) this.pop.push({ v: b.v, a: b.a, t: this.t, bad: true }); this.add(-5, CX, CY - 20); this.hurt(1.3); this.fill(6); }
  }
  step(dt) {
    this.t += dt; const { t, l } = this; if (this.link && t > this.link.at) this.chain(); if (this.due && !this.link && l.length < FULL) { this.due--; const n = l.length, i = this.rb.int(n), at = this.slot(i) - TAU / n / 2, b = this.ball(ROCK, at); l.splice(i, 0, b); this.base = at - i / (n + 1) * TAU; this.ev.push(['say', 'Un caillou', 50, CY - 14], ['sfx', 'place', { vol: .6, rate: .6 }]); }
    this.l.forEach((b, i) => { b.z = Math.min(1, b.z + dt * 6); b.a += near(this.slot(i), b.a) * (1 - Math.exp(-dt * 13)); }); this.pop = this.pop.filter(p => t - p.t < .4);
  }
  /** Ce que rapporterait ce creux, pour les robots. */
  worth(i) { const l = this.l.map(b => b.v), n = l.length, at = j => l[((j % n) + n) % n], v = this.hand; let a = i - 1, b = i, c = 0, s = 0; if (v === STAR) { a--; b++; c = 1; s = 2; } else if (at(a) + v === 10) { a--; c = 1; s = 2; if (at(b) + v === 10) { b++; s += 2; } } else if (at(b) + v === 10) { b++; c = 1; s = 2; } if (!c) return at(i - 1) === v || at(i) === v ? .4 : 0; while (b - a - 1 < n - 1 && at(a) + at(b) === 10) { c++; s += c * 2; a--; b++; } return s; }
  auto() { const { t, lv, rb } = this; if (this.link || t < this.think || !this.l.length) return; const n = this.l.length, o = Array.from({ length: n }, (_, i) => [i, this.worth(i) * (rb() < .45 + lv * .5 ? 1 : 0) + rb() * .3]).sort((a, b) => b[1] - a[1])[0]; this.think = t + lerp(3, 1.35, lv) + rb() * lerp(1.6, .5, lv); this.put(this.slot(o[0]) - TAU / n / 2); }
  look() { return [...this.l.map(b => [CX + Math.cos(b.a) * RING, CY + Math.sin(b.a) * RING, 7, b.v === ROCK ? 0 : hue(b.v)]).flat(), CX, CY, 9, hue(this.hand)]; }
}
class ManegeView extends Stand {
  ball(c, x, y, r, v, a = 1) { if (r < .2) return; const h = hue(v), k = v === STAR ? T.dark ? '#F1F3F6' : '#16181D' : COL[h]; c.save(); c.globalAlpha *= a; dot(c, x, y + r * .1, r, shade(k, -.28)); dot(c, x, y - r * .04, r * .96, k); if (v === STAR) { c.fillStyle = COL[3]; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU - Math.PI / 2, R = r * (i % 2 ? .28 : .64); c.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R); } c.fill(); } else if (v === ROCK) { for (const [X, Y, R] of [[-.3, -.25, .2], [.35, .1, .26], [-.15, .4, .16]]) dot(c, x + X * r, y + Y * r, R * r, shade(k, -.18)); } else text(c, v, x, y + r * .02, r * 1.25, ink(h), { w: 800 }); c.restore(); }
  world(c, s, t) {
    const dark = T.dark, rail = dark ? '#2B313C' : '#D9DDE4', n = s.l.length, live = s.held && s.aim != null && !s.link, R = clamp(RING * Math.PI / Math.max(n + (live ? 1 : 0), 8) * .9, 5.6, 9.2), hot = n >= FULL - 2; dot(c, CX, CY, RING + 10.5, rail); dot(c, CX, CY, RING - 10.5, T.panel); void t;
    if (hot) { c.strokeStyle = COL[1]; c.lineWidth = 1.4; c.globalAlpha = .55 + Math.sin(s.t * 8) * .4; c.beginPath(); c.arc(CX, CY, RING + 10.5, 0, 7); c.stroke(); c.globalAlpha = 1; } let g = -1, A = 0; if (live) { g = s.gap(s.aim); A = s.slot(g) - TAU / n / 2; line(c, dark ? '#4B5464' : '#B9C0CB', 1.1, [CX + Math.cos(A) * 14, CY + Math.sin(A) * 14], [CX + Math.cos(A) * (RING - R - 1), CY + Math.sin(A) * (RING - R - 1)]); }
    s.l.forEach((b, i) => { let a = b.a, z = ease.back(clamp(b.z, 0, 1)); if (live) { const d = near(b.a, A), w = TAU / n; a += Math.sign(d) * Math.max(0, 1 - (Math.abs(d) - w / 2) / (w * 2.2)) * w * .3; } const u = b.from ? clamp((s.t - b.from) / .16, 0, 1) : 1, q = RING * ease.out(u); void i; if (u < 1) z = lerp(1.2, 1, u); this.ball(c, CX + Math.cos(a) * q, CY + Math.sin(a) * q, R * z, b.v); });
    if (live) { c.save(); c.globalAlpha = .5; this.ball(c, CX + Math.cos(A) * RING, CY + Math.sin(A) * RING, R * .92, s.hand, .55); c.restore(); } for (const p of s.pop) { const k = (s.t - p.t) / .4, q = RING + (p.bad ? k * 26 : -k * 9); this.ball(c, CX + Math.cos(p.a) * q, CY + Math.sin(p.a) * q, R * (p.bad ? 1 - k * .5 : 1 - k), p.v, 1 - k); }
    if (!s.link || !this.demo) this.ball(c, CX, CY, 11.5 * (live ? .86 : 1), s.hand); box(c, 31, 118, 38, 17, 8.5, T.cell); text(c, 'Après', 44.5, 126.8, 5.6, T.sub, { w: 600 }); this.ball(c, 60.5, 126.5, 5.8, s.next); for (let i = 0; i < FULL; i++) dot(c, 50 + (i - (FULL - 1) / 2) * 4.6, 143, 1.4, i < n ? hot ? COL[1] : COL[SLOT[this.g.id]] : T.cell);
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 6 && this.s.turns < 4) text(c, 'Touche entre deux billes', g.W / 2, this.F.y + this.u * 6.5, 17, T.ink, { w: 700, max: g.W - 40 }); }
}
export const manege = stand({
  id: 'manege', name: 'Le manège de dix', cat: 'calcul', secs: 90, trio: true, rule: 'Glisse ta bille entre deux autres. Deux voisines qui font dix disparaissent.',
  how: 'L\'anneau se referme aussitôt : si les deux billes qui se retrouvent côte à côte font dix, elles partent aussi, et chaque maillon de la chaîne vaut plus que le précédent. L\'étoile emporte ses deux voisines. Une chaîne de trois envoie un caillou chez un autre. À quinze billes, l\'anneau casse ; le vider rapporte huit points.',
  art: O(12, 12, 10.5, 'G') + O(12, 12, 6.2, 'W') + O(12, 3.6, 2.9, 'R') + O(20, 9.4, 2.9, 'B') + O(16.9, 18.8, 2.9, 'Y') + O(7.1, 18.8, 2.9, 'V') + O(4, 9.4, 2.9, 'O') + O(12, 12, 2.7, 'K') + L('M12 10.700V13.300M10.7 12H13.3', 'W', 1.1), demo: booth(Manege, ManegeView, { seed: 21, from: .2, secs: 9, top: 11, zoom: .98, left: -1 }),
}, Manege, ManegeView);
export { Manege };
