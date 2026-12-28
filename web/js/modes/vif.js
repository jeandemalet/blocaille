import { T, COL, SLOT, text, shade } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { bk } from '../core/turns.js';
import { box, dot, key, press, buzzer, Buzz, buzzBot, inkOn } from '../core/kit.js';
import { k01, io, pop, tip, line } from '../core/mini.js';
import { TOWNS } from '../core/savoirs.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const TAU = Math.PI * 2, hyp = Math.hypot;

/** Au plus vite : une question pour tous, le premier qui trouve marque.
 * make(r, k) ; good(q, a) ; solve(q, r) ; play(c, q, t, v) dans un cadre de size(lie) unités ; hit(q, x, y, v) la réponse touchée, ou n boutons dessinés par lab(c, q, i, s). */
export const vif = G => ({
  id: G.id, name: G.name, rule: G.rule, how: G.how + (G.cat === 'tests' ? '' : ' Des questions surprises valent plus, et la fin compte double.'), art: G.art, demo: G.demo, cat: G.cat ?? 'oeil', trio: G.trio, secs: G.secs ?? 75, referee: true,
  server: buzzer(G.make, G.good, { gap: G.gap ?? 1.5, max: G.max ?? 22, pts: G.pts, plain: G.cat === 'tests' }), client: g => new Vif(g, G), bot: buzzBot(G.make, G.solve, G.slow, G.fast, { hard: G.hard, hold: G.hold }),
});
export class Vif extends Buzz {
  constructor(g, G) { super(g, G.make, G.good, { stun: G.stun ?? 1600 }); this.G = G; this.worth = G.pts ? 2 : 3; this.pick = []; }
  get age() { return (performance.now() - this.t) / 1000; }
  fresh() { this.pick = []; this.no = null; this.st = {}; }
  place() {
    if (!this.q) return; const A = this.g.area, G = this.G, q = this.q, lie = A.w > A.h * 1.15, n = G.n?.(q) ?? 0, top = this.extra ? 78 + (this.under ?? 0) : 48; let R = { x: A.x + 14, y: A.y + top, w: A.w - 28, h: A.h - top - 16 }; this.lie = lie;
    this.but = []; if (n) {
      const C = G.col || G.duo && !lie ? 1 : lie || G.wide ? 2 : n > 4 ? 3 : G.row ? n : 2, N = Math.ceil(n / C), gap = 11; let w, h; if (lie) { const W = G.flat ? Math.min(R.w, 560) : Math.min(R.w * .46, 380); if (G.flat) R.x -= (R.w - W) / 2; h = Math.min((R.h + gap) / N - gap, 128); w = (W + gap) / C - gap; const y = R.y + (R.h - N * (h + gap) + gap) / 2; for (let i = 0; i < n; i++) this.but.push({ x: R.x + R.w - W + i % C * (w + gap), y: y + (i / C | 0) * (h + gap), w, h }); R.w -= W + 18; }
      else { const W = Math.min(R.w, 460); w = (W + gap) / C - gap; h = G.col ? Math.min(R.h * .2, 92) : G.duo ? Math.min(R.h * .34, 190) : G.flat ? Math.min(w * .82, R.h * .36, 170) : Math.min(w * (G.wide ? .5 : .8), R.h * (N > 1 ? .2 : .24), 140); const y = G.flat ? R.y + (R.h - N * (h + gap) + gap) * .42 : R.y + R.h - N * (h + gap) + gap, x = R.x + (R.w - W) / 2; for (let i = 0; i < n; i++) this.but.push({ x: x + i % C * (w + gap), y: y + (i / C | 0) * (h + gap), w, h }); R.h -= N * (h + gap) + 8; }
    }
    const [w, h] = G.size?.(R.w > R.h * 1.1) ?? [100, 100], u = Math.min(R.w / w, R.h / h, 6.4); this.S = { x: R.x + (R.w - w * u) / 2, y: R.y + (R.h - h * u) / 2, u, w, h };
  }
  at(x, y) { return { x: this.S.x + x * this.S.u, y: this.S.y + y * this.S.u }; }
  spot(a) { if (this.but.length) { const b = this.but[a]; return b && { x: b.x + b.w / 2, y: b.y + b.h / 2 }; } const e = this.G.where?.(this.q, a, this); return e && this.at(...e); }
  down(p) { if (this.busy || this.age < (this.G.hold?.(this.q) ?? 0)) return; const b = press(this.but, p); if (b) return this.try(this.but.indexOf(b)); if (this.but.length) return; const a = this.G.hit(this.q, (p.x - this.S.x) / this.S.u, (p.y - this.S.y) / this.S.u, this); if (a !== undefined && a !== null) this.try(a); }
  key(e) { const i = +e.key - 1; if (this.but?.[i] && !this.busy && this.age > (this.G.hold?.(this.q) ?? 0)) this.try(i); }
  try(a) { if (!this.good(this.q, a)) this.no = { a, t: performance.now() }; this.say(a); this.pick = []; }
  /** Un choix de plus : touché deux fois, il s'annule. */
  add(i, n) { const l = this.pick, j = l.indexOf(i); if (j >= 0) { l.splice(j, 1); this.g.sfx('tap', { rate: .8 }); return; } l.push(i); this.g.sfx('pick'); this.g.buzz('click'); if (l.length === n) return [...l]; }
  paint(c, b, dt, n) {
    const { G, q, S, g } = this, t = this.age, hold = G.hold?.(q) ?? 0; text(c, G.title(q, t), g.W / 2, b.y + 22, 25, T.ink, { w: 800, max: g.W - 28 }); c.save(); c.translate(S.x, S.y); c.scale(S.u, S.u); G.play(c, q, t, this); c.restore();
    this.but.forEach((o, i) => { const ok = this.end && this.end.by !== null && i === this.end.a, no = bad(this, i), k = this.end ? 1 : ease.back(clamp((t - hold - i * .05) / .25, 0, 1)); if (k <= 0) return; c.save(); c.translate(o.x + o.w / 2, o.y + o.h / 2); c.scale(k, k); c.translate(-o.x - o.w / 2, -o.y - o.h / 2); if (no) c.globalAlpha = .4; key(c, o, c => G.lab(c, q, i, Math.min(o.w, o.h), ok ? inkOn(SLOT[this.end.by]) : T.ink, o, this), { col: ok ? COL[SLOT[this.end.by]] : T.panel }); if (no) { c.globalAlpha = 1; nope(c, o.x + o.w - 8, o.y + 8, 13); } c.restore(); });
  }
}

/* ---------- Signes ---------- */
const star = (r, k = .45, n = 5) => Array.from({ length: 2 * n }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / n, R = i % 2 ? r * k : r; return [Math.cos(a) * R, Math.sin(a) * R]; });
const poly = (c, l) => { c.beginPath(); for (const [x, y] of l) c.lineTo(x, y); c.closePath(); c.fill(); };
/** Douze formes simples, dans un rayon r autour de (x, y). */
export const SIGNS = 12;
export function sign(c, k, x, y, r, col, rot = 0) {
  if (r <= 0) return; c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.fillStyle = c.strokeStyle = typeof col === 'number' ? COL[col] : col; c.lineJoin = 'round';
  switch (k) {
    case 0: c.beginPath(); c.roundRect(-r * .8, -r * .8, r * 1.6, r * 1.6, r * .25); c.fill(); break;
    case 1: c.beginPath(); c.arc(0, 0, r * .92, 0, 7); c.fill(); break;
    case 2: poly(c, [[0, -r], [r * .95, r * .75], [-r * .95, r * .75]]); break;
    case 3: poly(c, star(r * 1.08)); break;
    case 4: c.beginPath(); c.moveTo(0, r * .9); c.bezierCurveTo(-r * 1.75, -r * .2, -r * .8, -r * 1.35, 0, -r * .42); c.bezierCurveTo(r * .8, -r * 1.35, r * 1.75, -r * .2, 0, r * .9); c.fill(); break;
    case 5: poly(c, [[0, -r], [r * .74, 0], [0, r], [-r * .74, 0]]); break;
    case 6: c.fillRect(-r * .32, -r * .95, r * .64, r * 1.9); c.fillRect(-r * .95, -r * .32, r * 1.9, r * .64); break;
    case 7: c.beginPath(); c.arc(r * .22, 0, r * .98, -1.05, 1.05, true); c.arc(r * .62, 0, r * .86, 1.67, -1.67); c.closePath(); c.fill(); break;
    case 8: c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * .35, -r * .35, r * .78, 0, r * .72, r * .35); c.arc(0, r * .28, r * .72, .1, Math.PI - .1); c.bezierCurveTo(-r * .78, 0, -r * .35, -r * .35, 0, -r); c.fill(); break;
    case 9: poly(c, [[r * .25, -r], [-r * .7, r * .18], [-r * .08, r * .18], [-r * .3, r], [r * .7, -r * .22], [r * .06, -r * .22]]); break;
    case 10: poly(c, [[0, -r], [r, -r * .1], [r * .7, -r * .1], [r * .7, r * .85], [-r * .7, r * .85], [-r * .7, -r * .1], [-r, -r * .1]]); break;
    case 11: c.lineWidth = r * .42; c.beginPath(); c.arc(0, 0, r * .68, 0, 7); c.stroke(); break;
  } c.restore();
}
const HUES = [1, 2, 3, 5, 6, 7], frame = (c, x, y, r, col, w = 1.6) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };
/** Une croix sur la mauvaise réponse. */
const nope = (c, x, y, r) => { dot(c, x, y, r, COL[1]); c.strokeStyle = '#fff'; c.lineWidth = r * .3; c.lineCap = 'round'; const d = r * .38; c.beginPath(); c.moveTo(x - d, y - d); c.lineTo(x + d, y + d); c.moveTo(x + d, y - d); c.lineTo(x - d, y + d); c.stroke(); };
const bad = (v, a) => v.no && performance.now() < v.stop && (a === undefined || v.no.a === a);
const won = v => v.end && v.end.by !== null ? COL[SLOT[v.end.by]] : null;

