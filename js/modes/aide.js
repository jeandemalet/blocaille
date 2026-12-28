import { T, rrect, text } from '../core/theme.js';

/** L'aide des premières secondes : quatre mots au plus, sur une étiquette, donc lisible sur n'importe quel décor. */
export const aide = (c, s, x, y, z = 17) => { c.font = `700 ${z}px Lexend, sans-serif`; const w = c.measureText(s).width + z * 1.5, h = z * 1.9; c.fillStyle = T.ink; rrect(c, x - w / 2, y - h / 2, w, h, z * .65); c.fill(); text(c, s, x, y + .5, z, T.bg, { w: 700 }); };
/** « de Paul », « d'Anni » ; « que Paul », « qu'Anni ». */
const voyelle = n => /^[aeiouyàâäéèêëîïôöûüœæ]/i.test(n);
export const de = n => (voyelle(n) ? 'd\'' : 'de ') + n, que = n => (voyelle(n) ? 'qu\'' : 'que ') + n;

/** Le bout d'un doigt qui montre où toucher : il appuie toutes les secondes. k : enfoncé de 0 à 1, sinon il bat tout seul. */
export const doigt = (c, x, y, t, r = 15, k = null) => {
  const u = (t % 1.1 + 1.1) % 1.1 / 1.1, d = k ?? (u < .5 ? Math.sin(u * 2 * Math.PI) : 0), a = c.globalAlpha; if (d > .3 && k === null) { c.globalAlpha = a * (1 - u * 2) * .8; c.strokeStyle = '#16181D'; c.lineWidth = r * .2; c.beginPath(); c.arc(x, y, r * (1 + u * 1.7), 0, 7); c.stroke(); }
  c.globalAlpha = a; c.fillStyle = 'rgba(255,255,255,.92)'; c.strokeStyle = '#16181D'; c.lineWidth = r * .22; c.beginPath(); c.arc(x, y, r * (1 - d * .2), 0, 7); c.fill(); c.stroke();
};
/** Le doigt qui glisse d'un point à l'autre, puis recommence. Rend l'avancée de 0 à 1, pour ce qu'il emmène. */
export const glisse = (c, x, y, X, Y, t, r = 15, dur = 1.7) => { const u = (t % dur + dur) % dur / dur, k = Math.min(1, Math.max(0, (u - .18) / .5)), e = k * k * (3 - 2 * k), a = c.globalAlpha; c.globalAlpha = a * Math.min(1, u * 9, (1 - u) * 6); doigt(c, x + (X - x) * e, y + (Y - y) * e, t, r, u > .08 && u < .78 ? 1 : 0); c.globalAlpha = a; return e; };
/** Où est écrit le score d'un joueur, le mien compris : ce qu'on gagne ou perd y vole. */
export const chez = (g, id) => id !== g.id ? g.foeAt(id) : g.bar ? { x: g.bar.x + 12 - g.ox, y: g.top + 70 } : { x: 26, y: g.area.y - 20 };
