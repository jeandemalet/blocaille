// Les règles de manche : tirées au sort, annoncées en grand, puis rappelées tout en haut. Une même table n'a jamais deux soirées pareilles.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, sac } from '../core/util.js';
import { de, que } from './aide.js';

/** Le temps de lire l'annonce, en millisecondes. */
export const READ = 2300;
const TAU = Math.PI * 2, line = (c, k, w, ...p) => { c.strokeStyle = k; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); }, dot = (c, x, y, r, k) => { c.fillStyle = k; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
// Les dessins : au centre x, y, dans un rond de rayon r. k : l'encre, f : le fond.
const big = s => (c, x, y, r, k) => text(c, s, x, y + r * .08, r * (s.length > 2 ? 1 : 1.3), k, { w: 800 });
const hood = (c, x, y, r, k, f) => { c.fillStyle = k; c.beginPath(); c.moveTo(x - r, y - r * .42); c.quadraticCurveTo(x, y - r * .62, x + r, y - r * .42); c.quadraticCurveTo(x + r * 1.08, y + r * .55, x + r * .42, y + r * .46); c.quadraticCurveTo(x, y + r * .1, x - r * .42, y + r * .46); c.quadraticCurveTo(x - r * 1.08, y + r * .55, x - r, y - r * .42); c.fill(); for (const d of [-1, 1]) { c.fillStyle = f; c.beginPath(); c.ellipse(x + d * r * .48, y - r * .04, r * .24, r * .15, d * .2, 0, TAU); c.fill(); } };
const eye = (c, x, y, r, k, f) => { c.fillStyle = k; c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x, y - r * 1.05, x + r, y); c.quadraticCurveTo(x, y + r * 1.05, x - r, y); c.fill(); dot(c, x, y, r * .36, f); dot(c, x, y, r * .17, k); };
const bolt = (c, x, y, r, k) => { c.fillStyle = k; c.beginPath(); for (const [a, b] of [[.2, -1], [-.6, .15], [-.05, .15], [-.25, 1], [.6, -.2], [.05, -.2]]) c.lineTo(x + a * r, y + b * r); c.fill(); };
const crown = (c, x, y, r, k) => { c.fillStyle = k; c.beginPath(); for (const [a, b] of [[-.9, .62], [-1, -.5], [-.45, 0], [0, -.8], [.45, 0], [1, -.5], [.9, .62]]) c.lineTo(x + a * r, y + b * r); c.fill(); };
const bubble = (c, x, y, r, k, f) => { c.fillStyle = k; rrect(c, x - r, y - r * .8, r * 2, r * 1.3, r * .4); c.fill(); c.beginPath(); c.moveTo(x - r * .5, y + r * .3); c.lineTo(x - r * .55, y + r * .95); c.lineTo(x + r * .1, y + r * .4); c.fill(); for (const d of [-1, 0, 1]) dot(c, x + d * r * .5, y - r * .15, r * .13, f); };
const pals = (c, x, y, r, k) => { line(c, k, r * .2, [x - r * .5, y], [x + r * .5, y]); for (const d of [-1, 1]) { c.fillStyle = k; rrect(c, x + d * r * .6 - r * .38, y - r * .38, r * .76, r * .76, r * .16); c.fill(); } };
const lonely = (c, x, y, r, k) => { c.fillStyle = k; rrect(c, x - r * .42, y - r * .42, r * .84, r * .84, r * .18); c.fill(); c.strokeStyle = k; c.lineWidth = r * .14; c.setLineDash([r * .3, r * .24]); c.beginPath(); c.arc(x, y, r * .92, 0, TAU); c.stroke(); c.setLineDash([]); };
const turned = (c, x, y, r, k) => { for (const d of [-1, 1]) { line(c, k, r * .2, [x - r * .8, y + d * r * .4], [x + r * .8, y + d * r * .4]); line(c, k, r * .2, [x + d * r * .4, y + d * r * .4 - r * .32], [x + d * r * .8, y + d * r * .4], [x + d * r * .4, y + d * r * .4 + r * .32]); } };
const versus = (c, x, y, r, k, f, v, w) => { const l = w?.d; for (const d of [0, 1]) if (l) block(c, x + (d ? .1 : -.9) * r * 1.15, y - r * .46, r * .92, SLOT[l[d]]); else { c.fillStyle = k; rrect(c, x + (d ? .15 : -.95) * r, y - r * .4, r * .8, r * .8, r * .16); c.fill(); } };
const mind = (c, x, y, r, k, f, v, w) => { c.fillStyle = k; rrect(c, x - r, y - r * .95, r * 2, r * 1.5, r * .6); c.fill(); dot(c, x - r * .45, y + r * .72, r * .2, k); dot(c, x - r * .75, y + r * 1.02, r * .12, k); if (w) block(c, x - r * .42, y - r * .62, r * .84, SLOT[w.id]); else text(c, '?', x, y - r * .16, r, f, { w: 800 }); };
const skull = (c, x, y, r, k, f) => { dot(c, x, y - r * .2, r * .8, k); c.fillStyle = k; rrect(c, x - r * .45, y + r * .2, r * .9, r * .72, r * .16); c.fill(); for (const d of [-1, 1]) dot(c, x + d * r * .33, y - r * .15, r * .22, f); line(c, f, r * .1, [x, y + r * .55], [x, y + r * .9]); };
const chest = (c, x, y, r, k, f) => { c.fillStyle = k; rrect(c, x - r, y - r * .1, r * 2, r * .95, r * .16); c.fill(); rrect(c, x - r, y - r * .8, r * 2, r * .58, [r * .4, r * .4, 4, 4]); c.fill(); c.fillStyle = f; rrect(c, x - r * .2, y - r * .02, r * .4, r * .42, r * .1); c.fill(); };
const pay = (c, x, y, r, k, f) => { for (const [a, b] of [[-.55, .35], [.55, .35], [0, -.45]]) { dot(c, x + a * r, y + b * r, r * .5, k); dot(c, x + a * r, y + b * r, r * .22, f); } };
const purse = (c, x, y, r, k, f) => { c.fillStyle = k; c.beginPath(); c.moveTo(x - r * .35, y - r * .5); c.quadraticCurveTo(x - r * 1.25, y + r * .95, x, y + r * .95); c.quadraticCurveTo(x + r * 1.25, y + r * .95, x + r * .35, y - r * .5); c.fill(); rrect(c, x - r * .5, y - r * .95, r, r * .3, r * .1); c.fill(); dot(c, x, y + r * .28, r * .26, f); };
const door = (c, x, y, r, k, f) => { c.fillStyle = k; rrect(c, x - r * .8, y - r * .8, r * 1.6, r * 1.6, r * .22); c.fill(); line(c, f, r * .2, [x - r * .4, y - r * .4], [x + r * .4, y + r * .4]); line(c, f, r * .2, [x + r * .4, y - r * .4], [x - r * .4, y + r * .4]); };
const arrow = d => (c, x, y, r, k) => { line(c, k, r * .24, [x, y - d * r * .8], [x, y + d * r * .8]); line(c, k, r * .24, [x - r * .55, y + d * r * .25], [x, y + d * r * .8], [x + r * .55, y + d * r * .25]); };