/* ---------- Le point commun ----------
 * Deux ronds pleins de signes, un seul est dans les deux. */
const discs = q => q.lie ? [[38, 38], [114, 38]] : [[50, 38], [50, 115]], seats = (l, r) => { const n = l.length, a0 = r() * TAU, core = n > 5; return l.map((s, i) => { const a = a0 + i / (core ? n - 1 : n) * TAU, z = core && !i ? 0 : 23; return { s, x: Math.cos(a) * z + r.range(-1.5, 1.5), y: Math.sin(a) * z + r.range(-1.5, 1.5), r: r.range(6, 8.6), rot: r.range(-.7, .7) }; }); };
export const commun = vif({
  id: 'commun', name: 'Le point commun', rule: 'Un seul signe est dans les deux ronds. Trouve-le avant les autres.',
  how: 'Même forme et même couleur : il y en a un, et un seul, qui se trouve des deux côtés. Touche-le dans l\'un des deux ronds. Le premier marque, une erreur te bloque un instant.',
  art: O(7.5, 12, 7, 'G') + O(16.5, 12, 7, 'B') + P('M12 6.600A7 7 0 0 1 12 17.400A7 7 0 0 1 12 6.600Z', 'Y'),
  make(r, k) { const n = Math.min(8, 5 + (k >> 2)), all = []; for (let s = 0; s < SIGNS; s++) for (const h of HUES) all.push(s * 10 + h); r.shuffle(all); const x = all.pop(), A = [x], B = [x]; while (A.length < n) { const a = all.pop(); if (a % 10 !== x % 10 || r() < .5) A.push(a); } while (B.length < n) { const t = r.pick(A), b = all.find(v => !A.includes(v) && !B.includes(v) && (v % 10 === t % 10 || (v / 10 | 0) === (t / 10 | 0))) ?? all.find(v => !A.includes(v) && !B.includes(v)); B.push(b); all.splice(all.indexOf(b), 1); } return { x, d: [seats(r.shuffle(A), r), seats(r.shuffle(B), r)] }; },
  title: () => 'Lequel est dans les deux ?', size: lie => lie ? [152, 76] : [100, 153], good: (q, a) => Array.isArray(a) && q.d[a[0]]?.[a[1]]?.s === q.x, solve: q => [0, q.d[0].findIndex(e => e.s === q.x)], slow: 9, fast: 3,
  play(c, q, t, v) { q.lie = v.S.w > v.S.h; discs(q).forEach(([X, Y], i) => { const k = ease.back(k01(t, i * .1, .3 + i * .1)); dot(c, X, Y, 36.5 * k, T.panel); for (const e of q.d[i]) { sign(c, e.s / 10 | 0, X + e.x * k, Y + e.y * k, e.r * k, e.s % 10, e.rot); if (e.s === q.x && v.end) frame(c, X + e.x, Y + e.y, 10.5, won(v) ?? T.ink, 1.8); } if (bad(v) && v.no.a[0] === i) { const e = q.d[i][v.no.a[1]]; nope(c, X + e.x + e.r * .8, Y + e.y - e.r * .8, 3.4); } }); },
  hit(q, x, y) { let b = null, m = 11.5; discs(q).forEach(([X, Y], i) => q.d[i].forEach((e, j) => { const d = hyp(X + e.x - x, Y + e.y - y); if (d < m) { m = d; b = [i, j]; } })); return b; }, where: (q, a) => { const [X, Y] = discs(q)[a[0]], e = q.d[a[0]][a[1]]; return [X + e.x, Y + e.y]; },
  demo: [3.4, (c, t) => { const A = [[3, 1, -10, -9], [1, 2, 9, -8], [9, 3, -9, 9], [4, 7, 10, 9]], B = [[8, 2, -9, -8], [3, 7, 9, -9], [9, 3, 9, 8], [6, 5, -9, 9]]; [[26, 50, A], [74, 50, B]].forEach(([X, Y, l]) => { dot(c, X, Y, 22.5, T.cell); l.forEach(([s, h, x, y]) => sign(c, s, X + x, Y + y, 5.8, h, x * .03)); }); if (t > 1.9) for (const [x, y] of [[17, 59], [83, 58]]) frame(c, x, y, 8 + 4 * (1 - pop(t, 1.9)), COL[2], 2); if (t > 1.1 && t < 2.5) tip(c, 83, 58, k01(t, 1.6, 1.85)); }],
});

/* ---------- L'intrus ---------- */
const TWIST = ['tint', 'turn', 'form', 'size', 'flip'], NEAR = [[0, 11], [1, 11], [2, 5], [3, 6], [10, 2], [8, 1], [4, 8]];
export const intrus = vif({
  id: 'intrus', name: 'L\'intrus', rule: 'Tous pareils, sauf un. Touche-le avant les autres.',
  how: 'Une grille de signes identiques où un seul triche : un peu plus clair, un peu tourné, un peu plus petit. La grille s\'agrandit et la différence rétrécit.',
  art: [[4.5, 4.5], [12, 4.5], [19.5, 4.5], [4.5, 12], [19.5, 12], [4.5, 19.5], [12, 19.5], [19.5, 19.5]].map(([x, y]) => O(x, y, 2.9, 'B')).join('') + Q(9.200, 9.200, 5.6, 'R', .8),
  make(r, k) { const n = Math.min(7, 3 + (k >> 1)), kind = TWIST[k ? r.int(5) : 0], h = r.pick(HUES), [s, z] = r.pick(NEAR), hard = Math.min(1, k / 12); return { n, x: r.int(n * n), kind, h, s: kind === 'turn' ? r.pick([2, 8, 9, 10]) : kind === 'flip' ? r.pick([7, 9]) : s, z, d: lerp(1, .5, hard), rot: kind === 'form' ? 0 : r.pick([0, 0, .5]) }; },
  title: () => 'Trouve l\'intrus', good: (q, a) => a === q.x, solve: q => q.x, slow: 6.5, fast: 1.7, hard: q => .5 + q.n * .11,
  play(c, q, t, v) { const u = 100 / q.n; for (let i = 0; i < q.n * q.n; i++) { const x = (i % q.n + .5) * u, y = ((i / q.n | 0) + .5) * u, k = ease.back(k01(t, (i % q.n + (i / q.n | 0)) * .02, .22 + (i % q.n + (i / q.n | 0)) * .02)), odd = i === q.x; let r = u * .34 * k, col = COL[q.h], s = q.s, a = q.rot; box(c, x - u * .47, y - u * .47, u * .94, u * .94, u * .16, odd && v.end ? won(v) ?? T.line : T.panel); if (odd) { if (q.kind === 'tint') col = shade(COL[q.h], .34 * q.d + .06); else if (q.kind === 'turn') a += .75 * q.d; else if (q.kind === 'form') s = q.z; else if (q.kind === 'size') r *= 1 - .34 * q.d; } c.save(); c.translate(x, y); if (odd && q.kind === 'flip') c.scale(-1, 1); sign(c, s, 0, 0, r, odd && v.end && won(v) ? '#fff' : col, a); c.restore(); if (bad(v, i)) nope(c, x + u * .36, y - u * .36, u * .13); } },
  hit(q, x, y) { const u = 100 / q.n, X = Math.floor(x / u), Y = Math.floor(y / u); return X >= 0 && Y >= 0 && X < q.n && Y < q.n ? Y * q.n + X : null; }, where: (q, a) => [(a % q.n + .5) * 100 / q.n, ((a / q.n | 0) + .5) * 100 / q.n],
  demo: [3, (c, t) => { for (let i = 0; i < 9; i++) { const x = 22 + i % 3 * 28, y = 22 + (i / 3 | 0) * 28, on = i === 5; box(c, x - 13, y - 13, 26, 26, 4.5, on && t > 1.8 ? COL[2] : T.cell); sign(c, 2, x, y, 9 * pop(t, .05 * i), on && t > 1.8 ? '#fff' : 7, on ? .7 : 0); } if (t > .9 && t < 2.4) tip(c, 78, 50, k01(t, 1.5, 1.75)); }],
});

