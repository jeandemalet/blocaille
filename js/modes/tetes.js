import { T, COL, text, shade } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { casse } from '../core/casse.js';
import { bk } from '../core/turns.js';
import { box, dot, Choice, paced, inkOn } from '../core/kit.js';
import { k01, tip } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { DIR, inside, path, mid, ctr, liens, tuyaux, tubes, bouchon, chemin, lumieres, taquin, logigramme } from './murs.js';
import { inondation } from './flaque.js';
import { glissade } from './patinoire.js';
import { LETTRES } from '../core/paroles.js';

/* ---------- Labyrinthe ---------- */
const ways = (q, i) => DIR.map((_, d) => q.m[i] >> d & 1 ? i + DIR[d][0] + DIR[d][1] * q.n : -1).filter(j => j >= 0), route = (q, a, b, max = 999) => { if (a === b) return []; const from = new Map([[a, -1]]); let l = [a]; for (let d = 0; l.length && d < max; d++) { const n = []; for (const i of l) for (const j of ways(q, i)) if (!from.has(j)) { from.set(j, i); if (j === b) { const o = [b]; while (from.get(o[0]) !== a) o.unshift(from.get(o[0])); return o; } n.push(j); } l = n; } return null; };
export const labyrinthe = casse({
  id: 'labyrinthe', keep: ['l'], flip: true, name: 'Labyrinthe', cat: 'oeil', rule: 'Sors du labyrinthe en le suivant du doigt.', slow: 11, fast: 4.5, goal: 12, title: 'Jusqu\'à la sortie',
  how: 'Pose le doigt sur ton bloc et trace le chemin jusqu\'au rond. Tu peux revenir en arrière, mais tu ne traverses pas les murs. Le labyrinthe suivant est plus grand.',
  art: L('M2 2H22V22H8M2 2V22M2 22H2.5M8 2V9M8 15V22M8 15H15V9M15 2V4', 'K', 2.4) + Q(2.9, 14.5, 4.2, 'R', .8) + O(18.5, 18.5, 2.3, 'Y'),
  make(r, i) { const n = Math.min(12, 5 + i), m = Array(n * n).fill(0), l = [0], seen = new Set(l); while (l.length) { const a = r() < .88 ? l.at(-1) : r.pick(l), o = []; DIR.forEach(([dx, dy], d) => { const x = a % n + dx, y = (a / n | 0) + dy; if (inside(x, y, n) && !seen.has(y * n + x)) o.push([d, y * n + x]); }); if (!o.length) { l.splice(l.indexOf(a), 1); continue; } const [d, b] = r.pick(o); m[a] |= 1 << d; m[b] |= 1 << (d + 2) % 4; seen.add(b); l.push(b); } const q = { n, m }, far = new Map([[0, 0]]); for (const [i, d] of far) for (const j of ways(q, i)) if (!far.has(j)) far.set(j, d + 1); let e = 0, best = -1; for (let x = 0; x < n * n; x++) { const [X, Y] = [x % n, x / n | 0]; if (X && Y && X < n - 1 && Y < n - 1) continue; const p = far.get(x); if (p > best) { best = p; e = x; } } q.e = e; return q; },
  start: () => ({ l: [0] }), size: q => [q.n, q.n], done: v => v.s.l.at(-1) === v.q.e, solve: q => [[0, ...route(q, 0, q.e)].map(i => ctr(i, q.n))], max: 58,
  down(v, x, y) { this.move(v, x, y); },
  move(v, x, y) { const { q, s, g } = v; x = clamp(x, 0, q.n - .01); y = clamp(y, 0, q.n - .01); const b = (y | 0) * q.n + (x | 0), a = s.l.at(-1); if (a === b) return; const p = route(q, a, b, 7); if (!p) return; for (const i of p) { if (s.l.at(-2) === i) s.l.pop(); else s.l.push(i); if (i === q.e) break; } g.sfx('tick', { vol: .5, rate: 1 + s.l.length * .01 }); g.buzz('tick'); },
  arrow(v, d) { const i = v.s.l.at(-1); if (v.q.m[i] >> d & 1) this.move(v, i % v.q.n + DIR[d][0] + .5, (i / v.q.n | 0) + DIR[d][1] + .5); },
  play(c, q, s, v) { const n = q.n, w = Math.min(1.5, .7 + n * .06); box(c, 0, 0, n * 10, n * 10, 1.2, T.panel); path(c, s.l.map(i => mid(i, n)), shade(COL[v.col], T.dark ? -.35 : .5), 3.6); const [ex, ey] = mid(q.e, n), z = v.demo ? 0 : Math.sin(v.T * 5) * .35; dot(c, ex, ey, 3.2 + z, COL[3]); dot(c, ex, ey, 1.4, T.panel); c.strokeStyle = T.ink; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < n * n; i++) { const X = i % n * 10, Y = (i / n | 0) * 10; if (!(q.m[i] & 2)) { c.moveTo(X + 10, Y); c.lineTo(X + 10, Y + 10); } if (!(q.m[i] & 4)) { c.moveTo(X, Y + 10); c.lineTo(X + 10, Y + 10); } } c.moveTo(0, 0); c.lineTo(n * 10, 0); c.moveTo(0, 0); c.lineTo(0, n * 10); c.stroke(); const [x, y] = mid(s.l.at(-1), n); bk(c, x - 3.3, y - 3.3, 6.6, v.col); },
});

