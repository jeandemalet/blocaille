// Trois tests à gestes : un fil à suivre du doigt, un pion à retrouver sans le voir, une phrase à exécuter.
import { T, COL, SLOT, block, text, shade } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { Quiz, box, dot, paced, fit, inkOn } from '../core/kit.js';
import { k01, io, pop, tip, line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], arrow = (c, x, y, s, d, col) => { c.save(); c.translate(x, y); c.rotate(d * Math.PI / 2); c.fillStyle = col; c.beginPath(); for (const [a, b] of [[0, -.5], [.46, .02], [.17, .02], [.17, .5], [-.17, .5], [-.17, .02], [-.46, .02]]) c.lineTo(a * s, b * s); c.closePath(); c.fill(); c.restore(); };

/* ---------- Le fil ----------
 * Relier les ronds dans l'ordre, sans lever le doigt : un, A, deux, B. */
const W0 = 100, H0 = 118, NEAR = 7.4, FULL = 2, seg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], k = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(p[0] - a[0] - x * k, p[1] - a[1] - y * k); };
/** Une feuille : le trait droit d'un rond au suivant ne frôle jamais un autre rond. */
const sheet = (r, i) => {
  const n = [7, 8, 10, 10, 12, 12][i] ?? 14, kind = ['up', 'alt', 'alt', 'back', 'alt'][i % 5], lab = Array.from({ length: n }, (_, k) => kind === 'up' ? String(k + 1) : kind === 'back' ? String(n - k) : k % 2 ? 'ABCDEFGH'[k >> 1] : String((k >> 1) + 1)), gap = n > 10 ? 19.5 : 21;
  for (; ;) { const l = []; for (let z = 0; l.length < n && z < 160; z++) { const p = [r.range(8, W0 - 8), r.range(8, H0 - 8)], a = l.at(-1); if (l.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < gap) || a && l.slice(0, -1).some(o => seg(o, a, p) < 11) || l.some((o, j) => j && seg(p, l[j - 1], o) < 11)) continue; l.push(p); } if (l.length === n) return { l, lab, kind }; }
};
const SAY = { up: 'Suis 1, 2, 3', alt: 'Suis 1, A, 2, B', back: 'Suis à rebours' };
class Fil extends Quiz {
  constructor(g) { super(g, sheet, { goal: 40, wait: 420, stun: 700 }); }
  fresh() { this.k = 0; this.at = []; this.pen = null; this.bad = null; }
  place() { const b = this.box, lie = this.lie = b.w > b.h, w = lie ? H0 : W0, h = lie ? W0 : H0, u = this.u = Math.min((b.w - 16) / w, (b.h - 48) / h); this.X = b.x + (b.w - w * u) / 2; this.Y = b.y + 40 + (b.h - 48 - h * u) / 2; }
  /** En largeur, la feuille est couchée : les mêmes ronds, tournés. */
  pix([x, y]) { return this.lie ? [this.X + y * this.u, this.Y + x * this.u] : [this.X + x * this.u, this.Y + y * this.u]; }
  pt(p) { const a = (p.x - this.X) / this.u, b = (p.y - this.Y) / this.u; return this.lie ? [b, a] : [a, b]; }
  down(p) { if (this.busy) return; const a = this.pt(p), o = this.q.l[Math.max(0, this.k - 1)]; if (Math.hypot(a[0] - o[0], a[1] - o[1]) > NEAR + 3) { this.g.sfx('tap', { vol: .3 }); return; } this.pen = a; if (!this.k) this.hit(0); else this.g.sfx('pick', { vol: .4 }); }
  move(p) { if (!this.pen || this.busy) return; const a = this.pt(p), b = this.pen, n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2)); for (let j = 1; j <= n && this.pen && !this.won; j++) { const e = [lerp(b[0], a[0], j / n), lerp(b[1], a[1], j / n)], i = this.q.l.findIndex((o, i) => i >= this.k && Math.hypot(o[0] - e[0], o[1] - e[1]) < NEAR); this.pen = e; if (i === this.k) this.hit(i); else if (i > this.k) { this.bad = i; this.pen = null; this.wrong(); } } }
  up() { this.pen = null; } cancel() { this.pen = null; }
  hit(i) { const g = this.g; this.k = i + 1; this.at[i] = performance.now(); if (this.k < this.q.l.length) { this.n++; g.score(this.n); g.note(Math.min(14, this.k), { vol: .6 }); g.buzz('click'); return; } this.pen = null; this.n++; const [x, y] = this.pix(this.q.l[i]); this.right(x, y - 20, FULL); }
  paint(c, b, dt, n, k) {
    const { q, u } = this, R = 6.3 * u; if (this.pilot && this.g.live() && !this.busy && n - (this.pn ?? 0) > 420) { this.pn = n; const [x, y] = this.pix(q.l[this.k]); if (!this.k) this.down({ x, y }); else { const [a, d] = this.pix(q.l[this.k - 1]); this.down({ x: a, y: d }); this.move({ x, y }); } }
    text(c, SAY[q.kind], b.x + b.w / 2, b.y + 20, 23, T.ink, { w: 800 }); const l = q.l.slice(0, this.k).map(p => this.pix(p)); if (this.pen) l.push(this.pix(this.pen)); if (l.length > 1) line(c, COL[SLOT[this.g.id]], 1.7 * u, ...l);
    q.l.forEach((p, i) => { const [x, y] = this.pix(p), on = i < this.k, e = on ? .85 + .15 * ease.back(clamp((n - this.at[i]) / 200, 0, 1)) : k, red = this.bad === i && n < this.stop, wob = red ? Math.sin(n / 22) * 3 : 0, from = i === Math.max(0, this.k - 1) && !this.pen && !this.won; dot(c, x + wob, y, R * e, red ? COL[1] : on ? COL[SLOT[this.g.id]] : T.panel); if (from) { c.strokeStyle = T.ink; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, R * (1.16 + Math.sin(n / 190) * .05), 0, 7); c.stroke(); } text(c, q.lab[i], x + wob, y + R * .07, R * 1.02 * e, red ? '#fff' : on ? inkOn(SLOT[this.g.id]) : T.ink, { w: 800 }); });
  }
}
export const lefil = {
  id: 'lefil', name: 'Le fil', cat: 'tests', apt: 'vitesse', par: 50, secs: 60, rule: 'Relie les ronds dans l\'ordre, sans lever le doigt : un, A, deux, B.',
  how: 'La première feuille suit les nombres. Ensuite, on alterne un nombre et une lettre, et parfois on part de la fin. Un rond pris trop tôt casse le fil un instant : on repart du dernier bon. Un point par rond, deux de plus par feuille finie.',
  art: L('M5 5L18.500 8.500L6 13.500L18 19.500', 'B', 2.4) + O(5, 5, 3, 'R') + O(18.5, 8.5, 3, 'Y') + O(6, 13.5, 3, 'R') + O(18, 19.5, 3, 'Y'), client: g => new Fil(g), bot: paced(1.8, 1.3, .72, { miss: .09, stun: 1 }),
  demo: [4.4, (c, t) => { const l = [[16, 20], [80, 34], [28, 52], [82, 74], [22, 86]], s = ['1', 'A', '2', 'B', '3'], k = clamp((t - .5) / .68, 0, 4), i = Math.min(3, k | 0), u = io(k - i, 0, 1), at = [lerp(l[i][0], l[i + 1][0], u), lerp(l[i][1], l[i + 1][1], u)]; line(c, COL[1], 4, ...l.slice(0, i + 1), at); l.forEach(([x, y], j) => { const on = k >= j - .06 && t > .4; dot(c, x, y, on ? 10.5 : 10, on ? COL[1] : T.cell); text(c, s[j], x, y + .8, 11, on ? '#fff' : T.ink, { w: 800 }); }); if (t < 3.8) tip(c, ...at, 1); }],
};

