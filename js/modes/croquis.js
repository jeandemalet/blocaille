import { MODELES } from '../core/modeles.js';
import { T, COL, SLOT, text, block, onColor } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, deck } from '../core/util.js';
import { chord } from '../core/audio.js';
import { l as L } from '../core/art.js';
import { box, dot } from '../core/mini.js';
import { DESSINS } from '../core/paroles.js';

/* ---------- Croquis ----------
 * Chacun son tour dessine un mot, les autres le reconnaissent parmi six. Un robot, ou l'arbitre quand on est seul, suit un modèle. */
const LEN = 24, SHOW = 3.4, FIN = 6, INKS = [0, 1, 7, 3, 5, 2, 6], WORDS = [
  'Chat,Chien,Poisson,Oiseau,Escargot,Serpent,Tortue,Éléphant,Girafe,Lapin,Papillon,Araignée,Canard,Crabe,Baleine,Souris,Mouton,Cochon,Hérisson,Pieuvre,Abeille,Crocodile',
  'Pomme,Banane,Cerise,Carotte,Glace,Pizza,Gâteau,Œuf,Fromage,Poire,Raisin,Champignon,Burger,Sucette,Croissant,Citron,Ananas,Pastèque,Frites,Crêpe',
  'Maison,Lit,Chaise,Table,Lampe,Porte,Fenêtre,Télévision,Clé,Échelle,Horloge,Baignoire,Canapé,Bougie,Escalier,Balai',
  'Parapluie,Lunettes,Ciseaux,Chapeau,Chaussure,Livre,Crayon,Téléphone,Guitare,Marteau,Ballon,Valise,Couronne,Épée,Cadeau,Ampoule,Enveloppe,Tambour,Loupe,Chaussette',
  'Arbre,Fleur,Soleil,Lune,Étoile,Nuage,Pluie,Montagne,Volcan,Île,Feu,Cactus,Arc-en-ciel,Éclair,Feuille,Sapin',
  'Voiture,Vélo,Bateau,Avion,Fusée,Train,Camion,Tracteur,Hélicoptère,Montgolfière,Trottinette,Bus,Sous-marin,Parachute',
  'Fantôme,Robot,Bonhomme de neige,Sirène,Pirate,Roi,Clown,Vampire,Bébé,Extraterrestre,Squelette,Ange',
  'Œil,Main,Dent,Pied,Oreille,Nez,Os,Cœur,Moustache,Bouche',
  'Château,Phare,Pont,Igloo,Tente,Moulin,Pyramide,Église,Tour Eiffel,École,Feu rouge,Balançoire',
].map((l, i) => [...l.split(','), ...DESSINS[i].split(',')]);
const ALL = WORDS.flat(), AT = new Map(ALL.map((w, i) => [w, i])), HOME = WORDS.flatMap((l, k) => l.map(() => k));
/** Modèles : une couleur, puis des points, un ovale @x y rx ry [de à], ou une spirale &x y r tours. */
const PLAN = {
  Maison: '0 22 48 22 86 78 86 78 48|1 12 52 50 18 88 52 12 52|7 42 86 42 62 58 62 58 86|5 28 56 38 56 38 66 28 66 28 56', Soleil: '3 @50 50 18 18|3 50 24 50 10|3 68 32 78 22|3 76 50 90 50|3 68 68 78 78|3 50 76 50 90|3 32 68 22 78|3 24 50 10 50|3 32 32 22 22',
  Arbre: '7 44 90 45 60|7 56 90 55 60|0 @50 38 28 24|0 40 90 60 90', Fleur: '3 @50 34 8 8|1 @50 18 9 9|1 @66 30 9 9|1 @60 48 9 9|1 @40 48 9 9|1 @34 30 9 9|0 50 58 50 92|0 50 78 64 68|0 50 82 36 72', Poisson: '2 @46 50 28 17|2 72 50 90 34 90 66 72 50|0 @32 46 2.500 2.500|2 48 44 56 50 48 56',
  Escargot: '7 &56 48 24 2.600|0 12 78 80 78 84 72 70 66|0 24 78 22 54 14 44|0 24 60 30 44|0 12 78 14 60 22 54', Nuage: '2 @32 56 14 13 90 290|2 @48 42 17 16 190 340|2 @68 54 15 14 250 450|2 32 69 68 68', Étoile: '3 50 12 61 40 90 41 67 59 76 88 50 71 24 88 33 59 10 41 39 40 50 12',
  Lunettes: '0 @28 52 16 14|0 @72 52 16 14|0 44 50 50 46 56 50|0 12 48 4 40|0 88 48 96 40', Parapluie: '1 @50 48 36 32 180 360|1 14 48 26 42 38 48 50 42 62 48 74 42 86 48|0 50 46 50 82 46 90 38 88 36 82', Glace: '7 32 46 50 92 68 46 32 46|4 @50 34 19 17 170 370|7 40 48 56 74|7 60 48 44 74|1 @50 14 4 4',
  Voiture: '1 8 66 8 52 26 48 36 32 64 32 76 48 92 52 92 66 8 66|0 @28 68 9 9|0 @72 68 9 9|2 38 36 38 48 62 48 62 36', Bateau: '7 12 64 88 64 74 84 26 84 12 64|0 50 64 50 14|2 54 18 54 56 82 56 54 18|1 46 26 46 56 24 56 46 26|2 6 92 20 88 34 92 48 88 62 92 76 88 90 92', Pomme: '1 @50 56 28 28 -70 250|1 40 30 50 36 60 30|7 50 34 54 16|0 54 24 68 14 72 24 56 28',
  'Bonhomme de neige': '0 @50 72 22 20|0 @50 36 15 15|7 50 36 64 40 50 41|0 @44 32 1.600 1.600|0 @56 32 1.600 1.600|0 34 22 66 22|0 40 22 40 6 60 6 60 22|1 36 50 64 50', Échelle: '7 36 8 32 94|7 64 8 68 94|7 35 22 65 22|7 35 38 66 38|7 34 54 66 54|7 33 70 67 70|7 33 86 68 86', Fantôme: '0 26 88 26 44|0 @50 42 24 28 180 360|0 74 44 74 88 66 80 58 88 50 80 42 88 34 80 26 88|0 @42 42 3 5|0 @58 42 3 5|0 @50 58 4 5',
  Horloge: '0 @50 50 36 36|1 50 50 50 26|1 50 50 66 58|0 50 14 50 20|0 86 50 80 50|0 50 86 50 80|0 14 50 20 50', Montgolfière: '1 @50 36 28 28 140 400|1 28 54 42 74|1 72 54 58 74|7 42 78 58 78 56 90 44 90 42 78|3 @50 36 11 28', Lune: '3 @46 50 34 36 50 310|3 68 22 52 36 50 52 54 66 68 78', Montagne: '0 6 86 36 26 58 68|0 48 50 66 34 94 86 6 86|2 27 44 34 50 38 42 46 48',
  Cactus: '0 42 90 42 24|0 @50 24 8 10 180 360|0 58 24 58 90|0 42 62 26 62 26 42|0 58 52 74 52 74 34|7 32 90 68 90|1 @50 12 3 3', Fusée: '0 38 70 38 36 50 10 62 36 62 70 38 70|2 @50 42 6 6|1 38 54 26 74 38 70|1 62 54 74 74 62 70|7 42 74 50 94 58 74', Clé: '3 @26 50 15 15|3 @26 50 6 6|3 41 50 90 50|3 76 50 76 62|3 86 50 86 64', Sucette: '1 &50 34 23 2.500|0 50 57 50 94',
  Champignon: '1 @50 46 36 30 180 360|1 14 46 86 46|0 40 48 38 84 62 84 60 48|0 @36 32 4 4|0 @56 28 5 5|0 @70 38 3.500 3.500', Bougie: '0 38 40 38 90 62 90 62 40 38 40|0 50 40 50 32|7 50 32 43 22 50 8 57 22 50 32|0 26 90 74 90', Igloo: '2 @50 80 38 48 180 360|2 12 80 88 80|2 @50 80 11 18 180 360|2 18 58 82 58|2 34 38 66 38|2 50 32 50 38|2 34 58 34 38|2 66 58 66 38', Œil: '0 8 50 28 32 50 26 72 32 92 50 72 68 50 74 28 68 8 50|2 @50 50 16 16|0 @50 50 6 6|0 26 28 20 18|0 50 22 50 10|0 74 28 80 18',
  Télévision: '0 12 32 88 32 88 84 12 84 12 32|2 20 40 70 40 70 76 20 76 20 40|0 50 32 34 10|0 50 32 66 10|1 @79 48 3 3|1 @79 60 3 3', Serpent: '0 12 80 26 88 40 78 34 62 46 52 62 60 74 52 66 36 74 24 84 26|0 @82 22 1.500 1.500|1 84 26 94 24|1 94 24 98 20|1 94 24 98 28', Crayon: '3 26 62 66 22 80 36 40 76 26 62|7 26 62 16 86 40 76|0 21 74 16 86 28 81|1 66 22 74 14 88 28 80 36',
  Cadeau: '2 16 44 84 44 84 88 16 88 16 44|2 12 32 88 32 88 44 12 44 12 32|1 50 32 50 88|1 50 32 34 14 28 26 50 32|1 50 32 66 14 72 26 50 32', Pluie: '0 @34 36 13 12 90 290|0 @50 26 16 14 190 340|0 @68 34 14 13 250 450|0 34 48 68 47|2 34 58 28 74|2 50 58 44 74|2 66 58 60 74|2 42 78 36 92|2 58 78 52 92', Chat: '0 @50 54 28 25|0 27 40 26 14 42 30|0 73 40 74 14 58 30|0 @40 48 2.500 4|0 @60 48 2.500 4|4 46 58 54 58 50 62 46 58|0 34 60 12 56|0 34 65 13 70|0 66 60 88 56|0 66 65 87 70|0 50 62 44 68|0 50 62 56 68',
  Sapin: '0 50 8 30 34 42 34 22 58 38 58 14 82 86 82 62 58 78 58 58 34 70 34 50 8|7 44 82 44 94 56 94 56 82', Ampoule: '3 @50 38 25 26 125 415|3 36 60 40 72 60 72 64 60|0 40 78 60 78|0 41 84 59 84|0 45 90 55 90|7 42 44 46 36 50 44 54 36 58 44', Papillon: '6 @32 34 18 18|6 @68 34 18 18|4 @35 66 14 15|4 @65 66 14 15|0 50 22 50 82|0 50 22 40 8|0 50 22 60 8', Pizza: '7 50 90 16 22 84 22 50 90|3 14 22 @50 26 36 14 200 340|1 @42 36 5 5|1 @60 38 5 5|1 @50 58 5 5',
  ...MODELES,
};
/** Les traits d'un modèle, en points serrés de 0 à 200. */
const trace = w => PLAN[w].split('|').map(s => {
  const m = s.split(' '), col = +m.shift(), P = []; if (m.some(e => e[0] === '@')) { while (m[0][0] !== '@') m.shift(); const [cx, cy, rx, ry, a = 0, b = 360] = m.join(' ').slice(1).split(' ').map(Number), n = Math.max(8, Math.round((rx + ry) * Math.abs(b - a) / 360 * 1.2)); for (let i = 0; i <= n; i++) { const q = (a + (b - a) * i / n) * Math.PI / 180; P.push([cx + Math.cos(q) * rx, cy + Math.sin(q) * ry]); } }
  else if (m[0][0] === '&') { const [cx, cy, r, k] = m.join(' ').slice(1).split(' ').map(Number); for (let i = 0; i <= 60; i++) { const q = i / 60; P.push([cx + Math.cos(q * k * 6.283) * r * q, cy + Math.sin(q * k * 6.283) * r * q]); } }
  else { const v = m.map(Number); for (let i = 0; i < v.length; i += 2) { const a = P.at(-1), b = [v[i], v[i + 1]]; if (a) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let j = 1; j < n; j++) P.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); } P.push(b); } } return { col, p: P.map(([x, y]) => [Math.round(x * 2), Math.round(y * 2)]) };
});
/** Le premier mot de la pioche qui convient. */
const take = (bag, pool) => { const ok = new Set(pool); for (let i = bag.length - 1; i >= 0; i--) if (ok.has(bag[i])) return bag.splice(i, 1)[0]; return pool[0]; };
const answer = (seed, n) => rng(mix(seed, 12100 + n)).int(6), turnsOf = n => n < 2 ? 5 : n < 4 ? n * 2 : n;
export { take, ALL, WORDS, HOME, AT, PLAN, trace, show };
export const croquis = {
  id: 'croquis', name: 'Croquis', cat: 'oeil', secs: 0, rounds: true, referee: true, trio: true, rule: 'L\'un dessine, les autres cherchent le mot. Un seul essai.',
  how: 'Chacun dessine à son tour, vingt-quatre secondes. Les autres choisissent parmi six mots, et n\'ont droit qu\'à un essai. Le premier qui trouve marque trois points, le deuxième deux, les suivants un. Celui qui dessine marque à chaque fois qu\'on le comprend.',
  art: L('M3 2.500H21V21.500H3Z', 'G', 2) + L('M5.500 16C7 7 11 6 11 11S8 16 12 13S16 8 18 11', 'R', 2.4) + L('M13 21L20 14', 'B', 3.4),
  server(s) {
    const robot = new Set(), ids = s.ids, N = turnsOf(ids.length), order = s.rng.shuffle([...ids]), used = new Set(), bag = deck(s.seed, ALL.length, 12); let n = -1, who = null, a = 0, stop = 0, open = false, said = {}, got = 0, plan = null, step = 0, from = 0;
    const next = () => {
      n++; if (n >= N || !s.alive().length) { s.all({ fin: 1 }); s.after(FIN, () => s.end(.6)); return; } const live = s.alive(); who = ids.length < 2 ? -1 : order[n % order.length]; if (who >= 0 && !live.includes(who)) { if (live.length < 2) { n = N - 1; next(); return; } who = live[n % live.length]; }
      const auto = who < 0 || robot.has(who), pool = (auto ? Object.keys(PLAN) : ALL).map(w => AT.get(w)).filter(i => !used.has(i)), w = take(bag, pool), same = s.rng.shuffle(WORDS[HOME[w]].map(e => AT.get(e)).filter(i => i !== w)).slice(0, 3), rest = s.rng.shuffle(ALL.map((_, i) => i).filter(i => HOME[i] !== HOME[w])).slice(0, 2), l = s.rng.shuffle([...same, ...rest]); used.add(w); a = answer(s.seed, n); l.splice(a, 0, w); from = s.now() + 900; stop = from + LEN * 1000; said = {}; got = 0; open = true; step = 0; plan = auto ? trace(ALL[w]) : null; s.all({ n, d: who, w: l, t0: Math.round(from) }); if (who >= 0) s.to(who, { a });
    };
    const close = () => { open = false; s.all({ z: a }); s.after(SHOW, next); };
    return {
      lost(i) { if (open && (i === who || s.alive().filter(e => e !== who).every(e => said[e]))) close(); },
      on(i, d) {
        if (d.b) { robot.add(i); return; } if (!open) return; if (i === who) { if (d.s || d.u !== undefined) s.all(d); return; } if (d.g === undefined || said[i] || s.now() < from) return; const ok = d.g === a; said[i] = 1; if (ok) { got++; s.add(i, Math.max(1, 4 - got)); if (who >= 0) s.add(who, ids.length < 4 ? 2 : 1); } s.all({ r: [i, ok ? got : 0] }); if (s.alive().every(e => e === who || said[e])) { open = false; s.after(.7, close); }
      },
      tick() {
        if (n < 0) { next(); return; } const now = s.now(); if (open && now > stop) { close(); return; } if (!plan || !open || now < from) return; const L = plan.reduce((q, e) => q + e.p.length + 4, 0), at = Math.min(L, (now - from) / 1000 * L / 13); if (at - step < 2 && at < L) return; let k = 0; plan.forEach((e, j) => { const i0 = clamp(Math.floor(step - k), 0, e.p.length), i1 = clamp(Math.floor(at - k), 0, e.p.length); if (i1 > i0) s.all({ s: [j, e.col, i0, ...e.p.slice(i0, i1).flat()] }); k += e.p.length + 4; }); step = at; if (at >= L) plan = null;
      },
    };
  },
  client: g => new Sketch(g),
  bot(b) { let at = 1e9, pick = 0; b.send({ b: 1 }); return { on(_, d) { if (d.w && d.d !== b.id) { const a = answer(b.seed, d.n), ok = b.rng() < .42 + b.level * .45; at = (d.t0 - b.at) / 1000 + 5 + b.rng() * 11 + (1 - b.level) * 5; pick = ok ? a : (a + 1 + b.rng.int(5)) % 6; } if (d.z !== undefined) at = 1e9; }, tick(t) { if (t > at) { at = 1e9; b.send({ g: pick }); } } }; },
};
/** Un dessin : ses traits, dans un carré de côté z. */
function show(c, S, x, y, z, w = .026) { c.lineCap = c.lineJoin = 'round'; for (const e of S.values()) { const p = e.p; if (!p?.length) continue; const k = z / 200; c.strokeStyle = c.fillStyle = e.col ? COL[e.col] : T.ink; c.lineWidth = z * w; if (p.length < 2) { dot(c, x + p[0][0] * k, y + p[0][1] * k, z * w / 2, c.fillStyle); continue; } c.beginPath(); c.moveTo(x + p[0][0] * k, y + p[0][1] * k); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(x + p[i][0] * k, y + p[i][1] * k, x + (p[i][0] + p[i + 1][0]) / 2 * k, y + (p[i][1] + p[i + 1][1]) / 2 * k); const q = p.at(-1); c.lineTo(x + q[0] * k, y + q[1] * k); c.stroke(); } }
class Sketch {
  constructor(g) { this.g = g; this.S = new Map(); this.n = -1; this.w = []; this.said = {}; this.book = []; this.col = 0; this.id = 0; this.sent = 0; }
  on(_, d) {
    const g = this.g, now = performance.now();
    if (d.w) { this.S = new Map(); this.book.push({ S: this.S, d: d.d, n: d.n }); this.n = d.n; this.d = d.d; this.w = d.w; this.t0 = d.t0; this.z = undefined; this.a = undefined; this.said = {}; this.mine = null; this.id = 0; this.cur = null; this.col = 0; this.born = now; g.sfx('join', { vol: .5 }); if (this.d === g.id) g.buzz('twice'); }
    if (d.a !== undefined) this.a = d.a; if (d.s) { const [id, col, at, ...v] = d.s, e = this.S.get(id) ?? { col, p: [] }; for (let i = 0; i < v.length; i += 2) e.p[at + i / 2] = [v[i], v[i + 1]]; for (let i = 0; i < e.p.length; i++) e.p[i] ??= e.p[i - 1] ?? [100, 100]; this.S.set(id, e); } if (d.u !== undefined) this.S.delete(d.u);
    if (d.r) { const [id, k] = d.r; this.said[id] = { k, t: now }; if (id === g.id) { if (k) { chord(4, 5, .8); g.buzz('heavy'); g.gain(Math.max(1, 4 - k), g.W / 2, this.y + this.q * .4, { size: 40 }); } else { g.sfx('bad'); g.buzz('fall'); g.fx.shake(8); } } else if (k) { g.sfx('pop', { vol: .5 }); if (this.d === g.id) { g.buzz('click'); g.note(k * 2, { vol: .7 }); } } else g.sfx('tap', { vol: .3, rate: .6 }); }
    if (d.z !== undefined) { this.z = d.z; this.zt = now; this.cur = null; const e = this.book.at(-1); if (e) e.w = this.w[d.z]; g.sfx('done', { vol: .4 }); } if (d.fin) { this.fin = now; g.sfx('win', { vol: .4 }); }
  }
  get draws() { return this.d === this.g.id; }
  get able() { return this.g.plays && this.z === undefined && this.n >= 0 && this.g.now() >= this.t0; }
  layout() {
    const A = this.g.area, land = this.g.land, X = A.x ?? 0; if (land) { this.q = Math.min(A.h - 42, A.w * .56); this.x = X + 10; this.y = A.y + 36; this.X = this.x + this.q + 16; this.Y = this.y; this.wd = X + A.w - this.X - 10; this.bh = Math.min(48, (A.h - 40) / 6 - 6); this.cols = 1; } else { const bh = clamp((A.h - A.w - 60) / 3 - 8, 40, 56); this.bh = bh; this.cols = 2; this.q = Math.min(A.w - 24, A.h - 3 * (bh + 8) - 52); this.x = X + (A.w - this.q) / 2; this.y = A.y + 40; this.X = X + 12; this.wd = A.w - 24; this.Y = this.y + this.q + 14; }
  }
  btn(i) { const w = (this.wd - (this.cols - 1) * 8) / this.cols; return [this.X + (i % this.cols) * (w + 8), this.Y + (i / this.cols | 0) * (this.bh + 8), w, this.bh]; }
  /** Les encres, puis la gomme du dernier trait. */
  ink(i) { const n = INKS.length + 1; if (this.cols === 1) return [this.X + 24 + (i % 2) * 58, this.Y + 60 + (i / 2 | 0) * 54]; return [this.X + (i + .5) * this.wd / n, this.Y + 34]; }
  pt(p) { return [clamp(Math.round((p.x - this.x) / this.q * 200), 2, 198), clamp(Math.round((p.y - this.y) / this.q * 200), 2, 198)]; }
  down(p) {
    const g = this.g; if (!this.able) return; if (!this.draws) { if (this.mine !== null) return; for (let i = 0; i < 6; i++) { const [x, y, w, h] = this.btn(i); if (p.x > x && p.x < x + w && p.y > y && p.y < y + h) { this.mine = i; g.send({ g: i }); g.sfx('pick'); g.buzz('click'); return; } } return; }
    for (let i = 0; i <= INKS.length; i++) { const [x, y] = this.ink(i); if (Math.hypot(p.x - x, p.y - y) < 25) { if (i === INKS.length) { const l = [...this.S.keys()].at(-1); if (l !== undefined) { this.S.delete(l); g.send({ u: l }); g.sfx('swish', { vol: .4 }); g.buzz('click'); } } else { this.col = INKS[i]; g.sfx('tap', { vol: .5 }); g.buzz('tick'); } return; } }
    if (this.cur || p.x < this.x - 12 || p.x > this.x + this.q + 12 || p.y < this.y - 12 || p.y > this.y + this.q + 12) return; const e = { col: this.col, p: [this.pt(p)] }; this.S.set(this.id, e); this.cur = { id: this.id++, e, pid: p.id, at: 0 };
  }
  move(p) { const k = this.cur; if (!k || k.pid !== p.id || !this.able) return; const v = this.pt(p), l = k.e.p.at(-1); if (Math.hypot(v[0] - l[0], v[1] - l[1]) < 2.5) return; k.e.p.push(v); if (performance.now() - this.sent > 70) this.flush(); }
  up(p) { if (this.cur?.pid !== p.id) return; this.flush(); this.cur = null; }
  cancel() { if (this.cur) this.flush(); this.cur = null; }
  flush() { const k = this.cur, l = k.e.p.slice(k.at); if (!l.length) return; this.sent = performance.now(); this.g.send({ s: [k.id, k.e.col, k.at, ...l.flat()] }); k.at = k.e.p.length; }
  draw(c, dt, t) {
    const g = this.g, { x, y, q } = this, now = performance.now(), mid = x + q / 2; if (this.n < 0) return; if (this.fin) { this.wall(c, now); return; } const u = clamp((g.now() - this.t0) / 1000 / LEN, 0, 1), over = this.z !== undefined, me = this.draws && g.plays, k = ease.back(clamp((now - this.born) / 320, 0, 1));
    const title = over ? ALL[this.w[this.z]] : me ? this.a === undefined ? '' : ALL[this.w[this.a]] : this.d < 0 ? 'Qu\'est-ce que c\'est ?' : g.name(this.d) + ' dessine'; text(c, title, mid, y - 20, over || me ? 25 : 18, over || me ? T.ink : this.d < 0 ? T.sub : g.color(this.d), { w: 800, max: q - 90 });
    box(c, x + q * (1 - k) / 2, y + q * (1 - k) / 2, q * k, q * k, 16, T.panel); c.save(); c.beginPath(); c.roundRect(x, y, q, q, 16); c.clip(); show(c, this.S, x, y, q); if (!over) { c.fillStyle = u > .75 ? COL[1] : g.color(this.d < 0 ? g.id : this.d); c.fillRect(x, y + q - 6, q * (1 - u), 6); } c.restore();
    // Qui a répondu : un bloc par joueur, dans le coin
    const l = g.ids.filter(i => i !== this.d && (i !== g.id || g.ids.length > 1) && !g.outs.includes(i)); l.forEach((id, i) => { const e = this.said[id], z = 20, X = x + 12 + i * 27, b = e ? Math.sin(clamp((now - e.t) / 260, 0, 1) * Math.PI) * 5 : 0; c.globalAlpha = e ? 1 : .3; block(c, X, y + 11 - b, z, SLOT[id]); c.globalAlpha = 1; if (e) this.sign(c, X + z / 2, y + 11 + z / 2 - b, e.k, onColor(id)); });
    if (me && !over) { INKS.forEach((v, i) => { const [X, Y] = this.ink(i), on = v === this.col; if (on) dot(c, X, Y, 20, T.line); dot(c, X, Y, on ? 14 : 12, v ? COL[v] : T.ink); }); const [X, Y] = this.ink(INKS.length); c.strokeStyle = this.S.size ? T.ink : T.line; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.arc(X + 1, Y + 2, 8, -2.6, 2.2); c.stroke(); c.beginPath(); c.moveTo(X - 11, Y - 9); c.lineTo(X - 6.5, Y - 2); c.lineTo(X + 1, Y - 5.500); c.stroke(); if (this.S.size === 0 && u < .3) text(c, 'Dessine ici', mid, y + q / 2, 18, T.sub, { w: 700 }); return; }
    if (this.draws && g.plays && !over) return; for (let i = 0; i < 6; i++) { const [X, Y, w, h] = this.btn(i), right = over && i === this.z, mine = this.mine === i, bad = mine && (this.said[g.id]?.k === 0), dim = over ? !right && !mine : this.mine !== null && !mine, z = ease.back(clamp((now - this.born - 120 - i * 45) / 260, 0, 1)); if (z < .05) continue; c.globalAlpha = dim ? .35 : 1; const bg = right ? T.ink : mine ? bad ? COL[1] : g.color(g.id) : T.cell; box(c, X + w * (1 - z) / 2, Y + h * (1 - z) / 2, w * z, h * z, 12, bg); text(c, ALL[this.w[i]], X + w / 2, Y + h / 2 + 1, 17 * z, right ? T.bg : mine ? bad ? '#fff' : onColor(g.id) : T.ink, { w: 700, max: w - 16 }); c.globalAlpha = 1; }
  }
  sign(c, x, y, k, col) { c.strokeStyle = col; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (k) { c.moveTo(x - 4.500, y + .5); c.lineTo(x - 1, y + 4); c.lineTo(x + 5, y - 3.500); } else { c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); } c.stroke(); }
  /** À la fin, tous les dessins au mur. */
  wall(c, now) { const g = this.g, A = g.area, X = A.x ?? 0, n = this.book.length; let cols = 1, z = 0; for (let k = 1; k <= n; k++) { const q = Math.min((A.w - 12) / k - 12, (A.h - 8) / Math.ceil(n / k) - 34); if (q > z) { z = q; cols = k; } } const rows = Math.ceil(n / cols), W = cols * (z + 12) - 12, H = rows * (z + 34); this.book.forEach((e, i) => { const k = ease.back(clamp((now - this.fin - i * 130) / 320, 0, 1)); if (k < .03) return; const last = (i / cols | 0) === rows - 1, m = last ? n - (rows - 1) * cols : cols, x = X + (A.w - W) / 2 + (i % cols) * (z + 12) + (cols - m) * (z + 12) / 2, y = A.y + (A.h - H) / 2 + (i / cols | 0) * (z + 34); c.save(); c.translate(x + z / 2, y + z / 2); c.scale(k, k); c.translate(-z / 2, -z / 2); box(c, 0, 0, z, z, 12, T.panel); show(c, e.S, 0, 0, z); text(c, e.w === undefined ? '' : ALL[e.w], z / 2, z + 14, 14, e.d < 0 ? T.ink : g.color(e.d), { w: 700, max: z }); c.restore(); }); }
}
{ const L = ['Escargot', 'Maison', 'Poisson'].map(trace); croquis.demo = [9, (c, t) => { const i = Math.min(2, t / 3 | 0), u = t % 3, S = L[i], n = S.reduce((q, e) => q + e.p.length, 0); let k = Math.min(1, u / 2.1) * n; const m = new Map(); S.forEach((e, j) => { const p = e.p.slice(0, Math.max(0, Math.floor(k))); k -= e.p.length; if (p.length) m.set(j, { col: e.col, p }); }); box(c, 8, 4, 84, 72, 8, T.panel); show(c, m, 16, 6, 68, .034); [0, 1].forEach(j => { const on = u > 2.2 && j === i % 2; box(c, 8 + j * 43, 81, 41, 14, 4, on ? COL[SLOT[1]] : T.cell); text(c, j === i % 2 ? ['Escargot', 'Maison', 'Poisson'][i] : ['Tortue', 'Château', 'Bateau'][i], 28.500 + j * 43, 88.500, 7, on ? '#fff' : T.ink, { w: 700 }); }); }]; }
