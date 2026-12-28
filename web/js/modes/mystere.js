// Le mot mystère : le même mot pour tous, six essais au plus. À chaque mot, une aide différente. Un carré rouge, bien placée ; un rond jaune, ailleurs dans le mot.
import { T, COL, block, rrect, text } from '../core/theme.js';
import { clamp, ease, inRect, sac, rng, mix, prime, primeSay } from '../core/util.js';
import { badge } from '../core/mini.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O } from '../core/art.js';
import { LETTRES } from '../core/paroles.js';

const LENS = [5, 5, 6, 6, 7], TRY = 6, SECS = 75, RUSH = 22, SHOW = 3.6, FLIP = 150, ROWS = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];
const BAG = `ARBRE AVION BALLE BARBE BICHE BLANC BOITE BOTTE BRUIT BRUME CADRE CARTE CHAMP CHIEN CHOSE CLOWN COEUR CORDE COUDE CRABE CREPE CYGNE DANSE DEBUT DINDE ECOLE ENVIE EPICE ETAGE FEMME FERME FLEUR FOIRE FORET FORGE FRUIT FUSEE GENOU GLACE GOMME GRAIN HERBE HIVER HOTEL IMAGE JAMBE JAUNE JETON KAYAK LAPIN LIVRE LOUPE LUNDI MAIRE MARIN MELON METRO MONDE MOULE MUSEE NAPPE NEIGE NUAGE OCEAN OLIVE OMBRE ONCLE ORAGE PANDA PATTE PIANO PIEGE PISTE PLAGE PLUIE POCHE POIRE POMME PORTE POULE PRUNE RADIO RADIS REINE ROBOT ROUTE RUCHE SABLE SALON SAPIN SAUCE SELLE SINGE SIROP SOEUR SUCRE TABLE TAPIS TARTE TASSE TEMPS TENTE TIGRE TITRE TRAIN TRONC USINE VACHE VAGUE VALSE VERRE VESTE VIGNE VILLE VOILE WAGON ZEBRE
AGNEAU AIMANT ANANAS ANIMAL BALCON BANANE BATEAU BEURRE BONBON BONNET BOUGIE BOUTON BUREAU CACTUS CAMION CANAPE CANARD CARNET CASTOR CERISE CHAISE CHEVAL CIRQUE CITRON COUSIN CRAYON CUISSE DESERT DESSIN DOMINO DOUCHE DRAGON ECLAIR ENFANT ENIGME ESCROC ESPION ETOILE FIGURE FLECHE FOURMI FRAISE GATEAU GIRAFE GUIDON HAMEAU HUITRE JARDIN JUMEAU LEGUME LEZARD LIMACE MAISON MARCHE MIROIR MOTEUR MOUTON MUSCLE NATURE NOMBRE NUMERO OISEAU ORANGE PALAIS PANIER PAPIER PARADE PIERRE PIGEON PILOTE PIRATE PLANTE POISON POIVRE POULET PRINCE PRISON RAISIN RENARD REQUIN RIDEAU ROCHER SALADE SAUMON SOLEIL SOURIS STATUE TOMATE TORTUE TOUPIE TRESOR TULIPE TUNNEL VALISE VIOLON VOISIN VOLCAN VOYAGE
ABEILLE ABRICOT ARTISTE AUTOMNE BALEINE BISCUIT BOUCHER BOUCHON CAILLOU CAMPING CAROTTE CASCADE CERCEAU CERVEAU CHAMEAU CHANSON CHAPEAU CHATEAU CHEMISE CLAVIER COLLIER CUISINE CULOTTE DAUPHIN DIAMANT ECHARPE ECHELLE EPINGLE FAMILLE FANFARE FENETRE FROMAGE GALERIE GARDIEN GORILLE GRENIER GUITARE HAMSTER HORLOGE INSECTE JOURNAL LUMIERE MACHINE MARMITE MEDECIN MOUETTE MUSIQUE OREILLE PASSAGE PEINTRE PELUCHE PISCINE PLAFOND PLANETE POISSON RIVIERE SANDALE SERPENT SIFFLET SORCIER TABLEAU TAMBOUR TEMPETE THEATRE TONNEAU VILLAGE VOITURE`.split(/\s/).concat(LETTRES).filter((w, i, l) => l.indexOf(w) === i), BY = Object.fromEntries([5, 6, 7].map(n => [n, BAG.filter(w => w.length === n)]));
/** Ce que vaut chaque lettre : 2 bien placée, 1 ailleurs, 0 absente. */
const mark = (word, w) => { const p = [...w].map((l, i) => word[i] === l ? 2 : 0), left = [...word].filter((l, i) => p[i] !== 2); [...w].forEach((l, i) => { const k = left.indexOf(l); if (!p[i] && k >= 0) { p[i] = 1; left.splice(k, 1); } }); return p.join(''); };
/** Ce qu'on donne au départ : le nombre d'essais, ce qui s'écrit au-dessus, et les lettres montrées. */
const HELP = {
  debut: { y: 6, say: 'La première lettre est donnée', of: w => w[0] + '.'.repeat(w.length - 1) },
  fin: { y: 6, say: 'La dernière lettre est donnée', of: w => '.'.repeat(w.length - 1) + w.at(-1) },
  voyelles: { y: 4, say: 'Les voyelles sont là, quatre essais', of: w => w.replace(/[^AEIOUY]/g, '.') },
  lettres: { y: 3, say: 'Remets ces lettres en ordre', of: w => '.'.repeat(w.length) },
  rien: { y: 6, say: 'Aucune lettre, deux points de plus', of: w => '.'.repeat(w.length), plus: 2 },
};
/** Les cinq mots d'une partie et leur aide. */
const deal = seed => { const r = rng(mix(seed, 8650)), words = [5, 6, 7].flatMap(n => sac(seed, BY[n], LENS.filter(e => e === n).length, n)); return words.map((w, i) => i ? null : 'debut').map((k, i, l) => ({ w: words[i], k: k ?? (l.bag ??= r.shuffle(['fin', 'voyelles', 'lettres', 'rien'])).pop() })).map(e => { let m = e.w; for (let i = 0; i < 20 && (m === e.w || m[0] === e.w[0]); i++) m = r.shuffle([...e.w]).join(''); return { ...e, m }; }); };
const fits = (w, f) => [...f].every((l, i) => l === '.' || l === w[i]), sorted = w => [...w].sort().join('');
const won = p => !/[01]/.test(p), prize = k => 8 - k;

