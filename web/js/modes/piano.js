import { T, COL, SLOT, block, heart, rrect, text, shade, onColor } from '../core/theme.js';
import { clamp, lerp, mix, rng, deck } from '../core/util.js';
import { piano } from '../core/audio.js';
import { AIRS as MORE } from './airs.js';

/* ---------- Piano ----------
 * Les mêmes touches pour tous, au même instant, de plus en plus vite. Côte à côte, les téléphones jouent le même air ensemble.
 * Une rangée = un geste : une touche courte, une longue qu'on tient, ou une glissière qu'on suit du doigt. Les notes brèves se groupent, aucune touche n'est plus petite qu'une rangée.
 * Chaque air a sa manière, tirée au sort. Des touches en plus, qu'on peut laisser passer : dorées, cœurs, et les barrées qu'il ne faut pas toucher. Un air sans faute en envoie trois chez un autre. */
const LANES = 4, LIVES = 3, V0 = 2.5, UP = .074, LEAD = 1.7, TAP = 0, HOLD = 1, SLIDE = 2, GRACE = .9, GOLD = 1, HEART = 2, TRAP = 3, SENT = 3;
const STYLES = { mains: 'À deux mains', gliss: 'Tout en glissades', longues: 'Tout en longueurs', pieges: 'Ne touche pas les barrées', or: 'Pluie d\'or' };
// Airs du domaine public : demi-tons depuis le do central, durée en temps (1 par défaut).
const O = 12, AIRS = [
  ['Ode à la joie', '4 4 5 7 7 5 4 2 0 0 2 4 4:1.5 2:.5 2:2 4 4 5 7 7 5 4 2 0 0 2 4 2:1.5 0:.5 0:2 2 2 4 0 2 4:.5 5:.5 4 0 2 4:.5 5:.5 4 2 0 2 -5:2 4 4 5 7 7 5 4 2 0 0 2 4 2:1.5 0:.5 0:2'],
  ['Vive le vent', '4 4 4:2 4 4 4:2 4 7 0:1.5 2:.5 4:3 5 5 5:1.5 5:.5 5 4 4 4:.5 4:.5 4 2 2 4 2:2 7:2 4 4 4:2 4 4 4:2 4 7 0:1.5 2:.5 4:3 5 5 5:1.5 5:.5 5 4 4 4:.5 4:.5 7 7 5 2 0:3'],
  ['Le roi de la montagne', '-3 -1 0 2 4 0 4:2 3 -1 3:2 2 -2 2:2 -3 -1 0 2 4 0 4 9 7 4 0 4 7:3 -3 -1 0 2 4 0 4:2 3 -1 3:2 2 -2 2:2 -3 -1 0 2 4 0 4 9 7 4 0 4 7:3 4 6 8 9 11 8 11:2 12 8 12:2 11 8 11:2 4 6 8 9 11 8 11:2 12 8 12:2 11:3'],
  ['Galop', '0:2 2 5 4 2 7:2 7:2 7 9 4 5 2:2 2:2 2 5 4 2 0 12 11 9 7 5 4 2 0:2 2 5 4 2 7:2 7:2 7 9 4 5 2:2 2:2 2 5 4 2 0 7 2 4 0:2'],
  ['Frère Jacques', '0 2 4 0 0 2 4 0 4 5 7:2 4 5 7:2 7:.5 9:.5 7:.5 5:.5 4 0 7:.5 9:.5 7:.5 5:.5 4 0 0 -5 0:2 0 -5 0:2'],
  ['Lettre à Élise', '16 15 16 15 16 11 14 12 9:2 0 4 9 11:2 4 8 11 12:2 4 16 15 16 15 16 11 14 12 9:2 0 4 9 11:2 4 12 11 9:3'],
  ['Marche turque', '11 9 8 9 12:2 14 12 11 12 16:2 17 16 15 16 23 21 20 21 23 21 20 21 24:3 21:1 24:1 23 21 19 21 23 21 19 21 23 21 19 18 16:3'],
  ['Guillaume Tell', '7:.5 7:.5 7 7:.5 7:.5 7 7:.5 7:.5 12 14 16 7:.5 7:.5 7 7:.5 7:.5 12 16:.5 16:.5 14 11 7 7:.5 7:.5 7 7:.5 7:.5 7 7:.5 7:.5 12 14 16 12:.5 16:.5 19:2 17:.5 16:.5 14:.5 12 16 12:2'],
].map(([name, s]) => ({ name, l: s.split(' ').map(e => { const [n, d] = e.split(':'); return { n: +n, d: +(d ?? 1) }; }) }));
/** Les airs de Quel air ?, quand leurs notes se rangent bien par temps : des groupes de trois temps au plus. */
const HAVE = /joie|Vive le vent|roi de la montagne|cancan|Frère|Élise|Marche turque|Guillaume/, groups = l => { const G = []; let d = 0, k = 0; for (const e of l) { d += e.d; k++; if (Math.abs(d - Math.round(d)) < .01) { G.push([Math.round(d), k]); d = k = 0; } } if (k) G.push([9, k]); return G; };
for (const a of MORE) { if (HAVE.test(a.name)) continue; const l = a.n.map((e, i) => ({ n: e.k, d: Math.round(((a.n[i + 1]?.at ?? a.len) - e.at) * a.bpm / 60 * 12) / 12 })), G = groups(l); if (l.length > 13 && G.every(([d, k]) => d < (k > 1 ? 4 : 6) && k < 7)) AIRS.push({ name: a.name.split(', ')[0], l }); }

