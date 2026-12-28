// L'enfilade : un plateau de nombres pour tous. On enfile du doigt des nombres égaux, puis égaux ou doubles, et tout fond en un seul bloc. Prendre une case dans l'enfilade d'un autre la coupe net.
import { T, COL, SLOT, onColor, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, dot, io, k01, line, tip } from '../core/mini.js';
import { q as Q, l as L } from '../core/art.js';
import { Theatre } from './theatre.js';
import { say, geste, pilote } from './outils5.js';

const SHOW = { melange: ['Tout se mélange', 6], or: ['Pluie d\'or', 3], jokers: ['Pluie de jokers', 4], double: ['Les nombres doublent', 7], envers: ['La gravité se retourne', 2, 14] }, TOP = 128, SECS = 90, LAST = 15, CUT = 3;
const wide = n => n > 3 ? 7 : 6, high = () => 7, hue = v => [3, 7, 1, 4, 6, 2, 5][(Math.log2(v) - 1) % 7], ink = v => [3, 4].includes(hue(v)) ? '#16181D' : '#fff';
/** Deux points la paire, et chaque case de plus rapporte davantage que la précédente. */
const pay = (n, v) => n * (n + 1) / 2 - 1 + Math.max(0, Math.log2(v) - 3) * 2 + (v >= TOP ? 20 : 0);

/** Le plateau, tenu pareil par l'arbitre, les joueurs et les robots. c[x] : une colonne, de bas en haut. v = 0 : joker. */
export class Board {
  constructor(seed, n) { const r = rng(mix(seed, 9900)); this.W = wide(n); this.H = high(n); this.no = 0; this.m = new Map(); this.c = Array.from({ length: this.W }, () => Array.from({ length: this.H }, () => this.make([++this.no, Board.roll(r, 0), 0]))); this.least = 3 + n; this.place(); this.mend(r); }
  static roll(r, t) { const u = r(); return u < .035 ? 0 : [2, 4, 8, 16][u < .42 - t * .002 ? 0 : u < .76 - t * .002 ? 1 : u < .95 ? 2 : 3]; }
  make([i, v, g]) { const e = { i, v, g }; this.m.set(i, e); return e; }
  place() { this.c.forEach((l, x) => l.forEach((e, y) => { e.x = x; e.y = y; })); }
  static near(a, b) { return a !== b && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2; }
  around(e) { const l = []; for (let x = e.x - 1; x < e.x + 2; x++) for (let y = e.y - 1; y < e.y + 2; y++) { const o = this.c[x]?.[y]; if (o && o !== e) l.push(o); } return l; }
  /** La valeur en cours d'une enfilade, ou null si elle ne tient pas. Un joker prend la valeur qui l'arrange. */
  static value(l) { let v = 0, n = 0; for (const e of l) { if (e.v) { if (v && e.v !== v && !(n > 1 && e.v === v * 2)) return null; v = e.v; } n++; } return v; }
  ok(l) { return new Set(l).size === l.length && l.every((e, i) => e && (!i || Board.near(l[i - 1], e))) && Board.value(l) !== null; }
  static sum(l) { let v = l.find(e => e.v)?.v ?? 2, s = 0; for (const e of l) { v = e.v || v; s += v; } return 2 ** Math.floor(Math.log2(s)); }
  /** Les cases d'où l'on peut partir : une voisine égale, ou un joker. */
  starts() { let n = 0; for (const e of this.m.values()) if (this.around(e).some(o => o.i > e.i && (!o.v || !e.v || o.v === e.v))) n++; return n; }
  /** Toujours de quoi jouer pour tout le monde : sinon, une case prend la valeur de sa voisine. */
  mend(r) { const out = []; for (let i = 0; i < 60 && this.starts() < this.least; i++) { const e = r.pick([...this.m.values()]), o = r.pick(this.around(e)); if (o.v && o.v !== e.v && e.v < 32) { e.v = o.v; out.push([e.i, e.v]); } } return out; }
  /** Tout fond dans la dernière case ; les colonnes se tassent et se remplissent. up : par le bas. */
  melt(l, res, fresh, up) { const last = l[l.length - 1]; for (const e of l) { if (e === last && res) continue; const q = this.c[e.x], k = q.indexOf(e); if (k >= 0) q.splice(k, 1); this.m.delete(e.i); } if (res) { this.m.delete(last.i); const q = this.c[last.x], e = this.make(res); q[q.indexOf(last)] = e; } for (const [x, ...e] of fresh) up ? this.c[x].unshift(this.make(e)) : this.c[x].push(this.make(e)); this.place(); }
  shuffle(l) { const all = l.map(i => this.m.get(i)); let k = 0; this.c = this.c.map(q => q.map(() => all[k++])); this.place(); }
}
const theatre = seed => new Theatre(seed, SHOW, { first: 16, gap: 15, n: 5, until: 80, salt: 7805 });

