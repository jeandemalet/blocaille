import { T, COL, SLOT, text, shade } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { turns, bk, slip, glance } from '../core/turns.js';
import { box, dot, line } from '../core/kit.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const TAU = Math.PI * 2, hyp = Math.hypot, mine = v => COL[v.demo ? 2 : SLOT[v.g.id]], r1 = v => Math.round(v * 10) / 10, fr = (v, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '\u2212');
const poly = (c, l, col) => { c.fillStyle = col; c.beginPath(); for (const [x, y] of l) c.lineTo(x, y); c.closePath(); c.fill(); };
const pin = (c, x, y, col, up = 1) => { poly(c, [[x, y], [x - 3.4, y - 6 * up], [x + 3.4, y - 6 * up]], col); };
const make = o => { const G = o; G.demo = glance(G, ...o.film); delete G.film; return turns(G); };

/* ---------- D'un trait ----------
 * Tracer une forme sans lever le doigt : on mesure l'écart avec la forme parfaite. */
const N = 72, even = (l, n = N, shut = true) => { const p = shut ? [...l, l[0]] : l, d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const E = d.at(-1), out = []; let j = 1; for (let i = 0; i < n; i++) { const s = E * i / (shut ? n : n - 1); while (j < p.length - 1 && d[j] < s) j++; const k = (s - d[j - 1]) / (d[j] - d[j - 1] || 1); out.push([lerp(p[j - 1][0], p[j][0], k), lerp(p[j - 1][1], p[j][1], k)]); } return out; };
const norm = l => { let x = 0, y = 0, R = 0; for (const p of l) { x += p[0] / l.length; y += p[1] / l.length; } for (const p of l) R += hyp(p[0] - x, p[1] - y) / l.length; return { x, y, R, l: l.map(p => [(p[0] - x) / R, (p[1] - y) / R]) }; };
const ngon = (n, r2 = 0) => Array.from({ length: r2 ? 2 * n : n }, (_, i) => { const a = -Math.PI / 2 + i * TAU / (r2 ? 2 * n : n), r = r2 && i % 2 ? r2 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });
const SHAPES = [['Un cercle', ngon(60), 0], ['Un carré', [[-1, -1], [1, -1], [1, 1], [-1, 1]], 90], ['Un triangle', ngon(3), 120], ['Un cœur', Array.from({ length: 60 }, (_, i) => { const t = i * TAU / 60; return [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }), 48], ['Une étoile', ngon(5, .42), 72]].map(([name, l, turn]) => ({ name, l: norm(even(l)).l, turn }));
const near = (p, l) => { let m = 9; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = hyp(a[0] + dx * k - p[0], a[1] + dy * k - p[1]); if (d < m) m = d; } return m; };
const seen = new WeakMap(), pairs = a => Array.isArray(a[0]) ? a : a.reduce((l, v, i) => (i % 2 ? l.at(-1).push(v) : l.push([v]), l), []);
const judge = (q, a) => { if (seen.has(a)) return seen.get(a); const l = []; for (let i = 0; i + 1 < a.length; i += 2) l.push([+a[i], +a[i + 1]]); const m = norm(even(l)), S = SHAPES[q.f]; let best = { e: 9, rot: 0 }; for (let d = S.turn ? -S.turn / 2 : 0; d <= S.turn / 2; d += 6) { const A = d * Math.PI / 180, C = Math.cos(A), I = Math.sin(A), t = S.l.map(p => [p[0] * C - p[1] * I, p[0] * I + p[1] * C]); let e = 0; for (const p of m.l) e += near(p, t); for (const p of t) e += near(p, m.l); e /= 2 * N; if (e < best.e) best = { e, rot: A, t }; } const o = { ...m, ...best, gap: hyp(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) / m.R }; seen.set(a, o); return o; };
export const trait = make({
  id: 'trait', name: 'D\'un trait', rule: 'Trace la forme d\'un seul trait. La plus régulière gagne.',
  how: 'Un cercle, un carré, un triangle, un cœur, une étoile : tu dessines sans lever le doigt. Chaque trait est comparé à la forme parfaite, puis tous les dessins s\'affichent côte à côte.',
  art: L('M12 3.500A8.500 8.500 0 1 0 20.500 12', 'R', 3) + O(20.300, 8.2, 2.4, 'K'),
  make: (r, k) => ({ f: k % 5 }), title: q => SHAPES[q.f].name, truth: q => SHAPES[q.f].name,
  mark(q, a) { if (!Array.isArray(a) || a.length < 16) return 0; const j = judge(q, a); return (100 - 420 * Math.max(0, j.e - .012) - 12 * Math.max(0, j.gap - .1)) * Math.min(1, j.R / 9); },
  down(v, x, y) { v.st.l = [[x, y]]; }, move(v, x, y) { const l = v.st.l, e = l?.at(-1); if (e && hyp(x - e[0], y - e[1]) > 1.1) { l.push([x, y]); if (l.length % 9 === 0) v.g.buzz('tick'); } },
  up(v) { const l = v.st.l; if (!l) return; let d = 0; for (let i = 1; i < l.length; i++) d += hyp(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (d < 45) { v.st.l = null; return; } v.say(even(l, N, false).flatMap(p => p.map(r1))); },
  play(c, q, a, t, v) { const l = v.demo ? pairs(a) : v.st.l; if (!l) { const S = SHAPES[q.f].l, k = 7; poly(c, S.map(p => [50 + p[0] * k, 50 + p[1] * k]), T.line); return; } line(c, mine(v), 3.4, ...l); dot(c, ...l[0], 2.6, T.ink); },
  plate(c, q, a, k, col) { const j = judge(q, a), s = 33 / j.R, l = []; for (let i = 0; i < a.length; i += 2) l.push([50 + (a[i] - j.x) * s, 50 + (a[i + 1] - j.y) * s]); const t = j.t.map(p => [50 + p[0] * 33, 50 + p[1] * 33]); line(c, T.line, 5.4, ...t, t[0]); line(c, COL[col], 2.6, ...l.slice(0, 2 + Math.round((l.length - 2) * k))); },
  guess(q, e, r, err) { const S = even(SHAPES[q.f].l, 40), w = [r() * 6, r() * 6, r() * 6], k = err * .045, R = 24 + r() * 10; return [...S, S[0]].flatMap((p, i) => { const b = i / 40 * TAU, m = 1 + k * (Math.sin(b * 2 + w[0]) + Math.sin(b * 3 + w[1]) * .8 + Math.sin(b * 5 + w[2]) * .5); return [r1(50 + p[0] * R * m), r1(50 + p[1] * R * m)]; }); }, think: (q, a, r) => 2.5 + r() * 4,
  film: [{ f: 0 }, (() => { const l = Array.from({ length: 49 }, (_, i) => { const b = -Math.PI / 2 + i / 48 * TAU, R = 32 * (1 + .05 * Math.sin(2 * b + 1) + .035 * Math.sin(3 * b)); return [r1(50 + Math.cos(b) * R), r1(50 + Math.sin(b) * R)]; }), flat = l.flat(); return t => t > 2.12 ? flat : l.slice(0, 1 + Math.round(48 * clamp((t - .2) / 1.7, 0, 1))); })(), 2.2],
});

/* ---------- Moitié-moitié ----------
 * Couper une forme en deux parts égales. */
const area = l => { let s = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const side = ([x0, y0, x1, y1]) => p => (x1 - x0) * (p[1] - y0) - (y1 - y0) * (p[0] - x0);
const clip = (l, f) => { const o = []; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], u = f(a), w = f(b); if (u >= 0) o.push(a); if (u >= 0 !== w >= 0) { const k = u / (u - w); o.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]); } } return o; };
const half = (q, a) => { const f = side(a), A = clip(q.l, f), B = clip(q.l, p => -f(p)), s = area(q.l); return { A, B, f: A.length > 2 ? area(A) / s : 0 }; };
export const moitie = make({
  id: 'moitie', name: 'Moitié-moitié', rule: 'Coupe la forme en deux parts égales, d\'un coup de doigt.',
  how: 'Une forme biscornue, une seule coupe. Fais glisser ton doigt en travers : le plus près de cinquante cinquante gagne la manche.',
  art: P('M3 5L14 2.500L9.500 21L4 17Z', 'B') + P('M17.500 3L21.500 9L19 20L13 21.500Z', 'Y'),
  make: (r, k) => { const n = k ? 5 + r.int(4) : 4, t = r() * TAU, l = Array.from({ length: n }, (_, i) => { const a = t + (i + (k ? r.range(-.28, .28) : 0)) * TAU / n, R = k ? r.range(k > 2 ? 17 : 26, 45) : r.range(32, 45); return [r1(50 + Math.cos(a) * R), r1(50 + Math.sin(a) * R)]; }); return { l, c: 1 + r.int(7) }; },
  title: () => 'Deux parts égales', truth: () => 'Qui a coupé au milieu ?', mark: (q, a) => a.length === 4 ? 100 - Math.abs(half(q, a.map(Number)).f - .5) * 440 : 0,
  down(v, x, y) { v.st.p = [x, y, x, y]; }, move(v, x, y) { if (v.st.p) { v.st.p[2] = x; v.st.p[3] = y; } }, up(v) { const p = v.st.p; if (!p) return; const f = half(v.q, p).f; if (hyp(p[2] - p[0], p[3] - p[1]) < 18 || f <= .001 || f >= .999) { v.st.p = null; v.g.sfx('bad', { vol: .5 }); return; } v.g.sfx('slice'); v.say(p.map(r1)); },
  play(c, q, a, t, v) { poly(c, q.l, COL[q.c]); const p = v.demo ? a : v.st.p; if (p) { line(c, T.panel, 2.6, [p[0], p[1]], [p[2], p[3]]); line(c, T.ink, 1.3, [p[0], p[1]], [p[2], p[3]]); } },
  plate(c, q, a, k) { const h = half(q, a), d = hyp(a[2] - a[0], a[3] - a[1]) || 1, nx = -(a[3] - a[1]) / d, ny = (a[2] - a[0]) / d, s = .84; c.save(); c.translate(50, 50); c.scale(s, s); c.translate(-50, -50); for (const [l, e, f] of [[h.A, 1, h.f], [h.B, -1, 1 - h.f]]) { if (l.length < 3) continue; const D = 6 * k * e; c.save(); c.translate(nx * D, ny * D); poly(c, l, COL[q.c]); let x = 0, y = 0; for (const p of l) { x += p[0] / l.length; y += p[1] / l.length; } if (k > .5) text(c, String(Math.round(f * 100)), x, y + 1, 14, q.c === 3 || q.c === 4 ? '#16181D' : '#fff', { w: 800 }); c.restore(); } c.restore(); },
  guess(q, e, r) { const t = r() * Math.PI, dx = Math.cos(t), dy = Math.sin(t); let lo = -50, hi = 50; const at = o => [50 - dy * o - dx * 60, 50 + dx * o - dy * 60, 50 - dy * o + dx * 60, 50 + dx * o + dy * 60]; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; half(q, at(m)).f > .5 ? lo = m : hi = m; } return at(lo + e * 4.5).map(r1); },
  film: [{ l: [[18, 30], [46, 10], [84, 24], [74, 58], [88, 84], [40, 90], [14, 66]], c: 2 }, t => { const k = ease.io(clamp((t - .6) / .8, 0, 1)); return t < .6 ? null : [60, 4, lerp(60, 42, k), lerp(4, 97, k)]; }, 1.7],
});

