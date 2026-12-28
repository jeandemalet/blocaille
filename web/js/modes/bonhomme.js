// Le petit bloc à deux yeux des jeux à plusieurs dessinés à plat, et ce que ces jeux partagent : la bulle d'annonce, l'étiquette d'un joueur, les points doubles de la fin.
import { T, COL, SLOT, block, rrect, shade, text } from '../core/theme.js';
import { clamp, ease } from '../core/util.js';
import { box, dot, line } from '../core/mini.js';
import { soon } from './surprises.js';
import { chip } from './tumulte.js';

export const INK = '#16181D', CREAM = '#FBF3E4', TAU = Math.PI * 2;
/** Un bloc posé sur ses pieds en x, y. s : sa taille ; k : sa couleur. face : rien, dodo, froid, peur, joie, ko, effort. q : écrasement de -1 à 1. */
export function guy(c, x, y, s, k, { a = 0, q = 0, dx = 0, dy = 0, face = '', t = 0, legs = 0, dim = 1 } = {}) {
  const old = c.globalAlpha; c.globalAlpha = old * dim; c.save(); c.translate(x, y); c.rotate(a);
  const w = s * (1 + q * .32), h = s * (1 - q * .4), foot = s * .14;
  for (const d of [-1, 1]) box(c, d * w * .24 - s * .12, -foot - Math.max(0, Math.sin(legs + (d > 0 ? 0 : Math.PI))) * s * .12 * (legs ? 1 : 0), s * .24, foot, s * .05, shade(COL[k], -.35));
  c.save(); c.translate(0, -foot - h / 2); c.scale(w / s, h / s); block(c, -s / 2, -s / 2, s, k); c.restore();
  const X = dx * s * .08, Y = -foot - h * .58 + dy * s * .06, e = s * .19, r = s * .135, ink = INK;
  if (face === 'dodo' || face === 'joie') for (const d of [-1, 1]) { c.strokeStyle = k === 3 || k === 4 ? INK : '#fff'; c.lineWidth = s * .055; c.lineCap = 'round'; c.beginPath(); face === 'joie' ? c.arc(X + d * e, Y + r * .5, r * .75, Math.PI * 1.1, Math.PI * 1.9) : c.arc(X + d * e, Y - r * .3, r * .75, Math.PI * .1, Math.PI * .9); c.stroke(); }
  else if (face === 'ko') for (const d of [-1, 1]) for (const u of [-1, 1]) line(c, k === 3 || k === 4 ? INK : '#fff', s * .06, [X + d * e - r * .6, Y - u * r * .6], [X + d * e + r * .6, Y + u * r * .6]);
  else { const z = face === 'peur' ? 1.25 : 1; for (const d of [-1, 1]) { dot(c, X + d * e, Y, r * z, '#fff'); dot(c, X + d * e + dx * r * .35, Y + dy * r * .35, r * (face === 'peur' ? .42 : .55), ink); } if (face === 'effort') for (const d of [-1, 1]) line(c, ink, s * .05, [X + d * (e + r), Y - r * 1.5], [X + d * (e - r * .8), Y - r * .8]); }
  const M = Y + h * .3; if (face === 'peur') { c.fillStyle = ink; c.beginPath(); c.ellipse(X, M, s * .1, s * .085, 0, 0, TAU); c.fill(); } else if (face === 'joie') { c.fillStyle = ink; c.beginPath(); c.arc(X, M - s * .05, s * .13, 0, Math.PI); c.fill(); } else if (face === 'froid') { const p = []; for (let i = 0; i < 5; i++) p.push([X + (i - 2) * s * .06, M + (i % 2 ? -1 : 1) * s * .025 * (1 + Math.sin(t * 40) * .4)]); line(c, ink, s * .045, ...p); } else if (face === 'effort') box(c, X - s * .1, M - s * .03, s * .2, s * .07, s * .02, ink);
  c.restore(); c.globalAlpha = old;
}
/** L'étiquette d'un joueur : son nom sur sa couleur. */
export function tag(c, g, id, x, y, s = 13) { const n = id === g.id ? 'Toi' : g.name(id); c.font = `700 ${s}px Lexend, sans-serif`; const w = Math.min(84, c.measureText(n).width) + 12; box(c, x - w / 2, y - s * .8, w, s * 1.6, s * .5, COL[SLOT[id]]); text(c, n, x, y + 1, s, SLOT[id] === 3 || SLOT[id] === 4 ? INK : '#fff', { w: 700, max: 84 }); }
/** Une phrase qui saute au milieu, puis s'en va. u : secondes depuis son départ. */
export function shout(c, s, x, y, u, { col = T.ink, ink = T.bg, size = 24, dur = 1.3, max = 340 } = {}) { const z = ease.back(clamp(u / .2, 0, 1)) * (1 - clamp((u - dur + .15) / .15, 0, 1)); if (z <= .02) return; c.save(); c.translate(x, y); c.scale(z, z); c.font = `800 ${size}px Lexend, sans-serif`; const w = Math.min(max, c.measureText(s).width) + size * 1.5; box(c, -w / 2, -size, w, size * 2, size * .6, col); text(c, s, 0, 2, size, ink, { w: 800, max }); c.restore(); }
/** Les points doubles de la fin : l'annonce, puis ce qu'il en reste. */
export function twice(c, g, t, from, to, y) { if (t > from - 3.6 && t <= from) { soon(c, g, 'Points doubles', from - t, y); return true; } if (t > from && t < to && g.live()) { chip(c, g, 'Points doubles', clamp((to - t) / (to - from), 0, 1), y, 3); return true; } return false; }
/** Ce qui reste de force dans les bras : une barre en bas, ou à gauche en largeur. */
export function force(c, g, e, label, strong) { const A = g.area, land = !!g.bar, w = land ? 12 : Math.min(230, A.w - 120), h = land ? Math.min(180, A.h * .5) : 14, x = land ? A.x + 10 : g.W / 2 - w / 2, y = land ? A.y + A.h - h - 12 : A.y + A.h - 46, u = clamp(e, 0, 1), col = u < .25 ? COL[1] : u < .5 ? COL[7] : '#8DB52B'; box(c, x, y, w, h, 7, T.cell); land ? box(c, x, y + h * (1 - u), w, Math.max(6, h * u), 6, col) : box(c, x, y, Math.max(10, w * u), h, 7, col); if (!land) text(c, label, g.W / 2, y - 15, strong ? 17 : 13, strong ? T.ink : T.sub, { w: 700 }); }