export const enfilade = {
  id: 'enfilade', name: 'L\'enfilade', cat: 'blocs', secs: SECS, referee: true, rule: 'Relie du doigt des nombres égaux ou doubles : ils fondent en un seul.',
  how: 'Commence par deux nombres pareils qui se touchent, même en diagonale. Continue avec le même, ou le double : 2, 2, 4, 4, 8. Lâche, et tout fond en un seul bloc. Plus l\'enfilade est longue, plus chaque case rapporte. Tout le monde joue sur le même plateau : si tu prends une case à quelqu\'un qui la tenait, tu le coupes et tu gagnes trois points. Un 128 s\'envole avec vingt points. Le dernier marque la moitié en plus. Les quinze dernières secondes comptent double.',
  art: Q(2, 13, 9, 'Y') + Q(13, 13, 9, 'Y') + Q(13, 2, 9, 'O') + L('M6.500 17.500H17.500V6.500', 'K', 2.400),
  demo: [3.8, (c, t) => {
    const q = 30, X = 5, Y = 5, N = [[4, 2, 8], [8, 4, 2], [2, 2, 16]], P = [[0, 2], [1, 2], [1, 1], [0, 0]], a = k01(t, .4, 1.9), hot = Math.min(3, Math.floor(a * 3.4)), done = k01(t, 2.15, 2.5); box(c, 2, 2, 96, 96, 12, T.panel);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const k = P.findIndex(p => p[0] === x && p[1] === y), v = N[y][x]; let px = X + (x + .5) * q, py = Y + (y + .5) * q, z = 1; box(c, X + x * q + 1.5, Y + y * q + 1.5, q - 3, q - 3, 5, T.cell); if (k >= 0 && k < 3) { px = lerp(px, X + q / 2, ease.in?.(done) ?? done * done); py = lerp(py, Y + q / 2, done * done); z = 1 - done; } if (z > 0) { const w = (q - 4) * z * (k >= 0 && k <= hot && t > .4 && !done ? 1.08 : 1); box(c, px - w / 2, py - w / 2, w, w, 5, COL[hue(v)]); text(c, String(v), px, py + 1, 14 * z, ink(v), { w: 800 }); } }
    if (t > .4 && !done) { const l = P.slice(0, hot + 1).map(([x, y]) => [X + (x + .5) * q, Y + (y + .5) * q]); if (l.length > 1) line(c, T.ink, 4, ...l); tip(c, ...l[l.length - 1]); } if (t > 2.4) { const w = 27 * (1 + Math.sin(k01(t, 2.4, 2.8) * 3.14) * .25); box(c, X + q / 2 - w / 2, Y + q / 2 - w / 2, w, w, 5, COL[hue(8)]); text(c, '8', X + q / 2, Y + q / 2 + 1, 15, ink(8), { w: 800 }); }
  }],
  server(s) {
    const B = new Board(s.seed, s.ids.length), th = theatre(s.seed), r = s.rng, held = {}; let quiet = 0;
    const last = id => { const v = s.score[id] ?? 0, l = s.ids.map(i => s.score[i] ?? 0); return s.ids.length > 1 && l.every(o => o >= v) && l.filter(o => o === v).length === 1 && s.t() > 12; }, roll = () => Board.roll(r, s.t());
    /** Après chaque changement : de quoi jouer pour tous. */
    const check = () => { const v = B.mend(r); if (v.length) s.all({ v }); };
    return {
      on(id, d) {
        const t = s.t(); if (d.h) { const l = d.h.map(i => B.m.get(i)).filter(Boolean); held[id] = l.map(e => e.i); s.all({ h: [id, held[id]] }); return; } if (!Array.isArray(d.c) || t > s.secs) return;
        const l = d.c.map(i => B.m.get(i)); held[id] = []; if (l.length < 2 || l.some(e => !e) || !B.ok(l)) { s.to(id, { no: 1 }); s.all({ h: [id, []] }); return; }
        const v = Board.sum(l), up = th.has('envers'), boom = v >= TOP, cut = s.ids.filter(o => o !== id && (held[o]?.length ?? 0) > 1 && held[o].some(i => d.c.includes(i))), gold = l.filter(e => e.g).length, res = boom ? null : [++B.no, v, 0], n = {}; for (const e of l) if (e !== l[l.length - 1] || boom) n[e.x] = (n[e.x] ?? 0) + 1;
        const fresh = []; for (const x in n) for (let i = 0; i < n[x]; i++) fresh.push([+x, ++B.no, roll(), r() < .03 ? 1 : 0]); const big = last(id) ? 1.5 : 1, p = Math.round((pay(l.length, v) * (gold ? 2 : 1) + cut.length * CUT) * big * (t > s.secs - LAST ? 2 : 1)); for (const o of cut) held[o] = [];
        B.melt(l, res, fresh, up); quiet = t; s.add(id, p); s.all({ m: [id, d.c, res, p, cut, up ? 1 : 0, big > 1 ? 1 : 0], n: fresh }); check();
      },
      tick(t) {
        const e = th.tick(t); if (e === 'melange') { const l = r.shuffle([...B.m.keys()]); B.shuffle(l); for (const i in held) held[i] = []; s.all({ x: l }); check(); }
        if (e === 'or' || e === 'jokers') { const l = r.shuffle([...B.m.values()].filter(q => q.v && !q.g && q.v < 32)).slice(0, e === 'or' ? 7 : 4); for (const q of l) e === 'or' ? q.g = 1 : q.v = 0; s.all(e === 'or' ? { o: l.map(q => q.i) } : { v: l.map(q => [q.i, 0]) }); }
        if (e === 'double') { const l = [...B.m.values()].filter(q => q.v && q.v < 32); for (const q of l) q.v *= 2; s.all({ v: l.map(q => [q.i, q.v]) }); check(); }
        if (t > quiet + 12) { quiet = t; const l = r.shuffle([...B.m.keys()]); B.shuffle(l); s.all({ x: l }); check(); }
      },
    };
  },
  client: g => new Thread(g),
  bot(b) {
    const B = new Board(b.seed, b.ids.length), Lv = b.level, r = b.rng; let at = 1.2 + r() * 1.2, plan = null, go = 0, shown = 0;
    /** La meilleure enfilade trouvée depuis quelques départs au hasard. */
    const seek = () => { const all = [...B.m.values()], long = 2 + Math.round(Lv * 4.6 + r()), tries = Math.round(4 + Lv * 22); let best = null, top = 0; for (let i = 0; i < tries; i++) { const l = [r.pick(all)]; while (l.length < long) { const o = B.around(l[l.length - 1]).filter(e => !l.includes(e) && B.ok([...l, e])); if (!o.length) break; l.push(r() < .3 + Lv * .5 ? o.reduce((p, e) => (e.v || 99) < (p.v || 99) ? e : p) : r.pick(o)); } if (l.length < 2) continue; const v = pay(l.length, Board.sum(l)) * (l.some(e => e.g) ? 2 : 1); if (v > top) { top = v; best = l; } } return best; };
    return {
      on(_, d) {
        if (d.m) { const [, c, res, , , up] = d.m; B.melt(c.map(i => B.m.get(i)), res, d.n, up); } if (d.x) B.shuffle(d.x); if (d.o) for (const i of d.o) B.m.get(i).g = 1; if (d.v) for (const [i, v] of d.v) B.m.get(i).v = v;
        if (plan && !(plan.every(e => B.m.get(e.i) === e) && B.ok(plan))) { plan = null; at = b.t() + .3 + (1 - Lv) * .8; b.send({ h: [] }); }
      },
      tick(t) {
        if (!b.live()) return; if (plan) { const k = Math.min(plan.length, 1 + Math.floor((1 - (go - t) / plan.D) * plan.length)); if (t >= go) { b.send({ c: plan.map(e => e.i) }); plan = null; at = t + lerp(1.9, 1.05, Lv) * (.6 + r() * .8); } else if (k > shown + 1 && k > 1) { shown = k; b.send({ h: plan.slice(0, k).map(e => e.i) }); } return; }
        if (t < at) return; const l = seek(); if (!l) { at = t + .5; return; } plan = l; shown = 0; plan.D = l.length * lerp(.4, .26, Lv); go = t + plan.D;
      },
    };
  },
};

