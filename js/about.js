// Les explications : une phrase ou deux et une petite boucle dessinée par jeu, pour l'accueil et le salon.
import { T, COL, BOMB, block, rrect, text, heart, shade } from './core/theme.js';
import { clamp, ease, lerp } from './core/util.js';
import { sweet } from './modes/cascade.js';
import { power } from './modes/remparts.js';

export const HOW = {
  serpents: 'Ton serpent avance toujours. Mange les lumières pour grandir et coupe la route aux autres : une tête qui touche un corps éclate, et il ne reste qu\'à se servir.',
  territoire: 'Sors de chez toi, fais une boucle, reviens : tout ce que tu as entouré est à toi. Mais si quelqu\'un coupe ta trace en chemin, il prend ton terrain.',
  trou: 'Tu es un trou dans une ville. Avale les plots, puis les voitures, puis les immeubles, et enfin les trous plus petits que le tien.',
  course: 'Glisse les pièces sur ta grille : une ligne ou une colonne pleine disparaît et rapporte. Tout le monde reçoit les mêmes pièces.',
  attaque: 'Chaque ligne finie envoie des pierres chez un adversaire. Finis vite une ligne pour arrêter celles qui arrivent. Grille bouchée, tu sors.',
  melee: 'Tout le monde pose sur la même grille en même temps, et tu vois la pièce que chacun approche. Celui qui finit une ligne prend tous ses points.',
  pioche: 'Chacun sa grille, mais les pièces sont au milieu et se vident sous tes yeux. Attrape la bonne avant les autres.',
  passe: 'Tu poses une pièce de ta main et le reste part chez ton voisin. Garde la bonne, refile la mauvaise.',
  bombes: 'Des bombes tombent sur ta grille. Finis une ligne dessus avant zéro et elle part chez un autre. Trois vies.',
  noir: 'Les blocs s\'effacent dès qu\'ils sont posés. Il faut se souvenir de la grille pour finir les lignes.',
  silhouette: 'Une forme grise, quelques pièces : remplis-la exactement. Le premier qui finit prend le plus de points.',
  fusion: 'Glisse pour pousser tous les blocs. Deux pareils n\'en font plus qu\'un, qui vaut le double. Un 64 envoie une pierre chez un autre.',
  remparts: 'Chacun défend son côté. Une balle manquée abîme ton mur, et si elle passe par un trou, tu sors. Vise les bonus avec la balle : éclair qui fige les autres, balles en plus, ralenti, grande raquette, bouclier, boule de feu.',
  piano: 'Les mêmes touches pour tous, au même instant, de plus en plus vite. Touche les courtes, tiens les longues jusqu\'au bout, suis les glissières sans lever le doigt. Une touche ratée ou à côté coûte une vie, et le dernier debout gagne.',
  'piano-course': 'Le clavier avance à ton rythme. Le premier à cent cinquante points gagne, mais une fausse note t\'arrête une seconde. Les autres montent sur le côté.',
  cascade: 'Échange deux formes voisines pour en aligner trois. Quatre donnent une fusée, un coude une bombe, cinq une étoile. Les armes et les cascades envoient des pierres chez un autre.',
  ruche: 'Prends les cases à côté des tiennes. Celles des autres se prennent aussi, pour deux fois plus d\'énergie, et tout ce qui n\'est plus relié à une base tombe. Les losanges valent trois.',
  ronde: 'Tu poursuis l\'un, l\'autre te poursuit. Toutes les douze secondes, la ronde s\'inverse. Les éclairs font courir plus vite.',
  trainees: 'Tu avances sans t\'arrêter en laissant une trace qui s\'efface derrière toi, de plus en plus longue. Glisse pour tourner et coupe la route aux autres.',
  corde: 'Un bloc au milieu, une corde pour chacun. Touche en mesure pour tirer. À trois, on s\'allie contre un, puis on se trahit.',
  tour: 'L\'étage va et vient, touche pour le lâcher. Ce qui dépasse tombe et la tour s\'amincit. Raté, tu ne perds qu\'un étage.',
  'fusion-sprint': 'Le premier qui fabrique un bloc 256 gagne. Tu vois la grille des autres, chiffres compris, et qui s\'en approche.',
  'fusion-sursis': 'Ton temps fond, de plus en plus vite. Chaque fusion t\'en rend, et à partir de 32 tu en prends à un autre. Le dernier à en avoir gagne.',
  'dix-cible': 'Une seule grille pour tous, et un nombre à faire. Entoure des chiffres qui le donnent : le premier prend les cases, et le nombre change.',
  'dix-balance': 'Deux plateaux, quelques chiffres : touche le plus lourd. Une erreur t\'arrête une seconde, et chacun voit avancer les autres.',
  dix: 'Entoure des chiffres voisins dont la somme fait dix. Ils disparaissent, et il faut chercher plus loin.',
  bluff: 'Tout le monde choisit un nombre en secret. Seul dessus, tu gagnes ses points. À deux, personne n\'a rien.',
  pif: 'Un tas de blocs passe en un éclair. Dis combien tu en as vu : le plus proche prend le plus de points.',
  reflexe: 'Une forme s\'affiche en haut. Le premier qui la trouve dans la grille prend la manche.',
  memoire: 'Des cases s\'allument puis s\'éteignent. Retrouve-les toutes, il y en a de plus en plus.',
  demineur: 'Un seul champ de mines pour tous. Ouvre des cases, pose des drapeaux, et ne saute pas.',
  patate: 'La bombe est chez toi : finis une petite épreuve pour la passer. Elle explose sans prévenir.',
};