/* ---------- Pile à l'heure ----------
 * Le chronomètre se cache, il faut l'arrêter au bon moment. */
export const chrono = make({
  id: 'chrono', name: 'Dans la tête', rule: 'Le compteur se cache. Arrête-le pile au bon moment.',
  how: 'Tu vois partir le chronomètre, puis il disparaît. Compte dans ta tête et touche quand tu penses y être. Un dixième d\'écart coûte six points.',
  art: O(12, 13, 9.5, 'B') + O(12, 13, 6.4, 'Y') + L('M12 13L15.500 9.500', 'K', 2.2) + Q(10, .5, 4, 'R', 1),
  make: (r, k) => ({ s: (k < 1 ? 6 : 5 + r.int(k < 3 ? 8 : 14)) / 2 }), wait: q => q.s - 6, title: q => `Arrête à ${fr(q.s)} s`, truth: q => `Il fallait ${fr(q.s)} s`, mark: (q, a) => 100 - 60 * Math.abs(a - q.s),
  down(v) { const t = v.age - .7; if (t > .3) v.say(Math.round(t * 1000) / 1000); },
  play(c, q, a, t, v) { const n = v.phase === 'wait' ? a : t - .7, hide = clamp((n - 1.3) / .4, 0, 1); dot(c, 50, 50, 42, T.cell); dot(c, 50, 50, 36, T.panel); if (n > 0) { c.strokeStyle = mine(v); c.lineWidth = 6; c.lineCap = 'butt'; c.globalAlpha *= 1 - hide; c.beginPath(); c.arc(50, 50, 39, -Math.PI / 2, -Math.PI / 2 + n / q.s * TAU); c.stroke(); } if (hide < 1) text(c, fr(Math.max(0, n)), 50, 51, 24, T.ink, { w: 800 }); if (hide > 0) { c.globalAlpha = v.phase === 'wait' ? .55 : hide; for (const i of [-1, 0, 1]) dot(c, 50 + i * 11, 50, 3.6, T.sub); } },
  plate(c, q, a, k, col) { const d = a - q.s; c.strokeStyle = T.cell; c.lineWidth = 6; c.beginPath(); c.arc(50, 50, 38, 0, 7); c.stroke(); const A = -Math.PI / 2 + clamp(d * 1.6, -2.9, 2.9) * k; c.strokeStyle = COL[col]; c.lineCap = 'round'; c.beginPath(); c.arc(50, 50, 38, Math.min(A, -Math.PI / 2), Math.max(A, -Math.PI / 2)); c.stroke(); line(c, T.ink, 3, [50, 6], [50, 18]); text(c, fr(a, 2), 50, 48, 22, T.ink, { w: 800 }); text(c, (d < 0 ? '\u2212' : '+') + fr(Math.abs(d), 2), 50, 67, 12, T.sub, { w: 600 }); },
  guess: (q, e) => Math.max(.4, q.s + e * (.18 + q.s * .05)), think: (q, a) => a + .75, film: [{ s: 3 }, t => 2.86, 3.55],
});