const drop = (c, x, y, r, k) => { c.fillStyle = k; for (const [a, b, z] of [[-.5, -.2, .5], [.45, -.5, .42], [.2, .5, .55]]) { const X = x + a * r, Y = y + b * r, R = r * z; c.beginPath(); c.moveTo(X, Y - R * 1.1); c.quadraticCurveTo(X + R * .95, Y + R * .25, X, Y + R * .62); c.quadraticCurveTo(X - R * .95, Y + R * .25, X, Y - R * 1.1); c.fill(); } };
const arch = (c, x, y, r, k, f) => { c.fillStyle = k; c.beginPath(); c.arc(x, y, r * .95, Math.PI, 0); c.lineTo(x + r * .95, y + r * .8); c.lineTo(x - r * .95, y + r * .8); c.fill(); c.fillStyle = f; c.beginPath(); c.arc(x, y + r * .1, r * .55, Math.PI, 0); c.lineTo(x + r * .55, y + r * .8); c.lineTo(x - r * .55, y + r * .8); c.fill(); };
const chevrons = (c, x, y, r, k) => { for (const d of [-.55, .05, .65]) line(c, k, r * .22, [x + (d - .35) * r, y - r * .55], [x + (d + .1) * r, y], [x + (d - .35) * r, y + r * .55]); };
const leaves = (c, x, y, r, k) => { c.fillStyle = k; for (const a of [-.75, 0, .75]) { c.save(); c.translate(x, y + r * .8); c.rotate(a); c.beginPath(); c.ellipse(0, -r * .9, r * .4, r * .8, 0, 0, TAU); c.fill(); c.restore(); } };

