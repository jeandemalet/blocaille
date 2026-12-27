// Les engrenages : on tourne avec la roue, on touche pour sauter tout droit sur la suivante. Toujours plus haut.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const TAU = Math.PI * 2, H = 150, FEET = 4.2, FLY = 185, LOW = 108, LASTS = 10, PARTS = ['petites', 'glisse', 'rouille', 'pics', 'geante', 'satellite'], HUE = { petites: 5, glisse: 6, rouille: 8, pics: 1, geante: 2, satellite: 4 }, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
class Engrenages extends Play {
  constructor(seed) {
    super(seed, 7821); this.H = H; const { r } = this, G = this.G = [{ x: 50, y: 0, r: 13, w: 1.3, k: '', col: 7 }]; this.C = []; let bag = [], side = r() < .5 ? -1 : 1;
    // La tour : des étages de quatre roues, chacun avec son caractère, et une roue dorée à l'écart de temps en temps
    for (let n = 0; G.length < 130; n++) {
      if (!bag.length) bag = r.shuffle([...PARTS]); const k = n ? bag.pop() : '', hard = Math.min(1, n / 9);
      for (let i = 0; i < 4; i++) { const p = G.findLast(g => !g.or), [u, v, z, q, s] = [r(), r(), r(), r(), r()], R = k === 'petites' ? lerp(6.5, 8.5, u) : k === 'geante' ? lerp(16, 19, u) : lerp(13 - hard * 2, 9.5 - hard, u), d = lerp(30, 38 + hard * 5, v) + (R + p.r - 22) * .55; side = z < .72 ? -side : side; const x = clamp(p.x + side * d * lerp(.42, .82, q), 21, 79), dx = Math.abs(x - p.x), y = p.y - Math.sqrt(Math.max(260, d * d - dx * dx)), g = { x, y, r: R, w: (s < .5 ? -1 : 1) * (k === 'pics' ? i % 2 ? 2 : 1.22 : lerp(1.35, 2, u)) * (1 + hard * .35) * (k === 'petites' ? 1.35 : k === 'geante' ? .7 : 1), k, col: k ? HUE[k] : 7, ph: s * TAU }; G.push(g); if (k === 'geante') for (let j = 0; j < 5; j++) this.C.push({ g: G.length - 1, a: j * TAU / 5 + u }); else if (s > .45) this.C.push({ x: (p.x + x) / 2, y: (p.y + y) / 2 }); } // les roues à pics alternent lente et rapide : jamais deux au même pas
      if (n) { const p = G.at(-2), e = G.at(-1), x = (p.x + e.x) / 2 < 50 ? 100 - 13 : 13, y = (p.y + e.y) / 2 - 4; if (r() < .7 && [p, e].every(o => Math.hypot(o.x - x, o.y - y) > o.r + 15)) G.push({ x, y, r: 6.5, w: 2.6, k: '', or: true, col: 3, ph: 0 }); }
    }
    this.i = 0; this.top = 0; this.a = -Math.PI / 2; this.f = null; this.y = 0; this.since = 0; this.wait = .5; this.fast = -9; this.skew = 0; this.ate = new Set(); this.trail = []; this.landed = -9;
  }
  /** Le centre d'une roue : certaines glissent, d'autres tournent autour de leur place. */
  at(j, t = this.t) { const g = this.G[j]; if (g.k === 'glisse' && !g.or) { const m = Math.min(12, g.x - g.r - 4, 96 - g.r - g.x); return [g.x + Math.sin(t * 1.1 + g.ph) * Math.max(3, m), g.y]; } if (g.k === 'satellite' && !g.or) return [g.x + Math.cos(t * 1.5 + g.ph) * 6, g.y + Math.sin(t * 1.5 + g.ph) * 6]; return [g.x, g.y]; }
  get rush() { return this.t < this.fast ? 1.9 : 1; }
  /** Les pics couvrent un tiers de la roue, et tournent avec elle. */
  spin(j) { return this.G[j].rot ?? 0; }
  spiky(j, a) { const g = this.G[j]; return g.k === 'pics' && !g.or && Math.abs(turn(a - this.spin(j) - g.ph)) < .85; }
  get pos() { if (this.f) return [this.f.x, this.f.y]; const [x, y] = this.at(this.i), R = this.G[this.i].r + FEET; return [x + Math.cos(this.a) * R, y + Math.sin(this.a) * R]; }
  recv() { this.fast = this.t + 5; this.ev.push(['say', 'Ça s\'emballe !', 50, 34, 1]); }
  down() { if (this.f || this.out) return; const [x, y] = this.pos; this.f = { x, y, vx: Math.cos(this.a) * FLY, vy: Math.sin(this.a) * FLY, from: this.i, n: 0, t: this.t }; this.ev.push(['sfx', 'swish', { vol: .4, rate: 1.3 }, 'click']); }
  lose(what) { this.f = null; this.trail = []; this.hot = 0; this.since = this.t; const g = this.G[this.i]; if (g.gone) g.gone = 0; this.born = this.t; if (what) this.ev.push(['sfx', 'hit', { vol: .5 }]); this.hurt(.75); this.a = -Math.PI / 2 + (this.G[this.i].w > 0 ? -1.4 : 1.4); }
  step(dt) {
    const t = this.t += dt; if (t > 60 - LASTS && !this.fin) { this.fin = true; this.ev.push(['say', 'Tout compte double', 50, 40, 1], ['sfx', 'go', { vol: .5 }]); }
    for (let j = Math.max(0, this.i - 4); j < this.i + 14 && j < this.G.length; j++) { const g = this.G[j]; g.rot = (g.rot ?? 0) + g.w * this.rush * dt; }
    const c = -this.at(this.i)[1]; this.y = lerp(this.y, c, 1 - Math.exp(-dt * 6)); this.trail = this.trail.filter(p => t - p[2] < .22);
    if (!this.f) { if (this.out) return; const g = this.G[this.i]; this.a += g.w * this.rush * dt; this.bite(...this.pos); if (g.k === 'rouille' && !g.or && t - this.since > 2.3) { g.gone = t; this.ev.push(['burst', 8, 50, LOW, 14, 260, 9], ['sfx', 'crash', { vol: .5 }]); this.i = Math.max(0, this.i - 1); this.lose(); } return; }
    const f = this.f; f.x += f.vx * dt; f.y += f.vy * dt; this.trail.push([f.x, f.y, t]); if (f.x < FEET && f.vx < 0 || f.x > 100 - FEET && f.vx > 0) { f.vx = -f.vx; f.n++; this.ev.push(['sfx', 'tap', { vol: .5, rate: 1.4 }, 'tick']); } this.bite(f.x, f.y);
    if (f.n > 3 || f.y + this.y > 48 || f.y + this.y < -LOW - 25) return this.lose(true);
    for (let j = Math.max(0, f.from - 4); j < f.from + 9 && j < this.G.length; j++) { const g = this.G[j]; if (j === f.from && !f.n || g.gone && t - g.gone < 3) continue; const [x, y] = this.at(j); if (Math.hypot(f.x - x, f.y - y) > g.r + FEET) continue; const a = Math.atan2(f.y - y, f.x - x); if (this.spiky(j, a)) { this.ev.push(['burst', 1, f.x, f.y + this.y + LOW, 12, 280, 8]); return this.lose(true); } return this.land(j, a, f.n); }
  }
  bite(x, y) { this.C.forEach((o, i) => { if (this.ate.has(i)) return; const [X, Y] = this.coin(o); if (Math.abs(Y - y) < 6 && Math.hypot(X - x, Y - y) < 6) { this.ate.add(i); this.gain(1, X, Y); this.ev.push(['note', 9 + this.ate.size % 4, .5]); } }); }
  coin(o) { if (o.g === undefined) return [o.x, o.y]; const g = this.G[o.g], [x, y] = this.at(o.g), a = o.a; return [x + Math.cos(a) * (g.r + FEET), y + Math.sin(a) * (g.r + FEET)]; }
  gain(v, x, y) { this.add(v * (this.t > 60 - LASTS ? 2 : 1), x, y + this.y + LOW - 9); }
  /** Une roue atteinte : des points si elle est plus haute que toutes les autres. */
  land(j, a, n) {
    const t = this.t, g = this.G[j], [x, y] = this.at(j), main = this.G.slice(this.top + 1, j).filter(o => !o.or).length; this.f = null; this.i = j; this.a = a; const quick = t - this.since < 1.8; this.since = this.landed = t; if (g.k === 'rouille') this.ev.push(['sfx', 'dig', { vol: .5 }]);
    if (j <= this.top && !g.or) { this.hot = 0; this.ev.push(['sfx', 'place', { vol: .5 }]); return; } if (g.used) return; g.used = true; this.top = Math.max(this.top, j); const v = (g.or ? 5 : 1) + main * 2 + (n ? 1 : 0); this.hot = quick ? (this.hot ?? 0) + 1 : 1; this.gain(v, x, y); this.ev.push(['note', Math.min(16, 2 + this.hot), .8], ['sfx', g.or ? 'done' : 'place', { vol: .6 }, g.or || main ? 'twice' : 'click']);
    const Y = y + this.y + LOW; if (this.hot % 5 === 0) this.ev.push(['send', 1], ['say', `${this.hot} d'affilée`, 50, 60, 7]); else if (main) this.ev.push(['say', main > 1 ? `${main} roues sautées` : 'Roue sautée', 50, 60]); else if (n) this.ev.push(['say', 'Par le mur', 50, 60]); if (g.or) this.ev.push(['burst', 3, x, Y, 18, 320, 9]);
  }
  /** Où mène un saut à l'angle a : la roue touchée, ou -1. */
  ray(a) { const { i } = this, [x0, y0] = this.at(i), R = this.G[i].r + FEET; let x = x0 + Math.cos(a) * R, y = y0 + Math.sin(a) * R, vx = Math.cos(a) * 3, vy = Math.sin(a) * 3; for (let k = 0; k < 26; k++) { x += vx; y += vy; if (x < FEET || x > 100 - FEET) return -1; const T1 = this.t + k * 3 / FLY; for (let j = Math.max(0, i - 2); j < i + 6 && j < this.G.length; j++) { if (j === i) continue; const [X, Y] = this.at(j, T1), g = this.G[j]; if (Math.hypot(x - X, y - Y) < g.r + FEET) return this.spiky(j, Math.atan2(y - Y, x - X) - g.w * k * 3 / FLY) ? -1 : j; } } return -1; }
  auto() {
    const { t, rb, lv } = this; if (this.f || t < this.wait) return; if (this.pick !== this.since) { this.pick = this.since; this.wait = t + .12 + (1 - lv) * (.2 + .8 * rb()); this.slip = (rb() + rb() - 1) * lerp(.8, .2, lv); this.greedy = rb() < .2 + lv * .5; return; } this.wait = t + .016;
    const a = this.a + this.slip, m = .1, j = this.ray(a); if (j < 0 || j < this.i && !(this.G[j].or && !this.G[j].used) && t - this.since < (this.G[this.i].or ? .5 : 3)) return; const big = this.greedy && t - this.since < .9 && !(this.G[j].or || j - this.i > 1); if (big && [-.5, -.3, .3, .5, .8, 1.1].some(d => { const q = this.ray(this.a + d); return q > j; })) return; if (this.ray(a - m) === j && this.ray(a + m) === j) this.down();
  }
  look() { const l = []; for (let j = Math.max(0, this.i - 3); j < this.i + 9 && j < this.G.length; j++) { const [x, y] = this.at(j), Y = y + this.y + LOW; if (Y > -10 && Y < H + 10) l.push(x, Y, this.G[j].r, this.G[j].col); } const [x, y] = this.pos; l.push(x, y + this.y + LOW, 5, 0, this.y, -999, 0, 8); return l; }
}
/** Une roue dentée. */
const roue = (c, x, y, g, rot, col, late, t) => {
  const n = Math.max(8, Math.round(g.r * .95)), D = T.dark, k = shade(COL[col], D ? -.1 : 0), e = shade(COL[col], -.32), sh = late > 0 ? Math.sin(t * 70) * late * .8 : 0; c.save(); c.translate(x + sh, y); c.rotate(rot); for (let p = 0; p < 2; p++) { c.fillStyle = p ? k : e; c.save(); if (!p) { c.rotate(-rot); c.translate(0, 1.1); c.rotate(rot); } for (let i = 0; i < n; i++) { c.save(); c.rotate(i * TAU / n); const w = g.r * 2.6 / n; c.beginPath(); c.moveTo(g.r - 2.2, -w); c.lineTo(g.r + 1, -w * .55); c.lineTo(g.r + 1, w * .55); c.lineTo(g.r - 2.2, w); c.fill(); c.restore(); } c.beginPath(); c.arc(0, 0, g.r - 1.6, 0, 7); c.fill(); c.restore(); }
  if (g.r > 9) for (let i = 0; i < 5; i++) { const a = i * TAU / 5; dot(c, Math.cos(a) * g.r * .52, Math.sin(a) * g.r * .52, g.r * .15, e); } dot(c, 0, 0, g.r * .24, e); dot(c, 0, 0, g.r * .12, D ? '#16181D' : '#F6F7F9');
  if (g.k === 'pics' && !g.or) for (let i = 0; i < 5; i++) { c.save(); c.rotate(g.ph - .68 + i * .34); c.fillStyle = T.ink; c.beginPath(); c.moveTo(g.r - .4, -1.8); c.lineTo(g.r + 5, 0); c.lineTo(g.r - .4, 1.8); c.fill(); c.restore(); }
  if (g.k === 'rouille' && !g.or) for (const [a, b] of [[.4, .9], [2.3, 2.7], [4.4, 5]]) line(c, '#3B2A20', .9, [Math.cos(a) * g.r * .9, Math.sin(a) * g.r * .9], [Math.cos(b) * g.r * .55, Math.sin(b) * g.r * .55], [Math.cos(a + .2) * g.r * .3, Math.sin(a + .2) * g.r * .3]); c.restore();
};
class EngrenagesView extends Stand {
  world(c, s, t) {
    const D = T.dark, oy = s.y + LOW, me = SLOT[this.g.id]; for (let i = 0; i < 4; i++) { const y = ((i * 56 + oy * .35) % 224 + 224) % 224 - 30, x = i % 2 ? 92 : 6, R = 20 + i * 4; c.globalAlpha = .55; c.save(); c.translate(x, y); c.rotate((i % 2 ? 1 : -1) * t * .12); c.fillStyle = T.cell; for (let j = 0; j < 12; j++) { c.save(); c.rotate(j * TAU / 12); c.fillRect(R - 2, -2.6, 5, 5.2); c.restore(); } c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.restore(); } c.globalAlpha = 1;
    for (let j = Math.max(0, s.i - 6); j < s.i + 12 && j < s.G.length; j++) { const g = s.G[j], [x, y] = s.at(j), Y = y + oy; if (Y < -26 || Y > H + 26) continue; if (g.gone && s.t - g.gone < 3) { const q = s.t - g.gone; if (q < .6) { c.globalAlpha = 1 - q / .6; roue(c, x, Y + q * q * 120, g, s.spin(j) + q * 3, g.col, 0, s.t); c.globalAlpha = 1; } continue; } const late = j === s.i && !s.f && g.k === 'rouille' && !g.or ? clamp((s.t - s.since - .8) / 1.5, 0, 1) : 0, hop = j === s.i ? Math.max(0, 1 - (s.t - s.landed) / .16) : 0, z = 1 - hop * .07; c.save(); c.translate(x, Y); c.scale(z, z); roue(c, 0, 0, g, s.spin(j), g.k === 'rouille' && !g.or ? 7 : g.col, late, s.t); c.restore(); if (g.or && !g.used) text(c, '5', x, Y + .3, 6, '#16181D', { w: 800 }); }
    s.C.forEach((o, i) => { if (s.ate.has(i)) return; const [x, y] = s.coin(o), Y = y + oy; if (Y < -5 || Y > H + 5) return; const z = Math.abs(Math.cos(s.t * 3 + i)); c.fillStyle = '#B9851A'; c.beginPath(); c.ellipse(x, Y + .5, 2.7 * Math.max(.25, z), 2.7, 0, 0, 7); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.ellipse(x, Y, 2.7 * Math.max(.25, z), 2.7, 0, 0, 7); c.fill(); });
    // Les autres grimpent la même tour : on les voit passer, en plus pâle
    for (const id of this.demo ? [] : this.g.others) { const m = this.g.mini?.[id]; if (!m || m.length < 9 || this.g.outs?.includes(id)) continue; const e = m.length, X = m[e - 8], Y = m[e - 7] - m[e - 4] - LOW, p = (this.far ??= {})[id] ??= [X, Y]; if (Math.abs(p[1] - Y) > 70) { p[0] = X; p[1] = Y; } p[0] = lerp(p[0], X, .22); p[1] = lerp(p[1], Y, .22); const q = p[1] + oy; if (q > -6 && q < H + 6) { this.bl(c, p[0] - 3.4, q - 3.4, 6.8, SLOT[id], 1, .6); } }
    for (const [x, y, at] of s.trail) { const k = 1 - (s.t - at) / .22; c.globalAlpha = k * .35; dot(c, x, y + oy, 3.4 * k, COL[me]); } c.globalAlpha = 1;
    // Le trait devant soi : là où un saut partirait
    const [x, y] = s.pos, Y = y + oy, dir = s.f ? Math.atan2(s.f.vy, s.f.vx) : s.a, hop = Math.max(0, 1 - (s.t - s.landed) / .16); if (!s.f && !s.out) for (let i = 0; i < 4; i++) { c.globalAlpha = .5 - i * .1; dot(c, x + Math.cos(dir) * (9 + i * 5), Y + Math.sin(dir) * (9 + i * 5), 1, T.ink); } c.globalAlpha = 1;
    c.save(); c.translate(x, Y); c.rotate(dir + Math.PI / 2); c.scale(1 + hop * .22, 1 - hop * .22); for (const q of [-1, 1]) box(c, q * 2.3 - 1.2, 2.8, 2.4, 2.2, .7, shade(COL[me], -.35)); this.bl(c, -4.5, -5.4, 9, me); eyes(c, 0, -1.4, 1.7, 0, s.f ? -1 : -.3); c.restore();
    if (s.t < s.fast) { c.globalAlpha = .5; for (let i = 0; i < 5; i++) { const y = (s.t * 170 + i * 37) % 170 - 10; for (const x of [2.5, 97.5]) line(c, COL[1], 1, [x, y], [x, y + 11]); } c.globalAlpha = 1; }
    if (s.t > 60 - LASTS && !this.demo) { box(c, 83, 4, 14, 9, 3, COL[1]); text(c, '×2', 90, 8.800, 5.6, '#fff', { w: 800 }); }
  }
  after(c, t) { if (t > 4 || this.s.top || !this.g.live()) return; text(c, 'Touche pour sauter', this.g.W / 2, this.F.y + this.F.h - 22, 17, T.ink, { w: 700 }); }
}
export const engrenages = stand({
  id: 'engrenages', name: 'Les engrenages', trio: true, aim: true, rule: 'Tu tournes avec la roue. Touche pour sauter sur la suivante.',
  how: 'Un point par nouvelle roue, deux de plus pour chaque roue sautée, cinq pour une petite roue dorée, un par pièce. On rebondit sur les murs, et passer par un mur rapporte un point de plus. Des pics couvrent un côté de certaines roues, et les roues fendues tombent vite. Cinq roues d\'affilée sans traîner emballent celles d\'un autre. Les dix dernières secondes, tout compte double.',
  art: O(9, 15.5, 6.5, 'O') + O(9, 15.5, 2.2, 'K') + L('M9 7V9M9 22V24M.500 15.500H2.500M15.500 15.500H17.500M3 9.500L4.500 11M15 9.500L13.500 11M3 21.500L4.500 20M15 21.500L13.500 20', 'O', 2.6) + O(20, 5, 3.4, 'B') + Q(11.5, 5, 4.6, 'R', .9), demo: booth(Engrenages, EngrenagesView, { seed: 11, from: 2, top: 36, zoom: .9, left: -5.5 }),
}, Engrenages, EngrenagesView);
