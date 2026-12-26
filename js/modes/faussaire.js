// Le faussaire : un seul dessin pour tous, un trait chacun son tour. L'un des peintres ne sait pas ce qu'on dessine.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { clamp, ease, inRect, deck } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, p as P } from '../core/art.js';
import { Table } from './nous.js';
import { take, ALL, WORDS, HOME, AT, PLAN, trace, show } from './croquis.js';

const THEME = ['Un animal', 'Ça se mange', 'Dans la maison', 'Un objet', 'Dans la nature', 'Un transport', 'Un personnage', 'Le corps', 'Un lieu'], SEE = 9, TURN = 14, VOTE = 24, GUESS = 14, INK = 330;
const long = p => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };

export const faussaire = {
  id: 'faussaire', name: 'Le faussaire', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, min: 3, wide: true, rule: 'Un dessin à plusieurs, un trait chacun. L\'un de vous ne sait pas ce qu\'on dessine.',
  how: 'Garde le doigt sur la carte pour voir le mot. Le faussaire, lui, n\'a que le thème. Chacun ajoute un seul trait à tour de rôle, assez clair pour prouver qu\'il sait, pas trop pour ne pas l\'aider. Puis on vote : deux points si tu le trouves, trois pour lui s\'il s\'en sort, deux s\'il devine le mot.',
  art: Q(2, 2, 20, 'W', 2) + L('M6 16C8 8 11 8 12 12', 'B', 2.4) + L('M12 12C13 16 16 16 18 8', 'R', 2.4) + P('M15 17.500H20.500V20H15Z', 'K'),
  demo: [6, (c, t) => { rrect(c, 14, 6, 72, 72, 8); c.fillStyle = T.panel; c.fill(); const S = DEMO, m = new Map(), k = Math.min(S.length, t / .8); S.forEach((e, i) => { const u = clamp(k - i, 0, 1), n = Math.ceil(e.p.length * u); if (n) m.set(i, { col: [1, 2, 3][i % 3], p: e.p.slice(0, n) }); }); show(c, m, 20, 10, 62, .035); [2, 1, 3].forEach((s, i) => { const on = k < S.length && (k | 0) % 3 === [1, 0, 2][i], bad = t > 5 && i === 2; block(c, 27 + i * 17 - (on ? 1.5 : 0), 84 - (on ? 4 : 0), on ? 13 : 10, s, 1, t > 5 && !bad ? .35 : 1); }); }],
  server(s) {
    const N = s.ids.length > 4 ? 2 : 3, bots = new Set(), used = new Set(), bag = deck(s.seed, ALL.length, 5); let r = -1, ph = '', end = 0, seen = new Set(), order = [], k = 0, pick = {}, imp = 0, word = 0, still = [], opts = [], moved = false; const live = i => s.alive().includes(i), till = sec => end = Math.max(s.now(), s.at) + sec * 1000;
    const begin = () => {
      if (++r >= N || s.alive().length < 2) return s.end(.2); const l = s.alive(); if (!still.length) still = s.rng.shuffle([...s.ids]); imp = still.pop(); if (!live(imp)) imp = s.rng.pick(l); const pool = (bots.size ? Object.keys(PLAN).map(w => AT.get(w)) : ALL.map((_, i) => i)).filter(i => !used.has(i)); word = take(bag, pool); used.add(word); seen = new Set(); pick = {}; const o = s.rng.shuffle([...l]); order = Array.from({ length: l.length < 4 ? 3 : 2 }, () => o).flat(); k = -1; ph = 'mot';
      s.all({ r, q: HOME[word], end: till(SEE + (r ? 0 : 2)), order, of: N }); for (const i of l) s.to(i, { w: i === imp ? -1 : word });
    };
    const next = () => { ph = 'trait'; moved = false; do k++; while (k < order.length && !live(order[k])); if (k >= order.length) { ph = 'vote'; s.all({ vote: 1, end: till(VOTE) }); } else s.all({ turn: k, end: till(TURN) }); };
    const tell = ok => { ph = 'fin'; s.all({ won: ok ? 1 : 0, w0: word }); if (ok) s.after(.6, () => live(imp) && s.add(imp, 2)); s.after(5.5, begin); };
    const reveal = () => { if (ph !== 'vote') return; ph = 'fin'; const l = s.alive(), n = i => l.filter(j => pick[j] === i).length, top = Math.max(0, ...l.map(n)), out = top > 0 && n(imp) === top && l.filter(i => n(i) === top).length === 1, pts = {}; for (const i of l) pts[i] = (pick[i] === imp ? 2 : 0) + (i === imp && !out ? 3 : 0); s.all({ rev: pick, pts, imp, out }); s.after(2.2, () => { for (const i of s.alive()) if (pts[i]) s.add(i, pts[i]); }); if (!out || !live(imp)) s.after(2.4, () => tell(false)); else s.after(3.6, () => { ph = 'devine'; const same = WORDS[HOME[word]].map(w => AT.get(w)).filter(i => i !== word); opts = s.rng.shuffle([word, ...s.rng.shuffle(same).slice(0, 5)]); s.all({ ask: opts, end: till(GUESS) }); }); };
    const all = () => ph === 'vote' && s.alive().every(i => pick[i] !== undefined) && s.after(.4, reveal);
    return {
      init: begin, lost(id) { if (ph === 'trait' && order[k] === id) next(); if (ph === 'devine' && id === imp) tell(false); all(); },
      on(id, d) {
        if (d.b) { bots.add(id); return; } if (d.vu && ph === 'mot') { seen.add(id); if (s.alive().every(i => seen.has(i))) next(); } else if (Array.isArray(d.s) && ph === 'trait' && order[k] === id && !moved && d.s.length < 400) s.all({ s: [k, id, ...d.s] }); else if (d.ok === k && ph === 'trait' && order[k] === id && !moved) { moved = true; const at = k; s.after(.7, () => ph === 'trait' && k === at && next()); }
        else if (Number.isInteger(d.p) && ph === 'vote' && pick[id] === undefined && d.p !== id && live(d.p)) { pick[id] = d.p; s.all({ in: id }); all(); } else if (Number.isInteger(d.g) && ph === 'devine' && id === imp && opts[d.g] !== undefined) { s.all({ said: d.g }); tell(opts[d.g] === word); }
      },
      tick() { if (s.now() > end + 300) { if (ph === 'mot' || ph === 'trait') next(); else if (ph === 'vote') reveal(); else if (ph === 'devine') tell(false); } },
    };
  },
  client: g => new Atelier(g),
  bot(b) {
    let w = null, q = 0, order = [], jobs = []; b.send({ b: 1 }); const later = (ms, f) => jobs.push([Math.max(b.now(), b.at) + ms, f]); return {
      on(_, d) {
        if (d.order) { order = d.order; q = d.q; } if (d.w !== undefined) { w = d.w; later(1200 + b.rng() * 1400, () => b.send({ vu: 1 })); }
        if (d.turn !== undefined && order[d.turn] === b.id && w !== null) { const known = Object.keys(PLAN), fake = known.filter(n => HOME[AT.get(n)] === q), S = trace(w >= 0 && PLAN[ALL[w]] ? ALL[w] : b.rng.pick(fake.length ? fake : known)), e = S[w >= 0 ? d.turn % S.length : b.rng.int(S.length)]; let p = e.p, n = p.length; while (n > 2 && long(p.slice(0, n)) > INK) n--; p = p.slice(0, n).map(([x, y]) => [clamp(Math.round(x + b.rng() * 3), 2, 198), clamp(Math.round(y + b.rng() * 3), 2, 198)]); for (let i = 0, t = 900 + b.rng() * 900; i < p.length; i += 6, t += 90) { const at = i; later(t, () => b.send({ s: [at, ...p.slice(at, at + 6).flat()] })); } later(1900 + p.length * 15 + 400, () => b.send({ ok: d.turn })); }
        if (d.vote) later(1800 + b.rng() * 3500, () => b.send({ p: b.rng.pick(b.ids.filter(i => i !== b.id)) })); if (d.ask && w === -1) later(2500 + b.rng() * 2500, () => b.send({ g: b.rng.int(d.ask.length) }));
      },
      tick() { const n = b.now(); for (const j of jobs.splice(0)) if (n >= j[0]) j[1](); else jobs.push(j); },
    };
  },
};
const DEMO = trace('Escargot');