class Thread {
  constructor(g) { this.g = g; this.B = new Board(g.seed, g.ids.length); this.th = theatre(g.seed); this.l = []; this.pos = new Map(); this.held = {}; this.melts = []; this.flip = new Map(); this.turn = 0; this.sent = 0; for (const e of this.B.m.values()) this.pos.set(e.i, { y: -1 - e.y * .3 - Math.random() * .5, x: e.x, v: 0 }); }
  layout() { const A = this.g.area, { W, H } = this.B, land = !!this.g.bar; this.q = Math.min((A.w - 24) / W, (A.h - (land ? 52 : 122)) / H, 84); this.x = A.x + (A.w - this.q * W) / 2; this.y = land ? A.y + 40 : A.y + 64 + Math.max(0, A.h - this.q * H - 122) * .3; }
  /** Le rang affiché, du haut vers le bas. */
  at(e) { const p = this.pos.get(e.i); return { x: this.x + (p.x + .5) * this.q, y: this.y + (p.y + .5) * this.q }; }
  hit(p, k) { let best = null, top = this.q * k; for (const e of this.B.m.values()) { const a = this.at(e), d = Math.hypot(a.x - p.x, a.y - p.y); if (d < top) { top = d; best = e; } } return best; }
  tell() { const s = this.l.map(e => e.i).join(), now = performance.now(); if (s === this.was || now - this.sent < 150) return; this.was = s; this.sent = now; this.g.send({ h: this.l.length > 1 ? this.l.map(e => e.i) : [] }); }
  down(p) { if (!this.g.live()) return; const e = this.hit(p, .72); if (!e) return; this.l = [e]; this.fin = p; this.g.buzz('tick'); this.g.sfx('pick', { vol: .4 }); }
  move(p) {
    if (!this.l.length) return; const a = this.fin ?? p, m = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / (this.q * .22))); for (let j = 1; j <= m; j++) this.step({ x: lerp(a.x, p.x, j / m), y: lerp(a.y, p.y, j / m) }); this.fin = p;
  }
  step(p) {
    const { l, g } = this, e = this.hit(p, .44); if (!e || e === l[l.length - 1]) return; if (e === l[l.length - 2]) { l.pop(); g.buzz('tick'); return; } if (l.includes(e) || !Board.near(l[l.length - 1], e)) return;
    if (!this.B.ok([...l, e])) { if (this.bad !== e) { this.bad = e; this.badT = performance.now(); g.sfx('tap', { rate: .7, vol: .35 }); } return; } l.push(e); this.bad = null; g.buzz('tick'); g.note(Math.min(16, l.length), { vol: .45 });
  }
  up() { const { l, g } = this; if (l.length > 1 && g.live()) { this.done = true; g.send({ c: l.map(e => e.i) }); this.was = ''; } else if (this.was) { g.send({ h: [] }); this.was = ''; } this.l = []; this.fin = null; }
  cancel() { this.l = []; if (this.was) { this.g.send({ h: [] }); this.was = ''; } }
  on(_, d) {
    const { g, B, q } = this, now = performance.now(); if (d.no) { g.sfx('bad', { vol: .4 }); g.buzz('twice'); } if (d.h) this.held[d.h[0]] = d.h[1];
    if (d.m) {
      const [id, c, res, p, cut, up, big] = d.m, l = c.map(i => B.m.get(i)), me = id === g.id, P = l.map(e => ({ ...this.at(e), v: e.v, g: e.g })), z = P[P.length - 1], end = l[l.length - 1], old = { ...this.pos.get(end.i) }, v = Board.sum(l); this.held[id] = []; B.melt(l, res, d.n, up); for (const i of c) this.pos.delete(i); if (res) this.pos.set(res[0], { ...old, t: now + 130 });
      const k = {}; for (const [x, i] of d.n) { k[x] = (k[x] ?? 0) + 1; this.pos.set(i, { x, y: up ? B.H - 1 + k[x] : -k[x], v: 0 }); } this.melts.push({ P, z, t: now, id });
      if (me) { g.gain(p, z.x, z.y - q * .6, { size: clamp(20 + p * .8, 22, 58) }); chord(1, clamp(P.length, 2, 9), .75); g.buzz(P.length > 4 ? 'heavy' : 'click'); if (P.length > 5) g.fx.shake(Math.min(14, P.length)); if (big && !this.told) { this.told = true; g.fx.text(g.W / 2, this.y - 14, 'Dernier : moitié en plus', { size: 20, dur: 1.4, color: g.color(id) }); } } else g.sfx('swish', { vol: .12, rate: 1.3 });
      if (me || P.length > 4) { g.fx.burst(z.x, z.y, SLOT[id], 4 + P.length, 240, q * .13); g.fx.ring(z.x, z.y, q * (.6 + P.length * .14), SLOT[id]); } if (v >= TOP) { g.fx.burst(z.x, z.y, hue(v), 28, 430, q * .18); g.fx.ring(z.x, z.y, q * 2.6, SLOT[id]); g.fx.text(z.x, z.y, String(v), { size: 50, dur: 1.2, color: g.color(id) }); g.sfx('boom', { vol: .6 }); g.fx.shake(15); }
      if (cut.includes(g.id)) { this.l = []; this.was = ''; g.sfx('slice', { vol: .7 }); g.buzz('fall'); g.fx.shake(8); g.fx.text(g.W / 2, this.y + q * B.H * .5, `${g.name(id)} te coupe`, { size: 26, dur: 1.1, color: g.color(id) }); } else if (me && cut.length) { g.sfx('slice', { vol: .6 }); g.fx.text(z.x, z.y + q * .7, `${g.name(cut[0])} coupé`, { size: 20, dur: 1.1, color: g.color(cut[0]) }); }
    }
    if (d.x) { B.shuffle(d.x); g.sfx('swish'); g.buzz('heavy'); g.fx.shake(10); for (const i in this.held) this.held[i] = []; } if (d.o) for (const i of d.o) { const e = B.m.get(i); e.g = 1; this.flip.set(i, now + Math.random() * 250); } if (d.v) { for (const [i, v] of d.v) { B.m.get(i).v = v; this.flip.set(i, now + Math.random() * 250); } if (d.v.length > 2) g.sfx('zap', { vol: .5 }); }
    // Ce qui a bougé sous mon doigt : je garde ce qui tient encore
    if (this.l.length) { const l = []; for (const e of this.l) { if (B.m.get(e.i) !== e || !B.ok([...l, e])) break; l.push(e); } if (l.length < this.l.length) this.l = l; }
  }
  tile(c, e, x, y, k, now) {
    const s = (this.q - 6) * k; if (s < 2) return; const f = this.flip.get(e.i); let w = s; if (f !== undefined) { const u = (now - f) / 260; if (u >= 1) this.flip.delete(e.i); else if (u > 0) w = s * Math.abs(Math.cos(u * Math.PI)); } box(c, x - w / 2, y - s / 2, w, s, this.q * .17 * k, e.v ? COL[hue(e.v)] : T.ink);
    if (e.g) { c.strokeStyle = COL[3]; c.lineWidth = 6; rrect(c, x - w / 2 + 1, y - s / 2 + 1, w - 2, s - 2, this.q * .15 * k); c.stroke(); c.strokeStyle = '#16181D'; c.lineWidth = 1.5; rrect(c, x - w / 2 + 4.5, y - s / 2 + 4.5, w - 9, s - 9, this.q * .1 * k); c.stroke(); }
    if (!e.v) { [1, 3, 2, 5].forEach((v, i) => { const a = now / 600 + i * Math.PI / 2; dot(c, x + Math.cos(a) * s * .2 * w / s, y + Math.sin(a) * s * .2, s * .13, COL[v]); }); return; } if (w > s * .4) text(c, String(e.v), x, y + 2, this.q * (e.v > 9 ? .4 : .48) * k, ink(e.v), { w: 800 });
  }
  obey(d) { if (d.c) this.done = true; this.g.send(d); }
  /** Un fil et ses nœuds, dans la couleur de celui qui le tient. Le nombre reste lisible dans chaque nœud. */
  thread(c, L, id, w) { const l = L.map(e => ({ ...this.at(e), v: e.v })), col = this.g.color(id), R = this.q * .29; if (!l.length) return; c.lineCap = c.lineJoin = 'round'; for (const [k, z] of [[T.panel, w + 5], [col, w]]) { c.strokeStyle = k; c.lineWidth = z; c.beginPath(); l.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); } for (const p of l) { dot(c, p.x, p.y, R + 2.5, T.panel); dot(c, p.x, p.y, R, col); text(c, p.v ? String(p.v) : '?', p.x, p.y + 1, this.q * (p.v > 9 ? .28 : .34), onColor(id), { w: 800 }); } }
  draw(c, dt, t) {
    const { g, B, q, x: X, y: Y } = this, { W, H } = B, w = q * W, h = q * H, now = performance.now(); this.th.tick(t); if (this.pilot) pilote(this, enfilade); const up = this.th.has('envers');
    box(c, X - 7, Y - 7, w + 14, h + 14, 16, T.panel); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) box(c, X + x * q + 3, Y + y * q + 3, q - 6, q - 6, q * .17, T.cell);
    // Chaque case tombe vers sa place, avec un petit rebond
    c.save(); rrect(c, X - 7, Y - 7, w + 14, h + 14, 16); c.clip(); const own = new Set(this.l); for (const e of B.m.values()) { let p = this.pos.get(e.i); if (!p) this.pos.set(e.i, p = { x: e.x, y: -1, v: 0 }); const ty = H - 1 - e.y; p.x = lerp(p.x, e.x, Math.min(1, dt * 14)); const d = ty - p.y; if (Math.abs(d) < .01 && Math.abs(p.v) < .3) { p.y = ty; p.v = 0; } else { p.v += Math.sign(d) * 62 * dt; const n = p.y + p.v * dt; if ((ty - n) * d <= 0) { p.y = ty; p.v = Math.abs(p.v) > 5 ? -p.v * .16 : 0; } else p.y = n; } if (p.t && now < p.t) continue; const a = this.at(e), u = p.t ? clamp((now - p.t) / 220, 0, 1) : 1, on = own.has(e), bad = this.bad === e && now - this.badT < 200 ? Math.sin((now - this.badT) / 14) * 4 : 0; this.tile(c, e, a.x + bad, a.y, (p.t && u < 1 ? 1 + Math.sin(u * Math.PI) * .22 : 1) * (on ? 1.05 : 1), now); }
    // Pendant que je trace, ce que je peux prendre ressort
    const last = this.l[this.l.length - 1]; if (last && g.live()) for (const e of B.around(last)) if (!own.has(e) && B.ok([...this.l, e])) { const a = this.at(e); c.strokeStyle = T.ink; c.lineWidth = 3; rrect(c, a.x - q / 2 + 3, a.y - q / 2 + 3, q - 6, q - 6, q * .17); c.stroke(); } c.restore();
    for (const id of g.others) { const l = (this.held[id] ?? []).map(i => B.m.get(i)).filter(Boolean); if (l.length) { this.thread(c, l, id, q * .1); const p = this.at(l[l.length - 1]), s = g.name(id); say(c, s, clamp(p.x, X + 24, X + w - 24), p.y - q * .5, 13, g.color(id)); } } const mine = this.pilot ? (this.held[g.id] ?? []).map(i => B.m.get(i)).filter(Boolean) : this.l; this.thread(c, mine, g.id, q * .14);
    this.melts = this.melts.filter(m => { const u = (now - m.t) / 170; if (u >= 1) return false; for (const p of m.P) this.tile(c, { ...p, i: -1 }, lerp(p.x, m.z.x, u * u), lerp(p.y, m.z.y, u * u), 1 - u * .45, now); return true; });
    if (this.l.length > 1) { const s = Board.sum(this.l), p = this.at(last), n = this.l.length, z = Math.min(q * .9, 56), y = Math.max(Y - 6, p.y - q * 1.15), x = clamp(p.x, X + z, X + w - z); box(c, x - z * .95, y - z / 2, z * 1.9, z, z * .25, T.ink); box(c, x - z * .95 + 4, y - z / 2 + 4, z - 8, z - 8, z * .18, COL[hue(s)]); text(c, String(s), x - z * .45, y + 1, z * (s > 99 ? .32 : .42), ink(s), { w: 800 }); text(c, '+' + Math.round(pay(n, s) * (this.l.some(e => e.g) ? 2 : 1) * (t > g.secs - LAST ? 2 : 1)), x + z * .47, y + 1, z * .4, T.panel, { w: 800 }); } this.tell();
    const shown = this.th.draw(c, g, t, Y - (g.bar ? 44 : 50)); if (!shown && g.live() && t > g.secs - LAST) text(c, 'Tout compte double', g.W / 2, Y - (g.bar ? 26 : 32), 17, T.ink, { w: 700 }); if (up) { const a = Math.sin(now / 180) * 3; for (const e of [-1, 1]) { const X0 = X + w / 2 + e * (g.bar ? w / 2 + 26 : w / 2 - 18), Y0 = Y + h + (g.bar ? -16 : 16) - a; line(c, COL[2], 4, [X0 - 8, Y0 + 4], [X0, Y0 - 4], [X0 + 8, Y0 + 4]); } }
    if (!this.done && g.plays !== false && g.live() && t > .3) { const s = this.l.length ? 'Continue avec le même, ou le double' : 'Relie deux nombres pareils', y = g.bar ? Y + h - 6 : Y + h + 30; say(c, s, g.W / 2, y + Math.sin(t * 4) * 2, 18, T.ink, { max: g.W - 24 }); }
  }
}
