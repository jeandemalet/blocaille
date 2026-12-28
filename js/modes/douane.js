// La douane : chacun glisse un objet interdit dans sa valise et le recouvre de son mieux. Puis les valises passent aux rayons X,
// mêlées à celles de voyageurs de l'ordinateur, et tous les autres jouent les douaniers.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease, inRect } from '../core/util.js';
import { q as Q, p as P, l as L, o as O } from '../core/art.js';
import { box, dot, line, k01 } from '../core/mini.js';
import { RULES, plan, announce, chip, READ } from './regles.js';
import { de } from './aide.js';

const W = 150, H = 104, PACK = 20, BAD = 2, KINDS = ['vieux', 'presse', 'chien', 'avis', 'plomb'], LOOK = k => k === 'presse' ? 2.4 : 4.1, SHOW = 2.7, r1 = v => Math.round(v * 10) / 10;
/* ---------- Les objets, vus aux rayons X ----------
 * Chaque objet est une liste de formes : r rectangle, c rond, e ovale, a anneau, l trait, p polygone. La matière : o tissu et vivant, v plastique, m métal, n plomb. */
const arc = (r, a, b, n = 9) => Array.from({ length: n }, (_, i) => { const u = lerp(a, b, i / (n - 1)); return [Math.cos(u) * r, Math.sin(u) * r]; }).flat();
const LEGAL = {
  chemise: [['p', 'o', -28, -18, -10, -26, 10, -26, 28, -18, 23, -3, 15, -7, 15, 27, -15, 27, -15, -7, -23, -3], ['l', 1.5, 'v', 0, -22, 0, 25]],
  livre: [['r', -19, -25, 38, 50, 3, 'o'], ['r', -19, -25, 8, 50, 2, 'o'], ['r', -6, -15, 18, 9, 1, 'o']],
  chaussure: [['p', 'v', -27, -15, -10, -15, -3, -3, 18, 1, 27, 9, 27, 13, -27, 13], ['r', -28, 12, 56, 5, 2, 'v'], ['l', 2, 'm', -8, -8, 0, -11], ['l', 2, 'm', -4, -3, 5, -6]],
  parapluie: [['l', 3, 'm', 0, -38, 0, 30, 4, 35, 9, 31], ['p', 'o', 0, -37, 8, -12, 6, 16, -6, 16, -8, -12]],
  ours: [['c', 0, -12, 14, 'o'], ['c', -12, -23, 6, 'o'], ['c', 12, -23, 6, 'o'], ['e', 0, 12, 15, 15, 'o'], ['c', -17, 6, 6.5, 'o'], ['c', 17, 6, 6.5, 'o'], ['c', -10, 26, 7.5, 'o'], ['c', 10, 26, 7.5, 'o'], ['c', -5, -14, 1.8, 'm'], ['c', 5, -14, 1.8, 'm']],
  seche: [['c', -9, -9, 16, 'v'], ['p', 'v', 0, -20, 28, -15, 28, -3, 0, 2], ['r', -16, 4, 12, 27, 4, 'v'], ['c', -9, -9, 7.5, 'm'], ['l', 2.5, 'm', -10, 6, -10, 26]],
  reveil: [['c', 0, 2, 21, 'v'], ['a', 0, 2, 19, 3, 'm'], ['l', 3, 'm', 0, 2, 0, -10], ['l', 3, 'm', 0, 2, 9, 5], ['c', -13, -20, 6.5, 'm'], ['c', 13, -20, 6.5, 'm'], ['l', 4, 'v', -13, 18, -18, 27], ['l', 4, 'v', 13, 18, 18, 27]],
  photo: [['r', -26, -15, 52, 34, 5, 'v'], ['c', 3, 2, 13, 'm'], ['a', 3, 2, 8, 2.5, 'm'], ['r', -20, -21, 13, 7, 2, 'm']],
  brosse: [['l', 5, 'v', -32, 2, 18, 2], ['r', 14, -8, 18, 9, 2, 'o'], ['r', 13, 0, 20, 5, 2, 'v']],
  raquette: [['a', 0, -17, 18, 4, 'v'], ['l', 1.2, 'm', -9, -31, -9, -3], ['l', 1.2, 'm', 0, -34, 0, 0], ['l', 1.2, 'm', 9, -31, 9, -3], ['l', 1.2, 'm', -16, -17, 16, -17], ['l', 1.2, 'm', -14, -25, 14, -25], ['l', 1.2, 'm', -14, -9, 14, -9], ['l', 7, 'o', 0, 6, 0, 36]],
  chapeau: [['e', 0, 9, 32, 8, 'o'], ['r', -17, -17, 34, 26, 9, 'o'], ['r', -17, 0, 34, 6, 0, 'v']],
  bouteille: [['r', -10, -10, 20, 40, 5, 'v'], ['r', -4.500, -28, 9, 20, 2, 'v'], ['r', -6, -32, 12, 7, 2, 'm'], ['r', -10, 2, 20, 16, 0, 'o']],
  lunettes: [['a', -14, 0, 11, 3.500, 'v'], ['a', 14, 0, 11, 3.500, 'v'], ['l', 3, 'm', -4, -2, 4, -2], ['l', 3, 'm', -26, -2, -30, 12], ['l', 3, 'm', 26, -2, 30, 12]],
  cles: [['a', -14, 0, 9, 4.500, 'm'], ['l', 5, 'm', -4, 0, 24, 0], ['l', 4, 'm', 15, 0, 15, 9], ['l', 4, 'm', 22, 0, 22, 8], ['a', -22, 8, 6, 2, 'm']],
  casque: [['l', 5, 'v', ...arc(23, Math.PI, Math.PI * 2)], ['r', -30, -3, 13, 23, 5, 'm'], ['r', 17, -3, 13, 23, 5, 'm']],
  chocolats: [['r', -27, -19, 54, 38, 4, 'o'], ...[-16, 0, 16].flatMap(x => [-9, 9].map(y => ['c', x, y, 6, 'o']))],
  guitare: [['e', 0, 17, 16, 14, 'o'], ['e', 0, -1, 12, 10, 'o'], ['r', -3, -39, 6, 32, 1, 'o'], ['c', 0, 8, 4, 'm'], ['r', -5, -42, 10, 9, 2, 'm']],
  ballon: [['c', 0, 0, 21, 'o'], ['a', 0, 0, 21, 2, 'v'], ['l', 2, 'v', -21, 0, 21, 0], ['l', 2, 'v', 0, -21, 0, 21]],
  peigne: [['r', -27, -10, 54, 8, 3, 'v'], ...Array.from({ length: 9 }, (_, i) => ['r', -25.500 + i * 6, -3, 3, 13, 1, 'v'])],
  cuillere: [['e', -22, 0, 10, 7, 'm'], ['l', 4, 'm', -13, 0, 30, 0]],
  pantalon: [['p', 'o', -16, -30, 16, -30, 20, 30, 5, 30, 0, -8, -5, 30, -20, 30], ['r', -16, -30, 32, 5, 0, 'v'], ['c', 0, -27, 2.500, 'm']],
  ordinateur: [['r', -30, -20, 60, 40, 4, 'v'], ['r', -25, -15, 50, 20, 2, 'm'], ['r', -8, 9, 16, 8, 1, 'm']],
};
/** Les interdits : leur nom, leur prix, leurs formes. */
const BAN = {
  herisson: ['un hérisson', 2, [['p', 'o', -20, 10, -23, 1, -17, 0, -18, -9, -10, -8, -8, -17, -1, -11, 5, -17, 8, -8, 15, -9, 14, 0, 21, 5, 25, 10], ['c', 25, 7, 2.500, 'm'], ['c', -11, 11, 3.500, 'o'], ['c', 9, 11, 3.500, 'o']]],
  fromage: ['un fromage qui pue', 2, [['p', 'o', -24, 12, -24, -4, 20, -16, 24, -4, 24, 12], ['l', 1.500, 'o', -24, -3, 24, -3], ['a', -10, 5, 4, 1.500, 'o'], ['a', 8, 4, 5, 1.500, 'o'], ['a', 13, -9, 2.500, 1.500, 'o']]],
  lingot: ['un lingot', 2, [['p', 'm', -23, 11, -16, -10, 16, -10, 23, 11], ['r', -12, -6, 24, 9, 1, 'm']]],
  os: ['un os géant', 2, [['l', 9, 'o', -20, 0, 20, 0], ['c', -23, -6, 7, 'o'], ['c', -23, 6, 7, 'o'], ['c', 23, -6, 7, 'o'], ['c', 23, 6, 7, 'o']]],
  homard: ['un homard', 3, [['e', 0, 0, 9, 14, 'o'], ['r', -7, 12, 14, 6, 3, 'o'], ['r', -6, 18, 12, 6, 3, 'o'], ['p', 'o', -11, 32, 0, 23, 11, 32], ['l', 4, 'o', -6, -8, -17, -16], ['l', 4, 'o', 6, -8, 17, -16], ['e', -19, -25, 6, 10, 'o'], ['e', 19, -25, 6, 10, 'o'], ['l', 2, 'o', -8, 2, -18, 5], ['l', 2, 'o', 8, 2, 18, 5], ['l', 2, 'o', -8, 7, -17, 12], ['l', 2, 'o', 8, 7, 17, 12]]],
  canard: ['un canard vivant', 3, [['e', -4, 9, 24, 14, 'o'], ['c', 15, -13, 11, 'o'], ['r', 8, -10, 11, 16, 4, 'o'], ['p', 'v', 24, -16, 37, -12, 24, -8], ['p', 'o', -26, 5, -34, -8, -16, 0], ['c', 18, -16, 1.800, 'm']]],
  couronne: ['une couronne', 3, [['p', 'm', -24, 14, -27, -14, -12, -1, 0, -19, 12, -1, 27, -14, 24, 14], ['r', -24, 14, 48, 6, 2, 'm'], ['c', 0, -21, 4, 'v'], ['c', -27, -16, 3.500, 'v'], ['c', 27, -16, 3.500, 'v']]],
  cactus: ['un cactus', 3, [['r', -7, -30, 14, 46, 7, 'v'], ['l', 8, 'v', 0, -2, -17, -2, -17, -16], ['l', 8, 'v', 0, 4, 17, 4, 17, -9], ['p', 'o', -14, 14, 14, 14, 10, 31, -10, 31]]],
  nain: ['un nain de jardin', 5, [['p', 'o', -15, -14, 0, -44, 15, -14], ['c', 0, -10, 11, 'o'], ['p', 'o', -11, -7, 11, -7, 0, 12], ['r', -17, -2, 34, 34, 10, 'o'], ['r', -17, 14, 34, 5, 0, 'm'], ['r', -19, 31, 16, 8, 3, 'v'], ['r', 3, 31, 16, 8, 3, 'v']]],
  poulpe: ['un poulpe', 5, [['e', 0, -14, 19, 20, 'o'], ['l', 7, 'o', -13, 2, -24, 14, -33, 9], ['l', 7, 'o', -8, 5, -14, 24, -26, 28], ['l', 7, 'o', -2, 6, -3, 30, -10, 36], ['l', 7, 'o', 4, 6, 6, 28, 14, 35], ['l', 7, 'o', 9, 5, 18, 21, 29, 24], ['l', 7, 'o', 13, 2, 26, 9, 34, 2], ['c', -7, -12, 3, 'm'], ['c', 7, -12, 3, 'm']]],
  vase: ['un vase antique', 5, [['p', 'o', -9, -34, 9, -34, 7, -24, 19, -8, 20, 6, 10, 26, 12, 33, -12, 33, -10, 26, -20, 6, -19, -8, -7, -24], ['r', -19, -5, 38, 5, 0, 'm'], ['a', -21, -12, 8, 3, 'o'], ['a', 21, -12, 8, 3, 'o']]],
  jambon: ['un jambon', 5, [['e', -8, 4, 26, 20, 'o'], ['p', 'o', 6, -12, 24, -20, 28, -12, 14, 10], ['l', 7, 'v', 22, -14, 36, -24], ['c', 38, -28, 5, 'v'], ['c', 41, -22, 5, 'v'], ['a', -12, 5, 11, 2, 'o']]],
  serpent: ['un serpent', 5, [['l', 9, 'o', -34, 18, -24, 4, -12, 4, -6, 17, 6, 19, 13, 6, 6, -7, -8, -12, -8, -24, 6, -28, 20, -24], ['e', 25, -21, 9, 6.500, 'o'], ['l', 1.500, 'm', 33, -19, 41, -17], ['c', 27, -23, 1.600, 'm']]],
  statuette: ['une statuette volée', 5, [['r', -15, 24, 30, 11, 2, 'm'], ['p', 'm', -9, 25, -12, -4, -6, -16, 6, -16, 12, -4, 9, 25], ['c', 0, -26, 10, 'm'], ['l', 5, 'm', -10, -8, -21, 3, -10, 10], ['l', 5, 'm', 10, -8, 22, -20, 20, -32]]],
};
const PLATE = [['r', -20, -15, 40, 30, 3, 'n']], shape = i => LEGAL[i] ?? BAN[i]?.[2] ?? PLATE, isBan = i => i in BAN, price = (i, k, b) => BAN[i][1] * (k === 'avis' && b[1] === i ? 2 : 1);
const HUE = { o: '#EDA24A', v: '#9CBF52', m: '#4470BE', n: '#22262E' }, DIM = { o: .52, v: .56, m: .74, n: .97 }, seg = (x, y, a, b, X, Y) => { const dx = X - a, dy = Y - b, u = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a - dx * u, y - b - dy * u); };
/** Ce point est-il dans la forme, à m près ? */
const within = (s, x, y, m = 0) => {
  const k = s[0]; if (k === 'r') return x > s[1] - m && x < s[1] + s[3] + m && y > s[2] - m && y < s[2] + s[4] + m; if (k === 'c') return Math.hypot(x - s[1], y - s[2]) < s[3] + m; if (k === 'e') return Math.hypot((x - s[1]) / (s[3] + m), (y - s[2]) / (s[4] + m)) < 1; if (k === 'a') return Math.abs(Math.hypot(x - s[1], y - s[2]) - s[3]) < s[4] / 2 + m;
  if (k === 'l') { for (let i = 3; i < s.length - 3; i += 2) if (seg(x, y, s[i], s[i + 1], s[i + 2], s[i + 3]) < s[1] / 2 + m) return true; return false; } let on = false; for (let i = 2, j = s.length - 2; i < s.length; j = i, i += 2) { if (m && seg(x, y, s[i], s[i + 1], s[j], s[j + 1]) < m) return true; if (s[i + 1] > y !== s[j + 1] > y && x < (s[j] - s[i]) * (y - s[i + 1]) / (s[j + 1] - s[i + 1]) + s[i]) on = !on; } return on;
};
/** Un objet posé : [nom, x, y, huitième de tour]. */
const inside = (e, x, y, m = 0) => { const a = -e[3] * Math.PI / 4, c = Math.cos(a), n = Math.sin(a), X = x - e[1], Y = y - e[2], u = X * c - Y * n, v = X * n + Y * c; return shape(e[0]).some(s => within(s, u, v, m)); };
const veil = (e, x, y) => { const a = -e[3] * Math.PI / 4, c = Math.cos(a), n = Math.sin(a), X = x - e[1], Y = y - e[2], u = X * c - Y * n, v = X * n + Y * c; let k = 0; for (const s of shape(e[0])) if (within(s, u, v)) k = Math.max(k, DIM[s.find(q => q === 'o' || q === 'v' || q === 'm' || q === 'n')]); return k; };
/** Ce qui se voit encore d'un interdit, de 0 à 1. */
export const bare = (l, e) => { let n = 0, seen = 0; const f = l.filter(o => !isBan(o[0])); for (let x = e[1] - 44; x < e[1] + 45; x += 4) for (let y = e[2] - 44; y < e[2] + 45; y += 4) if (inside(e, x, y)) { n++; let k = 1; for (const o of f) k *= 1 - veil(o, x, y) * .95; seen += x < -W / 2 || x > W / 2 || y < -H / 2 || y > H / 2 ? 1 : k; } return n ? seen / n : 1; };
/** La place que prend un objet, une fois tourné : gauche, droite, haut, bas. */
const spans = new Map(), span = (i, a) => { const id = i + a; if (!spans.has(id)) { const c = Math.cos(a * Math.PI / 4), n = Math.sin(a * Math.PI / 4), o = [0, 0, 0, 0], at = (x, y, r = 0) => { const X = x * c - y * n, Y = x * n + y * c; o[0] = Math.min(o[0], X - r); o[1] = Math.max(o[1], X + r); o[2] = Math.min(o[2], Y - r); o[3] = Math.max(o[3], Y + r); }; for (const s of shape(i)) { const k = s[0]; if (k === 'r') for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) at(s[1] + x * s[3], s[2] + y * s[4]); else if (k === 'c') at(s[1], s[2], s[3]); else if (k === 'a') at(s[1], s[2], s[3] + s[4] / 2); else if (k === 'e') for (let u = 0; u < 8; u++) at(s[1] + Math.cos(u * Math.PI / 4) * s[3], s[2] + Math.sin(u * Math.PI / 4) * s[4]); else for (let u = k === 'l' ? 3 : 2; u < s.length; u += 2) at(s[u], s[u + 1], k === 'l' ? s[1] / 2 : 0); } spans.set(id, o); } return spans.get(id); };
/** Rien ne dépasse de la valise. */
const fitIn = e => { const o = span(e[0], e[3]), f = (v, a, b, L) => b - a > L * 2 - 4 ? -(a + b) / 2 : clamp(v, -L + 2 - a, L - 2 - b); e[1] = r1(f(e[1], o[0], o[1], W / 2)); e[2] = r1(f(e[2], o[2], o[3], H / 2)); return e; };
/** Le rangement de départ : le même pour tous. */
const lay = (r, l) => { const at = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]); return l.map((i, k) => { const p = at[k % 8]; return fitIn([i, -56 + p % 4 * 37 + r.range(-8, 8), (p > 3 ? 26 : -26) + r.range(-6, 6), r.int(8)]); }); };
/** Une valise bien faite : tries essais, on garde le mieux caché. */
export const arrange = (r, l, bans, tries) => { let best = null, top = 9; for (let k = 0; k < tries; k++) { const B = bans.map(i => fitIn([i, r.range(-46, 46), r.range(-24, 24), r.int(8)])), F = lay(r, l); for (const e of F) if (B.length && r() < .8) { const t = r.pick(B); e[1] = t[1] + r.range(-22, 22); e[2] = t[2] + r.range(-20, 20); fitIn(e); } const all = [...F, ...B], v = B.reduce((a, e) => a + bare(all, e), 0); if (v < top) { top = v; best = all; } if (!B.length) break; } return best; };