/* ---------- La bonne teinte ----------
 * Une couleur s'affiche, puis il faut la retrouver. */
const rgb = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const lab = (h, s, l) => { const [r, g, b] = rgb(h, s, l).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), L1 = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), M = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), S = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * L1 + .793617785 * M - .0040720468 * S, 1.9779984951 * L1 - 2.428592205 * M + .4505937099 * S, .0259040371 * L1 + .7827717662 * M - .808675766 * S]; };
const css = (h, s, l) => `rgb(${rgb(h, s, l).map(v => Math.round(v * 255)).join(',')})`, LO = .22, HI = .82, LOOK = 2.6;
const fields = new Map(), field = s => { const k = Math.round(s * 50); if (!fields.has(k)) { const v = document.createElement('canvas'); v.width = 90; v.height = 24; const c = v.getContext('2d'); for (let x = 0; x < 90; x++) for (let y = 0; y < 24; y++) { c.fillStyle = css((x + .5) * 4, s, lerp(HI, LO, (y + .5) / 24)); c.fillRect(x, y, 1, 1); } if (fields.size > 12) fields.clear(); fields.set(k, v); } return fields.get(k); };
export const teinte = make({
  id: 'teinte', name: 'La bonne teinte', rule: 'Une couleur s\'affiche puis s\'efface. Retrouve-la.', ok: true, time: 13,
  how: 'Tu as deux secondes et demie pour retenir une couleur. Ensuite, promène ton doigt sur la palette jusqu\'à retrouver la même, et valide. Le plus proche gagne.',
  art: P('M12 2A10 10 0 0 1 20.700 7L12 12Z', 'R') + P('M20.700 7A10 10 0 0 1 20.700 17L12 12Z', 'O') + P('M20.700 17A10 10 0 0 1 12 22V12Z', 'Y') + P('M12 22A10 10 0 0 1 3.300 17L12 12Z', 'L') + P('M3.300 17A10 10 0 0 1 3.300 7L12 12Z', 'B') + P('M3.300 7A10 10 0 0 1 12 2V12Z', 'V'),
  make: r => ({ h: r() * 360, s: r.range(.42, .85), l: r.range(.34, .7) }), title: (q, t) => t < LOOK ? 'Retiens cette couleur' : 'Retrouve-la', truth: () => 'À gauche, la vraie', start: () => [180, .52],
  mark(q, a) { const x = lab(q.h, q.s, q.l), y = lab((+a[0] % 360 + 360) % 360, q.s, clamp(+a[1], 0, 1)); return 100 - 330 * Math.max(0, hyp(x[0] - y[0], x[1] - y[1], x[2] - y[2]) - .012); },
  down(v, x, y) { G2(v, x, y); }, move(v, x, y) { G2(v, x, y); },
  play(c, q, a, t, v) {
    if (t < LOOK) { const k = ease.back(clamp(t / .3, 0, 1)) * (1 - ease.io(clamp((t - LOOK + .25) / .25, 0, 1))); if (k > 0) box(c, 50 - 38 * k, 50 - 38 * k, 76 * k, 76 * k, 14 * k, css(q.h, q.s, q.l)); return; }
    c.save(); c.beginPath(); c.roundRect(0, 0, 100, 60, 5); c.clip(); c.imageSmoothingEnabled = true; c.drawImage(field(q.s), 0, 0, 100, 60); c.restore(); const x = a[0] / 3.6, y = (HI - a[1]) / (HI - LO) * 60, m = css(a[0], q.s, a[1]); dot(c, x, y, 6.4, '#16181D'); dot(c, x, y, 5.6, '#fff'); dot(c, x, y, 4.2, m); box(c, 20, 67, 60, 32, 7, m);
  },
  plate(c, q, a, k) { c.fillStyle = css(q.h, q.s, q.l); c.fillRect(0, 0, 100, 100); c.fillStyle = css(a[0], q.s, a[1]); c.fillRect(100 - 50 * k, 0, 51, 100); },
  guess: (q, e, r) => [(q.h + e * 15 + 360) % 360, clamp(q.l + slip(r) * e * .03, LO, HI)].map(v => Math.round(v * 100) / 100), think: (q, a, r) => LOOK + 2 + r() * 3.5,
  film: [{ h: 205, s: .6, l: .5 }, t => { const k = ease.io(clamp((t - 2.9) / 1, 0, 1)); return [lerp(60, 214, k), lerp(.7, .53, k)]; }, 4.4],
});
function G2(v, x, y) { if (v.age < LOOK) return; v.a = [Math.round(clamp(x, 0, 99.9) * 36) / 10, Math.round(lerp(HI, LO, clamp(y / 60, 0, 1)) * 1000) / 1000]; }