// --- Boucles : dessinées dans un carré de 100 sur 100, t en secondes ---
const k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1), io = (t, a, b) => ease.io(k01(t, a, b)), pop = (t, a, d = .25) => t < a ? 0 : ease.back(k01(t, a, a + d));
const box = (c, x, y, w, h, r, col) => { c.fillStyle = col; rrect(c, x, y, w, h, r); c.fill(); };
const slot = (c, x, y, q) => box(c, x + q * .05, y + q * .05, q * .9, q * .9, q * .15, T.cell);
const grid = (c, X, Y, q, w, h = w) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) slot(c, X + x * q, Y + y * q, q); };
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); };
const tip = (c, x, y, down = 1) => { c.globalAlpha = .3; dot(c, x, y, 9 - down * 2, T.ink); c.globalAlpha = 1; if (down > .5) { c.strokeStyle = T.ink; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); } };
/** Position le long d'une suite de points [t, x, y]. */
const along = (t, ...p) => { let i = 1; while (i < p.length - 1 && t > p[i][0]) i++; const [a, x, y] = p[i - 1], [b, X, Y] = p[i], k = io(t, a, b); return [lerp(x, X, k), lerp(y, Y, k)]; };
const hexa = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); };
const tri = (i, r, y = 54) => { const a = Math.PI / 2 + i * Math.PI * 2 / 3; return [50 + Math.cos(a) * r, y + Math.sin(a) * r]; };
const DUO = [2, 1, 3];
/** Une pièce de deux finit la rangée du bas. */
function fill(c, t, { X = 20, Y = 4, q = 15, at = 1.35, seen = () => 1 } = {}) {
  grid(c, X, Y, q, 4); const z = i => 1 - k01(t, at + .12 + i * .06, at + .3 + i * .06);
  block(c, X, Y + 2 * q, q, 3, 1, seen(t)); block(c, X, Y + 3 * q, q, 3, z(0), t < at ? seen(t) : 1); block(c, X + q, Y + 3 * q, q, 3, z(1), t < at ? seen(t) : 1);
  const [x, y] = along(t, [0, X + q, 78], [.45, X + q, 78], [at - .1, X + 2 * q, Y + 3 * q]), s = lerp(q * .72, q, io(t, .3, .6)); for (let i = 0; i < 2; i++) block(c, x + i * s, y, s, 1, t < at ? 1 : z(2 + i)); if (t > .15 && t < at) tip(c, x + s, y + s + 7);
}

/** Bloc en relief : une face, un côté. */
const cube = (c, x, y, s, h, col, r = 2) => { const f = typeof col === 'string' ? col : COL[col]; box(c, x - s / 2, y - s / 2, s, s, r, shade(f, -.35)); box(c, x - s / 2, y - s / 2 - h / 2, s, s, r, shade(f, -.35)); box(c, x - s / 2, y - s / 2 - h, s, s, r, f); };
const shape = (c, l, col, dy = 0) => { c.fillStyle = c.strokeStyle = col; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); l.forEach(([x, y]) => c.lineTo(x, y + dy)); c.closePath(); c.fill(); c.stroke(); };
const plate = (c, l, col, h = 5) => { for (let i = h; i > 0; i--) shape(c, l, shade(COL[col], -.35), i); shape(c, l, COL[col]); };
/** Serpent : f donne le point au temps u, n anneaux. */
const worm = (c, f, u, n, col) => {
  const P = Array.from({ length: n }, (_, i) => f(u - i * .075)), r = i => 6.6 - i * 1.6 / n; c.globalAlpha = .16; P.forEach(([x, y], i) => dot(c, x + 2.5, y + 3.5, r(i), T.ink)); c.globalAlpha = 1; for (let i = n - 1; i >= 0; i--) dot(c, ...P[i], r(i), i % 5 > 2 ? shade(COL[col], .32) : COL[col]);
  const [x, y] = P[0], [X, Y] = P[1], a = Math.atan2(y - Y, x - X); dot(c, x, y, 7.6, COL[col]); for (const e of [-.75, .75]) { const ex = x + Math.cos(a + e) * 5.4, ey = y + Math.sin(a + e) * 5.4; dot(c, ex, ey, 2.9, '#fff'); dot(c, ex + Math.cos(a) * 1.1, ey + Math.sin(a) * 1.1, 1.5, '#16181D'); }
};