const nose = (c, x, y, r, k, f) => { dot(c, x, y, r * .95, k); for (const d of [-1, 1]) dot(c, x + d * r * .38, y - r * .28, r * .15, f); dot(c, x, y + r * .08, r * .24, f); c.strokeStyle = f; c.lineWidth = r * .14; c.lineCap = 'round'; c.beginPath(); c.arc(x, y + r * .1, r * .55, .35, Math.PI - .35); c.stroke(); };
const bow = (c, x, y, r, k, f) => { c.fillStyle = k; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * r, y - r * .62); c.quadraticCurveTo(x + d * r * 1.15, y, x + d * r, y + r * .62); c.fill(); } dot(c, x, y, r * .28, f); dot(c, x, y, r * .19, k); };
const sheet = (c, x, y, r, k, f) => { c.fillStyle = k; rrect(c, x - r * .7, y - r * .95, r * 1.4, r * 1.9, r * .16); c.fill(); for (const d of [-.5, -.1, .3]) line(c, f, r * .13, [x - r * .4, y + d * r], [x + r * (d > .2 ? .05 : .4), y + d * r]); };
const sun = (c, x, y, r, k) => { dot(c, x, y, r * .5, k); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(c, k, r * .16, [x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72], [x + Math.cos(a) * r, y + Math.sin(a) * r]); } };
const notes = (c, x, y, r, k) => { for (const d of [-1, 1]) { c.fillStyle = k; c.beginPath(); c.ellipse(x + d * r * .5 - r * .12, y + r * .6 - d * r * .1, r * .3, r * .22, -.3, 0, TAU); c.fill(); line(c, k, r * .15, [x + d * r * .5 + r * .13, y + r * .55 - d * r * .1], [x + d * r * .5 + r * .13, y - r * .7 - d * r * .1]); } line(c, k, r * .3, [x - r * .37, y - r * .5], [x + r * .63, y - r * .7]); };
const lamp = (c, x, y, r, k) => { c.fillStyle = k; c.beginPath(); c.moveTo(x - r * .2, y - r * .9); c.lineTo(x + r * .2, y - r * .9); c.lineTo(x + r * .85, y + r * .5); c.lineTo(x - r * .85, y + r * .5); c.fill(); c.beginPath(); c.ellipse(x, y + r * .62, r * .85, r * .28, 0, 0, TAU); c.fill(); };