/* ---------- Des lettres ---------- */
const WORDS = 'MAISON JARDIN SOLEIL NUAGE ARBRE TABLE CHAISE FENETRE LIVRE CRAYON STYLO PAPIER BATEAU AVION VOITURE MONTAGNE RIVIERE SABLE CHEVAL LAPIN TIGRE MOUTON VACHE POULE CANARD SOURIS RENARD OISEAU DAUPHIN BALEINE REQUIN GIRAFE TORTUE SERPENT ABEILLE FOURMI PAPILLON ARAIGNEE POMME BANANE CITRON RAISIN MELON TOMATE CAROTTE SALADE PATATE OIGNON BEURRE GATEAU CHOCOLAT BONBON ECOLE MUSIQUE GUITARE PIANO VIOLON TAMBOUR DANSE THEATRE CINEMA PEINTRE PHOTO CHANSON DESSIN COULEUR JAUNE VIOLET BLANC NEIGE PLUIE ORAGE TEMPETE PLANETE FUSEE HIVER AUTOMNE JANVIER FEVRIER JUILLET OCTOBRE LUNDI SAMEDI DIMANCHE CUISINE CHAMBRE SALON ESCALIER JAMBE GENOU EPAULE OREILLE BOUCHE CHEVEU VISAGE SOURIRE COPAIN FAMILLE COUSIN VOISIN DOCTEUR POMPIER FERMIER MEDECIN CHATEAU DRAGON SORCIER FANTOME ROBOT FOOTBALL TENNIS VACANCES VALISE VOYAGE AVENTURE TRESOR MAGIE CADEAU BALLON POUPEE ECHARPE BONNET MANTEAU CHEMISE PANTALON BOTTE CEINTURE LUNETTES COLLIER BRACELET BIJOU MARTEAU ECHELLE JUNGLE DESERT MONDE VILLAGE QUARTIER MAGASIN MARCHE BANQUE HOPITAL MOTEUR CAMION TRACTEUR BILLET TICKET SOUPE COUTEAU CUILLERE ASSIETTE VERRE THEIERE BISCUIT CREPE GAUFRE PIZZA TARTE YAOURT NOISETTE OLIVE HARICOT BROCOLI PIEUVRE CRABE HIBOU PINGOUIN ZEBRE KOALA PANDA HERISSON ECUREUIL CASTOR COCHON CHEVRE ANIMAL SECRET MYSTERE ENIGME PUZZLE DOMINO PARASOL PISCINE TOBOGGAN CLOWN COURONNE BOUCLIER VAMPIRE MOMIE LICORNE BOUGIE LAMPE MIROIR TAPIS RIDEAU HORLOGE COUSSIN OREILLER DOUCHE SAVON PARFUM'.split(' ').concat(LETTRES).filter((w, i, l) => l.indexOf(w) === i);
const slot = (n, i, r) => [(Math.max(n, 5) - n) * .55 + i * 1.1 + .05, r ? 2.1 : .2];
export const lettres = casse({
  id: 'lettres', name: 'Lettres en vrac', cat: 'culture', rule: 'Remets les lettres dans l\'ordre. La première est déjà posée.', slow: 13, fast: 5.5, goal: 10, title: 'Quel est ce mot ?', max: 66,
  how: 'Un mot de tous les jours, aux lettres mélangées. La première est à sa place : touche les autres dans l\'ordre. Une lettre posée se reprend en la touchant.',
  art: Q(1.5, 3, 6.4, 'B') + Q(8.8, 3, 6.4, 'G') + Q(16, 3, 6.4, 'G') + Q(3, 14, 6.4, 'Y') + Q(12.5, 13, 6.4, 'R'),
  make(r, i) { const n = i < 3 ? [5] : i < 7 ? [5, 6] : [6, 7, 8], w = r.sac(WORDS.filter(e => n.includes(e.length)), n[0], 14), o = [...Array(w.length - 1).keys()].map(k => k + 1); do r.shuffle(o); while (o.every((k, j) => w[k] === w[j + 1])); return { w, o }; }, start: () => ({ l: [], t: [], no: -9 }), size: q => [Math.max(q.w.length, 5) * 1.1, 3.3], done: v => v.s.l.length === v.q.w.length - 1 && v.s.l.map(j => v.q.w[v.q.o[j]]).join('') === v.q.w.slice(1),
  solve(q) { const left = [...q.o.keys()], n = q.w.length; return [...q.w.slice(1)].map(h => { const j = left.splice(left.findIndex(j => q.w[q.o[j]] === h), 1)[0], [x, y] = slot(n - 1, j, 1); return [[x + this.off(n) + .5, y + .5]]; }); },
  /** Les lettres en vrac sont une de moins que le mot : on les centre dessous. */
  off: n => (Math.max(n, 5) - Math.max(n - 1, 5)) * .55,
  down(v, x, y) { const { q, s, g } = v, n = q.w.length, f = this.off(n); for (let j = 0; j < n - 1; j++) { const [X, Y] = slot(n - 1, j, 1); if (x > X + f && x < X + f + 1.05 && y > Y - .2 && y < Y + 1.3 && !s.l.includes(j)) { s.l.push(j); s.t[j] = v.T; g.note(s.l.length + 1, { vol: .55 }); g.buzz('click'); if (s.l.length === n - 1 && !this.done(v)) { s.no = v.T; for (const i of s.l) s.t[i] = v.T + .35; s.l = []; v.oops(900); } return; } } for (let j = 0; j < s.l.length; j++) { const [X, Y] = slot(n, j + 1, 0); if (x > X && x < X + 1.05 && y > Y - .2 && y < Y + 1.3) { s.l.splice(j).forEach(i => { s.t[i] = v.T; }); g.sfx('tap', { rate: .8 }); return; } } },
  play(c, q, s, v) { const n = q.w.length, f = this.off(n), sh = v.k(s.no, .5), wob = sh < 1 ? Math.sin(sh * 22) * (1 - sh) * 1.6 : 0; for (let i = 0; i < n; i++) { const [x, y] = slot(n, i, 0); box(c, x * 10 + wob, y * 10, 10, 10, 2, i ? T.cell : COL[v.col]); if (!i) text(c, q.w[0], x * 10 + 5 + wob, y * 10 + 5.4, 6.2, inkOn(v.col), { w: 800 }); } q.o.forEach((k, j) => { const a = slot(n - 1, j, 1), i = s.l.indexOf(j); a[0] += f; if (i >= 0) box(c, a[0] * 10 + 2, a[1] * 10 + 2, 6, 6, 1.6, T.cell); }); q.o.forEach((k, j) => { const a = slot(n - 1, j, 1), i = s.l.indexOf(j); a[0] += f; const b = i >= 0 ? slot(n, i + 1, 0) : a, was = i >= 0 ? a : a, e = ease.out(v.k(s.t[j], .16)), x = lerp(was[0], b[0], e) * 10, y = lerp(was[1], b[1], e) * 10 - Math.sin(e * Math.PI) * 2, ok = i >= 0 && v.won; box(c, x, y + .7, 10, 10, 2, T.line); box(c, x, y, 10, 10, 2, ok ? COL[v.col] : v.demo ? T.bg : T.panel); text(c, q.w[k], x + 5, y + 5.4, 6.2, ok ? inkOn(v.col) : T.ink, { w: 800 }); }); },
});

