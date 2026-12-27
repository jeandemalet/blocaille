// Ce que partagent les arènes à surprises : les bonus posés au sol, la bulle, l'onde, et l'annonce de ce qui arrive.
import { T, COL, rrect, text } from '../core/theme.js';
import { clamp } from '../core/util.js';
import { rgb, tint } from '../core/gl.js';

const WHITE = [1, 1, 1], HUE = { eclair: 3, bulle: 2, onde: 7, aimant: 1, gomme: 4, fantome: 6, gel: 5, etoile: 3 };
export const hue = k => HUE[k], tone = k => rgb(COL[HUE[k]]);
/** Un bonus qui flotte et tourne sur sa pastille. t0 : le moment de son arrivée. */
export function gift(sc, k, x, z, t0 = 0, y0 = 0) {
  const now = performance.now(), s = Math.min(1, (now - t0) / 240), y = y0 + .4 + Math.sin(now / 260 + x) * .08, a = now / 700, c = tone(k), ca = Math.cos(a), sa = Math.sin(a), at = (mesh, f, h, d, w, H, D, col, o) => sc.put(mesh, x + (ca * f - sa * d) * s, y + h * s, z + (sa * f + ca * d) * s, w * s, H * s, D * s, col, { yaw: -a, b: .05, pat: 5, ...o });
  sc.put('cyl', x, y0, z, 1.7 * s, .05, 1.7 * s, tint(c, T.dark ? -.55 : .6), { b: .02, pat: 4 });
  if (k === 'eclair') { at('box', .13, .34, 0, .34, .52, .2, c); at('box', 0, .27, 0, .66, .18, .2, c); at('box', -.13, 0, 0, .34, .5, .2, c); }
  else if (k === 'bulle') { at('ball', 0, 0, 0, 1, 1, 1, c, { b: 0 }); at('ball', .2, .52, .2, .36, .36, .36, WHITE, { b: 0 }); }
  else if (k === 'onde') { at('cyl', 0, 0, 0, 1.15, .18, 1.15, c); at('cyl', 0, .18, 0, .8, .18, .8, WHITE); at('cyl', 0, .36, 0, .46, .2, .46, c); }
  else if (k === 'aimant') { for (const d of [-.28, .28]) { at('box', 0, .22, d, .28, .5, .28, c); at('box', 0, 0, d, .28, .24, .28, WHITE); } at('box', 0, .66, 0, .28, .28, .84, c); }
  else if (k === 'gomme') { at('box', 0, .1, .1, .5, .42, .66, c); at('box', 0, .1, -.42, .5, .42, .36, WHITE); }
  else if (k === 'fantome') { at('cyl', 0, 0, 0, .78, .5, .78, c); at('ball', 0, .2, 0, .78, .74, .78, c, { b: 0 }); for (const d of [-.16, .16]) at('ball', .32, .46, d, .18, .22, .18, WHITE, { b: 0 }); }
  else if (k === 'gel') for (let i = 0; i < 3; i++) sc.put('box', x, y + .2, z, 1.1 * s, .2 * s, .2 * s, i ? c : WHITE, { yaw: -a + i * Math.PI / 3, b: .04, pat: 5 });
  else for (let i = 0; i < 5; i++) { const e = a + i / 5 * Math.PI * 2; sc.put('cone', x + Math.cos(e) * .3 * s, y + .16, z + Math.sin(e) * .3 * s, .4 * s, .5 * s, .4 * s, c, { b: 0, pat: 5 }); }
}
/** Une bulle autour d'un corps protégé : deux anneaux qui tournent, on voit toujours qui est dedans. */
export const bubble = (sc, b, c, d = 2.5, y = -.35) => {
  const now = performance.now() / 300, q = d * (1 + Math.sin(now) * .03);
  for (const [n, h, r, v] of [[12, .42, .5, .5], [7, .82, .31, -.7]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + now * v; sc.put('box', b.x + Math.cos(a) * q * r, y + q * h, b.z + Math.sin(a) * q * r, .36, .15, .15, c, { b: .05, yaw: -a - Math.PI / 2, pat: 5 }); }
};
/** Tout le monde autour est soufflé. Rend ceux qui ont bougé. */
export const blast = (W, b, R = 6, v = 15) => { const l = []; for (const o of W.l) { const x = o.x - b.x, z = o.z - b.z, d = Math.hypot(x, z) || .1; if (o === b || d > R) continue; const k = v * (1.15 - d / R * .5) / d; o.vx += x * k; o.vz += z * k; o.by = b.id; o.byT = W.t; l.push(o); } return l; };
/** Le cercle de l'onde, au sol. t0 : quand elle est partie. */
export const wave = (sc, x, z, t0, R, c) => { const u = (performance.now() - t0) / 420; if (u < 0 || u > 1) return false; const q = R * 2 * (1 - (1 - u) ** 3), n = 26; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; sc.put('box', x + Math.cos(a) * q / 2, .02, z + Math.sin(a) * q / 2, .34, .5 * (1 - u) + .05, q * Math.PI / n * .8, c, { yaw: -a, b: .06, pat: 5 }); } return true; };
/** L'annonce de ce qui arrive : une étiquette et le compte à rebours. left : les secondes qui restent. */
export function soon(c, g, label, left, y, col = 3) {
  if (left > 3.6 || left <= 0 || !g.live()) return; const u = clamp((3.6 - left) / .25, 0, 1), n = Math.ceil(left), ink = col === 3 || col === 4 ? '#16181D' : '#fff'; c.font = '700 15px Lexend, sans-serif'; const m = Math.min(g.W - 90, c.measureText(label).width), w = m + 58, x = g.W / 2 - w / 2;
  c.globalAlpha = u; c.fillStyle = COL[col]; rrect(c, x, y, w, 32, 10); c.fill(); text(c, label, x + 14, y + 17, 15, ink, { w: 700, al: 'left', max: m }); c.fillStyle = ink; c.globalAlpha = u * .16; rrect(c, x + w - 34, y + 4, 28, 24, 7); c.fill(); c.globalAlpha = u; text(c, String(n), x + w - 20, y + 17, 16 + (left % 1) * 2, ink, { w: 800 }); c.globalAlpha = 1;
}