/** n : le nom, t : ce qui change, col : la couleur, i : le dessin. Dans t, g est la partie et w le tirage. */
const names = (g, l) => l.map(i => i === g.id ? 'toi' : g.name(i)).join(' et ');
export const RULES = {
  double: { n: 'Compte double', t: () => 'La dernière manche. Tous les points valent double.', col: 3, i: big('×2') },
  // Qui de nous, Télépathie
  contre: { n: 'Tout seul', t: () => 'À l\'envers : trois points si personne d\'autre n\'a choisi comme toi.', col: 6, i: lonely },
  couronne: { n: 'La couronne paie', t: () => 'L\'élu marque un point par vote reçu. Faites campagne.', col: 3, i: crown },
  duel: { n: 'Le duel', t: (g, w) => `Entre ${names(g, w.d)}, il faut choisir.`, col: 1, i: versus },
  tete: { n: (g, w) => w.id === g.id ? 'Dans ta tête' : `Dans la tête ${de(g.name(w.id))}`, t: (g, w) => w.id === g.id ? 'Réponds vraiment pour toi. Les autres cherchent ton choix.' : `Trouve ce ${que(g.name(w.id))} va choisir : trois points.`, col: 5, i: mind },
  ouvert: { n: 'À découvert', t: () => 'Les choix se voient aussitôt. Le premier à se lancer gagne deux points.', col: 7, i: eye },
  jumeaux: { n: (g, w) => { const l = w.j.find(l => l.includes(g.id)).filter(i => i !== g.id); return `Avec ${l.map(i => g.name(i)).join(' et ')}`; }, t: () => 'Seul ton jumeau compte : quatre points si vous répondez pareil.', col: 2, i: pals },
  eclair: { n: 'Éclair', t: () => 'Quatre secondes pour répondre, et des points doublés.', col: 7, i: bolt },
  // Juste en dessous
  seul: { n: 'Un seul par nombre', t: () => 'À deux sur le même nombre, vous n\'avez rien.', col: 6, i: lonely },
  petit: { n: 'Le plus petit', t: () => 'Dix points au plus petit nombre joué par une seule personne.', col: 5, i: arrow(1) },
  dore: { n: (g, w) => `Le ${w.p} est en or`, t: (g, w) => `Il rapporte six points de plus. Attention à qui joue ${w.p - 1}.`, col: 3, i: (c, x, y, r, k, f, v, w) => { dot(c, x, y, r * .95, k); text(c, String(w?.p ?? 5), x, y + r * .08, r * 1.1, f, { w: 800 }); } },
  deux: { n: 'Deux en dessous', t: () => 'Cette fois, le voleur joue deux de moins, pas un.', col: 1, i: big('−2') },
  paire: { n: 'À plusieurs', t: () => 'Un choix ne rapporte que si vous êtes au moins deux dessus.', col: 2, i: pals },
  // Partager ou voler
  promesse: { n: 'La promesse', t: () => 'Annonce d\'abord ton choix à tous. Tenir parole rapporte trois points.', col: 5, i: bubble },
  garde: { n: 'Le guet', t: () => 'Tu peux aussi guetter : s\'il y a un voleur, le trésor est aux guetteurs.', col: 2, i: eye },
  complice: { n: 'Il faut un complice', t: () => 'Un voleur seul se fait prendre. À deux, ils se partagent tout.', col: 6, i: pals },
  piege: { n: 'Le coffre piégé', t: () => 'S\'il y a plusieurs voleurs, chacun perd cinq points.', col: 1, i: skull },
  coffre: { n: 'Le gros coffre', t: () => 'La dernière manche, et le plus gros trésor de la partie.', col: 3, i: chest },
  // Enchères
  mystere: { n: 'Le lot mystère', t: () => 'Entre un et seize points. On le saura après.', col: 6, i: big('?') },
  mauvais: { n: 'Le mauvais lot', t: () => 'Celui qui mise le moins perd huit points. Tous les autres paient leur mise.', col: 1, i: skull },
  tous: { n: 'Tout le monde paie', t: () => 'Le plus offrant a le lot, mais chacun paie sa mise.', col: 7, i: pay },
  bourse: { n: 'La bourse', t: () => 'Elle ne donne pas de points, mais quinze pièces pour la suite.', col: 5, i: purse },
  // Bluff
  cache: { n: 'Dans le noir', t: () => 'Deux nombres sont cachés, petits ou énormes.', col: 6, i: big('?') },
  masque: { n: 'Le masque', t: () => 'Seul sur le masque, tu voles les points du mieux servi.', col: 1, i: hood },
  ferme: { n: 'Portes closes', t: () => 'Il n\'y a plus une case pour chacun.', col: 7, i: door },
  // Les escargots
  pluie: { n: 'Sous la pluie', t: () => 'Tout le monde file, et les dormeurs ne dorment plus.', col: 2, i: drop },
  envers: { n: 'Le plus lent gagne', t: () => 'Le dernier arrivé a gagné. Salez votre favori.', col: 1, i: turned },
  tunnel: { n: 'Le tunnel', t: () => 'Au milieu de la course, on ne voit plus rien.', col: 6, i: arch },
  terrain: { n: 'Drôle de piste', t: () => 'La boue freine, les flèches poussent. Regarde bien chaque ligne.', col: 7, i: chevrons },
  ration: { n: 'Double ration', t: () => 'Deux salades et deux pincées de sel pour chacun.', col: 5, i: leaves },
  inconnu: { n: 'Des inconnus', t: () => 'De nouveaux coureurs, et on ne connaît pas leur caractère.', col: 6, i: big('?') },
  // Le ballet
  miroir: { n: 'À l\'envers', t: () => 'La troupe fait le contraire : gauche devient droite, et droite devient gauche.', col: 1, i: turned },
  memoire: { n: 'De mémoire', t: () => 'La mesure s\'affiche une fois. Ensuite, il faut la refaire deux fois de tête.', col: 6, i: big('?') },
  canon: { n: 'En canon', t: () => 'Les deux rangs du fond dansent un temps après les autres.', col: 5, i: notes },
  poursuite: { n: 'Les projecteurs', t: () => 'La scène est dans le noir. On ne voit que ceux qui sont éclairés.', col: 3, i: lamp },
  presto: { n: 'Presto', t: () => 'La musique s\'emballe. Personne n\'est à l\'abri.', col: 7, i: chevrons },
  // La classe
  clown: { n: 'Un vrai cancre', t: () => 'Un élève de l\'ordinateur fait aussi des bêtises. Le punir ne vaut qu\'un point.', col: 7, i: nose },
  chouchou: { n: 'Le chouchou', t: () => 'Une boulette sur l\'élève au nœud rose vaut trois points.', col: 4, i: bow },
  interro: { n: 'Interro surprise', t: () => 'Plus personne ne bouge, et tout compte double.', col: 1, i: sheet },
  panne: { n: 'Panne de courant', t: () => 'La lumière saute de temps en temps. Profites-en.', col: 6, i: bolt },
  vacances: { n: 'Veille de vacances', t: () => 'Toute la classe gigote. Difficile de s\'y retrouver.', col: 3, i: sun },
};
const say = (v, g, w) => typeof v === 'function' ? v(g, w) : v;

