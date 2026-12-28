// D'un trait : le contour d'un pays ou d'une île, à dessiner sans lever le doigt. De mémoire, de tête, en miroir, à moitié ou très vite. Puis tous les dessins se montrent, posés sur le vrai.
import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease, prime, primeSay } from '../core/util.js';
import { FORMES } from '../core/pays.js';
import { chord } from '../core/audio.js';
import { p as P, l as L } from '../core/art.js';
import { box, dot, badge, tip } from '../core/mini.js';

const N = 6, SHOW = 5.4, G = 60;
/** Chaque épreuve : le temps du regard, celui du dessin, ce qu'on dit avant et pendant, puis la justesse qui vaut zéro et celle qui vaut dix. */
const KIND = {
  vu: { look: 3.2, draw: 14, a: 'Regarde bien', b: 'Dessine de mémoire', d: [1, 2], lo: .45, hi: .9 },
  tete: { look: 0, draw: 15, b: 'Dessine de tête', d: [0], lo: .4, hi: .84 },
  moitie: { look: 0, draw: 13, b: 'Finis le contour', d: [0, 1], lo: .1, hi: .78, fixed: true },
  miroir: { look: 0, draw: 16, b: 'Dessine en miroir', d: [0, 1], lo: .45, hi: .88 },
  vite: { look: 0, draw: 5.5, b: 'Repasse dessus, vite', d: [1, 2], lo: .7, hi: .95, fixed: true },
};
const area = l => { let s = 0; l.forEach(([x, y], i) => { const [u, v] = l[(i || l.length) - 1]; s += u * y - x * v; }); return s / 2; };
const middle = l => { let s = 0, X = 0, Y = 0; l.forEach(([x, y], i) => { const [u, v] = l[(i || l.length) - 1], k = u * y - x * v; s += k; X += (u + x) * k; Y += (v + y) * k; }); return Math.abs(s) < 1 ? [100, 100] : [X / 3 / s, Y / 3 / s]; };
/** Pose un dessin sur le modèle : même centre, même surface. */
const align = (l, m) => { const A = Math.abs(area(l)), B = Math.abs(area(m)), k = A < 60 ? 1 : clamp(Math.sqrt(B / A), .3, 4), [x, y] = middle(l), [u, v] = middle(m); return l.map(([a, b]) => [(a - x) * k + u, (b - y) * k + v]); };
/** Un contour rempli, sur une grille. */
const fill = l => { const o = new Uint8Array(G * G); for (let j = 0; j < G; j++) { const y = (j + .5) / G * 240 - 20, X = []; l.forEach(([x, v], i) => { const [u, w] = l[(i || l.length) - 1]; if (v > y !== w > y) X.push(x + (y - v) / (w - v) * (u - x)); }); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] + 20) / 240 * G - .5)); i < G && (i + .5) / G * 240 - 20 < X[k + 1]; i++) o[j * G + i] = 1; } return o; };
/** La part commune aux deux surfaces, de 0 à 1. */
const match = (a, b) => { const A = fill(a), B = fill(b); let i = 0, u = 0; for (let k = 0; k < A.length; k++) { i += A[k] & B[k]; u += A[k] | B[k]; } return u ? i / u : 0; };
/** Coupe un contour en deux : la moitié donnée, l'autre à trouver, là où une ligne droite serait la plus fausse. */
const halve = l => { let best = null; const n = l.length, len = l.map(([x, y], i) => Math.hypot(x - l[(i + 1) % n][0], y - l[(i + 1) % n][1])), all = len.reduce((a, b) => a + b); for (let a = 0; a < n; a += Math.ceil(n / 14)) { let s = 0, k = 0; while (s < all * .52) s += len[(a + k++) % n]; const at = i => l[(a + i) % n], g = Array.from({ length: k + 1 }, (_, i) => at(i)), o = Array.from({ length: n - k + 1 }, (_, i) => at(k + i)), v = match(g, l), gap = Math.hypot(g[0][0] - g[k][0], g[0][1] - g[k][1]); if (gap > 46 && (!best || v < best.v)) best = { g, o, v }; } return best ?? { g: l.slice(0, n >> 1), o: l.slice((n >> 1) - 1), v: .5 }; };
/** Le dessin d'un joueur, prêt à comparer : la moitié donnée s'y ajoute. */
const whole = (R, l) => { if (R.k !== 'moitie') return R.K.fixed ? l : align(l, R.goal); const [a, b] = [R.half.g[0], R.half.g.at(-1)], d = p => Math.hypot(l[0][0] - p[0], l[0][1] - p[1]); return [...R.half.g, ...d(b) <= d(a) ? l : [...l].reverse()]; };
const grade = (R, l) => { const v = match(whole(R, l), R.goal); return R.k === 'moitie' ? clamp((v - R.half.v) / (1 - R.half.v), 0, 1) : v; };
const POOL = [0, 1, 2].map(d => FORMES.filter(f => f.d === d));
/** Six épreuves de natures différentes, et six pays du sac de l'hôte. fair : un pays tout en longueur se note plus doucement. */
const deal = seed => { const r = rng(mix(seed, 8950)), by = [3, 5, 3].map((n, d) => sac(seed, POOL[d], n, d)); return ['vu', ...r.shuffle(['tete', 'moitie', 'miroir', 'vite', 'vu'])].map(k => { const K = KIND[k], f = by[r.pick(K.d)].pop(), goal = k === 'miroir' ? f.p.map(([x, y]) => [200 - x, y]) : f.p; return { k, K, n: f.n, p: f.p, goal, fair: k === 'moitie' ? 1 : clamp(.55 + Math.abs(area(goal)) / 40000 * 1.2, .6, 1), half: k === 'moitie' ? halve(goal) : null }; }); };
const flat = l => l.flat().map(Math.round), pairs = a => Array.from({ length: a.length >> 1 }, (_, i) => [a[2 * i], a[2 * i + 1]]);
/** Trace une ligne dans un carré de 200 posé en F ; k : la part déjà faite. */
const trace = (c, F, l, { col, w = 3, close = true, fill, dash, k = 1 } = {}) => { const s = F.w / 200, n = Math.max(2, Math.round(l.length * k)); c.beginPath(); for (let i = 0; i < n && i < l.length; i++) { const x = F.x + l[i][0] * s, y = F.y + l[i][1] * s; i ? c.lineTo(x, y) : c.moveTo(x, y); } if (close && k >= 1) c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (col) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.setLineDash(dash ?? []); c.stroke(); c.setLineDash([]); } };
/** Une main qui tremble : le contour, ondulé. */
const shaky = (l, r, e) => { const a = r() * 7, b = r() * 7, f = 2 + r.int(3), n = l.length; return l.filter((_, i) => i === 0 || i === n - 1 || n < 40 || i % 2).map(([x, y], i, o) => { const t = i / o.length * 6.28, q = Math.sin(t * f + a) * e + (r() - .5) * e * .5; return [x + Math.cos(t + b) * q, y + Math.sin(t + b) * q]; }); };