/* ---------- Compas ----------
 * Ouvrir un angle à l'œil. */
const rad = d => -d * Math.PI / 180, ray = (c, d, R, col, w) => line(c, col, w, [50, 50], [50 + Math.cos(rad(d)) * R, 50 + Math.sin(rad(d)) * R]);
const wedge = (c, d, R, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, R, 0, rad(d), true); c.fill(); };
export const angle = make({
  id: 'angle', name: 'Compas', rule: 'Ouvre l\'angle demandé, à l\'œil.', ok: true,
  how: 'Un nombre de degrés, une aiguille à tourner. Un quart de tour fait 90, un demi-tour 180. À toi de tomber juste sans rapporteur.',
  art: P('M4 20L13.500 3A19.500 19.500 0 0 1 23 20Z', 'Y') + L('M4 20H22.500M4 20L13.500 3', 'K', 2.4),
  make: (r, k) => { let a; do a = 5 * (2 + r.int(k < 2 ? 32 : 67)); while (a % 90 === 0 || a > 345); return { a }; }, title: q => `Ouvre à ${q.a}°`, truth: q => `${q.a}°, c'était là`, start: () => 20, mark: (q, a) => 100 - 2.4 * Math.max(0, Math.abs(a - q.a) - .5),
  down(v, x, y) { G3(v, x, y); }, move(v, x, y) { G3(v, x, y); },
  play(c, q, a, t, v) { dot(c, 50, 50, 46, T.cell); wedge(c, a, 30, mine(v)); line(c, T.ink, 3, [50, 50], [95, 50]); ray(c, a, 45, T.ink, 3); dot(c, 50 + Math.cos(rad(a)) * 45, 50 + Math.sin(rad(a)) * 45, 6, T.ink); dot(c, 50 + Math.cos(rad(a)) * 45, 50 + Math.sin(rad(a)) * 45, 3.6, T.panel); dot(c, 50, 50, 3, T.ink); },
  plate(c, q, a, k, col) { dot(c, 50, 50, 44, T.cell); wedge(c, a * k + .1, 44, COL[col]); line(c, T.ink, 2.6, [50, 50], [94, 50]); if (k > .8) ray(c, q.a, 44, T.ink, 2.6); const m = rad(a / 2), s = Math.round(a) + '°', r = a < 45 ? 0 : 24; r ? text(c, s, 50 + Math.cos(m) * r, 51 + Math.sin(m) * r, 13, col === 3 || col === 4 ? '#16181D' : '#fff', { w: 800 }) : text(c, s, 30, 66, 13, T.ink, { w: 800 }); },
  guess: (q, e) => clamp(q.a + e * 11, 2, 358), film: [{ a: 135 }, t => lerp(20, 128, ease.io(clamp((t - .4) / 1.3, 0, 1))), 2.1],
});
function G3(v, x, y) { if (hyp(x - 50, y - 50) < 6) return; v.a = r1((Math.atan2(50 - y, x - 50) * 180 / Math.PI + 360) % 360); }

/* ---------- Sur la ligne ----------
 * Placer un nombre entre deux autres. */
const LINES = [[0, 100, 1], [0, 1000, 10], [0, 60, 1], [100, 500, 5], [0, 24, 1], [-50, 50, 1], [0, 1, .01], [0, 365, 5], [1900, 2000, 1], [0, 7, 1]], show = (q, v) => q.u < 1 ? fr(v, 2).replace(/,00$/, '') : String(Math.round(v)).replace('-', '\u2212'), LX = a => 8 + 84 * a;
export const ligne = make({
  id: 'ligne', name: 'Sur la ligne', rule: 'Place le nombre au bon endroit entre les deux bouts.', ok: true, cat: 'calcul',
  how: 'Une ligne, un nombre au départ, un autre à l\'arrivée. Où se trouve celui qu\'on te demande ? Pas de graduation : tout se fait à l\'œil et de tête.',
  art: L('M2.500 15H21.500M2.500 11V19M21.500 11V19', 'K', 2.4) + Q(11.500, 4, 6, 'R', 1.2) + L('M14.500 11V14', 'R', 2),
  make: (r, k) => { const [lo, hi, u] = LINES[k ? 1 + r.int(9) : 0]; let v; do v = lo + Math.round(r.range(.07, .93) * (hi - lo) / u) * u; while (Math.abs((v - lo) / (hi - lo) - .5) < .04); return { lo, hi, u, v }; }, title: q => `Où est ${show(q, q.v)} ?`, truth: q => `${show(q, q.v)} était là`, start: () => .5, mark: (q, a) => 100 - 480 * Math.max(0, Math.abs(a - (q.v - q.lo) / (q.hi - q.lo)) - .006),
  down(v, x) { v.a = clamp((x - 8) / 84, 0, 1); }, move(v, x) { v.a = clamp((x - 8) / 84, 0, 1); },
  play(c, q, a, t, v) { line(c, T.ink, 1.8, [8, 56], [92, 56]); for (const e of [0, 1]) { line(c, T.ink, 1.8, [LX(e), 51], [LX(e), 61]); text(c, show(q, e ? q.hi : q.lo), LX(e), 69, 8.5, T.ink, { w: 700 }); } const x = LX(a), h = Math.sin(Math.min(1, t * 3) * Math.PI) * 3; line(c, T.ink, 1.4, [x, 56], [x, 44]); dot(c, x, 56, 2, T.ink); box(c, x - 11, 27 - h, 22, 16, 4.5, mine(v)); text(c, show(q, q.v), x, 35.8 - h, 9, '#fff', { w: 800, max: 19 }); },
  plate(c, q, a, k, col) { const x = LX(a), y = LX((q.v - q.lo) / (q.hi - q.lo)); line(c, T.line, 2.6, [8, 54], [92, 54]); for (const e of [0, 1]) line(c, T.line, 2.6, [LX(e), 48], [LX(e), 60]); if (k > 0) line(c, COL[col], 4, [x, 54], [lerp(x, y, k), 54]); pin(c, x, 50, COL[col]); bk(c, x - 6, 32, 12, col); if (k > .85) { pin(c, y, 58, T.ink, -1); text(c, show(q, q.v), clamp(y, 16, 84), 72, 12, T.ink, { w: 800 }); } text(c, show(q, q.lo + a * (q.hi - q.lo)), clamp(x, 16, 84), 23, 12, T.sub, { w: 700 }); },
  guess: (q, e) => clamp((q.v - q.lo) / (q.hi - q.lo) + e * .045, 0, 1), film: [{ lo: 0, hi: 100, u: 1, v: 70 }, t => lerp(.5, .66, ease.io(clamp((t - .5) / 1, 0, 1))), 1.9],
});