/* ---------- Le mot caché ---------- */
const EIGHT = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]], ray = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(Math.abs(dx), Math.abs(dy)); if (!n) return [a]; const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), X = Math.round(Math.cos(k * Math.PI / 4)), Y = Math.round(Math.sin(k * Math.PI / 4)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + X * i, a[1] + Y * i]); };
export const motcache = casse({
  id: 'motcache', name: 'Le mot caché', cat: 'culture', rule: 'Un mot est caché dans la grille. Trouve-le et raye-le du doigt.', slow: 11, fast: 4.5, goal: 12, title: q => q.w, max: 52, seed: 4,
  how: 'Le mot à trouver est écrit en haut. Dans la grille, il va vers la droite ou vers le bas, puis en diagonale, puis à l\'envers. Glisse de la première à la dernière lettre.',
  art: [4.5, 12, 19.5].map(x => O(x, 5, 2, 'G') + O(x, 19, 2, 'G')).join('') + L('M5 12H19', 'R', 6.5) + O(5, 12, 1.8, 'P') + O(12, 12, 1.8, 'P') + O(19, 12, 1.8, 'P'),
  make(r, i) { const n = i < 3 ? 6 : i < 7 ? 7 : 8, ws = WORDS.filter(w => w.length <= Math.min(n, 6) && w !== [...w].reverse().join('')); const w = r.sac(ws, n); for (; ;) { const [dx, dy] = EIGHT[r.int(i < 3 ? 2 : i < 7 ? 4 : 8)], x = r.int(n), y = r.int(n), z = w.length - 1; if (!inside(x + dx * z, y + dy * z, n)) continue; const near = w + w + 'AEIRSTNLOU', g = Array.from({ length: n * n }, () => near[r.int(near.length)]), l = [...w].map((h, k) => [x + dx * k, y + dy * k]); l.forEach(([X, Y], k) => { g[Y * n + X] = w[k]; }); let m = 0; for (let j = 0; j < n * n; j++) for (const [X, Y] of EIGHT) if ([...w].every((h, k) => { const a = j % n + X * k, b = (j / n | 0) + Y * k; return inside(a, b, n) && g[b * n + a] === h; })) m++; if (m === 1) return { n, w, g, l }; } },
  start: () => ({ a: null, b: null, ok: null }), size: q => [q.n, q.n], done: v => !!v.s.ok, solve: q => [[q.l[0], q.l.at(-1)].map(([x, y]) => [x + .5, y + .5])],
  down(v, x, y) { if (!inside(x, y, v.q.n)) return; v.s.a = v.s.b = [x | 0, y | 0]; v.g.sfx('pick', { vol: .5 }); v.g.buzz('tick'); }, move(v, x, y) { const { s, q } = v; if (!s.a) return; const b = [clamp(x, 0, q.n - .01) | 0, clamp(y, 0, q.n - .01) | 0]; if (b[0] === s.b[0] && b[1] === s.b[1]) return; s.b = b; v.g.sfx('tick', { vol: .5 }); v.g.buzz('tick'); },
  up(v) { const { s, q } = v; if (!s.a) return; const l = ray(s.a, s.b).filter(([x, y]) => inside(x, y, q.n)), w = l.map(([x, y]) => q.g[y * q.n + x]).join(''); s.a = null; if (w === q.w || w === [...q.w].reverse().join('')) s.ok = l; else if (l.length > 1) v.oops(700); },
  play(c, q, s, v) { const n = q.n, l = s.ok ?? (s.a ? ray(s.a, s.b).filter(([x, y]) => inside(x, y, n)) : null); box(c, -.8, -.8, n * 10 + 1.6, n * 10 + 1.6, 2.4, T.panel); if (l) path(c, [l[0], l.at(-1)].map(([x, y]) => [x * 10 + 5, y * 10 + 5]), s.ok ? COL[v.col] : T.line, 8); q.g.forEach((h, i) => { const [x, y] = mid(i, n), on = s.ok?.some(([a, b]) => b * n + a === i); text(c, h, x, y + .4, 5.6, on ? inkOn(v.col) : T.ink, { w: 700 }); }); },
});

