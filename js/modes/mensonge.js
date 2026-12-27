// Deux vérités, un mensonge : on raconte à voix haute, les autres cherchent ce qui est faux. Rien à écrire.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, ease, inRect, deck } from '../core/util.js';
import { box, dot, line, eyes } from '../core/mini.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { Table } from './nous.js';
import { READ, RULES, plan } from './regles.js';

const THEMES = `Tes années d'école,Un voyage,Un animal que tu as croisé,Ce que tu sais cuisiner,Une grosse bêtise,Ta famille,Un accident idiot,Un métier que tu as failli faire,Une rencontre avec quelqu'un de connu,Ce que tu n'as jamais mangé,Une peur,Un talent caché,Ton pire cadeau,Une fête ratée,Ce que tu faisais à dix ans,Une collection,Une phobie,Un objet que tu as perdu,Une nuit dehors,Un mensonge de ton enfance,Le sport et toi,La mer,La montagne,Un hôpital,Un train raté,Un mariage,Un vêtement honteux,Ta première voiture,Le permis de conduire,Ton premier travail,Un patron,Un voisin,Un coup de foudre,Une rupture,Un surnom,Une cicatrice,Un record personnel,Une chanson que tu connais par cœur,Un instrument de musique,Un film qui t'a fait pleurer,Une dispute pour rien,La police,Un vol,Une amende,Un concours,Un prix que tu as gagné,Un spectacle où tu étais sur scène,Un repas chez des gens,Un hôtel,Une panne,Un secret de ton frère ou de ta sœur,Une chose que tu fais chaque matin,Une chose que tu n'as jamais faite,Un insecte,Un jardin,Un Noël,Un anniversaire,Une langue étrangère,Un pays où tu n'iras jamais,Un déguisement,Une coupe de cheveux,Un coup de téléphone gênant,Un message envoyé à la mauvaise personne,Une dent,Un os cassé,Ta chambre d'enfant,Un camping,Un bateau,Un avion,Un cheval,Un chien,Un chat,Une allergie,Une superstition,Une coïncidence incroyable,Un fantôme,Un rêve qui revient,Une chose que tu as cassée,Une dépense absurde,Le meilleur repas de ta vie,Le pire repas de ta vie,Une chute en public,Un fou rire,Une punition,Un professeur,Un examen,Ce que tu voulais devenir,Une célébrité à qui tu ressembles,Un jeu où tu triches,Une habitude bizarre,Une chose que tu détestes,Un achat regretté,Un prêt jamais rendu,Un lieu où tu t'es perdu,Un orage,La neige,Un ascenseur,Une piscine,Un restaurant,Un tatouage`.split(',');
const SUJET = 9, CHOIX = 20, DIT = 90, VOTE = 16, KINDS = n => ['seule', 'pari', 'cuisine', 'aupied', ...n > 3 ? ['complot'] : []];
Object.assign(RULES, {
  seule: { n: 'Une seule vérité', t: () => 'Deux histoires sont fausses. Il faut trouver la vraie.', col: 6, i: RULES.envers.i },
  pari: { n: 'Quitte ou double', t: () => 'Quatre points si tu trouves, deux de moins si tu te trompes.', col: 1, i: (c, x, y, r, k) => text(c, '±', x, y, r * 1.9, k, { w: 800 }) },
  cuisine: { n: 'L\'interrogatoire', t: () => 'Après ses trois histoires, vous avez quarante secondes pour lui poser vos questions.', col: 5, i: RULES.promesse.i },
  aupied: { n: 'Au pied levé', t: () => 'Six secondes pour choisir, vingt-cinq pour tout raconter.', col: 7, i: RULES.eclair.i },
  complot: { n: 'Le complice', t: (g, w) => w.c === g.id ? 'Le complice, c\'est toi. Tu sauras tout : embrouille les autres, tu gagnes comme lui.' : 'L\'un de vous connaît la réponse, et gagne un point par joueur trompé. Méfiez-vous des conseils.', col: 4, i: RULES.garde.i },
});