/* ---------- À l'aveugle ----------
 * Un pion disparaît, des flèches le déplacent une à une. Où est-il ? */
const SEE = 1.15, TWO = 5, trip = (r, i) => {
  const n = i < 3 ? 3 : i < 9 ? 4 : 5, two = i >= TWO && i % 2 === 1, k = two ? 4 + Math.min(4, (i - TWO) >> 1) : 3 + Math.min(6, i * .7 | 0), pace = Math.max(.62, .95 - i * .03); for (; ;) { const p = [r.int(n * n)]; if (two) p.push(r.int(n * n)); if (p[0] === p[1]) continue; const at = [...p], l = [], ways = p.map(a => [a]); for (let j = 0; j < k; j++) { const w = two ? r.int(2) : 0, o = [0, 1, 2, 3].filter(d => { const x = at[w] % n + DIR[d][0], y = (at[w] / n | 0) + DIR[d][1]; return x >= 0 && y >= 0 && x < n && y < n && !(ways[w].length > 1 && y * n + x === ways[w].at(-2) && r() < .7); }); if (!o.length) break; const d = r.pick(o); at[w] += DIR[d][0] + DIR[d][1] * n; ways[w].push(at[w]); l.push([w, d]); } const ask = two ? r.int(2) : 0; if (l.length < k || at[0] === at[1] || at[ask] === p[ask] || ways[ask].length < 3) continue; return { n, p, l, ways, ask, end: at[ask], pace, two, v: two ? 2 : 1 }; }
};
/** Le temps de lecture d'une question : le départ, puis les flèches. */
const long = q => SEE + q.l.length * q.pace, TINT = [7, 5];
class Aveugle extends Quiz {
  constructor(g) { super(g, trip, { goal: 9, wait: 900 }); }
  fresh() { this.miss = null; this.pick = -1; this.beat = -1; }
  place() { const b = this.box, lie = b.w > b.h * 1.15; this.lie = lie; this.G = lie ? fit({ x: b.x + b.w * .42, y: b.y + 10, w: b.w * .56, h: b.h - 20 }, this.q.n, this.q.n, 92) : fit({ x: b.x + 18, y: b.y + 150, w: b.w - 36, h: b.h - 164 }, this.q.n, this.q.n, 92, .3); this.C = lie ? { x: b.x + b.w * .21, y: b.y + b.h * .54, s: Math.min(110, b.h * .34) } : { x: b.x + b.w / 2, y: b.y + 92, s: 78 }; }
  get asked() { return performance.now() - this.t > long(this.q) * 1000; }
  down(p) { const { G, q } = this; if (this.busy || this.miss || !this.asked) return; const x = Math.floor((p.x - G.x) / G.q), y = Math.floor((p.y - G.y) / G.q); if (x < 0 || y < 0 || x >= q.n || y >= q.n) return; const i = y * q.n + x, a = { x: G.x + (x + .5) * G.q, y: G.y + (y + .5) * G.q }; this.pick = i; if (i === q.end) { this.right(a.x, a.y, q.v); if (q.v < 2) this.g.gain(1, a.x, a.y, { size: 30 }); } else { this.miss = performance.now(); this.combo = 0; this.g.sfx('bad'); this.g.buzz('twice'); this.g.fx.shake(8); } }
  paint(c, b, dt, n, k) {
    // Pendant le décompte, le bloc attend : rien ne part avant le début
    if (this.g.t() < 0) { this.t = n - 300; k = 1; } const { q, G, C, g } = this, t = (n - this.t) / 1000, z = G.q, mid = i => [G.x + (i % q.n + .5) * z, G.y + ((i / q.n | 0) + .5) * z], open = this.won || this.miss, i = Math.floor((t - SEE) / q.pace), run = t > SEE && i < q.l.length; if (this.miss && n - this.miss > 1700 && g.live()) { this.next(); return; } if (run && i !== this.beat) { this.beat = i; g.sfx('tick', { vol: .6, rate: q.l[i][0] ? .8 : 1.1 }); }
    if (this.pilot && g.live() && this.asked && !open && t > long(q) + .6) { const [x, y] = mid(q.end); this.down({ x, y }); } const hid = clamp((t - SEE + .3) / .3, 0, 1), x0 = this.lie ? C.x : b.x + b.w / 2;
    text(c, open ? this.won ? 'Bien vu' : 'Il était là' : t < SEE ? q.two ? 'Retiens les deux' : 'Retiens où il est' : run ? 'Suis-le de tête' : q.two ? 'Où est celui-ci ?' : 'Où est-il ?', x0, b.y + 22, 23, T.ink, { w: 800, max: this.lie ? b.w * .4 : b.w - 30 });
    for (let j = 0; j < q.n ** 2; j++) { const [x, y] = mid(j), red = this.miss && this.pick === j, s = z * .92 * k; box(c, x - s / 2, y - s / 2, s, s, z * .15, red ? COL[1] : hid === 1 && !open ? T.dark ? T.cell : T.line : T.panel); }
    if (open) { const w = q.ways[q.ask], u = ease.io(clamp((n - open) / 600, 0, 1)) * (w.length - 1), l = w.slice(0, Math.floor(u) + 1).map(mid); if (u < w.length - 1) { const a = mid(w[Math.floor(u)]), e = mid(w[Math.floor(u) + 1]), f = u % 1; l.push([lerp(a[0], e[0], f), lerp(a[1], e[1], f)]); } dot(c, ...mid(w[0]), z * .1, T.sub); if (l.length > 1) line(c, T.sub, z * .06, ...l); block(c, l.at(-1)[0] - z * .32, l.at(-1)[1] - z * .32, z * .64, TINT[q.ask]); }
    else if (hid < 1) q.p.forEach((a, w) => { const [x, y] = mid(a), s = z * .64 * (1 - ease.io(hid)) * (.4 + .6 * k); block(c, x - s / 2, y - s / 2, s, TINT[w]); });
    if (run) { const [w, d] = q.l[i], f = (t - SEE) / q.pace - i, s = C.s * (f < .2 ? ease.back(f / .2) : f > .82 ? 1 - (f - .82) / .18 * .5 : 1); c.globalAlpha = f > .82 ? 1 - (f - .82) / .18 : 1; dot(c, C.x, C.y, C.s * .62, COL[TINT[w]]); arrow(c, C.x, C.y, s * .72, d, inkOn(TINT[w])); c.globalAlpha = 1; } else if (!open && t > SEE) { const s = C.s * .8 * pop(t, long(q)); if (s > 1) { block(c, C.x - s / 2, C.y - s / 2, s, TINT[q.ask]); text(c, '?', C.x, C.y + s * .05, s * .62, inkOn(TINT[q.ask]), { w: 800 }); } }
    if (!open && t > SEE - .3 && t < long(q)) { const m = q.l.length, w = Math.min(14, 150 / m), Y = this.lie ? C.y + C.s * .62 + 22 : G.y - 16; for (let j = 0; j < m; j++) dot(c, C.x + (j - (m - 1) / 2) * w, Y, 3.2, j <= i ? T.ink : T.line); }
  }
}
export const aveugle = {
  id: 'aveugle', name: 'À l\'aveugle', cat: 'tests', apt: 'memoire', secs: 75, rule: 'Un bloc se cache, des flèches le déplacent. Suis-le de tête et touche sa case.',
  par: (seed, secs) => { let t = 0, n = 0; for (let i = 0; i < 40; i++) { const two = i >= TWO && i % 2 === 1, k = two ? 4 + Math.min(4, (i - TWO) >> 1) : 3 + Math.min(6, i * .7 | 0); t += SEE + k * Math.max(.62, .95 - i * .03) + 1.7; if (t > secs) break; n += two ? 2 : 1; } return Math.max(3, n * .95); },
  how: 'Retiens la case de départ. Le bloc disparaît, puis les flèches passent une à une : chacune le pousse d\'une case. À la fin, touche la case où il est. Les flèches sont de plus en plus nombreuses, la grille grandit, puis deux blocs partent ensemble, chacun avec sa couleur : ces questions valent deux points.',
  art: Q(1.5, 1.5, 6.4, 'G', 1.4) + Q(8.8, 1.5, 6.4, 'G', 1.4) + Q(16.1, 1.5, 6.4, 'G', 1.4) + Q(1.5, 8.8, 6.4, 'O', 1.4) + Q(16.1, 8.8, 6.4, 'G', 1.4) + Q(1.5, 16.1, 6.4, 'G', 1.4) + Q(8.8, 16.1, 6.4, 'G', 1.4) + Q(16.1, 16.1, 6.4, 'G', 1.4) + L('M10 12H14M14 12L12.500 10.300M14 12L12.500 13.700', 'K', 1.6), client: g => new Aveugle(g),
  bot(b) { let i = 0, n = 0, at = null; const plan = () => { const two = i >= TWO && i % 2 === 1, k = two ? 4 + Math.min(4, (i - TWO) >> 1) : 3 + Math.min(6, i * .7 | 0); return { k, v: two ? 2 : 1, d: SEE + k * Math.max(.62, .95 - i * .03) }; }; return { tick(t) { if (!b.live()) return; const q = plan(); at ??= t + q.d + lerp(2.6, 1.1, b.level) * (.7 + b.rng() * .6); if (t < at) return; const ok = b.rng() < clamp(lerp(1.02, 1.24, b.level) - q.k * lerp(.1, .05, b.level) - (q.v > 1 ? .08 : 0), .1, .97); if (ok) { n += q.v; b.score(n); } i++; at = t + (ok ? .9 : 1.7) + plan().d + lerp(2.6, 1.1, b.level) * (.7 + b.rng() * .6); } }; },
  demo: [5.4, (c, t) => { const u = 21, X = 5, Y = 29, W = [6, 3, 4, 1], D = [0, 1, 0], xy = i => [X + (i % 3 + .5) * u, Y + ((i / 3 | 0) + .5) * u], i = Math.floor((t - 1) / .72), hid = t > .95 && t < 4.1; for (let j = 0; j < 9; j++) { const [x, y] = xy(j); box(c, x - 9.6, y - 9.6, 19.2, 19.2, 3.4, hid ? T.line : T.cell); } if (t < .95) { const [x, y] = xy(6), s = 14 * (1 - k01(t, .8, .95)); block(c, x - s / 2, y - s / 2, s, 7); } if (i >= 0 && i < 3) { dot(c, 84, 60, 12.5, COL[7]); arrow(c, 84, 60, 16 * pop(t, 1 + i * .72, .2), D[i], '#fff'); } if (t > 3.2) { const [x, y] = xy(1); if (t > 4.1) { const w = W.map(xy), k = io(t, 4.1, 4.7) * 3, a = Math.min(2, k | 0); line(c, T.sub, 1.8, ...w.slice(0, a + 1), [lerp(w[a][0], w[a + 1][0], k - a), lerp(w[a][1], w[a + 1][1], k - a)]); block(c, x - 7, y - 7, 14, 7, pop(t, 4.1)); } else { block(c, 76, 52, 16, 7); text(c, '?', 84, 61, 11, '#fff', { w: 800 }); } if (t < 4.7) tip(c, lerp(80, x, io(t, 3.4, 3.95)), lerp(90, y, io(t, 3.4, 3.95)), k01(t, 3.95, 4.1)); } text(c, t < .95 ? 'Retiens' : t < 3.2 ? 'Suis-le' : 'Où est-il ?', 50, 13, 12, T.ink, { w: 800 }); }],
};