const D = {
  serpents: [4.4, (c, t) => {
    box(c, 3, 3, 94, 94, 14, T.bg); const red = u => [4 + u * 25, 64 + Math.sin(u * 2.3) * 13], blue = u => [70 - Math.max(0, 1.2 - u) * 12, -8 + u * 27], hit = 2.25; [[33, 76, 3], [84, 84, 5]].forEach(([x, y, col], i) => { if (t < [1.15, 9][i]) cube(c, x, y, 7, 2, col); });
    const P = Array.from({ length: 6 }, (_, i) => blue(hit - i * .13)); if (t < hit) { worm(c, blue, t, 11, 2); } worm(c, red, t < hit ? t : Math.min(t, 3.9), 20, 1);
    if (t >= hit) { const k = ease.out(k01(t, hit, hit + .4)); P.forEach(([x, y], i) => { const a = i * 2.4; cube(c, clamp(x + Math.cos(a) * 15 * k, 10, 90), clamp(y - 6 + Math.sin(a) * 9 * k, 9, 48), 7.5, 2, 2); }); }
  }],
  territoire: [4.2, (c, t) => {
    box(c, 3, 3, 94, 94, 14, T.bg); plate(c, [[72, 14], [88, 14], [88, 34], [78, 40], [68, 28]], 2); const home = [[14, 62], [34, 58], [42, 72], [34, 86], [16, 84]], loop = [[34, 60], [34, 24], [58, 22], [66, 52], [60, 74], [40, 74]], T0 = .4, T1 = 2.6, L = loop.map((p, i) => i ? Math.hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1]) : 0), sum = L.reduce((a, b) => a + b), done = t > T1;
    if (done) { const k = ease.back(k01(t, T1, T1 + .3)), f = ([x, y]) => [lerp(44, x, k), lerp(58, y, k)]; if (k > .3) plate(c, loop.map(f), 1); } plate(c, home, 1);
    let r = k01(t, T0, T1) * sum, at = loop[0]; const trail = [loop[0]]; for (let i = 1; i < loop.length && r > 0; i++) { const k = Math.min(1, r / L[i]); at = [lerp(loop[i - 1][0], loop[i][0], k), lerp(loop[i - 1][1], loop[i][1], k)]; trail.push(at); r -= L[i]; } if (!done && t > T0) line(c, shade(COL[1], .35), 6, ...trail);
    const [x, y] = done ? [lerp(40, 46, io(t, T1, 3.4)), lerp(74, 56, io(t, T1, 3.4))] : at; cube(c, x, y - 2, 12, 6, 1, 3); const k = k01(t, T1, 3.7); if (k && k < 1) { c.globalAlpha = 1 - k; text(c, '+9 %', 50, 40 - k * 14, 15, T.ink, { w: 800 }); c.globalAlpha = 1; }
  }],
  trou: [4.4, (c, t) => {
    box(c, 3, 3, 94, 94, 14, T.panel); box(c, 3, 40, 94, 22, 0, T.line); box(c, 38, 3, 22, 94, 0, T.line); for (let i = 0; i < 4; i++) { box(c, 8 + i * 25, 50, 9, 1.8, .8, T.panel); box(c, 48, 8 + i * 25, 1.8, 9, .8, T.panel); }
    const [x, y] = along(t, [0, 8, 51], [.8, 28, 51], [1.6, 49, 51], [2.7, 49, 78], [3.5, 74, 78], [4.4, 78, 78]), r = 8 + 1.6 * pop(t, .75) + 3.4 * pop(t, 1.6) + 6 * pop(t, 3.45), O = [[28, 51, 5, 4, 7, .7], [49, 51, 10, 6, 5, 1.5], [75, 77, 20, 12, 3, 3.3], [21, 21, 22, 20, 6, 9], [78, 20, 20, 9, 1, 9], [20, 80, 18, 8, 2, 9]];
    c.fillStyle = COL[1]; c.beginPath(); c.ellipse(x, y, r + 1.8, (r + 1.8) * .82, 0, 0, 7); c.fill(); c.fillStyle = '#16181D'; c.beginPath(); c.ellipse(x, y, r, r * .82, 0, 0, 7); c.fill();
    for (const [X, Y, s, h, col, a] of O) { const k = k01(t, a, a + .38); if (k >= 1) continue; if (!k) { cube(c, X, Y, s, h, col); continue; } c.save(); c.beginPath(); c.ellipse(x, y, r, r * .82, 0, 0, 7); c.rect(0, 0, 100, y); c.clip(); c.translate(lerp(X, x, k), lerp(Y, y, k) + k * k * 16); c.rotate(k * .7); cube(c, 0, 0, s * (1 - k * .35), h, typeof col === 'number' ? shade(COL[col], -k * .5).replace(/rgb\((\d+),(\d+),(\d+)\)/, (_, a, b, d) => '#' + [a, b, d].map(v => (+v).toString(16).padStart(2, '0')).join('')) : col); c.restore(); }
  }],
  course: [2.6, (c, t) => { fill(c, t); const k = k01(t, 1.6, 2.4); if (k) { c.globalAlpha = 1 - k; text(c, '+12', 50, 48 - k * 16, 15, T.ink, { w: 800 }); c.globalAlpha = 1; } if (t > 2.1) for (let i = 0; i < 3; i++) block(c, 34 + i * 11, 80, 11, 5, pop(t, 2.1)); }],
  attaque: [3, (c, t) => {
    grid(c, 3, 26, 11, 4); grid(c, 53, 26, 11, 4); for (let i = 0; i < 4; i++) block(c, 3 + i * 11, 59, 11, 2, (i < 3 ? 1 : pop(t, .4)) * (1 - k01(t, .8 + i * .06, 1 + i * .06))); block(c, 53, 59, 11, 1); block(c, 64, 59, 11, 1); block(c, 64, 48, 11, 1);
    [[53, 26], [75, 37], [86, 59]].forEach(([x, y], i) => { const k = io(t, 1 + i * .12, 1.7 + i * .12); if (k > 0) block(c, lerp(12 + i * 11, x, k), lerp(59, y, k) - Math.sin(k * 3.14) * 24, 11, 8); });
  }],
  melee: [3.6, (c, t) => {
    grid(c, 15, 15, 14, 5); const z = x => 1 - k01(t, 2.2 + x * .06, 2.4 + x * .06), at = (x, y) => [15 + x * 14, 15 + y * 14]; [[0, 4, 2], [1, 4, 2], [2, 4, 2]].forEach(([x, y, col], i) => block(c, ...at(x, y), 14, col, pop(t, .15 + i * .12) * z(x)));
    const [bx, by] = along(t, [0, 96, 20], [.9, 96, 20], [1.7, 57, 57], [2.2, 72, 52]), [rx, ry] = along(t, [0, 8, 96], [.6, 8, 96], [2, ...at(3, 4)]), down = t > 2; c.globalAlpha = down ? 1 : .75; for (let i = 0; i < 2; i++) block(c, rx + i * 14, ry, 14, 1, down ? z(3 + i) : .94); c.globalAlpha = 1; if (!down && t > .6) tip(c, rx + 14, ry + 20);
    const gone = k01(t, 2.4, 3); if (t > .5 && gone < 1) { c.globalAlpha = .75 * (1 - gone); for (let i = 0; i < 2; i++) block(c, bx, by + i * 14, 14, 2, .94); tip(c, bx + 7, by + 34); c.globalAlpha = 1; } const k = k01(t, 2.2, 3.3); if (k) { c.globalAlpha = 1 - k; text(c, '+12', 64, 62 - k * 18, 16, COL[1], { w: 800 }); c.globalAlpha = 1; }
  }],
  pioche: [3.2, (c, t) => {
    const P = [[5, [[0, 0], [1, 0], [0, 1]]], [7, [[0, 0], [1, 0]]], [4, [[0, 0], [0, 1]]], [6, [[0, 0], [1, 0], [1, 1]]]]; P.forEach(([col, l], i) => { const go = i === 1 ? io(t, .7, 1.3) : i === 2 ? io(t, 1.4, 2) : 0, back = i === 1 ? pop(t, 1.8) : i === 2 ? pop(t, 2.5) : 0, x = 4 + i * 24, y = 42; for (const [a, b] of l) { if (go < 1) block(c, x + a * 9, y + b * 9 + go * (i === 1 ? 44 : -44), 9, col, 1 - go * .2); if (back) block(c, x + b * 9, y + a * 9, 9, col === 7 ? 1 : 3, back); } });
    if (t < 1.5) tip(c, 37, 100 - io(t, .1, .6) * 48 + io(t, .7, 1.3) * 44); if (t > .8 && t < 2.2) tip(c, 57, io(t, .8, 1.3) * 48 - io(t, 1.4, 2) * 44); box(c, 6, 92, 88, 5, 2.5, COL[2]); box(c, 6, 3, 88, 5, 2.5, COL[1]);
  }],
  passe: [3.6, (c, t) => { const s = Math.floor(t / 1.2), k = io(t % 1.2, .35, 1); for (let i = 0; i < 3; i++) { const [x, y] = tri(i, 34); box(c, x - 14, y - 14, 28, 28, 5, COL[DUO[i]]); } for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i + s + k) * Math.PI * 2 / 3, x = 50 + Math.cos(a) * 34, y = 54 + Math.sin(a) * 34; [[-9, -4, 5], [0, -4, 7], [0, 5, 7]].forEach(([p, q, col]) => block(c, x + p, y + q - 4, 9, [5, 7, 4][i])); } }],
  bombes: [3.4, (c, t) => {
    grid(c, 4, 20, 14, 4); for (let i = 0; i < 4; i++) if (i !== 1) block(c, 4 + i * 14, 62, 14, 7, (i < 3 ? 1 : pop(t, 1.5)) * (1 - k01(t, 1.8 + i * .05, 2 + i * .05))); const k = io(t, 1.9, 2.7), x = lerp(18, 79, k), y = lerp(62, 42, k) - Math.sin(k * 3.14) * 22; block(c, x, y, 14, BOMB); text(c, String(Math.max(1, 3 - Math.floor(t / .8))), x + 7, y + 7.6, 9, T.bg, { w: 800 }); box(c, 74, 66, 24, 24, 5, COL[1]);
  }],
  noir: [2.8, (c, t) => { box(c, 0, 0, 100, 100, 14, '#0B0C0E'); for (let i = 0; i < 16; i++) box(c, 20.75 + i % 4 * 15, 4.75 + (i / 4 | 0) * 15, 13.5, 13.5, 2, '#24272E'); block(c, 20, 34, 15, 3, 1, 1 - k01(t, 0, .7)); for (let i = 0; i < 2; i++) block(c, 20 + i * 15, 49, 15, 3, 1 - k01(t, 1.7, 2), t < 1.6 ? 1 - k01(t, 0, .7) : k01(t, 1.6, 1.65)); const [x, y] = along(t, [0, 35, 78], [.7, 35, 78], [1.5, 50, 49]); for (let i = 0; i < 2; i++) block(c, x + i * 15, y, 15, 1, 1 - k01(t, 1.8, 2.1)); }],
  silhouette: [3.2, (c, t) => {
    for (const [x, y] of [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) box(c, 27 + x * 15, 5 + y * 15, 15.4, 15.4, 1, T.line);
    [[1, [[1, 0], [0, 1], [1, 1]], 0, 58, .3], [2, [[2, 1], [2, 2]], 58, 62, 1.1], [3, [[0, 2], [1, 2]], 30, 62, 1.9]].forEach(([col, l, hx, hy, a]) => { const k = io(t, a, a + .6); for (const [x, y] of l) block(c, lerp(hx + (x - Math.min(...l.map(e => e[0]))) * 12 + 4, 27 + x * 15, k), lerp(hy + (y - Math.min(...l.map(e => e[1]))) * 12 + 8, 5 + y * 15, k), lerp(12, 15, k), col); });
  }],
  fusion: [3, (c, t) => {
    const cell = (x, y, v, col, k = 1) => { if (k <= 0) return; const s = 27 * k; box(c, x + 13.5 - s / 2, y + 13.5 - s / 2, s, s, 5, COL[col]); text(c, String(v), x + 13.5, y + 14.5, 14 * k, col === 3 ? '#16181D' : '#fff', { w: 800 }); }; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) box(c, 6.5 + x * 29, 6.5 + y * 29, 27, 27, 5, T.cell); const a = io(t, .5, .8), b = io(t, 1.6, 1.9);
    if (t < .8) { cell(6.5, 35.5 + 0, 8, 3); cell(lerp(64.5, 6.5, a), 35.5, 8, 3); } else cell(6.5, lerp(35.5, 64.5, b), t < 1.9 ? 16 : 32, t < 1.9 ? 7 : 1, 1 + Math.sin(k01(t, .8, 1.05) * 3.14) * .15 + Math.sin(k01(t, 1.9, 2.15) * 3.14) * .2); if (t < 1.9) cell(6.5, 64.5, 16, 7); cell(lerp(64.5, 6.5, a), 6.5 + b * (t < 1.9 ? 29 : 29), 4, 5); if (t > .4 && t < 1) tip(c, lerp(80, 40, a), 86); if (t > 1.5 && t < 2.1) tip(c, 78, lerp(40, 76, b));
  }],
  remparts: [3.6, (c, t) => {
    const V = [0, 1, 2].map(i => { const a = Math.PI / 2 + (i + .5) * Math.PI * 2 / 3; return [50 + Math.cos(a) * 54, 62 + Math.sin(a) * 54]; }), side = i => [V[(i + 2) % 3], V[i]], on = (i, k, d = 0) => { const [a, b] = side(i), m = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], l = Math.hypot(50 - m[0], 62 - m[1]); return [m[0] + (50 - lerp(a[0], b[0], .5)) / 27 * d, m[1] + (62 - lerp(a[1], b[1], .5)) / 27 * d]; };
    const S = [.5, .62, .4], hitAt = i => on(i, S[i], 11), p = Math.floor(t / 1.2), k = t % 1.2 / 1.2, A = hitAt(p), B = hitAt((p + 1) % 3); for (let i = 0; i < 3; i++) for (let u = 0; u < 5; u++) line(c, COL[DUO[i]], 5, on(i, .06 + u * .178, 1), on(i, .16 + u * .178, 1));
    for (let i = 0; i < 3; i++) { const w = (i - t / 1.2 + 3.5) % 3 - .5, x = S[i] + Math.sin(clamp(w, 0, 1) * 3.14) * .16; line(c, i ? COL[DUO[i]] : T.ink, 4, on(i, x - .11, 8), on(i, x + .11, 8)); } const x = lerp(A[0], B[0], k), y = lerp(A[1], B[1], k); box(c, 42, 54, 16, 16, 5, COL[3]); power(c, 'eclair', 50, 62, 5.6, '#16181D'); dot(c, x, y, 4.4, COL[DUO[p % 3]]); dot(c, x, y, 3, T.ink);
  }],
  ruche: [4, (c, t) => {
    const L = [[0, 2, 0, 0], [-2, 0, 1, 0], [2, -2, 2, 0], [0, 1, 0, .4], [-1, 0, 1, .55], [1, -1, 2, .7], [1, 1, 0, .9], [-1, 1, 0, 1.2], [-2, 1, 1, 1.35], [0, -1, 2, 1.5], [2, -1, 2, 1.7], [2, 0, 0, 1.9], [-1, -1, 1, 2.1], [1, 0, 0, 2.3], [0, 0, 0, 2.55], [-2, 2, 0, 2.7], [0, -2, 1, 2.8], [1, -2, 2, 2.9], [-1, 2, 0, 3]];
    for (const [q, r, who, a] of L) { const x = 50 + (q + r / 2) * 18.5, y = 50 + r * 16; hexa(c, x, y, 9.9, T.cell); const k = a ? pop(t, a) : 1; if (k) hexa(c, x, y, 9.9 * k, COL[DUO[who]]); if (!q && !r) { c.fillStyle = k ? '#fff' : COL[3]; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.fill(); } }
  }],
  ronde: [5, (c, t) => {
    box(c, 6, 6, 88, 88, 14, T.bg); box(c, 28, 28, 44, 44, 8, T.line); const s = t < 2.5 ? t * .16 : .8 - t * .16, at = u => { u = ((u % 1) + 1) % 1 * 4; const e = Math.floor(u), f = (u - e) * 66 + 17; return e === 0 ? [f, 17] : e === 1 ? [83, f] : e === 2 ? [100 - f, 83] : [17, 100 - f]; };
    [0, 1, 2].forEach(i => { const [x, y] = at(s * 1.6 + i / 3); dot(c, x, y, 8.5, T.ink); dot(c, x, y, 6.4, COL[DUO[i]]); }); const k = Math.min(k01(t, 2.4, 2.6), 1 - k01(t, 3, 3.3)), d = t < 2.6 ? 1 : -1; c.save(); c.translate(50, 50); c.scale(d, 1); c.rotate(s * 6 * d); c.strokeStyle = T.ink; c.lineWidth = 4 + k * 2; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 11, 0, 4.4); c.stroke(); c.fillStyle = T.ink; c.translate(Math.cos(4.4) * 11, Math.sin(4.4) * 11); c.rotate(4.4); c.beginPath(); c.moveTo(-6, 1); c.lineTo(6, 1); c.lineTo(0, 9); c.fill(); c.restore();
  }],
  trainees: [3.2, (c, t) => {
    box(c, 4, 4, 92, 92, 10, T.bg); const run = (col, pts, u) => { const l = [pts[0]]; let r = u; for (let i = 1; i < pts.length && r > 0; i++) { const [a, b] = [pts[i - 1], pts[i]], d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), k = Math.min(1, r / d); l.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]); r -= d; } let cut = u - 62; while (cut > 0 && l.length > 1) { const [a, b] = l, d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); if (cut >= d) { l.shift(); cut -= d; } else { l[0] = [lerp(a[0], b[0], cut / d), lerp(a[1], b[1], cut / d)]; cut = 0; } } line(c, col, 6, ...l); dot(c, ...l.at(-1), 5, T.ink); return l.at(-1); };
    const u = Math.min(t, 2.2) * 50; run(COL[2], [[22, 90], [22, 40], [62, 40], [62, 70]], Math.min(t, 2.9) * 50); c.globalAlpha = 1 - k01(t, 2, 2.4); const p = run(COL[1], [[80, 14], [80, 58], [68, 58]], Math.min(u, 54)); c.globalAlpha = 1; const k = k01(t, 1.95, 2.5); if (k && k < 1) for (let i = 0; i < 8; i++) { const a = i * .785 + .3; box(c, p[0] + Math.cos(a) * k * 26 - 2.5, p[1] + Math.sin(a) * k * 26 - 2.5, 5 * (1 - k) + 1, 5 * (1 - k) + 1, 1, COL[1]); }
  }],
  corde: [4, (c, t) => {
    const n = Math.floor(t / .8), f = (t % .8) / .8, G = [[0, 0], [.25, 0], [.42, .1], [.6, .1], [.95, 0], [.95, 0]], a = G[n], b = G[n + 1] ?? a, u = lerp(a[0], b[0], io(f, 0, .5)), Y = 36, O = [50 + (a[1]) * 60, Y + u * 26]; c.strokeStyle = T.cell; c.lineWidth = 3; c.beginPath(); c.arc(50, Y, 29, 0, 7); c.stroke(); for (let i = 0; i < 3; i++) { const p = tri(i, 29, Y); line(c, COL[DUO[i]], 3.4, O, p); block(c, p[0] - 7, p[1] - 7, 14, DUO[i]); } block(c, O[0] - 7, O[1] - 7, 14, BOMB);
    const z = 1 + (1 - f) * .9; box(c, 41, 78, 18, 18, 4, f < .16 ? COL[2] : T.panel); c.strokeStyle = T.ink; c.lineWidth = 2; rrect(c, 41, 78, 18, 18, 4); c.stroke(); c.globalAlpha = .25 + f * .75; rrect(c, 50 - 9 * z, 87 - 9 * z, 18 * z, 18 * z, 4); c.stroke(); c.globalAlpha = 1;
  }],
  tour: [4, (c, t) => {
    const F = [[25, 50, 5], [25, 50, 1], [30, 45, 3], [30, 39, 2], [34, 35, 6]], n = Math.min(4, 1 + Math.floor(t / 1.2)), k = (t % 1.2) / 1.2; box(c, 0, 90, 100, 10, 2, T.cell); for (let i = 0; i < n + 1 && i < F.length; i++) { const [x, w, col] = F[i], last = i === n, W = last ? F[i - 1][1] : w, X = last ? x + Math.sin(k * 9.4) * 26 * (1 - io(k, .4, .75)) - (i % 2 && i > 2 ? 0 : 0) : x; if (last && t > 3.6) break; box(c, last ? X : x, 76 - i * 15, W, 14, 1.5, COL[col]); }
    if (n > 2) { const p = t - 2.4, [x, w] = [69, 6]; box(c, x + p * 8, 31 + p * p * 160, w, 13, 1, COL[2]); } if (k > .7 && n < 4) tip(c, 84, 60, 1);
  }],
  cascade: [3.4, (c, t) => {
    const M = [[1, 3, 5, 2], [4, 1, 2, 3], [2, 2, 5, 4], [5, 3, 1, 2]], q = 23, X = 4, Y = 4, k = io(t, .6, .85), z = 1 - k01(t, 1.05, 1.3), f = ease.io(k01(t, 1.35, 1.75)), put = (x, y, col, s = 1, kind = 0) => { if (s <= 0) return; c.save(); c.translate(X + (x + .5) * q, Y + (y + .5) * q); c.scale(s, s); sweet(c, q, col, kind); c.restore(); };
    box(c, 1, 1, 98, 98, 10, T.bg); c.save(); c.beginPath(); c.rect(1, 1, 98, 98); c.clip(); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { if (y === 2 && x < 3 && x !== 2) { put(x, y, 2, z); continue; } if (y === 1 && x === 2) { put(2, 1 + k, 2, t < 1.05 ? 1 : z); continue; } if (y === 2 && x === 2) { put(2, 2 - k + f, 5); continue; } put(x, y + (x < 3 && y < 2 ? f : 0), M[y][x]); } for (let x = 0; x < 3; x++) if (t > 1.3) put(x, -1 + f, [3, 4, 1][x]); c.restore();
    if (t > .35 && t < 1.05) tip(c, X + 2.5 * q, Y + (1.5 + k) * q + 4); const p = k01(t, 1.1, 1.9); if (p && p < 1) { c.globalAlpha = 1 - p; text(c, '+30', X + 1.5 * q, Y + 2.5 * q - p * 14, 17, T.ink, { w: 800 }); c.globalAlpha = 1; }
  }],
  piano: [3.2, (c, t) => {
    const N = [0, 2, 1, 3, 1, 2, 0, 3], h = 25, S = t * 2.5, w = 23; c.save(); rrect(c, 4, 2, 92, 96, 8); c.clip(); c.fillStyle = T.bg; c.fillRect(0, 0, 100, 100); c.fillStyle = T.line; for (let i = 1; i < 4; i++) c.fillRect(4 + i * w - .5, 0, 1, 100);
    // une courte, une longue, une glissière
    const L = [[0, 0, 1], [1, 2, 2], [3, 0, 1, 1], [4, 1, 1, 1], [5, 2, 1], [6, 3, 1], [7, 1, 1]];
    for (let r = -8; r < 16; r += 8) for (const [a, l, d, sl] of L) { const i = a + r, yb = 99 - (i - S) * h, y = yb - d * h, x = 4 + l * w, fg = 62, hit = yb > fg + 6, u = k01(yb, fg + 6, fg + 20); if (y > 104 || yb < 0) continue; if (sl) { c.strokeStyle = hit ? COL[1] : T.sub; c.lineWidth = 8; c.lineCap = 'round'; c.globalAlpha = hit ? 1 - u * .6 : .6; c.beginPath(); c.moveTo(x + w / 2, yb - h / 2); c.lineTo(x + w * 1.5, yb - h * 1.5); c.stroke(); c.globalAlpha = 1; } }
    for (let r = -8; r < 16; r += 8) for (const [a, l, d] of L) { const i = a + r, yb = 99 - (i - S) * h, y = yb - d * h, x = 4 + l * w, fg = 62, hit = yb > fg + 6, u = k01(yb, fg + 6, fg + 20); if (y > 104 || yb < 0) continue; c.globalAlpha = hit && d < 2 ? 1 - u * .72 : 1; box(c, x + 1.2, y + 1.2, w - 2.4, d * h - 2.4, 3, hit && d < 2 ? COL[1] : T.ink); if (d > 1 && hit) box(c, x + 1.2, Math.max(y + 1.2, fg), w - 2.4, yb - Math.max(y + 1.2, fg) - 1.2, 3, COL[1]); c.globalAlpha = 1; if (yb > fg && y < fg) tip(c, x + w / 2, fg + 3); } c.restore();
  }],
  'piano-course': [3.2, (c, t) => {
    const N = [0, 2, 1, 3, 1, 2, 0, 3], h = 25, b = t * 2.5, S = Math.floor(b) + ease.out(k01(b % 1, 0, .5)), w = 18; c.save(); rrect(c, 2, 2, 72, 96, 8); c.clip(); c.fillStyle = T.bg; c.fillRect(0, 0, 100, 100); c.fillStyle = T.line; for (let i = 1; i < 4; i++) c.fillRect(2 + i * w - .5, 0, 1, 100);
    for (let i = -1; i < 14; i++) { const y = 56 - (i - S) * h, hit = i < b; if (y > 104 || y < -h) continue; const x = 2 + N[(i + 8) % 8] * w; c.globalAlpha = hit ? .3 : 1; box(c, x + 1, y + 1, w - 2, h - 2, 3, hit ? COL[1] : T.ink); c.globalAlpha = 1; } c.restore(); box(c, 85, 6, 4, 88, 2, T.cell); [[2, .62, .1], [3, .5, .22], [1, .78, .02]].forEach(([col, v, o]) => block(c, 80, 84 - (o + t / 3.2 * v) * 80, 14, col));
  }],
  dix: [3, (c, t) => { const N = [[4, 7, 2], [3, 1, 6], [2, 4, 5]], k = io(t, .6, 1.3), z = k01(t, 1.7, 1.95), on = t > .5 && t < 1.7; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const hit = y > 0 && x < 2, sel = on && hit && (x < 1 + k + .01 || !x) && (y < 2 || k > .5), s = hit ? 26 * (1 - z) : 26; if (s < 1) continue; const full = sel && k > .95; box(c, 23 + x * 27 - s / 2, 23 + y * 27 - s / 2, s, s, 5, full ? COL[2] : sel ? T.ink : T.cell); text(c, String(N[y][x]), 23 + x * 27, 24 + y * 27, s * .5, full ? '#fff' : sel ? T.bg : T.ink, { w: 700 }); } if (on) tip(c, 23 + k * 27, 50 + k * 27); if (k > .95 && t < 1.7) { box(c, 26, 22, 22, 15, 4, COL[2]); text(c, '10', 37, 30, 11, '#fff', { w: 800 }); } }],
  'dix-cible': [4, (c, t) => {
    const N = [[4, 7, 2], [6, 1, 8], [3, 5, 9]], two = t > 2, k = io(t, .6, 1.2), j = io(t, 2.7, 3.3), took = t > 1.35, z = pop(t, 1.5), late = t > 3.45, w = 1 + Math.sin(k01(t, 2, 2.25) * 3.14) * .2; box(c, 50 - 15 * w, 11 - 9 * w, 30 * w, 18 * w, 5, T.ink); text(c, two ? '12' : '13', 50, 12, 14 * w, T.bg, { w: 800 });
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const X = 25 + x * 25, Y = 37 + y * 25, a = !y && x < 2, a2 = y === 1 && x < 2, mine = (y < 1 && x === 1) || (y === 1 && x === 1) || (y === 2 && x === 1); const new_ = mine && took; const s = 23 * (new_ ? z : 1); if (s < 1) continue; box(c, X - s / 2, Y - s / 2, s, s, 4, T.cell); text(c, String(new_ ? [3, 6, 6][y] : N[y][x]), X, Y + 1, s * .5, T.ink, { w: 700 }); }
    const ring = (x, y, w, h, col) => { c.globalAlpha = .22; box(c, x, y, w, h, 5, COL[col]); c.globalAlpha = 1; c.strokeStyle = COL[col]; c.lineWidth = 2.6; rrect(c, x, y, w, h, 5); c.stroke(); }; if (t > .4 && !took) ring(38, 25, 24, 24 + 50 * k, 1); if (t > .8 && t < 1.5) ring(13, 25 + 0, 24 + 25 * io(t, .9, 1.6), 24, 2); if (t > 2.5 && !late) ring(13, 50 - 0, 24 + 25 * j, 24 , 2);
    const p = k01(t, 1.4, 2.2); if (p && p < 1) { c.globalAlpha = 1 - p; text(c, '+3', 50, 62 - p * 18, 17, COL[1], { w: 800 }); c.globalAlpha = 1; } const q = k01(t, 3.45, 4); if (q && q < 1) { c.globalAlpha = 1 - q; text(c, '+2', 38, 62 - q * 14, 17, COL[2], { w: 800 }); c.globalAlpha = 1; }
  }],
  'dix-balance': [4, (c, t) => {
    const s = t < 2 ? 0 : 1, u = t % 2, L = [[[9], [4, 3]], [[2, 5], [8]]][s], heavy = [0, 1][s], a = (heavy ? 1 : -1) * .2 * (io(u, .95, 1.2) - io(u, 1.75, 1.95)), inn = ease.out(k01(u, 0, .2)); for (let i = 0; i < 2; i++) { const v = i ? 18 + 0 * u : 20 + 30 * (s + io(u, 1, 1.3)) * .6; box(c, 8, 7 + i * 11, 84, 3, 1.5, T.cell); block(c, 8 + (i ? 26 : v - 10), 4 + i * 11, 9, i ? 2 : 1); }
    c.save(); c.translate(50, 46); c.fillStyle = T.ink; rrect(c, -2, 0, 4, 44, 1.5); c.fill(); rrect(c, -14, 42, 28, 5, 2.5); c.fill(); c.rotate(a); rrect(c, -31, -2, 62, 4, 2); c.fill(); c.restore(); dot(c, 50, 46, 4.5, COL[3]);
    for (const e of [0, 1]) { const k = e ? 1 : -1, X = 50 + k * 29 * Math.cos(a), y0 = 46 + k * 29 * Math.sin(a), Y = y0 + 30; line(c, T.ink, 1.4, [X - 15, Y], [X, y0], [X + 15, Y]); box(c, X - 17, Y, 34, 5, 2.5, u > .95 && e === heavy ? COL[2] : T.ink); const l = L[e]; l.forEach((v, i) => { const x = X + (i - (l.length - 1) / 2) * 15; c.globalAlpha = inn; box(c, x - 7, Y - 14.5, 14, 14, 3, COL[e ? 7 : 5]); text(c, String(v), x, Y - 7, 9.5, '#fff', { w: 800 }); c.globalAlpha = 1; }); } if (u > .55 && u < 1.2) tip(c, heavy ? 79 : 21, 66, k01(u, .8, .95));
  }],
  'fusion-sprint': [3.6, (c, t) => {
    const cell = (x, y, s, v, col, k = 1) => { if (k <= 0) return; box(c, x - s * k / 2, y - s * k / 2, s * k, s * k, s * .16, COL[col]); text(c, String(v), x, y + s * .04, s * k * (v > 99 ? .4 : .48), col === 3 || col === 4 ? '#16181D' : '#fff', { w: 800 }); }, a = io(t, .5, .8), b = io(t, 1.5, 1.8), end = t > 1.8; for (let i = 0; i < 4; i++) box(c, 9 + i % 2 * 42, 9 + (i / 2 | 0) * 42, 40, 40, 7, T.cell);
    if (!end) { if (t < .8) { cell(29, 71, 40, 64, 6); cell(lerp(71, 29, a), 71, 40, 64, 6); } else cell(29, 71, 40, 128, 7, 1 + Math.sin(k01(t, .8, 1.05) * 3.14) * .12); cell(29, lerp(29, 71, b), 40, 128, 7); cell(71, 29, 40, 32, 1, t < 1.3 ? 1 : 1); } else { cell(71, 71, 40, 32, 1); cell(29, 71, 40, 256, 2); const k = ease.back(k01(t, 1.8, 2.2)); cell(lerp(29, 50, k), lerp(71, 50, k), lerp(40, 78, k), 256, 2); for (let i = 0; i < 10; i++) { const g = i * .628, e = k01(t, 1.9, 2.7); if (e < 1) box(c, 50 + Math.cos(g) * (30 + e * 26) - 3, 50 + Math.sin(g) * (30 + e * 26) - 3, 6 * (1 - e) + 1, 6 * (1 - e) + 1, 1, COL[i % 2 ? 3 : 1]); } }
    if (t > .4 && t < 1) tip(c, lerp(84, 46, a), 88); if (t > 1.4 && t < 1.95) tip(c, 88, lerp(36, 72, b));
  }],
  'fusion-sursis': [4, (c, t) => {
    const me = t < 1.5 ? .5 - t * .22 : t < 1.7 ? lerp(.17, .72, io(t, 1.5, 1.7)) : .72 - (t - 1.7) * .22, him = t < 2.1 ? .8 - t * .16 : Math.max(0, .46 - .3 * io(t, 2.1, 2.3) - (t - 2.1) * .11), bar = (y, v, col) => { box(c, 20, y, 74, 11, 5.5, T.cell); if (v > .02) box(c, 20, y, 74 * v, 11, 5.5, v < .25 ? COL[1] : T.ink); block(c, 5, y - .5, 12, col); }; bar(6, me, 2); bar(83, him, 1);
    const cell = (x, v, col, k = 1) => { box(c, x - 16 * k, 50 - 16 * k, 32 * k, 32 * k, 6, COL[col]); text(c, String(v), x, 51.5, 16 * k, col === 3 ? '#16181D' : '#fff', { w: 800 }); }, a = io(t, 1.1, 1.45); for (const x of [30, 70]) box(c, x - 16, 34, 32, 32, 6, T.cell); if (t < 1.45) { cell(30, 16, 7); cell(lerp(70, 30, a), 16, 7); } else cell(30, 32, 1, 1 + Math.sin(k01(t, 1.45, 1.75) * 3.14) * .18); if (t > .9 && t < 1.6) tip(c, lerp(80, 44, a), 58);
    const k = io(t, 1.6, 2.15); if (k > 0 && k < 1) { const x = lerp(30, 20 + 74 * .4, k), y = lerp(50, 88, k); box(c, x - 6, y - 4, 12, 8, 3, COL[1]); } if (t > 2.15 && t < 2.9) { const e = k01(t, 2.15, 2.9); c.globalAlpha = 1 - e; text(c, '\u22121,6 s', 66, 74 - e * 8, 13, COL[1], { w: 800 }); c.globalAlpha = 1; }
  }],
  bluff: [3.8, (c, t) => { const V = [3, 7, 5], hit = t > 1.7; V.forEach((v, i) => { const x = 3 + i * 32.5, own = hit && i === 0 ? 2 : 0, dx = hit && i === 1 && t < 2.1 ? Math.sin(t * 60) * 2 : 0; c.globalAlpha = hit && i === 1 ? .4 : 1; box(c, x + dx, 26, 29, 44, 6, own ? COL[own] : T.cell); text(c, String(v), x + 14.5 + dx, 43, 20, own ? '#fff' : T.ink, { w: 800 }); c.globalAlpha = 1; }); [[2, 17.5], [1, 43], [3, 57]].forEach(([col, X], i) => { const k = io(t, .8 + i * .08, 1.4 + i * .08), x = lerp(32 + i * 18, X, k), y = lerp(12, 60, k); block(c, x - 6, y - 6, 12, col); }); const k = k01(t, 1.8, 3); if (k && k < 1) { c.globalAlpha = 1 - k; text(c, '+3', 17.5, 24 - k * 12, 14, COL[2], { w: 800 }); c.globalAlpha = 1; } }],
  pif: [3.8, (c, t) => { const n = 23; if (t < 1.1) { for (let i = 0; i < n; i++) { const x = (i * 37 % 10) * 9 + (i * 13 % 5), y = (i * 53 % 9) * 9.6 + (i * 7 % 5); block(c, 4 + x, 4 + y, 8 + i % 3, 1 + i % 3); } return; } const k = io(t, 1.5, 2.3), v = Math.round(lerp(12, 21, k)); text(c, String(v), 50, 40, 40, T.ink, { w: 800 }); box(c, 8, 77, 84, 6, 3, T.cell); block(c, 8 + v * 2.2, 71, 18, 2); if (t > 1.3 && t < 2.6) tip(c, 17 + v * 2.2, 86); if (t > 2.7) { const s = pop(t, 2.7); box(c, 72 - 13 * s, 12, 26 * s, 18, 5, COL[3]); text(c, String(n), 72, 21.5, 12 * s, '#16181D', { w: 800 }); } }],
  reflexe: [2.8, (c, t) => { const s = Math.floor(t / 1.4), k = t % 1.4, F = [[1, 5, 3, 6, 2, 7, 4, 3, 1], [3, 1, 6, 2, 4, 5, 7, 2, 3]][s], aim = [2, 5][s], at = F.indexOf(aim); box(c, 36, 1, 28, 28, 7, T.panel); block(c, 41, 6, 18, aim, pop(k, 0)); for (let i = 0; i < 9; i++) block(c, 20 + i % 3 * 21, 35 + (i / 3 | 0) * 21, 20, F[i], (i === at ? 1 + Math.sin(k01(k, .85, 1.15) * 3.14) * .25 : 1), i !== at && k > .85 ? .3 : 1); if (k > .5) tip(c, 30 + at % 3 * 21, 46 + (at / 3 | 0) * 21, k01(k, .75, .85)); }],
  memoire: [4, (c, t) => { const on = [1, 3, 8, 6]; for (let i = 0; i < 9; i++) { const x = 11 + i % 3 * 26, y = 11 + (i / 3 | 0) * 26, j = on.indexOf(i); slot(c, x, y, 26); if (j < 0) continue; const k = t < 1.3 ? Math.min(pop(t, .15), 1 - k01(t, 1.1, 1.3)) : pop(t, 1.8 + j * .4); block(c, x, y, 26, 6, k); } const j = Math.floor((t - 1.6) / .4); if (j >= 0 && j < 4) tip(c, 24 + on[j] % 3 * 26, 24 + (on[j] / 3 | 0) * 26); }],
  demineur: [3.4, (c, t) => { const N = [0, 1, 1, 0, 1, 9, 1, 2, 2]; for (let i = 0; i < 9; i++) { const x = 11 + i % 3 * 26, y = 11 + (i / 3 | 0) * 26, o = i === 5 ? 0 : k01(t, .5 + i * .06, .65 + i * .06) * (i < 5 ? 1 : k01(t, 1.2, 1.3)); box(c, x + 1, y + 1, 24, 24, 4, o >= 1 ? T.bg : T.line); if (o >= 1 && N[i]) text(c, String(N[i]), x + 13, y + 14, 14, COL[N[i] === 1 ? 2 : 1], { w: 800 }); } if (t > .3 && t < .8) tip(c, 24, 24); if (t > 1.6 && t < 2.3) tip(c, 76, 50); const k = pop(t, 2.2); if (k) { line(c, T.ink, 3, [70, 60], [70, 60 - 20 * k]); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(71.5, 60 - 20 * k); c.lineTo(71.5 + 12 * k, 60 - 14.5 * k); c.lineTo(71.5, 60 - 9 * k); c.fill(); } }],
  patate: [4, (c, t) => { const X = [18, 50, 82], hop = [[0, 0], [.9, 1], [1.7, 2], [2.4, 1]], i = hop.findLastIndex(h => t >= h[0]), a = X[hop[Math.max(0, i - 1)][1]], b = X[hop[i][1]], k = io(t, hop[i][0], hop[i][0] + .3), dead = t > 3; X.forEach((x, j) => { const s = 24; block(c, x - s / 2 + (dead && j === 1 && t < 3.4 ? Math.sin(t * 70) * 2.4 : 0), 58, s, DUO[j]); c.fillStyle = COL[1]; for (let h = 0; h < (dead && j === 1 ? 1 : 2); h++) heart(c, x - 5 + h * 10, 91, 4); }); if (!dead) { const x = lerp(a, b, k) + Math.sin(t * 40) * t * .4, y = 42 - Math.sin(k * 3.14) * 20, r = 10 + t; dot(c, x, y, r, t > 2.4 && t * 6 % 1 < .5 ? COL[1] : T.ink); line(c, T.ink, 2.4, [x + r * .6, y - r * .7], [x + r * 1.2, y - r * 1.2]); dot(c, x + r * 1.3, y - r * 1.3, 3 + Math.sin(t * 50), COL[3]); } else { const e = k01(t, 3, 3.6); for (let j = 0; j < 14; j++) { const g = j * .449; dot(c, 50 + Math.cos(g) * e * 44, 42 + Math.sin(g) * e * 36, 6 * (1 - e), COL[j % 2 ? 1 : 3]); } } }],
};

