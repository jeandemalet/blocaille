// De quoi dessiner les vignettes animées des jeux : un carré de 100 sur 100, t en secondes.
import { T, COL, rrect, shade, text } from './theme.js';
import { clamp, ease, lerp } from './util.js';

export const k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1), io = (t, a, b) => ease.io(k01(t, a, b)), pop = (t, a, d = .25) => t < a ? 0 : ease.back(k01(t, a, a + d));
export const box = (c, x, y, w, h, r, col) => { c.fillStyle = col; rrect(c, x, y, w, h, r); c.fill(); };
export const slot = (c, x, y, q) => box(c, x + q * .05, y + q * .05, q * .9, q * .9, q * .15, T.cell);
export const grid = (c, X, Y, q, w, h = w) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) slot(c, X + x * q, Y + y * q, q); };
export const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill(); };
export const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); };
export const tip = (c, x, y, down = 1) => { c.globalAlpha = .3; dot(c, x, y, 9 - down * 2, T.ink); c.globalAlpha = 1; if (down > .5) { c.strokeStyle = T.ink; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); } };
/** Position le long d'une suite de points [t, x, y]. */
export const along = (t, ...p) => { let i = 1; while (i < p.length - 1 && t > p[i][0]) i++; const [a, x, y] = p[i - 1], [b, X, Y] = p[i], k = io(t, a, b); return [lerp(x, X, k), lerp(y, Y, k)]; };
export const hexa = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); };
export const tri = (i, r, y = 54) => { const a = Math.PI / 2 + i * Math.PI * 2 / 3; return [50 + Math.cos(a) * r, y + Math.sin(a) * r]; };
/** Bloc en relief : une face, un côté. */
export const cube = (c, x, y, s, h, col, r = 2) => { const f = typeof col === 'string' ? col : COL[col]; box(c, x - s / 2, y - s / 2, s, s, r, shade(f, -.35)); box(c, x - s / 2, y - s / 2 - h / 2, s, s, r, shade(f, -.35)); box(c, x - s / 2, y - s / 2 - h, s, s, r, f); };
/** Deux yeux qui regardent vers (dx, dy). */
export const eyes = (c, x, y, r, dx = 0, dy = 0, shut = false) => { for (const q of [-1, 1]) { if (shut) { line(c, '#16181D', r * .3, [x + q * r - r * .5, y], [x + q * r + r * .5, y]); continue; } dot(c, x + q * r, y, r * .72, '#fff'); dot(c, x + q * r + dx * r * .26, y + dy * r * .26, r * .38, '#16181D'); } };
/** La pastille d'une question qui compte double (rouge) ou triple (dorée). */
export function badge(c, x, y, v, k = 1) { if (v < 2 || k <= 0) return; c.save(); c.translate(x, y); c.scale(k, k); box(c, -17, -13, 34, 26, 9, COL[v > 2 ? 3 : 1]); text(c, '×' + v, 0, 1, 17, v > 2 ? '#16181D' : '#fff', { w: 800 }); c.restore(); }