Object.assign(RULES, {
  vieux: { n: 'Le vieux scanner', t: () => 'Il ne voit plus les couleurs. Bon courage aux douaniers.', col: 8, i: (c, x, y, r, k, f) => { box(c, x - r, y - r * .8, r * 2, r * 1.3, r * .2, k); for (let i = 0; i < 4; i++) box(c, x - r * .75, y - r * .58 + i * r * .27, r * 1.5, r * .1, 0, f); box(c, x - r * .5, y + r * .65, r, r * .2, 1, k); } },
  presse: { n: 'Le tapis s\'emballe', t: () => 'Les valises passent deux fois plus vite.', col: 7, i: RULES.presto.i },
  chien: { n: 'Le chien renifleur', t: () => 'Il aboie devant les valises louches. Il se trompe une fois sur quatre.', col: 5, i: (c, x, y, r, k) => { c.fillStyle = k; c.beginPath(); c.ellipse(x, y + r * .4, r * .55, r * .45, 0, 0, 7); c.fill(); for (const [a, b] of [[-.75, -.05], [-.28, -.55], [.28, -.55], [.75, -.05]]) dot(c, x + a * r, y + b * r, r * .23, k); } },
  avis: { n: 'Avis de recherche', t: (g, w) => `On cherche ${BAN[w.b[1]][0]} : ça rapporte le double, mais tout le monde y pense.`, col: 1, i: RULES.ouvert.i },
  plomb: { n: 'Une plaque de plomb', t: () => 'Il y en a une dans chaque valise. Les rayons ne la traversent pas.', col: 6, i: (c, x, y, r, k, f) => { box(c, x - r, y - r * .72, r * 2, r * 1.44, r * .2, k); line(c, f, r * .16, [x - r * .55, y - r * .3], [x + r * .55, y - r * .3]); line(c, f, r * .16, [x - r * .55, y + r * .1], [x + r * .2, y + r * .1]); } },
});
const turns = n => n > 6 ? 2 : 3, plot = (seed, n) => plan(seed, n, KINDS, 1);