/** Où tombent les règles d'une partie : jamais à la première manche, et la dernière a la sienne. D'une partie à l'autre, on avance dans la liste. */
export function plan(seed, n, kinds, many, last = 'double') {
  const r = rng(mix(seed, 4040)), at = r.shuffle(Array.from({ length: n - 2 }, (_, i) => i + 1)).slice(0, many).sort((a, b) => a - b), l = r.shuffle(sac(seed, kinds, many, 7)), out = {}; at.forEach((k, i) => { out[k] = l[i % l.length]; }); if (last) out[n - 1] = last; return out;
}

/** L'annonce : une grande carte qui arrive, se lit, puis file se ranger en haut. age : millisecondes depuis le début de la manche. */
export function announce(c, g, w, age, Z, chip) {
  const R = RULES[w.k], A = g.area, k = ease.back(clamp(age / 300, 0, 1)), out = ease.io(clamp((age - READ + 420) / 360, 0, 1)), ink = R.col === 3 || R.col === 4 ? '#16181D' : '#fff', f = COL[R.col], wide = Z.w > Z.h * 1.5;
  const W = Math.min(A.w - 32, wide ? 520 : 350), H = wide ? Math.min(Z.h, 170) : Math.min(Z.h, 270), x = A.x + A.w / 2, y = lerp(Z.y + Z.h / 2, chip, out), s = k * lerp(1, .16, out); if (out >= 1 || s <= 0) return;
  c.save(); c.globalAlpha *= 1 - out * .9; c.translate(x, y); c.scale(s, s); c.fillStyle = f; rrect(c, -W / 2, -H / 2, W, H, 22); c.fill();
  const big = wide ? H * .28 : Math.min(48, H * .19), tx = wide ? -W / 2 + H * .95 : 0, tw = wide ? W - H * .95 - 20 : W - 40, spin = Math.sin(clamp((age - 200) / 500, 0, 1) * 9) * .12 * (1 - clamp((age - 200) / 700, 0, 1)); c.save(); c.translate(wide ? -W / 2 + H * .47 : 0, wide ? 0 : -H * .23); c.rotate(spin); R.i(c, 0, 0, big, ink, f, g, w); c.restore();
  const al = wide ? 'left' : 'center'; let z = wide ? 25 : 27; const n = say(R.n, g, w); c.font = `800 ${z}px Lexend, sans-serif`; z = Math.min(z, z * tw / c.measureText(n).width); text(c, n, tx, wide ? -H * .23 : H * .1, z, ink, { w: 800, al }); lines(c, say(R.t, g, w), tw, 16).forEach((e, i, l) => text(c, e, tx, (wide ? H * .1 : H * .3) + (i - (l.length - 1) / 2) * 21, 16, ink, { w: 500, al })); c.restore();
}
const lines = (c, s, w, z) => { c.font = `500 ${z}px Lexend, sans-serif`; const l = ['']; for (const m of s.split(' ')) { const t = l.at(-1) ? l.at(-1) + ' ' + m : m; if (c.measureText(t).width > w && l.at(-1)) l.push(m); else l[l.length - 1] = t; } return l; };
/** Le rappel, tout en haut de la zone de jeu, tant que dure la manche. */
export function chip(c, g, w, age, y) {
  const k = ease.back(clamp((age - READ + 160) / 260, 0, 1)); if (k <= 0) return; const R = RULES[w.k], A = g.area, n = say(R.n, g, w), ink = R.col === 3 || R.col === 4 ? '#16181D' : '#fff'; c.font = '700 15px Lexend, sans-serif'; const W = Math.min(A.w - 24, c.measureText(n).width + 52);
  c.save(); c.translate(A.x + A.w / 2, y); c.scale(k, k); c.fillStyle = COL[R.col]; rrect(c, -W / 2, -14, W, 28, 14); c.fill(); R.i(c, -W / 2 + 19, 0, 9, ink, COL[R.col], g, w); text(c, n, -W / 2 + 36, 1, 15, ink, { w: 700, al: 'left', max: W - 48 }); c.restore();
}