// --- Une seule boucle d'images pour toutes les vignettes visibles ---
const on = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)'); let going = 0;
const eye = 'IntersectionObserver' in window ? new IntersectionObserver(l => { for (const e of l) e.target.seen = e.isIntersecting; }) : null;
function paint(cv, now) {
  const s = Math.min(3, devicePixelRatio || 1) * cv.size, px = Math.round(s); if (cv.width !== px) cv.width = cv.height = px; const c = cv.getContext('2d'), [p, f] = D[cv.id_]; c.setTransform(px / 100, 0, 0, px / 100, 0, 0); c.clearRect(0, 0, 100, 100); c.globalAlpha = 1; f(c, calm.matches ? p * .55 : (now / 1000 + cv.shift) % p);
}
function loop(now) { going = 0; for (const cv of on) { if (!cv.isConnected) { if (cv.was) { on.delete(cv); eye?.unobserve(cv); } continue; } cv.was = true; if (cv.seen !== false && !document.hidden) paint(cv, now); } if (on.size) going = requestAnimationFrame(loop); }
/** Vignette figée à une fraction k de sa boucle. */
export function still(id, size, k) { const cv = document.createElement('canvas'), px = size * 2, c = cv.getContext('2d'); cv.width = cv.height = px; cv.style.cssText = `width:${size}px;height:${size}px`; c.scale(px / 100, px / 100); D[id][1](c, D[id][0] * k); return cv; }
/** Vignette animée d'un jeu. */
export function demo(id, size) {
  const cv = document.createElement('canvas'); cv.className = 'demo'; cv.size = size; cv.id_ = id; cv.shift = Object.keys(D).indexOf(id) * .37; cv.style.cssText = `width:${size}px;height:${size}px`; cv.setAttribute('aria-hidden', 'true'); on.add(cv); eye?.observe(cv); if (!going) going = requestAnimationFrame(loop); return cv;
}