export const douane = {
  id: 'douane', name: 'La douane', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, rule: 'Cache un objet interdit dans ta valise, puis devine ce que cachent celles des autres.',
  how: 'Glisse un ou plusieurs objets interdits dans ta valise, et recouvre-les avec tes affaires : tu vois l\'image que verront les douaniers. Touche un objet pour le tourner. Ensuite les valises passent aux rayons X, sans dire à qui elles sont, avec celles de voyageurs de l\'ordinateur. Un doute ? Fais-la ouvrir : ceux qui ont trouvé se partagent le prix du butin. Un interdit qui passe rapporte son prix à son propriétaire. Et si la valise était honnête, chaque douanier perd deux points et le voyageur les gagne.',
  art: Q(2, 5, 20, 'O', 3) + P('M4.500 9H19.500V20.500H4.500Z', 'W') + L('M9 4.500V2.500H15V4.500', 'K', 2) + P('M8 18L9 12.500L11 14.500L12.500 11.500L14 14.500L16 12.500L17 18Z', 'B') + O(7.500, 11.500, 1.500, 'G'),
  server(s) {
    const n = s.ids.length, ROUNDS = turns(n), rules = plot(s.seed, ROUNDS), legals = sac(s.seed, Object.keys(LEGAL), 18, 3), tier = [2, 3, 5].map((v, i) => sac(s.seed, Object.keys(BAN).filter(b => BAN[b][1] === v), ROUNDS, 5 + i)), extra = n > 5 ? 0 : n > 3 ? 1 : 2; let r = -1, k, ph = '', end = 0, bans = [], legal = [], bag = new Map(), ready = new Set(), line_ = [], i = 0, cur = null, asked = new Set();
    const mult = () => k === 'double' ? 2 : 1;
    const start = () => {
      if (++r >= ROUNDS || s.alive().length < 1) return s.end(.3); k = rules[r] ?? null; legal = [0, 1, 2, 3, 4, 5].map(i => legals[(r * 6 + i) % legals.length]); if (k === 'plomb') legal[5] = 'plaque'; bans = tier.map(l => l[r % l.length]); const first = lay(s.rng, legal), go = Math.round(Math.max(s.now(), s.at) + (k ? READ + 900 : 700)); end = go + PACK * 1000; ph = 'pack'; ready = new Set(); bag = new Map(s.alive().map(id => [id, first])); s.all({ r, k, b: bans, l: first, go, end });
    };
    /** Une valise entre dans le scanner. */
    const scan = () => {
      if (i >= line_.length) return start(); cur = line_[i++]; asked = new Set(); const at = Math.round(s.now() + 250), has = cur.l.some(e => isBan(e[0])), dog = k === 'chien' ? s.rng() < (has ? .75 : .25) : undefined; end = at + 600 + LOOK(k) * 1000; ph = 'scan'; s.all({ c: i, of: line_.length, v: cur.l, at, end, dog }); if (cur.id >= 0) s.to(cur.id, { own: 1 });
    };
    const judge = () => {
      ph = 'show'; const hid = cur.l.filter(e => isBan(e[0])).map(e => e[0]), v = hid.reduce((a, b) => a + price(b, k, bans), 0) * mult(), l = [...asked], pts = {}, add = (id, x) => { if (id < 0 || !x) return; pts[id] = (pts[id] ?? 0) + x; s.add(id, x); };
      if (l.length) { if (hid.length) for (const id of l) add(id, Math.max(1, Math.ceil(v / l.length))); else for (const id of l) { add(id, -BAD * mult()); add(cur.id, BAD * mult()); } } else add(cur.id, v); s.all({ rv: cur.id, who: l, hid, pts }); s.after(SHOW, scan);
    };
    const shut = () => {
      const r_ = s.rng, l = [...bag].map(([id, l]) => ({ id, l })); for (let j = 0; j < extra; j++) { const x = r_(), b = x < .3 ? [] : x < .55 ? [bans[0]] : x < .8 ? [bans[1]] : [bans[2]]; l.push({ id: -1, l: arrange(r_, legal, b, 1 + r_.int(9)) }); } line_ = r_.shuffle(l); i = 0; ph = 'wait'; s.all({ go2: line_.length }); s.after(1.3, scan);
    };
    return {
      init: start, lost(id) { bag.delete(id); if (!s.alive().length) s.end(.2); },
      on(id, d) {
        if (ph === 'pack' && bag.has(id)) { if (Array.isArray(d.v) && d.v.length <= 9) { const ok = d.v.filter(e => (legal.includes(e[0]) || bans.includes(e[0])) && Number.isFinite(e[1]) && Number.isFinite(e[2])).map(e => fitIn([e[0], e[1], e[2], (e[3] | 0) & 7])), seen = new Set(ok.map(e => e[0])); if (seen.size === ok.length && legal.every(e => seen.has(e))) bag.set(id, ok); } if (d.ok !== undefined) { d.ok ? ready.add(id) : ready.delete(id); s.all({ rd: [...ready] }); } }
        else if (ph === 'scan' && d.x && cur.id !== id && s.now() < end + 250) asked.add(id);
      },
      tick() { const now = s.now(); if (ph === 'pack' && (now >= end + 350 || ready.size && s.alive().every(id => ready.has(id)))) shut(); else if (ph === 'scan' && (now >= end + 260 || asked.size && s.alive().every(id => id === cur.id || asked.has(id)))) judge(); },
    };
  },
  client: g => new Belt(g),
  bot(b) {
    const slack = 1 - b.level; let jobs = [], k, bans = []; const later = (ms, f) => jobs.push([b.now() + ms, f]);
    return {
      on(f, d) {
        if (f !== -1) return; if (d.r !== undefined) { k = d.k; bans = d.b; jobs = []; const x = b.rng(), want = x < .1 ? [] : x < .3 ? [0] : x < .56 ? [1] : x < .8 ? [2] : x < .93 ? [0, 1] : [1, 2]; later(d.go - b.now() + 4000 + b.rng() * 8000, () => { b.send({ v: arrange(b.rng, d.l.map(e => e[0]), want.map(i => bans[i]), 1 + Math.round(b.level * 22)) }); later(300, () => b.send({ ok: 1 })); }); }
        if (d.c !== undefined) { const hid = d.v.filter(e => isBan(e[0])), see = hid.length ? Math.max(...hid.map(e => bare(d.v, e))) + (hid.length - 1) * .1 : 0, fog = (k === 'vieux' ? .72 : 1) * (k === 'presse' ? .8 : 1); let p = hid.length ? clamp((see * 1.5 - .16 + (b.level - .5) * .3) * fog, .04, .95) : .07 + slack * .13; if (d.dog !== undefined) p = d.dog ? p + (1 - p) * .35 : p * .55; if (b.rng() < p) later(1200 + b.rng() * (d.end - b.now() - 1700), () => b.send({ x: 1 })); }
      },
      tick() { const now = b.now(); for (const j of jobs.filter(j => now >= j[0])) { jobs.splice(jobs.indexOf(j), 1); j[1](); } },
    };
  },
};

