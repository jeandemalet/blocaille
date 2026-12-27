// L'imposteur : tous le même mot, sauf un, qui ne sait pas que c'est lui. On parle à voix haute, puis on vote.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, ease, inRect, deck, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, p as P } from '../core/art.js';
import { Table } from './nous.js';
import { PAIRS as MORE } from '../core/paroles.js';
import { dot, line } from '../core/mini.js';
import { READ, RULES, announce, chip } from './regles.js';

/** Deux mots voisins, ce qu'un robot peut dire des deux, puis de l'un, puis de l'autre. */
const PAIRS = [...MORE,
  ['Chat', 'Chien', ['Croquettes', 'Poils', 'Caresse'], 'Griffes', 'Laisse'], ['Café', 'Thé', ['Tasse', 'Matin', 'Chaud'], 'Serré', 'Sachet'], ['Plage', 'Piscine', ['Maillot', 'Serviette', 'Été'], 'Sable', 'Chlore'], ['Train', 'Avion', ['Billet', 'Voyage', 'Hublot'], 'Rails', 'Ailes'],
  ['Guitare', 'Violon', ['Cordes', 'Bois', 'Concert'], 'Feu de camp', 'Archet'], ['Lune', 'Soleil', ['Ciel', 'Rond', 'Éclipse'], 'Nuit', 'Lunettes'], ['Pizza', 'Quiche', ['Four', 'Part', 'Pâte'], 'Napoli', 'Lardons'], ['Neige', 'Pluie', ['Météo', 'Bottes', 'Tomber'], 'Ski', 'Parapluie'],
  ['Médecin', 'Vétérinaire', ['Ordonnance', 'Salle d\'attente', 'Piqûre'], 'Toux', 'Lapin'], ['Vélo', 'Moto', ['Deux roues', 'Casque', 'Guidon'], 'Pédales', 'Moteur'], ['Mariage', 'Anniversaire', ['Gâteau', 'Invités', 'Photos'], 'Alliance', 'Bougies'], ['Fourchette', 'Cuillère', ['Table', 'Couverts', 'Main'], 'Piquer', 'Soupe'],
  ['Livre', 'Magazine', ['Pages', 'Lire', 'Canapé'], 'Chapitre', 'Kiosque'], ['Lion', 'Tigre', ['Félin', 'Zoo', 'Dents'], 'Crinière', 'Rayures'], ['Baguette', 'Croissant', ['Boulanger', 'Doré', 'Matin'], 'Croûton', 'Beurre'], ['Montagne', 'Volcan', ['Sommet', 'Randonnée', 'Haut'], 'Chalet', 'Lave'],
  ['Pomme', 'Poire', ['Verger', 'Croquer', 'Compote'], 'Ver', 'Juteuse'], ['Fantôme', 'Vampire', ['Nuit', 'Peur', 'Château'], 'Drap', 'Dents'], ['Cinéma', 'Théâtre', ['Rideau', 'Fauteuil', 'Acteurs'], 'Pop-corn', 'Trois coups'], ['Roi', 'Président', ['Pouvoir', 'Palais', 'Discours'], 'Trône', 'Élection'],
  ['Papillon', 'Abeille', ['Ailes', 'Fleurs', 'Jardin'], 'Chenille', 'Miel'], ['Savon', 'Shampoing', ['Mousse', 'Douche', 'Propre'], 'Mains', 'Cheveux'], ['Football', 'Rugby', ['Stade', 'Ballon', 'Équipe'], 'Gardien', 'Mêlée'], ['Crocodile', 'Lézard', ['Écailles', 'Vert', 'Queue'], 'Rivière', 'Mur'],
  ['Bougie', 'Lampe', ['Lumière', 'Soir', 'Allumer'], 'Cire', 'Ampoule'], ['Miroir', 'Fenêtre', ['Verre', 'Cadre', 'Regarder'], 'Reflet', 'Rideaux'], ['Chaussure', 'Chaussette', ['Pied', 'Paire', 'Trou'], 'Lacets', 'Laine'], ['Bateau', 'Sous-marin', ['Mer', 'Capitaine', 'Coque'], 'Voile', 'Périscope'],
  ['Citron', 'Orange', ['Jus', 'Zeste', 'Vitamines'], 'Acide', 'Petit déjeuner'], ['École', 'Prison', ['Cour', 'Murs', 'Cantine'], 'Cartable', 'Barreaux'], ['Tableau', 'Photo', ['Cadre', 'Portrait', 'Mur'], 'Pinceau', 'Flash'], ['Coiffeur', 'Barbier', ['Ciseaux', 'Fauteuil', 'Miroir'], 'Frange', 'Moustache'],
  ['Escalier', 'Ascenseur', ['Étage', 'Monter', 'Immeuble'], 'Marches', 'Bouton'], ['Marteau', 'Hache', ['Manche', 'Outil', 'Frapper'], 'Clou', 'Bûche'], ['Pirate', 'Voleur', ['Trésor', 'Butin', 'Méchant'], 'Perroquet', 'Cagoule'], ['Lunettes', 'Jumelles', ['Yeux', 'Voir', 'Verres'], 'Opticien', 'Loin'],
  ['Hibou', 'Pigeon', ['Plumes', 'Bec', 'Perché'], 'Nuit', 'Trottoir'], ['Confiture', 'Miel', ['Tartine', 'Pot', 'Sucré'], 'Fraise', 'Ruche'], ['Téléphone', 'Télévision', ['Écran', 'Chargeur', 'Appli'], 'Poche', 'Télécommande'], ['Tente', 'Cabane', ['Dormir', 'Forêt', 'Vacances'], 'Piquets', 'Planches'],
  ['Pompier', 'Policier', ['Sirène', 'Uniforme', 'Urgence'], 'Échelle', 'Menottes'], ['Raisin', 'Cerise', ['Rouge', 'Noyau', 'Petit'], 'Grappe', 'Queue'], ['Rêve', 'Cauchemar', ['Dormir', 'Oreiller', 'Bizarre'], 'Voler', 'Tomber'], ['Oreiller', 'Couette', ['Lit', 'Plumes', 'Doux'], 'Tête', 'Hiver'],
];
const SEE = 8, TURN = 14, VOTE = 22, KINDS = ['aucun', 'savoir', 'galop', 'mime', 'question'], twice = (s, w) => w.x > 1 ? s + ' Et tout compte double.' : s;
Object.assign(RULES, {
  aucun: { n: 'Combien sont-ils ?', t: (g, w) => twice('Un imposteur, deux, ou aucun. Si tu n\'y crois pas, vote Personne.', w), col: 6, i: RULES.mystere.i },
  savoir: { n: 'Il est au courant', t: (g, w) => twice('L\'imposteur n\'a aucun mot, et il le sait. À lui d\'improviser.', w), col: 1, i: RULES.masque.i },
  galop: { n: 'Au galop', t: (g, w) => twice('Cinq secondes pour ton indice. Pas le temps de réfléchir.', w), col: 7, i: RULES.eclair.i },
  mime: { n: 'Sans un mot', t: (g, w) => twice('Cette fois, on mime son indice. Interdit de parler.', w), col: 5, i: (c, x, y, r, k) => { dot(c, x, y - r * .6, r * .32, k); line(c, k, r * .24, [x, y - r * .1], [x, y + r * .3]); line(c, k, r * .2, [x - r * .85, y - r * .5], [x, y], [x + r * .85, y - r * .5]); line(c, k, r * .2, [x - r * .4, y + r * .9], [x, y + r * .3], [x + r * .4, y + r * .9]); } },
  question: { n: 'Une question', t: (g, w) => twice('À ton tour, pose une question sur le mot à ton voisin. Il répond par oui ou par non.', w), col: 2, i: RULES.promesse.i },
});
export const imposteur = {
  id: 'imposteur', name: 'L\'imposteur', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, min: 3, wide: true, rule: 'Tout le monde a le même mot, sauf un. Dites chacun un indice à voix haute, puis votez.',
  how: 'Garde le doigt sur la carte pour voir ton mot. Chacun son tour, dis à voix haute un seul mot qui s\'y rapporte, sans être trop clair : l\'imposteur a un mot voisin, et il ne sait pas que c\'est lui. Deux points si tu le démasques, trois pour lui si le vote se trompe. Pendant qu\'un autre parle, touche-le si tu le soupçonnes : un point de plus si tu as eu du flair. Après la première manche, la règle change : on mime, on se questionne, ou l\'on ne sait plus combien ils sont.',
  art: Q(1.5, 8, 6.4, 'B', 1.2) + Q(8.8, 8, 6.4, 'R', 1.2) + Q(16.1, 8, 6.4, 'B', 1.2) + L('M9.800 18.500H14.200', 'K', 2) + P('M9 4.500H15L14 2H10Z', 'K') + L('M7.500 5H16.500', 'K', 1.6),
  demo: [5, (c, t) => { const l = ['Chat', 'Chat', 'Chien'], u = clamp((t - .5) / 1.2, 0, 1); l.forEach((s, i) => { const x = 5 + i * 31, f = clamp(u * 3 - i * .8, 0, 1), k = Math.abs(1 - f * 2), up = f > .5, bad = i === 2 && t > 3.2; c.save(); c.translate(x + 14, 42); c.scale(Math.max(.04, k), 1); rrect(c, -14, -19, 28, 38, 5); c.fillStyle = bad ? COL[1] : up ? T.cell : T.ink; c.fill(); text(c, up ? s : '?', 0, 1, up ? 9.5 : 18, bad ? '#fff' : up ? T.ink : T.bg, { w: 800 }); c.restore(); block(c, x + 8, 68, 12, [2, 1, 3][i]); }); if (t > 3.2) text(c, 'Trouvé !', 50, 12, 11, COL[1], { w: 800 }); }],
  server(s) {
    const N = s.ids.length > 6 ? 2 : 3, bag = deck(s.seed, PAIRS.length, N), rules = sac(s.seed, KINDS, KINDS.length, 7), bots = new Set(); let r = -1, ph = '', end = 0, seen, order = [], k = 0, pick = {}, sus = {}, imps = [], pair = 0, side = 0, still = [], w = null;
    const live = i => s.alive().includes(i), till = sec => { end = Math.max(s.now(), s.at) + sec * 1000; return end; };
    const begin = () => {
      if (++r >= N || s.alive().length < 2) return s.end(.2); const l = s.alive(); let q = null; if (r) do q = rules.shift(); while (q && bots.size && (q === 'mime' || q === 'question')); w = q ? { k: q, x: r === N - 1 ? 2 : 1 } : null; const u = s.rng(), many = q === 'aucun' ? u < .27 ? 0 : u < .55 && l.length > 4 ? 2 : 1 : 1; imps = [];
      while (imps.length < many) { if (!still.length) still = s.rng.shuffle([...s.ids]); const i = still.pop(); if (live(i) && !imps.includes(i)) imps.push(i); } pair = bag.pop(); side = s.rng.int(2); seen = new Set(); pick = {}; sus = {}; const o = s.rng.shuffle([...l]); order = o.length < 5 ? [...o, ...o] : o; k = -1; ph = 'mot'; s.all({ r, q: 0, end: till(SEE + (r ? 0 : 2) + (w ? READ / 1000 : 0)), order, of: N, ...w && { w } }); for (const i of l) s.to(i, { m: [pair, imps.includes(i) ? q === 'savoir' ? -1 : 1 - side : side] });
    };
    const next = () => { ph = 'parle'; do k++; while (k < order.length && !live(order[k])); if (k >= order.length) { ph = 'vote'; s.all({ vote: 1, end: till(VOTE) }); } else s.all({ turn: k, end: till(w?.k === 'galop' ? 5.5 : w?.k === 'question' ? 22 : TURN) }); };
    /** Le vote démasque ceux qui ont le plus de voix, sans partage. Le flair : ceux qui soupçonnaient déjà le bon. */
    const show = () => {
      if (ph !== 'vote') return; ph = 'fin'; const l = s.alive(), n = i => l.filter(j => pick[j] === i).length, m = imps.length, rank = [...l].sort((a, b) => n(b) - n(a)), caught = i => n(i) > 0 && rank.filter(j => n(j) >= n(i)).length <= m, out = m ? imps.every(caught) : n(-1) > l.length / 2, pts = {}, nose = l.filter(i => imps.includes(sus[i]) && !imps.includes(i)), x = w?.x ?? 1;
      for (const i of l) pts[i] = ((m ? imps.includes(pick[i]) : pick[i] === -1) ? 2 : 0) * x + (imps.includes(i) && !caught(i) ? 3 : 0) * x + (nose.includes(i) ? x : 0); s.all({ rev: pick, pts, imps, out, nose, words: [pair, side] }); s.after(2.2, () => { for (const i of s.alive()) if (pts[i]) s.add(i, pts[i]); }); s.after(7, begin);
    };
    const all = () => ph === 'vote' && s.alive().every(i => pick[i] !== undefined) && s.after(.4, show);
    return {
      init: begin, lost(id) { if (ph === 'parle' && order[k] === id) next(); all(); },
      on(id, d) { if (d.bot) bots.add(id); else if (d.vu && ph === 'mot') { seen.add(id); if (s.alive().every(i => seen.has(i))) next(); } else if (d.c && ph === 'parle' && order[k] === id) s.all({ cl: [id, String(d.c).slice(0, 18)] }); else if (d.ok !== undefined && ph === 'parle' && d.ok === k && order[k] === id) next(); else if (Number.isInteger(d.s) && ph === 'parle' && d.s !== id && live(d.s)) sus[id] = d.s; else if (Number.isInteger(d.p) && ph === 'vote' && pick[id] === undefined && d.p !== id && (live(d.p) || d.p === -1 && w?.k === 'aucun')) { pick[id] = d.p; s.all({ in: id }); all(); } },
      tick() { if (s.now() > end + 300) { if (ph === 'mot' || ph === 'parle') next(); else show(); } },
    };
  },
  client: g => new Doubt(g),
  bot(b) {
    let w = null, rule, order = [], jobs = [], said = [], hi = true, sure = null; const later = (ms, f) => jobs.push([Math.max(b.now(), b.at) + ms, f]);
    /** Sans mot, il s'inspire de ce que les autres ont dit. */
    const words = () => { if (w[1] < 0) { const l = PAIRS.filter(p => p[2].some(x => said.includes(x))); return (l.length ? b.rng.pick(l) : b.rng.pick(PAIRS))[2]; } const p = PAIRS[w[0]]; return [...p[2], ...b.rng() < .6 ? [p[3 + w[1]]] : []]; };
    return {
      on(_, d) {
        if (d.order) { order = d.order; said = []; rule = d.w?.k; } if (d.m) { w = d.m; later(1200 + (rule ? READ : 0) + b.rng() * 1200, () => b.send({ vu: 1 })); } if (d.turn !== undefined) { const i = order[d.turn], fast = rule === 'galop' ? .6 : 1; if (i === b.id && w) { later((1300 + b.rng() * 1300) * fast, () => { const l = words().filter(x => !said.includes(x)); b.send({ c: l.length ? b.rng.pick(l) : 'Idem' }); }); later((3200 + b.rng() * 600) * fast, () => b.send({ ok: d.turn })); } else if (b.rng() < .16) later(2000, () => b.send({ s: i })); }
        if (d.cl) { said.push(d.cl[1]); const p = w && PAIRS[w[0]]; if (p && w[1] >= 0 && d.cl[0] !== b.id && d.cl[1] === p[4 - w[1]] && b.rng() < .4 + b.level * .5) { sure = d.cl[0]; b.send({ s: sure }); } } if (d.order) sure = null; if (d.vote) later(1500 + b.rng() * 3000, () => b.send({ p: sure ?? (rule === 'aucun' && b.rng() < .35 ? -1 : b.rng.pick(b.ids.filter(i => i !== b.id))) }));
      },
      tick() { if (hi) { hi = false; b.send({ bot: 1 }); } const n = b.now(); for (const j of jobs.splice(0)) if (n >= j[0]) j[1](); else jobs.push(j); },
    };
  },
};
class Doubt extends Table {
  constructor(g) { super(g, 3); this.said = {}; this.order = []; this.ph = ''; }
  on(f, d) {
    const g = this.g, now = performance.now(); if (d.of) this.N = d.of; if (d.order) { this.order = d.order; this.said = {}; this.w = null; this.ph = 'mot'; this.turn = -1; this.saw = false; this.hold = false; this.sus = null; this.nose = []; this.told = 0; } super.on(f, d); if (d.r !== undefined) return;
    if (d.m) this.w = d.m; if (d.cl) { (this.said[d.cl[0]] ??= []).push(d.cl[1]); this.bub = now; g.sfx('pop', { vol: .5 }); }
    if (d.turn !== undefined) { this.ph = 'parle'; this.turn = d.turn; this.end = d.end; this.born = now; this.hold = false; if (this.order[d.turn] === g.id) { g.sfx('go', { vol: .6 }); g.buzz('heavy'); } else g.sfx('swish', { vol: .35 }); }
    if (d.vote) { this.ph = 'vote'; this.end = d.end; this.born = now; this.hold = false; g.sfx('warn', { vol: .5 }); g.buzz('click'); } if (d.rev) { this.ph = 'fin'; Object.assign(this, { imps: d.imps, out: d.out, words: d.words, nose: d.nose }); }
  }
  get mineTurn() { return this.ph === 'parle' && this.order[this.turn] === this.g.id; }
  /** Le grand visage de celui qui parle : on le touche pour le soupçonner. */
  get face() { const A = this.g.area, land = A.w > A.h * 1.1, z = land ? 78 : 112; return { x: A.x + A.w / 2, y: A.y + (land ? A.h * .3 : A.h * .27) + this.lift * .7, z, land }; }
  /** La carte de mon mot : au milieu d'abord, puis en bas, toujours cachée tant qu'on n'appuie pas. */
  get card() { const A = this.g.area, land = A.w > A.h * 1.1; if (this.ph === 'mot') { const w = Math.min(A.w - 60, land ? 340 : 300), h = Math.min(A.h * .5, land ? 150 : 230); return { x: A.x + (A.w - w) / 2, y: A.y + (A.h - h) * (land ? .55 : .42), w, h }; } const w = land ? 200 : Math.min(220, A.w * .52), h = land ? 58 : 70; return land ? { x: A.x + A.w - w - 14, y: A.y + A.h - h - 30, w, h } : { x: A.x + (A.w - w) / 2, y: A.y + A.h - h - 40, w, h }; }
  /** Celui qui vient après, dans la ronde. */
  get after() { for (let k = 1; k <= this.order.length; k++) { const i = this.order[(this.turn + k) % this.order.length]; if (i !== this.order[this.turn] && !this.g.outs.includes(i)) return i; } return this.order[this.turn]; }
  get done_() { const A = this.g.area, C = this.card, land = A.w > A.h * 1.1; return land ? { x: A.x + 14, y: C.y, w: 220, h: C.h } : { x: A.x + A.w / 2 - 120, y: C.y - 78, w: 240, h: 58 }; }
  tiles() { const l = this.g.ids.filter(i => !this.g.outs.includes(i)); if (this.tw?.k === 'aucun') l.push(-1); return this.grid(l.length, this.zone, 1.35).map((b, i) => ({ ...b, i: l[i] })); }
  down(p) {
    const g = this.g; if (this.r < 0) return; if (this.ph === 'mot' || this.ph === 'parle') { if (inRect(p, this.card, 8)) { this.hold = p.id ?? 0; if (!this.saw) { this.saw = true; } g.sfx('pick', { vol: .5 }); g.buzz('tick'); return; } if (this.mineTurn && inRect(p, this.done_, 6)) { g.send({ ok: this.turn }); g.sfx('place'); g.buzz('click'); } else if (this.ph === 'parle' && !this.mineTurn && g.plays) { const F = this.face, id = this.order[this.turn]; if (Math.abs(p.x - F.x) < F.z * .9 && Math.abs(p.y - F.y) < F.z * .9 && this.sus !== id) { this.sus = id; this.sut = performance.now(); g.send({ s: id }); g.sfx('flag', { vol: .5 }); g.buzz('click'); } } return; }
    if (this.ph !== 'vote' || this.mine !== null) return; const b = this.tiles().find(b => inRect(p, b, 4)); if (!b) return; if (b.i === g.id) { g.sfx('bad', { vol: .4 }); return; } this.say(b.i);
  }
  up(p) { if (this.hold === false || this.hold !== (p.id ?? 0)) return; this.hold = false; if (this.ph === 'mot' && this.w && !this.told) { this.told = this.r + 1; this.g.send({ vu: 1 }); } } cancel() { this.hold = false; }
  key(e) { if (e.key === 'Enter' && this.mineTurn) this.g.send({ ok: this.turn }); }
  title(c, Z, e) {
    const A = this.g.area, w = this.words && PAIRS[this.words[0]], open = this.rev && e > 1800, n = this.imps?.length, one = n < 2, t = open ? !n ? 'Il n\'y avait personne' : this.out ? one ? 'L\'imposteur est démasqué' : 'Les deux sont démasqués' : one ? 'L\'imposteur s\'en sort' : 'Ils étaient deux' : this.tw?.k === 'savoir' ? 'Qui n\'a pas de mot ?' : 'Qui a un autre mot ?', sub = w && open && Z.head > 90; this.phrase(c, t, A.x + A.w / 2, A.y + Z.head / 2 - (sub ? 14 : 2), A.w - 36, Z.head - 40, 28);
    if (sub) text(c, !n || this.tw?.k === 'savoir' ? `Le mot : ${w[this.words[1]]}` : `${w[1 - this.words[1]]} au lieu de ${w[this.words[1]]}`, A.x + A.w / 2, A.y + Z.head / 2 + 26, 18, T.sub, { w: 600, max: A.w - 30 });
  }
  tile(c, b, on, e) {
    const g = this.g, bad = this.rev && e > 1800 && this.imps.includes(b.i), low = b.h < 130, z = Math.min(b.h * (this.rev && low ? .3 : .38), 56), x = b.x + b.w / 2, y = b.y + b.h * (this.rev ? low ? .2 : .28 : .36), me = b.i === g.id && !this.rev, ink = bad ? '#fff' : on && !this.rev ? T.bg : T.ink; if (me) c.globalAlpha *= .4; const none = b.i < 0 && this.rev && e > 1800 && !this.imps.length; this.back(c, b, on && !this.rev, bad ? COL[1] : none ? COL[5] : undefined); if (b.i < 0) { text(c, 'Personne', x, b.y + b.h * (this.rev ? .34 : .5), Math.min(24, b.w * .16), none ? '#fff' : ink, { w: 800, max: b.w - 14 }); return; } if (b.i === this.sus && !this.rev) doubt(c, b.x + b.w - 18, b.y + 18, 12);
    block(c, x - z / 2, y - z / 2, z, SLOT[b.i]); if (bad && !low) hat(c, x, y - z / 2, z * .62, '#16181D'); text(c, g.name(b.i), x, y + z / 2 + (low ? 12 : 16), Math.min(19, b.h * .15), ink, { w: 700, max: b.w - 14 }); const s = this.said[b.i]; if (s && !this.rev) text(c, s.join(', '), x, y + z / 2 + 37, 14, on ? T.bg : T.sub, { w: 600, max: b.w - 14 });
  }
  score() { }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), land = A.w > A.h * 1.1, x = A.x + A.w / 2; if (this.r < 0) return; if (this.told && this.told <= this.r) this.told = 0; if (this.pilot && this.w && this.ph === 'mot' && !this.told && now - this.born > 1500) { this.told = this.r + 1; this.saw = true; g.send({ vu: 1 }); } if (this.pilot && this.mineTurn && now - this.born > 2500 && this.sent !== this.turn + this.r * 20) { this.sent = this.turn + this.r * 20; g.send({ ok: this.turn }); }
    if (this.ph === 'vote' || this.ph === 'fin') { super.draw(c, dt, t); if (this.rev && now - this.rt > 1800 && !this.told2) { this.told2 = true; const v = this.pts?.[g.id] ?? 0, b = this.tiles().find(b => b.i === (this.imps[0] ?? -1)); g.sfx(this.out ? 'win' : 'steal', { vol: .7 }); g.fx.shake(8); g.buzz('heavy'); if (b) g.fx.burst(b.x + b.w / 2, b.y + b.h * .3, 1, 16, 320, 10); if (v) { chord(2, 4, .9); g.gain(v, x, A.y + A.h * .5, { size: 46 }); } } if (this.rev && now - this.rt > 1800 && this.nose.includes(g.id)) text(c, 'Bon flair, un point de plus', x, A.y + A.h - 12, 16, T.ink, { w: 700, max: A.w - 24 }); return; }
    this.told2 = false; const C = this.card; if (this.tw) chip(c, g, this.tw, now - this.twAt, A.y + 14); if (this.tw && now < this.born && this.ph === 'mot') { announce(c, g, this.tw, now - this.twAt, this.zone, A.y + 14); return; }
    if (this.ph === 'mot') { text(c, this.told ? 'On attend les autres' : this.w ? 'Garde le doigt sur la carte' : '', x, C.y - 40, 22, T.ink, { w: 700, max: A.w - 30 }); text(c, this.saw && this.w?.[1] === -1 ? 'Tu n\'as pas de mot : fais semblant' : 'Ne montre ton mot à personne', x, C.y + C.h + 34, 15, T.sub, { w: 600 }); this.pawns(c); }
    else {
      const id = this.order[this.turn], me = id === g.id, k = ease.back(clamp((now - this.born) / 300, 0, 1)), F = this.face, z = F.z * k, Y = F.y, s = this.said[id], how = this.tw?.k, say = how === 'mime' ? ['À toi, mime un indice', 'mime'] : how === 'question' ? [`Interroge ${g.name(this.after)}`, `interroge ${this.after === g.id ? 'toi' : g.name(this.after)}`] : ['À toi, dis un mot', 'parle']; block(c, x - z / 2, Y - z / 2, z, SLOT[id]); if (this.sus === id) doubt(c, x + z * .5, Y - z * .5, 19 * ease.back(clamp((now - this.sut) / 240, 0, 1))); text(c, me ? say[0] : how === 'question' && this.after === g.id ? `${g.name(id)} t'interroge` : `${g.name(id)} ${say[1]}`, x, Y + (land ? 62 : 90), land ? 24 : 30, T.ink, { w: 800, max: A.w - 30 }); if (s?.length && now - this.bub < 9000) { const q = ease.back(clamp((now - this.bub) / 240, 0, 1)); c.font = '700 20px Lexend, sans-serif'; const w = (c.measureText(s.at(-1)).width + 34) * q, X = x + (land ? 74 : 40), y = Y - (land ? 26 : 74); c.fillStyle = T.ink; rrect(c, X - w * .3, y - 20 * q, w, 40 * q, 14); c.fill(); if (q > .8) text(c, s.at(-1), X + w * .2, y + 1, 20, T.bg, { w: 700 }); }
      // L'ordre de passage : qui a parlé, qui parle, qui vient
      const n = this.order.length, w = Math.min(44, (A.w - 40) / n); this.order.forEach((i, j) => { const X = x + (j - (n - 1) / 2) * w, y = Y + (land ? 104 : 142), on = j === this.turn, z = on ? w * .8 : w * .56; block(c, X - z / 2, y - z / 2, z, SLOT[i], 1, j < this.turn ? .28 : 1); if (i === this.sus) doubt(c, X + z * .4, y - z * .4, 7); }); if (!me && g.plays) text(c, this.sus === id ? 'Tu le soupçonnes' : 'Un doute ? Touche-le', land ? A.x + 20 : x, land ? C.y + C.h / 2 : Y + 186, 15, this.sus === id ? COL[1] : T.sub, { w: 600, al: land ? 'left' : 'center' });
      if (me) { const O = this.done_; c.fillStyle = COL[SLOT[g.id]]; rrect(c, O.x, O.y, O.w, O.h, 15); c.fill(); text(c, 'C\'est dit', O.x + O.w / 2, O.y + O.h / 2 + 1, 21, onColor(g.id), { w: 700 }); }
    }
    this.word(c, C, now); this.clock(c, this.zone);
  }
  word(c, C, now) { const want = this.hold !== false || this.pilot && this.ph === 'mot' && now - this.born < 1500 ? 1 : 0; this.fl = (this.fl ?? 0) + clamp(want - (this.fl ?? 0), -.14, .14); const f = this.fl, k = Math.abs(1 - 2 * f), up = f > .5, x = C.x + C.w / 2, y = C.y + C.h / 2, big = this.ph === 'mot', s = up && this.w ? PAIRS[this.w[0]][this.w[1]] ?? 'Imposteur' : ''; c.save(); c.translate(x, y); c.scale(Math.max(.03, k), 1); c.fillStyle = up ? T.panel : T.ink; rrect(c, -C.w / 2, -C.h / 2, C.w, C.h, big ? 22 : 14); c.fill(); if (up) text(c, s, 0, 2, big ? 44 : 25, T.ink, { w: 800, max: C.w - 24 }); else if (big) text(c, '?', 0, 4, Math.min(96, C.h * .55), T.bg, { w: 800 }); else text(c, 'Revoir mon mot', 0, 1, 17, T.bg, { w: 700 }); c.restore(); }
  /** Sous la carte, qui a déjà regardé la sienne ne se dit pas : on montre seulement les joueurs. */
  pawns(c) { for (const id of this.g.ids) if (!this.g.outs.includes(id)) { const s = this.seat(id), z = 28; block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id]); } }
}
const hat = (c, x, y, r, col) => { c.fillStyle = col; rrect(c, x - r * 1.25, y - r * .1, r * 2.5, r * .3, r * .15); c.fill(); c.beginPath(); c.moveTo(x - r * .8, y); c.lineTo(x - r * .62, y - r * .95); c.quadraticCurveTo(x, y - r * .7, x + r * .62, y - r * .95); c.lineTo(x + r * .8, y); c.closePath(); c.fill(); c.fillStyle = COL[3]; c.fillRect(x - r * .77, y - r * .28, r * 1.54, r * .18); };
/** Un point d'interrogation rouge : le soupçon. */
const doubt = (c, x, y, r) => { if (r <= 0) return; dot(c, x, y, r, COL[1]); text(c, '?', x, y + r * .06, r * 1.35, '#fff', { w: 800 }); };
