// L'un ou l'autre : fromage ou village, pâtes ou compositeur. On envoie chaque carte d'un côté, vite.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, text, rrect } from '../core/stand.js';
import { ease, sac } from '../core/util.js';
import { q as Q, l as L } from '../core/art.js';
import { PAIRES } from '../core/paires.js';

const H = 150, N = 12, ROUNDS = 7, SPAN = 15, BOX = 114, CY = 70, SIDE = [2, 7];
/** Le temps d'un message, puis les cartes : douze par thème au plus, quinze secondes par thème au plus. */
class Tri extends Play {
  constructor(seed) {
    super(seed, 9127); this.H = H; const { r } = this; this.themes = sac(seed, PAIRES, ROUNDS).map(p => { const a = r.shuffle([...p.l]), b = r.shuffle([...p.r]), n = 4 + r.int(5), side = r.shuffle(Array.from({ length: N }, (_, i) => +(i < n))); return { ...p, cards: side.map(s => ({ w: (s ? b : a).pop(), s })) }; });
    this.k = -1; this.fly = []; this.turn(); }
  get th() { return this.themes[this.k % ROUNDS]; }
  get card() { return this.i < N ? this.th.cards[this.i] : null; }
  /** Les bacs peuvent être échangés par un adversaire, jusqu'au thème suivant. */
  get flip() { return this.sw > 0; }
  turn() { this.k++; this.i = 0; this.from = this.t; this.sw = 0; this.dx = 0; this.go = this.t + (this.k ? .9 : .2); if (this.k) this.ev.push(['sfx', 'flag', { vol: .5 }]); }
  recv() { if (this.flip) return; this.sw = this.t + .001; this.ev.push(['say', 'Les bacs s\'échangent', 50, 52], ['shake', 6]); }
  down(x, y, id) { if (this.pen !== undefined || this.t < this.go || !this.card) return; this.pen = id; this.x0 = x; this.y0 = y; this.d0 = this.t; }
  move(x, y, id) { if (this.pen === id) this.dx = clamp(x - this.x0, -60, 60); }
  up(x, y, id, off) { if (this.pen !== id && !off) return; const d = this.dx, tap = Math.abs(d) < 4 && this.t - this.d0 < .35 && !off; this.pen = undefined; if (off) { this.dx = 0; return; } if (Math.abs(d) > 11) this.send(+(d > 0)); else if (tap) this.send(+(x > 50)); else this.dx = 0; }
  /** Range la carte à gauche ou à droite de l'écran. */
  send(right) {
    const c = this.card; if (!c || this.out || this.t < this.go) return; const s = this.flip ? 1 - right : right, ok = s === c.s, X = right ? 74 : 26; this.fly.push({ w: c.w, x: 50 + this.dx, to: X, t: this.t, ok, right }); this.i++; this.dx = 0; this.hit = this.t; this.hs = right;
    if (ok) { this.combo++; const v = this.combo > 9 ? 3 : this.combo > 4 ? 2 : 1; this.add(v, X, BOX - 6); this.ev.push(['note', Math.min(16, 2 + this.combo), .6]); if (this.combo % 8 === 0) this.ev.push(['send', 1], ['say', `${this.combo} d'affilée`, 50, 40], ['ring', COL[3], 50, CY]); }
    else { this.ev.push(['say', `${c.w} : ${(c.s ? this.th.b : this.th.a).toLowerCase()}`, 50, 44]); this.combo = 0; this.stop = this.t + 1.25; this.go = this.t + 1.25; this.ev.push(['sfx', 'bad', { vol: .7 }, 'twice'], ['shake', 6]); }
  }
  step(dt) { this.t += dt; this.fly = this.fly.filter(f => this.t - f.t < .4); if (this.i >= N && this.t > this.go + .35 && !this.fly.length || this.t > this.from + SPAN && this.pen === undefined && this.t > this.go) this.turn(); }
  auto() { const { t, lv, rb } = this, c = this.card; if (!c || t < this.go) { this.at = null; return; } if (this.seen !== c) { this.seen = c; this.at = t + lerp(1.9, .75, lv) * (.7 + rb() * .6); this.ans = rb() < lerp(.68, .96, lv) ? c.s : 1 - c.s; } if (this.at === null) this.at = t + .3; const right = this.flip ? 1 - this.ans : this.ans; if (this.at - t < .22) this.dx = (right ? 1 : -1) * 34 * (1 - (this.at - t) / .22); if (t > this.at) this.send(right); }
  look() { const c = this.card; return [26, 128, 17, SIDE[+this.flip], 74, 128, 17, SIDE[+!this.flip], ...c ? [50 + this.dx, CY, 19, 0] : []]; }
}
const fit = (c, s, x, y, z, col, w, o = {}) => text(c, s, x, y, z, col, { w: 800, max: w, ...o });
class TriView extends Stand {
  world(c, s) {
    const t = s.t, th = s.th, D = T.dark, age = t - s.from, u = ease.back(clamp(age / .35, 0, 1)); c.fillStyle = T.cell; c.fillRect(0, 0, 100, H); box(c, 0, 0, 100, 24, 0, T.panel);
    c.save(); c.translate(50, 11.5); c.scale(.6 + .4 * u, .6 + .4 * u); fit(c, th.q, 0, 0, 8, T.ink, 92); c.restore(); for (let i = 0; i < N; i++) box(c, 50 + (i - N / 2) * 4.6 + .6, 19, 3.4, 1.8, .9, i < s.i ? T.ink : T.cell); 
    // Les deux bacs, et l'échange quand un adversaire s'en mêle
    const sw = s.flip ? ease.io(clamp((t - s.sw) / .5, 0, 1)) : 0; for (const k of s.flip && sw > .5 ? [1, 0] : [0, 1]) { const at = k ? 1 - sw : sw, x = lerp(4, 52, at), up = Math.sin(sw * Math.PI) * (k ? -7 : 7), on = s.hit && t - s.hit < .25 && s.hs === Math.round(at), lean = s.dx * (at > .5 ? 1 : -1) > 11 ? 1 : 0, q = 1 + (on ? .05 : 0) + lean * .03, col = SIDE[k]; c.save(); c.translate(x + 22, BOX + 16 + up); c.scale(q, q); box(c, -22, -16, 44, 32, 5, COL[col]); box(c, -18, -16, 36, 3.4, 1.7, 'rgb(0 0 0 / .22)'); fit(c, k ? th.b : th.a, 0, 2, 8, '#fff', 38); c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.lineCap = c.lineJoin = 'round'; const d = at > .5 ? 1 : -1; c.globalAlpha = .75; c.beginPath(); c.moveTo(-4 * d, 10.5); c.lineTo(4 * d, 10.5); c.moveTo(1 * d, 7.7); c.lineTo(4 * d, 10.5); c.lineTo(1 * d, 13.3); c.stroke(); c.globalAlpha = 1; c.restore(); }
    const card = (w, x, y, z, a, f = 1) => { c.save(); c.globalAlpha = f; c.translate(x, y); c.rotate(a); c.scale(z, z); rrect(c, -37, -22, 74, 46, 6); c.fillStyle = D ? 'rgb(0 0 0 / .35)' : 'rgb(20 24 34 / .12)'; c.fill(); rrect(c, -37, -24, 74, 46, 6); c.fillStyle = T.panel; c.fill(); if (w) fit(c, w, 0, -.5, 12, T.ink, 66); c.restore(); };
    const go = clamp((t - s.go) / .22, 0, 1), rest = N - s.i; for (let i = Math.min(2, rest - 1); i > 0; i--) card('', 50, CY + i * 4.4 - 2, 1 - i * .06, 0, .75); const cd = s.card; if (cd && t >= s.go) { const p = s.hit ? ease.out(clamp((t - Math.max(s.hit, s.go)) / .16, 0, 1)) : go, lean = clamp(Math.abs(s.dx) / 11, 0, 1); card(cd.w, 50 + s.dx, CY + Math.abs(s.dx) * .06, .94 + .06 * p, s.dx * .007); if (lean > .2) { const k = s.dx > 0 ? 1 : 0, col = COL[SIDE[s.flip ? 1 - k : k]]; c.globalAlpha = lean; c.strokeStyle = col; c.lineWidth = 2; c.save(); c.translate(50 + s.dx, CY + Math.abs(s.dx) * .06); c.rotate(s.dx * .007); rrect(c, -36, -23, 72, 44, 5); c.stroke(); c.restore(); c.globalAlpha = 1; } } else if (cd && s.k) card('', 50, CY, .94, 0);
    for (const f of s.fly) { const k = ease.io(clamp((t - f.t) / .36, 0, 1)); card(f.w, lerp(f.x, f.to, k), lerp(CY, BOX + 8, k), 1 - k * .72, (f.right ? 1 : -1) * k * .5, 1 - k * .5); }
    if (s.combo > 2) { box(c, 82, 28, 14, 10, 3, s.combo > 9 ? COL[1] : s.combo > 4 ? COL[3] : T.panel); fit(c, String(s.combo), 89, 33.4, 6.6, s.combo > 9 ? '#fff' : s.combo > 4 ? '#16181D' : T.ink, 12); }
  }
  key(e) { if (e.key === 'ArrowLeft') this.s.send(0); else if (e.key === 'ArrowRight') this.s.send(1); }
  after(c, t) { const g = this.g; if (g.live() && t > .4 && t < 9 && !this.s.fly.length && !this.s.i && !this.s.k) text(c, 'Glisse la carte à gauche ou à droite', g.W / 2, this.F.y + this.F.h * .275, 16, T.sub, { w: 700, max: g.W - 40 }); }
}
export const tri = stand({
  id: 'tri', name: 'L\'un ou l\'autre', cat: 'culture', secs: 75, trio: true, rule: 'Fromage ou village ? Envoie chaque carte du bon côté, le plus vite possible.',
  how: 'Un thème, deux bacs, douze cartes : glisse chaque carte à gauche ou à droite, ou touche le bon côté. Une erreur te bloque un instant. À partir de cinq bonnes réponses d\'affilée, chaque carte vaut deux points, puis trois à partir de dix. Huit d\'affilée, et les bacs d\'un autre joueur s\'échangent. Les thèmes changent à chaque partie.',
  art: Q(1.5, 14, 9.5, 'B', 2) + Q(13, 14, 9.5, 'O', 2) + Q(7.5, 1.5, 9, 'K', 2) + L('M5.5 6.5L3 9L5.5 11.5M3 9H6M18.5 6.5L21 9L18.5 11.5M21 9H18', 'R', 1.8),
  demo: booth(Tri, TriView, { seed: 512, from: .6, secs: 9, top: 0, zoom: .667, left: -25 }),
}, Tri, TriView);
export { Tri };