/* ---------- Baudruche ----------
 * Gonfler le plus possible, sans éclater. */
const BR = s => 9 + s * 5, bal = (c, x, y, r, col, t = 0) => { const w = r > 38 ? Math.sin(t * 50) * .7 : 0; line(c, T.sub, .9, [x, y + r + 3], [x + 2, y + r + 8], [x - 1, Math.min(99, y + r + 16)]); poly(c, [[x, y + r - 1], [x - 3.2, y + r + 4], [x + 3.2, y + r + 4]], shade(COL[col], -.2)); c.fillStyle = COL[col]; c.beginPath(); c.ellipse(x + w, y, r * .94, r, 0, 0, 7); c.fill(); c.strokeStyle = shade(COL[col], .4); c.lineWidth = Math.max(1, r * .08); c.lineCap = 'round'; c.beginPath(); c.arc(x + w, y, r * .7, -2.75, -2.05); c.stroke(); };
const burst = (c, x, y, r, col, k) => { for (let i = 0; i < 11; i++) { const a = i * 2.4, R = r * (.35 + .8 * k) * (.6 + i % 3 * .25), X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R + k * k * 12; c.save(); c.translate(X, Y); c.rotate(a + k * 2); box(c, -4, -2, 8, 4, 1.8, COL[i % 4 ? col : 8]); c.restore(); } };
export const baudruche = make({
  id: 'baudruche', name: 'Baudruche', rule: 'Reste appuyé pour gonfler, lâche avant que ça éclate.', time: 11, vivid: true,
  how: 'Tout le monde gonfle le même ballon, et personne ne sait quand il éclate. Lâche trop tôt, tu marques peu. Lâche trop tard, tu ne marques rien.',
  art: P('M12 1.500A8 9 0 0 1 12 19.500A8 9 0 0 1 12 1.500Z', 'R') + P('M12 18.500L9.500 22.500H14.500Z', 'R') + L('M7.500 8.500A5 5 0 0 1 9.500 5.500', 'P', 1.8),
  make: r => ({ cap: 1.4 + r() ** .9 * 5.6 }), title: () => 'Gonfle, mais pas trop', truth: () => 'Le trait montre la limite', mark: (q, a) => a > 0 && a < q.cap ? 100 * a / q.cap : 0,
  down(v) { if (!v.st.on) { v.st.on = performance.now(); v.st.n = 0; } }, up(v) { if (v.st.on) { const s = (performance.now() - v.st.on) / 1000; v.g.sfx('swish', { rate: .8 }); v.say(Math.round(s * 1000) / 1000); } },
  tick(v) { if (!v.st.on) return; const s = (performance.now() - v.st.on) / 1000; if (s >= v.q.cap) { v.st.pop = performance.now(); v.g.sfx('boom', { vol: .8, rate: 1.4 }); v.g.fx.shake(16); v.say(-1); } else if (s * 5 > v.st.n) { v.st.n++; v.g.sfx('tick', { rate: .7 + s * .16, vol: .5 }); v.g.buzz('tick'); } },
  play(c, q, a, t, v) { const col = v.demo ? 2 : SLOT[v.g.id]; if (v.st.pop) return burst(c, 50, 44, BR(q.cap), col, clamp((performance.now() - v.st.pop) / 500, 0, 1)); const s = v.demo ? clamp(t - .4, 0, a) : v.phase === 'wait' ? a : v.st.on ? (performance.now() - v.st.on) / 1000 : 0; bal(c, 50, 44, BR(s), col, t); },
  plate(c, q, a, k, col) { const pop = !(a > 0 && a < q.cap), s = pop ? q.cap : a; if (pop && k > .55) burst(c, 50, 44, BR(s) * .8, col, clamp((k - .55) / .45, 0, 1)); else bal(c, 50, 44, BR(s * k), col); if (k > .7) { c.strokeStyle = T.ink; c.lineWidth = 1.3; c.setLineDash([3, 3]); c.beginPath(); c.arc(50, 44, BR(q.cap), 0, 7); c.stroke(); c.setLineDash([]); } },
  guess: (q, e, r, err) => { const s = Math.max(.5, 2.6 + slip(r) * 1.5 * err); return s < q.cap ? Math.round(s * 100) / 100 : -1; }, think: (q, a, r) => 1 + r() + (a > 0 ? a : q.cap), film: [{ cap: 5.4 }, () => 4.2, 5],
});

/* ---------- L'équilibre ----------
 * Trouver où poser la planche pour qu'elle ne penche pas. */