/** Dessine une forme, déjà placée. */
const paint = (c, s) => {
  const k = s[0]; c.beginPath(); if (k === 'r') { c.roundRect(s[1], s[2], s[3], s[4], Math.min(s[5], s[3] / 2, s[4] / 2)); c.fill(); } else if (k === 'c') { c.arc(s[1], s[2], s[3], 0, 7); c.fill(); } else if (k === 'e') { c.ellipse(s[1], s[2], s[3], s[4], 0, 0, 7); c.fill(); } else if (k === 'a') { c.lineWidth = s[4]; c.arc(s[1], s[2], s[3], 0, 7); c.stroke(); }
  else if (k === 'l') { c.lineWidth = s[1]; for (let i = 3; i < s.length; i += 2) c.lineTo(s[i], s[i + 1]); c.stroke(); } else { for (let i = 2; i < s.length; i += 2) c.lineTo(s[i], s[i + 1]); c.closePath(); c.fill(); }
};
/** Un objet aux rayons X. grey : le vieux scanner. solid : une couleur pleine. */
const xray = (c, e, { grey = false, solid = null, a = 1 } = {}) => {
  c.save(); c.translate(e[1], e[2]); c.rotate(e[3] * Math.PI / 4); c.lineCap = c.lineJoin = 'round'; if (!solid) c.globalCompositeOperation = 'multiply'; for (const s of shape(e[0])) { const m = s.find(q => q === 'o' || q === 'v' || q === 'm' || q === 'n'); c.globalAlpha = a * (solid ? 1 : DIM[m]); c.fillStyle = c.strokeStyle = solid ?? (grey ? m === 'n' ? '#22262E' : m === 'm' ? '#7B818C' : '#A9AEB7' : HUE[m]); paint(c, s); } c.restore();
};
const SCREEN = '#EDF1F4', SHELL = ['#B98B5E', '#8E96A4', '#A8624A', '#5E6E8C', '#C2A878'];

