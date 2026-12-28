import { T, rrect, text } from '../core/theme.js';

/** L'aide des premières secondes : quatre mots au plus, sur une étiquette, donc lisible sur n'importe quel décor. */
export const aide = (c, s, x, y, z = 17) => { c.font = `700 ${z}px Lexend, sans-serif`; const w = c.measureText(s).width + z * 1.5, h = z * 1.9; c.fillStyle = T.ink; rrect(c, x - w / 2, y - h / 2, w, h, z * .65); c.fill(); text(c, s, x, y + .5, z, T.bg, { w: 700 }); };
/** « de Paul », « d'Anni » ; « que Paul », « qu'Anni ». */
const voyelle = n => /^[aeiouyàâäéèêëîïôöûüœæ]/i.test(n);
export const de = n => (voyelle(n) ? 'd\'' : 'de ') + n, que = n => (voyelle(n) ? 'qu\'' : 'que ') + n;