const PX = v => 10 + 8 * v, mid = q => q.l.reduce((s, [x, n]) => s + x * n, 0) / q.l.reduce((s, e) => s + e[1], 0);
const plank = (c, q, y) => { box(c, 7, y, 86, 4, 1.6, T.ink); for (let i = 0; i <= 10; i++) box(c, PX(i) - .4, y + 1, .8, 2, .3, T.panel); for (const [x, n, col] of q.l) for (let i = 0; i < n; i++) bk(c, PX(x) - 3.7, y - 7.6 * (i + 1), 7.4, col); }, foot = (c, x, y, col) => poly(c, [[x, y], [x - 8, y + 14], [x + 8, y + 14]], col);
export const equilibre = make({
  id: 'equilibre', name: 'L\'équilibre', rule: 'Glisse l\'appui sous la planche pour qu\'elle ne penche pas.', ok: true, time: 15, cat: 'calcul',
  how: 'Tous les blocs pèsent pareil, mais plus ils sont loin de l\'appui, plus ils tirent. Trouve le point où la planche tient à plat, et valide.',
  art: Q(2, 4, 6, 'B', 1) + Q(2, 10, 6, 'B', 1) + Q(16, 10, 6, 'R', 1) + L('M1.500 17.500H22.500', 'K', 2.4) + P('M9.500 18L13.500 23.500H5.500Z', 'Y'),
  make: (r, k) => { let l; do { const n = 2 + (k > 0 ? r.int(2) : 0) + (k > 2 ? 1 : 0), xs = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, n), cs = r.shuffle([1, 2, 3, 4, 5, 6, 7]); l = xs.map((x, i) => [x, 1 + r.int(k ? 5 : 3), cs[i]]); } while (Math.abs(mid({ l }) - 5) < .35 || Math.max(...l.map(e => e[0])) - Math.min(...l.map(e => e[0])) < 4); return { l }; },
  title: () => 'Où poser l\'appui ?', truth: () => 'Ça penche ou ça tient ?', start: () => 5, mark: (q, a) => 100 - 32 * Math.max(0, Math.abs(a - mid(q)) - .06),
  down(v, x) { v.a = Math.round(clamp((x - 10) / 8, 0, 10) * 100) / 100; }, move(v, x) { v.a = Math.round(clamp((x - 10) / 8, 0, 10) * 100) / 100; },
  play(c, q, a, t, v) { plank(c, q, 58); foot(c, PX(a), 62, mine(v)); line(c, T.line, 1.4, [4, 77], [96, 77]); },
  plate(c, q, a, k, col) { const d = mid(q) - a, x = PX(a), A = Math.sign(d) * Math.min(.32, Math.abs(d) * .16) * (Math.abs(d) < .08 ? 0 : 1) * ease.back(k); foot(c, x, 62, COL[col]); c.save(); c.translate(x, 60); c.rotate(A); c.translate(-x, -60); plank(c, q, 58); c.restore(); line(c, T.line, 1.4, [4, 77], [96, 77]); if (k > .8) pin(c, PX(mid(q)), 80, T.ink, -1); },
  guess: (q, e) => clamp(mid(q) + e * .8, 0, 10), think: (q, a, r) => 3 + r() * 5, film: [{ l: [[1, 2, 2], [8, 4, 1]] }, t => lerp(5, 5.5, ease.io(clamp((t - .6) / 1, 0, 1))), 2],
});

/* ---------- Le schéma ----------
 * Un trait relie des points, il faut le refaire de mémoire. */
const DX = i => 20 + i % 3 * 30, DY = i => 20 + (i / 3 | 0) * 30, STEP = .42, seeS = q => .5 + q.l.length * STEP + .5, pad = c => { for (let i = 0; i < 9; i++) dot(c, DX(i), DY(i), 4, T.line); };
export const schema = make({
  id: 'schema', name: 'Le schéma', rule: 'Regarde le trait, puis refais-le de mémoire.', time: 9, wait: q => seeS(q), cat: 'tete',
  how: 'Un trait passe d\'un point à l\'autre, puis s\'efface. Refais le même chemin, dans le même sens, sans lever le doigt. Il s\'allonge à chaque manche.',
  art: [[4, 4], [12, 4], [20, 4], [4, 12], [12, 12], [20, 12], [4, 20], [12, 20], [20, 20]].map(([x, y]) => O(x, y, 1.9, 'G')).join('') + L('M4 4L12 12L20 4V20L12 20', 'B', 2.8),
  make: (r, k) => { const n = 4 + k; for (; ;) { const l = [r.int(9)]; while (l.length < n) { const a = l.at(-1), o = [...Array(9).keys()].filter(b => { const dx = Math.abs(a % 3 - b % 3), dy = Math.abs((a / 3 | 0) - (b / 3 | 0)); return !l.includes(b) && !(dx % 2 === 0 && dy % 2 === 0); }); if (!o.length) break; l.push(r.pick(o)); } if (l.length === n) return { l }; } },
  title: (q, t) => t < seeS(q) ? 'Regarde bien' : 'À toi, sans lever le doigt', truth: () => 'Le bon chemin en ' + (T.dark ? 'blanc' : 'noir'), mark: (q, a) => { let n = 0; while (n < q.l.length && a[n] === q.l[n]) n++; return n < 2 ? 0 : 100 * n / q.l.length; },
  down(v, x, y) { if (v.age < seeS(v.q)) return; v.st.l = []; G5(v, x, y); }, move(v, x, y) { if (v.st.l) { v.st.p = [x, y]; G5(v, x, y); } }, up(v) { const l = v.st.l; v.st.p = null; if (!l) return; if (l.length < 2) { v.st.l = null; return; } v.say([...l]); },
  tick(v, t) { const i = Math.floor((t - .5) / STEP); if (i >= 0 && i < v.q.l.length && i !== v.st.i) { v.st.i = i; v.g.note(i + 2, { vol: .6 }); } },
  play(c, q, a, t, v) { pad(c); const n = (t - .5) / STEP, end = seeS(q); if (t < end && n > 0) { c.globalAlpha *= clamp((end - t) / .2, 0, 1); const m = Math.min(q.l.length - 1, Math.floor(n)), k = ease.io(clamp((n - m) * 1.6, 0, 1)), l = q.l.slice(0, m + 1).map(i => [DX(i), DY(i)]); if (m < q.l.length - 1) { const b = q.l[m + 1]; l.push([lerp(DX(q.l[m]), DX(b), k), lerp(DY(q.l[m]), DY(b), k)]); } line(c, T.ink, 3.6, ...l); dot(c, DX(q.l[0]), DY(q.l[0]), 6, T.ink); } const L1 = v.demo ? t > end ? q.l.slice(0, 1 + Math.floor((t - end) / .3)) : null : v.st.l; if (L1?.length) { const l = L1.map(i => [DX(i), DY(i)]); if (v.st.p) l.push(v.st.p); line(c, mine(v), 3.6, ...l); for (const i of L1) dot(c, DX(i), DY(i), 5.4, mine(v)); } },
  plate(c, q, a, k, col) { pad(c); const w = q.l.map(i => [DX(i), DY(i)]), m = a.map(i => [DX(i), DY(i)]); line(c, T.ink, 7, ...w); line(c, COL[col], 3.4, ...m.slice(0, 1 + Math.round((m.length - 1) * k))); dot(c, ...w[0], 6.4, T.ink); dot(c, ...m[0], 4, COL[col]); },
  guess(q, e, r, err) { const l = [...q.l]; for (let i = 1; i < l.length; i++) if (r() < .05 * err * (i > 3 ? 1.8 : .7)) { l[i] = (l[i] + 1 + r.int(7)) % 9; break; } return l; }, think: (q, a, r) => seeS(q) + 1.2 + a.length * .3 + r() * 1.5, film: [{ l: [0, 4, 2, 5, 7] }, () => [0, 4, 2, 5, 7], 5.1, 1.5],
});
function G5(v, x, y) { const l = v.st.l; for (let i = 0; i < 9; i++) if (hyp(x - DX(i), y - DY(i)) < 11 && !l.includes(i)) { l.push(i); v.g.note(l.length + 1, { vol: .6 }); v.g.buzz('click'); return; } }