class Atelier extends Table {
  constructor(g) { super(g, 3); this.S = new Map(); this.order = []; this.ph = ''; this.hold = false; this.fl = 0; }
  on(f, d) {
    const g = this.g, now = performance.now(); if (d.of) this.N = d.of; if (d.order) { this.order = d.order; this.S = new Map(); this.w = null; this.ph = 'mot'; this.turn = -1; this.told = false; this.hold = false; this.cur = null; this.ask = null; this.guess = null; this.w0 = undefined; this.imp = null; this.seen2 = false; } super.on(f, d); if (d.r !== undefined) return;
    if (d.w !== undefined) this.w = d.w; if (d.s) { const [k, id, at, ...v] = d.s; if (id !== g.id || !this.S.has(k)) { const e = this.S.get(k) ?? { col: SLOT[id], id, p: [] }; for (let i = 0; i < v.length; i += 2) e.p[at + i / 2] = [v[i], v[i + 1]]; for (let i = 0; i < e.p.length; i++) e.p[i] ??= e.p[i - 1] ?? [100, 100]; this.S.set(k, e); } }
    if (d.turn !== undefined) { this.ph = 'trait'; this.turn = d.turn; this.end = d.end; this.born = now; this.hold = false; this.cur = null; this.sent = false; if (this.mineTurn) { g.sfx('go', { vol: .6 }); g.buzz('heavy'); } else g.sfx('swish', { vol: .3 }); }
    if (d.vote) { this.ph = 'vote'; this.end = d.end; this.born = now; this.hold = false; this.cur = null; g.sfx('warn', { vol: .5 }); g.buzz('click'); } if (d.rev) { this.ph = 'fin'; this.imp = d.imp; this.out = d.out; }
    if (d.ask) { this.ph = 'devine'; this.ask = d.ask; this.end = d.end; this.born = now; this.guess = null; g.sfx('go', { vol: .5 }); if (this.imp === g.id) g.buzz('heavy'); } if (d.said !== undefined) this.guess = d.said;
    if (d.won !== undefined) { this.ph = this.ask ? 'devine' : 'fin'; this.w0 = d.w0; this.won = d.won; this.wt = now; if (this.ask) { g.sfx(d.won ? 'steal' : 'win', { vol: .7 }); g.buzz('heavy'); if (d.won) { const F = this.zone; g.gain(2, F.x + F.w / 2, F.y + 10, { size: this.imp === g.id ? 48 : 30, color: g.color(this.imp) }); } } }
  }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  get mineTurn() { return this.ph === 'trait' && this.order[this.turn] === this.g.id && this.g.plays; }
  /** La toile : grande tant qu'on dessine, plus petite au moment de voter. */
  get cloth() { const A = this.g.area; if (this.land) { const z = Math.min(A.h - 54, A.w * .56); return { x: A.x + 10, y: A.y + 40, z }; } const small = this.ph === 'vote' || this.ph === 'fin' || this.ph === 'devine', z = small ? Math.min(A.w - 90, A.h * .4) : Math.min(A.w - 24, A.h - 176); return { x: A.x + (A.w - z) / 2, y: A.y + 44, z }; }
  get zone() { const A = this.g.area, F = this.cloth; if (this.land) { const x = F.x + F.z + 10; return { x, y: A.y + 34, w: A.x + A.w - x - 6, h: A.h - 34 - 62, head: 30 }; } const y = F.y + F.z + 10; return { x: A.x + 11, y, w: A.w - 22, h: A.y + A.h - y - 68, head: 40 }; }
  get card() { const A = this.g.area, F = this.cloth; if (this.ph === 'mot') { const w = Math.min(A.w - 60, 320), h = Math.min(A.h * .5, this.land ? 160 : 240); return { x: A.x + (A.w - w) / 2, y: A.y + (A.h - h) * (this.land ? .55 : .42), w, h }; } if (this.land) { const x = F.x + F.z + 14; return { x, y: A.y + A.h - 82, w: A.x + A.w - x - 12, h: 62 }; } return { x: A.x + A.w / 2 - 125, y: A.y + A.h - 66, w: 250, h: 54 }; }
  seat(id) { if (!this.land) return super.seat(id); const Z = this.zone, A = this.g.area, n = this.g.ids.length, w = Math.min(48, Z.w / n); return { x: Z.x + Z.w / 2 + (this.g.ids.indexOf(id) - (n - 1) / 2) * w, y: A.y + A.h - 40 }; }
  clock(c, Z) { const g = this.g, A = g.area, k = clamp((this.end - g.now()) / 9000, 0, 1), W = Math.min(Z.w - 30, 300), x = this.land ? Z.x + Z.w / 2 : A.x + A.w / 2, y = A.y + A.h - (this.ph === 'trait' ? 8 : 14); c.fillStyle = T.cell; rrect(c, x - W / 2, y, W, 7, 3.5); c.fill(); if (k > .01) { c.fillStyle = k < .3 ? COL[1] : T.ink; rrect(c, x - W * k / 2, y, W * k, 7, 3.5); c.fill(); } }
  tiles() { if (this.ask) return this.grid(this.ask.length, this.zone, 2.4, 84).map(b => ({ ...b, s: ALL[this.ask[b.i]] })); const l = this.g.ids.filter(i => !this.g.outs.includes(i)); return this.grid(l.length, this.zone, 1.5, 150).map((b, i) => ({ ...b, i: l[i] })); }
  pt(p) { const F = this.cloth; return [clamp(Math.round((p.x - F.x) / F.z * 200), 2, 198), clamp(Math.round((p.y - F.y) / F.z * 200), 2, 198)]; }
  down(p) {
    const g = this.g, F = this.cloth; if (this.r < 0 || !g.plays) return; if ((this.ph === 'mot' || this.ph === 'trait') && inRect(p, this.card, 6)) { this.hold = p.id ?? 0; g.sfx('pick', { vol: .5 }); g.buzz('tick'); return; }
    if (this.mineTurn && !this.cur && !this.sent && p.x > F.x - 10 && p.x < F.x + F.z + 10 && p.y > F.y - 10 && p.y < F.y + F.z + 10) { const e = { col: SLOT[g.id], id: g.id, p: [this.pt(p)] }; this.S.set(this.turn, e); this.cur = { e, pid: p.id, at: 0, t: this.turn, last: 0, ink: INK }; return; }
    if (this.ph === 'devine') { if (this.imp !== g.id || this.guess !== null || this.w0 !== undefined) return; const b = this.tiles().find(b => inRect(p, b, 4)); if (b) { this.guess = b.i; g.send({ g: b.i }); g.sfx('place'); g.buzz('click'); } return; }
    if (this.ph !== 'vote' || this.mine !== null) return; const b = this.tiles().find(b => inRect(p, b, 4)); if (!b) return; if (b.i === g.id) { g.sfx('bad', { vol: .4 }); return; } this.say(b.i);
  }
  move(p) { const k = this.cur; if (!k || k.pid !== p.id || k.t !== this.turn || k.ink <= 0) return; const v = this.pt(p), l = k.e.p.at(-1), d = Math.hypot(v[0] - l[0], v[1] - l[1]); if (d < 2.5) return; k.ink -= d; k.e.p.push(v); if (k.ink <= 0) { this.stroke(); return; } if (performance.now() - k.last > 80) this.flush(); }
  flush() { const k = this.cur, l = k.e.p.slice(k.at); if (!l.length) return; k.last = performance.now(); for (let i = 0; i < l.length; i += 60) this.g.send({ s: [k.at + i, ...l.slice(i, i + 60).flat()] }); k.at = k.e.p.length; }
  /** Le trait est fini : au suivant. */
  stroke() { const k = this.cur; if (!k) return; this.flush(); this.cur = null; this.sent = true; this.g.send({ ok: k.t }); this.g.sfx('place', { vol: .6 }); this.g.buzz('click'); }
  up(p) { if (this.hold !== false && this.hold === (p.id ?? 0)) { this.hold = false; if (this.ph === 'mot' && this.w !== null && !this.told) { this.told = true; this.g.send({ vu: 1 }); } return; } const k = this.cur; if (k?.pid !== p.id) return; if (long(k.e.p) < 8) { this.S.delete(k.t); this.cur = null; return; } this.stroke(); }
  cancel() { this.hold = false; if (this.cur) { if (long(this.cur.e.p) < 8) { this.S.delete(this.cur.t); this.cur = null; } else this.stroke(); } }
  key() { }
  title() { }
  tile(c, b, on, e) {
    const g = this.g; if (this.ask) { const tell = this.w0 !== undefined, right = tell && this.ask[b.i] === this.w0, mine = this.guess === b.i, col = right ? COL[3] : mine ? tell ? COL[1] : T.ink : undefined; if (tell && !right && !mine) c.globalAlpha *= .4; this.back(c, b, false, col); text(c, b.s, b.x + b.w / 2, b.y + b.h / 2 + 1, Math.min(20, b.h * .36), right ? '#16181D' : mine ? tell ? '#fff' : T.bg : T.ink, { w: 700, max: b.w - 14 }); return; }
    const bad = this.rev && e > 1800 && b.i === this.imp, low = b.h < 92, z = Math.min(b.h * (this.rev ? .36 : .46), 46), x = b.x + b.w / 2, y = b.y + b.h * (this.rev ? .27 : .36), ink = bad ? '#fff' : on && !this.rev ? T.bg : T.ink; if (b.i === g.id && !this.rev) c.globalAlpha *= .4; this.back(c, b, on && !this.rev, bad ? COL[1] : undefined); block(c, x - z / 2, y - z / 2, z, SLOT[b.i]); if (!low || !this.rev) text(c, g.name(b.i), x, y + z / 2 + 13, Math.min(17, b.h * .17), ink, { w: 700, max: b.w - 12 });
  }
  score() { }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), F = this.cloth, land = this.land; if (this.r < 0) return; if (this.pilot) this.auto(now); if (this.cur && this.cur.t !== this.turn) this.cur = null; if (this.cur && this.end - g.now() < 250) this.stroke();
    if (this.ph === 'mot') { const C = this.card, x = A.x + A.w / 2; text(c, this.told ? 'On attend les autres' : 'Garde le doigt sur la carte', x, C.y - 40, 22, T.ink, { w: 700, max: A.w - 30 }); text(c, 'Un de vous est le faussaire', x, C.y + C.h + 34, 15, T.sub, { w: 600 }); for (const id of g.ids) if (!g.outs.includes(id)) { const s = super.seat(id); block(c, s.x - 14, s.y - 14, 28, SLOT[id]); } this.word(c, C, now); this.clock(c, { ...this.zone, w: 330 }); return; }
    const who = this.order[this.turn], me = this.mineTurn, e = this.rev ? now - this.rt : -1, big = land ? 20 : 24, head = this.ph === 'trait' ? me ? this.sent ? 'Merci' : 'À toi, un seul trait' : g.name(who) + ' dessine' : this.ph === 'vote' ? 'Qui est le faussaire ?' : this.ph === 'devine' ? this.w0 !== undefined ? this.won ? `C'était bien « ${ALL[this.w0]} »` : `Raté, c'était « ${ALL[this.w0]} »` : this.imp === g.id ? 'Devine le mot' : `${g.name(this.imp)} cherche le mot` : e < 1800 ? '' : this.out ? `${g.name(this.imp)} est démasqué` : this.w0 !== undefined ? `C'était « ${ALL[this.w0]} »` : `${g.name(this.imp)} s'en sort`; text(c, head, F.x + F.z / 2, A.y + 23, big, this.ph === 'trait' ? g.color(who) : T.ink, { w: 800, max: land ? F.z : A.w - 24 });
    c.fillStyle = T.panel; rrect(c, F.x, F.y, F.z, F.z, 16); c.fill(); c.save(); c.beginPath(); c.roundRect(F.x, F.y, F.z, F.z, 16); c.clip(); show(c, this.S, F.x, F.y, F.z, .028); if (me && !this.sent) { const k = (this.cur?.ink ?? INK) / INK; c.fillStyle = g.color(g.id); c.fillRect(F.x, F.y + F.z - 7, F.z * k, 7); } c.restore(); if (this.ph === 'trait') { c.strokeStyle = g.color(who); c.lineWidth = 3.5; rrect(c, F.x, F.y, F.z, F.z, 16); c.stroke(); if (me && !this.cur && !this.sent && !this.S.size) text(c, 'Dessine ici', F.x + F.z / 2, F.y + F.z / 2, 18, T.sub, { w: 700 }); }
    if (this.ph === 'trait') {
      const Z = this.zone, n = this.order.length, C = this.card; if (land) { const per = g.ids.length, w = Math.min(38, Z.w / per); text(c, THEME[this.q], Z.x + Z.w / 2, A.y + 60, 21, T.ink, { w: 800, max: Z.w }); this.order.forEach((id, j) => { const row = j / per | 0, z = j === this.turn ? w * .84 : w * .6; block(c, Z.x + Z.w / 2 + (j % per - (Math.min(per, n) - 1) / 2) * w - z / 2, A.y + 104 + row * w - z / 2, z, SLOT[id], 1, j < this.turn ? .28 : 1); }); } else { const free = C.y - F.y - F.z, two = free > 84, Y = F.y + F.z + (two ? Math.min(34, free * .3) : free / 2), w = Math.min(two ? 40 : 30, (A.w - (two ? 40 : 160)) / n), W = w * n, X0 = two ? A.x + (A.w - W) / 2 : A.x + A.w - 16 - W, y = two ? Y + Math.min(46, free * .42) : Y; text(c, THEME[this.q], two ? A.x + A.w / 2 : A.x + 16, Y, two ? 24 : 17, T.ink, { w: 800, al: two ? 'center' : 'left', max: two ? A.w - 40 : A.w - W - 40 }); this.order.forEach((id, j) => { const z = j === this.turn ? w * .84 : w * .58; block(c, X0 + (j + .5) * w - z / 2, y - z / 2, z, SLOT[id], 1, j < this.turn ? .28 : 1); }); } this.word(c, C, now); this.clock(c, Z); return;
    }
    const Z = this.zone, l = this.tiles(); for (const b of l) { const k = ease.back(clamp((now - this.born - 60 - (this.ask ? b.i : l.indexOf(b)) * 40) / 260, 0, 1)); if (k <= 0) continue; const on = !this.ask && this.mine === b.i, s = k * (on && !this.rev ? .95 : 1), x = b.x + b.w / 2, y = b.y + b.h / 2; c.save(); c.translate(x, y); c.scale(s, s); c.translate(-x, -y); this.tile(c, b, on, e); c.restore(); }
    if (!this.ask) for (const id of g.ids) if (!g.outs.includes(id)) this.pawn(c, id, l, e, now); if (this.ph === 'vote' || this.ph === 'devine' && this.w0 === undefined) this.clock(c, Z);
    if (this.rev && !this.ask && e > 1800 && !this.seen2) { this.seen2 = true; const v = this.pts?.[g.id] ?? 0, b = l.find(b => b.i === this.imp); g.sfx(this.out ? 'win' : 'steal', { vol: .7 }); g.fx.shake(8); g.buzz('heavy'); if (b) g.fx.burst(b.x + b.w / 2, b.y + b.h * .3, 1, 16, 320, 10); if (v) { chord(2, 4, .9); g.gain(v, F.x + F.z / 2, F.y + F.z * .5, { size: 46 }); } }
  }
  /** Ma carte, retournée tant que j'appuie. Vue de loin, celle du faussaire ressemble aux autres. */
  word(c, C, now) {
    const want = this.hold !== false || this.pilot && this.ph === 'mot' && now - this.born < 1500 ? 1 : 0; this.fl += clamp(want - this.fl, -.14, .14); const f = this.fl, k = Math.abs(1 - 2 * f), up = f > .5, big = this.ph === 'mot', liar = this.w === -1; c.save(); c.translate(C.x + C.w / 2, C.y + C.h / 2); c.scale(Math.max(.03, k), 1); c.fillStyle = up ? T.panel : T.ink; rrect(c, -C.w / 2, -C.h / 2, C.w, C.h, big ? 22 : 14); c.fill();
    if (up && this.w !== null) { if (big) text(c, THEME[this.q], 0, -C.h * .24, 18, T.sub, { w: 700 }); text(c, liar ? 'Faussaire' : ALL[this.w], 0, big ? C.h * .06 : 1, big ? 40 : 24, T.ink, { w: 800, max: C.w - 24 }); } else if (big) text(c, '?', 0, 4, Math.min(96, C.h * .55), T.bg, { w: 800 }); else text(c, 'Revoir le mot', 0, 1, 17, T.bg, { w: 700 }); c.restore();
  }
  /** Joue seul, pour les photos. */
  auto(now) { const g = this.g; if (this.ph === 'mot' && this.w !== null && !this.told && now - this.born > 1500) { this.told = true; g.send({ vu: 1 }); } if (this.mineTurn && !this.sent && now - this.born > 1200) { const F = this.cloth, at = (x, y) => ({ id: 77, x: F.x + F.z * x, y: F.y + F.z * y }), a = .3 + this.turn * .05; this.down(at(a, .4)); for (let i = 1; i < 12; i++) this.move(at(a + Math.sin(i / 3) * .14, .4 + i * .025)); this.up(at(a, .7)); } if (this.ph === 'vote' && this.mine === null && now - this.born > 1500) this.say(g.ids.find(i => i !== g.id && !g.outs.includes(i))); if (this.ph === 'devine' && this.imp === g.id && this.guess === null && now - this.born > 1500) { this.guess = 0; g.send({ g: 0 }); } }
}
