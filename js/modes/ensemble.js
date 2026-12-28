// Ce que partagent les jeux où l'on est dans le même camp : former les équipes, une bulle, une annonce, une flèche, une petite tête.
import { T, COL, SLOT, onColor, block, shade, text } from '../core/theme.js';
import { clamp, ease } from '../core/util.js';
import { box, eyes } from '../core/mini.js';

export const INK = '#16181D', GREEN = '#8DB52B';
/** Une équipe jusqu'à trois, deux au-delà. Les humains d'abord, pour qu'ils aient quelqu'un à qui parler. */
export const camps = (ids, bots, r) => { const l = [...r.shuffle(ids.filter(i => !bots.has(i))), ...r.shuffle(ids.filter(i => bots.has(i)))], k = Math.ceil(l.length / 2); return l.length < 4 ? [l] : [l.slice(0, k), l.slice(k)]; };
/** Une phrase dans son bandeau, centrée en x, y. u : secondes depuis son arrivée, dur : ce qu'elle dure. */
export function annonce(c, s, x, y, u, { dur = 1.7, size = 23, max = 330, col = T.ink, ink = T.bg } = {}) {
  const z = ease.back(clamp(u / .2, 0, 1)) * (1 - clamp((u - dur + .15) / .15, 0, 1)); if (z < .02) return false; c.save(); c.translate(x, y); c.scale(z, z); c.font = `800 ${size}px Lexend, sans-serif`; const w = Math.min(max, c.measureText(s).width + size * 1.5); box(c, -w / 2, -size, w, size * 2, size * .6, col); text(c, s, 0, 2, size, ink, { w: 800, max: w - size * .9 }); c.restore(); return true;
}
/** Ce que crie un joueur, dans une bulle à sa couleur dont la pointe vise px, py. */
export function bulle(c, s, x, y, id, { size = 15, max = 150, px = x, py = y + 24, k = 1 } = {}) {
  if (k < .03) return; c.save(); c.translate(x, y); c.scale(k, k); c.translate(-x, -y); c.font = `800 ${size}px Lexend, sans-serif`; const w = Math.min(max, c.measureText(s).width + size * 1.3), h = size * 1.9, a = Math.atan2(py - y, px - x), nx = -Math.sin(a) * 6, ny = Math.cos(a) * 6, d = Math.min(Math.hypot(px - x, py - y), Math.max(h, w) * .5 + 9); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.moveTo(x + nx, y + ny); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); c.lineTo(x - nx, y - ny); c.fill(); box(c, x - w / 2, y - h / 2, w, h, size * .55, COL[SLOT[id]]); text(c, s, x, y + 1, size, onColor(id), { w: 800, max: w - size * .8 }); c.restore();
}
/** Une flèche pleine, cap d : 0 à droite, 1 en bas, 2 à gauche, 3 en haut. z : sa demi-taille. */
export function fleche(c, x, y, z, d, col) { c.save(); c.translate(x, y); c.rotate(d * Math.PI / 2); c.fillStyle = c.strokeStyle = col; c.lineJoin = 'round'; c.lineWidth = z * .28; c.beginPath(); for (const [u, v] of [[-.8, -.3], [.02, -.3], [.02, -.78], [.86, 0], [.02, .78], [.02, .3], [-.8, .3]]) c.lineTo(u * z, v * z); c.closePath(); c.fill(); c.stroke(); c.restore(); }
/** La tête d'un joueur : son bloc et deux yeux. */
export function tete(c, x, y, z, id, dx = 0, dy = 0, shut = false) { block(c, x - z / 2, y - z / 2, z, SLOT[id]); eyes(c, x, y - z * .04, z * .17, dx, dy, shut); }
/** Un gros bouton en relief. on : enfoncé ; off : on ne peut pas y toucher. */
export function touche(c, b, col, on, off) { const r = Math.min(18, b.h * .28), base = off ? T.cell : col; box(c, b.x, b.y, b.w, b.h, r, off ? T.cell : shade(col, -.3)); box(c, b.x, b.y + (on ? 4 : 0), b.w, b.h - (off ? 0 : on ? 4 : 6), r, base); }