/* ---------- Chacun sa place ----------
 * Des blocs apparaissent puis s'effacent : remettre l'un d'eux où il était. */
const seeP = q => 1.5 + q.l.length * .38;
export const place = make({
  id: 'place', name: 'Où était-il\u00a0?', rule: 'Des blocs apparaissent puis s\'effacent. Remets celui qu\'on te donne à sa place.', time: 9, wait: seeP, cat: 'tete',
  how: 'Tu vois les blocs quelques secondes, puis il n\'en reste qu\'un, sans sa place. Glisse-le là où il était. Il y en a un de plus à chaque manche.',
  art: Q(3, 3, 6, 'B', 1) + Q(15, 6, 6, 'Y', 1) + L('M6 15.500H12V21.500H6Z', 'G', 1.6) + Q(13.500, 14, 7, 'R', 1.2),
  make: (r, k) => { const n = 3 + k, cs = r.shuffle([1, 2, 3, 4, 5, 6, 7]), l = []; while (l.length < n) { const e = [r.range(9, 91), r.range(9, 91), cs[l.length]]; if (l.every(o => hyp(o[0] - e[0], o[1] - e[1]) > 21)) l.push(e.map(r1)); } return { l, i: r.int(n) }; },
  title: (q, t) => t < seeP(q) ? 'Retiens les places' : 'Remets-le à sa place', truth: () => 'Il était là', start: () => null, mark: (q, a) => 100 - 2.5 * Math.max(0, hyp(a[0] - q.l[q.i][0], a[1] - q.l[q.i][1]) - 2),
  down(v, x, y) { if (v.age > seeP(v.q) + .15) { v.a = [clamp(x, 6, 94), clamp(y, 6, 94)]; v.g.sfx('pick'); } }, move(v, x, y) { if (v.a) v.a = [clamp(x, 6, 94), clamp(y, 6, 94)]; }, up(v) { if (v.a) v.say(v.a.map(r1)); },
  play(c, q, a, t, v) { box(c, 0, 0, 100, 100, 7, T.panel); const e = seeP(q); if (t < e) { for (const [i, [x, y, col]] of q.l.entries()) { const k = ease.back(clamp((t - i * .09) / .25, 0, 1)) * (1 - ease.io(clamp((t - e + .2) / .2, 0, 1))); bk(c, x - 6.5, y - 6.5, 13, col, k); } return; } const [x, y] = a ?? [50, 50], k = a ? 1.12 : 1 + Math.sin(t * 6) * .07; bk(c, x - 6.5, y - 6.5, 13, q.l[q.i][2], k); if (!a) text(c, '?', 50, 65, 13, T.sub, { w: 800 }); },
  plate(c, q, a, k, col) { for (const [x, y, c1] of q.l) bk(c, x - 6, y - 6, 12, c1, 1, .22); const [x, y, c1] = q.l[q.i]; line(c, T.ink, 1.6, a, [lerp(a[0], x, k), lerp(a[1], y, k)]); if (k > .8) bk(c, x - 6.5, y - 6.5, 13, c1); dot(c, ...a, 4.6, T.panel); dot(c, ...a, 3.4, COL[col]); },
  guess: (q, e, r) => [clamp(q.l[q.i][0] + e * 9, 4, 96), clamp(q.l[q.i][1] + slip(r) * 7, 4, 96)].map(r1), think: (q, a, r) => seeP(q) + 1.2 + r() * 2.5, film: [{ l: [[22, 26, 2], [72, 20, 3], [58, 62, 1], [20, 78, 5]], i: 2 }, t => { const k = ease.io(clamp((t - 2.9) / .7, 0, 1)); return t < 2.8 ? null : [lerp(50, 62, k), lerp(50, 67, k)]; }, 3.9],
});

/* ---------- Tempo ----------
 * Quatre coups pour prendre le rythme, six à continuer seul. */