const ITALY = FORMES.find(f => f.n === 'L\'Italie').p, HAND = shaky(ITALY, rng(5), 4);
const DEMO = [5.4, (c, t) => { const F = { x: 14, y: 19, w: 72 }, u = clamp((t - 1.1) / 2.3, 0, 1); text(c, 'L\'Italie', 50, 10, 11, T.ink, { w: 800 }); if (t < 1) { c.globalAlpha = clamp((1 - t) * 4, 0, 1); trace(c, F, ITALY, { fill: T.line }); c.globalAlpha = 1; } if (t > 3.6) { c.globalAlpha = clamp((t - 3.6) * 4, 0, 1); trace(c, F, ITALY, { fill: T.line }); c.globalAlpha = 1; } if (u > 0) { trace(c, F, HAND, { col: COL[1], w: 2.2, k: u, close: u >= 1 }); if (u < 1) { const p = HAND[Math.min(HAND.length - 1, Math.round(HAND.length * u))]; tip(c, F.x + p[0] * .36, F.y + p[1] * .36, 1); } } if (t > 3.9) text(c, '91 %', 76, 32, 13, COL[1], { w: 800 }); }];

export const contour = {
  id: 'contour', name: 'D\'un trait', cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true,
  rule: 'Dessine le contour d\'un pays sans lever le doigt. Le plus ressemblant marque le plus.',
  how: 'Six pays, cinq épreuves : après l\'avoir vu trois secondes, de tête, en miroir, en finissant une moitié, ou en repassant dessus à toute vitesse. Tant qu\'il reste du temps, tu peux recommencer. La taille et la place ne comptent pas quand il n\'y a pas de repère. Puis tous les dessins s\'affichent, posés sur le vrai pays : jusqu\'à dix points, et deux de plus pour le plus fidèle. Une manche dorée vaut triple, la dernière double.',
  art: P('M4 7L9 3.5L13 5L18.5 4L21 10L18.5 14L20 19L13.5 20.5L9 18.5L4.5 19.5L6 13Z', 'O') + L('M4 7L9 3.5L13 5L18.5 4L21 10L18.5 14L20 19L13.5 20.5', 'K', 2.4),
  demo: DEMO,
  server(s) {
    const D = deal(s.seed); let i = -1, a = {}, end = 0, open = 0, calm = 0, on = false; const pen = new Set(), live = () => s.alive();
    const next = () => { pen.clear(); if (++i >= N || !live().length) { on = false; return s.end(.2); } const K = D[i].K; a = {}; calm = 0; open = Math.max(s.now(), s.at) + (i ? 500 : 900) + K.look * 1000; end = open + K.draw * 1000 + (K.look ? 0 : 900); on = true; s.all({ i, open, end }); };
    const close = () => { on = false; const q = {}, p = {}, R = D[i], x = prime(s.seed, N, i); for (const id of live()) if (a[id]) q[id] = grade(R, pairs(a[id])); const top = Math.max(0, ...Object.values(q)); for (const id in q) { const v = Math.round(10 * clamp((q[id] / R.fair - R.K.lo) / (R.K.hi - R.K.lo), 0, 1)); p[id] = (v + (q[id] === top && v > 0 && live().length > 1 ? 2 : 0)) * x; q[id] = Math.round(q[id] * 100); } s.all({ i, a, q, p }); s.after(1.6, () => { for (const id in p) if (p[id]) s.add(+id, p[id]); }); s.after(SHOW, next); };
    return { init: next, lost(id) { delete a[id]; pen.delete(id); }, on(id, d) { const n = s.now(); if (!on || d.i !== i || n < open - 200 || n > end + 400) return; if (d.w) { calm = n; pen.add(id); return; } pen.delete(id); if (!Array.isArray(d.l) || d.l.length < 12 || d.l.length > 260 || !d.l.every(Number.isFinite)) return; const was = a[id]; a[id] = d.l.map(v => clamp(Math.round(v), -20, 220)); calm = n; if (!was) s.all({ d: id }); }, tick() { if (!on) return; const n = s.now(); if (n > end + 350 || calm && n > calm + 2000 && !pen.size && live().every(id => a[id])) close(); } };
  },
  client: g => new Contour(g),
  bot(b) { const D = deal(b.seed); let jobs = []; return { on(_, d) { if (d.end === undefined) return; const R = D[d.i], e = lerp(34, 9, b.level) * (.6 + b.rng() * .8) * (R.k === 'vite' ? .6 : R.k === 'tete' ? 1.25 : 1), l = shaky(R.half ? R.half.o : R.goal, b.rng, e); jobs = [[d.open + Math.min(R.K.draw * .72, 3 + b.rng() * 6) * 1000, () => b.send({ i: d.i, l: flat(l).slice(0, 260) })]]; }, tick() { while (jobs[0] && b.now() > jobs[0][0]) jobs.shift()[1](); } }; },
};