/* ---------- La consigne ----------
 * Une phrase à exécuter : le bon ordre, les bonnes formes, et les mots qui changent tout. */
const FORMS = [['rond', 'ronds', 0], ['carré', 'carrés', 0], ['triangle', 'triangles', 0], ['étoile', 'étoiles', 1]], INKS = [[1, 'rouge', 'rouge'], [2, 'bleu', 'bleue'], [3, 'jaune', 'jaune'], [6, 'violet', 'violette']], SIZE = [['petit', 'petite'], ['grand', 'grande']];
/** Le nom d'une forme, juste assez précis pour qu'il n'y en ait qu'une. e : { f forme, h couleur, s taille } ; use : ce qu'on dit d'elle. */
const noun = (e, use) => { const [w, , g] = FORMS[e.f]; return `${use.s ? SIZE[e.s][g] + ' ' : ''}${w}${use.h ? ' ' + INKS[e.h][1 + g] : ''}`; }, le = (e, use) => { const g = FORMS[e.f][2]; return (g && !use.s ? 'l\'' : g ? 'la ' : 'le ') + noun(e, use); }, du = (e, use) => { const s = le(e, use); return s.startsWith('le ') ? 'du ' + s.slice(3) : 'de ' + s; }, un = (e, use) => (FORMS[e.f][2] ? 'une ' : 'un ') + noun(e, use);
const match = (l, e, use) => l.filter(o => o.f === e.f && (!use.h || o.h === e.h) && (!use.s || o.s === e.s)), USES = [{ h: 1 }, { s: 1 }, { h: 1, s: 1 }, {}], names = (r, l, e) => { const ok = USES.filter(u => match(l, e, u).length === 1); return ok.length > 1 && r() < .85 ? ok[r.int(Math.min(2, ok.length))] : ok[0]; };
const HARD = [['one'], ['two', 'two', 'not'], ['before', 'after', 'first', 'two', 'twice'], ['before', 'after', 'first', 'twice', 'but', 'side', 'nor'], ['before', 'after', 'but', 'side', 'nor', 'cond', 'cond']];
/** Une consigne : la phrase, les neuf formes, et les groupes à toucher, dans l'ordre. Dans un groupe, l'ordre est libre. */
export const order = (r, i) => {
  const lv = i < 2 ? 0 : i < 4 ? 1 : i < 7 ? 2 : i < 11 ? 3 : 4, all = []; for (let f = 0; f < 4; f++) for (let h = 0; h < 4; h++) for (let s = 0; s < 2; s++) all.push({ f, h, s });
  for (; ;) {
    const kind = r.pick(HARD[lv]), l = r.shuffle(all).slice(0, 9).map(e => ({ ...e })), [a, b] = r.shuffle([...Array(9).keys()]), A = l[a], B = l[b], ua = names(r, l, A), ub = names(r, l, B), x = le(A, ua), y = le(B, ub), out = (say, go) => ({ l, say, go, kind });
    if (kind === 'one') return out(`Touche ${x}.`, [[a]]); if (kind === 'two') return out(`Touche ${x}, puis ${y}.`, [[a], [b]]); if (kind === 'not') return out(`Ne touche pas ${x}, touche ${y}.`, [[b]]); if (kind === 'before') return out(`Avant de toucher ${x}, touche ${y}.`, [[b], [a]]); if (kind === 'after') return out(`Touche ${x} après avoir touché ${y}.`, [[b], [a]]); if (kind === 'first') return out(`Touche ${x}, mais ${y} d'abord.`, [[b], [a]]); if (kind === 'twice') return out(`Touche ${x} deux fois, puis ${y}.`, [[a], [a], [b]]);
    const g = FORMS[A.f][2], same = l.map((e, j) => e.f === A.f ? j : -1).filter(j => j >= 0);
    if (kind === 'but') { if (same.length < 3 || same.length > 4) continue; const by = same.filter(j => l[j].h === A.h).length === 1 ? INKS[A.h][1 + g] : same.filter(j => l[j].s === A.s).length === 1 ? SIZE[A.s][g] : null; if (!by) continue; return out(`Touche ${g ? 'toutes les' : 'tous les'} ${FORMS[A.f][1]}, sauf ${g ? 'la' : 'le'} ${by}.`, [same.filter(j => j !== a)]); }
    if (kind === 'nor') { const o = [...new Set(same.map(j => l[j].h).filter(h => h !== A.h))]; if (o.length !== 2 || same.filter(j => l[j].h === A.h).length !== 1) continue; return out(`Touche ${g ? 'l\'' : 'le '}${FORMS[A.f][0]} qui n'est ni ${INKS[o[0]][1 + g]} ni ${INKS[o[1]][1 + g]}.`, [[a]]); }
    if (kind === 'side') { const d = r.int(4), X = a % 3 + DIR[d][0], Y = (a / 3 | 0) + DIR[d][1]; if (X < 0 || Y < 0 || X > 2 || Y > 2) continue; return out(`Touche la forme juste ${['au-dessus', 'à droite', 'en dessous', 'à gauche'][d]} ${du(A, ua)}.`, [[Y * 3 + X]]); }
    const yes = r() < .5, C = r.pick(yes ? l : r.shuffle([...all])), use = r() < .5 ? { h: 1 } : { h: 1, s: 1 }, is = match(l, C, use).length > 0; if (is !== yes) continue; return out(`S'il y a ${un(C, use)}, touche ${x}. Sinon, touche ${y}.`, [[is ? a : b]]);
  }
};
/** Une forme centrée en x, y, dans une case de côté z. */
const shape = (c, { f, h, s }, x, y, z, k = 1) => { const r = z * (s ? .4 : .22) * k; if (r <= 0) return; c.fillStyle = COL[INKS[h][0]]; c.beginPath(); if (f === 0) c.arc(x, y, r, 0, 7); else if (f === 1) c.roundRect(x - r * .9, y - r * .9, r * 1.8, r * 1.8, r * .2); else { c.lineJoin = 'round'; if (f === 2) for (const [a, b] of [[0, -1], [1, .78], [-1, .78]]) c.lineTo(x + a * r, y + b * r + r * .08); else for (let i = 0; i < 10; i++) { const e = i % 2 ? r * .5 : r * 1.12, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * e, y + r * .08 + Math.sin(a) * e); } c.closePath(); } c.fill(); };
/** La phrase sur deux ou trois lignes, aussi grande que possible. */
const wrap = (c, s, w, h) => { for (let z = 28; ; z--) { c.font = `800 ${z}px Lexend, sans-serif`; const l = ['']; for (const e of s.split(' ')) { const t = l.at(-1) ? l.at(-1) + ' ' + e : e; if (c.measureText(t).width > w && l.at(-1)) l.push(e); else l[l.length - 1] = t; } if (z <= 16 || l.length * z * 1.25 <= h && l.every(e => c.measureText(e).width <= w)) return [z, l]; } };
class Consigne extends Quiz {
  constructor(g) { super(g, order, { goal: 16, wait: 380, stun: 1100 }); }
  fresh() { this.k = 0; this.got = []; this.hits = []; this.bad = -1; this.lay = null; }
  place() { const b = this.box, lie = this.lie = b.w > b.h * 1.15; this.lay = null; this.A = lie ? { x: b.x + 8, y: b.y + 10, w: b.w * .44, h: b.h - 20 } : { x: b.x + 18, y: b.y + 2, w: b.w - 36, h: Math.min(118, b.h * .26) }; this.G = lie ? fit({ x: b.x + b.w * .48, y: b.y + 8, w: b.w * .5, h: b.h - 16 }, 3, 3, 120) : fit({ x: b.x + 14, y: this.A.y + this.A.h + 6, w: b.w - 28, h: b.h - this.A.h - 18 }, 3, 3, 122, .3); }
  mid(j) { return [this.G.x + (j % 3 + .5) * this.G.q, this.G.y + ((j / 3 | 0) + .5) * this.G.q]; }
  down(p) { const { G } = this, x = Math.floor((p.x - G.x) / G.q), y = Math.floor((p.y - G.y) / G.q); if (x < 0 || y < 0 || x > 2 || y > 2 || this.busy) return; this.tap(y * 3 + x); } key(e) { const v = +e.key - 1; if (v >= 0 && v < 9 && !this.busy) this.tap(v); }
  tap(j) {
    const { g, q } = this, set = q.go[this.k], n = performance.now(), [x, y] = this.mid(j); if (this.got.includes(j) && set.length > 1) return; this.hits.push([j, n]); if (!set.includes(j)) { this.bad = j; this.got = []; this.k = 0; this.wrong(); return; }
    this.got.push(j); if (this.got.length < set.length) { g.note(this.got.length + 2, { vol: .6 }); g.buzz('click'); return; } this.k++; this.got = set.length > 1 ? this.got : []; if (this.k < q.go.length) { this.got = []; g.note(this.k + 2, { vol: .6 }); g.buzz('click'); return; } this.right(x, y - 30);
  }
  paint(c, b, dt, n, k) {
    const { q, G, A, g } = this, z = G.q; if (this.pilot && g.live() && !this.busy && n - Math.max(this.t + 900, this.pn ?? 0) > 380) { this.pn = n; const l = q.go[this.k].filter(j => !this.got.includes(j)); this.tap(l[0]); } this.lay ??= wrap(c, q.say, A.w, A.h); const [s, l] = this.lay; l.forEach((e, i) => text(c, e, A.x + A.w / 2, A.y + A.h / 2 + (i - (l.length - 1) / 2) * s * 1.25, s, T.ink, { w: 800 }));
    q.l.forEach((e, j) => { const [x, y] = this.mid(j), h = this.hits.findLast?.(o => o[0] === j) ?? this.hits.filter(o => o[0] === j).at(-1), a = h ? clamp((n - h[1]) / 220, 0, 1) : 1, red = this.bad === j && n < this.stop, done = h && !red && n > 0 && (this.got.includes(j) || this.won || q.go.slice(0, this.k).some(o => o.includes(j))), w = z * .94; box(c, x - w / 2, y - w / 2, w, w, z * .13, red ? shade(COL[1], T.dark ? -.45 : .55) : T.panel); if (done) { c.strokeStyle = T.ink; c.lineWidth = z * .045; c.beginPath(); c.roundRect(x - w / 2 + 2, y - w / 2 + 2, w - 4, w - 4, z * .11); c.stroke(); } shape(c, e, x + (red ? Math.sin(n / 22) * 3 : 0), y, z, k * (1 - Math.sin(a * Math.PI) * .14)); });
  }
}
export const consigne = {
  id: 'consigne', name: 'La consigne', cat: 'tests', apt: 'mots', par: 13, secs: 60, rule: 'Lis la phrase et touche les bonnes formes, dans le bon ordre.',
  how: 'Avant de toucher le rond rouge, touche le petit carré bleu : la phrase dit quoi toucher, et dans quel ordre. D\'abord une forme, puis deux, puis les petits mots qui changent tout : sauf, ni, avant, sinon. Se tromper fait attendre un instant, et la phrase recommence du début.',
  art: O(5.5, 17.5, 4, 'R') + Q(14.5, 13.5, 8, 'B', 1.4) + L('M2.500 3.500H21.500M2.500 8H14', 'K', 2.2), client: g => new Consigne(g), bot: paced(3.2, 5.6, 2.9, { miss: .1, stun: 1.6 }),
  demo: [4.6, (c, t) => { const l = [{ f: 2, h: 2, s: 1 }, { f: 0, h: 0, s: 1 }, { f: 1, h: 1, s: 1 }, { f: 0, h: 3, s: 0 }, { f: 3, h: 2, s: 1 }, { f: 1, h: 0, s: 0 }], xy = j => [19 + j % 3 * 31, 53 + (j / 3 | 0) * 31]; text(c, 'Avant le rond rouge,', 50, 11, 8.8, T.ink, { w: 800, max: 96 }); text(c, 'touche le carré bleu.', 50, 24, 8.8, T.ink, { w: 800, max: 96 }); l.forEach((e, j) => { const [x, y] = xy(j), on = j === 2 && t > 1.9 || j === 1 && t > 3; box(c, x - 14, y - 14, 28, 28, 4.5, T.cell); if (on) { c.strokeStyle = T.ink; c.lineWidth = 1.8; c.beginPath(); c.roundRect(x - 13, y - 13, 26, 26, 4); c.stroke(); } shape(c, e, x, y, 29); }); const [a, b] = [xy(2), xy(1)], k = io(t, 2.2, 2.9), f = io(t, 1.1, 1.7); tip(c, lerp(lerp(60, a[0], f), b[0], k), lerp(lerp(96, a[1], f), b[1], k) + 3, t > 1.7 && t < 2.1 || t > 2.9 && t < 3.3 ? 1 : 0); }],
};
export { sheet, trip };