const beat = (q, i) => .7 + i * q.p, TAPS = 6;
export const tempo = make({
  id: 'tempo', name: 'Tempo', rule: 'Écoute quatre coups, puis continue au même rythme.', time: 3, wait: q => 11 * q.p, cat: 'adresse',
  how: 'Quatre coups donnent la mesure. À toi d\'en taper six de plus, exactement au même rythme, sans que rien ne t\'aide.',
  art: P('M8.500 2.500H15.500L20 21.500H4Z', 'O') + L('M12 17L18.500 5', 'K', 2.4) + O(16.300, 9, 2.4, 'B'),
  make: (r, k) => ({ p: Math.round([.62, .5, .84, .42, .7][k % 5] * r.range(.9, 1.12) * 1000) / 1000 }), title: (q, t) => t < beat(q, 3.4) ? 'Écoute' : 'Continue, six coups', truth: () => 'Qui a tenu la mesure ?',
  mark(q, a) { let e = 0; for (let i = 0; i < TAPS; i++) e += a[i] === undefined || a[i] === null ? 1 : Math.min(1, Math.abs(a[i] - beat(q, 4 + i)) / q.p); return 100 - 150 * Math.max(0, e / TAPS - .025); },
  tick(v, t) { const i = Math.floor((t - .7) / v.q.p); if (i >= 0 && i < 4 && i !== v.st.i) { v.st.i = i; v.st.b = performance.now(); v.g.sfx('count'); v.g.buzz('click'); } }, late: v => v.st.l?.length ? v.st.l : undefined,
  down(v) { if (v.age < beat(v.q, 3.45)) return; const l = v.st.l ??= []; l.push(Math.round(v.age * 1000) / 1000); v.st.h = performance.now(); v.g.sfx('tap', { rate: 1.1 }); v.g.buzz('click'); if (l.length >= TAPS) v.say(l); },
  play(c, q, a, t, v) { const n = performance.now(), i = Math.floor((t - .7) / q.p), pulse = v.demo ? Math.max(0, 1 - ((t - .7) % q.p) / .22) * (t > .7 ? 1 : 0) : Math.max(0, 1 - (n - (v.st.h ?? v.st.b ?? -1e6)) / 220), own = v.demo ? i > 3 : !!v.st.l, done = v.demo ? clamp(i - 3, 0, TAPS) : v.st.l?.length ?? 0; dot(c, 50, 42, 26 + pulse * 7, own ? mine(v) : T.ink); dot(c, 50, 42, 19 + pulse * 5, own ? shade(mine(v), .16) : T.sub); for (let j = 0; j < 4 + TAPS; j++) dot(c, 12 + j * 8.45, 88, j < 4 ? 2.6 : 3.2, j < 4 ? i >= j ? T.ink : T.line : j - 4 < done ? mine(v) : T.line); },
  plate(c, q, a, k, col) { let s = 0, m = 0; for (let i = 0; i < TAPS; i++) { const x = 13 + i * 14.8; line(c, T.line, 2.2, [x, 26], [x, 62]); if (a[i] == null) continue; const d = (a[i] - beat(q, 4 + i)) / q.p; s += d; m++; dot(c, x + clamp(d, -.9, .9) * 14.8 * k, 44, 5, COL[col]); } s /= m || 1; text(c, m < TAPS ? 'Pas fini' : Math.abs(s) < .04 ? 'En mesure' : s < 0 ? 'Trop vite' : 'Trop lent', 50, 80, 12, T.ink, { w: 700 }); },
  guess(q, e, r, err) { const p = q.p * (1 + e * .022); let t = beat(q, 4) + slip(r) * .03 * err; return Array.from({ length: TAPS }, () => { const v = Math.round(t * 1000) / 1000; t += p + slip(r) * .018 * err; return v; }); }, think: (q, a) => a.at(-1) + .05, film: [{ p: .5 }, () => [2.72, 3.2, 3.75, 4.2, 4.66, 5.15], 5.3],
});

/* ---------- Curling ----------
 * Lancer le palet d'un coup de doigt, pour qu'il s'arrête au centre. */
const PY = d => 90 - d, slide = k => 1 - (1 - k) ** 2.2;
const ice = (c, q) => { box(c, 27, 1, 46, 98, 5, T.cell); const y = PY(q.d); dot(c, 50, y, 15, COL[2]); dot(c, 50, y, 10.4, T.panel); dot(c, 50, y, 6, COL[1]); dot(c, 50, y, 2.2, T.panel); line(c, T.line, 1.4, [30, 80], [70, 80]); }, stone = (c, x, y, col, k = 1) => { dot(c, x, y + .8, 5.4 * k, T.dark ? '#0C0E11' : shade(COL[col], -.35)); dot(c, x, y, 5.4 * k, T.ink); dot(c, x, y, 4.2 * k, COL[col]); box(c, x - .9, y - 3 * k, 1.8, 6 * k, .8, T.ink); };
export const curling = make({
  id: 'curling', name: 'Curling', rule: 'Lance le palet d\'un coup de doigt. Il doit s\'arrêter au centre.', n: 6, time: 9, cat: 'adresse', vivid: true,
  how: 'Un glissé rapide vers le haut lance le palet, plus ou moins loin selon ton geste. La cible change de place à chaque lancer. Trop fort, il sort de la piste.',
  art: O(12, 8, 7.5, 'B') + O(12, 8, 4.6, 'P') + O(12, 8, 2, 'R') + O(12, 20, 3.4, 'K') + L('M12 14.800V16', 'G', 1.6),
  make: r => ({ d: Math.round(r.range(32, 76)) }), title: () => 'Au centre de la cible', truth: () => 'Qui s\'en approche ?', mark: (q, a) => a > 92 ? 0 : 100 - 2.7 * Math.max(0, Math.abs(a - q.d) - .8),
  down(v, x, y) { v.st.l = [[performance.now(), x, y]]; }, move(v, x, y) { const l = v.st.l; if (!l) return; l.push([performance.now(), x, y]); while (l.length > 2 && l.at(-1)[0] - l[0][0] > 90) l.shift(); },
  up(v, x, y) { const l = v.st.l, n = performance.now(); v.st.l = null; if (!l) return; const a = l[0], s = (a[2] - y) / Math.max(.012, (n - a[0]) / 1000); if (n - l.at(-1)[0] > 120 || s < 22) { v.g.sfx('bad', { vol: .5 }); return; } v.st.go = n; v.g.sfx('swish', { rate: .7 }); v.say(r1(Math.min(100, 2.75 * Math.sqrt(s)))); },
  play(c, q, a, t, v) { ice(c, q); const go = v.demo ? clamp((t - .7) / 1.2, 0, 1) : v.st.go ? clamp((performance.now() - v.st.go) / 1200, 0, 1) : 0, D = go && a ? a * slide(go) : 0, off = D > 92; if (!go) { const k = t * 1.2 % 1; c.globalAlpha *= 1 - k; line(c, T.ink, 1.6, [46, 74 - k * 8], [50, 70 - k * 8], [54, 74 - k * 8]); c.globalAlpha = 1; } stone(c, 50, PY(D), v.demo ? 2 : SLOT[v.g.id], off ? .6 : 1); },
  plate(c, q, a, k, col) { ice(c, q); stone(c, 50, PY(a * slide(k)), col, a > 92 && k > .95 ? .5 : 1); },
  guess: (q, e) => r1(clamp(q.d + e * 9, 12, 100)), think: (q, a, r) => 1 + r() * 3, film: [{ d: 62 }, () => 58, 2.1],
});
export const OEIL = [trait, moitie, chrono, teinte, angle, baudruche, curling, tempo, equilibre, ligne, schema, place];
