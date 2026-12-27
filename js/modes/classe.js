// La classe : chacun son tour fait le prof. Les autres se cachent parmi vingt élèves, et font des bêtises dès qu'il écrit au tableau.
// L'ordinateur anime tous les élèves avec les mêmes gestes : seule une bêtise, ou les regards qu'elle attire, trahit un joueur.
import { T, COL, SLOT, onColor, block, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, sac, clamp, lerp, ease, inRect } from '../core/util.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { box, dot, line, eyes, k01 } from '../core/mini.js';
import { hero, craft } from '../core/ring.js';
import { PAL, fine } from './arena.js';
import { plan, announce, chip, READ } from './regles.js';

const W = 5, H = 4, N = W * H, DX = 1.56, DZ = 1.9, PACE = 6, BIT = 8, KEEP = 3400, SHUT = 900, TAU = Math.PI * 2, INK = [.09, .095, .115], PAPER = [.97, .97, .94], hit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const seat = i => ({ x: (i % W - 2) * DX, z: (Math.floor(i / W) - 1.5) * DZ + .7 }), near = (a, b) => a !== b && hit(seat(a), seat(b)) < 2.6;
/** Les bêtises : durée en secondes avant que ça rapporte, et points. */
const BALL = 0, PLANE = 1, DANCE = 2, LAST = [.75, 1.7, .7], GAIN = [1, 3, 1];
const KINDS = ['clown', 'chouchou', 'interro', 'panne', 'vacances'], turnsOf = n => n < 3 ? 4 : n, secsOf = n => n > 4 ? 22 : 26, plot = (seed, n) => plan(seed, turnsOf(n), KINDS, clamp(turnsOf(n) - 2, 1, 3));
/** Ce que le prof écrit au tableau. */
const LESSONS = ['La sieste est un droit fondamental.', 'Le chat du voisin n\'a pas mangé mon devoir.', 'Un escargot pressé reste un escargot.', 'Je ne jetterai plus ma trousse par la fenêtre.', 'La Terre est ronde, mon sandwich aussi.', 'Qui sème des frites récolte du ketchup.', 'Deux et deux font quatre, sauf le vendredi.', 'Le fromage ne pousse pas sur les arbres.', 'Une girafe ne rentre pas dans un cartable.', 'Napoléon ne savait pas faire de trottinette.', 'Les poules n\'ont pas de dents, et elles s\'en passent.', 'On ne met pas de confiture sur le tableau.', 'Le verbe rire se conjugue très bien ici.', 'Un crayon perdu est un crayon heureux.', 'Le silence est d\'or, la récréation aussi.', 'Les pingouins ne prennent jamais l\'avion.', 'Je dois ranger ma chambre avant l\'an 3000.', 'La baleine est un gros poisson qui n\'en est pas un.', 'L\'été, les bonshommes de neige sont en vacances.', 'Un triangle a trois côtés, et un mauvais caractère.', 'Le hérisson fait des câlins avec prudence.', 'La règle mesure trente centimètres, moi un peu plus.', 'On ne nourrit pas le radiateur.', 'Mon stylo écrit mal, moi aussi.', 'Le dictionnaire ne sert pas à caler la table.', 'Les fourmis n\'ont pas école le mercredi.', 'Une virgule peut sauver la vie de grand-mère.', 'Le homard rougit quand on le regarde.', 'Il est interdit d\'interdire la cantine.', 'La lune n\'est pas en gruyère, on a vérifié.', 'Un éléphant oublie parfois ses clés.', 'La colle ne se mange pas, même à la fraise.', 'Christophe Colomb cherchait surtout les toilettes.', 'Le lundi devrait durer dix minutes.', 'Un parapluie ouvert ne rentre pas dans la classe.', 'Le canard connaît la chanson.', 'Les dinosaures n\'avaient pas de devoirs.', 'Je copierai cent fois cette phrase, demain.', 'Le ketchup n\'est pas un légume, hélas.', 'Tout le monde écoute, sauf ceux du fond.', 'L\'autruche fait très bien l\'autruche.', 'Le wagon de tête est toujours devant.', 'Une taupe ne voit pas le problème.', 'Le prof a des yeux derrière la tête.', 'La mer est salée à cause des morues.', 'Un kilo de plumes tombe moins fort qu\'il n\'y paraît.', 'Les vaches regardent passer les trains, et notent les retards.', 'Il ne faut pas réveiller un élève qui dort.', 'Le radis est une betterave timide.', 'J\'ai tout compris, mais je ne sais plus quoi.', 'Le hibou a raté le bus de nuit.', 'Mon cartable pèse le poids d\'un petit cheval.', 'Les nuages ne sont pas en coton, c\'est dommage.', 'Un bon élève ne mâche pas sa gomme.', 'La trottinette n\'est pas une excuse.', 'Le pluriel de cheval, c\'est un troupeau.', 'On écrit avec le crayon, pas avec le coude.', 'Le facteur ne multiplie pas les lettres.', 'La fenêtre est ouverte, l\'esprit aussi.', 'Il manque toujours une chaussette.'];
const lessonsOf = (seed, n) => sac(seed, LESSONS, turnsOf(n) * 5, 21);
/** Où en est la leçon : la phrase en cours et combien de lettres. n lettres écrites en tout. */
const reach = (list, n) => { let i = 0; while (i < list.length - 1 && n >= list[i].length) { n -= list[i].length; i++; } return [i, Math.min(n, list[i].length)]; };