/* ---------- L'encre ---------- */
const NAMES = [[1, 'ROUGE'], [2, 'BLEU'], [3, 'JAUNE'], [6, 'VIOLET'], [7, 'ORANGE']];
export const encre = {
  id: 'encre', name: 'L\'encre', cat: 'oeil', rule: 'Un mot de couleur, écrit dans une autre couleur. Laquelle est l\'encre ?', secs: 60,
  how: 'Le mot dit bleu, mais il est écrit en rouge : touche le bloc rouge. Et de temps en temps, la consigne s\'inverse : il faut alors obéir au mot.',
  art: Q(2, 14, 8, 'R') + Q(14, 14, 8, 'B') + '<text x="12" y="10" font-size="9.5" font-weight="800" text-anchor="middle" fill="#C5402D" font-family="Lexend,sans-serif">BLEU</text>',
  demo: [3.6, (c, t) => { const [w, h, k] = t < 1.8 ? ['BLEU', 1, 0] : ['JAUNE', 2, 1], u = t % 1.8; text(c, w, 50, 32, Math.max(1, 22 * Math.min(1, u * 6)), COL[h], { w: 800 }); [1, 2, 3].forEach((e, i) => { const on = i === k && u > 1.1; box(c, 9 + i * 29, 62, 24, 24, 5, on ? T.ink : T.cell); bk(c, 14.5 + i * 29, 67.5, 13, e); }); if (u > .4 && u < 1.5) tip(c, 21 + k * 29, 75, k01(u, .9, 1.1)); }],
  client: g => new Encre(g), bot: paced(1.8, 2.3, 1.05, { miss: .12 }),
};
class Encre extends Choice {
  constructor(g) { super(g, (r, i) => { const o = r.shuffle([...NAMES.keys()]).slice(0, 4), a = r.int(4), b = (a + 1 + r.int(3)) % 4, word = i > 7 && r() < .35; return { o, w: o[b], h: o[a], word, k: word ? b : a }; }, { goal: 40, wait: 160, stun: 1200 }); }
  lab(i) { const h = NAMES[this.q.o[i]][0]; return c => bk(c, -17, -17, 34, h); }
  ask(c, A, k) { const q = this.q, x = A.x + A.w / 2, y = A.y + A.h / 2; text(c, q.word ? 'Obéis au mot' : 'La couleur de l\'encre', x, y - Math.min(92, A.h * .36), 21, q.word ? COL[1] : T.sub, { w: 700, max: A.w }); text(c, NAMES[q.w][1], x, y, Math.min(74, A.w * .19, A.h * .4) * (.8 + .2 * k), COL[NAMES[q.h][0]], { w: 800 }); }
}
export const TETES = [encre, labyrinthe, liens, tuyaux, tubes, bouchon, chemin, glissade, lumieres, inondation, taquin, logigramme, lettres, motcache];