/* ---------- La paire ---------- */
const card = (c, x, y, w, h, e, col, k = 1) => { if (k <= 0) return; const [s, hue, n] = e, W = w * k, H = h * k; box(c, x - W / 2, y - H / 2, W, H, 3, col ?? T.panel); const r = Math.min(w * (n > 2 ? .128 : .18), h * .3) * k, gap = n > 2 ? 2.35 : 2.3; for (let i = 0; i < n; i++) sign(c, s, x + (i - (n - 1) / 2) * r * gap, y, r, hue); };
const board = v => v.S.w > v.S.h ? [4, 3] : [3, 4], cellAt = (v, i) => { const [C, R] = board(v), [X, Y, W, H] = v.G.cadre?.(v) ?? [0, 0, v.S.w, v.S.h], w = W / C, h = H / R; return [X + (i % C + .5) * w, Y + ((i / C | 0) + .5) * h, w - 3, h - 3]; };
const cards = (r, k, need) => { const S = r.shuffle([...Array(SIGNS).keys()]).slice(0, 3), H = r.shuffle([...HUES]).slice(0, 3), all = r.shuffle([...Array(27).keys()]).map(i => [S[i % 3], H[(i / 3 | 0) % 3], 1 + (i / 9 | 0), i]); return { all }; };
const table = { size: lie => lie ? [150, 88] : [100, 128], play(c, q, t, v) { q.l.forEach((e, i) => { const [x, y, w, h] = cellAt(v, i), on = v.pick.includes(i), ok = v.end && v.end.by !== null && v.end.a.includes(i), no = bad(v) && v.no.a.includes(i), k = ease.back(k01(t, i * .025, .24 + i * .025)); if (on || ok) box(c, x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3, 4, ok ? won(v) : T.ink); card(c, x, y, w, h, e, null, k); if (no) nope(c, x + w / 2 - 2, y - h / 2 + 2, 3.6); }); }, hit(q, x, y, v) { const i = q.l.findIndex((_, i) => { const [X, Y, w, h] = cellAt(v, i); return Math.abs(X - x) < w / 2 + 1.5 && Math.abs(Y - y) < h / 2 + 1.5; }); return i < 0 ? null : v.add(i, this.take); }, where: (q, a, v) => cellAt(v, a.at(-1)) };
export const paires = vif({
  ...table, take: 2, id: 'paires', name: 'La paire', rule: 'Deux cartes sont exactement pareilles. Touche les deux.',
  how: 'Douze cartes, des signes qui se ressemblent : même forme mais pas la même couleur, même couleur mais un de plus. Deux seulement sont vraiment identiques.',
  art: `<g transform="rotate(-10 8 12)">${Q(2, 5, 10, 'G', 2)}</g><g transform="rotate(8 16 12)">${Q(12, 7, 10, 'G', 2)}</g>` + P('M7.300 7L11 13H4Z', 'R') + P('M17 9L20.700 15H13.500Z', 'R'),
  make(r, k) { const { all } = cards(r, k), l = all.slice(0, 11); l.push(l[r.int(11)]); return { l: r.shuffle(l) }; }, title: () => 'Deux cartes identiques', good: (q, a) => Array.isArray(a) && a.length === 2 && a[0] !== a[1] && q.l[a[0]]?.[3] === q.l[a[1]]?.[3], solve(q) { for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) if (q.l[i][3] === q.l[j][3]) return [i, j]; }, slow: 9, fast: 3.2,
  demo: [3.2, (c, t) => { const l = [[3, 1, 2], [5, 2, 1], [3, 2, 2], [5, 1, 2], [3, 1, 2], [5, 1, 1]], on = i => i === 0 ? t > 1.2 : i === 4 && t > 2; l.forEach((e, i) => { const x = 18 + i % 3 * 32, y = 32 + (i / 3 | 0) * 37; if (on(i)) box(c, x - 15.5, y - 17, 31, 34, 4, t > 2 ? COL[2] : T.ink); box(c, x - 13.5, y - 15, 27, 30, 3, T.panel); box(c, x - 13.5, y - 15, 27, 30, 3, T.cell); for (let j = 0; j < e[2]; j++) sign(c, e[0], x + (j - (e[2] - 1) / 2) * 11, y, 4.8, e[1]); }); if (t > .6 && t < 2.6) { const k = io(t, 1.4, 1.85); tip(c, lerp(18, 50, k), lerp(32, 69, k), t < 1.4 ? k01(t, .9, 1.15) : k01(t, 1.8, 2)); } }],
});
const isSet = (a, b, c) => [0, 1, 2].every(i => { const x = a[i] === b[i], y = b[i] === c[i], z = a[i] === c[i]; return x && y || !x && !y && !z; });
const oneSet = l => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) for (let k = j + 1; k < l.length; k++) if (isSet(l[i], l[j], l[k])) return [i, j, k]; return null; };
/** Un témoin : la forme, la couleur ou le nombre de trois cartes, côte à côte. ok : vrai, une coche ; faux, une croix ; rien sinon. flou : la troisième case attend ce nombre-là. */
const temoin = (c, i, x, y, w, h, l, ok, flou) => {
  const q = Math.min(w / 3.5, h * .62), Y = y + h / 2; box(c, x, y, w, h, Math.min(w, h) * .2, T.panel); if (ok !== undefined) { c.strokeStyle = ok ? '#8DB52B' : COL[1]; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x + .8, y + .8, w - 1.6, h - 1.6, Math.min(w, h) * .2); c.stroke(); }
  for (let j = 0; j < 3; j++) { const X = x + w / 2 + (j - 1) * w * .285, v = l[j], a = c.globalAlpha; if (v === undefined) { dot(c, X, Y, q * .16, T.line); continue; } if (j === 2 && flou !== undefined) c.globalAlpha = a * flou; if (v === '=' || v === '≠') text(c, v, X, Y + q * .05, q * .95, T.sub, { w: 800 }); else if (!i) sign(c, v, X, Y, q * .4, T.ink); else if (i === 1) dot(c, X, Y, q * .4, COL[v]); else text(c, String(v), X, Y + q * .06, q * 1.05, T.ink, { w: 800 }); c.globalAlpha = a; }
  if (ok === undefined) return; const r = Math.min(w, h) * .19, X = x + w - r * .8, Z = y + h - r * .5; if (!ok) return nope(c, X, Z, r); dot(c, X, Z, r, '#8DB52B'); line(c, '#fff', r * .32, [X - r * .42, Z + r * .02], [X - r * .1, Z + r * .36], [X + r * .45, Z - r * .32]);
};
const pareil = l => l[0] === l[1] && l[1] === l[2] || new Set(l).size === 3;
/** Les trois témoins de l'accord. Sans carte choisie, les deux premières fois, ils montrent la règle : trois pareils, trois différents, et le raté. */
const temoins = (c, q, t, v) => {
  const lie = v.S.w > v.S.h, fin = v.end && v.end.by !== null ? v.end.a : bad(v) ? v.no.a : null, L = (fin ?? v.pick).map(i => q.l[i]); for (let i = 0; i < 3; i++) {
    const at = lie ? [0, i * 30, 40, 27] : [i * 34, 0, 32, 19], all = [...new Set(q.l.map(e => e[i]))]; let l = L.map(e => e[i]), ok, flou;
    if (fin) ok = pareil(l); else if (!l.length && v.k < 2) { const p = Math.floor(t / 1.7) % 3; l = [[0, 0, 0], [0, 1, 2], [0, 0, 1]][p].map(j => all[j]); ok = p < 2; } else if (l.length === 2) { const eq = l[0] === l[1]; if (v.k < 3) { l.push(eq ? l[0] : all.find(e => !l.includes(e)) ?? '?'); flou = .45 + .2 * Math.sin(t * 7); } else l.push(eq ? '=' : '≠'); }
    temoin(c, i, ...at, l, ok, flou);
  }
};
export const accord = vif({
  ...table, size: lie => lie ? [194, 88] : [100, 152], cadre: v => v.S.w > v.S.h ? [44, 0, 150, 88] : [0, 24, 100, 128], play(c, q, t, v) { table.play.call(this, c, q, t, v); temoins(c, q, t, v); }, take: 3, cat: 'tests', id: 'accord', name: 'L\'accord', rule: 'Trois cartes où forme, couleur et nombre sont tous pareils ou tous différents.', max: 40, secs: 100,
  how: 'Prends trois cartes. Pour la forme, la couleur et le nombre, il faut que ce soit chaque fois trois fois pareil, ou trois fois différent. Deux pareils et un différent : raté. Les trois témoins le disent, et aux trois premières questions ils montrent la carte qui manque.',
  art: Q(1, 6, 6.6, 'R', 1.4) + Q(8.7, 6, 6.6, 'B', 1.4) + Q(16.4, 6, 6.6, 'Y', 1.4) + L('M4 18.500H20', 'K', 2.6),
  make(r, k) { for (; ;) { const l = cards(r, k).all.slice(0, 12); if (oneSet(l)) return { l }; } }, title: () => 'Trouve trois cartes', good: (q, a) => Array.isArray(a) && a.length === 3 && new Set(a).size === 3 && a.every(i => q.l[i]) && isSet(...a.map(i => q.l[i])), solve: q => oneSet(q.l), slow: 24, fast: 8,
  demo: [5.4, (c, t) => { const l = [[1, 1, 1], [3, 2, 2], [1, 2, 3], [1, 2, 2], [5, 3, 2], [1, 3, 3]], S = [0, 3, 5]; l.forEach((e, i) => { const x = 18 + i % 3 * 32, y = 17 + (i / 3 | 0) * 31, j = S.indexOf(i); if (j >= 0 && t > .5 + j * .6) box(c, x - 15.5, y - 14.5, 31, 29, 4, t > 3.6 ? COL[2] : T.ink); box(c, x - 13.5, y - 12.5, 27, 25, 3, T.cell); for (let j = 0; j < e[2]; j++) sign(c, e[0], x + (j - (e[2] - 1) / 2) * 8.4, y, 3.7, e[1]); });
    for (let i = 0; i < 3; i++) temoin(c, i, 2 + i * 32.5, 70, 31, 20, S.map(j => l[j][i]).slice(0, clamp(Math.floor((t - .5) / .6) + 1, 0, 3)), t > 2.4 + i * .4 ? true : undefined); }],
});