/** La partition, écrite au fur et à mesure : même graine, mêmes touches. Une touche : rangée r, longueur d, couloir, notes [demi-ton, retard]. */
export class Sheet {
  constructor(seed) { this.r = rng(mix(seed, 210)); this.l = []; this.end = 0; this.lane = -1; this.k = 0; this.bag = deck(seed, AIRS.length, 5); this.calm = 9; this.busy = new Map(); this.b = new Map(); this.titles = []; this.ways = this.r.shuffle(Object.keys(STYLES)); }
  at(i) { while (this.l.length <= i + 12) this.more(); return this.l[i]; }
  put(o) { const e = { i: this.l.length, r: this.end, d: 1, kind: TAP, a: this.k, ...o }; this.l.push(e); for (let j = 0; j < e.d; j++) this.busy.set(e.r + j, (this.busy.get(e.r + j) ?? 0) | 1 << e.lane); return e; }
  /** Les couloirs libres d'une rangée ; wide : libres aussi juste avant et juste après. */
  free(r, wide) { if (this.b.has(r)) return []; const m = (this.busy.get(r) ?? 0) | (wide ? (this.busy.get(r - 1) ?? 0) | (this.busy.get(r + 1) ?? 0) : 0); return [0, 1, 2, 3].filter(x => !(m >> x & 1)); }
  /** Ce qui se pose à côté des touches d'un air, une fois qu'il est écrit. */
  extras(from, way) { const R = this.r, gold = way === 'or' ? .3 : .05, trap = way === 'pieges' ? .4 : this.k > 3 ? .05 : 0; let heart = this.k % 2 ? Infinity : from + 6 + R.int(12); for (let r = from + 2; r < this.end - 1; r++) { const a = R(), x = R(), k = r >= heart ? HEART : a < gold ? GOLD : a < gold + trap ? TRAP : 0, l = k ? this.free(r, k === TRAP) : []; if (!l.length) continue; this.b.set(r, { r, lane: l[Math.floor(x * l.length)], k }); if (k === HEART) heart = Infinity; } }
  more() {
    if (!this.bag.length) this.bag = this.r.shuffle(AIRS.map((_, i) => i)); const a = AIRS[this.bag.pop()], up = this.k++ ? this.r.int(5) - 2 : 0, G = [], way = this.k > 1 ? this.ways[(this.k - 2) % this.ways.length] : ''; let g = null; this.titles.push({ r: this.k > 1 ? this.end : -1, name: a.name, say: STYLES[way] ?? '' }); if (this.k > 1) this.end++; const from = this.end;
    for (const e of a.l) { g ??= { d: 0, notes: [] }; g.notes.push([e.n + up, g.d]); g.d += e.d; if (Math.abs(g.d - Math.round(g.d)) < .01) { g.d = Math.round(g.d); G.push(g); g = null; } }
    if (way === 'longues') for (let i = 0; i < G.length - 1; i++) if (G[i].d === 1 && G[i + 1].d === 1 && this.r() < .6) { G[i] = { d: 2, notes: [...G[i].notes, ...G[i + 1].notes.map(([n, o]) => [n, o + 1])] }; G.splice(i + 1, 1); }
    let old = null; for (let i = 0; i < G.length; i++) {
      const { d, notes } = G[i], n = notes[0][0];
      // Glissière : trois ou quatre touches courtes de suite, dans des couloirs voisins
      let run = 0; while (run < 4 && G[i + run]?.d === 1) run++;
      if (--this.calm < 0 && run >= 3 && this.r() < (way === 'gliss' ? .9 : .4)) {
        const up = this.lane === 0 ? true : this.lane === 3 ? false : this.r() < .5, len = run > 3 && this.r() < .5 ? 4 : 3, free = [0, 1, 2, 3].filter(x => x !== this.lane && (up ? x + len <= 4 : x - len >= -1)); let from = free.length ? this.r.pick(free) : -1, last = null;
        if (from >= 0) { for (let k = 0; k < len; k++) { const e = this.put({ kind: SLIDE, lane: from + (up ? k : -k), notes: G[i + k].notes }); if (last) { last.next = e; e.prev = last; } last = e; this.end++; } this.lane = last.lane; old = last.notes[0][0]; i += len - 1; this.calm = way === 'gliss' ? 1 : 5; continue; }
      }
      const free = [0, 1, 2, 3].filter(x => x !== this.lane), go = old === null ? 0 : Math.sign(n - old), pref = free.filter(x => go * (x - this.lane) > 0), lane = this.r.pick(pref.length && this.r() < .62 ? pref : free), L = Math.min(d, 4); old = n; // la note monte : plutôt vers la droite
      this.put({ lane, notes, d: L, kind: L > 1 ? HOLD : TAP });
      if (this.k > 1 && this.r() < (way === 'mains' ? .55 : L > 1 ? 0 : Math.min(.2, .05 * this.k))) this.put({ r: this.end + (L > 1 ? 1 : 0), lane: this.r.pick([0, 1, 2, 3].filter(x => x !== lane)), notes: [[n - O, 0]], two: true });
      this.lane = lane; this.end += L;
    }
    this.extras(from, way);
  }
}
/** Rangées défilées à l'instant t, et vitesse. */
const run = t => t <= 0 ? -LEAD : V0 * t + UP * t * t / 2 - LEAD, speed = t => V0 + UP * Math.max(0, t);