class Contour {
  constructor(g) { this.g = g; this.D = deal(g.seed); this.i = -1; this.ready = new Set(); this.pts = null; this.held = false; }
  get wideway() { const A = this.g.area; return A.w > A.h * 1.1; }
  plan() { const A = this.g.area, lie = this.wideway; if (lie) { const w = Math.min(A.h - 24, A.w * .56), x = A.x + A.w - w - 12; return { F: { x, y: A.y + (A.h - w) / 2, w }, tx: A.x + (x - A.x) / 2, ty: A.y + 48, tw: x - A.x - 24 }; } const w = Math.min(A.w - 24, A.h - 168, 560); return { F: { x: A.x + (A.w - w) / 2, y: A.y + 150 + Math.max(0, A.h - w - 168) * .4, w }, tx: A.x + A.w / 2, ty: A.y + 20, tw: A.w - 30 }; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now(); if (d.end !== undefined) { Object.assign(this, { i: d.i, open: d.open, end: d.end, pts: null, res: null, held: false, sent: false, born: now, off: null }); this.ready.clear(); this.x = prime(g.seed, N, d.i); g.side = primeSay(g.seed, N, d.i); g.sfx(this.x > 1 ? 'warn' : 'flag', { vol: .5 }); return; }
    if (d.d !== undefined) { this.ready.add(d.d); if (d.d !== g.id) g.sfx('tap', { vol: .3 }); } if (d.q) { this.res = { ...d, at: now, rung: 0 }; this.held = false; g.sfx('swish', { vol: .6 }); }
  }
  spotAt(p) { const { F } = this.plan(), k = 200 / F.w; return [clamp((p.x - F.x) * k, -14, 214), clamp((p.y - F.y) * k, -14, 214)]; }
  down(p) { const g = this.g; if (this.i < 0 || !g.plays || this.res || this.held || g.t() < 0 || g.now() < this.open || g.now() > this.end) return; const { F } = this.plan(); if (p.x < F.x - 12 || p.x > F.x + F.w + 12 || p.y < F.y - 12 || p.y > F.y + F.w + 12) return; this.held = true; this.pid = p.id; this.pts = [this.spotAt(p)]; this.sent = false; g.send({ i: this.i, w: 1 }); g.sfx('tick', { vol: .4 }); g.buzz('tick'); }
  move(p) { if (!this.held || p.id !== this.pid) return; const q = this.spotAt(p), l = this.pts, [x, y] = l.at(-1); if (Math.hypot(q[0] - x, q[1] - y) > 2.2 && l.length < 900) l.push(q); }
  up(p) { if (this.held && p.id === this.pid) { this.move(p); this.say(); } } cancel() { if (this.held) this.say(); }
  say() { this.held = false; let l = this.pts; if (l.length < 6) { this.pts = null; this.g.send({ i: this.i, l: [] }); return; } if (l.length > 120) l = Array.from({ length: 120 }, (_, i) => this.pts[Math.round(i * (this.pts.length - 1) / 119)]); this.sent = true; this.g.send({ i: this.i, l: flat(l) }); this.g.sfx('place', { vol: .5 }); this.g.buzz('click'); }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(); if (this.i < 0) return; const R = this.D[this.i], K = R.K, { F, tx, ty, tw } = this.plan(), n = g.now(), look = n < this.open, left = (this.end - n) / 1000, u = ease.back(clamp((now - this.born) / 300, 0, 1)), lie = this.wideway, me = g.color(g.id);
    if (this.res) return this.reveal(c, R, now); if (this.held && left < .1) this.say(); if (this.pilot && !look && !this.pts && left < K.draw - 1.5) { this.pts = shaky(R.half ? R.half.o : R.goal, rng(this.i + 3), 7); this.say(); }
    text(c, R.n, tx, ty, 30 * (.75 + .25 * u), T.ink, { w: 800, max: lie ? tw : tw - 90 }); badge(c, lie ? tx : g.area.x + g.area.w - 34, lie ? ty - 35 : ty, this.x, u); const say = look && K.look ? K.a : K.b, bw = Math.min(tw, 220), k = look && K.look ? clamp((this.open - n) / 1000 / K.look, 0, 1) : clamp(left / K.draw, 0, 1), sec = Math.ceil(left); text(c, say, tx, ty + 32, 18, T.sub, { w: 700, max: tw }); box(c, tx - bw / 2, ty + 52, bw, 7, 3.5, T.cell); if (k > .02) box(c, tx - bw / 2, ty + 52, Math.max(7, bw * k), 7, 3.5, look && K.look ? COL[2] : left < 3 ? COL[1] : T.ink); if (!look && sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 4 && g.live()) g.sfx('tick', { vol: .5 }); }
    const o = [...this.ready].filter(i => g.ids.includes(i)); o.forEach((id, i) => block(c, tx - o.length * 13 + i * 26 + 3, ty + 70, 20, SLOT[id]));
    box(c, F.x - 6, F.y - 6, F.w + 12, F.w + 12, 16, T.panel); if (R.k === 'vu' && n < this.open + 160) { c.globalAlpha = clamp((this.open + 160 - n) / 160, 0, 1) * Math.min(1, u); trace(c, F, R.p, { fill: T.ink }); c.globalAlpha = 1; }
    if (R.k === 'vite') trace(c, F, R.p, { fill: T.cell, col: T.sub, w: 2.4, dash: [2, 7] }); if (R.half) { trace(c, F, R.half.g, { col: T.ink, w: 5, close: false }); const s = F.w / 200; if (!this.pts) for (const p of [R.half.g[0], R.half.g.at(-1)]) dot(c, F.x + p[0] * s, F.y + p[1] * s, 8 + 2 * Math.sin(now / 200), COL[1]); }
    if (R.k === 'miroir') { c.strokeStyle = T.line; c.lineWidth = 2; c.setLineDash([3, 8]); c.beginPath(); c.moveTo(F.x + F.w / 2, F.y + 8); c.lineTo(F.x + F.w / 2, F.y + F.w - 8); c.stroke(); c.setLineDash([]); const w = lie ? Math.min(150, F.w * .45) : 76; trace(c, lie ? { x: tx - w / 2, y: ty + 106, w } : { x: F.x + F.w - w + 2, y: g.area.y + 46, w }, R.p, { fill: T.ink }); }
    if (this.pts) { trace(c, F, this.pts, { col: me, w: 5, close: !this.held && !R.half }); if (this.held) { const [x, y] = this.pts[0], s = F.w / 200; dot(c, F.x + x * s, F.y + y * s, 7, me); } } else if (!look && g.plays && this.i === 0) text(c, 'D\'un seul trait', F.x + F.w / 2, F.y + F.w / 2, 20, T.sub, { w: 700 });
  }
  reveal(c, R, now) {
    const g = this.g, A = g.area, r = this.res, e = now - r.at, lie = this.wideway, ids = Object.keys(r.q).map(Number).sort((a, b) => r.q[b] - r.q[a]), n = Math.max(1, ids.length), top = 56, H = A.h - top - 12, W = A.w - 20; text(c, R.n, A.x + A.w / 2, A.y + 24, 28, T.ink, { w: 800, max: A.w - 100 }); badge(c, A.x + A.w - 34, A.y + 24, this.x); if (!ids.length) { trace(c, { x: A.x + A.w / 2 - 100, y: A.y + A.h / 2 - 90, w: 200 }, R.goal, { fill: T.line }); return; }
    let C = 1, best = 0; for (let k = 1; k <= n; k++) { const q = Math.min((W + 8) / k - 8, (H + 8) / Math.ceil(n / k) - 8 - 34); if (q > best) { best = q; C = k; } } const q = Math.min(best, 300), Z = Math.ceil(n / C), w = q + 8, h = q + 42, x0 = A.x + (A.w - C * w + 8) / 2, y0 = A.y + top + (H - Z * h + 8) / 2;
    ids.forEach((id, i) => {
      const last = (i / C | 0) === Z - 1, m = last ? n - (Z - 1) * C : C, x = x0 + (C - m) * w / 2 + i % C * w, y = y0 + (i / C | 0) * h, u = ease.back(clamp((e - i * 70) / 260, 0, 1)), v = clamp((e - 500 - i * 70) / 800, 0, 1), l = pairs(r.a[id]), s = clamp((e - 1200) / 300, 0, 1); if (u <= 0) return; c.save(); c.translate(x + q / 2, y + q / 2 + 17); c.scale(u, u); c.translate(-q / 2, -q / 2 - 17); box(c, 0, 0, q, q + 34, 14, T.panel); const F = { x: q * .1, y: q * .1, w: q * .8 }; trace(c, F, R.goal, { fill: T.line }); if (R.half) trace(c, F, R.half.g, { col: T.sub, w: 2.5, close: false }); if (v > 0) trace(c, F, R.K.fixed ? l : align(l, R.goal), { col: g.color(id), w: 3.5, k: v, close: !R.half });
      block(c, 9, q + 4, 22, SLOT[id]); if (s > 0) { c.globalAlpha = s; text(c, r.q[id] + ' %', 38, q + 16, 17, T.ink, { w: 800, al: 'left' }); text(c, '+' + r.p[id], q - 10, q + 16, 17, i || !r.p[id] ? T.sub : T.ink, { w: 800, al: 'right' }); c.globalAlpha = 1; } c.restore();
      if (id === g.id && e > 1300 && !r.rung) { r.rung = 1; const p = r.p[id]; if (p) g.gain(p, x + q / 2, y + q * .4, { size: 26 + Math.min(12, p) }); if (!i && p) { chord(3, 6, .9); g.buzz('heavy'); g.fx.burst(x + q / 2, y + q / 2, SLOT[id], 16, 280, 8); } else g.sfx(p ? 'done' : 'drop', { vol: .5 }); }
    });
  }
}
export { deal as tours, grade, shaky };