export const classe = {
  id: 'classe', name: 'La classe', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Fais des bêtises quand le prof a le dos tourné, sans te faire remarquer.',
  how: 'Chacun son tour fait le prof. Les autres sont cachés parmi vingt élèves, et l\'ordinateur leur prête à tous les mêmes gestes. Une boulette rapporte un point, un avion trois, et danser sur la table un point tant que ça dure. Sous le nez du prof, tout compte double. Touche un camarade pour lui envoyer la boulette : si c\'est un joueur, tu gagnes deux points et tout le monde le regarde. Le prof gagne des points en écrivant sa leçon, mais il ne voit plus rien. Quand il se retourne, les regards des voisins montrent le coupable : le prendre rapporte trois points, se tromper en coûte un.',
  art: Q(2, 2.500, 20, 'K', 2) + P('M4.500 5H19.500V13H4.500Z', 'G') + L('M7 8H13M7 10.500H11', 'W', 1.300) + Q(3.500, 15, 5, 'B', 1.200) + Q(9.500, 15, 5, 'G', 1.200) + Q(15.500, 15, 5, 'R', 1.200) + O(17, 9, 2, 'W'),
  server(s) {
    const n = s.ids.length, turns = turnsOf(n), secs = secsOf(n), rules = plot(s.seed, n), order = s.rng.shuffle([...s.ids]), text_ = lessonsOf(s.seed, n);
    let r = -1, w = null, k, ph = '', go = 0, end = 0, face = 1, faceAt = 0, lock = 0, wrote = 0, paid = 0, line_ = 0, old = 0, pet = -1, fool = -1, foolAt = 0, at = new Map(), busy = new Map(), won = {};
    const mult = () => k === 'double' || k === 'interro' ? 2 : 1, add = (id, v) => { s.add(id, v); won[id] = (won[id] ?? 0) + v; }, used = () => [...at.values()], free = () => { const u = used(); return s.rng.pick(Array.from({ length: N }, (_, i) => i).filter(i => !u.includes(i) && i !== pet && i !== fool)); };
    const who = i => [...at].find(([, v]) => v === i)?.[0];
    const start = () => {
      let guard = 0; do r++; while (r < turns && !s.alive().includes(order[r % n]) && guard++ < 20); if (r >= turns || s.alive().length < 2) return s.end(.3);
      w = order[r % n]; k = rules[r] ?? null; face = 1; wrote = paid = line_ = 0; at = new Map(); busy = new Map(); won = {}; pet = fool = -1; lock = 0; const l = s.rng.shuffle(Array.from({ length: N }, (_, i) => i)); for (const id of s.alive()) if (id !== w) at.set(id, l.pop()); if (k === 'chouchou') pet = l.pop(); if (k === 'clown') fool = l.pop();
      go = Math.round(Math.max(s.now(), s.at) + (k ? READ + 1300 : 2300)); end = go + secs * 1000; faceAt = go; foolAt = go + 2500; ph = 'wait'; const dark = k === 'panne' ? [0, 1, 2, 3].map(i => [Math.round(3000 + i * (secs - 4) * 250 + s.rng() * 2200), 1900 + s.rng.int(700)]) : null;
      s.all({ r, of: turns, w, k, go, end, pet, dark }); for (const [id, v] of at) s.to(id, { me: v });
    };
    const finish = () => { ph = 'fin'; s.all({ z: [...at], won }); s.after(3.8, start); };
    const prank = (i, kind, to = -1, id = null) => { const e = { i, kind, to, t0: s.now(), id, done: 0 }; busy.set(i, e); s.all({ p: [i, kind, Math.round(e.t0), to] }); return e; }, stop = i => { if (busy.delete(i)) s.all({ q: i }); };
    /** La bêtise part : elle rapporte à celui qui l'a faite. */
    const land = e => {
      const under = face && s.now() - faceAt > 250 ? 2 : 1; if (e.kind === DANCE) { e.done++; if (e.id !== null) { const v = under * mult(); add(e.id, v); s.to(e.id, { v, u: under > 1 }); } return; }
      busy.delete(e.i); s.all({ t: [e.i, e.kind, e.to, Math.round(s.now())] }); if (e.id === null) return; let v = GAIN[e.kind]; if (e.to >= 0) { v = e.to === pet ? 3 : who(e.to) !== undefined ? 2 : 0; if (e.to === pet) { pet = free(); s.after(.7, () => s.all({ pet })); } } v *= under * mult(); if (v) add(e.id, v); s.to(e.id, { v, u: under > 1 && v > 0 });
    };
    return {
      init: start,
      lost(id) { const i = at.get(id); at.delete(id); if (i !== undefined) stop(i); if (id === w && (ph === 'play' || ph === 'wait')) finish(); },
      on(id, d) {
        if (ph !== 'play') return; const now = s.now();
        if (id === w) {
          if (d.f === 0 || d.f === 1) { if (d.f === face) return; face = d.f; faceAt = now; s.all({ f: face, at: Math.round(now) }); return; }
          if (!Number.isInteger(d.x) || d.x < 0 || d.x >= N || !face || now < lock) return; const v = who(d.x);
          if (v !== undefined) { lock = now + 300; at.delete(v); busy.delete(d.x); add(w, 3 * mult()); add(v, -1); s.all({ c: [d.x, v, 3 * mult()] }); const R = r; s.after(KEEP / 1000, () => { if (R === r && ph === 'play' && s.alive().includes(v)) { const i = free(); at.set(v, i); s.to(v, { me: i }); } }); }
          else if (d.x === fool) { lock = now + 300; stop(d.x); add(w, mult()); s.all({ c: [d.x, -1, mult()] }); fool = -1; fool = free(); foolAt = now + 5000; } else { lock = now + SHUT; add(w, -1); s.all({ no: d.x }); } return;
        }
        const i = at.get(id); if (i === undefined) return; const e = busy.get(i);
        if (Number.isInteger(d.b)) { if (!e && d.b >= -1 && d.b < N && d.b !== i) prank(i, BALL, d.b, id); } else if (d.a !== undefined || d.d !== undefined) { const kind = d.a !== undefined ? PLANE : DANCE, on = d.a ?? d.d; if (on && !e) prank(i, kind, -1, id); else if (!on && e?.kind === kind) stop(i); }
      },
      tick() {
        const now = s.now(), dt = old ? Math.min(.2, (now - old) / 1000) : 0; old = now; if (ph === 'wait' && now >= go) ph = 'play'; if (ph !== 'play') return; if (now >= end) return finish();
        if (!face) { wrote += dt * PACE; const [i] = reach(text_.slice(r * 5, r * 5 + 5), wrote); let v = 0; while (wrote >= (paid + 1) * BIT) { paid++; v++; } if (i > line_) { line_ = i; v += 2; } if (v) { add(w, v * mult()); s.to(w, { v: v * mult() }); } }
        for (const e of [...busy.values()]) if (now - e.t0 >= LAST[e.kind] * 1000 * (e.done + 1)) land(e);
        if (fool >= 0 && now > foolAt) { const e = busy.get(fool); if (!face && !e && now - faceAt > 500) { prank(fool, s.rng() < .6 ? BALL : PLANE); foolAt = now + 3200 + s.rng() * 3000; } }
      },
    };
  },
  client: g => new Room(g),
  bot(b) {
    const slack = 1 - b.level; let w = -1, me = null, face = 1, faceAt = 0, go = 1e15, end = 0, next = 0, jobs = [], hold = 0, seen = [], lastX = 0; const later = (ms, f) => jobs.push([b.now() + ms, f]);
    /** Le prof a vu une bêtise, ou les regards qui la suivent : il hésite, puis il punit. */
    const suspect = (i, chance) => { if (b.rng() < chance) later(480 + b.rng() * (400 + slack * 500), () => { if (face && b.now() - lastX > 900) { lastX = b.now(); b.send({ x: i }); } }); };
    return {
      on(f, d) {
        if (f !== -1) return; const now = b.now(); if (d.r !== undefined) { w = d.w; me = null; face = 1; go = d.go; end = d.end; jobs = []; seen = []; hold = 0; next = d.go + 400 + b.rng() * 1200; } if (d.me !== undefined) { me = d.me; hold = 0; next = Math.max(next, now + 500 + b.rng() * 900); } if (d.c && d.c[1] === b.id) { me = null; hold = 0; }
        if (d.f !== undefined) { face = d.f; faceAt = now; if (w === b.id) { if (face) for (const e of seen) if (now - e[1] < 1300) suspect(e[0], .1 + b.level * .4); } else { if (face && hold) later(170 + b.rng() * (160 + slack * 420), () => { if (hold) { b.send(hold === PLANE ? { a: 0 } : { d: 0 }); hold = 0; } }); next = Math.max(next, now + (face ? 700 + b.rng() * 1500 : 250 + b.rng() * 800)); } }
        if (w === b.id && d.p) { if (face) suspect(d.p[0], (d.p[1] === DANCE ? .4 : .12) + b.level * .4); else if (d.p[1] !== DANCE) seen.push([d.p[0], now + 700]); else seen.push([d.p[0], now + 1500]); if (seen.length > 6) seen.shift(); } if (d.q !== undefined && w === b.id && !face) seen.push([d.q, now]); if (d.t && d.t[0] === me && hold === PLANE) hold = 0; if (d.z) { jobs = []; go = 1e15; hold = 0; }
      },
      tick() {
        const now = b.now(); for (const j of jobs.filter(j => now >= j[0])) { jobs.splice(jobs.indexOf(j), 1); j[1](); } if (now < go || now > end || now < next) return;
        if (w === b.id) { b.send({ f: face ? 0 : 1 }); next = now + (face ? 1500 + b.rng() * 2400 : 1100 + b.rng() * 1300); if (face && b.rng() < slack * .12) suspect(b.rng.int(N), 1); return; }
        if (me === null || hold) { next = now + 200; if (hold === DANCE && b.rng() < .05) { b.send({ d: 0 }); hold = 0; } return; }
        if (face) { if (b.rng() < .1 && now - faceAt > 500) b.send({ b: -1 }); next = now + 900 + b.rng() * 1200; return; }
        const x = b.rng(); if (x < .45) { b.send({ b: b.rng() < .75 ? -1 : b.rng.int(N) }); next = now + 1000 + b.rng() * 800; } else if (x < .8) { hold = PLANE; b.send({ a: 1 }); next = now + 2100 + b.rng() * 600; } else { hold = DANCE; b.send({ d: 1 }); next = now + 900; later(900 + b.rng() * 1500, () => { if (hold === DANCE) { b.send({ d: 0 }); hold = 0; } }); }
      },
    };
  },
};