class Belt {
  constructor(g) { this.g = g; this.r = -1; this.ph = ''; this.my = []; this.rd = []; this.hist = []; this.pads(); }
  layout() { this.pads(); }
  pads() {
    const A = this.g.area, land = this.land = A.w > A.h * 1.1, m = 7; let w, h, x, y; if (land) { w = Math.min(A.w * .6, (A.h - 94) * (W + 2 * m) / (H + 2 * m)); h = w * (H + 2 * m) / (W + 2 * m); x = A.x + 10; y = A.y + 74; } else { w = Math.min(A.w - 24, 440, (A.h - 330) * (W + 2 * m) / (H + 2 * m)); h = w * (H + 2 * m) / (W + 2 * m); x = A.x + (A.w - w) / 2; y = A.y + 84; }
    this.k = w / (W + 2 * m); this.box = { x, y, w, h }; this.cx = x + w / 2; this.cy = y + h / 2; if (land) { const X = x + w + 18, q = A.x + A.w - X - 8, ch = (A.h - 80 - 16) / 3; this.card = [0, 1, 2].map(i => ({ x: X, y: A.y + 4 + i * (ch + 8), w: q, h: ch })); this.btn = { x: X, y: A.y + A.h - 62, w: q, h: 58 }; this.big = { x: X, y: A.y + A.h * .36, w: q, h: A.h * .4 }; } else { const y0 = y + h + 40, q = (w - 16) / 3, ch = clamp(A.y + A.h - 74 - y0, 86, 128); this.card = [0, 1, 2].map(i => ({ x: x + i * (q + 8), y: y0, w: q, h: ch })); this.btn = { x, y: A.y + A.h - 62, w, h: 58 }; this.big = { x, y: A.y + A.h - 108, w, h: 100 }; }
  }
  get packing() { const n = this.g.now(); return this.ph === 'pack' && this.g.live() && n >= this.go && n < this.end; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now();
    if (d.r !== undefined) { this.r = d.r; this.k_ = d.k; this.bans = d.b; this.my = d.l.map(e => [...e]); this.go = d.go; this.end = d.end; this.ph = 'pack'; this.ok = false; this.rd = []; this.drag = null; this.hist = []; this.res = null; this.at0 = now; this.t0 = d.go - READ - 800; g.side = `${d.r + 1} sur ${turns(g.ids.length)}`; g.sfx('go', { vol: .5 }); }
    if (d.rd) this.rd = d.rd; if (d.go2) { this.ph = 'wait'; this.drag = null; this.n = d.go2; g.sfx('done', { vol: .6 }); g.buzz('click'); }
    if (d.c !== undefined) { this.ph = 'scan'; this.i = d.c; this.n = d.of; this.v = d.v; this.at = d.at; this.end = d.end; this.dog = d.dog; this.own = false; this.said = false; this.res = null; this.woof = false; g.sfx('swish', { vol: .4, rate: .7 }); }
    if (d.own) { this.own = true; g.buzz('click'); }
    if (d.rv !== undefined) {
      this.ph = 'show'; this.res = { ...d, t: now }; this.hist.push(d.rv); const v = d.pts[g.id], hid = d.hid.length, c = { x: this.cx, y: this.cy }; if (hid) { g.sfx(d.who.length ? 'crash' : 'pass', { vol: .7 }); } else g.sfx(d.who.length ? 'bad' : 'pop', { vol: .5 }); if (v) { g.gain(v, c.x, this.box.y + this.box.h * .24, { size: 46, color: v < 0 ? COL[1] : undefined }); if (v > 0) { g.sfx('win', { vol: .55 }); g.buzz('heavy'); } else { g.buzz('fall'); g.fx.shake(8); } } else g.buzz('click');
    }
  }
  /** Du doigt vers la valise. */
  to(p) { return [(p.x - this.cx) / this.k, (p.y - this.cy) / this.k]; }
  down(p) {
    const g = this.g; if (this.ph === 'scan') { if (inRect(p, this.big, 8) && !this.own && !this.said && g.now() >= this.at && g.now() < this.end) { this.said = true; g.send({ x: 1 }); g.sfx('flag', { vol: .6 }); g.buzz('heavy'); } return; } if (!this.packing || this.drag) return;
    if (inRect(p, this.btn, 6)) { this.ok = !this.ok; g.send({ v: this.my, ok: this.ok }); g.sfx(this.ok ? 'done' : 'tap', { vol: .5 }); g.buzz('click'); return; } if (this.ok) return; const [x, y] = this.to(p); let e = null; for (const m of [0, 4, 9]) { e = [...this.my].reverse().find(e => inside(e, x, y, m)); if (e) break; }
    if (e) { this.drag = { id: p.id, e, dx: e[1] - x, dy: e[2] - y, x: p.x, y: p.y, t: performance.now() }; this.my = [...this.my.filter(q => q !== e), e]; g.buzz('tick'); return; } const i = this.card.findIndex(b => inRect(p, b, 4)); if (i >= 0 && !this.my.some(e => e[0] === this.bans[i])) { e = [this.bans[i], x, y - 14, 0]; this.my.push(e); this.drag = { id: p.id, e, dx: 0, dy: -14, x: p.x, y: p.y, t: performance.now(), new: true }; g.sfx('pick', { vol: .5 }); g.buzz('click'); }
  }
  move(p) { const d = this.drag; if (!d || d.id !== p.id) return; if (Math.hypot(p.x - d.x, p.y - d.y) > 7) d.far = true; if (d.far || d.new) { const [x, y] = this.to(p); d.e[1] = x + d.dx; d.e[2] = y + d.dy; } }
  up(p) {
    const d = this.drag, g = this.g; if (!d || p && d.id !== p.id) return; this.drag = null; const e = d.e, out = Math.abs(e[1]) > W / 2 + 6 || Math.abs(e[2]) > H / 2 + 6; if (d.new && !d.far) { e[1] = (this.g.seed >>> 4) % 60 - 30; e[2] = 0; fitIn(e); g.sfx('place', { vol: .5 }); } else if (!d.far) { e[3] = e[3] + 1 & 7; fitIn(e); e.spin = performance.now(); g.sfx('tap', { vol: .4 }); g.buzz('tick'); } else if (out && isBan(e[0])) { this.my = this.my.filter(q => q !== e); g.sfx('drop', { vol: .4 }); } else { fitIn(e); g.sfx('place', { vol: .4 }); g.buzz('tick'); } g.send({ v: this.my.map(e => [e[0], r1(e[1]), r1(e[2]), e[3]]) });
  }
  cancel() { if (this.drag) this.up(); }
  /** La valise ouverte sur l'écran du scanner. */
  bag(c, l, { x = this.cx, a = 1, bright = null, shell = 0, live = false } = {}) {
    const k = this.k, y = this.cy, now = performance.now(), w = (W + 14) * k, h = (H + 14) * k; c.save(); c.translate(x, y); c.globalAlpha = a; const col = SHELL[shell % SHELL.length]; box(c, -26 * k, -h / 2 - 9 * k, 52 * k, 20 * k, 7 * k, col); box(c, -18 * k, -h / 2 - 4 * k, 36 * k, 12 * k, 4 * k, this.back); box(c, -w / 2, -h / 2, w, h, 13 * k, col); box(c, -W / 2 * k, -H / 2 * k, W * k, H * k, 8 * k, SCREEN); c.save(); c.beginPath(); c.roundRect(-W / 2 * k, -H / 2 * k, W * k, H * k, 8 * k); if (!live) c.clip(); c.scale(k, k);
    const grey = this.k_ === 'vieux'; for (const e of l) { const spin = e.spin ? 1 - clamp((now - e.spin) / 140, 0, 1) : 0; xray(c, spin ? [e[0], e[1], e[2], e[3] - spin] : e, { grey, a: a * (bright === null ? 1 : isBan(e[0]) ? 0 : 1 - bright * .72) }); } if (bright !== null) for (const e of l) if (isBan(e[0])) { const z = 1 + Math.sin(clamp(bright, 0, 1) * Math.PI) * .18; c.save(); c.translate(e[1], e[2]); c.scale(z, z); xray(c, [e[0], 0, 0, e[3]], { solid: this.res?.who.length ? COL[e[0] === this.res.hid[0] ? 1 : 7] : e[0] === this.res?.hid[0] ? '#16181D' : '#5E6E8C' }); c.restore(); }
    if (grey && this.ph !== 'pack') { c.globalAlpha = .35; c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const Y = ((i * 13 + now / 40) % (H + 10)) - H / 2 - 5; c.fillRect(-W / 2, Y, W, 2.2); } } c.restore(); c.restore(); c.globalAlpha = 1;
  }
  get back() { return T.bg; }
  title(c, s, sub, col = T.ink) { const A = this.g.area, x = this.land ? this.box.x + this.box.w / 2 : A.x + A.w / 2, w = this.land ? this.box.w : A.w - 24; text(c, s, x, A.y + 13, this.land ? 20 : 23, col, { w: 800, max: w }); if (sub) text(c, sub, x, A.y + (this.land ? 35 : 38), 14, T.sub, { w: 600, max: w }); }
  bar(c, k, hot) { const b = this.box, y = this.land ? this.g.area.y + 46 : this.g.area.y + 56; box(c, b.x, y, b.w, 5, 2.5, T.line); box(c, b.x, y, Math.max(5, b.w * clamp(k, 0, 1)), 5, 2.5, hot ? COL[1] : T.ink); }
  pack(c, now, t) {
    const { g } = this, left = (this.end - now) / 1000, wait = now < this.go, loot = this.my.filter(e => isBan(e[0])), sum = loot.reduce((a, e) => a + price(e[0], this.k_, this.bans), 0) * (this.k_ === 'double' ? 2 : 1); this.title(c, loot.length ? 'Recouvre-le bien' : 'Fais ta valise', loot.length ? 'Touche un objet pour le tourner' : 'Glisse un objet interdit dedans'); this.bar(c, left / PACK, left < 6); const n = Math.ceil(left); if (n < 6 && n > 0 && n !== this.sec) { this.sec = n; g.sfx('tick', { vol: .5 }); }
    this.bag(c, this.my, { shell: g.id, live: true }); if (!this.land) text(c, 'Interdit', this.box.x + 2, this.card[0].y - 16, 15, COL[1], { w: 800, al: 'left' });
    this.card.forEach((b, i) => { const id = this.bans[i], on = this.my.some(e => e[0] === id), want = this.k_ === 'avis' && i === 1, v = price(id, this.k_, this.bans) * (this.k_ === 'double' ? 2 : 1); c.globalAlpha = on ? .35 : 1; box(c, b.x, b.y, b.w, b.h, 14, want ? COL[1] : T.panel); const land = this.land, s = Math.min(b.w * (land ? .3 : .6), b.h * (land ? .8 : .52)) / 84, X = land ? b.x + b.w * .28 : b.x + b.w / 2, Y = land ? b.y + b.h / 2 : b.y + b.h * .36; if (!on) { box(c, X - 45 * s, Y - 45 * s, 90 * s, 90 * s, 9, SCREEN); c.save(); c.translate(X, Y); c.scale(s * .96, s * .96); xray(c, [id, 0, 0, 0], {}); c.restore(); } const ink = want ? '#fff' : T.ink; if (land) { text(c, `+${v}`, b.x + b.w * .74, b.y + b.h * .38, 26, ink, { w: 800 }); text(c, cap(BAN[id][0]), b.x + b.w * .74, b.y + b.h * .74, 12, ink, { w: 600, max: b.w * .48 }); } else { text(c, `+${v}`, X, b.y + b.h - 28, 21, ink, { w: 800 }); text(c, cap(BAN[id][0]), X, b.y + b.h - 11, 12, ink, { w: 600, max: b.w - 8 }); } c.globalAlpha = 1; });
    const b = this.btn; box(c, b.x, b.y, b.w, b.h, 16, this.ok ? T.panel : g.color(g.id)); const ink = this.ok ? T.ink : onColor(g.id); if (this.ok) { text(c, 'Rouvrir ma valise', b.x + b.w / 2, b.y + b.h / 2 - 8, 17, ink, { w: 700, max: b.w - 20 }); g.ids.forEach((id, i) => block(c, b.x + b.w / 2 + (i - (g.ids.length - 1) / 2) * 20 - 8, b.y + b.h - 22, 16, this.rd.includes(id) ? SLOT[id] : 8)); } else text(c, sum ? `Fermer avec ${sum} points` : 'Fermer sans rien cacher', b.x + b.w / 2, b.y + b.h / 2 + 1, 18, ink, { w: 700, max: b.w - 20 });
    if (wait && this.k_) { c.fillStyle = T.bg; c.globalAlpha = .8; c.fillRect(-20, this.box.y - 24, g.W + 40, g.H); c.globalAlpha = 1; announce(c, g, { k: this.k_, b: this.bans }, now - this.t0, { x: g.area.x, y: g.area.y + 60, w: g.area.w, h: g.area.h - 80 }, g.area.y + 14); }
  }
  belt(c, now) {
    const b = this.box, A = this.g.area, y = b.y + b.h + 2, off = this.ph === 'scan' ? performance.now() / 9 % 26 : 0; c.save(); c.beginPath(); c.rect(this.land ? b.x - 6 : -20, y, this.land ? b.w + 12 : this.g.W + 40, 14); c.clip(); box(c, -30, y, this.g.W + 60, 12, 6, T.dark ? '#3A404B' : '#5A606B'); for (let x = -40 - off; x < this.g.W + 40; x += 26) box(c, x, y + 4, 12, 4, 2, T.dark ? '#59606E' : '#8A909C'); c.restore();
    // Les valises de cette fournée : celles déjà vues ont trouvé leur propriétaire
    const n = this.n ?? 0, B = this.big, s = Math.min(34, ((this.land ? B.w : b.w) - 20) / n - 8), Y = this.land ? (B.y + B.h + A.y + A.h) / 2 : y + 38, X = this.land ? B.x + B.w / 2 : A.x + A.w / 2; for (let i = 0; i < n; i++) { const x = X + (i - (n - 1) / 2) * (s + 8), id = this.hist[i], cur = i === this.i - 1 && this.ph !== 'wait', z = cur ? 1.2 : 1, col = id === undefined ? T.line : id < 0 ? COL[8] : COL[SLOT[id]]; box(c, x - s * .18 * z, Y - s * .5 * z, s * .36 * z, s * .2 * z, 3, col); box(c, x - s / 2 * z, Y - s * .36 * z, s * z, s * .72 * z, 5, col); if (cur) { c.strokeStyle = T.ink; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - s / 2 * z - 3, Y - s * .36 * z - 3, s * z + 6, s * .72 * z + 6, 7); c.stroke(); } }
  }
  /** Le chien : il attend, ou il aboie. */
  hound(c, x, y, s, on, t) { const j = on ? Math.abs(Math.sin(t / 90)) * s * .12 : 0, k = '#A26F52', d = '#6E4632'; box(c, x - s * .5, y - s * .55 - j, s, s * .62, s * .16, k); box(c, x + s * .1, y - s * .98 - j, s * .62, s * .56, s * .15, k); box(c, x + s * .04, y - s * .96 - j, s * .17, s * .42, s * .08, d); box(c, x + s * .56, y - s * .66 - j, s * .3, s * .2, s * .07, d); dot(c, x + s * .46, y - s * .74 - j, s * .06, '#16181D'); for (const q of [-.42, .2]) box(c, x + q * s, y - s * .06 - j, s * .2, s * .22, s * .06, d); line(c, k, s * .13, [x - s * .48, y - s * .4 - j], [x - s * .68, y - s * (on ? .8 : .5) - j]); if (on) { c.font = '800 16px Lexend, sans-serif'; const w = 66; box(c, x + s * .5 - w / 2, y - s * 1.55 - 13, w, 26, 9, COL[1]); text(c, 'Ouaf !', x + s * .5, y - s * 1.55, 15, '#fff', { w: 800 }); } }
  scan(c, now, t) {
    const { g } = this, T0 = this.at, u = (now - T0) / 1000, dur = (this.end - T0) / 1000, R = this.res, off = this.g.W, B = this.big; let x = this.cx, a = 1; if (this.ph === 'scan') { const k = clamp(u / .55, 0, 1); x = lerp(this.cx + off, this.cx + this.k * 9, ease.out(k)) - clamp((u - .55) / dur, 0, 1) * this.k * 18; } else { const q = (t - R.t) / 1000; x = this.cx - this.k * 9 - ease.io(clamp((q - SHOW + .42) / .4, 0, 1)) * off; }
    c.save(); if (this.land) { c.beginPath(); c.rect(this.box.x - 8, 0, this.box.w + 16, g.H); c.clip(); } this.bag(c, this.v, { x, shell: this.i * 3 + this.r, bright: R ? clamp((t - R.t) / 420, 0, 1) : null }); c.restore(); this.belt(c, now);
    if (this.dog !== undefined && this.ph === 'scan') { const on = this.dog && u > 1.1; if (on && !this.woof) { this.woof = true; g.sfx('chien', { vol: .8 }); g.buzz('twice'); } this.hound(c, this.box.x + 30, this.box.y + this.box.h + 2, 42, on, t); }
    if (!this.land && !(R && Object.keys(R.pts).length > 3)) { const y = this.box.y + this.box.h + 66, h = Math.min(104, B.y - y - 14), w = (this.box.w - 16) / 3; if (h > 58) this.bans.forEach((id, i) => { const X = this.box.x + i * (w + 8), s = (h - 26) / 92, hot = R?.hid.includes(id); box(c, X, y, w, h, 12, hot ? COL[1] : T.panel); box(c, X + w / 2 - 45 * s, y + 5, 90 * s, 90 * s, 8, SCREEN); c.save(); c.translate(X + w / 2, y + 5 + 45 * s); c.scale(s * .94, s * .94); xray(c, [id, 0, 0, 0], { grey: this.k_ === 'vieux' }); c.restore(); text(c, cap(BAN[id][0]), X + w / 2, y + h - 11, 12, hot ? '#fff' : T.ink, { w: 600, max: w - 8 }); }); }
    if (this.land) { const w = (B.w - 16) / 3, h = Math.min(w, B.y - this.g.area.y - 18), y = this.g.area.y + 6; this.bans.forEach((id, i) => { const X = B.x + i * (w + 8), s = h / 98, hot = R?.hid.includes(id); box(c, X, y, w, h, 12, hot ? COL[1] : T.panel); box(c, X + w / 2 - 45 * s, y + h / 2 - 45 * s, 90 * s, 90 * s, 8, SCREEN); c.save(); c.translate(X + w / 2, y + h / 2); c.scale(s * .94, s * .94); xray(c, [id, 0, 0, 0], { grey: this.k_ === 'vieux' }); c.restore(); }); }
    if (this.ph === 'scan') {
      this.title(c, this.own ? 'C\'est la tienne !' : 'À qui est cette valise ?', this.own ? 'Garde ton sérieux' : `Valise ${this.i} sur ${this.n}`); this.bar(c, 1 - u / dur, dur - u < 1.5); if (this.own) { box(c, B.x, B.y, B.w, B.h, 20, T.panel); text(c, 'Pourvu que personne', B.x + B.w / 2, B.y + B.h / 2 - 12, 18, T.sub, { w: 700, max: B.w - 16 }); text(c, 'ne la fasse ouvrir', B.x + B.w / 2, B.y + B.h / 2 + 13, 18, T.sub, { w: 700, max: B.w - 16 }); return; }
      const z = this.said ? 1 : 1 + Math.sin(t / 200) * .008; c.save(); c.translate(B.x + B.w / 2, B.y + B.h / 2); c.scale(z, z); box(c, -B.w / 2, -B.h / 2, B.w, B.h, 20, this.said ? T.panel : COL[1]); text(c, this.said ? 'Tu la fais ouvrir' : 'Ouvrez-moi ça !', 0, this.said ? 0 : -9, this.land ? 21 : 26, this.said ? T.ink : '#fff', { w: 800, max: B.w - 20 }); if (!this.said) text(c, `${this.land ? 'Honnête :' : 'Si elle est honnête,'} ${BAD * (this.k_ === 'double' ? 2 : 1)} points de moins`, 0, 21, 14, '#fff', { w: 600, max: B.w - 20 }); c.restore(); return;
    }
    // Le verdict
    const caught = R.who.length > 0, hid = R.hid, name = R.rv < 0 ? 'un inconnu' : R.rv === g.id ? 'toi' : g.name(R.rv), what = hid.map(i => BAN[i][0]).join(' et '); this.title(c, hid.length ? cap(what) + (caught ? ', saisi !' : ' !').replace('saisi', hid.length > 1 ? 'saisis' : /^une/.test(what) ? 'saisie' : 'saisi') : 'Rien à déclarer', hid.length ? caught ? `La valise était à ${name}` : R.rv < 0 ? 'Et personne n\'a rien vu' : `Et c'est à ${name}, personne n'a rien vu` : caught ? `La valise ${de(name)} était honnête` : `La valise était à ${name}`, hid.length ? caught ? COL[1] : T.ink : T.ink);
    const l = Object.entries(R.pts).map(([i, v]) => [+i, v]).sort((a, b) => b[1] - a[1]), h = 40, cols = l.length > 3 ? 2 : 1, wd = (B.w - (cols - 1) * 8) / cols; l.forEach(([id, v], i) => { const k = ease.back(clamp((t - R.t - 250 - i * 90) / 260, 0, 1)), X = B.x + i % cols * (wd + 8), rows = Math.ceil(l.length / cols), Y = (this.land ? B.y + B.h / 2 : B.y + B.h) - rows * (h + 6) * (this.land ? .5 : 1) + Math.floor(i / cols) * (h + 6); if (k <= 0) return; c.save(); c.translate(X + wd / 2, Y + h / 2); c.scale(k, k); box(c, -wd / 2, -h / 2, wd, h, 12, g.color(id)); text(c, id === g.id ? 'Toi' : g.name(id), -wd / 2 + 14, 1, 16, onColor(id), { w: 700, al: 'left', max: wd - 80 }); text(c, `${v < 0 ? '\u2212' : '+'}${Math.abs(v)}`, wd / 2 - 14, 1, 21, onColor(id), { w: 800, al: 'right' }); c.restore(); }); if (!l.length) text(c, 'Rien pour personne', B.x + B.w / 2, this.land ? B.y + B.h / 2 : B.y + B.h - 34, 16, T.sub, { w: 600 });
  }
  draw(c) {
    const g = this.g, now = g.now(), t = performance.now(); if (this.r < 0) return; if (this.pilot) this.auto(now, t); if (this.ph === 'pack') this.pack(c, now, t); else if (this.ph === 'wait') { this.title(c, 'Contrôle des bagages', 'Trouve ce que cachent les autres'); this.belt(c, now); block(c, this.cx - 30, this.cy - 30, 60, 7); text(c, String(this.n), this.cx, this.cy + 2, 30, '#fff', { w: 800 }); text(c, 'valises', this.cx, this.cy + 52, 17, T.ink, { w: 700 }); } else this.scan(c, now, t);
    if (this.k_ && !(this.ph === 'pack' && now < this.go) && !this.land) chip(c, g, { k: this.k_, b: this.bans }, 9e3, g.area.y - 19);
  }
  /** Partie jouée toute seule, pour les essais. */
  auto(now, t) {
    const g = this.g; if (this.packing && this.auto_ !== this.r && now > this.go + 1500) { this.auto_ = this.r; const r = rng(g.seed + this.r); this.my = arrange(r, this.my.filter(e => !isBan(e[0])).map(e => e[0]), [this.bans[r.int(3)]], 14); g.send({ v: this.my }); } if (this.packing && now > this.go + 9000 && !this.ok) { this.ok = true; g.send({ v: this.my, ok: true }); }
    if (this.ph === 'scan' && !this.own && !this.said && now > this.at + 2200) { const l = this.v.filter(e => isBan(e[0])), p = l.length ? .75 : .1; if (this.seenC !== this.i) { this.seenC = this.i; if (Math.random() < p) this.down({ x: this.big.x + 20, y: this.big.y + 20, id: 1 }); } }
  }
}
const cap = s => s[0].toUpperCase() + s.slice(1);
douane.demo = [6, (c, t) => {
  const k = .5, l = [['chemise', -34, 0, 0], ['livre', 40, -6, 1], ['seche', lerp(34, 6, ease.io(k01(t, 1.3, 1.9))), lerp(26, 2, ease.io(k01(t, 1.3, 1.9))), 0], ['chaussure', lerp(-30, 2, ease.io(k01(t, 2, 2.6))), lerp(30, 18, ease.io(k01(t, 2, 2.6))), 0]], u = ease.io(k01(t, .3, 1)), show = k01(t, 4.3, 4.7), scan = k01(t, 2.9, 4.2); box(c, 38, 9, 24, 12, 4, SHELL[0]); box(c, 42, 12, 16, 10, 2.500, T.panel); box(c, 7, 17, 86, 64, 8, SHELL[0]); box(c, 11, 21, 78, 56, 5, SCREEN); c.save(); c.beginPath(); c.roundRect(11, 21, 78, 56, 5); c.clip(); c.translate(50, 49); c.scale(k, k); for (const e of l) xray(c, e, { a: 1 - show * .7 }); if (t > .3) { const e = ['homard', 4, lerp(-90, 2, u), 0]; show > 0 ? xray(c, e, { solid: COL[1] }) : xray(c, e, {}); } c.restore();
  if (scan > 0 && scan < 1) box(c, 9 + scan * 80, 15, 3, 68, 1.500, COL[1]); if (show > 0) { const z = ease.back(show); c.save(); c.translate(74, 84); c.scale(z, z); box(c, -20, -9, 40, 18, 6, COL[1]); text(c, '+3', 0, .5, 13, '#fff', { w: 800 }); c.restore(); }
}];
