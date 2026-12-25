// Le grand test : des épreuves tirées dans les cinq aptitudes, chacune notée sur 100, et le portrait de chacun à la fin.
import { T, COL, text } from '../core/theme.js';
import { ease } from '../core/util.js';
import { k01 } from '../core/mini.js';
import { p as P, l as L } from '../core/art.js';

/** Les cinq aptitudes : nom, avec son article, et comment on appelle celui dont c'est le point fort. */
export const APTS = [['logique', 'Logique', 'la logique', 'Détective'], ['espace', 'Espace', 'l\'espace', 'Architecte'], ['memoire', 'Mémoire', 'la mémoire', 'Éléphant'], ['vitesse', 'Vitesse', 'la vitesse', 'Éclair'], ['mots', 'Mots', 'les mots', 'Poète']];
const at = (i, r, x, y) => { const a = -Math.PI / 2 + i * Math.PI * .4; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }, far = v => .1 + .9 * v / 100;

/** Une épreuve du grand test dure moins longtemps que le jeu seul. */
export const brief = m => m.puzzle ? 60 : 45;
/** Le tirage : n épreuves par aptitude, jamais deux de suite de la même. */
export const papers = (r, n, modes) => { const by = APTS.map(([a]) => r.shuffle(modes.filter(m => m.apt === a))), out = []; for (let k = 0; k < n; k++) { let l; do l = r.shuffle([0, 1, 2, 3, 4]); while (out.length && by[l[0]][0].apt === out.at(-1).apt); for (const a of l) out.push(by[a][k % by[a].length]); } return out.map(m => m.id); };
/** Un score ramené sur 100. par : ce que fait un très bon joueur dans le temps de l'épreuve. */
export const grade = (m, score, seed) => Math.max(0, Math.min(100, Math.round(score / (typeof m.par === 'function' ? m.par(seed, brief(m)) : m.par) * 100)));
/** Les notes d'un joueur, une par aptitude, et la plus haute. */
export const means = got => APTS.map(([a]) => { const l = got?.[a] ?? []; return l.length ? Math.round(l.reduce((x, y) => x + y) / l.length) : 0; });
export const best = l => l.indexOf(Math.max(...l));

/** Le portrait : cinq branches, la figure du joueur choisi pleine, celles des autres en trait. */
export const radar = (all, id, color) => {
  const X = 170, Y = 132, R = 88, pts = (f, r = R) => APTS.map((_, i) => at(i, r * f(i), X, Y).map(v => v.toFixed(1)).join(' ')).join(' '), me = all.get(id);
  const web = [1, .7, .4].map(k => `<polygon points="${pts(() => k)}" fill="${k === 1 ? 'var(--panel)' : 'none'}" stroke="var(--line)" stroke-width="1.500"/>`).join(''), rays = APTS.map((_, i) => { const [x, y] = at(i, R, X, Y); return `<path d="M${X} ${Y}L${x.toFixed(1)} ${y.toFixed(1)}" stroke="var(--line)" stroke-width="1.500"/>`; }).join('');
  const rest = [...all].filter(e => e[0] !== id).map(([o, l]) => `<polygon class="grow" points="${pts(i => far(l[i]))}" fill="none" stroke="${color(o)}" stroke-width="2" stroke-linejoin="round" opacity=".85"/>`).join('');
  const mine = `<g class="grow"><polygon points="${pts(i => far(me[i]))}" fill="${color(id)}" fill-opacity=".82" stroke="${color(id)}" stroke-width="3" stroke-linejoin="round"/>${APTS.map((_, i) => { const [x, y] = at(i, R * far(me[i]), X, Y); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.500" fill="${color(id)}"/>`; }).join('')}</g>`;
  const names = APTS.map(([, s], i) => { const [x, y] = at(i, R + 12, X, Y), a = ['middle', 'start', 'start', 'end', 'end'][i], dy = [-16, -4, 14, 14, -4][i], dx = [0, 4, -12, 12, -4][i]; return `<text x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${a}"><tspan class="n">${me[i]}</tspan><tspan class="s" x="${(x + dx).toFixed(1)}" dy="15">${s}</tspan></text>`; }).join('');
  return `<svg viewBox="0 0 340 250" role="img" aria-label="${APTS.map(([, s], i) => s + ' ' + me[i]).join(', ')}">${web}${rays}${mine}${rest}${names}</svg>`;
};

const penta = (r, x, y, k = () => 1) => 'M' + APTS.map((_, i) => at(i, r * k(i), x, y).map(v => v.toFixed(2)).join(' ')).join('L') + 'Z', FILM = [[78, 46, 62, 90, 55], [50, 84, 88, 48, 70]];
const exam = (id, name, n) => ({
  id, name, cat: 'tests', series: n, shy: true, art: L(penta(10.2, 12, 12.8), 'G', 1.6) + P(penta(9.4, 12, 12.8, i => [.95, .55, .8, .6, .9][i]), 'B'),
  demo: [5, (c, t) => {
    const X = 50, Y = 54, R = 36; c.lineJoin = 'round'; for (const k of [1, .7, .4]) { c.strokeStyle = T.line; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(...at(i, R * k, X, Y)); c.closePath(); if (k === 1) { c.fillStyle = T.cell; c.fill(); } c.stroke(); } for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(X, Y); c.lineTo(...at(i, R, X, Y)); c.stroke(); }
    FILM.forEach((l, j) => { c.beginPath(); l.forEach((v, i) => { const k = ease.back(k01(t, .3 + i * .55 + j * .12, .75 + i * .55 + j * .12)); c.lineTo(...at(i, R * far(v * k), X, Y)); }); c.closePath(); c.fillStyle = c.strokeStyle = COL[j ? 1 : 2]; if (!j) { c.globalAlpha = .82; c.fill(); c.globalAlpha = 1; } c.lineWidth = 2; c.stroke(); });
    APTS.forEach(([, s], i) => { c.globalAlpha = k01(t, .2 + i * .55, .5 + i * .55); text(c, s, [50, 85, 80, 20, 14][i], [8, 36, 93, 93, 36][i], 7.4, T.ink, { w: 700 }); c.globalAlpha = 1; });
  }],
});
const say = n => ({ rule: `${n > 1 ? 'Dix' : 'Cinq'} épreuves d'une minute au plus, chacune notée sur 100. À la fin, le portrait de chacun.`, how: `${n > 1 ? 'Dix' : 'Cinq'} épreuves tirées au sort : ${n > 1 ? 'deux' : 'une'} de logique, ${n > 1 ? 'deux' : 'une'} d'espace, de mémoire, de vitesse et de mots. À la fin, une figure à cinq branches montre le point fort de chacun, à côté de celle des autres.` });
export const petittest = Object.assign(exam('petittest', 'Le petit test', 1), say(1)), grandtest = Object.assign(exam('grandtest', 'Le grand test', 2), say(2));