/* ---------- L'unique ---------- */
export const unique = vif({
  id: 'unique', name: 'L\'unique', rule: 'Chaque signe est là au moins deux fois, sauf un. Lequel ?',
  how: 'Un grand désordre de signes. Tous ont un jumeau quelque part, sauf un seul. Touche celui qui est tout seul.',
  art: O(5, 5, 3.4, 'B') + O(19, 7, 3.4, 'B') + O(12, 19.5, 3.400, 'B') + Q(2, 13, 6, 'Y') + Q(16.500, 14, 6, 'Y') + P('M12 6.500L15.500 13H8.500Z', 'R'),
  make(r, k) { const n = Math.min(12, 5 + (k >> 1)), all = []; for (let s = 0; s < SIGNS; s++) for (const h of HUES) all.push([s, h]); r.shuffle(all); const l = [all[0]]; for (let i = 1; i <= n; i++) { l.push(all[i], all[i]); if (r() < .3 && l.length < 24) l.push(all[i]); } const p = []; let R = 14; while (p.length < l.length) { let ok = false; for (let t = 0; t < 60 && !ok; t++) { const x = r.range(8, 92), y = r.range(8, 92); if (p.every(e => hyp(e[0] - x, e[1] - y) > R)) { p.push([x, y]); ok = true; } } if (!ok) R *= .95; } return { l: l.map((e, i) => ({ s: e[0], h: e[1], x: p[i][0], y: p[i][1], r: R * .42, rot: r.range(-.6, .6) })) }; },
  title: () => 'Lequel est tout seul ?', good: (q, a) => a === 0, solve: () => 0, slow: 12, fast: 4, max: 28,
  play(c, q, t, v) { q.l.forEach((e, i) => { const k = ease.back(k01(t, i % 7 * .03, .25 + i % 7 * .03)); if (!i && v.end) dot(c, e.x, e.y, e.r * 1.6, won(v) ?? T.line); sign(c, e.s, e.x, e.y, e.r * k, !i && won(v) ? '#fff' : e.h, e.rot); if (bad(v, i)) nope(c, e.x + e.r, e.y - e.r, 3.4); }); },
  hit(q, x, y) { let b = null, m = 9; q.l.forEach((e, i) => { const d = hyp(e.x - x, e.y - y); if (d < m) { m = d; b = i; } }); return b; }, where: q => [q.l[0].x, q.l[0].y],
  demo: [3.2, (c, t) => { [[20, 24, 3, 1], [72, 70, 3, 1], [50, 18, 8, 2], [22, 72, 8, 2], [82, 26, 4, 7], [46, 84, 4, 7], [50, 50, 9, 6]].forEach(([x, y, s, h], i) => { const on = i === 6 && t > 1.9; if (on) dot(c, x, y, 15 * pop(t, 1.9), COL[2]); sign(c, s, x, y, 9 * pop(t, i * .06), on ? '#fff' : h, (i - 3) * .12); }); if (t > 1 && t < 2.5) tip(c, 50, 50, k01(t, 1.6, 1.85)); }],
});

/* ---------- La majorité ---------- */
export const majorite = vif({
  id: 'majorite', name: 'La majorité', rule: 'Quelle couleur est la plus nombreuse ? À l\'œil, sans compter.', row: true, gap: 1.8,
  how: 'Une foule de blocs qui bougent, quatre couleurs. L\'une d\'elles est un peu plus nombreuse que les autres : touche-la en bas avant tout le monde.',
  art: Q(2, 2, 5.5, 'R') + Q(9, 4, 5.5, 'B') + Q(16, 2, 5.5, 'R') + Q(3, 10, 5.5, 'Y') + Q(10, 11, 5.500, 'R') + Q(17, 9.5, 5.5, 'B') + Q(2, 17.500, 5.5, 'R') + Q(16, 17, 5.5, 'R'),
  make(r, k) { const hs = r.shuffle([...HUES]).slice(0, 4), gap = Math.max(1, 5 - (k >> 1)), m = 11 + r.int(6), ns = r.shuffle([m, m - gap, m - gap - r.int(3), m - gap - 1 - r.int(4)]), l = []; ns.forEach((n, i) => { for (let j = 0; j < n; j++) { let b = null, m = -1; for (let z = 0; z < 7; z++) { const x = r.range(6, 94), y = r.range(6, 94), d = l.reduce((a, e) => Math.min(a, hyp(e.x - x, e.y - y)), 99); if (d > m) { m = d; b = [x, y]; } } l.push({ i, x: b[0], y: b[1], a: r() * TAU, v: r.range(.8, 2.6) }); } }); return { hs, ns, l: r.shuffle(l) }; },
  title: () => 'Quelle couleur domine ?', n: () => 4, good: (q, a) => q.ns[a] === Math.max(...q.ns), solve: (q, r) => q.ns.indexOf(Math.max(...q.ns)), slow: 6, fast: 2.2,
  lab: (c, q, i, s, ink) => { bk(c, -s * .27, -s * .27, s * .54, q.hs[i]); }, play(c, q, t, v) { for (const e of q.l) { const f = u => { const m = ((u - 6) % 176 + 176) % 176; return 6 + (m > 88 ? 176 - m : m); }, x = f(e.x + Math.cos(e.a) * e.v * t), y = f(e.y + Math.sin(e.a) * e.v * t), dim = v.end && e.i !== v.end.a && v.end.by !== null; bk(c, x - 4, y - 4, 8, q.hs[e.i], ease.back(k01(t, 0, .25)), dim ? .15 : 1); } },
  demo: [3.2, (c, t) => { const l = [1, 1, 2, 1, 3, 1, 2, 1, 3, 1, 2, 1, 1]; l.forEach((h, i) => { const x = 12 + (i * 37 % 78) + Math.sin(t * 1.5 + i) * 3, y = 10 + (i * 23 % 52) + Math.cos(t * 1.3 + i * 2) * 3; bk(c, x, y, 10, h, 1, t > 2 && h !== 1 ? .2 : 1); }); [3, 1, 2].forEach((h, i) => { box(c, 14 + i * 26, 76, 20, 20, 4, i === 1 && t > 2 ? COL[2] : T.cell); bk(c, 18.5 + i * 26, 80.5, 11, h); }); if (t > 1.2 && t < 2.6) tip(c, 50, 86, k01(t, 1.7, 1.95)); }],
});

/* ---------- Les fils ---------- */
const LV = 5, FX = (q, s) => 100 / q.n * (s + .5), strand = (c, q, i, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(FX(q, q.p[0][i]), 10); for (let j = 1; j <= LV; j++) { const a = FX(q, q.p[j - 1][i]), b = FX(q, q.p[j][i]), y = 10 + (j - 1) * 80 / LV, Y = y + 80 / LV; c.bezierCurveTo(a, y + 80 / LV * .6, b, Y - 80 / LV * .6, b, Y); } c.stroke(); };
export const fils = vif({
  id: 'fils', name: 'Les fils', rule: 'Suis le fil depuis le bloc. Où arrive-t-il ?',
  how: 'Des fils emmêlés, tous de la même couleur. Le bloc est accroché à l\'un d\'eux : suis-le des yeux et touche l\'arrivée avant les autres.',
  art: Q(2, 1, 6, 'R') + L('M5 7C5 14 19 10 19 20M19 3C19 12 5 9 5 20M12 3C12 12 12 12 12 20', 'K', 2.2) + O(19, 21, 2.4, 'R'),
  make(r, k) { const n = Math.min(7, 4 + (k >> 2)), p = []; p.push(r.shuffle([...Array(n).keys()])); while (p.length <= LV) { const a = p.at(-1), b = r.shuffle([...a]); if (b.every((s, i) => Math.abs(s - a[i]) < 3) && b.some((s, i) => s !== a[i])) p.push(b); } return { n, p, i: r.int(n), h: r.pick(HUES), o: r.shuffle([...Array(n).keys()]) }; }, title: () => 'Où arrive le fil ?',
  good: (q, a) => a === q.p[LV][q.i], solve: q => q.p[LV][q.i], slow: 8.5, fast: 3,
  play(c, q, t, v) { for (const i of v.end ? [...q.o.filter(i => i !== q.i), q.i] : q.o) { strand(c, q, i, T.bg, 5.4); strand(c, q, i, v.end && i === q.i ? won(v) ?? COL[q.h] : T.sub, 2.5); } for (let s = 0; s < q.n; s++) { const on = v.end && s === q.p[LV][q.i], no = bad(v, s), x = FX(q, s); dot(c, x, 10, 2.6, T.sub); dot(c, x, 93, 6.6, on ? won(v) ?? COL[q.h] : T.ink); dot(c, x, 93, 4.4, on ? '#fff' : T.panel); if (no) nope(c, x, 93, 4.4); } const x = FX(q, q.p[0][q.i]), k = 1 + Math.sin(t * 7) * .07; bk(c, x - 6, 0, 12, q.h, k * ease.back(k01(t, 0, .25))); },
  hit(q, x, y) { const s = Math.floor(x / (100 / q.n)); return y > 78 && s >= 0 && s < q.n ? s : null; }, where: (q, a) => [FX(q, a), 93],
  demo: [3.4, (c, t) => { const q = { n: 3, p: [[0, 1, 2], [1, 0, 2], [2, 0, 1], [2, 1, 0], [1, 2, 0], [0, 2, 1]], i: 0 }, e = t > 2.1; for (const i of [1, 2, 0]) { strand(c, q, i, T.panel, 6.5); strand(c, q, i, e && !i ? COL[2] : T.sub, 3); } for (let s = 0; s < 3; s++) { dot(c, FX(q, s), 92, 7, e && !s ? COL[2] : T.ink); dot(c, FX(q, s), 92, 4.6, e && !s ? '#fff' : T.panel); } bk(c, FX(q, 0) - 7, 2, 14, 1); if (t > 1.2 && t < 2.7) tip(c, FX(q, 0), 92, k01(t, 1.8, 2.05)); }],
});

