import { Emitter, rng, mix, newSeed, nextSeed } from '../core/util.js';
import { GAMES, MODES, byId } from '../modes/index.js';
import { papers, brief, grade, means } from '../modes/examen.js';
import { PROTO } from '../version.js';

export const MAX = 6;
const BOTS = ['Anni', 'Paul', 'Gunta', 'Oskar', 'Marcel', 'Otti'];
const LEAD = 4600;                       // carte de règle, puis 3, 2, 1
const clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Joueur';
export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.random() * 23 | 0]).join('');

/** Les jeux déjà lancés sur ce téléphone, du plus ancien au plus récent : le hasard sert d'abord ce qu'on n'a pas vu, puis ce qu'on a vu il y a longtemps. */
const memory = () => { try { return JSON.parse(localStorage.getItem('blocaille.deja')) ?? []; } catch { return []; } };
const saw = id => { try { localStorage.setItem('blocaille.deja', JSON.stringify([...memory().filter(i => i !== id), id])); } catch { } };
const unseen = (pool, n) => { const l = memory(), at = new Map(l.map((id, i) => [id, i])), fresh = pool.filter(f => !at.has(f.id)).length; return [...pool].sort((a, b) => (at.get(a.id) ?? -1) - (at.get(b.id) ?? -1)).slice(0, Math.max(fresh, n + 6, Math.ceil(pool.length / 3))); };