/** Les vies et les touches à venir d'un autre. */
function peek(c, m, x, y, s) {
  c.fillStyle = T.panel; rrect(c, x, y, s, s, 5); c.fill(); const [n = LIVES, next = ''] = m ?? [], w = s / LANES, h = s * .24;
  for (let i = 0; i < next.length && i < 3; i++) { c.fillStyle = T.ink; rrect(c, x + +next[i] * w + 1, y + s * .72 - (i + 1) * h + 1, w - 2, h - 2, 2); c.fill(); }
  if (n < 0) return; const r = s * .085; for (let i = 0; i < LIVES; i++) { c.fillStyle = i < n ? COL[1] : T.cell; heart(c, x + s / 2 + (i - 1) * s * .28, y + s * .86, r); }
}
const ahead = (sh, i) => { let s = ''; for (let k = i; s.length < 3; k++) if (!sh.at(k).two) s += sh.at(k).lane; return s; };

export const classic = {
  id: 'piano', name: 'Piano', label: 'Ensemble', rule: 'Touche, tiens les longues, suis les glissières. Trois erreurs, tu sors.', secs: 120, last: true, aim: true, mini: [1, 1], peek,
  how: 'Les mêmes touches pour tous, au même instant, de plus en plus vite. Touche les courtes, tiens les longues jusqu\'au bout, suis les glissières sans lever le doigt. Chaque air se joue à sa manière : à deux mains, en glissades, tout en longueurs. À côté, prends les dorées, cinq points, et les cœurs, une vie ; ne touche jamais les barrées. Un air sans faute en envoie trois chez un autre, celui que tu vises en haut. Trois erreurs et tu sors, le dernier debout gagne.',
  client: g => new Piano(g),
  bot(b) {
    const sh = new Sheet(b.seed), cap = 5.2 + b.level * 3.6 + b.rng() * 1.4; let i = 0, n = 0, lives = LIVES, safe = 0, air = 1, clean = true, risk = 0;
    return { on(f, d) { if (d?.p) risk += d.p; }, tick(t) {
      if (!b.live()) return; const S = run(t); let ch = false; for (let e; (e = sh.at(i)).r - S < .9;) {
        i++; const v = speed(t), p = .004 + Math.max(0, v / cap - .62) ** 2 * .5, x = e.two ? null : sh.b.get(e.r); let ko = b.rng() < p; if (e.a !== air) { air = e.a; const l = b.foes(); if (clean && l.length) b.to(b.rng.pick(l), { p: SENT }); clean = true; }
        if (x?.k === GOLD && b.rng() < .3 + b.level * .5) n += 5; if (x?.k === HEART && b.rng() < .75) lives < LIVES ? lives++ : n += 3; if (x?.k === TRAP && b.rng() < .02 * (1.3 - b.level)) ko = true; if (risk && b.rng() < .3) { risk--; if (b.rng() < .02 + (1 - b.level) * .1 + v / cap * .05) ko = true; }
        if (t > safe && ko) { lives--; clean = false; safe = t + GRACE; } else n += e.kind === HOLD ? 1 + Math.round(e.d * (.4 + b.level * .6)) : 1; ch = true; }
      if (ch) { b.score(n); b.snap([lives, ahead(sh, i)]); if (lives <= 0) b.out(); }
    } };
  },
};
const GOAL = 150;
export const race = {
  id: 'piano-course', name: 'Piano', label: 'Course', rule: `Le premier à ${GOAL} gagne. Chacun son rythme, une erreur t'arrête une seconde.`, secs: 60, aim: true, mini: [1, 1], peek, referee: true,
  how: `Le clavier avance à ton rythme. Le premier à ${GOAL} points gagne, mais une fausse note t'arrête une seconde. Une touche dorée vaut quatre points, dix si tu es dernier. Ne touche pas les barrées : un air sans faute en envoie trois chez un autre, celui que tu vises en haut.`,
  server(s) { let won = false; return { on(id, d) { if (won || !(d.v > (s.score[id] ?? 0))) return; s.set(id, Math.min(GOAL, d.v)); if (d.v >= GOAL) { won = true; s.all({ win: id }); s.end(1.2); } } }; },
  client: g => new Piano(g, true),
  bot(b) {
    const sh = new Sheet(b.seed); let i = 0, n = 0, at = .5, air = 1, clean = true, risk = 0; const pace = () => (.36 - b.level * .19) * (.8 + b.rng() * .4);
    return { on(f, d) { if (d?.p) risk += d.p; }, tick(t) { if (!b.live() || t < at || n >= GOAL) return; if (b.rng() < .012 || risk && b.rng() < .25 && (risk--, b.rng() < .06 + (1 - b.level) * .12)) { at = t + 1.1; clean = false; return; } const e = sh.at(i++), h = e.kind === HOLD; if (e.a !== air) { air = e.a; const l = b.foes(); if (clean && l.length) b.to(b.rng.pick(l), { p: SENT }); clean = true; } const x = e.two ? 0 : sh.b.get(e.r)?.k; if ((x === GOLD || x === HEART) && b.rng() < .25 + b.level * .5) n += 4; n += h ? 1 + e.d : 1; at += h ? e.d / RUN + .1 : pace(); if (at < t - .1) at = t; b.send({ v: n }); b.snap([-1, ahead(sh, i)]); } };
  },
};
/** En course, vitesse à laquelle une touche longue se déroule sous le doigt. */
const RUN = 5.5;