/* ---------- Qui manque ---------- */
const seeM = q => 1.6 + q.l.length * .16, ring = (n, i, turn) => { const a = -Math.PI / 2 + i / n * TAU + turn, z = n > 7 && i % 2 ? 24 : 37; return [50 + Math.cos(a) * z, 50 + Math.sin(a) * z]; };
export const manque = vif({
  id: 'manque', name: 'Qui manque ?', cat: 'tete', rule: 'Regarde bien. Ils reviennent mélangés, et l\'un a disparu.', hold: q => seeM(q) + .55,
  how: 'Des signes restent affichés deux secondes, puis ils changent de place et l\'un d\'eux s\'en va. Lequel ? Il y en a de plus en plus à retenir.',
  art: Q(2, 2, 7, 'B') + Q(15, 2, 7, 'Y') + Q(2, 15, 7, 'O') + L('M15.500 15.500H21.500V21.500H15.500Z', 'G', 1.8) + L('M17 17L20 20M20 17L17 20', 'R', 1.8),
  make(r, k) { const n = Math.min(11, 5 + (k >> 1)), all = []; for (let s = 0; s < SIGNS; s++) all.push([s, r.pick(HUES)]); r.shuffle(all); const l = all.slice(0, n), x = r.int(n), rest = r.shuffle(l.filter((_, i) => i !== x)), o = r.shuffle([l[x], ...r.shuffle([...rest]).slice(0, 3)]); return { l, x, rest, o, k: o.indexOf(l[x]), t: r() }; },
  title: (q, t) => t < seeM(q) ? 'Retiens-les tous' : 'Lequel a disparu ?', n: () => 4, row: true, good: (q, a) => a === q.k, solve: q => q.k, slow: 5, fast: 1.6, hard: q => .6 + q.l.length * .05,
  lab: (c, q, i, s, ink) => sign(c, q.o[i][0], 0, 0, s * .28, ink === T.ink ? q.o[i][1] : '#fff'),
  play(c, q, t, v) { const e = seeM(q); if (t < e) { q.l.forEach((s, i) => { const [x, y] = ring(q.l.length, i, 0); sign(c, s[0], x, y, 9 * ease.back(k01(t, i * .05, .25 + i * .05)) * (1 - k01(t, e - .15, e)), s[1]); }); return; } q.rest.forEach((s, i) => { const [x, y] = ring(q.rest.length, i, q.t); sign(c, s[0], x, y, 9 * ease.back(k01(t, e + .2, e + .5)), s[1]); }); if (v.end) { const s = q.l[q.x]; dot(c, 50, 50, 13, won(v) ?? T.line); sign(c, s[0], 50, 50, 9, '#fff'); } },
  demo: [4, (c, t) => { const l = [[3, 1], [1, 2], [4, 7], [9, 3], [8, 5]]; if (t < 1.8) l.forEach(([s, h], i) => { const a = -Math.PI / 2 + i / 5 * TAU; sign(c, s, 50 + Math.cos(a) * 26, 38 + Math.sin(a) * 26, 8.5 * pop(t, i * .06) * (1 - k01(t, 1.6, 1.8)), h); }); else l.filter((_, i) => i !== 2).forEach(([s, h], i) => { const a = i / 4 * TAU + .4; sign(c, s, 50 + Math.cos(a) * 24, 38 + Math.sin(a) * 24, 8.5 * pop(t, 1.9), h); }); if (t > 2.1) [[1, 2], [4, 7], [9, 3]].forEach(([s, h], i) => { box(c, 15 + i * 25, 76, 20, 20, 4, i === 1 && t > 3 ? COL[2] : T.cell); sign(c, s, 25 + i * 25, 86, 6.2, i === 1 && t > 3 ? '#fff' : h); }); if (t > 2.3 && t < 3.5) tip(c, 50, 86, k01(t, 2.7, 2.95)); }],
});

/* ---------- La même, tournée ---------- */
const turnP = l => l.map(([x, y]) => [-y, x]), flipP = l => l.map(([x, y]) => [-x, y]), sit = l => { const a = Math.min(...l.map(p => p[0])), b = Math.min(...l.map(p => p[1])); return l.map(([x, y]) => [x - a, y - b]).sort((p, q) => p[1] - q[1] || p[0] - q[0]); }, code = l => sit(l).join(';'), canon = l => { let m = null; for (let i = 0; i < 4; i++) { const k = code(l); if (m === null || k < m) m = k; l = turnP(l); } return m; };
const grow = (r, n) => { const l = [[0, 0]]; while (l.length < n) { const [x, y] = r.pick(l), [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); if (!l.some(p => p[0] === x + dx && p[1] === y + dy)) l.push([x + dx, y + dy]); } return sit(l); }, span = l => [Math.max(...l.map(p => p[0])) + 1, Math.max(...l.map(p => p[1])) + 1];
const piece = (c, l, x, y, s, col) => { const [w, h] = span(l), u = Math.min(s / Math.max(w, h, 3), s / 3); for (const [a, b] of l) box(c, x + (a - w / 2) * u + u * .04, y + (b - h / 2) * u + u * .04, u * .92, u * .92, u * .16, typeof col === 'number' ? COL[col] : col); };
export const tourne = vif({
  id: 'tourne', name: 'La même, tournée', cat: 'tests', rule: 'Une seule pièce est la même, simplement tournée. Méfie-toi du miroir.',
  how: 'La pièce du haut a été tournée, mais jamais retournée. Les autres sont son reflet, ou il leur manque un petit quelque chose.',
  art: Q(3, 3, 5, 'B') + Q(3, 8.500, 5, 'B') + Q(8.500, 8.5, 5, 'B') + L('M17 3.500A7 7 0 0 1 20.500 11M20.500 11L18 9M20.500 11L22.500 8.500', 'G', 1.8) + Q(17, 16.5, 5, 'R') + Q(11.500, 16.5, 5, 'R'),
  make(r, k) { const n = 4 + Math.min(3, k >> 2); for (let tries = 0; ; tries++) { const p = grow(r, n), [w, h] = span(p); if (Math.max(w, h) > 4 || canon(p) === canon(flipP(p))) continue; const me = canon(p), seen = new Set([me]), o = []; let a = p; for (let i = 1 + r.int(3); i--;) a = turnP(a); const spin = l => { for (let i = r.int(4); i--;) l = turnP(l); return sit(l); }; const m = spin(flipP(p)); o.push(m); seen.add(canon(m)); for (let i = 0; i < 80 && o.length < 3; i++) { const b = p.filter((_, j) => j !== r.int(n)); if (b.length !== n - 1) continue; const [x, y] = r.pick(b), [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); if (b.some(e => e[0] === x + dx && e[1] === y + dy)) continue; b.push([x + dx, y + dy]); if (!b.every(e => b.some(f => Math.abs(e[0] - f[0]) + Math.abs(e[1] - f[1]) === 1)) || !joined(b)) continue; const q = sit(b), [W, H] = span(q); if (Math.max(W, H) > 4 || seen.has(canon(q))) continue; seen.add(canon(q)); o.push(spin(q)); } if (o.length < 3) continue; const l = r.shuffle([sit(a), ...o]); return { p, l, k: l.findIndex(e => canon(e) === me), h: r.pick(HUES) }; } },
  title: () => 'Laquelle est la même ?', n: () => 4, good: (q, a) => a === q.k, solve: q => q.k, slow: 8.5, fast: 3, size: () => [70, 60],
  lab: (c, q, i, s, ink) => piece(c, q.l[i], 0, 0, s * .78, ink === T.ink ? q.h : '#fff'), play(c, q, t) { piece(c, q.p, 35, 30, 50 * ease.back(k01(t, 0, .3)), T.ink); },
  demo: [3.4, (c, t) => { const p = [[0, 0], [0, 1], [0, 2], [1, 2]], l = [[[1, 0], [1, 1], [1, 2], [0, 2]], [[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]]]; piece(c, p, 50, 27, 36, T.ink); l.forEach((e, i) => { const ok = i === 1 && t > 2; box(c, 8 + i * 29, 62, 26, 28, 5, ok ? COL[2] : T.cell); piece(c, e, 21 + i * 29, 76, 21, ok ? '#fff' : 7); }); if (t > 1.2 && t < 2.6) tip(c, 50, 78, k01(t, 1.7, 1.95)); }],
});
function joined(l) { const s = new Set([0]), q = [0]; while (q.length) { const a = l[q.pop()]; l.forEach((b, j) => { if (!s.has(j) && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1) { s.add(j); q.push(j); } }); } return s.size === l.length; }

