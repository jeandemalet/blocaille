// Le perceur : une molette, un secret qu'on sent passer sous le doigt, deux coffres au choix et un gardien qui passe.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 157, SECS = 75, TAU = Math.PI * 2, CX = 50, CY = 92, R = 37, STAY = .5, OPEN = 1.15, WARN = 1.3, LOOK = 2.3, wrap = (d, n) => ((d + n / 2) % n + n) % n - n / 2, turnOf = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Les serrures : le nom, et ce qu'elles paient en plus. */
const LOCK = { net: ['Bien net', 0], grince: ['Qui grince', 0], sens: ['Un seul sens', 3], lourd: ['Molette lourde', 3] }, LOOT = [0, 0, 5, 10, 18];
class Perceur extends Play {
  constructor(seed) {
    super(seed, 7603); this.H = H; this.n = -1; this.v = 0; this.jolt = 0; this.near = 0; this.wave = []; this.push = 0; const d = rng(mix(seed, 911)), gold = 2 + d.int(2), kinds = []; this.deals = [];
    // Deux coffres à chaque fois : un petit vite ouvert, un gros bien rempli ; parfois l'un des deux est en or.
    for (let n = 0; n < 40; n++) { const one = (dig, rich) => { if (!kinds.length) kinds.push(...d.shuffle(['net', 'grince', 'sens', 'lourd'])); const k = n ? kinds.pop() : 'net', N = n ? d.pick(n < 3 ? [30, 36] : [36, 40, 48]) : 30, code = []; let last = 0; for (let i = 0; i < dig; i++) { let c, q = 0; do c = d.int(N); while (++q < 60 && (Math.abs(wrap(c - last, N)) < N * .17 || code.includes(c))); code.push(last = c); } return { k, N, code, way: code.map(() => d() < .5 ? 1 : -1), fake: k === 'grince' ? [] : Array.from({ length: Math.min(5, n) }, () => d.int(N)).filter(f => code.every(c => Math.abs(wrap(c - f, N)) > 1)), rich, pay: rich ? 32 : LOOT[dig] + LOCK[k][1], col: rich ? 3 : d.pick([1, 2, 5, 6, 7]) }; }, a = 2 + (d() < .4 ? 1 : 0), l = [one(a), one(n === gold || n === gold + 4 ? 4 : a + 1, n === gold || n === gold + 4)]; if (d() < .5) l.reverse(); while (l[0].col === l[1].col) l[0].col = d.pick([1, 2, 5, 6, 7]); this.deals.push(l); }
    this.guards = []; for (let t = d.range(15, 22); t < SECS - 5; t += d.range(17, 26)) this.guards.push(t); this.take(this.deals[0].find(b => b.code.length < 4));
  }
  /** Un coffre s'ouvre à la molette. */
  take(b) { this.n++; this.b = b; this.N = b.N; this.code = b.code; this.i = 0; this.v = 0; this.push = 0; this.still = 0; this.st = 'tourne'; this.from = this.t; this.dir = null; this.g0 = null; this.came = 0; }
  /** Le gardien : il prévient, puis il regarde ; rien ne doit tourner. */
  get eye() { return this.guards.find(g => this.t > g && this.t < g + WARN + LOOK); }
  get seen() { const g = this.eye; return g !== undefined && this.t > g + WARN; }
  recv() { const g = Math.max(this.t + .3, ...this.guards.filter(g => g < this.t + 5).map(g => g + WARN + LOOK + 1)); this.guards.push(g); this.guards.sort((a, b) => a - b); }
  down(x, y) { if (this.st === 'choix') { if (this.t > this.from + .25 && y > 40) this.pick(x < 50 ? 0 : 1); return; } this.g0 = Math.atan2(y - CY, x - CX); }
  pick(i) { this.ev.push(['sfx', 'pick', {}, 'click']); this.take(this.deals[this.n + 1][i]); }
  up() { this.g0 = null; }
  move(x, y) { if (this.g0 == null || this.st !== 'tourne') return; const a = Math.atan2(y - CY, x - CX), d = turnOf(a - this.g0); this.g0 = a; if (Math.hypot(x - CX, y - CY) > 6) { if (this.b.k === 'lourd') this.push += d * this.N / TAU; else this.turn(d * this.N / TAU); } }
  /** Tourner, cran après cran : le bon se sent nettement, les faux à moitié. */
  turn(d) {
    if (this.seen && !this.out) { this.slip = (this.slip ?? 0) + Math.abs(d); if (this.slip > .8) return this.caught(); }
    const a = Math.round(this.v), N = this.N, { fake, k: kind, way } = this.b; this.v += d; const b = Math.round(this.v), w = this.code[this.i]; this.near = kind === 'grince' ? Math.max(0, 1 - Math.abs(wrap(this.v - w, N)) / (N * .3)) : 0; if (a === b) return;
    const s = Math.sign(b - a); for (let k = a + s, q = 0; q < 40; k += s, q++) { const m = ((k % N) + N) % N; if (m === w && (kind !== 'sens' || s === way[this.i])) { this.jolt = 1; this.ev.push(['cran', 2]); } else if (m === w || fake.includes(m)) { this.jolt = Math.max(this.jolt, .5); this.ev.push(['cran', 1]); } else this.ev.push(['cran', 0, this.near]); if (k === b) break; } this.still = 0; this.came = s;
  }
  caught() { this.slip = 0; this.push = 0; this.g0 = null; this.stun = this.t + 1.3; this.combo = 0; if (this.i) this.i--; this.ev.push(['say', 'Pris !', 50, 62, 1], ['sfx', 'warn', { vol: .8 }, 'fall'], ['shake', 9]); }
  step(dt) {
    const t = this.t += dt; if (this.push) { const m = this.push * (1 - Math.exp(-dt * 4)); this.push = Math.abs(this.push) < .02 ? 0 : this.push - m; if (this.st === 'tourne') this.turn(m); } if (!this.seen) this.slip = 0; const g = this.eye; if (g !== undefined && g !== this.heard) { this.heard = g; this.ev.push(['say', 'Le gardien !', 50, 40], ['sfx', 'chien', { vol: .35, rate: .9 }, 'twice']); }
    this.jolt *= Math.exp(-dt * 13); if (t - (this.wt ?? -1) > 1 / 60) { this.wt = t; this.wave.push(this.jolt * Math.sin(t * 95) + this.near * Math.sin(t * 61) * .6); if (this.wave.length > 96) this.wave.shift(); }
    if (this.st === 'ouvre') { if (t - this.from > OPEN) { this.st = 'choix'; this.from = t; } return; } if (this.st !== 'tourne') return;
    const on = Math.round(wrap(this.v - this.code[this.i], this.N)) === 0 && (this.b.k !== 'sens' || this.came === this.b.way[this.i]); this.still = on ? this.still + dt : 0; if (this.still < STAY) return; this.v = this.code[this.i]; this.push = 0; this.i++; this.still = this.near = 0; this.came = 0; this.jolt = 1; this.add(2, 50, 34); this.ev.push(['note', 4 + this.i * 3, .8], ['ring', 5, CX, CY, 120], ['sfx', 'place', { vol: .7, rate: .7 }, 'heavy']); if (this.i < this.code.length) return;
    this.st = 'ouvre'; this.from = t; this.combo++; this.add(this.b.pay, 50, 80); this.ev.push(['sfx', this.b.rich ? 'win' : 'done', { vol: .7 }], ['send', 1], ['burst', 3, CX, CY, this.b.rich ? 40 : 22, 380, 9]);
  }
  auto(dt) {
    const { rb, lv, N, t } = this; if (this.st === 'choix') { if (t > this.from + 1.1 - lv * .5) { const l = this.deals[this.n + 1], big = l[0].code.length > l[1].code.length ? 0 : 1, left = SECS - t; this.pick(left < l[big].code.length * lerp(7, 4.4, lv) ? 1 - big : l[big].rich || rb() < .3 + lv * .4 ? big : 1 - big); } return; }
    if (this.st !== 'tourne') { this.dir = null; return; } const e = this.eye; if (e !== undefined) { if (e !== this.brave) { this.brave = e; this.dare = rb() < (1 - lv) * .3; } if (!this.dare && t > e + .5) return; if (this.dare && this.seen && t > e + WARN + .5) return; }
    const w = this.code[this.i], way = this.b.k === 'sens' ? this.b.way[this.i] : 0; if (this.dir === null || this.seek !== this.i) { this.seek = this.i; this.dir = way || (rb() < .5 ? 1 : -1); this.aim = null; this.wait = t + .25 + (1 - lv) * .5; } if (t < this.wait) return;
    if (this.aim !== null) { const d = wrap(this.aim - this.v, N); if (Math.abs(d) < .12) { if (this.aim === w && (!way || this.came === way)) return; this.aim = this.aim === w - way * 2 && way ? w : null; this.wait = t + .2; return; } this.turn(clamp(d, -7 * dt, 7 * dt)); return; }
    const was = Math.round(this.v), v = lerp(9, 17, lv) * (this.b.k === 'lourd' ? .75 : 1); this.turn(this.dir * v * dt); const at = Math.round(this.v), m = ((at % N) + N) % N; if (at === was) return; if (m === w && rb() < .42 + lv * .5) { this.aim = way ? w - way * 2 : w; this.wait = t + .12 + (1 - lv) * .22; this.v += this.dir * (.4 + rb() * 1.6); } else if (this.b.fake.includes(m) && rb() < .5 - lv * .42) { this.aim = m; this.wait = t + .15; }
  }
  look() { const n = this.code.length, e = this.eye !== undefined ? [80, 18, 12, 9] : []; if (this.st === 'choix') return [26, 95, 20, this.deals[this.n + 1][0].col, 74, 95, 20, this.deals[this.n + 1][1].col, ...e]; const l = [CX, CY, 34, 0]; for (let i = 0; i < n; i++) l.push(CX + (i - (n - 1) / 2) * 23, 14, 8, i < this.i || this.st === 'ouvre' ? this.b.col : 0); const a = -Math.PI / 2 - this.v / this.N * TAU; l.push(CX + Math.cos(a) * 25, CY + Math.sin(a) * 25, 5, 3, ...e); return l; }
}
/** L'image d'une serrure : un cran, une corde qui vibre, une flèche, un poids. */
const mark = (c, k, x, y, z, col) => {
  c.save(); c.translate(x, y); c.scale(z, z); c.strokeStyle = c.fillStyle = col; c.lineWidth = 1.7; c.lineCap = c.lineJoin = 'round';
  if (k === 'net') { c.beginPath(); c.moveTo(-6, 2); c.lineTo(-2, 2); c.lineTo(0, -5); c.lineTo(2, 5); c.lineTo(3, 2); c.lineTo(6, 2); c.stroke(); } else if (k === 'grince') { c.beginPath(); [0, 1, -2, 3, -4.4, 6].forEach((y, i) => c.lineTo(-6.4 + i * 2.6, y)); c.stroke(); }
  else if (k === 'sens') { c.beginPath(); c.arc(0, 1, 4.6, -2.7, 1); c.stroke(); c.beginPath(); c.moveTo(5.6, 6.2); c.lineTo(-1.2, 6.4); c.lineTo(3.2, .8); c.fill(); } else { c.beginPath(); c.roundRect(-5, -1.6, 10, 7, 1.4); c.fill(); c.beginPath(); c.arc(0, -2.6, 2.4, 3.1, 6.3); c.stroke(); } c.restore();
};
class PerceurView extends Stand {
  ev([k, n, near = 0]) { if (k !== 'cran') return; const g = this.g, now = performance.now(); if (n === 2) { g.sfx('place', { vol: .8, rate: .55 }); g.buzz('heavy'); } else if (n === 1) { g.sfx('place', { vol: .3, rate: .9 }); g.buzz('click'); } else if (now - (this.tk ?? 0) > 38) { this.tk = now; g.sfx('tap', { vol: .16 + near * .4, rate: 1.7 + near * .9 }); g.buzz('tick'); } }
  /** Le couloir : deux portes, ce qu'il y a dedans et comment elles s'ouvrent. */
  hall(c, s) {
    const l = s.deals[s.n + 1], u = ease.back(clamp((s.t - s.from) / .3, 0, 1)); text(c, 'Lequel ?', 50, 15, 10, T.ink, { w: 800 });
    l.forEach((b, i) => {
      const x = 3 + i * 48, k = COL[b.col], ink = b.col === 3 ? '#16181D' : '#fff', n = b.code.length; c.save(); c.translate(x + 23, 95); c.scale(u, u); c.translate(-23, -49); box(c, 0, 0, 46, 99, 6, shade(k, -.3)); box(c, 0, 0, 46, 96, 6, k); box(c, 3.5, 3.5, 39, 88, 4, shade(k, T.dark ? -.16 : .13));
      dot(c, 23, 26, 15, shade(k, -.36)); dot(c, 23, 25, 15, T.dark ? '#3A4150' : '#C3C9D3'); dot(c, 23, 25, 6, T.dark ? '#4C5566' : '#E9ECF1'); for (let j = 0; j < 12; j++) { const a = j / 12 * TAU; line(c, T.ink, .8, [23 + Math.cos(a) * 13, 25 + Math.sin(a) * 13], [23 + Math.cos(a) * 10.6, 25 + Math.sin(a) * 10.6]); }
      for (let j = 0; j < n; j++) box(c, 23 + (j - n / 2) * 9 + .75, 47, 7.5, 8.5, 2, b.col === 3 ? '#16181D' : '#fff'); mark(c, b.k, 23, 65, 1, ink); text(c, LOCK[b.k][0], 23, 76, 5, ink, { w: 700, max: 38 }); c.fillStyle = ink; text(c, '+' + (b.pay + n * 2), 23, 86, 10, ink, { w: 800 }); c.restore();
    });
  }
  guard(c, s) {
    const g = s.eye; if (g === undefined) return; const u = s.t - g, on = u > WARN, k = clamp((u - WARN) / LOOK, 0, 1), x = on ? 9 + k * 100 : -8 + clamp(u / WARN, 0, 1) * 17, y = 33 - Math.abs(Math.sin(s.t * 8)) * 1.6;
    if (on) { c.globalAlpha = .3; dot(c, x + 6, 92, 30, COL[3]); c.globalAlpha = 1; } box(c, x - 6, y - 5, 12, 14, 3, '#16181D'); box(c, x - 6, y - 5, 12, 12.6, 3, T.dark ? '#59606E' : '#3A3F49'); box(c, x - 7, y - 8, 14, 4, 1.6, COL[2]); eyes(c, x + 1.4, y, 2.1, 1, on ? 1 : 0, !on && u < .5);
  }
  world(c, s, t) {
    const dark = T.dark, b = s.b, k = COL[b.col], steel = dark ? '#3A4150' : '#C3C9D3', edge = dark ? '#2A303B' : '#A9B1BE', ink = dark ? '#F1F3F6' : '#16181D', q = s.st === 'ouvre' ? clamp((s.t - s.from) / .45, 0, 1) : 0, shut = 1 - ease.io(q) * .93, n = s.code.length; if (s.st === 'choix') { this.hall(c, s); this.guard(c, s); return; }
    // Dans le coffre
    box(c, 3, 46, 94, 98, 7, dark ? '#0E1014' : '#4A515E'); if (q) { for (let i = 0; i < 15; i++) { const x = 20 + i % 5 * 15 + (i / 5 | 0) % 2 * 5, y = 136 - (i / 5 | 0) * 8, u = clamp(q * 2 - i * .04, 0, 1); c.fillStyle = shade(COL[3], -.25); c.beginPath(); c.ellipse(x, y + 1.6, 8 * u, 3.6 * u, 0, 0, 7); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.ellipse(x, y, 8 * u, 3.6 * u, 0, 0, 7); c.fill(); } }
    // La porte et sa molette
    c.save(); c.translate(3, 0); c.scale(shut, 1); c.translate(-3, 0); box(c, 3, 46, 94, 98, 7, shade(k, -.3)); box(c, 3, 46, 94, 95, 7, k); box(c, 7, 50, 86, 87, 5, shade(k, dark ? -.16 : .13)); for (const [x, y] of [[12, 55], [88, 55]]) dot(c, x, y, 1.7, shade(k, -.3)); const lit = clamp(s.still / STAY, 0, 1), N = s.N, a0 = -Math.PI / 2 - s.v / N * TAU, on = b.col === 3 ? '#16181D' : '#fff'; mark(c, b.k, 14.5, 128, .9, on); text(c, '+' + b.pay, 91, 129, 7.5, on, { w: 800, al: 'right' });
    dot(c, CX, CY + 1.8, R + 2.4, shade(k, -.36)); dot(c, CX, CY, R + 2.4, edge); if (lit > .05 && s.st === 'tourne') { c.strokeStyle = '#8DB52B'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(CX, CY, R + 1, -Math.PI / 2, -Math.PI / 2 + TAU * lit); c.stroke(); } dot(c, CX, CY, R - .8, steel); for (let i = 0; i < N; i++) { const a = a0 + i / N * TAU, big = i % 5 === 0, x = Math.cos(a), y = Math.sin(a); line(c, ink, big ? .95 : .5, [CX + x * (R - 2.6), CY + y * (R - 2.6)], [CX + x * (R - (big ? 7 : 5)), CY + y * (R - (big ? 7 : 5))]); if (i % 10 === 0) { c.save(); c.translate(CX + x * (R - 11.5), CY + y * (R - 11.5)); c.rotate(a + Math.PI / 2); text(c, i, 0, 0, 5.4, ink, { w: 700 }); c.restore(); } }
    if (b.k === 'sens' && s.st === 'tourne') { const w = b.way[s.i], a = -Math.PI / 2 - w * .9, z = -Math.PI / 2 + w * .9; c.save(); c.translate(CX, CY); c.scale(-1, 1); c.strokeStyle = c.fillStyle = COL[1]; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 19.4, a, z, w < 0); c.stroke(); c.rotate(z); c.translate(19.4, 0); c.scale(1, w); c.beginPath(); c.moveTo(-3.8, -.6); c.lineTo(3.8, -.6); c.lineTo(0, 6); c.fill(); c.restore(); }
    dot(c, CX, CY + 1, 16, edge); dot(c, CX, CY, 15.4, dark ? '#4C5566' : '#E9ECF1'); for (let i = 0; i < 12; i++) { const a = a0 + i / 12 * TAU; line(c, edge, 1.3, [CX + Math.cos(a) * 13, CY + Math.sin(a) * 13], [CX + Math.cos(a) * 15, CY + Math.sin(a) * 15]); } text(c, ((Math.round(s.v) % N) + N) % N, CX, CY + .6, 13, ink, { w: 800 }); const j = s.jolt * Math.sin(s.t * 90) * 1.8 + s.near * Math.sin(s.t * 60) * .7; c.fillStyle = b.col === 1 ? '#fff' : COL[1]; c.beginPath(); c.moveTo(CX - 3.4 + j, CY - R - 7); c.lineTo(CX + 3.4 + j, CY - R - 7); c.lineTo(CX + j * 1.6, CY - R + 1.4); c.fill(); c.restore();
    // Ce qu'on entend dans le stéthoscope, et les chiffres trouvés
    box(c, 3, 27, 94, 16, 4, T.cell); c.save(); c.beginPath(); c.rect(3, 27, 94, 16); c.clip(); c.strokeStyle = ink; c.lineWidth = 1; c.lineJoin = 'round'; c.beginPath(); s.wave.forEach((v, i) => c.lineTo(97 - (s.wave.length - 1 - i), 35 - v * 7)); c.stroke(); c.restore();
    for (let i = 0; i < n; i++) { const got = i < s.i || s.st === 'ouvre', x = CX + (i - (n - 1) / 2) * 23; box(c, x - 10, 5, 20, 18, 4, got ? COL[SLOT[this.g.id]] : T.cell); if (got) text(c, s.code[i], x, 14.6, 10, SLOT[this.g.id] === 3 || SLOT[this.g.id] === 4 ? '#16181D' : '#fff', { w: 800 }); else if (i === s.i) { c.strokeStyle = COL[SLOT[this.g.id]]; c.lineWidth = 1.2; c.beginPath(); c.roundRect(x - 9.4, 5.6, 18.8, 16.8, 3.6); c.stroke(); } }
    this.guard(c, s);
  }
  after(c, t) { const g = this.g, s = this.s, say = !g.live() ? 0 : s.eye !== undefined && s.st === 'tourne' ? (s.seen ? 'Ne tourne plus !' : 'Arrête-toi !') : t > .2 && t < 9 && !s.n && !s.i ? (s.still > .1 ? 'Ne bouge plus' : 'Tourne, et arrête-toi où ça tressaute') : 0; if (say) text(c, say, g.W / 2, this.F.y + 151 * this.u, Math.min(18, 5 * this.u), T.ink, { w: 700, max: 88 * this.u }); }
}
export const perceur = stand({
  id: 'perceur', name: 'Perceur de coffre', secs: SECS, rule: 'Tourne la molette, arrête-toi où ça sursaute. Et plus un geste quand le gardien passe !',
  how: 'Quand le bon chiffre passe, l\'aiguille sursaute, la ligne fait un grand pic et le téléphone vibre : reviens dessus et ne bouge plus. Ensuite, choisis toujours entre deux coffres : le petit s\'ouvre vite, le gros paie bien mieux, et parfois l\'un est en or. Certains grincent de plus en plus fort près du chiffre, d\'autres ne s\'arrêtent que dans le sens de la flèche, ou ont une molette lourde qui glisse. Les faux sursauts sont moitié moins forts. Chaque coffre ouvert envoie le gardien chez un autre : s\'il te voit tourner, tu perds ton dernier chiffre.',
  art: Q(2, 2, 20, 'B') + O(12, 12, 7.4, 'W') + O(12, 12, 3, 'G') + L('M12 5.500V7.8', 'K', 1.5) + L('M18.5 12H16.2', 'K', 1.5) + L('M12 18.500V16.2', 'K', 1.5) + L('M5.5 12H7.8', 'K', 1.5) + L('M12 12L15 9', 'R', 1.8), demo: booth(Perceur, PerceurView, { seed: 7, from: .4, secs: 9, top: 24, zoom: .8, left: -12 }),
}, Perceur, PerceurView);
export { Perceur };