/** La partie, tenue par un seul téléphone : joueurs, manches, scores. Les autres s'y relient. */
export class Host extends Emitter {
  /** memo : une partie que ce téléphone tenait encore il y a peu, rouverte sous le même code avec ses victoires. */
  constructor({ solo = false, memo = null } = {}) {
    super(); this.code = memo?.code ?? newCode(); this.solo = solo; this.players = []; this.links = new Map(); this.phase = 'lobby'; this.sel = MODES[0].id; this.cup = null; this.past = new Map(memo?.past); this.cupN = 0; this.cupIn = null; this.fav = []; this.rounds = memo?.rounds ?? 0; this.born = memo?.born ?? Date.now().toString(36); this.done = new Map(memo?.done);
    this.clock = setInterval(() => this.tick(), 33);
  }
  now() { return performance.now(); }
  /** De quoi rouvrir la partie si le téléphone ferme la page. */
  memo() { return { code: this.code, rounds: this.rounds, born: this.born, done: [...this.done], past: [...new Map([...this.past, ...this.players.filter(p => !p.bot).map(p => [p.pid, { wins: p.wins, pts: p.pts }])])] }; }
  /** Le téléphone dormait : les autres parlaient sans être entendus, leur silence ne compte pas. */
  woke(gap) { for (const l of this.links.values()) l.seen += gap; this.emit('woke', gap); }
  attach(link) {
    this.links.set(link, { seen: this.now(), id: -1 });
    link.onmsg = s => { const l = this.links.get(link); if (!l) return; l.seen = this.now(); let m; try { m = JSON.parse(s); } catch { return; } this.recv(link, l, m); };
    link.onclose = () => this.gone(link);
  }
  recv(link, l, m) {
    if (m.t === 'pi') return link.send(JSON.stringify({ t: 'po', a: m.a, b: this.now() }));
    if (m.t === 'hi') return this.hello(link, l, m);
    const p = this.players.find(p => p.id === l.id); if (!p || p.link !== link) return;
    if (m.t === 'g') { if (m.q !== undefined) { if (m.q <= p.q) return; p.q = m.q; } this.round?.recv(p.id, m); }
    else if (m.t === 'vote') { p.vote = byId(m.m)?.id ?? null; this.sync(); }
    else if (m.t === 'name') { p.name = clean(m.name); this.sync(); }
    else if (m.t === 'note') this.note(p, m);
    else if (m.t === 'pick') this.pick(p, m);
    else if (m.t === 'twice') this.twice(p, m);
    else if (m.t === 'rtt') p.rtt = Math.round(+m.v) || 0;
    else if (m.t === 'bye') this.drop(p.id);
  }
  /** De une à cinq étoiles pour un jeu fini, tout de suite ou plus tard. Le téléphone de l'hôte garde toutes les notes. */
  note(p, m) {
    const s = Math.round(+m.s), end = this.done.get(m.n); if (!end?.who.includes(p.pid) || !(s >= 1 && s <= 5)) return;
    this.emit('note', { r: `${this.born}.${m.n}.${end.who.indexOf(p.pid)}`, m: end.m, s, p: p.name, d: Date.now() }); if (this.phase === 'end' && m.n === this.end.n && !p.noted) { p.noted = true; this.sync(); }
  }
  /** Entre deux jeux d'une coupe, le dernier du classement choisit la suite parmi trois jeux. S'il ne dit rien, le tirage tient. */
  offer(end) {
    const C = this.cup, l = this.players.filter(p => p.on && !p.bot); if (C.exam || C.only || !l.length) return null; const place = p => end.find(e => e.id === p.id)?.place ?? 0, set = [C.modes[C.i + 1]], fams = new Set(C.modes.map(id => byId(id).fam.id));
    for (const id of this.draw(10)) { const f = byId(id).fam.id; if (set.length < 3 && !fams.has(f)) { fams.add(f); set.push(id); } } if (set.length < 3) return null;
    const who = l.sort((a, b) => a.pts - b.pts || place(b) - place(a) || (a.chose ?? 0) - (b.chose ?? 0))[0]; who.chose = this.rounds; return { id: who.id, l: rng(newSeed()).shuffle(set) };
  }
  pick(p, m) {
    const o = this.phase === 'end' && this.cup && this.end.pick; if (!o || m.n !== this.end.n || o.id !== p.id || o.m || !o.l.includes(m.m)) return;
    o.m = this.cup.modes[this.cup.i + 1] = m.m; this.all({ t: 'pick', n: m.n, m: m.m });
  }
  /** Une fois par coupe, chacun peut doubler ses points au jeu suivant ; il change d'avis tant que ce jeu n'a pas commencé. */
  twice(p, m) {
    const C = this.cup; if (this.phase !== 'end' || !C || !this.end.x2 || m.n !== this.end.n) return; const was = C.twice[p.id], to = C.i + 1; if (was !== undefined && was !== to) return;
    if (m.on) C.twice[p.id] = to; else delete C.twice[p.id]; this.end.x2 = this.doubles(); this.all({ t: 'twice', n: m.n, x2: this.end.x2 });
  }
  /** Qui double au prochain jeu, et qui a encore son double en main. */
  doubles() { const C = this.cup, l = this.players.filter(p => p.on || p.bot).map(p => p.id); return { on: l.filter(i => C.twice[i] === C.i + 1), free: l.filter(i => C.twice[i] === undefined) }; }
  /** Tous ceux qui sont là ont donné leur note. */
  noted() { return this.players.every(p => p.bot || !p.on || p.noted || !this.end?.rank.some(e => e.id === p.id)); }
  hello(link, l, m) {
    const no = why => { link.send(JSON.stringify({ t: 'no', why })); setTimeout(() => { this.links.delete(link); link.close(); }, 400); };
    if (m.p !== PROTO) return no('version');
    let p = this.players.find(p => p.pid === m.pid && !p.bot);
    if (!p) {
      let id = [...Array(MAX).keys()].find(i => !this.players.some(p => p.id === i));
      if (id === undefined) { const b = this.phase === 'lobby' && (this.players.findLast(p => p.bot) ?? this.players.find(p => !p.on)); if (!b) return no('plein'); id = b.id; this.players = this.players.filter(x => x !== b); }
      p = { id, pid: m.pid, wins: 0, pts: 0, ...this.past.get(m.pid) }; this.players.push(p); this.players.sort((a, b) => a.id - b.id); // parti puis revenu : ses victoires l'attendent
      const R = this.round; if (R?.gone.has(id) && !R.outs.includes(id)) { R.gone.delete(id); R.fin.delete(id); R.score[id] = 0; R.dirty = true; } // une place laissée libre en pleine manche se reprend
    } else if (p.link && p.link !== link) { const old = p.link; this.links.delete(old); old.onclose = null; old.close(); }
    p.name = clean(m.name); p.on = true; p.link = link; p.via = link.kind; l.id = p.id; if (!((m.q ?? 0) >= p.q)) p.q = 0; // page rechargée : ses numéros repartent de zéro
    this.tell(p, { t: 'ok', id: p.id, code: this.code, q: p.q }); this.sync();
    if (this.round) { this.tell(p, this.round.start); this.round.replay(p, m.n === this.round.n ? m.k ?? 0 : 0); }
    else if (this.phase === 'end') this.tell(p, this.end); // la manche s'est finie sans lui : il voit le classement
  }
  gone(link) {
    const l = this.links.get(link); this.links.delete(link); const p = this.players.find(p => p.link === link); if (!l || !p) return;
    p.on = false; p.link = null; const off = p.off = this.now();
    if (this.phase === 'lobby') setTimeout(() => { if (!p.on && p.off === off && this.phase === 'lobby') this.drop(p.id); }, 240000);
    this.sync();
  }
  keep(p) { if (!p.bot) this.past.set(p.pid, { wins: p.wins, pts: p.pts }); }
  drop(id) {
    const p = this.players.find(p => p.id === id); if (!p) return; this.keep(p);
    this.players = this.players.filter(x => x !== p); this.round?.left(id);
    if (p.link) { this.tell(p, { t: 'no', why: 'sorti' }); const k = p.link; this.links.delete(k); k.onclose = null; setTimeout(() => k.close(), 300); }
    this.sync();
  }
  tell(p, o) { p.link?.send(JSON.stringify(o)); }
  all(o, but = -1) { const s = JSON.stringify(o); for (const p of this.players) if (p.link && p.id !== but) p.link.send(s); }
  sync() {
    this.all({ t: 'room', code: this.code, solo: this.solo, phase: this.phase, sel: this.sel, cupN: this.cupN, cupIn: this.cupIn, cup: this.cup && { i: this.cup.i, n: this.cup.modes.length, tie: !!this.cup.only, exam: !!this.cup.exam, gold: this.cup.i === this.cup.gold, x2: Object.keys(this.cup.twice).map(Number).filter(i => this.cup.twice[i] === this.cup.i) }, players: this.players.map(p => ({ id: p.id, name: p.name, bot: !!p.bot, lv: p.lv ?? 1, on: !!p.on || !!p.bot, wins: p.wins, pts: p.pts, vote: p.vote ?? null, noted: !!p.noted, via: p.via, rtt: p.rtt ?? 0 })) });
    this.emit('room');
  }
  // Commandes de l'hôte
  select(id) { this.sel = id; this.cupN = 0; this.sync(); }
  /** Une coupe de n jeux, dans les rayons choisis (tous si rien n'est dit) et parmi les préférés de l'hôte. */
  setCup(n, shelves = this.cupIn, fav = this.fav) { this.cupN = n; this.cupIn = shelves; this.fav = fav; this.sync(); }
  addBot(level = .55) {
    const id = [...Array(MAX).keys()].find(i => !this.players.some(p => p.id === i)); if (id === undefined) return;
    this.players.push({ id, pid: 'bot' + id, bot: true, level, name: BOTS.find(n => !this.players.some(p => p.name === n)), wins: 0, pts: 0 }); this.players.sort((a, b) => a.id - b.id); this.sync();
  }
  play() {
    if (this.round) return;
    const exam = !this.cupN && byId(this.sel).series;
    if (this.cupN || exam) { for (const p of [...this.players, ...this.past.values()]) p.pts = 0; this.cup = { i: 0, exam, got: {}, twice: {}, modes: exam ? papers(rng(newSeed()), exam, MODES) : this.draw() }; if (!exam && this.cupN > 2) this.cup.gold = 1 + Math.random() * (this.cupN - 1) | 0; // un jeu de la coupe compte double, on l'apprend en y arrivant
      this.launch(this.cup.modes[0]); }
    else { this.cup = null; this.launch(this.sel); }
  }
  /** Tirage de la coupe : un jeu, puis une de ses variantes. À trois, plus de la moitié sont faits pour trois. */
  draw(n = this.cupN, here = this.players.filter(p => p.on || p.bot).length) {
    const r = rng(newSeed()), I = this.cupIn, ok = m => !(m.min > here); let pool = GAMES.filter(f => !f.at[0].series && !(f.at[0].min > here) && ((!I || I.includes(f.cat)) && !f.at[0].shy || I?.includes('favoris') && this.fav.includes(f.id))); { const l = pool.filter(f => !this.bof?.includes(f.id)); if (l.length >= n) pool = l; } if (!pool.length) pool = GAMES.filter(f => !f.at[0].series && !(f.at[0].min > here));
    pool = unseen(pool, n); const k = here === 3 ? Math.ceil(n * .6) : 0, l = r.shuffle(pool.filter(f => f.trio)).slice(0, k), out = [...l, ...r.shuffle(pool.filter(f => !l.includes(f)))].slice(0, n); while (out.length < n) out.push(...r.shuffle([...pool]).slice(0, n - out.length));
    const used = new Set(); return r.shuffle(out).map(f => { const all = f.at.filter(m => ok(m) && (m.trio || !l.includes(f))), left = all.filter(m => !used.has(m.id)), m = r.pick(left.length ? left : all); used.add(m.id); return m.id; });
  }
  launch(id, only = null) { saw(byId(id).fam.id);
    clearTimeout(this.auto); const who = this.players.filter(p => (p.on || p.bot) && (!only || only.includes(p.id))); if (!who.length) return;
    this.phase = 'play'; for (const p of this.players) { p.vote = null; p.noted = false; } this.round = new Round(this, byId(id), who, ++this.rounds, this.cup?.exam && brief(byId(id))); this.sync(); this.all(this.round.start); this.round.logic.init?.();
  }
  finished(end) {
    const mode = this.round?.mode.id, seed = this.round?.seed; this.round = null; this.phase = 'end'; let last = false;
    if (this.cup) {
      if (this.cup.exam) for (const e of end) { const m = byId(mode); e.pts = grade(m, e.score, seed); ((this.cup.got[e.id] ??= {})[m.apt] ??= []).push(e.pts); } // une épreuve vaut 100 points, quel que soit le rang
      if (this.cup.i === this.cup.gold) for (const e of end) e.pts *= 2; for (const e of end) if (this.cup.twice[e.id] === this.cup.i) { e.pts *= 2; e.x2 = 1; }
      for (const e of end) { const p = this.players.find(p => p.id === e.id); if (p) p.pts += e.pts; }
      last = this.cup.i >= this.cup.modes.length - 1; const top = Math.max(...this.players.map(p => p.pts)), tie = this.players.filter(p => p.pts === top && (p.on || p.bot));
      if (last && !this.cup.exam && !this.cup.only && tie.length > 1 && tie.some(p => !p.bot)) { this.cup.only = tie.map(p => p.id); this.cup.modes.push(this.draw(1, tie.length)[0]); last = false; } // à égalité en tête, un dernier jeu entre eux
    }
    else for (const e of end) { const p = this.players.find(p => p.id === e.id); if (p && e.place === 1 && end.length > 1 && !end.every(x => x.place === 1)) p.wins++; }
    const C = this.cup, more = C && !last && !C.exam && !C.only; if (more) for (const p of this.players) if (p.bot && C.twice[p.id] === undefined && Math.random() < 1 / (C.modes.length - C.i)) C.twice[p.id] = C.i + 1; // un robot joue son double un jour ou l'autre
    this.done.set(this.rounds, { m: mode, who: end.map(e => this.players.find(p => p.id === e.id)?.pid) }); if (this.done.size > 20) this.done.delete(this.done.keys().next().value);
    this.sync(); this.all(this.end = { t: 'end', n: this.rounds, m: mode, rank: end, last, wait: this.cup && !last ? 7000 : 0, pick: this.cup && !last ? this.offer(end) : null, ...more && { x2: this.doubles() }, ...last && this.cup.exam && { apt: Object.fromEntries(Object.entries(this.cup.got).map(([i, g]) => [i, means(g)])) } }); // les points d'abord : le classement de la coupe les lit
    if (this.cup && !last) { let k = 0; const go = () => this.noted() && !(this.end.pick && !this.end.pick.m) || ++k > 8 ? this.next() : this.auto = setTimeout(go, 1000); this.auto = setTimeout(go, 7000); } // la suite attend un peu les notes et le choix
  }
  /** Un autre jeu sans repasser par le salon : jamais un des derniers joués ; à trois, une fois sur deux un jeu fait pour trois. */
  surprise(played = []) {
    if (this.phase !== 'end' || this.cup) return; const r = rng(newSeed()), n = this.players.filter(p => p.on || p.bot).length, l0 = GAMES.filter(f => !played.includes(f.id) && !f.at[0].shy && !(f.at[0].min > n)), l = unseen(l0, 12), t = l.filter(f => f.trio), f = r.pick(n === 3 && t.length && r() < .5 ? t : l); this.sel = r.pick(f.at.filter(m => !(m.min > n))).id; this.launch(this.sel);
  }
  /** Suite de la coupe, revanche, ou retour au salon. */
  next() { if (this.phase !== 'end') return; if (this.cup) { const l = this.cup.only; if (this.cup.i < this.cup.modes.length - 1 && !(l && this.players.filter(p => l.includes(p.id) && (p.on || p.bot)).length < 2)) this.launch(this.cup.modes[++this.cup.i], this.cup.only); else this.lobby(); } else this.launch(this.sel); }
  lobby() { clearTimeout(this.auto); this.round?.stop(); this.round = null; this.cup = null; this.phase = 'lobby'; for (const p of this.players) this.keep(p); this.players = this.players.filter(p => p.on || p.bot); this.sync(); }
  tick() {
    const now = this.now(), gap = now - (this.last ?? now); this.last = now; if (gap > 1500) this.woke(gap);
    for (const [link, l] of this.links) if (link.kind !== 'local' && now - l.seen > 9000) { link.onclose = null; try { link.close(); } catch { } this.gone(link); }
    this.round?.tick(now);
    if (this.phase === 'lobby' && now - (this.pinged ?? 0) > 2500) { this.pinged = now; this.sync(); }
  }
  close() { clearTimeout(this.auto); clearInterval(this.clock); this.round?.stop(); for (const p of this.players) this.tell(p, { t: 'no', why: 'fini' }); setTimeout(() => { for (const k of this.links.keys()) { k.onclose = null; k.close(); } this.links.clear(); }, 300); }
}