/* ---------- Combien de cubes ---------- */
export const iso = (c, g, X, Y, u, h, k = 9) => { const n = g.length, C = typeof h === 'number' ? COL[h] : h, face = (l, col) => { c.fillStyle = col; c.strokeStyle = col; c.lineWidth = u * .02; poly(c, l); c.stroke(); }; for (let y = 0; y < n; y++) for (let x = 0; x < g[y].length; x++) for (let z = 0; z < g[y][x]; z++) { const d = clamp(k * 3 - (x + y + z) * .35, 0, 1); if (d <= 0) continue; const px = X + (x - y) * u * .866, py = Y + (x + y) * u * .5 - z * u - (1 - ease.out(d)) * u * 2, a = u * .866, b = u * .5, g2 = u * .05; c.globalAlpha = d; face([[px, py - u], [px + a - g2, py - u + b], [px, py - u + 2 * b - g2], [px - a + g2, py - u + b]], shade(C, .28)); face([[px - a + g2, py - u + b + g2], [px - g2 / 2, py - u + 2 * b + g2 * .4], [px - g2 / 2, py + 2 * b - g2], [px - a + g2, py + b - g2]], C); face([[px + a - g2, py - u + b + g2], [px + g2 / 2, py - u + 2 * b + g2 * .4], [px + g2 / 2, py + 2 * b - g2], [px + a - g2, py + b - g2]], shade(C, -.24)); c.globalAlpha = 1; } };
export const cubes = vif({
  id: 'cubes', name: 'Le tas de cubes', cat: 'tests', rule: 'Combien de cubes dans le tas ? Ceux de dessous comptent aussi.', wide: true,
  how: 'Rien ne flotte : sous un cube, il y a toujours d\'autres cubes. Compte étage par étage, ou colonne par colonne, et touche le bon nombre le premier.',
  art: P('M12 2L20 6.600L12 11.200L4 6.600Z', 'P') + P('M4 6.600L12 11.200V21L4 16.400Z', 'R') + P('M20 6.600L12 11.200V21L20 16.400Z', 'O'),
  make(r, k) { const n = k < 2 ? 2 : 3, m = k < 2 ? 3 : k < 7 ? 3 : 4, g = Array.from({ length: n }, () => Array(n).fill(0)); let v = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const top = Math.min(m, x ? g[y][x - 1] : m, y ? g[y - 1][x] : m), low = x + y ? 0 : 2; g[y][x] = Math.max(Math.min(low, top), top - r.int(k < 7 ? 2 : 3)); v += g[y][x]; } const s = new Set([v]); while (s.size < 4) { const w = v + r.pick([-3, -2, -1, 1, 2, 3, 4]); if (w > 1) s.add(w); } const o = r.shuffle([...s]); return { g, v, o, k: o.indexOf(v), h: r.pick(HUES) }; },
  title: () => 'Combien de cubes ?', n: () => 4, good: (q, a) => a === q.k, solve: q => q.k, slow: 8.5, fast: 3.2, hard: q => .4 + q.v * .05, lab: (c, q, i, s, ink) => text(c, String(q.o[i]), 0, s * .03, s * .56, ink, { w: 800 }),
  play(c, q, t) { const n = q.g.length, H = q.g[0][0], u = Math.min(100 / (n * 1.74), 100 / (n + H + .3)); iso(c, q.g, 50, 50 + (H - n) * u * .5 + u * .3, u, q.h, t * .9); },
  demo: [3.4, (c, t) => { iso(c, [[3, 2, 1], [2, 1, 0], [1, 0, 0]], 50, 37, 13, 7, t); ['9', '10', '11'].forEach((s, i) => { const ok = i === 1 && t > 2.2; box(c, 12 + i * 27, 74, 23, 22, 5, ok ? COL[2] : T.cell); text(c, s, 23.5 + i * 27, 85.6, 12, ok ? '#fff' : T.ink, { w: 800 }); }); if (t > 1.4 && t < 2.8) tip(c, 50.5, 85, k01(t, 1.9, 2.15)); }],
});

