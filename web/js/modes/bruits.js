// Quel bruit ? Un téléphone fait un bruit, tout le monde écoute, le premier qui trouve marque.
// Une question sur deux joue un tour : au ralenti, trois bruits à retenir, deux à la fois, combien de fois…
import { T, COL, text } from '../core/theme.js';
import { clamp } from '../core/util.js';
import { bruit, play, hush } from '../core/audio.js';
import { box } from '../core/mini.js';
import { p as P, l as L } from '../core/art.js';
import { vif } from './vif.js';
import { lab } from './savoir.js';
import { Ear } from './airs.js';

/** Fichier | ce que c'est | famille | bruits trop proches pour être proposés ensemble. */
const ALL = `ours|Un ours|b|gros
lion|Un lion|b|gros
abeille|Une abeille|b|vol
mouche|Une mouche|b|vol
moustique|Un moustique|b|vol
chat|Un chat|b|
crache|Un chat en colère|b|
ronron|Un chat qui ronronne|b|ronfle
poule|Une poule|b|
corbeau|Un corbeau|b|
vache|Une vache|b|
chien2|Un chien|b|chien
chiot|Un chiot qui pleure|b|chien
ane|Un âne|b|
canard|Un canard|b|oie
oies|Des oies|b|oie
elephant|Un éléphant|b|
grenouille|Une grenouille|b|
chevre|Une chèvre|b|laine
mouton2|Un mouton|b|laine
cheval|Un cheval qui hennit|b|
trot|Un cheval au trot|b|
cochon|Un cochon|b|
loup|Un loup|b|
hibou|Un hibou|b|
coq|Un coq|b|
singe|Un singe|b|
perroquet|Un perroquet|b|
souris|Une souris|b|jouet
serpent|Un serpent à sonnette|b|cri
rougegorge|Un rouge-gorge|b|
grillons|Des grillons|b|cri
aspirateur|Un aspirateur|m|moteur
mixeur|Un mixeur|m|moteur
chasse|Une chasse d'eau|m|eau
robinet|Un robinet|m|eau
verser|De l'eau qu'on verse|m|eau
evier|Un évier qui se vide|m|eau
bouilloire|Une bouilloire qui siffle|m|siffle
grillepain|Un grille-pain|m|
microondes|Un micro-ondes|m|bip
cafe|Une machine à café|m|moteur
sonnette|Une sonnette|m|ding
telephone|Un téléphone|m|
vibreur|Un téléphone qui vibre|m|
porte|Une porte qui grince|m|grince
lit|Un lit qui grince|m|grince
poele|Une poêle sur le feu|m|crepite
couteau|Un couteau sur une planche|m|tape
oeuf|Un œuf qu'on casse|m|
cuillere|Une cuillère dans une tasse|m|verre
horloge|Une horloge|m|tic
cles|Des clés|m|
pomme|Une pomme qu'on croque|m|croque
chips|Un paquet de chips|m|croque
canette|Une canette qu'on ouvre|m|
bouchon|Une bouteille qu'on débouche|m|pop
trinquer|Deux verres qui trinquent|m|verre
tonnerre|Le tonnerre|r|gronde
sirene|Une sirène|r|
train|Un train qui passe|r|rail
metro|Un métro qui arrive|r|rail
klaxontrain|La corne d'un train|r|corne
bateau|La corne d'un bateau|r|corne
klaxon|Un klaxon de voiture|r|corne
helicoptere|Un hélicoptère|r|air
avion|Un avion|r|air
fusee|Une fusée qui décolle|r|air
moto|Une moto|r|route
moteur|Une voiture qui démarre|r|route
tracteur|Un tracteur|r|route
pneus|Des pneus qui crissent|r|
camion|Un camion qui recule|r|bip
marteaupiqueur|Un marteau-piqueur|r|
tronconneuse|Une tronçonneuse|r|route
tondeuse|Une tondeuse|r|route
vapeur|Une locomotive à vapeur|r|rail
vagues|Des vagues|r|eau
feu|Un feu de camp|r|crepite
pluie|La pluie sur un parapluie|r|crepite
skate|Une planche à roulettes|r|
velo|Une sonnette de vélo|r|ding
essuieglaces|Des essuie-glaces|r|
clignotant|Un clignotant|r|tic
arbre|Un arbre qui tombe|r|
ronfle|Quelqu'un qui ronfle|c|ronfle
eternue|Un éternuement|c|
hoquet|Un hoquet|c|
baille|Un bâillement|c|
tousse|Une toux|c|
rire|Un rire|c|
bebe|Un bébé qui pleure|c|
bisou|Un bisou|c|
rot|Un rot|c|
coeur|Un cœur qui bat|c|
cri|Un cri de peur|c|
bravo|Des applaudissements|c|
huees|Une foule qui hue|c|
arbitre|Un sifflet d'arbitre|c|siffle
sifflet|Quelqu'un qui siffle|c|siffle
dents|Des dents qui claquent|c|
essouffle|Quelqu'un d'essoufflé|c|
scie|Une scie|o|scie
clou|Un marteau sur un clou|o|tape
perceuse|Une perceuse|o|moteur
scotch|Du ruban adhésif|o|scratch
fermeture|Une fermeture éclair|o|scratch
velcro|Du scratch|o|scratch
papier|Une feuille qu'on déchire|o|scratch
ballon|Un ballon qui éclate|o|pop
verrecasse|Un verre qui se casse|o|verre
ciseaux|Des ciseaux|o|
crayon|Un crayon sur du papier|o|
caisse|Une caisse enregistreuse|o|
des|Des dés|o|
pingpong|Une partie de ping-pong|o|
flipper|Un flipper|o|
allumette|Une allumette|o|
gong|Un gong|o|
photo|Un appareil photo|o|
epees|Deux épées|o|
ascenseur|Un ascenseur|o|ding
fax|Un fax|o|bip
canardjouet|Un jouet qui couine|o|jouet`.split('\n').map(s => { const [f, name, fam, no] = s.split('|'); return { f, name, fam, no }; });
const PLAIN = 0, SLOW = 1, BACK = 2, FAST = 3, RANK = 4, MISS = 5, COUNT = 6, BOTH = 7, FX = ['Qu\'est-ce que c\'est ?', 'Au ralenti !', 'À l\'envers !', 'En accéléré !', '', 'Lequel n\'y était pas ?', 'Combien de fois ?', 'Deux bruits mêlés, trouve-en un'], RATE = [1, .62, 1, 1.75], BIT = 1.5, HEAR = 3 * BIT + .7, WHICH = ['premier', 'deuxième', 'dernier'];
const title = (q, t) => (q.fx === RANK || q.fx === MISS) && t < HEAR ? 'Trois bruits, retiens-les' : q.fx === RANK ? `Lequel était le ${WHICH[q.w]} ?` : FX[q.fx];
const make = (r, k) => { const a = r.sac(ALL, 0, 5), far = e => e !== a && (!a.no || e.no !== a.no), l = [], add = L => { for (const e of L) if (l.length < 3 && far(e) && l.every(o => o !== e && (!e.no || o.no !== e.no))) l.push(e); }; add(r.shuffle(ALL.filter(e => e.fam === a.fam)).slice(0, 5).filter((_, i) => i < 4)); if (l.length > 2 && r() < .5) l.pop(); add(r.shuffle([...ALL])); const fx = k > 1 && r() < .58 ? r.pick([SLOW, BACK, FAST, RANK, RANK, MISS, MISS, COUNT, BOTH, BOTH]) : PLAIN;
  if (fx === COUNT) { const n = 3 + r.int(4), b = Math.max(2, n - r.int(4)); return { f: a.f, fx, l: Array(n).fill(a.f), gap: r.range(.42, .75), o: [0, 1, 2, 3].map(i => String(b + i)), k: n - b }; }
  if (fx >= RANK) { const q4 = [a]; for (const e of r.shuffle([...ALL])) if (q4.length < 4 && q4.every(o => o !== e && o.fam + (o.no ?? '') !== e.fam + (e.no ?? '') && (!e.no || o.no !== e.no))) q4.push(e); const heard = r.shuffle(q4.slice(0, fx === BOTH ? 2 : 3)), o = r.shuffle([...q4]).map(e => e.name), w = r.int(3); return { f: heard[0].f, fx, w, l: heard.map(e => e.f), o, k: o.indexOf(fx === MISS ? q4[3].name : heard[fx === BOTH ? 0 : w].name), ...(fx === BOTH ? { k2: o.indexOf(heard[1].name) } : {}) }; }
  const o = r.shuffle([a, ...l]).map(e => e.name); return { f: a.f, o, k: o.indexOf(a.name), fx }; };