export const mystere = {
  id: 'mystere', name: 'Le mot mystère', cat: 'culture', secs: 0, referee: true, rounds: true, mini: [1, 1], rule: 'Trouve le mot caché. Rouge : bien placée. Rond jaune : ailleurs dans le mot.',
  how: 'Tout le monde cherche le même mot. L\'aide change à chaque fois : la première lettre, la dernière, les voyelles, toutes les lettres en désordre, ou rien du tout. Écris un mot de la bonne longueur : un carré rouge dit que la lettre est à sa place, un rond jaune qu\'elle est ailleurs. Moins tu fais d\'essais, plus tu marques, et le premier à trouver gagne deux points de plus. Les autres n\'ont alors plus que vingt secondes. Un mot doré compte triple, et le dernier double.',
  art: Q(1.500, 2, 9.500, 'R', 1.800) + Q(13, 2, 9.500, 'G', 1.800) + O(17.750, 6.750, 4.100, 'Y') + Q(1.500, 13, 9.500, 'R', 1.800) + Q(13, 13, 9.500, 'R', 1.800),
  demo: [6.4, (c, t) => { const W = 'POMME'; ['PLAGE', 'PORTE', 'POMME'].forEach((w, j) => { const p = mark(W, w); [...w].forEach((l, i) => { const u = t - .3 - j * 1.9, on = i === 0 || u > i * .12, k = clamp((u - .8 - i * .14) / .22, 0, 1); tile(c, 3 + i * 19, 14 + j * 25, 18, on && (j === 0 || u > -.2) ? l : '', k > .5 ? +p[i] : -1, 1 - Math.sin(k * Math.PI) * .9); }); }); }],
  /** En petit : les ronds et les carrés d'un autre, sans ses lettres. */
  peek(c, m, x, y, s) { c.save(); rrect(c, x, y, s, s, 4); c.fillStyle = T.cell; c.fill(); if (m) { const [n, ...l] = m, z = s / 7.6, X = x + (s - n * z) / 2, Y = y + (s - TRY * z) / 2; for (let j = 0; j < TRY; j++) for (let i = 0; i < n; i++) { const v = l[j]?.[i]; c.fillStyle = v === '2' ? COL[1] : T.line; rrect(c, X + i * z + .5, Y + j * z + .5, z - 1, z - 1, z * .2); c.fill(); if (v === '1') { c.fillStyle = COL[3]; c.beginPath(); c.arc(X + (i + .5) * z, Y + (j + .5) * z, z * .4, 0, 7); c.fill(); } } } c.restore(); },
  server(s) {
    const D = deal(s.seed), words = D.map(e => e.w); let r = -1, end = 0, going = false, st = {}, first = false;
    const begin = () => { if (++r >= LENS.length || !s.alive().length) return s.end(.2); st = Object.fromEntries(s.ids.map(i => [i, { n: 0, done: false }])); first = false; going = true; end = Math.max(s.now(), s.at) + (SECS + (r ? 0 : 3)) * 1000; const H = HELP[D[r].k]; s.all({ r, f: H.of(words[r]), n: LENS[r], end }); };
    const show = () => { if (!going) return; going = false; s.all({ rev: words[r] }); s.after(SHOW, begin); }, check = () => { const k = r; if (going && s.alive().every(i => st[i].done)) s.after(1.7, () => { if (r === k) show(); }); };
    return {
      init: () => s.after(0, begin), lost: check, tick() { if (going && s.now() > end + 250) show(); },
      on(id, d) {
        const e = st[id], W = words[r]; if (!going || !e || e.done || d.r !== r || typeof d.w !== 'string' || d.w.length !== W.length || !/^[A-Z]+$/.test(d.w) || s.now() > end + 250) return; const p = mark(W, d.w), k = e.n++; s.to(id, { w: [k, d.w] }); s.all({ g: [id, k, p] }); const H = HELP[D[r].k]; if (!won(p) && e.n < H.y) return; e.done = true;
        if (won(p)) { const v = (prize(e.n) + (H.plus ?? 0) + (first ? 0 : 2)) * prime(s.seed, LENS.length, r); s.after(W.length * FLIP / 1000 + .25, () => s.add(id, v)); s.all({ ok: id, v, end: first ? end : end = Math.min(end, s.now() + RUSH * 1000) }); first = true; } check();
      },
    };
  },
  client: g => new Mystery(g),
  bot(b) {
    const D = deal(b.seed); let r = -1, n = 5, f = '', y = TRY, jam = '', at = 1e15, rows = [], said = '', done = false; const slow = 1.5 - b.level * .7; return {
      on(_, d) { if (d.r !== undefined) { r = d.r; n = d.n; f = d.f; y = HELP[D[r].k].y; jam = D[r].k === 'lettres' ? sorted(D[r].m) : ''; rows = []; done = false; at = Math.max(b.now(), b.at) + 4500 + b.rng() * 7000 * slow; b.snap([n]); } if (d.g?.[0] === b.id) { rows.push([said, d.g[2]]); done = won(d.g[2]) || rows.length >= y; at = done ? 1e15 : b.now() + 5000 + b.rng() * 7000 * slow; b.snap([n, ...rows.map(e => e[1])]); } if (d.rev) at = 1e15; },
      tick() { if (b.now() < at || done) return; at = b.now() + 4000; const l = BY[n].filter(w => fits(w, f) && (!jam || sorted(w) === jam) && !rows.some(e => e[0] === w)), ok = l.filter(w => rows.every(([e, p]) => mark(w, e) === p)); said = b.rng.pick(ok.length && b.rng() < .3 + b.level * .55 ? ok : l.length ? l : BY[n]); b.send({ r, w: said }); },
    };
  },
};
const W0 = v => v.wide;
/** Une case : v vaut 2 bien placée, 1 ailleurs, 0 absente, -1 pas encore jugée ; k l'écrase pendant qu'elle se retourne. */
const tile = (c, x, y, z, l, v, k = 1, ghost = false) => {
  c.save(); c.translate(x + z / 2, y + z / 2); c.scale(1, Math.max(.06, k)); c.fillStyle = v === 2 ? COL[1] : T.cell; rrect(c, -z / 2, -z / 2, z, z, z * .16); c.fill(); if (v === 1) { c.fillStyle = COL[3]; c.beginPath(); c.arc(0, 0, z * .43, 0, 7); c.fill(); } if (l) { if (ghost) c.globalAlpha *= .3; text(c, l, 0, z * .03, z * .6, v === 2 ? '#fff' : v === 1 ? '#16181D' : v === 0 ? T.sub : T.ink, { w: 800 }); } c.restore();
};
class Mystery {
  constructor(g) { this.g = g; this.D = deal(g.seed); this.r = -1; this.n = 5; this.f = '.....'; this.y = TRY; this.rows = []; this.cur = ''; this.keys = {}; this.hits = new Map(); this.has = new Set(); this.rev = null; this.shake = 0; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.r !== undefined) { Object.assign(this, { r: d.r, n: d.n, f: d.f, y: HELP[this.D[d.r].k].y, k: this.D[d.r].k, x: prime(g.seed, LENS.length, d.r), end: d.end, rows: [], cur: '', keys: {}, has: new Set(), rev: null, over: false, born: now, sent: null }); g.side = primeSay(g.seed, LENS.length, d.r); if (d.r) g.sfx(this.x > 1 ? 'warn' : 'swish', { vol: .5 }); g.snap([d.n]); }
    if (d.w) this.sent = d.w[1]; if (d.g?.[0] === g.id) { this.rows.push({ w: this.sent ?? this.word.join('').padEnd(this.n), p: d.g[2], t: now, k: 0 }); this.cur = ''; this.sent = null; g.snap([this.n, ...this.rows.map(e => e.p)]); if (won(d.g[2]) || this.rows.length >= this.y) this.over = true; } else if (d.g) g.sfx('tick', { vol: .25 });
    if (d.ok !== undefined) { this.end = d.end; const wait = this.n * FLIP + 200, me = d.ok === g.id; if (!this.has.size && !me && !this.over) { g.sfx('warn', { vol: .5 }); g.buzz('twice'); } this.has.add(d.ok); if (me) this.prize = { v: d.v, at: now + wait }; } if (d.rev) { this.rev = d.rev; this.rt = now; const ok = this.has.has(g.id); if (!ok && g.plays) g.sfx('bad', { vol: .5 }); }
  }
  get wide() { const A = this.g.area; return A.w > A.h * 1.1; }
  get typing() { return this.g.plays && this.r >= 0 && !this.over && !this.rev && !this.sent; }
  /** Le mot en cours : les lettres données, et celles qu'on tape entre elles. */
  get word() { let j = 0; return [...this.f].map(l => l === '.' ? this.cur[j++] ?? '' : l); } get need() { return [...this.f].filter(l => l === '.').length; } get full() { return this.cur.length >= this.need; }
  /** Le clavier et la grille se partagent l'écran. */
  plan() {
    const A = this.g.area, W = this.wide, kw = W ? Math.min(A.w * .52, 470) : Math.min(A.w - 8, 480), kh = W ? Math.min(A.h - 30, 196) : clamp(A.h * .33, 158, 210), kx = W ? A.x + A.w - kw - 4 : A.x + (A.w - kw) / 2, ky = W ? A.y + (A.h - kh) / 2 + 8 : A.y + A.h - kh - 2, h = kh / 3, z = kw / 10, keys = [];
    ROWS.forEach((l, j) => { const x0 = kx + (j === 2 ? z * 1.5 : 0); [...l].forEach((k, i) => keys.push({ k, x: x0 + i * z + 2, y: ky + j * h + 2.5, w: z - 4, h: h - 5 })); }); keys.push({ k: '<', x: kx + 2, y: ky + 2 * h + 2.5, w: z * 1.5 - 4, h: h - 5 }, { k: '>', x: kx + z * 7.5 + 2, y: ky + 2 * h + 2.5, w: z * 2.5 - 4, h: h - 5 });
    const G = W ? { x: A.x + 6, y: A.y + 40, w: A.w - kw - 24, h: A.h - 60 } : { x: A.x + 10, y: A.y + 40, w: A.w - 20, h: A.h - kh - 68 }, q = Math.min(G.w / this.n, G.h / this.y, 66), gx = G.x + (G.w - q * this.n) / 2, gy = G.y + (G.h - q * this.y) / 2; return { keys, q, gx, gy, cap: { x: G.x + G.w / 2, y: A.y + 21, w: G.w }, bar: { x: G.x + G.w / 2, y: W ? A.y + A.h - 12 : G.y + G.h + 8 } };
  }
  down(p) { const b = this.plan().keys.find(b => inRect(p, b, 2)); if (b) this.press(b.k); }
  key(e) { const k = e.key === 'Backspace' ? '<' : e.key === 'Enter' ? '>' : e.key.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); if (/^[A-Z<>]$/.test(k)) this.press(k); }
  press(k) {
    const g = this.g; if (!this.typing) return; this.hits.set(k, performance.now()); if (k === '<') { if (this.cur.length) { this.cur = this.cur.slice(0, -1); g.sfx('tap', { vol: .4, rate: .8 }); g.buzz('tick'); } return; }
    if (k === '>') { if (!this.full) { this.shake = performance.now(); g.sfx('bad', { vol: .4 }); g.buzz('click'); return; } this.sent = this.word.join(''); g.send({ r: this.r, w: this.sent }); g.sfx('place', { vol: .6 }); g.buzz('click'); return; }
    if (this.full || !this.cur && k === this.f[0]) return; this.cur += k; this.typed = performance.now(); g.sfx('tap', { vol: .5 }); g.buzz('tick');
  }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(), { keys, q, gx, gy, bar, cap } = this.plan(); if (this.r < 0) return; if (this.pilot && this.typing && g.live() && now > (this.pn ?? 0)) { this.pn = now + 210; const J = this.k === 'lettres' && sorted(this.D[this.r].m), l = BY[this.n].filter(w => fits(w, this.f) && (!J || sorted(w) === J) && this.rows.every(e => mark(w, e.w) === e.p)), w = l.includes(this.want) ? this.want : this.want = l[g.rng.int(l.length)] ?? BY[this.n][0]; this.press(this.full ? '>' : w[[...this.f].map((e, i) => e === '.' ? i : -1).filter(i => i >= 0)[this.cur.length]]); }
    if (this.prize && now > this.prize.at) { const y = gy + (this.rows.length - .5) * q; g.gain(this.prize.v, gx + q * this.n / 2, y, { size: 44 }); g.fx.burst(gx + q * this.n / 2, y, 1, 20, 340, 11); chord(3, 6, .9); g.buzz('heavy'); this.prize = null; }
    const known = Array(this.n).fill(''); for (const e of this.rows) [...e.p].forEach((v, i) => { if (v === '2') known[i] = e.w[i]; }); [...this.f].forEach((l, i) => { if (l !== '.') known[i] = l; }); const word = this.word, spot = word.indexOf(''), dx = Math.sin((now - this.shake) / 22) * 6 * clamp(1 - (now - this.shake) / 260, 0, 1), born = clamp((now - this.born) / 300, 0, 1);
    { const x = this.x, jam = this.k === 'lettres' && !this.rev, z = 30, w = jam ? this.n * z : 0; badge(c, W0(this) ? gx + q * this.n - 17 : g.area.x + g.area.w - 26, cap.y, x, born); if (jam) { const left = [...(this.sent ?? word.join(''))]; [...this.D[this.r].m].forEach((l, i) => { const k = left.indexOf(l); if (k >= 0) left.splice(k, 1); c.save(); c.globalAlpha = k >= 0 && !this.over ? .3 : 1; tile(c, cap.x - w / 2 + i * z + 1.5, cap.y - 13.5, 27, l, -1); c.restore(); }); } else text(c, HELP[this.k].say, cap.x, cap.y, 16, T.sub, { w: 700, max: cap.w - (x > 1 ? 90 : 10) }); }
    for (let j = 0; j < this.y; j++) for (let i = 0; i < this.n; i++) {
      const e = this.rows[j], x = gx + i * q + 2, y = gy + j * q + 2, z = q - 4, on = !e && j === this.rows.length && !this.over && !this.rev; if (e) { const k = clamp((now - e.t - i * FLIP) / 240, 0, 1), v = +e.p[i]; if (k > .5 && e.k === i) { e.k++; if (g.plays) { if (v === 2) g.note(3 + i, { vol: .7 }); else if (v === 1) g.note(i, { vol: .4 }); else g.sfx('tap', { vol: .35, rate: .7 }); if (v) g.buzz('tick'); } if (v) this.keys[e.w[i]] = Math.max(v, this.keys[e.w[i]] ?? 0); else this.keys[e.w[i]] ??= 0; } const hop = won(e.p) && now - e.t > this.n * FLIP + 200 ? Math.abs(Math.sin(clamp((now - e.t - this.n * FLIP - 200 - i * 70) / 320, 0, 1) * Math.PI)) * 12 : 0; tile(c, x, y - hop, z, e.w[i], k > .5 ? v : -1, Math.abs(Math.cos(k * Math.PI))); continue; }
      const l = on ? (this.sent ?? word)[i] : '', pop = on && l && this.f[i] === '.' && i === (spot < 0 ? this.n : spot) - 1 ? clamp(1 - (now - (this.typed ?? 0)) / 130, 0, 1) : 0, s = ease.back(clamp(born * 1.6 - j * .1, 0, 1)); c.save(); c.globalAlpha = on ? 1 : .55; c.translate(x + z / 2 + (on ? dx : 0), y + z / 2); c.scale(s * (1 + pop * .12), s * (1 + pop * .12)); tile(c, -z / 2, -z / 2, z, l || (on ? known[i] : ''), -1, 1, !l); if (on && i === spot && this.typing) { c.fillStyle = T.ink; c.globalAlpha = .35 + .35 * Math.sin(now / 160); rrect(c, -z * .28, z * .32, z * .56, 3.5, 1.7); c.fill(); } c.restore();
    }
    const left = clamp((this.end - g.now()) / 1000 / SECS, 0, 1), bw = Math.min(300, q * this.n); if (!this.rev) { c.fillStyle = T.cell; rrect(c, bar.x - bw / 2, bar.y, bw, 7, 3.5); c.fill(); if (left > .005) { c.fillStyle = left < RUSH / SECS && this.has.size ? COL[1] : T.ink; rrect(c, bar.x - bw / 2, bar.y, Math.max(7, bw * left), 7, 3.5); c.fill(); } }
    const dim = this.typing ? 1 : .45; for (const b of keys) { const v = this.keys[b.k], hit = clamp(1 - (now - (this.hits.get(b.k) ?? 0)) / 130, 0, 1), go = b.k === '>', full = this.full; c.save(); c.globalAlpha = v === 0 ? .4 * dim : dim; c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(1 - hit * .08, 1 - hit * .08); c.fillStyle = v === 2 ? COL[1] : v === 1 ? COL[3] : go && full ? T.ink : T.panel; rrect(c, -b.w / 2, -b.h / 2, b.w, b.h, 8); c.fill(); const ink = v === 2 ? '#fff' : v === 1 ? '#16181D' : go && full ? T.bg : T.ink; if (b.k === '<') { c.strokeStyle = ink; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(9, 0); c.lineTo(-9, 0); c.moveTo(-3, -6); c.lineTo(-9, 0); c.lineTo(-3, 6); c.stroke(); } else text(c, go ? 'Valider' : b.k, 0, 1, go ? Math.min(17, b.w * .22) : Math.min(22, b.w * .62), ink, { w: 700 }); c.restore(); }
    if (this.rev && !this.has.has(g.id)) { const k = ease.back(clamp((now - this.rt) / 320, 0, 1)), z = Math.min(q, 58), w = z * this.n, X = gx + q * this.n / 2, Y = gy + q * this.y / 2; c.save(); c.translate(X, Y); c.scale(k, k); c.fillStyle = T.panel; rrect(c, -w / 2 - 12, -z / 2 - 40, w + 24, z + 56, 18); c.fill(); text(c, 'C\'était', 0, -z / 2 - 18, 18, T.sub, { w: 700 }); [...this.rev].forEach((l, i) => tile(c, -w / 2 + i * z + 2, -z / 2 + 2, z - 4, l, 2)); c.restore(); }
  }
}