/* ---------- Drapeaux ---------- */
const K = '#15171B', W = '#F5F6F8', B = (n, q) => Array(n).fill(q);
export const FLAGS = [
  ['La France', 'v', '#0B3B8C', W, '#E1303B'], ['L\'Italie', 'v', '#0B8A4B', W, '#CD212A'], ['La Belgique', 'v', K, '#FDDA24', '#EF3340'], ['L\'Irlande', 'v', '#169B62', W, '#FF883E'], ['La Roumanie', 'v', '#10318C', '#FCD116', '#CE1126'], ['Le Nigeria', 'v', '#008751', W, '#008751'], ['La Côte d\'Ivoire', 'v', '#F77F00', W, '#009E60'], ['Le Mali', 'v', '#14B53A', '#FCD116', '#CE1126'], ['La Guinée', 'v', '#CE1126', '#FCD116', '#009460'], ['Le Pérou', 'v', '#D91023', W, '#D91023'],
  ['L\'Allemagne', 'h', K, '#DD0000', '#FFCE00'], ['Les Pays-Bas', 'h', '#AE1C28', W, '#21468B'], ['La Russie', 'h', W, '#0039A6', '#D52B1E'], ['L\'Autriche', 'h', '#ED2939', W, '#ED2939'], ['La Hongrie', 'h', '#CE2939', W, '#477050'], ['La Bulgarie', 'h', W, '#00966E', '#D62612'], ['L\'Estonie', 'h', '#0072CE', K, W], ['La Lituanie', 'h', '#FDB913', '#006A44', '#C1272D'], ['L\'Arménie', 'h', '#D90012', '#0033A0', '#F2A800'], ['Le Gabon', 'h', '#009E60', '#FCD116', '#3A75C4'], ['La Pologne', 'h', W, '#DC143C'], ['L\'Ukraine', 'h', '#0057B7', '#FFD700'], ['Monaco', 'h', '#CE1126', W], ['La Colombie', 'h', '#FCD116', '#FCD116', '#003893', '#CE1126'], ['L\'Espagne', 'h', '#C60B1E', '#FFC400', '#FFC400', '#C60B1E'], ['La Thaïlande', 'h', '#A51931', W, '#2D2A4A', '#2D2A4A', W, '#A51931'], ['Maurice', 'h', '#EA2839', '#1A206D', '#FFD500', '#00A551'], ['La Lettonie', 'h', '#9E3039', '#9E3039', W, '#9E3039', '#9E3039'],
  ['La Suède', 'x', '#006AA7', '#FECC02'], ['Le Danemark', 'x', '#C8102E', W], ['La Finlande', 'x', W, '#003580'], ['La Norvège', 'x', '#BA0C2F', W, '#00205B'], ['L\'Islande', 'x', '#02529C', W, '#DC1E35'],
  ['Le Japon', 'o', W, '#BC002D'], ['Le Bangladesh', 'o', '#006A4E', '#F42A41'], ['La Suisse', '+', '#DA291C', W], ['Le Vietnam', '*', '#DA251D', '#FFFF00'], ['La Somalie', '*', '#4189DD', W], ['La Turquie', 'c', '#E30A17', W], ['La Tunisie', 'c2', '#E70013', W], ['La Tchéquie', 't', W, '#D7141A', '#11457E'], ['Cuba', 'u', '#002A8F', W, '#CB1515'], ['La Grèce', 'g', '#0D5EAF', W], ['La Jamaïque', 's', '#009B3A', '#FED100', K], ['La Chine', '5', '#DE2910', '#FFDE00'],
  ['Le Sénégal', 'v*', '#00853F', '#FDEF42', '#E31B23', '#00853F'], ['Le Cameroun', 'v*', '#007A5E', '#CE1126', '#FCD116', '#FCD116'], ['Le Yémen', 'h', '#CE1126', W, K], ['La Sierra Leone', 'h', '#1EB53A', W, '#0072C6'], ['La Bolivie', 'h', '#D52B1E', '#F9E300', '#007934'], ['Le Costa Rica', 'h', '#002B7F', W, '#CE1126', '#CE1126', W, '#002B7F'], ['Le Botswana', 'h', ...B(9, '#75AADB'), W, ...B(4, K), W, ...B(9, '#75AADB')], ['La Gambie', 'h', ...B(6, '#CE1126'), W, ...B(4, '#0C1C8C'), W, ...B(6, '#3A7728')],
  ['Le Ghana', 'h*', '#CE1126', '#FCD116', '#006B3F', K], ['Le Burkina Faso', 'h*', '#EF2B2D', '#009E49', '#FCD116'], ['Le Suriname', 'h*', '#377E3F', '#377E3F', W, ...B(4, '#B40A2D'), W, '#377E3F', '#377E3F', '#ECC81D'], ['La Birmanie', 'h#', '#FECB00', '#34B233', '#EA2839', W], ['L\'Argentine', 'ho', '#74ACDF', W, '#74ACDF', '#F6B40E'], ['Le Niger', 'ho', '#E05206', W, '#0DB02B', '#E05206'], ['Le Laos', 'ho', '#CE1126', '#002868', '#002868', '#CE1126', W], ['L\'Inde', 'hr', '#FF9933', W, '#138808', '#000080'], ['L\'Azerbaïdjan', 'hc', '#0092BC', '#E4002B', '#00AF66', W],
  ['Le Soudan', 'ht', '#D21034', W, K, '#007229'], ['Les Bahamas', 'ht', '#00778B', '#FFC72C', '#00778B', K], ['La Jordanie', 'ht', K, W, '#007A3D', '#CE1126', W], ['Djibouti', 'ht', '#6AB2E7', '#12AD2B', W, '#D7141A'], ['Les Émirats arabes unis', 'e', '#EF3340', '#009639', W, K], ['Madagascar', 'e', W, '#FC3D32', '#007E3A'], ['Le Bénin', 'e', '#008751', '#FCD116', '#E8112D'], ['La Guinée-Bissau', 'e*', '#CE1126', '#FCD116', '#009E49', K], ['Le Chili', 'l', '#0039A6', W, '#D52B1E'],
  ['Porto Rico', 'u', '#ED0000', W, '#0050F0'], ['Les îles Féroé', 'x', W, '#0065BD', '#ED2939'], ['Les Palaos', 'o', '#4AADD6', '#FFDE00'], ['Le Maroc', 'p', '#C1272D', '#006233'], ['Le Pakistan', 'cp', '#01411C', W], ['L\'Algérie', 'ca', '#006233', W, '#D21034'], ['Le Qatar', 'z', '#8A1538', W, 9], ['Bahreïn', 'z', '#DA291C', W, 5], ['Le Congo', 'd', '#009543', '#FBDE4A', '#DC241F'], ['Trinité-et-Tobago', 'd2', '#DA1A35', W, K], ['L\'Écosse', 'd3', '#005EB8', W],
  ['L\'Angleterre', '++', W, '#CE1124'], ['Le Royaume-Uni', '+u', '#012169', W, '#C8102E'], ['Les États-Unis', 'gu', '#B22234', W, '#3C3B6E'], ['Le Liberia', 'gl', '#BF0A30', W, '#002868'], ['Le Brésil', 'b', '#009C3B', '#FFDF00', '#002776'], ['Le Canada', 'm', '#D80621', W], ['Le Panama', 'q', W, '#D21034', '#072357'],
];
const fstar = (c, x, y, r, col, a = 0) => sign(c, 3, x, y, r / 1.08, col, a);
/** Un drapeau de 3 sur 2 dans (x, y, w). */
export const flag = (c, f, x, y, w) => {
  const h = w * 2 / 3, [, k, a, b, d] = f, l = f.slice(2); c.save(); c.beginPath(); c.roundRect(x, y, w, h, w * .045); c.clip(); c.translate(x, y); const R = (X, Y, Q1, Z, col) => { c.fillStyle = col; c.fillRect(X * w, Y * h, Q1 * w + .3, Z * h + .3); };
  if (k[0] === 'v' || k[0] === 'h') {
    const n = k === 'ht' ? f[0] === 'La Jordanie' || f[0] === 'Djibouti' ? 2 : 1 : k[1] ? 1 : 0, S = l.slice(0, l.length - n), z = l.at(-1), N = S.length; S.forEach((q, i) => { if (S[i - 1] === q) return; let j = 1; while (S[i + j] === q) j++; k[0] === 'v' ? R(i / N, 0, j / N, 1, q) : R(0, i / N, 1, j / N, q); }); const X = w / 2, Y = h / 2;
    if (k[1] === '*') fstar(c, X, Y, h * .17, z); else if (k[1] === '#') fstar(c, X, Y, h * .34, z); else if (k[1] === 'o') dot(c, X, Y, h * (N > 3 ? .19 : .13), z); else if (k[1] === 'c') { dot(c, w * .48, Y, h * .14, z); dot(c, w * .5, Y, h * .115, S[1]); fstar(c, w * .55, Y, h * .07, z); }
    else if (k[1] === 'r') { c.strokeStyle = z; c.lineWidth = h * .022; c.beginPath(); c.arc(X, Y, h * .135, 0, TAU); for (let i = 0; i < 12; i++) { c.moveTo(X, Y); c.lineTo(X + Math.cos(i * TAU / 12) * h * .135, Y + Math.sin(i * TAU / 12) * h * .135); } c.stroke(); }
    else if (k[1] === 't') { c.fillStyle = l[N]; poly(c, [[0, 0], [w * .42, Y], [0, h]]); if (n > 1) fstar(c, w * .14, Y, h * .1, z); }
  } else if (k[0] === 'e') { const S = l.slice(1, k[1] ? -1 : undefined); S.forEach((q, i) => R(.3, i / S.length, .7, 1 / S.length, q)); R(0, 0, .3, 1, a); if (k[1]) fstar(c, w * .15, h / 2, h * .15, l.at(-1)); }
  else if (k === 'l') { R(0, 0, 1, .5, b); R(0, .5, 1, .5, d); R(0, 0, .333, .5, a); fstar(c, w * .166, h * .25, h * .14, b); }
  else if (k === 'p') { R(0, 0, 1, 1, a); c.strokeStyle = b; c.lineWidth = h * .035; c.lineJoin = 'miter'; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(w / 2 + Math.cos(-TAU / 4 + i * TAU * .4) * h * .24, h / 2 + Math.sin(-TAU / 4 + i * TAU * .4) * h * .24); c.closePath(); c.stroke(); }
  else if (k === 'cp') { R(0, 0, 1, 1, a); R(0, 0, .25, 1, b); dot(c, w * .625, h * .5, h * .29, b); dot(c, w * .665, h * .44, h * .27, a); fstar(c, w * .72, h * .32, h * .1, b, .3); }
  else if (k === 'ca') { R(0, 0, .5, 1, a); R(.5, 0, .5, 1, b); c.fillStyle = d; c.beginPath(); c.arc(w * .5, h / 2, h * .25, .7, TAU - .7); c.arc(w * .53, h / 2, h * .2, TAU - .8, .8, true); c.fill(); fstar(c, w * .56, h / 2, h * .13, d, -.3); }
  else if (k === 'z') { R(0, 0, 1, 1, a); c.fillStyle = b; poly(c, [[0, 0], [w * .28, 0], ...Array.from({ length: d * 2 - 1 }, (_, i) => [i % 2 ? w * .28 : w * .4, (i + 1) * h / d / 2]), [w * .28, h], [0, h]]); }
  else if (k === 'd') { R(0, 0, 1, 1, b); c.fillStyle = a; poly(c, [[0, 0], [w * .667, 0], [0, h]]); c.fillStyle = d; poly(c, [[w, 0], [w, h], [w * .333, h]]); }
  else if (k === 'd2') { R(0, 0, 1, 1, a); c.fillStyle = b; poly(c, [[0, 0], [w * .32, 0], [w, h], [w * .68, h]]); c.fillStyle = d; poly(c, [[w * .05, 0], [w * .27, 0], [w * .95, h], [w * .73, h]]); }
  else if (k === 'd3') { R(0, 0, 1, 1, a); line(c, b, h * .19, [-w * .1, -h * .1], [w * 1.1, h * 1.1]); line(c, b, h * .19, [w * 1.1, -h * .1], [-w * .1, h * 1.1]); }
  else if (k === '++') { R(0, 0, 1, 1, a); R(.435, 0, .13, 1, b); R(0, .4, 1, .2, b); }
  else if (k === '+u') { R(0, 0, 1, 1, a); for (const [q, z] of [[b, .2], [d, .07]]) { line(c, q, h * z, [-w * .1, -h * .1], [w * 1.1, h * 1.1]); line(c, q, h * z, [w * 1.1, -h * .1], [-w * .1, h * 1.1]); } R(.39, 0, .22, 1, b); R(0, .335, 1, .33, b); R(.43, 0, .14, 1, d); R(0, .4, 1, .2, d); }
  else if (k === 'gu' || k === 'gl') { const n = k === 'gu' ? 13 : 11, m = k === 'gu' ? 7 : 5; for (let i = 0; i < n; i++) R(0, i / n, 1, 1 / n, i % 2 ? b : a); const W = k === 'gu' ? .42 : .3; R(0, 0, W, m / n, d); if (k === 'gl') fstar(c, w * W / 2, h * m / n / 2, h * .17, b); else for (let y = 0; y < 5; y++) for (let x = 0; x < 6 - y % 2; x++) dot(c, w * (.045 + x * .066 + y % 2 * .033), h * (.055 + y * .107), h * .021, b); }
  else if (k === 'b') { R(0, 0, 1, 1, a); c.fillStyle = b; poly(c, [[w * .08, h / 2], [w / 2, h * .11], [w * .92, h / 2], [w / 2, h * .89]]); dot(c, w / 2, h / 2, h * .24, d); c.save(); c.beginPath(); c.arc(w / 2, h / 2, h * .24, 0, TAU); c.clip(); c.strokeStyle = W; c.lineWidth = h * .04; c.beginPath(); c.arc(w * .44, h * .93, h * .5, 0, TAU); c.stroke(); c.restore(); }
  else if (k === 'm') { R(0, 0, 1, 1, b); R(0, 0, .25, 1, a); R(.75, 0, .25, 1, a); const H = [[0, -1], [.17, -.68], [.36, -.78], [.27, -.28], [.5, -.52], [.56, -.38], [.83, -.43], [.73, -.12], [.86, -.02], [.4, .36], [.45, .52], [.04, .46], [.04, .92]], z = h * .37; c.fillStyle = a; poly(c, [...H, ...H.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [w / 2 + x * z, h / 2 + y * z])); }
  else if (k === 'q') { R(0, 0, 1, 1, a); R(.5, 0, .5, .5, b); R(0, .5, .5, .5, d); fstar(c, w * .25, h * .25, h * .15, d); fstar(c, w * .75, h * .75, h * .15, b); }
  else if (k === 'x') { R(0, 0, 1, 1, a); R(.27, 0, .16, 1, b); R(0, .38, 1, .24, b); if (d) { R(.31, 0, .08, 1, d); R(0, .44, 1, .12, d); } } else if (k === 'o') { R(0, 0, 1, 1, a); dot(c, w * (a === W ? .5 : .46), h / 2, h * .3, b); } else if (k === '+') { R(0, 0, 1, 1, a); R(.44, .19, .12, .62, b); R(.293, .41, .413, .18, b); }
  else if (k === '*') { R(0, 0, 1, 1, a); fstar(c, w / 2, h / 2, h * .32, b); } else if (k === 'c') { R(0, 0, 1, 1, a); dot(c, w * .36, h / 2, h * .27, b); dot(c, w * .405, h / 2, h * .215, a); fstar(c, w * .56, h / 2, h * .12, b, -.3); } else if (k === 'c2') { R(0, 0, 1, 1, a); dot(c, w * .5, h / 2, h * .28, b); dot(c, w * .5, h / 2, h * .2, a); dot(c, w * .53, h / 2, h * .165, b); fstar(c, w * .535, h / 2, h * .11, a, -.3); }
  else if (k === 't') { R(0, 0, 1, .5, a); R(0, .5, 1, .5, b); c.fillStyle = d; poly(c, [[0, 0], [w / 2, h / 2], [0, h]]); } else if (k === 'u') { for (let i = 0; i < 5; i++) R(0, i / 5, 1, .2, i % 2 ? b : a); c.fillStyle = d; poly(c, [[0, 0], [w * .46, h / 2], [0, h]]); fstar(c, w * .155, h / 2, h * .16, b); }
  else if (k === 'g') { for (let i = 0; i < 9; i++) R(0, i / 9, 1, 1 / 9, i % 2 ? b : a); R(0, 0, .37, 5 / 9, a); R(.148, 0, .074, 5 / 9, b); R(0, 2 / 9, .37, 1 / 9, b); } else if (k === 's') { R(0, 0, 1, 1, a); c.fillStyle = d; poly(c, [[0, 0], [w / 2, h / 2], [0, h]]); poly(c, [[w, 0], [w / 2, h / 2], [w, h]]); c.strokeStyle = b; c.lineWidth = h * .17; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-9, -9 * h / w); c.lineTo(w + 9, h + 9 * h / w); c.moveTo(w + 9, -9 * h / w); c.lineTo(-9, h + 9 * h / w); c.stroke(); }
  else if (k === '5') { R(0, 0, 1, 1, a); fstar(c, w * .17, h * .26, h * .16, b); [[.34, .1], [.41, .2], [.41, .35], [.34, .45]].forEach(([X, Y], i) => fstar(c, w * X, h * Y, h * .055, b, i * .4)); }
  c.restore(); c.strokeStyle = T.line; c.lineWidth = Math.max(.4, w * .008); c.beginPath(); c.roundRect(x, y, w, h, w * .045); c.stroke();
};
export const drapeaux = vif({
  id: 'drapeaux', name: 'Drapeaux', cat: 'culture', rule: 'Un pays, quatre drapeaux. Touche le bon avant les autres.', wide: true, flat: true, gap: 1.6,
  how: 'Le nom d\'un pays s\'affiche, avec quatre drapeaux qui se ressemblent. Le premier qui touche le bon marque un point, une erreur te bloque un instant.',
  art: L('M4 2V22.500', 'K', 2.4) + `<rect x="5" y="3" width="5.700" height="12" fill="#2C54A6"/><rect x="10.700" y="3" width="5.700" height="12" fill="#fff"/><rect x="16.400" y="3" width="5.700" height="12" fill="#C5402D"/>`,
  make(r, k) { const f = r.sac(FLAGS), same = r.shuffle(FLAGS.filter(e => e !== f && e[1][0] === f[1][0])), other = r.shuffle(FLAGS.filter(e => e !== f && e[1][0] !== f[1][0])), l = [...same.slice(0, 3), ...other].slice(0, 3), o = r.shuffle([f, ...l]); return { f, o, k: o.indexOf(f) }; },
  title: q => q.f[0], n: () => 4, good: (q, a) => a === q.k, solve: q => q.k, slow: 6, fast: 1.8, lab: (c, q, i, s, ink, b) => { const w = Math.min((b.h - 22) * 1.5, b.w - 24); flag(c, q.o[i], -w / 2, -w / 3, w); }, play() { },
  demo: [3.2, (c, t) => { text(c, 'L\'Italie', 50, 14, 13, T.ink, { w: 800 }); [3, 0, 1, 6].forEach((f, i) => { const x = 6 + i % 2 * 46, y = 27 + (i >> 1) * 36, ok = i === 2 && t > 1.9; box(c, x, y, 42, 32, 5, ok ? COL[2] : T.cell); flag(c, FLAGS[f], x + 4.500, y + 5, 33 * pop(t, i * .08)); }); if (t > 1 && t < 2.5) tip(c, 27, 79, k01(t, 1.6, 1.85)); }],
});