/** Une manche côté hôte : relais des messages, scores, éliminations, fin. */
class Round {
  constructor(host, mode, who, n, secs) {
    this.h = host; this.mode = mode; this.n = n; this.seed = nextSeed(mode.id); this.at = host.now() + LEAD + (host.prev === mode.id ? 0 : 1600); host.prev = mode.id; // un jeu nouveau : le temps de lire la règle
    this.secs = secs || (mode.fit?.(who.length) ?? mode.secs ?? 0); this.ids = who.map(p => p.id);
    this.score = {}; this.outs = []; this.fin = new Set(); this.jobs = []; this.gone = new Set(); this.k = 0; this.log = []; for (const i of this.ids) this.score[i] = 0;
    this.start = { t: 'start', n, mode: mode.id, seed: this.seed, at: this.at, secs: this.secs, who: this.ids };
    const s = this.s = {
      ids: this.ids, seed: this.seed, rng: rng(mix(this.seed, 77)), secs: this.secs, at: this.at, now: () => host.now(), t: () => (host.now() - this.at) / 1000,
      all: d => this.post(-1, null, d), to: (id, d) => this.post(-1, id, d),
      set: (id, v) => { if (this.score[id] !== v) { this.score[id] = v; this.dirty = true; } }, add: (id, v) => s.set(id, (this.score[id] ?? 0) + v), score: this.score,
      out: id => this.out(id), alive: () => this.ids.filter(i => !this.outs.includes(i)), after: (sec, f) => this.jobs.push({ at: host.now() + sec * 1000, f }), end: (wait = .9) => this.close(wait),
    };
    this.bots = new Map();
    for (const p of who) if (p.bot) {
      const b = { id: p.id, level: p.level, seed: this.seed, rng: rng(mix(this.seed, 100 + p.id)), secs: this.secs, ids: this.ids, now: s.now, at: this.at, t: s.t, foes: () => s.alive().filter(i => i !== p.id), live: () => !this.over && !this.outs.includes(p.id) };
      const via = (d, x) => queueMicrotask(() => this.recv(p.id, { d, ...x }));
      Object.assign(b, { send: d => via(d), to: (id, d) => via(d, { to: id }), cast: d => via(d, { all: 1 }), score: v => via(null, { s: v }), out: () => via(null, { out: 1 }), snap: m => via(null, { m }) });
      this.bots.set(p.id, mode.bot(b));
    }
    this.logic = mode.server?.(s) ?? {};
  }
  /** from -1 : l'arbitre. to null : tout le monde. */
  post(from, to, d, but = -1) {
    const o = { t: 'g', f: from, d };
    o.k = ++this.k; if (this.h.links.size > 1 || this.h.players.some(p => !p.bot && !p.link)) { this.log.push([o.k, to, but, o]); if (this.log.length > 24000) this.log.splice(0, 8000); }
    if (to === null) { this.h.all(o, but); for (const [id, b] of this.bots) if (id !== but) b.on?.(from, d); }
    else if (this.bots.has(to)) this.bots.get(to).on?.(from, d); else { const p = this.h.players.find(p => p.id === to); if (p) this.h.tell(p, o); }
  }
  /** Ce qu'un joueur a manqué pendant une coupure, ou toute la manche s'il arrive en cours de route. */
  replay(p, k) { for (const [n, to, but, o] of this.log) if (n > k && (to === null ? but !== p.id : to === p.id)) this.h.tell(p, o); this.h.tell(p, { t: 'sc', s: this.score, o: this.outs }); }
  recv(id, m) {
    if (this.dead || !this.ids.includes(id) || (m.n && m.n !== this.n)) return;
    if (m.s !== undefined && !this.outs.includes(id)) { this.score[id] = +m.s || 0; this.dirty = true; }
    if (m.m !== undefined) this.h.all({ t: 'mini', f: id, m: m.m }, id);
    if (m.fin) { this.fin.add(id); return; }
    if (m.out) this.out(id);
    if (m.d == null) return;
    if (m.to !== undefined) this.post(id, m.to, m.d); else if (m.all) this.post(id, null, m.d, id); else if (!this.over) this.logic.on?.(id, m.d);
  }
  out(id) { if (this.outs.includes(id) || this.over) return; this.outs.push(id); this.dirty = true; this.logic.lost?.(id); this.flush(); }
  left(id) { if (!this.ids.includes(id)) return; this.gone.add(id); if (this.mode.last || this.mode.server) this.out(id); this.fin.add(id); }
  flush() { this.dirty = false; this.sent = this.h.now(); this.h.all({ t: 'sc', s: this.score, o: this.outs }); }
  close(wait = 0) { if (this.over) return; this.over = this.h.now() + wait * 1000; this.h.all({ t: 'over', wait }); this.flush(); }
  tick(now) {
    if (this.dead) return;
    if (this.over) {
      const humans = this.h.players.filter(p => p.on && !p.bot && this.ids.includes(p.id));
      if (now > this.over && (humans.every(p => this.fin.has(p.id)) || now > this.over + 1200)) this.finish(); return;
    }
    const t = (now - this.at) / 1000;
    for (const j of [...this.jobs]) if (now >= j.at) { this.jobs.splice(this.jobs.indexOf(j), 1); if (!this.over) j.f(); }
    if (t < 0) return;
    this.logic.tick?.(t); for (const [id, b] of this.bots) if (!this.outs.includes(id)) b.tick?.(t);
    if (this.dirty && now - (this.sent ?? 0) > 90) this.flush();
    if (this.secs && t >= this.secs) { this.logic.bell?.(); this.close(0); }
    else if (this.mode.last && this.s.alive().length <= (this.ids.length > 1 ? 1 : 0)) this.close(1.1);
  }
  finish() {
    this.dead = true; const last = this.mode.last, key = i => { const o = this.outs.indexOf(i); return [last ? (o < 0 ? 99 : o) : (this.gone.has(i) ? -1 : 0), this.score[i] ?? 0]; };
    const l = this.ids.map(id => ({ id, k: key(id), score: this.score[id] ?? 0 })).sort((a, b) => b.k[0] - a.k[0] || b.k[1] - a.k[1]);
    l.forEach((e, i) => { e.place = i && e.k[0] === l[i - 1].k[0] && e.k[1] === l[i - 1].k[1] ? l[i - 1].place : i + 1; });
    for (const e of l) { e.pts = l.filter(x => x.place > e.place).length + (e.place === 1 && l.length > 2 ? 1 : 0); delete e.k; }
    this.h.finished(l);
  }
  stop() { this.dead = true; }
}