const HAIR = ['#5B4636', '#2E2A2B', '#C9A35B', '#A3563B', '#7D7F88'].map(rgb), LABEL = ['Boulette', 'Avion', 'Danse'];
/** Les gestes innocents, tirés pour chaque élève : lever la main, bâiller, s'étirer, regarder ailleurs, se pencher sur son cahier. */
const MOVES = ['main', 'main', 'main', 'baille', 'etire', 'ailleurs', 'ailleurs', 'cahier', 'cahier', ''], SPAN = { main: 1900, baille: 1500, etire: 1100, ailleurs: 1300, cahier: 1600 };

class Room {
  constructor(g) { this.g = g; this.sc = new Scene(); this.sc.ground.mode = 3; this.r = -1; this.S = []; this.flights = []; this.stares = []; this.pops = new Map(); this.bits = []; this.nap = []; this.face = 1; this.faceAt = -9e9; this.me = null; this.wrote = 0; this.cams = {}; this.b = []; this.held = null; this.out = []; this.lessons = lessonsOf(g.seed, g.ids.length); this.pads(); }
  layout() { this.cams = {}; this.pads(); }
  close() { this.sc.close(); }
  get prof() { return this.w === this.g.id; }
  get on_() { const n = this.g.now(); return this.g.live() && n >= this.go && n < this.end && !this.fin; }
  pads() {
    const A = this.g.area, land = this.land = A.w > A.h * 1.1; if (land) { const w = 118, x = A.x + A.w - w - 6, h = Math.min(78, (A.h - 24) / 3); this.b = [0, 1, 2].map(i => ({ x, y: A.y + (A.h - h * 3 - 16) / 2 + i * (h + 8), w, h })); this.pen = { x, y: A.y + A.h * .2, w, h: A.h * .6 }; this.zone = { x: A.x + 100, y: A.y + 2, w: A.w - 100 - w - 14, h: A.h - 4 }; }
    else { const w = Math.min(A.w - 24, 440), x = A.x + (A.w - w) / 2, q = (w - 16) / 3; this.b = [0, 1, 2].map(i => ({ x: x + i * (q + 8), y: A.y + A.h - 84, w: q, h: 76 })); this.pen = { x, y: A.y + A.h - 84, w, h: 76 }; this.zone = { x: A.x, y: A.y + 74, w: A.w, h: A.h - 74 - 96 }; }
  }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = g.now(), t = performance.now();
    if (d.r !== undefined) { this.r = d.r; this.of = d.of; this.w = d.w; this.k = d.k; this.go = d.go; this.end = d.end; this.pet = d.pet; this.dark = d.dark; this.S = Array(N).fill(null); this.flights = []; this.stares = []; this.pops = new Map(); this.nap = []; this.face = 1; this.faceAt = -9e9; this.wrote = 0; this.fin = null; this.me = null; this.held = null; this.out = []; this.lock = 0; this.moves = []; this.won = {}; g.side = `${d.r + 1} sur ${d.of}`; g.sfx(this.prof ? 'flag' : 'go', { vol: .5 }); if (this.prof) g.buzz('twice'); }
    if (d.me !== undefined) { this.me = d.me; this.meAt = t; if (this.back) { this.back = 0; g.sfx('join', { vol: .6 }); g.buzz('click'); } }
    if (d.pet !== undefined) this.pet = d.pet;
    if (d.f !== undefined && !this.prof) this.turn(d.f, d.at);
    if (d.p) { const [i, k, t0, to] = d.p; if (i !== this.me || !this.S[i]) this.S[i] = { k, t0: Math.min(now, t0 + 120), to }; if (k === DANCE) this.stare(i, now, 6e4); }
    if (d.q !== undefined) { this.S[d.q] = null; const e = this.stares.find(e => e.i === d.q && e.b > now + 2000); if (e) e.b = now + 1100; }
    if (d.t) this.throw_(...d.t);
    if (d.v !== undefined) this.paid(d.v, d.u);
    if (d.c) { const [i, id, v] = d.c; this.S[i] = null; this.pops.set(i, { id, t }); this.chalk = null; const p = this.at2(i, 2.7); if (id >= 0) { this.out.push({ id, t }); g.sfx('crash', { vol: id === g.id || this.prof ? .9 : .45 }); if (id === g.id) { this.me = null; this.held = null; this.back = t + KEEP; g.buzz('fall'); g.fx.shake(16); } } else g.sfx('pop', { vol: .7 }); if (this.prof) { g.buzz('heavy'); g.gain(v, p.x, p.y - 20, { size: 40, color: COL[id >= 0 ? SLOT[id] : 8] }); this.lock = t + 300; } }
    if (d.no !== undefined) { this.pops.set(d.no, { id: null, t }); this.stare(d.no, now, 900); const p = this.at2(d.no, 1.6); if (this.prof) { g.sfx('bad', { vol: .7 }); g.buzz('heavy'); g.fx.text(p.x, p.y - 20, '\u22121', COL[1], 34); this.lock = t + SHUT; } else g.sfx('bad', { vol: .3 }); }
    if (d.z) { this.fin = { l: d.z, t }; this.won = d.won; this.held = null; this.face = 1; this.S = Array(N).fill(null); g.sfx('done', { vol: .7 }); g.buzz('heavy'); }
  }
  turn(v, at) { const g = this.g; if (v === this.face) return; this.face = v; this.faceAt = Math.min(g.now(), at ?? g.now()); if (this.prof) return; if (v) { g.sfx('warn', { vol: .55, rate: 1.2 }); if (this.held !== null) g.buzz('heavy'); else g.buzz('click'); } else g.sfx('tick', { vol: .5 }); }
  stare(i, a, ms) { this.stares.push({ i, a, b: a + ms }); if (this.stares.length > 14) this.stares.shift(); }
  throw_(i, k, to) {
    const g = this.g, now = performance.now(); this.S[i] = null; if (i === this.me && this.held?.k === PLANE) this.held = null; const a = seat(i), z = this.face ? -4.5 : -5.2, b = to >= 0 ? { ...seat(to), y: .95 } : k === BALL && !this.face ? { x: Math.sin(i * 7) * .5, z: -4.6, y: 1.5 } : { x: a.x * .55 + Math.sin(i * 5) * .7, z, y: 2.3 }; this.flights.push({ i, k, a, b, to, t: now, s: k === PLANE ? 1500 : 480 }); this.stare(i, g.now() + 80, 1700); g.sfx('swish', { vol: i === this.me ? .7 : .3, rate: k ? .8 : 1.5 }); if (i === this.me) g.buzz('click');
    if (this.prof && !this.face) this.nap.push({ x: clamp(.5 - a.x / 9 + (Math.random() - .5) * .16, .08, .92), y: .3 + Math.random() * .4, k, t: now + (k ? 500 : 380) });
  }
  paid(v, under) { const g = this.g; if (this.prof) { if (v) { g.note(4 + (this.tune = ((this.tune ?? 0) + 1) % 7), { vol: .5 }); const p = this.pen; g.gain(v, p.x + p.w * (.3 + Math.random() * .4), p.y - 14, { size: 26 }); } return; } if (this.me === null) return; const p = this.at2(this.me, 1.9); if (!v) { g.fx.text(p.x, p.y, 'Diversion', T.ink, 18); return; } g.gain(v, p.x, p.y, { size: under ? 42 : 30 }); g.note(6 + v, { vol: .6 }); if (under) { g.sfx('zap', { vol: .4 }); g.buzz('heavy'); g.fx.text(p.x, p.y - 34, 'Sous son nez !', COL[1], 19); } }
  /** Un élève du monde vers l'écran. */
  at2(i, y = 1) { if (!this.sc.vp) return { x: this.g.W / 2, y: this.g.H / 2 }; const a = seat(i), f = this.prof ? -1 : 1; return this.sc.spot(a.x * f, y, a.z * f); }
  pick(p) { let best = -1, d = 1e9; const R = Math.max(30, this.unit * DX * .52); for (let i = 0; i < N; i++) { const q = this.at2(i, .75), k = Math.hypot(q.x - p.x, q.y - p.y); if (k < d) { d = k; best = i; } } return d < R ? best : -1; }
  down(p) {
    const g = this.g; if (!this.on_) return; if (this.prof) { if (inRect(p, this.pen, 8)) { this.held = { id: p.id, k: 9 }; this.look(0); return; } if (this.face) { const i = this.pick(p); if (i >= 0) this.blame(i); } return; }
    if (this.me === null || this.S[this.me]) return; const i = this.b.findIndex(b => inRect(p, b, 5)); if (i >= 0) return this.act(i, -1, p.id); const s = this.pick(p); if (s >= 0 && s !== this.me) this.act(BALL, s, p.id);
  }
  up(p) { if (!this.held || p && this.held.id !== p.id) return; const k = this.held.k; this.held = null; if (k === 9) this.look(1); else this.quit(k); }
  cancel() { if (this.held) this.up(); }
  /** Je tourne le dos, ou je fais face. */
  look(v) { const g = this.g; if (this.face === v) return; this.face = v; this.faceAt = g.now(); if (!v) this.nap = []; g.send({ f: v }); g.buzz('click'); g.sfx(v ? 'swish' : 'tick', { vol: .5 }); }
  blame(i) { const g = this.g, t = performance.now(); if (t < (this.lock ?? 0)) return; this.lock = t + 350; this.chalk = { i, t }; g.send({ x: i }); g.sfx('swish', { vol: .5, rate: 1.7 }); g.buzz('tick'); }
  act(k, to, id) { const g = this.g; this.S[this.me] = { k, t0: g.now(), to }; g.send(k === BALL ? { b: to } : k === PLANE ? { a: 1 } : { d: 1 }); if (k === DANCE) this.stare(this.me, g.now(), 6e4); if (k !== BALL) this.held = { id, k }; g.buzz('tick'); g.sfx('tap', { vol: .35 }); }
  quit(k) { const g = this.g; if (this.me === null || this.S[this.me]?.k !== k) return; this.S[this.me] = null; g.send(k === PLANE ? { a: 0 } : { d: 0 }); const e = this.stares.find(e => e.i === this.me && e.b > g.now() + 2000); if (e) e.b = g.now() + 900; }
  /** Le geste du moment pour cet élève : le même calcul sur tous les téléphones. */
  move(i, now) {
    const L = this.k === 'vacances' ? 1900 : 3300, t = now - (this.go ?? 0) + 60000 + i * 1277 % L, n = Math.floor(t / L); let m = this.moves[i]; if (m?.n !== n) { const r = rng(mix(this.g.seed + this.r * 31, i * 4096 + n % 4096)), k = this.k === 'interro' ? 'cahier' : r.pick(MOVES); m = this.moves[i] = { n, k, d: r() * Math.max(0, L - (SPAN[k] ?? 0)), v: r() < .5 ? -1 : 1 }; } const u = m.k ? (t - n * L - m.d) / SPAN[m.k] : -1; return u > 0 && u < 1 ? { k: m.k, u, v: m.v } : null;
  }
  /** Un élève, avec ses bras, ses cheveux et ce qu'il est en train de faire. */
  kid(i, x, z, a, col, now, { y = 0, party = 0 } = {}) {
    const { sc } = this, p = this.S[i], e = p ? null : this.move(i, now), s = .92, u = p ? (now - p.t0) / 1000 : 0; let arm = 0, sw = 0, up = y, lean = 0, yawn = 0, both = 0, turn = 0, squash = 0, paper = 0, side = i % 2 ? 1 : -1;
    if (p?.k === BALL) { arm = clamp(u / .22, 0, 1); sw = clamp((u - .58) / .14, 0, 1); paper = u > .3 && u < .74; } else if (p?.k === PLANE) { both = clamp(u / .2, 0, 1); lean = .1; if (u > 1.35) { both = 0; arm = clamp((u - 1.35) / .15, 0, 1); sw = clamp((u - 1.58) / .1, 0, 1); paper = 2; } } else if (p?.k === DANCE || party) { const v = p ? clamp(u / .16, 0, 1) : party; up += v * (.62 + Math.abs(Math.sin(now / 130)) * .3); turn = Math.sin(now / 210 + i) * .8 * v; both = v; }
    else if (e) { const v = Math.min(1, Math.min(e.u, 1 - e.u) * 6); if (e.k === 'main') arm = v; else if (e.k === 'baille') yawn = v; else if (e.k === 'etire') { up += v * .16; both = v; squash = -.25 * v; } else if (e.k === 'ailleurs') turn = v * e.v * .9; else lean = v * .12; }
    if (!p && !party) for (const q of this.stares) if (now > q.a + (i * 37 % 160) && now < q.b && near(i, q.i)) { const A = seat(i), B = seat(q.i), f = this.prof ? -1 : 1, d = Math.atan2((B.z - A.z) * f, (B.x - A.x) * f) - a; turn = Math.atan2(Math.sin(d), Math.cos(d)); }
    const jump = this.pops.get(i), jt = jump ? (performance.now() - jump.t) / 1000 : 9; if (jt < .5) up += Math.sin(jt / .5 * Math.PI) * .7;
    a += turn; const c = Math.cos(a), n = Math.sin(a); x += c * lean; z += n * lean; hero(sc, x, up, z, a, col, { s, squash: squash + (jt < .5 ? -.2 : 0) }); const put = craft(sc, x, up, z, a, s), skin = tint(col, -.12), h = HAIR[(i * 7 + (i >> 2)) % 5], kind = (i * 3 + (i >> 1)) % 5;
    if (kind === 0) put('box', -.08, .94, 0, .92, .24, 1.06, h, { b: .1 }); else if (kind === 1) { put('box', -.1, .92, 0, .9, .16, 1.04, h, { b: .07 }); for (const d of [-.56, .56]) put('ball', -.12, .72, d, .42, .42, .42, h, { b: 0 }); } else if (kind === 2) { put('cyl', -.06, .94, 0, .96, .22, .96, h, { b: .08 }); put('cyl', .34, 1, 0, .5, .07, .76, h, { b: .03 }); } else if (kind === 3) for (let k = -1; k < 2; k++) put('cone', -.05 + Math.abs(k) * -.06, .92, k * .28, .42, .42, .42, h, { b: 0 }); else { put('box', -.12, .93, 0, .86, .14, 1.02, h, { b: .06 }); put('ball', -.2, 1, 0, .5, .46, .5, h, { b: 0 }); }
    if (yawn > .15) put('ball', .47, .3, 0, .16, .3 * yawn, .34 * yawn, INK, { b: 0 });
    if (arm > .05 && sw < .6) { put('box', .02, .5, side * .6, .24, .9 * arm, .22, skin, { b: .08 }); if (paper === true || paper === 1) put('ball', .02, .5 + .9 * arm, side * .6, .3, .3, .3, PAPER, { b: 0 }); if (paper === 2) this.dart(put, .05, .55 + .9 * arm, side * .6); } else if (sw >= .6) put('box', .5, .62, side * .6, .8, .22, .22, skin, { b: .08 });
    if (both > .05) if (p?.k === PLANE) { const w = Math.sin(now / 70) * .08; for (const d of [-1, 1]) put('box', .62, .42, d * (.2 + w), .5, .18, .18, skin, { b: .06 }); put('box', .86, .5, 0, .34, .05, .4 - Math.abs(w) * 2, PAPER, { b: .01 }); } else for (const d of [-1, 1]) put('box', .02, .5, d * .62, .22, .75 * both, .2, skin, { b: .07 }); return up;
  }
  dart(put, f, h, d) { put('box', f, h, d, .62, .1, .07, tint(PAPER, -.12), { b: .01 }); for (const k of [-1, 1]) put('box', f - .08, h + .08, d + k * .14, .46, .03, .24, PAPER, { b: .01 }); }
  frame(P, Z, pitch, fov = .46) {
    const { g, sc } = this, key = [g.W, g.H, Z.x, Z.y, Z.w, Z.h, this.prof].join(); let k = this.cams[key]; if (!k) {
      const mid = i => (Math.min(...P.map(e => e[i])) + Math.max(...P.map(e => e[i]))) / 2; let X = mid(0), z = mid(2), d = 24; for (let i = 0; i < 18; i++) { sc.view(X, 0, z, d, pitch, g.W, g.H, fov); const p = P.map(e => sc.spot(...e)), x0 = Math.min(...p.map(e => e.x)), x1 = Math.max(...p.map(e => e.x)), y0 = Math.min(...p.map(e => e.y)), y1 = Math.max(...p.map(e => e.y)), q = sc.spot(X + 1, 0, z).x - sc.spot(X, 0, z).x; X -= (Z.x + Z.w / 2 - (x0 + x1) / 2) / q; z -= (Z.y + Z.h / 2 - (y0 + y1) / 2) / (q * Math.sin(pitch)); d *= Math.max((x1 - x0) / (Z.w - 8), (y1 - y0) / (Z.h - 6)); }
      k = this.cams[key] = { X, z, d };
    } sc.view(k.X, 0, k.z, k.d, pitch, g.W, g.H, fov); sc.far = k.d * 4; this.unit = sc.spot(1, 0, 0).x - sc.spot(0, 0, 0).x;
  }
  room(now) {
    const { sc, prof } = this, f = prof ? -1 : 1, floor = rgb(T.dark ? '#474C57' : '#FFFFFF'), wood = rgb(T.dark ? '#7A5A3A' : '#C99E68'), wall = rgb(T.dark ? '#2B2F37' : '#D3D8E0'); sc.put('box', 0, -.3, (prof ? 0 : -.7) * 1, 10.2, .3, prof ? 9.6 : 11.2, floor, { b: .12 });
    if (!prof) { sc.put('box', 0, 0, -5.9, 10.2, 4, .3, wall, { b: .08, pat: 4 }); sc.put('box', 0, 1.35, -5.72, 7.6, 2.35, .14, wood, { b: .05 }); sc.put('box', 0, 1.47, -5.66, 7.3, 2.1, .14, rgb('#23272F'), { b: .03 }); } else { sc.put('box', 0, 0, -4.7, 10.2, 2.6, .3, wall, { b: .08, pat: 4 }); for (const x of [-3, 0, 3]) { sc.put('box', x, .9, -4.56, 1.9, 1.3, .12, tint(wood, .2), { b: .04 }); sc.put('box', x, .98, -4.5, 1.7, 1.12, .12, rgb(T.dark ? '#31506A' : '#BFDCE8'), { b: .02 }); } }
    for (let i = 0; i < N; i++) { const a = seat(i), x = a.x * f, z = a.z * f, d = z - .82 * f; sc.put('box', x, .42, d, 1.3, .1, .72, wood, { b: .04 }); sc.put('box', x, 0, d, 1.02, .42, .46, tint(wood, -.28), { b: .04 }); if (this.S[i]?.k !== PLANE) sc.put('box', x + .1, .52, d + .02 * f, .44, .03, .34, PAPER, { b: .01 }); if (i % 3 === 0) sc.put('box', x - .42, .52, d, .1, .07, .32, rgb(COL[[1, 2, 3, 5, 6, 7][i % 6]]), { b: .02 }); }
  }
  /** La scène entière, vue du fond de la classe ou depuis le bureau du prof. */
  scene(c, dt, now) {
    const { g, sc, prof } = this, t = performance.now(), f = prof ? -1 : 1, base = rgb(T.dark ? '#A9AFBA' : '#C6CAD2'), Z = this.demo ? g.area : this.zone; this.frame(prof ? [-1, 1].flatMap(d => [[d * 3.9, 0, 3.1], [d * 4, 2.2, -4]]) : [-1, 1].flatMap(d => [[d * 3.85, 0, 4.3], [d * 4.1, 3.7, -5.7]]), Z, this.land ? .66 : .8); sc.clear(); this.room(now); const shown = this.fin ? new Map(this.fin.l.map(([id, i]) => [i, id])) : null, fa = this.fin ? clamp((t - this.fin.t) / 300, 0, 1) : 0;
    for (let i = 0; i < N; i++) { const a = seat(i), q = this.pops.get(i), id = shown?.get(i), qt = q ? (t - q.t) / 1000 : 9, col = id !== undefined ? PAL[SLOT[id]] : q && qt < 1.9 && q.id !== null ? (q.id < 0 ? tint(base, -.35) : PAL[SLOT[q.id]]) : i === this.me && !prof && now < this.go + 1200 ? PAL[SLOT[g.id]] : base; const x = a.x * f, z = a.z * f; if (i === this.me && !prof) sc.put('cyl', x, .01, z, 1.42, .05, 1.42, PAL[SLOT[g.id]], { b: .02 }); this.kid(i, x, z, -Math.PI / 2 * f, col, now, { party: id !== undefined ? fa : 0 }); if (i === this.pet) { for (const d of [-1, 1]) sc.put('box', x + d * .3, 1.16 + Math.sin(now / 200) * .05, z, .46, .5, .16, PAL[4], { b: .07, yaw: d * .5 }); sc.put('ball', x, 1.27 + Math.sin(now / 200) * .05, z, .26, .28, .28, tint(PAL[4], -.3), { b: 0 }); } }
    if (!prof) { const u = clamp((now - this.faceAt) / 200, 0, 1), k = this.face ? u : 1 - u, a = lerp(-Math.PI / 2, Math.PI / 2, ease.io(k)), x = this.face ? this.px ?? 0 : Math.sin(now / 900) * 2.2; this.px = this.face ? x : lerp(this.px ?? 0, x, Math.min(1, dt * 5)); const col = PAL[SLOT[this.w]]; hero(sc, this.px, 0, -4.35, a, col, { s: 1.75, t: now / 1000, run: this.face ? 0 : .25 }); const put = craft(sc, this.px, 0, -4.35, a, 1.75); put('box', -.14, .93, 0, .8, .16, 1.04, [.86, .87, .9], { b: .07 }); put('ball', -.2, 1.02, 0, .5, .48, .5, [.86, .87, .9], { b: 0 }); for (const d of [-1, 1]) put('box', .5, .86, d * .22, .1, .08, .3, INK, { b: .02 }); if (!this.face) put('box', .3, .7, .66, .22, .7 + Math.sin(now / 90) * .12, .2, tint(col, -.2), { b: .08 }); }
    // Ceux qui sont au coin
    this.out = this.out.filter(e => t - e.t < KEEP); if (!prof) this.out.forEach((e, i) => { const x = i % 2 ? -3.75 : 3.75; hero(sc, x, 0, -4.9 + (i >> 1) * 1.1, -Math.PI / 2, PAL[SLOT[e.id]], { s: .92 }); });
    this.flights = this.flights.filter(e => t - e.t < e.s); for (const e of this.flights) { const u = (t - e.t) / e.s, x = lerp(e.a.x, e.b.x, u) * f, z = lerp(e.a.z, e.b.z, u) * f; if (e.k === BALL) sc.put('ball', x, lerp(1.4, e.b.y, u) + Math.sin(u * Math.PI) * 1.1, z, .3, .3, .3, PAPER, { b: 0 }); else { const w = Math.sin(u * 5) * .8, a = Math.atan2((e.b.z - e.a.z) * f, (e.b.x - e.a.x) * f) + Math.cos(u * 5) * .35; this.dart(craft(sc, x + w, lerp(1.6, e.b.y + .3, u) + Math.sin(u * Math.PI) * .9, z, a, 1.3), 0, 0, 0); } if (u > .9 && !e.hit) { e.hit = 1; g.sfx(e.to >= 0 ? 'pop' : 'place', { vol: .45, rate: e.k ? 1.4 : 1 }); if (e.to >= 0) { this.pops.set(e.to, { id: null, t, soft: 1 }); this.stare(e.to, now + 60, 1500); if (e.to === this.me) { g.buzz('heavy'); g.fx.shake(6); } } for (let i = 0; i < 4; i++) this.bits.push({ x: e.b.x * f, y: e.b.y, z: e.b.z * f, u: (Math.random() - .5) * 3, v: 2 + Math.random() * 2, w: Math.random() * 2 * f, t: 0 }); } }
    this.bits = this.bits.filter(b => { b.t += dt; b.v -= 14 * dt; b.x += b.u * dt; b.y += b.v * dt; b.z += b.w * dt; if (b.y < 0) return false; sc.put('box', b.x, b.y, b.z, .13, .13, .13, PAPER, { b: .02 }); return true; });
    if (this.chalk) { const a = seat(this.chalk.i), u = (t - this.chalk.t) / 200; if (u > 1) this.chalk = null; else sc.put('box', lerp(0, a.x * f, u), lerp(2.4, .9, u), lerp(5, a.z * f, u), .3, .16, .16, PAPER, { b: .04, yaw: t / 50 }); }
    return sc.render(c, this.q ?? fine.q);
  }
  /** Le tableau, quand je tourne le dos à la classe : je ne vois que ma leçon, et ce qui s'écrase dessus. */
  board(c, k) {
    const { g } = this, Z = this.zone, t = performance.now(), l = this.lessons.slice(this.r * 5, this.r * 5 + 5), [i, n] = reach(l, this.wrote), x = Z.x + 8, w = Z.w - 16, h = Z.h - 4, y = Z.y - (1 - k) * (h + 20); c.save(); c.beginPath(); c.rect(Z.x - 4, Z.y - 4, Z.w + 8, Z.h + 8); c.clip(); box(c, x, y, w, h, 18, T.dark ? '#7A5A3A' : '#C99E68'); box(c, x + 8, y + 8, w - 16, h - 16, 12, '#23272F'); const z = this.land ? 25 : 31; c.font = `700 ${z}px Lexend, sans-serif`; const rows = ['']; for (const m of l[i].split(' ')) { const s = rows.at(-1) ? rows.at(-1) + ' ' + m : m; if (c.measureText(s).width > w - 60 && rows.at(-1)) rows.push(m); else rows[rows.length - 1] = s; }
    let left = Math.floor(n); const Y = y + h * .42 - (rows.length - 1) * z * .65; rows.forEach((s, j) => { const X = x + 30, yy = Y + j * z * 1.35; text(c, s, X, yy, z, '#454B57', { w: 700, al: 'left' }); const a = s.slice(0, Math.max(0, left)); if (a) text(c, a, X, yy, z, '#F2F3F5', { w: 700, al: 'left' }); if (left > 0 && left <= s.length) box(c, X + c.measureText(a).width + 2, yy + z * .1 + Math.sin(t / 60) * 3, 16, 7, 3, '#fff'); left -= s.length + 1; });
    this.nap = this.nap.filter(e => t - e.t < 2600); for (const e of this.nap) { const u = (t - e.t) / 1000; if (u < 0) continue; const X = x + 20 + e.x * (w - 40), yy = y + e.y * h + Math.max(0, u - .25) ** 2 * 320, s = 1 + Math.max(0, .12 - u) * 5; if (e.k) { c.save(); c.translate(X, yy); c.rotate(-.5 + u * .7); c.fillStyle = '#F2F3F5'; c.beginPath(); c.moveTo(0, -26); c.lineTo(18, 18); c.lineTo(3, 9); c.lineTo(0, 20); c.lineTo(-3, 9); c.lineTo(-18, 18); c.fill(); c.restore(); } else { dot(c, X, yy, 15 * s, '#F2F3F5'); line(c, '#C6CAD2', 2.5, [X - 7, yy - 4], [X + 2, yy + 1], [X + 8, yy - 6]); line(c, '#C6CAD2', 2.500, [X - 5, yy + 6], [X + 5, yy + 7]); } if (u < 1.2) { c.globalAlpha = Math.min(1, (1.2 - u) * 3); text(c, 'hi hi hi', clamp(X, x + 50, x + w - 50), y + 34, 16, '#E4AF33', { w: 700 }); c.globalAlpha = 1; } }
    c.restore();
  }
  icon(c, k, x, y, s, col) {
    if (k === BALL) { dot(c, x, y, s * .52, col); c.globalAlpha *= .35; line(c, T.bg, s * .1, [x - s * .25, y - s * .1], [x + s * .05, y + s * .06], [x + s * .25, y - s * .2]); line(c, T.bg, s * .1, [x - s * .14, y + s * .24], [x + s * .2, y + s * .24]); c.globalAlpha /= .35; } else if (k === PLANE) { c.fillStyle = col; c.beginPath(); c.moveTo(x + s * .7, y - s * .5); c.lineTo(x - s * .7, y); c.lineTo(x - s * .15, y + s * .1); c.lineTo(x - s * .02, y + s * .6); c.fill(); c.strokeStyle = T.bg; c.lineWidth = s * .07; c.beginPath(); c.moveTo(x - s * .12, y + s * .1); c.lineTo(x + s * .68, y - s * .48); c.stroke(); } else { const j = Math.abs(Math.sin(performance.now() / 180)) * s * .14; box(c, x - s * .7, y + s * .42, s * 1.4, s * .16, s * .05, col); box(c, x - s * .32, y - s * .3 - j, s * .64, s * .64, s * .14, col); line(c, col, s * .13, [x - s * .36, y - j], [x - s * .62, y - s * .42 - j]); line(c, col, s * .13, [x + s * .36, y - j], [x + s * .62, y - s * .42 - j]); }
  }
  draw(c, dt) {
    const g = this.g, A = g.area, now = g.now(), t = performance.now(), { prof, land } = this; if (!g.demo) fine.feel(dt); if (this.r < 0) return; if (this.on_ && !this.face) this.wrote += dt * PACE; if (this.pilot) this.auto(now, t); if (!this.scene(c, dt, now)) text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, g.H / 2, 18, T.ink, { max: g.W - 40 });
    if (!prof) { const a = this.sc.spot(-3.5, 2.9, -5.6), b = this.sc.spot(3.5, 2.9, -5.6), l = this.lessons.slice(this.r * 5, this.r * 5 + 5), [i, n] = reach(l, this.wrote), s = l[i].slice(0, Math.floor(n)), z = clamp((b.x - a.x) / 20, 10, 20), W = b.x - a.x; if (s) { c.font = `700 ${z}px Lexend, sans-serif`; const cut = c.measureText(l[i]).width > W ? l[i].lastIndexOf(' ', Math.floor(l[i].length * .55)) : 99; text(c, s.slice(0, cut), a.x, a.y, z, '#F2F3F5', { w: 700, al: 'left' }); if (s.length > cut) text(c, s.slice(cut + 1), a.x, a.y + z * 1.3, z, '#F2F3F5', { w: 700, al: 'left' }); } }
    // Panne de courant : on ne distingue presque plus rien, sauf qui a la lampe
    const d = this.dark?.find(([a, l]) => now - this.go > a && now - this.go < a + l); if (d && !this.fin) { const Z = this.zone; if (this.lit !== d) { this.lit = d; g.sfx('zap', { vol: .5, rate: .6 }); } c.globalAlpha = prof ? .94 : .6; c.fillStyle = '#0B0D11'; c.fillRect(0, Z.y - (land ? 20 : 4), g.W, Z.h + (land ? 40 : 10)); c.globalAlpha = 1; if (prof && this.face) { text(c, 'Panne de courant', Z.x + Z.w / 2, Z.y + Z.h / 2 - 14, 24, '#F2F3F5', { w: 800 }); text(c, 'La classe en profite', Z.x + Z.w / 2, Z.y + Z.h / 2 + 18, 15, '#A9AFBA'); } }
    if (this.on_ && !this.face && t - (this.tk ?? 0) > 170) { this.tk = t; g.sfx('tick', { vol: prof ? .25 : .16, rate: 1.4 + Math.random() * .5 }); }
    this.over(c, now, t); if (prof) { const k = clamp((now - this.faceAt) / 150, 0, 1), u = this.face ? 1 - k : k; if (u > 0 && !this.fin) this.board(c, ease.io(u)); }
    this.hud(c, now, t);
    const w0 = this.go - (this.k ? READ + 1300 : 2300), age = now - w0; if (now < this.go && age > 0) { if (this.k) announce(c, g, { k: this.k }, age, { x: A.x, y: A.y + 40, w: A.w, h: A.h - 60 }, A.y + 14); }
  }
  /** Les noms au-dessus des têtes : moi, le prof, ceux qu'on a pris, et tout le monde à la fin. */
  over(c, now, t) {
    const { g, prof } = this, tag = (p, s, col, ink, z = 14) => { c.font = `700 ${z}px Lexend, sans-serif`; const w = c.measureText(s).width + 16; p = { x: clamp(p.x, w / 2 + 4, g.W - w / 2 - 4), y: p.y }; box(c, p.x - w / 2, p.y - z * .8, w, z * 1.6, 7, col); text(c, s, p.x, p.y + .5, z, ink, { w: 700 }); };
    if (!prof) { const p = this.sc.spot(this.px ?? 0, 2.35, -4.35); if (now < this.go + 2500 || this.fin) tag(p, g.name(this.w), g.color(this.w), onColor(this.w)); } if (this.fin) { const k = clamp((t - this.fin.t) / 260, 0, 1); for (const [id, i] of this.fin.l) { const p = this.at2(i, 2.5), v = this.won[id] ?? 0; if (k > .5) tag(p, `${id === g.id ? 'Toi' : g.name(id)} ${v < 0 ? '\u2212' : '+'}${Math.abs(v)}`, g.color(id), onColor(id), 15); } return; }
    for (const [i, q] of this.pops) { const u = (t - q.t) / 1000; if (u > 1.9 || q.id === null) { if (u > 2) this.pops.delete(i); continue; } if (q.soft) continue; tag(this.at2(i, 2.1), q.id < 0 ? 'Un vrai cancre' : q.id === g.id ? 'Toi' : g.name(q.id), q.id < 0 ? T.ink : g.color(q.id), q.id < 0 ? T.bg : onColor(q.id)); }
    if (this.me !== null && !prof) { const p = this.at2(this.me, 1.75), b = Math.sin(t / 200) * 3; c.fillStyle = g.color(g.id); c.beginPath(); c.moveTo(p.x - 8, p.y - 10 + b); c.lineTo(p.x + 8, p.y - 10 + b); c.lineTo(p.x, p.y + b); c.fill(); if (now < this.go + 1500) tag({ x: p.x, y: p.y - 23 + b }, 'Toi', g.color(g.id), onColor(g.id)); }
  }
  hud(c, now, t) {
    const { g, prof, land } = this, A = g.area, x = land ? A.x + 54 : A.x + A.w / 2, wait = now < this.go, left = Math.max(0, Math.ceil((this.end - now) / 1000)), mw = land ? 108 : A.w - 40; let s, col = T.ink, sub = '';
    if (this.fin) { s = land ? 'Fin du cours' : 'Fin du cours'; const v = this.won[this.w] ?? 0; sub = `${prof ? 'Toi' : g.name(this.w)}, ${Math.abs(v) > 1 ? `${v} points` : `${v} point`}`; } else if (wait) { s = prof ? 'Tu es le prof' : `${g.name(this.w)} fait cours`; col = g.color(this.w); sub = prof ? 'Trouve les cancres' : 'Fonds-toi dans la classe'; } else if (this.back) { s = 'Pincé !'; col = COL[1]; sub = 'On te change de place'; } else if (prof) { s = this.face ? 'Qui fait le malin ?' : 'Tu écris'; sub = this.face ? 'Touche un élève pour le punir' : 'Lâche pour te retourner'; } else { s = this.face ? 'Le prof regarde !' : 'Le prof écrit'; col = this.face ? COL[1] : T.dark ? '#A9C95B' : '#6F9120'; sub = ''; }
    if (!(wait && this.k && this.go - now > 1450)) { if (land) { this.wrap(c, s, x, A.y + 40, 18, mw, col, 800); if (sub) this.wrap(c, sub, x, A.y + 104, 13, mw, T.sub, 600); } else { text(c, s, x, A.y + 18, 23, col, { w: 800, max: mw }); if (sub) text(c, sub, x, A.y + 42, 14, T.sub, { w: 600, max: mw }); } }
    if (!wait && !this.fin) { if (this.k) { if (land) { } else if (!sub) chip(c, g, { k: this.k }, 9e3, A.y + 44); } const k = (this.end - now) / (this.end - this.go); if (land) { text(c, String(left), x, A.y + A.h - 30, 26, left < 6 ? COL[1] : T.ink, { w: 800 }); } else { box(c, A.x + 12, A.y + 60, A.w - 24, 5, 2.5, T.line); box(c, A.x + 12, A.y + 60, Math.max(5, (A.w - 24) * k), 5, 2.5, left < 6 ? COL[1] : T.ink); } if (left < 6 && left !== this.sec && left > 0) { this.sec = left; g.sfx('tick', { vol: .5 }); } }
    if (this.fin) return; if (prof) { const b = this.pen, on = !this.face; box(c, b.x, b.y, b.w, b.h, 18, on ? COL[3] : T.ink); const ink = on ? '#16181D' : T.bg; c.globalAlpha = wait ? .5 : 1; text(c, 'Écrire', b.x + b.w / 2, b.y + b.h / 2 - 9, 22, ink, { w: 800 }); text(c, on ? 'lâche pour voir' : 'maintiens', b.x + b.w / 2, b.y + b.h / 2 + 16, 13, ink, { w: 600, max: b.w - 12 }); c.globalAlpha = 1; return; }
    const busy = this.me === null ? null : this.S[this.me]; this.b.forEach((b, i) => { const on = busy?.k === i, dim = wait || this.me === null || busy && !on; c.globalAlpha = dim ? .4 : 1; box(c, b.x, b.y, b.w, b.h, 16, on ? g.color(g.id) : T.panel); if (on && i !== DANCE) { const k = clamp((now - busy.t0) / 1000 / LAST[i], 0, 1); c.save(); c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.clip(); c.globalAlpha = .3; c.fillStyle = '#000'; c.fillRect(b.x, b.y, b.w * k, b.h); c.restore(); } const ink = on ? onColor(g.id) : T.ink; this.icon(c, i, b.x + b.w * (land ? .27 : .32), b.y + b.h * .4, 25, ink); text(c, `+${GAIN[i] * (this.k === 'double' || this.k === 'interro' ? 2 : 1)}`, b.x + b.w * .7, b.y + b.h * .4, 21, ink, { w: 800 }); text(c, LABEL[i], b.x + b.w / 2, b.y + b.h - 13, 13, ink, { w: 600 }); c.globalAlpha = 1; });
    if (this.back && this.back > t) { const n = Math.ceil((this.back - t) / 1000), y = land ? A.y + A.h * .5 : this.zone.y + this.zone.h * .5, X = this.zone.x + this.zone.w / 2; box(c, X - 32, y - 32, 64, 64, 18, T.ink); text(c, String(n), X, y + 2, 32, T.bg, { w: 800 }); }
  }
  wrap(c, s, x, y, z, w, col, W) { c.font = `${W} ${z}px Lexend, sans-serif`; const l = ['']; for (const m of s.split(' ')) { const v = l.at(-1) ? l.at(-1) + ' ' + m : m; if (c.measureText(v).width > w && l.at(-1)) l.push(m); else l[l.length - 1] = v; } l.forEach((e, i) => text(c, e, x, y + (i - (l.length - 1) / 2) * z * 1.25, z, col, { w: W, max: w })); }
  /** Partie jouée toute seule, pour les essais. */
  auto(now, t) {
    if (!this.on_ || t < (this.nextA ?? 0)) return; if (this.prof) { if (!this.face) { this.look(1); this.held = null; this.nextA = t + 700; this.sus = this.stares.filter(e => e.b > now).map(e => e.i).pop(); } else if (this.sus !== undefined) { this.blame(this.sus); this.sus = undefined; this.nextA = t + 900; } else { this.look(0); this.nextA = t + 2600; } return; }
    if (this.me === null) return; if (this.held) { if (this.face || this.held.k === DANCE) this.up(); this.nextA = t + 300; return; } if (!this.face && !this.S[this.me]) { const k = Math.floor(Math.random() * 3); this.act(k, -1, 77); this.nextA = t + (k === PLANE ? 2000 : 1100); }
  }
}
classe.demo = [6, (c, t) => {
  const back = t < 2.6 || t > 5.2, u = back ? 0 : 1, wood = T.dark ? '#7A5A3A' : '#C99E68'; box(c, 10, 8, 80, 34, 5, wood); box(c, 13, 11, 74, 28, 3, '#23272F'); const n = clamp(t / 2.6, 0, 1); line(c, '#F2F3F5', 2, [19, 18], [19 + 30 * clamp(n * 2, 0, 1), 18]); if (n > .5) line(c, '#F2F3F5', 2, [19, 25], [19 + 22 * clamp(n * 2 - 1, 0, 1), 25]);
  block(c, 56, 24, 20, 2); if (u) eyes(c, 66, 33, 3.4, -.4, .6); const f = k01(t, 1.1, 1.6), G = T.dark ? '#A9AFBA' : '#A4ABB7'; [0, 1, 2, 3].forEach(i => { const x = 8 + i * 22.500, me = i === 1, up = t > .6 && t < 1.15 && me || i === 3 && t > 3 && t < 4.6; if (up) box(c, x + 13, 60, 4, 12, 2, me ? COL[1] : G); box(c, x, 66, 17, 17, 4, me ? COL[1] : G); box(c, x - 1.500, 84, 20, 5, 2, wood); });
  if (t > 1.1 && t < 1.6) dot(c, lerp(45, 66, f), lerp(60, 30, f) - Math.sin(f * Math.PI) * 14, 3, T.dark ? '#F2F3F5' : '#868C96'); if (t > 1.6 && t < 2) { const k = k01(t, 1.6, 2); for (const d of [-1, 0, 1]) dot(c, 66 + d * 9 * k, 28 - k * 6 + Math.abs(d) * 4, 1.6 * (1 - k), T.dark ? '#F2F3F5' : '#868C96'); } if (u) text(c, '?', 86, 60 - Math.sin(t * 4) * 1.500, 15, COL[1], { w: 800 });
}];