/* ---------- Capitales ---------- */
export const capitales = vif({
  id: 'capitales', name: 'Capitales', cat: 'culture', rule: 'La capitale du pays, parmi quatre villes. Le premier qui sait marque.', wide: true, flat: true, gap: 1.6,
  how: 'Un pays, quatre villes. Attention, la plus grande ville n\'est pas toujours la capitale. Une erreur te bloque un instant.',
  art: P('M12 1.500L22 7.500H2Z', 'R') + Q(4, 9.500, 3, 'B', .4) + `<rect x="4" y="9" width="3" height="9" fill="#2C54A6"/><rect x="10.500" y="9" width="3" height="9" fill="#2C54A6"/><rect x="17" y="9" width="3" height="9" fill="#2C54A6"/>` + L('M3 21H21', 'K', 2.6),
  make(r) { const { p, v, f, z } = r.sac(TOWNS), l = r.shuffle(TOWNS.filter(e => e.v !== v && e.z === z)).slice(0, f ? 2 : 3).map(e => e.v); if (f) l.push(f); const o = r.shuffle([v, ...l]); return { p, v, o, k: o.indexOf(v) }; },
  title: q => `La capitale ${q.p}`, n: () => 4, good: (q, a) => a === q.k, solve: q => q.k, slow: 6.5, fast: 2, lab: (c, q, i, s, ink, b) => text(c, q.o[i], 0, 1, Math.min(b.h * .34, 23), ink, { w: 700, max: b.w - 18 }), play() { },
  demo: [3.2, (c, t) => { text(c, 'du Canada', 50, 17, 13, T.ink, { w: 800 }); ['Toronto', 'Montréal', 'Ottawa', 'Québec'].forEach((s, i) => { const x = 6 + i % 2 * 46, y = 34 + (i >> 1) * 29, ok = i === 2 && t > 1.9; box(c, x, y, 42, 24, 5, ok ? COL[2] : T.cell); text(c, s, x + 21, y + 12.6, 8, ok ? '#fff' : T.ink, { w: 700 }); }); if (t > 1 && t < 2.5) tip(c, 27, 77, k01(t, 1.6, 1.85)); }],
});
export const VIF = [commun, intrus, paires, unique, majorite, fils, manque, tourne, accord, cubes, drapeaux, capitales];