/** L'onde du bruit : une rangée de barres, celles déjà passées en couleur. */
const wave = (c, peaks, u, h, live, t) => { const n = 32, w = 92 / n; for (let i = 0; i < n; i++) { const v = peaks ? Math.max(peaks[i * 2] ?? 0, peaks[i * 2 + 1] ?? 0) : .16 + Math.sin(t * 5 + i * .5) * .08, on = live && i / n < u, near = live ? Math.max(0, 1 - Math.abs(i / n - u) * 9) : 0, H = Math.max(2.4, v * h * .86 * (1 + near * .16)); box(c, 4 + i * w + w * .17, h / 2 - H / 2, w * .66, H, w * .33, on ? COL[[1, 7, 3, 5, 2, 6][Math.floor(i / n * 6)]] : T.dark ? '#3A4250' : '#C9CFD8'); } };
class Bruit extends Ear {
  tune(q) { hush(); this.e = null; this.pk = null; this.lap = -1; return { len: 2.4, n: [], q }; }
  /** Les bruits à enchaîner ou à mêler : quand chacun part, et le dessin de l'ensemble. */
  plan(q) {
    const l = q.l.map(f => bruit(f)); if (l.some(e => !e)) return null; const step = q.fx === BOTH ? 0 : q.fx === COUNT ? q.gap : BIT, len = step ? step * (l.length - 1) + Math.min(l.at(-1).len, step + .3) : Math.max(...l.map(e => e.len)); this.s.n = l.map((e, i) => ({ e, at: i * step }));
    if (q.fx !== COUNT) this.pk = Array.from({ length: 64 }, (_, j) => { const u = j / 64 * len; return Math.max(...this.s.n.map(({ e, at }) => { const v = u - at; return v < 0 || step && v > step * .93 || v > e.len ? 0 : e.peaks[Math.min(63, Math.floor(v / e.len * 64))]; })); }); return { len };
  }
  hush() { hush(); this.lap = -1; }
  /** Le bruit repart à chaque tour, sur le seul téléphone qui joue. */
  ring(u, t) {
    const { q } = this.s; if (q.l) { if (!this.e) { this.e = this.plan(q); if (!this.e) return; this.s.len = this.e.len + .5; this.from = performance.now(); this.i = 0; return; } const S = this.s, lap = Math.floor(t / (S.len + 1.2)); if (lap !== this.lap) { this.lap = lap; this.i = 0; } while (this.i < S.n.length && S.n[this.i].at <= u) { const x = S.n[this.i++]; if (this.here && this.g.live() && lap < 5 && u - x.at < .3) play(x.e, 1, q.fx === BOTH ? .8 : 1, q.fx === BOTH); } return; }
    if (!this.e) { this.e = bruit(q.f, q.fx === 2); if (!this.e) return; this.s.len = this.e.len / RATE[q.fx] + .5; this.from = performance.now(); return; } const lap = Math.floor(t / (this.s.len + 1.2)); if (lap !== this.lap) { this.lap = lap; if (this.here && this.g.live() && lap < 6) play(this.e, RATE[q.fx]); } }
  close() { hush(); }
}
const G = {
  id: 'bruits', name: 'Quel bruit ?', cat: 'culture', wide: true, gap: 2.4, max: 26, secs: 100, slow: 7.5, fast: 2.4, n: q => q.o.length, good: (q, a) => a === q.k || a === q.k2, solve: (q, r) => q.k2 !== undefined && r() < .5 ? q.k2 : q.k, hold: q => q.fx === RANK || q.fx === MISS ? HEAR : .9, lab, make, size: lie => lie ? [100, 60] : [100, 56],
  rule: 'Écoute bien, et touche ce que tu entends avant les autres.', title, play: (c, q, t, v) => { const s = v.s, u = Math.max(0, (performance.now() - v.from) / 1000) % (s.len + 1.2) / Math.max(.1, s.len - .5); wave(c, q.l ? v.pk : v.e?.peaks, clamp(u, 0, 1), v.S.h, !!v.e, t); },
  how: 'Bêtes, cuisine, rue, corps, outils : plus de cent bruits. Un seul téléphone joue, celui de l\'hôte ; le haut-parleur en haut à droite allume ou coupe le tien. Une question sur deux joue un tour : au ralenti, à l\'envers, deux bruits mêlés, un bruit à compter, ou trois à retenir avant de savoir ce qu\'on te demande. Une erreur te bloque un instant.',
  art: P('M2 9H6.500L12.5 4V20L6.5 15H2Z', 'K') + L('M15.8 8.800A4.6 4.6 0 0 1 15.8 15.2', 'R', 2.2) + L('M18.3 6A8.6 8.6 0 0 1 18.3 18', 'Y', 2.2) + L('M20.8 3.200A12.6 12.6 0 0 1 20.8 20.8', 'B', 2.2),
};
export const bruits = { ...vif(G), client: g => new Bruit(g, G) };
bruits.demo = [5, (c, t) => { const pk = Array.from({ length: 64 }, (_, i) => Math.max(.08, Math.abs(Math.sin(i * .62) * Math.sin(i * .19 + .4)) * (1 - i / 90))); c.save(); c.translate(0, 8); wave(c, pk, clamp(t / 2.6, 0, 1), 44, true, t); c.restore(); const ok = t > 3.2; for (const [i, w] of ['Un robinet', 'Un éléphant', 'Un train', 'Un hibou'].entries()) { const x = 2 + i % 2 * 49, y = 58 + (i >> 1) * 20; box(c, x, y, 47, 17, 4, i === 1 && ok ? COL[2] : T.cell); text(c, w, x + 23.5, y + 8.9, 7, i === 1 && ok ? '#fff' : T.ink, { w: 700, max: 42 }); } }];
export { ALL };