class Piano {
  constructor(g, solo = false) { this.g = g; this.solo = solo; this.s = new Sheet(g.seed); this.i = 0; this.n = 0; this.done = new Map(); this.miss = new Map(); this.S = -LEAD; this.safe = 0; this.stop = 0; this.flash = []; this.press = [0, 0, 0, 0]; this.f = new Map(); this.held = new Map(); this.air = 1; this.clean = true; if (!solo) g.lives = { n: LIVES, max: LIVES }; this.layout(); this.tell(); }
  layout() { const A = this.g.area, land = !!this.g.bar, side = this.solo ? 44 : 0; this.w = Math.min(A.w - (land ? 24 : 12) - side, Math.max(420, A.h * (land ? 1.5 : .8)), 760); this.x = (A.w - this.w - side) / 2 + (side ? 4 : 0); this.lw = this.w / LANES; this.y0 = A.y; this.y1 = A.y + A.h + (land ? 0 : 6); this.h = clamp((this.y1 - this.y0) / 4, 92, 230); }
  tell() { this.g.snap([this.solo ? -1 : this.g.lives.n, ahead(this.s, this.i)]); }
  /** Bord bas d'une rangée à l'écran, et rangée sous un point. */
  yAt(r) { return this.y1 - (r - this.S) * this.h; }
  rAt(y) { return this.S + (this.y1 - y) / this.h; }
  lane(p) { return Math.floor((p.x - this.x) / this.lw); }
  down(p) { const l = this.lane(p); if (l >= 0 && l < LANES && p.y > this.y0 - 6 && !this.extra(l, p)) this.hit(l, p); }
  /** Une touche en plus sous le doigt : dorée, cœur, ou barrée. */
  extra(l, p) {
    const g = this.g, u = this.rAt(p.y), r = Math.floor(u), b = this.s.b.get(r); if (!b || b.lane !== l || b.done || performance.now() < this.stop) return false; if (b.k === TRAP && (u - r < .14 || u - r > .9)) return true; b.done = performance.now(); const x = this.x + (l + .5) * this.lw, y = this.yAt(r + .5); this.press[l] = b.done;
    if (b.k === TRAP) { this.clean = false; g.fx.burst(x, y, 1, 14, 300, 12); this.wrong(l); return true; }
    if (b.k === HEART && !this.solo && g.lives.n < LIVES) { g.lives.n++; g.sfx('pick'); g.fx.text(x, y - 20, 'Une vie', { size: 26, color: COL[1] }); this.tell(); } else { const v = this.solo ? this.last ? 10 : 4 : b.k === HEART ? 3 : 5; this.add(v); g.fx.text(x, y - 20, '+' + v, { size: 32 }); }
    g.sfx('done', { vol: .4, rate: 1.3 }); g.buzz('heavy'); g.fx.burst(x, y, b.k === HEART ? 1 : 3, 12, 280, 10); g.fx.ring(x, y, this.lw * .7, b.k === HEART ? 1 : 3); return true;
  }
  /** Dernier, et vraiment derrière : les dorées valent plus. */
  get last() { const g = this.g; return g.others.length > 0 && g.others.every(i => (g.scores[i] ?? 0) > this.n + 6); }
  /** Un air fini sans faute part chez un autre : celui qu'on vise, ou le plus dangereux. */
  gift() { const g = this.g, l = g.foes(); if (!l.length) return; const id = l.includes(g.lock) ? g.lock : l.sort((a, b) => this.solo ? (g.scores[b] ?? 0) - (g.scores[a] ?? 0) : (g.mini[b]?.[0] ?? 0) - (g.mini[a]?.[0] ?? 0) || (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = g.foeAt(id); g.to(id, { p: SENT }); g.fx.text(g.W / 2, this.y0 + 70, 'Sans faute !', { size: 30, dur: 1.2 }); g.fx.fly(g.W / 2, this.y0 + 90, q.x, q.y, 1, SENT, 22); g.sfx('swish'); }
  /** Des touches barrées arrivent, au-dessus de ce qu'on voit déjà. */
  trap(n, by) { const s = this.s, g = this.g; n = Math.min(n, 6 - [...s.b.values()].filter(b => b.by !== undefined && !b.done && b.r > this.S).length); let r = Math.ceil(this.S + (this.y1 - this.y0) / this.h + .3); for (let k = 0; k < 24 && n > 0; k++, r++) { while (s.end < r + 3) s.more(); const l = s.titles.some(e => e.r === r) ? [] : s.free(r, true); if (!l.length) continue; s.b.set(r, { r, lane: g.rng.pick(l), k: TRAP, by }); n--; r += 1; } }
  move(p) {
    const f = this.f.get(p.id); if (!f) return; f.y = p.y; if (!f.e || f.e.kind !== SLIDE) return; const to = clamp(this.lane(p), 0, LANES - 1); // le doigt suit la glissière, même d'un geste vif
    while (f.e.next && !this.miss.has(f.e.next.i)) { const e = f.e.next, w = Math.sign(e.lane - f.e.lane); if ((to - e.lane) * w < 0 || this.yAt(e.r) < this.y0 + 4) break; f.e = e; if (!this.done.has(e.i)) this.play(e, { x: this.x + (e.lane + .5) * this.lw, y: p.y }); }
  }
  up(p) { const f = this.f.get(p.id); this.f.delete(p.id); if (f?.e?.kind === HOLD) this.drop(f.e); }
  cancel(p) { if (p) this.up(p); else for (const id of [...this.f.keys()]) this.up({ id }); }
  key(e) { const l = { d: 0, f: 1, j: 2, k: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }[e.key]; if (l !== undefined && !e.repeat) this.hit(l, { id: 'k' + l, x: this.x + (l + .5) * this.lw, y: this.y1 - this.h * .8 }); }
  /** La touche visée dans ce couloir, sans jamais sauter plus d'une rangée. */
  hit(l, p) {
    const now = performance.now(), s = this.s; this.press[l] = now; if (now < this.stop) return; const a = s.at(this.i).r; let e = null, far = false;
    for (let k = this.i; ; k++) { const o = s.at(k); if (o.r > a + 4) break; if (o.lane !== l || this.done.has(k) || this.miss.has(k)) continue; if (this.yAt(o.r) < this.y0 + 6) break; if (o.r > a + (this.solo ? 0 : 1.01)) { far = true; break; } e = o; break; }
    if (!e) { if (!far && !(this.held.size && s.l.some(o => this.held.has(o.i) && o.lane === l))) this.wrong(l); return; }
    this.f.set(p.id, { e, y: p.y }); if (e.kind === HOLD) return this.grab(e, p); this.play(e, p);
  }
  add(n) { const g = this.g, a = this.s.at(this.i).a; if (a !== this.air) { this.air = a; if (this.clean) this.gift(); this.clean = true; } this.n += n; if (this.solo) { g.scores[g.id] = g.mine = Math.min(GOAL, this.n); g.bump = 1; g.send({ v: this.n }); } else { g.score(this.n); g.side = String(this.n); } }
  sing(notes) { for (const [n, o] of notes) o ? setTimeout(() => this.g.over || piano(n, .85), o * 1000 / (this.solo ? RUN : speed(this.g.t()))) : (piano(n, .95), piano(n - O, .22)); }
  play(e, p) {
    const g = this.g; this.done.set(e.i, performance.now()); this.sing(e.notes); g.buzz('tick'); g.fx.ring(this.x + (e.lane + .5) * this.lw, clamp(p.y, this.y0, this.y1), this.lw * .55, SLOT[g.id]);
    if (e.prev && !e.next) g.fx.burst(this.x + (e.lane + .5) * this.lw, clamp(p.y, this.y0, this.y1), SLOT[g.id], 7, 200, 9); this.add(1); this.walk(); this.tell();
  }
  /** Touche longue : on la tient jusqu'en haut. La lâcher trop tôt ne coûte que ses points. */
  grab(e, p) {
    const g = this.g, h = this.held.get(e.i) ?? { e, y: p.y, k: 0, pts: 0 }; h.y = clamp(p.y, this.y0 + 20, this.yAt(e.r)); h.id = p.id; this.held.set(e.i, h); g.buzz('tick'); g.fx.ring(this.x + (e.lane + .5) * this.lw, h.y, this.lw * .55, SLOT[g.id]);
    if (this.solo) { h.at ??= 0; } else { this.done.set(e.i, performance.now()); this.walk(); this.tell(); } this.feed(h, 0);
  }
  /** Longueur déjà parcourue. */
  part(h) { return this.solo ? h.at : clamp(this.rAt(h.y) - h.e.r, 0, h.e.d); }
  feed(h, dt) {
    const { e } = h; if (this.solo) h.at = Math.min(e.d, h.at + dt * RUN); const u = this.part(h); while (h.k < e.notes.length && e.notes[h.k][1] <= u + .001) { const [n] = e.notes[h.k++]; piano(n, .95); piano(n - O, .22); }
    const pts = u >= e.d - .12 ? 1 + e.d : 1 + Math.floor(u); if (pts > h.pts) { this.add(pts - h.pts); h.pts = pts; } if (u >= e.d - .12) this.whole(h);
  }
  whole(h) { const g = this.g, e = h.e, x = this.x + (e.lane + .5) * this.lw; this.held.delete(e.i); h.full = true; this.done.set(e.i, performance.now()); e.part = e.d; g.buzz('click'); g.fx.burst(x, clamp(this.yAt(e.r + e.d) + 30, this.y0, this.y1), SLOT[g.id], 10, 240, 10); g.fx.text(x, clamp(this.yAt(e.r + e.d) + 20, this.y0 + 40, this.y1 - 60), '+' + (1 + e.d), { size: 26 }); this.walk(); this.tell(); }
  drop(e) { const h = this.held.get(e.i); if (!h || h.full) return; if (this.solo) { h.id = null; return; } e.part = this.part(h); this.held.delete(e.i); this.done.set(e.i, performance.now()); }
  walk() { while (this.done.has(this.i) || this.miss.has(this.i)) this.i++; }
  wrong(l, e) {
    const g = this.g, now = performance.now(); this.clean = false; this.flash.push({ l, t: now }); if (now < this.safe) return; g.sfx('bad'); g.buzz('heavy'); g.fx.shake(12); this.safe = now + GRACE * 1000;
    if (this.solo) { this.stop = now + 1000; return; } const n = --g.lives.n, x = this.x + (l + .5) * this.lw; g.fx.burst(x, this.y1 - 40, 1, 14, 320, 12); this.tell(); if (n <= 0) g.out();
  }
  on(f, d) { if (d.p) { if (this.g.outs.includes(this.g.id)) return; this.trap(d.p, f); const g = this.g, a = g.foeAt(f); g.sfx('warn', { vol: .6 }); g.buzz('twice'); g.fx.fly(a.x, a.y, g.W / 2, this.y0 + 20, 1, d.p, 20); g.fx.text(g.W / 2, this.y0 + 60, `${g.name(f)} t'envoie des pièges`, { size: 22, dur: 1.3, color: g.color(f) }); return; } if (d.win !== undefined && d.win !== this.g.id) this.g.fx.text(this.g.W / 2, this.y0 + 60, this.g.name(d.win) + ' a fini', { size: 26, dur: 1.4 }); if (d.win === this.g.id) { this.g.sfx('win', { vol: .8 }); } }
  draw(c, dt, t) {
    const { g, s, x: X, w: W, lw, h, y0, y1 } = this, now = performance.now(), H = y1 - y0 + 40;
    if (this.solo) { const e = s.at(this.i), u = this.held.get(this.i)?.at ?? 0, to = e.r + u * .8 - .45; this.S += (to - this.S) * Math.min(1, dt * 16); }
    else { this.S = run(Math.max(0, t)); if (g.live()) for (let e; (e = s.at(this.i)) && this.yAt(e.r + (e.kind === HOLD ? .9 : e.d)) > y1 + 2;) { this.miss.set(e.i, now); this.wrong(e.lane, e); this.walk(); if (!g.live()) break; } }
    for (const o of [...this.held.values()]) if (o.id !== null && g.live()) { const f = this.f.get(o.id); if (f) o.y = clamp(f.y, y0 + 20, y1); this.feed(o, dt); }
    c.save(); c.beginPath(); c.rect(X - 2, y0, W + 4, H); c.clip(); c.fillStyle = T.panel; rrect(c, X, y0, W, H, 12); c.fill();
    for (let l = 0; l < LANES; l++) { const k = 1 - clamp((now - this.press[l]) / 160, 0, 1); if (k > 0 && this.press[l]) { c.globalAlpha = k * .5; c.fillStyle = T.cell; c.fillRect(X + l * lw, y0, lw, H); c.globalAlpha = 1; } }
    c.fillStyle = T.line; for (let l = 1; l < LANES; l++) c.fillRect(X + l * lw - .75, y0, 1.5, H);
    for (const f of this.flash) { const k = 1 - (now - f.t) / 420; if (k <= 0) continue; c.globalAlpha = k * .75; c.fillStyle = COL[1]; c.fillRect(X + f.l * lw, y0, lw, H); c.globalAlpha = 1; } this.flash = this.flash.filter(f => now - f.t < 420);
    const col = SLOT[g.id], mine = COL[col], m = 3, from = Math.max(0, this.i - 14), fade = k => { const at = this.done.get(k); return at === undefined || this.held.has(k) ? 1 : 1 - clamp((now - at) / 260, 0, 1) * .76; };
    // Entre deux airs, une rangée vide : le nom du suivant, et sa manière
    for (const e of s.titles) { const y = this.yAt(e.r + .5); if (y < y0 - h || y > y1 + h) continue; c.fillStyle = T.panel; c.fillRect(X + 2, y - h * .42, W - 4, h * .84); text(c, e.name, X + W / 2, y - (e.say ? 11 : 0), 23, T.ink, { w: 800, max: W - 24 }); if (e.say) text(c, e.say, X + W / 2, y + 15, 16, T.sub, { w: 600, max: W - 24 }); }
    // Rubans des glissières, sous les touches
    for (let k = from; ; k++) { const e = s.at(k); if (this.yAt(e.r) < y0 - h) break; if (!e.next) continue; const ok = this.done.has(e.i), x1 = X + (e.lane + .5) * lw, x2 = X + (e.next.lane + .5) * lw, a = this.yAt(e.r + .5), b = this.yAt(e.next.r + .5); c.globalAlpha = fade(e.next.i) * (ok ? 1 : .55); c.strokeStyle = ok ? mine : T.sub; c.lineWidth = lw * .36; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, a); c.lineTo(x2, b); c.stroke(); c.globalAlpha = 1; }
    for (let k = from; ; k++) {
      const e = s.at(k), yb = this.yAt(e.r), yt = yb - e.d * h; if (yb < y0 - 4) break; if (yt > y1 + 40) continue; const at = this.done.get(k), x = X + e.lane * lw, bad = this.miss.has(k), hold = e.kind === HOLD, H = this.held.get(k), ww = lw - 2 * m;
      if (at !== undefined && !hold) { const u = clamp((now - at) / 260, 0, 1), z = 1 + Math.sin(u * Math.PI) * .05; c.globalAlpha = 1 - u * .78; c.fillStyle = mine; rrect(c, x + lw / 2 - ww * z / 2, (yb + yt) / 2 - (h - 2 * m) * z / 2, ww * z, (h - 2 * m) * z, 11); c.fill(); c.globalAlpha = 1; continue; }
      c.globalAlpha = hold ? fade(k) : 1; c.fillStyle = bad ? COL[1] : shade(T.ink, T.dark ? -.35 : .22); rrect(c, x + m, yt + m, ww, e.d * h - 2 * m, 11); c.fill(); c.fillStyle = bad ? COL[1] : T.ink; rrect(c, x + m, yt + m, ww, e.d * h - 2 * m - 7, 11); c.fill();
      if (hold && !bad) {
        const u = H ? this.part(H) : at !== undefined ? e.part ?? 0 : 0, cx = x + lw / 2, r = Math.min(lw, h) * .2, dot = yb - h * .5; c.fillStyle = T.sub; rrect(c, cx - 2.5, yt + r * 1.6, 5, dot - yt - r * 2.6, 2.5); c.fill(); c.beginPath(); c.arc(cx, yt + r * 1.3, 5, 0, 7); c.fill();
        c.strokeStyle = T.bg; c.lineWidth = 4; c.beginPath(); c.arc(cx, dot, r, 0, 7); c.stroke();
        if (u > 0) { const y = yb - u * h; c.save(); rrect(c, x + m, yt + m, ww, e.d * h - 2 * m, 11); c.clip(); c.fillStyle = mine; c.fillRect(x, y, lw, yb - y); if (H) { c.fillStyle = onColor(g.id); c.globalAlpha = .85; rrect(c, x + lw * .18, y + 5, lw * .64, 5, 2.5); c.fill(); } c.restore(); }
      }
      if (e.kind === SLIDE && !bad && (e.next || e.prev)) { const w = Math.sign(e.next ? e.next.lane - e.lane : e.lane - e.prev.lane), cx = x + lw / 2, cy = (yb + yt) / 2 - 3, r = Math.min(lw, h) * .15; c.strokeStyle = T.bg; c.lineWidth = r * .5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (e.next) { c.moveTo(cx - w * r * .5, cy - r); c.lineTo(cx + w * r * .5, cy); c.lineTo(cx - w * r * .5, cy + r); } else c.arc(cx, cy, r * .7, 0, 7); c.stroke(); }
      c.globalAlpha = 1; if (!k && t < 1.2 && !hold && !e.next) { c.fillStyle = T.bg; c.beginPath(); const cx = x + lw / 2, cy = yb - h * .56, r = 9 + Math.sin(now / 150) * 2; c.moveTo(cx - r, cy - r * .5); c.lineTo(cx + r, cy - r * .5); c.lineTo(cx, cy + r * .8); c.fill(); }
    }
    for (let r = Math.floor(this.S) - 1; this.yAt(r) > y0 - 4; r++) if (s.b.has(r)) this.bonus(c, s.b.get(r), now);
    if (now < this.stop) { const k = (this.stop - now) / 1000; c.fillStyle = COL[1]; c.globalAlpha = .16 + k * .14; c.fillRect(X, y0, W, H); c.globalAlpha = 1; }
    c.restore();
    if (this.pilot && g.live()) this.auto(now); if (this.solo) { // la course, sur le côté
      const x = X + W + 22, a = y0 + 16, b = y1 - 16; c.fillStyle = T.cell; rrect(c, x - 2.5, a, 5, b - a, 2.5); c.fill(); for (const id of [...g.others, g.id]) { this.go ??= {}; const v = this.go[id] = lerp(this.go[id] ?? 0, g.scores[id] ?? 0, Math.min(1, dt * 10)), y = lerp(b, a, clamp(v / GOAL, 0, 1)), z = id === g.id ? 22 : 17; block(c, x - z / 2, y - z / 2, z, SLOT[id]); }
    }
  }
}
export const pianos = [classic, race];
/** Une touche en plus : dorée, cœur, ou barrée. Celle d'un autre porte sa couleur. */
Piano.prototype.bonus = function (c, b, now) {
  if (!b.k) return; const { x: X, lw, h, g } = this, x = X + b.lane * lw + 3, y = this.yAt(b.r + 1) + 3, w = lw - 6, H = h - 6, cx = x + w / 2, cy = y + H / 2 - 3, r = Math.min(w, H) * .2, u = b.done ? clamp((now - b.done) / 260, 0, 1) : 0, col = COL[b.k === TRAP ? SLOT[g.id] === 1 ? 6 : 1 : b.k === GOLD || this.solo ? 3 : 4]; if (u >= 1) return;
  c.globalAlpha = 1 - u; c.fillStyle = shade(col, -.18); rrect(c, x, y, w, H, 11); c.fill(); c.fillStyle = col; rrect(c, x, y, w, H - 7, 11); c.fill();
  if (b.k === TRAP) { c.strokeStyle = '#fff'; c.lineWidth = r * .5; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - r, cy - r); c.lineTo(cx + r, cy + r); c.moveTo(cx + r, cy - r); c.lineTo(cx - r, cy + r); c.stroke(); if (b.by !== undefined) block(c, cx - 9, y + H - 34, 18, SLOT[b.by]); } else if (b.k === HEART && !this.solo) { c.fillStyle = COL[1]; heart(c, cx, cy, r * 1.15); } else text(c, '+' + (this.solo ? this.last ? 10 : 4 : 5), cx, cy + 2, Math.min(34, w * .4), '#16181D', { w: 800 });
  c.globalAlpha = 1;
};
/** Le pilote des essais : il joue juste, prend les dorées et laisse les barrées. */
Piano.prototype.auto = function (now) {
  const s = this.s, e = s.at(this.i); if (now < (this.hand ?? 0)) return; for (let r = Math.floor(this.S); r < this.S + 3; r++) { const b = s.b.get(r); if (b?.k && b.k !== TRAP && !b.done) { this.extra(b.lane, { x: 0, y: this.yAt(r + .5) }); return; } }
  if (this.held.has(e.i) || !this.solo && this.yAt(e.r) < this.y0 + this.h * 2) return; this.hand = now + (this.solo ? 170 : 40); const x = this.x + (e.lane + .5) * this.lw, y = this.yAt(e.r + .4), id = 'p' + e.i; if (e.kind === HOLD) { this.hit(e.lane, { id, x, y: this.yAt(e.r + .2) }); return; } this.hit(e.lane, { id, x, y }); this.f.delete(id);
};
