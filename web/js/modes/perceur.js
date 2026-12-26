// Le perceur : une molette, un secret qu'on sent passer sous le doigt, et trois chiffres par coffre.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 150, TAU = Math.PI * 2, CX = 50, CY = 92, R = 37, STAY = .5, OPEN = 1.15, wrap = (d, n) => ((d + n / 2) % n + n) % n - n / 2, turnOf = a => Math.atan2(Math.sin(a), Math.cos(a));
class Perceur extends Play {
  constructor(seed) { super(seed, 7603); this.H = H; this.n = -1; this.v = 0; this.jolt = 0; this.wave = []; this.fog = 0; this.fresh(); }
  /** Un coffre : le nombre de crans, trois secrets, et des crans qui trompent. */
  fresh() {
    const { r } = this, n = ++this.n, N = this.N = n < 1 ? 30 : r.pick(n < 3 ? [30, 36, 40] : [36, 40, 48, 60]); this.code = []; let last = 0; for (let i = 0; i < 3; i++) { let k; do k = r.int(N); while (Math.abs(wrap(k - last, N)) < N * .17 || this.code.includes(k)); this.code.push(last = k); }
    this.fake = Array.from({ length: Math.min(5, n) }, () => r.int(N)).filter(k => this.code.every(c => Math.abs(wrap(c - k, N)) > 1)); this.i = 0; this.v = 0; this.still = 0; this.col = 1 + r.int(7); this.bolt = r.int(3); this.st = 'tourne'; this.from = this.t; this.dir = null;
  }
  recv() { this.fog = this.t + 3.6; this.ev.push(['say', 'Brouillage', 50, 60]); }
  down(x, y) { this.g0 = Math.atan2(y - CY, x - CX); } up() { this.g0 = null; }
  move(x, y) { if (this.g0 == null || this.st !== 'tourne') return; const a = Math.atan2(y - CY, x - CX), d = turnOf(a - this.g0); this.g0 = a; if (Math.hypot(x - CX, y - CY) > 6) this.turn(d * this.N / TAU); }
  /** Tourner, cran après cran : le bon se sent nettement, les faux à moitié. */
  turn(d) {
    const a = Math.round(this.v), N = this.N; this.v += d; const b = Math.round(this.v); if (Math.abs(d) > .02) this.still = Math.min(this.still, Math.abs(d) > .3 ? 0 : this.still); if (a === b) return; const s = Math.sign(b - a), w = this.code[this.i]; for (let k = a + s, q = 0; q < 40; k += s, q++) { const m = ((k % N) + N) % N; if (m === w) { this.jolt = 1; this.ev.push(['cran', 2]); } else if (this.fake.includes(m)) { this.jolt = Math.max(this.jolt, .5); this.ev.push(['cran', 1]); } else this.ev.push(['cran', 0]); if (k === b) break; } this.still = 0;
  }
  step(dt) {
    const t = this.t += dt; this.jolt *= Math.exp(-dt * 13); if (t - (this.wt ?? -1) > 1 / 60) { this.wt = t; this.wave.push(this.jolt * Math.sin(t * 95) + (t < this.fog ? Math.sin(t * 71) * Math.sin(t * 13) * .75 : 0)); if (this.wave.length > 96) this.wave.shift(); }
    if (this.st === 'ouvre') { if (t - this.from > OPEN) this.fresh(); return; } const on = Math.round(wrap(this.v - this.code[this.i], this.N)) === 0; this.still = on ? this.still + dt : 0; if (this.still < STAY) return; this.v = this.code[this.i]; this.i++; this.still = 0; this.add(3, 50, 34); this.jolt = 1; this.ev.push(['note', 4 + this.i * 3, .8], ['ring', 5, CX, CY, 120], ['sfx', 'place', { vol: .7, rate: .7 }, 'heavy']); if (this.i < 3) return;
    this.st = 'ouvre'; this.from = t; this.combo++; this.add(5, 50, 80); this.ev.push(['sfx', 'done', { vol: .7 }], ['send', 1], ['burst', 3, CX, CY, 22, 380, 9]);
  }
  auto(dt) {
    if (this.st !== 'tourne') { this.dir = null; return; } const { rb, lv, N, t } = this, w = this.code[this.i]; if (this.dir === null || this.seek !== this.i) { this.seek = this.i; this.dir = rb() < .5 ? 1 : -1; this.aim = null; this.wait = t + .25 + (1 - lv) * .5; } if (t < this.wait) return;
    if (this.aim !== null) { const d = wrap(this.aim - this.v, N); if (Math.abs(d) < .12) { if (this.aim === w) return; this.aim = null; this.wait = t + .25; return; } this.turn(clamp(d, -7 * dt, 7 * dt)); return; }
    const was = Math.round(this.v), v = lerp(9, 17, lv) * (t < this.fog ? .55 : 1); this.turn(this.dir * v * dt); const at = Math.round(this.v), m = ((at % N) + N) % N; if (at === was) return; if (m === w && rb() < .42 + lv * .5) { this.aim = w; this.wait = t + .12 + (1 - lv) * .22; this.v += this.dir * (.4 + rb() * 1.6); } else if (this.fake.includes(m) && rb() < .5 - lv * .42) { this.aim = m; this.wait = t + .15; }
  }
  look() { const l = [CX, CY, 34, 0]; for (let i = 0; i < 3; i++) l.push(26 + i * 24, 30, 8, i < this.i || this.st === 'ouvre' ? 5 : 0); const a = -Math.PI / 2 - this.v / this.N * TAU; l.push(CX + Math.cos(a) * 25, CY + Math.sin(a) * 25, 5, 3); return l; }
}
class PerceurView extends Stand {
  ev([k, n]) { if (k !== 'cran') return; const g = this.g, now = performance.now(); if (n === 2) { g.sfx('place', { vol: .8, rate: .55 }); g.buzz('heavy'); } else if (n === 1) { g.sfx('place', { vol: .3, rate: .9 }); g.buzz('click'); } else if (now - (this.tk ?? 0) > 38) { this.tk = now; g.sfx('tap', { vol: .16, rate: 1.7 }); g.buzz('tick'); } }
  world(c, s, t) {
    const dark = T.dark, k = COL[s.col], steel = dark ? '#3A4150' : '#C3C9D3', edge = dark ? '#2A303B' : '#A9B1BE', ink = dark ? '#F1F3F6' : '#16181D', q = s.st === 'ouvre' ? clamp((s.t - s.from) / .45, 0, 1) : 0, shut = 1 - ease.io(q) * .93;
    // Dans le coffre
    box(c, 3, 46, 94, 98, 7, dark ? '#0E1014' : '#4A515E'); if (q) { for (let i = 0; i < 15; i++) { const x = 20 + i % 5 * 15 + (i / 5 | 0) % 2 * 5, y = 136 - (i / 5 | 0) * 8, u = clamp(q * 2 - i * .04, 0, 1); c.fillStyle = shade(COL[3], -.25); c.beginPath(); c.ellipse(x, y + 1.6, 8 * u, 3.6 * u, 0, 0, 7); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.ellipse(x, y, 8 * u, 3.6 * u, 0, 0, 7); c.fill(); } }
    // La porte et sa molette
    c.save(); c.translate(3, 0); c.scale(shut, 1); c.translate(-3, 0); box(c, 3, 46, 94, 98, 7, shade(k, -.3)); box(c, 3, 46, 94, 95, 7, k); box(c, 7, 50, 86, 87, 5, shade(k, dark ? -.16 : .13)); for (const x of [12, 88]) for (const y of [55, 132]) dot(c, x, y, 1.7, shade(k, -.3)); const lit = clamp(s.still / STAY, 0, 1), N = s.N, a0 = -Math.PI / 2 - s.v / N * TAU;
    dot(c, CX, CY + 1.8, R + 2.4, shade(k, -.36)); dot(c, CX, CY, R + 2.4, edge); if (lit > .05 && s.st === 'tourne') { c.strokeStyle = '#8DB52B'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(CX, CY, R + 1, -Math.PI / 2, -Math.PI / 2 + TAU * lit); c.stroke(); } dot(c, CX, CY, R - .8, steel); for (let i = 0; i < N; i++) { const a = a0 + i / N * TAU, big = i % 5 === 0, x = Math.cos(a), y = Math.sin(a); line(c, ink, big ? .95 : .5, [CX + x * (R - 2.6), CY + y * (R - 2.6)], [CX + x * (R - (big ? 7 : 5)), CY + y * (R - (big ? 7 : 5))]); if (i % 10 === 0) { c.save(); c.translate(CX + x * (R - 11.5), CY + y * (R - 11.5)); c.rotate(a + Math.PI / 2); text(c, i, 0, 0, 5.4, ink, { w: 700 }); c.restore(); } }
    dot(c, CX, CY + 1, 16, edge); dot(c, CX, CY, 15.4, dark ? '#4C5566' : '#E9ECF1'); for (let i = 0; i < 12; i++) { const a = a0 + i / 12 * TAU; line(c, edge, 1.3, [CX + Math.cos(a) * 13, CY + Math.sin(a) * 13], [CX + Math.cos(a) * 15, CY + Math.sin(a) * 15]); } text(c, ((Math.round(s.v) % N) + N) % N, CX, CY + .6, 13, ink, { w: 800 }); const j = s.jolt * Math.sin(s.t * 90) * 1.8; c.fillStyle = COL[1]; c.beginPath(); c.moveTo(CX - 3.4 + j, CY - R - 7); c.lineTo(CX + 3.4 + j, CY - R - 7); c.lineTo(CX + j * 1.6, CY - R + 1.4); c.fill(); c.restore();
    // Ce qu'on entend dans le stéthoscope, et les chiffres trouvés
    box(c, 3, 27, 94, 16, 4, T.cell); c.save(); c.beginPath(); c.rect(3, 27, 94, 16); c.clip(); c.strokeStyle = s.t < s.fog ? COL[1] : ink; c.lineWidth = 1; c.lineJoin = 'round'; c.beginPath(); s.wave.forEach((v, i) => c.lineTo(97 - (s.wave.length - 1 - i), 35 - v * 7)); c.stroke(); c.restore();
    for (let i = 0; i < 3; i++) { const on = i < s.i || s.st === 'ouvre', x = 26 + i * 24; box(c, x - 10, 5, 20, 18, 4, on ? COL[SLOT[this.g.id]] : T.cell); if (on) text(c, s.code[i], x, 14.6, 10, SLOT[this.g.id] === 3 || SLOT[this.g.id] === 4 ? '#16181D' : '#fff', { w: 800 }); else if (i === s.i) { c.strokeStyle = COL[SLOT[this.g.id]]; c.lineWidth = 1.2; c.beginPath(); c.roundRect(x - 9.4, 5.6, 18.8, 16.8, 3.6); c.stroke(); } }
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 9 && !this.s.i) text(c, this.s.still > .1 ? 'Ne bouge plus' : 'Tourne, et arrête-toi où ça tressaute', g.W / 2, this.F.y + 135.5 * this.u, Math.min(16, 4.4 * this.u), '#fff', { w: 700, max: 78 * this.u }); }
}
export const perceur = stand({
  id: 'perceur', name: 'Perceur de coffre', secs: 75, rule: 'Tourne la molette et sens le bon cran. Arrête-toi dessus, trois fois par coffre.',
  how: 'Quand le bon chiffre passe, l\'aiguille sursaute, la ligne fait un grand pic et le téléphone vibre. Reviens dessus et ne bouge plus : il se verrouille. Trois points par chiffre, cinq de plus quand le coffre s\'ouvre, et un brouillage part chez un autre. Les coffres suivants ont plus de crans, et de faux sursauts, moitié moins forts.',
  art: Q(2, 2, 20, 'B') + O(12, 12, 7.4, 'W') + O(12, 12, 3, 'G') + L('M12 5.500V7.8', 'K', 1.5) + L('M18.5 12H16.2', 'K', 1.5) + L('M12 18.500V16.2', 'K', 1.5) + L('M5.5 12H7.8', 'K', 1.5) + L('M12 12L15 9', 'R', 1.8), demo: booth(Perceur, PerceurView, { seed: 7, from: .4, secs: 7, top: 24, zoom: .8, left: -12 }),
}, Perceur, PerceurView);
export { Perceur };