export const mensonge = {
  id: 'mensonge', name: 'Deux vérités, un mensonge', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, min: 3, rule: 'Raconte trois choses à voix haute, dont une fausse. Aux autres de trouver laquelle.',
  how: 'Chacun son tour. Les autres choisissent ton sujet. Décide en secret quel numéro sera le mensonge, puis raconte tes trois histoires à voix haute, dans l\'ordre, en touchant l\'écran après chacune. Trouver le mensonge rapporte deux points, et trois si tu as voté avant la fin de la dernière histoire. Celui qui raconte gagne un point par joueur trompé. Certains tours ont leur règle : une seule vérité, un interrogatoire, un complice.',
  art: P('M2 5H22V16.500H12L6.5 21V16.500H2Z', 'B') + O(7, 10.8, 2.1, 'W') + O(12, 10.8, 2.1, 'W') + O(17, 10.8, 2.1, 'R'),
  server(s) {
    const bots = new Set(), subjects = deck(s.seed, THEMES.length, 9); let r = -1, ph = '', who = 0, order = null, total = 0, P = {}, k, c = null, ths = [], lie = null, end = 0, told = 0, pick = {}, early = new Set(); const people = () => { const l = s.alive().filter(i => !bots.has(i)); return l.length ? l : s.alive(); }, till = sec => end = Math.max(s.now(), s.at) + sec * 1000, ears = () => s.alive().filter(i => i !== who);
    const begin = () => {
      if (!order) { order = s.rng.shuffle([...people()]); total = order.length * (order.length < 4 ? 2 : 1); P = total > 1 ? plan(s.seed, total, KINDS(s.alive().length), Math.ceil(total * .6)) : {}; } const l = people(); if (s.alive().length < 2 || !l.length) return s.end(.2); do r++; while (r < total && !l.includes(order[r % order.length])); if (r >= total) return s.end(.2);
      who = order[r % order.length]; ph = 'sujet'; k = P[r]; lie = null; told = 0; pick = {}; early = new Set(); ths = [0, 1, 2].map(() => THEMES[subjects.pop()]); c = k === 'complot' ? s.rng.pick(ears()) : null; for (const i of s.ids) s.to(i, { r, q: { w: who, ts: ths, n: total }, end: till(SUJET + (k ? READ / 1000 : 0)), ...k && { w: { k, ...i === c && { c } } } });
    };
    /** Le sujet : celui que les autres ont le plus demandé. */
    const topic = () => { if (ph !== 'sujet') return; ph = 'choix'; const v = [0, 1, 2].map(i => Object.values(pick).filter(p => p === i).length), l = [0, 1, 2].filter(i => v[i] === Math.max(...v)); pick = {}; s.all({ th: ths[s.rng.pick(l)], end: till(k === 'aupied' ? 6 : CHOIX) }); };
    const tell = m => { lie = m; ph = 'dit'; s.to(who, { f: m }); if (c !== null) s.to(c, { f: m }); s.all({ dit: 0, end: till(k === 'aupied' ? 25 : DIT) }); }, vote = () => { ph = 'vote'; s.all({ dit: 3, vote: 1, end: till(k === 'cuisine' ? 40 : VOTE) }); done(); };
    const show = () => {
      if (ph !== 'vote') return; ph = ''; const pts = {}, x = k === 'double' ? 2 : 1, add = (i, v) => { pts[i] = (pts[i] ?? 0) + v * x; }; for (const e of Object.keys(pick)) { const i = +e; if (i === c) continue; if (pick[i] === lie) add(i, (k === 'pari' ? 4 : 2) + (early.has(i) ? 1 : 0)); else { add(who, 1); if (c !== null) add(c, 1); if (k === 'pari') add(i, -2); } }
      s.all({ rev: pick, pts, lie, ...c !== null && { c } }); s.after(1.2, () => { for (const id of s.alive()) if (pts[id]) s.add(id, pts[id]); }); s.after(4.6, begin);
    }, done = () => ph === 'vote' ? ears().every(i => pick[i] !== undefined) && s.after(.4, show) : ph === 'sujet' && ears().every(i => pick[i] !== undefined) && s.after(.7, topic);
    return {
      init: () => s.after(Math.max(0, s.at - s.now()) / 1000 + .3, begin), lost(i) { if (i === who && ph) { ph = ''; s.after(.6, begin); } else done(); },
      on(id, d) {
        if (d.bot) return void bots.add(id); if (d.r !== r) return; if (id === who) { if (ph === 'choix' && [0, 1, 2].includes(d.m)) tell(d.m); else if (ph === 'dit' && d.d === told) { told++; told > 2 ? vote() : s.all({ dit: told }); } return; }
        if (![0, 1, 2].includes(d.p) || pick[id] !== undefined) return; if (ph === 'sujet' && d.s) { pick[id] = d.p; s.all({ tv: id, p: d.p }); done(); } else if (!d.s && (ph === 'vote' || ph === 'dit' && told > 1)) { pick[id] = d.p; if (ph === 'dit') early.add(id); s.all({ in: id, ...ph === 'dit' && { tot: 1 } }); done(); }
      },
      tick() { if (!ph || s.now() < end + 300) return; if (ph === 'sujet') topic(); else if (ph === 'choix') tell(s.rng.int(3)); else if (ph === 'dit') vote(); else show(); },
    };
  },
  client: g => new Conteur(g),
  bot(b) {
    let hi = true, r = -1, me = false, done = false, at = 1e15, job = null; const go = (j, sec) => { job = j; at = Math.max(b.now(), b.at) + sec * 1000; }; return {
      on(_, d) { if (d.q) { r = d.r; me = d.q.w === b.id; done = false; if (!me) go({ r, s: 1, p: b.rng.int(3) }, (d.w ? READ / 1000 : 0) + 1 + b.rng() * 3.5); } if (d.th && me) go({ r, m: b.rng.int(3) }, 1.4); if (d.dit !== undefined && me && d.dit < 3) go({ r, d: d.dit }, 1.6); if (!me && !done && (d.vote || d.dit === 2 && b.rng() < .35)) { done = true; go({ r, p: b.rng.int(3) }, d.vote ? 1.2 + b.rng() * 5 : .9); } },
      tick() { if (hi) { hi = false; b.send({ bot: 1 }); } if (b.now() < at) return; at = 1e15; b.send(job); },
    };
  },
};
class Conteur extends Table {
  constructor(g) { super(g, 0); this.told = 0; }
  get head() { const A = this.g.area; return A.w > A.h * 1.1 ? 96 : 190; } set head(v) { void v; }
  get mineTurn() { return this.q?.w === this.g.id && this.g.plays; }
  on(f, d) {
    const g = this.g; if (d.q) { this.N = d.q.n; this.told = 0; this.vote = false; this.lie = null; this.th = null; this.tv = {}; this.tot = new Set(); this.ally = null; } super.on(f, d); if (d.th) { this.th = d.th; this.end = d.end; this.mine = null; this.tt = performance.now(); g.sfx('done', { vol: .5 }); if (this.mineTurn) g.buzz('heavy'); } if (d.tv !== undefined) { this.tv[d.tv] = { p: d.p, t: performance.now() }; if (d.tv !== g.id) g.sfx('place', { vol: .5 }); } if (d.tot) this.tot.add(d.in); if (d.c !== undefined) this.ally = d.c; if (d.dit !== undefined) { this.told = d.dit; this.end = d.end ?? this.end; this.dt_ = performance.now(); if (d.dit) g.sfx('pop', { vol: .5 }); } if (d.f !== undefined) { this.fake = d.f; this.fr = this.r; } if (d.vote) { this.vote = true; g.sfx('flag', { vol: .6 }); if (!this.mineTurn) g.buzz('twice'); } if (d.lie !== undefined) this.lie = d.lie; if (d.q && this.mineTurn) g.buzz('heavy');
  }
  tiles() { return this.grid(3, this.zone, this.th ? 1.15 : 2.1, this.th ? 210 : 150); }
  get knows() { return this.fr === this.r; }
  get canVote() { return !this.mineTurn && this.th && (this.vote || this.told > 1); }
  down(p) {
    const g = this.g; if (this.rev || this.r < 0 || !g.plays) return; if (!this.th) { if (this.mineTurn || this.mine !== null || performance.now() < this.born) return; const b = this.tiles().find(b => inRect(p, b, 4)); if (b) { this.mine = b.i; g.send({ r: this.r, s: 1, p: b.i }); g.sfx('place'); g.buzz('click'); } return; } if (this.mineTurn) { if (this.fake === undefined || this.fr !== this.r) { const b = this.tiles().find(b => inRect(p, b, 4)); if (!b) return; this.fake = b.i; this.fr = this.r; g.send({ r: this.r, m: b.i }); g.sfx('place'); g.buzz('click'); } else if (this.told < 3 && performance.now() - (this.dt_ ?? 0) > 700) { this.dt_ = performance.now(); g.send({ r: this.r, d: this.told }); g.sfx('place', { vol: .6 }); g.buzz('click'); } return; }
    if (this.canVote) super.down(p);
  }
  title(c, Z) {
    const g = this.g, A = g.area, x = A.x + A.w / 2, land = A.w > A.h * 1.1, me = this.mineTurn, set = this.fr === this.r, y = A.y + (land ? 18 : 30), one = this.tw?.k === 'seule', fooled = this.rev && Object.keys(this.rev).filter(i => this.rev[i] !== this.lie && +i !== this.ally).length, s = this.rev && me ? fooled ? `Tu en as trompé ${fooled}` : 'Personne ne t\'a cru' : this.rev && this.ally !== null && this.ally !== g.id ? `${g.name(this.ally)} était complice` : !this.th ? me ? 'Ils choisissent ton sujet' : `De quoi ${g.name(this.q.w)} va parler ?` : me ? !set ? one ? 'Laquelle sera la vraie ?' : 'Quel numéro sera faux ?' : this.told < 3 ? `Raconte la ${['première', 'deuxième', 'troisième'][this.told]}, puis touche` : this.tw?.k === 'cuisine' && !this.rev ? 'Réponds à leurs questions' : one ? 'Ils cherchent la vérité' : 'Ils cherchent ton mensonge' : this.rev ? this.rev[g.id] === undefined ? one ? 'La vérité' : 'Le mensonge' : this.ally === g.id ? 'Bien joué, complice' : this.rev[g.id] === this.lie ? 'Démasqué' : 'Raté' : this.mine !== null && this.canVote ? 'C\'est voté' : this.vote ? this.tw?.k === 'cuisine' ? 'Des questions ? Puis votez' : one ? 'Laquelle est vraie ?' : 'Laquelle est fausse ?' : this.knows ? 'Tu sais tout : embrouille les autres' : this.told > 1 ? 'Déjà sûr ? Un point de plus' : `${g.name(this.q.w)} raconte, écoute bien`; const z = land ? 26 : 34; c.font = `700 ${land ? 18 : 20}px Lexend, sans-serif`; const w = Math.min(A.w - 70, c.measureText(s).width); block(c, x - (w + z + 10) / 2, y - z / 2, z, SLOT[this.q.w]); text(c, s, x - (w + z + 10) / 2 + z + 10, y + 1, land ? 18 : 20, T.ink, { w: 700, al: 'left', max: A.w - 70 }); if (this.th) this.phrase(c, this.th, x, y + (Z.head - 30) / 2 + (land ? 6 : 14), A.w - 40, Z.head - (land ? 44 : 74), land ? 28 : 36);
  }
  tile(c, b, on, e) {
    if (!this.th) { this.subject(c, b, on); return; } const g = this.g, me = this.knows, one = this.tw?.k === 'seule', x = b.x + b.w / 2, y = b.y + b.h / 2, open = e > 500, bad = open && (b.i === this.lie) !== one, now = performance.now(), turn = !this.rev && !this.vote && this.told === b.i && (!this.mineTurn || me) && this.th, k = turn ? 1 + Math.sin(now / 260) * .018 : 1; c.save(); c.translate(x, y); c.scale(k, k); c.translate(-x, -y); const col = bad ? COL[1] : on && !this.rev ? T.ink : T.panel; this.back(c, b, false, col); const ink = bad ? '#fff' : on && !this.rev ? T.bg : T.ink, z = Math.min(b.h * .5, 78), old = b.i < this.told || this.vote || this.rev; c.globalAlpha *= old || turn || this.mineTurn && !me ? 1 : .35; text(c, b.i + 1, x, y - (open || me ? b.h * (this.rev ? .2 : .13) : 0), z, ink, { w: 800 }); if (open || me) { const f = (b.i === (open ? this.lie : this.fake)) !== one; text(c, f ? 'Faux' : 'Vrai', x, y + b.h * (this.rev ? .1 : .24), Math.min(22, b.h * .17), open && f ? '#fff' : f ? COL[1] : T.sub, { w: 700 }); } c.restore();
    if (turn) { c.strokeStyle = COL[SLOT[this.q.w]]; c.lineWidth = 3.5; rrect(c, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, 13); c.stroke(); } void onColor; void clamp; void ease; void g;
  }
  /** Un sujet proposé, et ceux qui le réclament. */
  subject(c, b, on) {
    const g = this.g, l = g.ids.filter(i => this.tv[i]?.p === b.i), now = performance.now(), z = 24; this.back(c, b, on); this.phrase(c, this.q.ts[b.i], b.x + b.w / 2, b.y + b.h * (l.length ? .38 : .5), b.w - 24, b.h * .56, 26, on ? T.bg : T.ink); l.forEach((id, j) => { const k = ease.back(clamp((now - this.tv[id].t) / 240, 0, 1)), Z = z * k; block(c, b.x + b.w / 2 + (j - (l.length - 1) / 2) * (z + 5) - Z / 2, b.y + b.h - 22 - Z / 2, Z, SLOT[id]); });
  }
  draw(c, dt, t) { const g = this.g; if (this.pilot && g.plays && g.live() && performance.now() > (this.pn ?? 0)) { this.pn = performance.now() + 1300; const b = this.r < 0 ? null : this.tiles()[this.r % 3]; if (b) this.down({ x: b.x + 9, y: b.y + 9 }); } super.draw(c, dt, t); }
}
mensonge.demo = [6.5, (c, t) => {
  const n = Math.min(3, Math.floor(t / 1.1)), vote = t > 3.5, rev = t > 5; block(c, 8, 10, 24, 2); eyes(c, 20, 21, 4, .6, 0, false); const s = n < 3 ? 1 + Math.sin(t * 9) * .03 : 1; c.save(); c.translate(64, 22); c.scale(s, s); box(c, -26, -13, 54, 26, 7, T.panel); c.fillStyle = T.panel; c.beginPath(); c.moveTo(-24, -2); c.lineTo(-32, 3); c.lineTo(-24, 6); c.fill(); if (n < 3) for (let i = 0; i < 3; i++) dot(c, -10 + i * 11, 0, 2.6 + Math.sin(t * 8 - i) * .8, T.sub); else text(c, 'Lequel ?', 1, 1, 9.5, T.ink, { w: 700 }); c.restore();
  for (let i = 0; i < 3; i++) { const x = 20 + i * 30, bad = rev && i === 1, k = !rev && n === i && !vote ? 1.05 : 1; c.save(); c.translate(x, 64); c.scale(k, k); box(c, -13, -19, 26, 38, 5, bad ? COL[1] : T.panel); c.globalAlpha = i <= n ? 1 : .35; text(c, i + 1, 0, rev ? -6 : 0, 17, bad ? '#fff' : T.ink, { w: 800 }); if (rev) { if (bad) { line(c, '#fff', 2.6, [-4, 5], [4, 13]); line(c, '#fff', 2.6, [4, 5], [-4, 13]); } else line(c, T.sub, 2.6, [-4, 9], [-1, 12], [5, 5]); } c.restore(); }
  if (vote) [[1, 1], [3, 1], [6, 2]].forEach(([k, to], i) => { const f = ease.io(clamp((t - 3.7 - i * .2) / .5, 0, 1)); block(c, (50 + (i - 1) * 14) * (1 - f) + (20 + to * 30 + (i - .5) * (to === 1 ? 12 : 0)) * f - 5, 97 - f * 18, 10, k); });
}];
void Q; void L;
