// Mainmise : un seul puits pour tous. Un nombre posé contre son pareil le double, et le bloc change de couleur : il est à celui qui vient de jouer.
import { T, COL, SLOT, text, shade, onColor } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box, line, k01, pop } from '../core/mini.js';
import { aide, doigt, chez } from './aide.js';

const SECS = 80, R = 7, PASS = .12, WAIT = .42, STAGE = 26, colsOf = n => n < 3 ? 5 : n < 5 ? 6 : 7, short = v => v < 1e4 ? String(v) : Math.round(v / 1024) + 'k';
/** La pioche : le même sac pour tous, mélangé pour chacun. Un bloc sur dix est spécial : l'étoile double ce qu'elle touche, la masse l'écrase. */
const SACK = [1, 1, 1, 2, 2, 2, 3, 3, 4, 0], pick = (seed, id, k) => { const b = k / 10 | 0, e = rng(mix(seed, 8900 + id * 64 + b)).shuffle([...SACK])[k % 10]; return e ? { e } : { s: b % 3 === 1 ? 'masse' : 'etoile' }; };
/** Les nombres montent avec le temps : la même pièce vaut deux fois plus à chaque étape. */
const worth = (p, t) => p.s ? 0 : 2 ** (p.e + Math.min(2, Math.max(0, t) / STAGE | 0));

/** Le puits, sans dessin : le même chez l'hôte, sur chaque téléphone et dans la tête des robots. */
export class Pit {
  constructor(seed, n) {
    this.C = colsOf(n); this.c = Array.from({ length: this.C }, () => []); this.n = 0; this.seed = seed; this.wn = 0; this.bank = {}; this.hot = []; this.by = null; const r = rng(mix(seed, 8890)), way = r.int(5), m = this.C - 1;
    for (let x = 0; x < this.C; x++) { const a = [2, 1 + x % 2, x < this.C / 2 ? 3 : 1, Math.min(x, m - x) + 1, 3 - Math.min(2, Math.min(x, m - x))][way], u = r.int(2); let was = 0; for (let y = 0; y < Math.min(3, a + (way < 2 ? u : 0)); y++) { let v; do v = 2 ** (1 + r.int(4)); while (v === was || this.c[x - 1]?.[y]?.v === v); was = v; this.c[x].push(this.cell(v, null)); } }
  }
  cell(v, o) { return { id: this.n++, v, o }; }
  /** Peut-on lâcher ici ? Une étoile et une masse ont besoin d'un bloc dessous. */
  room(x, v, s) { const l = this.c[x]; return !!l && (s ? l.length > 0 : l.length < R || l.at(-1).v === v); }
  fire(x, v, o, s) {
    this.by = o; const l = this.c[x]; if (s === 'masse') { const e = l.pop(); return { e, s, x, y: l.length }; } if (s === 'etoile') { const e = l.at(-1), was = e.o; e.v *= 2; e.o = o; this.hot = [e]; return { e, s, x, y: l.length - 1, was }; }
    const e = this.cell(v, o); l.push(e); this.hot = [e]; return { e, x, y: l.length - 1 };
  }
  find(e) { for (let x = 0; x < this.C; x++) { const y = this.c[x].indexOf(e); if (y >= 0) return [x, y]; } return null; }
  /** Une fusion, ou rien. Tout ce qui a glissé peut fusionner à son tour, toujours au profit de celui qui a lâché. */
  step() {
    while (this.hot.length) {
      const e = this.hot[0], at = this.find(e); if (!at) { this.hot.shift(); continue; } const [x, y] = at, near = [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]].map(([u, v]) => this.c[u]?.[v]).filter(o => o && o.v === e.v); if (!near.length) { this.hot.shift(); continue; }
      const eaten = near.map(o => ({ e: o, at: this.find(o), v: o.v, o: o.o })); if (e.o !== this.by) eaten.push({ e: null, at, v: e.v, o: e.o }); e.v *= 2 ** near.length; e.o = this.by; const gone = new Set(near); this.hot = [e]; for (let u = 0; u < this.C; u++) { let moved = false; this.c[u] = this.c[u].filter(o => { if (gone.has(o)) { moved = true; return false; } if (moved && o !== e) this.hot.push(o); return true; }); } return { e, eaten };
    } return null;
  }
  settle() { for (let i = 0; i < 200 && this.step(); i++); }
  /** La marée : la rangée du bas est encaissée par ses propriétaires, tout descend d'un cran, et des blocs gris à prendre tombent du ciel. */
  tide() {
    const l = [], f = this.fresh = [], r = rng(mix(this.seed, 8891 + ++this.wn)), up = Math.min(3, this.wn / 2 | 0); this.c.forEach((q, x) => { const e = q.shift(); if (!e) return; l.push({ e, x }); if (e.o !== null) this.bank[e.o] = (this.bank[e.o] ?? 0) + e.v; });
    for (let x = 0; x < this.C; x++) { const u = r(), a = r.int(4); if (u < .3 || this.c[x].length > R - 3) continue; const y = this.c[x].length, bad = [this.c[x][y - 1], this.c[x - 1]?.[y], this.c[x + 1]?.[y]].map(e => e?.v); let e = 0; for (let k = 0; k < 4 && !e; k++) { const v = 2 ** (1 + up + (a + k) % 4); if (!bad.includes(v)) e = this.cell(v, null); } if (e) { this.c[x].push(e); f.push([e, x]); } } return l;
  }
  held(id) { let n = 0; for (const q of this.c) for (const e of q) if (e.o === id) n += e.v; return n; }
  score(id) { return (this.bank[id] ?? 0) + this.held(id); }
  get full() { return this.c.every(q => q.length >= R); }
  copy() { const o = Object.create(Pit.prototype); return Object.assign(o, this, { c: this.c.map(q => q.map(e => ({ ...e }))), hot: [], bank: { ...this.bank } }); }
}

export const mainmise = {
  id: 'mainmise', name: 'Mainmise', cat: 'blocs', secs: SECS, referee: true, trio: true, rule: 'Touche une colonne pour lâcher ton nombre. Contre le même, il double et il est à toi.',
  how: 'Un seul puits pour tout le monde. Quand un nombre en touche un pareil, à côté ou dessous, ils n\'en font plus qu\'un, deux fois plus grand, et il prend ta couleur, même s\'il était à un autre. Tu vois ce que chacun a en main : couvre tes gros blocs avant qu\'on te les prenne. Quand la barre du bas est vide, la rangée du bas est encaissée : elle ne risque plus rien, et de nouveaux blocs gris tombent. Tes blocs à toi ont un contour. L\'étoile double et prend n\'importe quel bloc, la masse l\'écrase. Les nombres grossissent avec le temps, tout se joue à la fin.',
  art: Q(2.500, 13, 8.500, 'B', 2) + Q(13, 13, 8.500, 'R', 2) + Q(7.750, 2, 8.500, 'B', 2) + L('M16.500 9.500L19 6.500M19 6.500H16M19 6.500V9.500', 'K', 1.7),
  server(s) {
    const pit = new Pit(s.seed, s.ids.length), at = Object.fromEntries(s.ids.map(i => [i, 0])), last = {}, r = rng(mix(s.seed, 8895)); let next = 13 + r() * 3;
    const say = () => { for (const i of s.ids) s.set(i, pit.score(i)); }, wave = t => { pit.tide(); next = t + 10.5 + r() * 4.5; s.all({ w: 1, n: next }); say(); };
    return {
      init: () => s.all({ n: next }),
      on(id, d) {
        const t = s.t(), x = d.x, k = at[id]; if (k === undefined || !Number.isInteger(x) || t - (last[id] ?? -9) < WAIT * .7 || !s.alive().includes(id)) return; const p = pick(s.seed, id, k), v = d.v === worth(p, t - 1.2) ? d.v : worth(p, t); if (!pit.room(x, v, p.s)) return s.to(id, { no: k });
        last[id] = t; at[id]++; pit.fire(x, v, id, p.s); pit.settle(); s.all({ d: [id, x, v, p.s ?? 0, k] }); say(); if (pit.full) wave(t);
      },
      tick(t) { if (t > next && t < SECS - 1.5) wave(t); },
    };
  },
  client: g => new Hold(g),
  bot(b) {
    const pit = new Pit(b.seed, b.ids.length), hands = Object.fromEntries(b.ids.map(i => [i, 0])); let at = 1.6 + b.rng(), aim = null, wait = 0, tide = 14;
    /** Ce que je risque de perdre au prochain coup d'un autre. */
    const risk = o => { let n = 0; const now = b.t(), foe = new Set(b.foes().map(i => worth(pick(b.seed, i, hands[i]), now))); for (const q of o.c) { const e = q.at(-1); if (e && e.o === b.id && foe.has(e.v)) n += e.v; } return n; };
    return {
      on(f, d) { if (d.n) tide = d.n; if (d.w) pit.tide(); if (d.d) { const [id, x, v, s, k] = d.d; pit.fire(x, v, id, s || undefined); pit.settle(); hands[id] = k + 1; if (id === b.id) wait = 0; } if (d.no !== undefined) wait = 0; },
      tick(t) {
        if (!b.live() || wait && t < wait) return; const p = pick(b.seed, b.id, hands[b.id]), v = worth(p, t); if (aim && t >= aim.at) { b.send({ x: aim.x, v }); aim = null; wait = t + .8; at = t + 1.75 - b.level * 1.05 + b.rng() * .7; return; } if (aim || t < at) return;
        let best = null, top = -1e9; const low = 1 + v / 4 + pit.score(b.id) * .01; for (let x = 0; x < pit.C; x++) { if (!pit.room(x, v, p.s)) continue; const o = pit.copy(), was = o.score(b.id), foe = b.foes().map(i => o.score(i)), hit = o.fire(x, v, b.id, p.s); o.settle(); let w = o.score(b.id) - was; b.foes().forEach((i, j) => { w += (foe[j] - o.score(i)) * .5; }); if (hit.s === 'masse' && hit.e.o === b.id) w -= hit.e.v; w -= risk(o) * .55 * b.level + o.c[x].length ** 2 * .06 * low; if (tide - t < 3 && o.c[x].length === 1) w += v * .3; w += (b.rng() - .5) * low * 9 * (1 - b.level); if (w > top) { top = w; best = x; } }
        if (best === null) { at = t + .8; return; } aim = { x: best, at: t + .3 + (1 - b.level) * .4 }; b.cast({ a: best });
      },
    };
  },
  demo: [6.4, (c, t) => {
    const q = 21, X = 18.5, Y = 92, put = (x, y, v, o, k = 1, dy = 0) => k > 0 && tile(c, X + x * q + q / 2, Y - (y + .5) * q + dy, q * .93 * k, v, o), fall = (a, h) => (1 - k01(t, a, a + .28) ** 2) * -h; box(c, X - 2, Y - 4 * q - 1, 3 * q + 4, 4 * q + 3, 4, T.cell);
    const a = t > .95, b = t > 2.75, d = t > 4.5; put(0, 0, 4, 1); put(2, 0, 2, null); if (!d) put(2, 1, 16, 1); else put(2, 1, 32, 0, .8 + .2 * pop(t, 4.5));
    if (!a) { put(1, 0, 8, 1); if (t > .45) put(1, 1, 8, 0, 1, fall(.45, 60)); } else if (!b) put(1, 0, 16, 0, .8 + .2 * pop(t, .95)); else if (!d) { put(1, 0, 16, 0); } else put(1, 0, 16, 0);
    if (t > 2.2 && !b) put(2, 2, 2, 1, 1, fall(2.2, 50)); else if (b && !d) put(2, 2, 2, 1, 1); if (t > 2.6 && t < 3.6) { line(c, COL[1], 1.4, [X + 2 * q + 3, Y - 3 * q - 3], [X + 3 * q - 3, Y - 3 * q - 3]); }
    if (t > 4 && !d) { tile(c, X + 2.5 * q, Y - 2.5 * q - 40 * (1 - k01(t, 4, 4.3)), q * .93, 0, 0, 'etoile'); } if (d) { const n = k01(t, 4.6, 5.8); c.globalAlpha = 1 - n; text(c, '+32', X + 2.5 * q, Y - 2.4 * q - n * 14, 11, T.ink, { w: 800 }); c.globalAlpha = 1; }
  }],
};

/** Un bloc à sa couleur, centré, avec son nombre ou son signe. o null : à personne. */
export function tile(c, x, y, s, v, o, kind) {
  const f = o === null ? T.dark ? '#5B6371' : '#A6ADB9' : COL[SLOT[o]], ink = o === null ? T.dark ? '#F0F1F3' : '#16181D' : onColor(o), r = s * .18; box(c, x - s / 2, y - s / 2, s, s, r, shade(f, -.24)); box(c, x - s / 2, y - s / 2, s, s * .93, r, f);
  if (kind === 'etoile') { c.fillStyle = ink; c.beginPath(); for (let i = 0; i < 10; i++) { const z = s * (i % 2 ? .15 : .34), a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * z, y - s * .02 + Math.sin(a) * z); } c.fill(); return; }
  if (kind === 'masse') { c.save(); c.translate(x, y - s * .03); c.rotate(-.6); box(c, -s * .055, -s * .1, s * .11, s * .44, s * .04, ink); box(c, -s * .27, -s * .31, s * .54, s * .25, s * .06, ink); c.restore(); return; }
  const n = short(v); text(c, n, x, y - s * .01, s * (n.length > 3 ? .33 : n.length > 2 ? .4 : .5), ink, { w: 800 });
}

class Hold {
  constructor(g) {
    this.g = g; this.s = new Pit(g.seed, g.ids.length); this.P = new Map(); this.line = []; this.ghost = []; this.k = Object.fromEntries(g.ids.map(i => [i, 0])); this.at = {}; this.eye = {}; this.lane = -1; this.wait = 0; this.sent = 0; this.cool = 0; this.next = 99; this.last = 13; this.col = this.s.C >> 1; this.mx = this.col; this.wave = null; this.bonus = [];
    this.s.c.forEach((q, x) => q.forEach((e, y) => this.P.set(e.id, { x, y, pop: 0 })));
  }
  layout() { const A = this.g.area, { C } = this.s, top = this.top = 1.72; this.q = Math.min((A.w - 24) / C, (A.h - 26) / (R + top), 76); this.x = (A.x ?? 0) + (A.w - this.q * C) / 2; this.y = A.y + 2 + this.q * top + Math.max(0, A.h - 26 - this.q * (R + top)) * .35; }
  /** Milieu d'une case, le rang zéro en bas. */
  mid(x, y) { return [this.x + (x + .5) * this.q, this.y + (R - y - .5) * this.q]; }
  colAt(p) { return clamp(Math.floor((p.x - this.x) / this.q), 0, this.s.C - 1); }
  get piece() { return pick(this.g.seed, this.g.id, this.k[this.g.id] + (this.sent ? 1 : 0)); }
  down(p) { if (this.pid !== undefined) return; this.pid = p.id; this.point(this.colAt(p)); } move(p) { if (p.id === this.pid) this.point(this.colAt(p)); }
  up(p) { if (p.id !== this.pid) return; this.point(this.colAt(p)); this.pid = undefined; this.lane = -1; this.shoot(this.col); } cancel() { this.pid = undefined; this.lane = -1; }
  key(e) { const i = +e.key - 1; if (i >= 0 && i < this.s.C) { this.point(i); this.lane = -1; this.shoot(i); } }
  point(x) { this.lane = x; if (x === this.col && this.told) return; this.told = true; this.col = x; this.g.buzz('tick'); this.g.cast({ a: x }); }
  shoot(x) {
    const g = this.g, n = performance.now(); if (!g.live()) return; if (this.sent || n < this.cool) { this.late = x; return; } const p = this.piece, v = worth(p, g.t()); if (!this.s.room(x, v, p.s)) { g.sfx('tap', { rate: .7, vol: .5 }); this.no = n; return; }
    this.sent = n; this.cool = n + WAIT * 1000; g.send({ x, v }); g.sfx('swish', { vol: .4, rate: 1.4 }); g.buzz('click');
  }
  on(f, d) {
    if (d.a !== undefined) { this.eye[f] = d.a; return; } if (d.no !== undefined) { this.sent = 0; this.no = performance.now(); this.g.sfx('bad', { vol: .5 }); return; }
    if (d.n) { if (!d.w) { this.next = d.n; this.last = d.n; } } if (d.w || d.d) this.line.push(d);
  }
  /** Joue la suite des coups, l'un après l'autre. Après une coupure, tout se rattrape d'un trait. */
  run(now) {
    const s = this.s; for (let guard = 0; guard < 4000; guard++) { const fast = this.line.length > 5; if (now < this.wait && !fast) return; if (s.hot.length) { this.pass(now, fast); continue; } const d = this.line.shift(); if (!d) return; if (d.w) this.flood(now, d, fast); else this.drop(now, d.d, fast); }
  }
  drop(now, [id, x, v, kind, k], fast) {
    const g = this.g, s = this.s, me = id === g.id; this.k[id] = k + 1; if (me) this.sent = 0; if (!s.c[x]) return; const r = s.fire(x, v, id, kind || undefined); this.chain = 0; this.run0 = id; this.eye[id] = x; const [X, Y] = this.mid(x, r.y);
    if (r.s === 'masse') { this.P.delete(r.e.id); this.ghost.push({ x, y: R + .7, X: x, Y: r.y, t: now, o: id, kind: 'masse', d: .16 }); this.wait = now + (fast ? 0 : 190); g.fx.burst(X, Y, r.e.o === null ? 8 : SLOT[r.e.o], 14, 300, this.q * .18); g.sfx('crash', { vol: .6, rate: 1.1 }); g.fx.shake(7); g.buzz('heavy'); if (r.e.o !== null && r.e.o !== id) this.lose(X, Y, r.e.v, r.e.o, id); return; }
    if (r.s === 'etoile') { this.ghost.push({ x, y: R + .7, X: x, Y: r.y, t: now, o: id, kind: 'etoile', d: .16 }); this.P.get(r.e.id).pop = now + 140; this.wait = now + (fast ? 0 : 230); if (!fast) { g.sfx('zap', { vol: .5 }); g.fx.burst(X, Y, SLOT[id], 12, 260, this.q * .15); if (r.was !== id) { this.take(X, Y, r.e.v, r.was, id); if (r.was !== null) this.P.get(r.e.id).flip = { w: r.was, t: now + 140 }; } } return; }
    this.P.set(r.e.id, { x, y: R + .75, from: R + .75, t: now, fly: 1 }); this.wait = now + (fast ? 0 : 150); if (!fast) g.sfx('place', { vol: me ? .6 : .25, rate: me ? 1 : .8, when: .12 });
  }
  pass(now, fast) {
    const g = this.g, s = this.s, id = this.run0, r = s.step(); if (!r) return; const p = this.P.get(r.e.id); let prey = 0, who = null; for (const o of r.eaten) { if (o.o !== id && o.o !== null) { prey += o.v; who = o.o; } if (!o.e) continue; const f = this.P.get(o.e.id); if (f && !fast) this.ghost.push({ x: f.x, y: f.y, to: r.e.id, v: o.v, o: o.o, t: now, d: .11 }); this.P.delete(o.e.id); } this.chain++; if (p) p.pop = now + 90; this.wait = now + (fast ? 0 : PASS * 1000 + 40); if (fast || !p) return;
    const at = s.find(r.e), [X, Y] = this.mid(...at); if (id === g.id) { g.note(Math.min(16, 1 + this.chain * 2 + Math.max(0, Math.log2(r.e.v) - 3)), { vol: .8 }); g.buzz(this.chain > 1 ? 'heavy' : 'click'); if (this.chain > 2) { g.fx.text(X, Y - this.q * .9, 'x' + this.chain, { size: 24 + this.chain * 3 }); g.fx.shake(this.chain * 2); } } else g.note(-3 + this.chain, { vol: .2 }); g.fx.burst(X, Y, SLOT[id], 7, 220, this.q * .14); if (prey) { this.take(X, Y, prey, who, id); p.flip = { w: who, t: now + 110 }; }
  }
  /** Un bloc change de main. */
  take(x, y, v, from, to) { const g = this.g; if (from === null) return; if (to === g.id) { g.gain(v, x, y - this.q * .5, { size: 30 }); g.sfx('steal', { vol: .55 }); g.fx.ring(x, y, this.q * 1.2, SLOT[to]); } else if (from === g.id) this.lose(x, y, v, from, to); }
  lose(x, y, v, from, by) { const g = this.g; if (from !== g.id) return; const q = chez(g, by); g.gain(-v, x, y - this.q * .5, { size: 32, color: COL[1] }); g.fx.fly(x, y, q.x, q.y, SLOT[g.id], 5, 20); g.fx.ring(x, y, this.q * 1.2, SLOT[by]); g.sfx('lose', { vol: .35, rate: 1.4 }); g.buzz('twice'); g.fx.shake(5); }
  flood(now, d, fast) {
    const g = this.g, l = this.s.tide(); let mine = 0; for (const { e, x } of l) { if (e.o === g.id) mine += e.v; this.P.delete(e.id); if (!fast && e.o !== null) { const [X, Y] = this.mid(x, 0), q = chez(g, e.o); g.fx.fly(X, Y, q.x, q.y, SLOT[e.o], 3, 20); } if (!fast) this.ghost.push({ x, y: 0, X: x, Y: -1.3, v: e.v, o: e.o, t: now, d: .5, fade: 1 }); } this.last = d.n - (g.t() || 0); this.next = d.n; this.from = g.t(); for (const [e, x] of this.s.fresh) this.P.set(e.id, { x, y: R + .75, from: R + .75 + x % 3 * .5, t: now + 260 + x * 45, fly: 1 }); this.wait = now + (fast ? 0 : 640); if (fast) return; this.wave = now; g.sfx('splash', { vol: .7 }); g.buzz('heavy');
    if (mine) { const [X, Y] = this.mid((this.s.C - 1) / 2, .4); g.fx.text(X, Y, 'À l\'abri +' + mine, { size: 26, color: g.color(g.id) }); chord(4, 4, .7); }
  }
  /** Le robot des photos de contrôle. */
  drive(now) { if (now < (this.pn ?? 0) || this.sent) return; this.pn = now + 900; const p = this.piece, v = worth(p, this.g.t()); let best = -1, top = -1e9; for (let x = 0; x < this.s.C; x++) { if (!this.s.room(x, v, p.s)) continue; const o = this.s.copy(), w0 = o.score(this.g.id); o.fire(x, v, this.g.id, p.s); o.settle(); const w = o.score(this.g.id) - w0 - o.c[x].length; if (w > top) { top = w; best = x; } } if (best >= 0) { this.point(best); this.shoot(best); } }
  draw(c, dt, t) {
    const g = this.g, s = this.s, q = this.q, now = performance.now(), W = q * s.C, H = q * R; if (this.pilot && g.live()) this.drive(now); this.run(now); if (this.late !== undefined && !this.sent && now > this.cool) { const x = this.late; this.late = undefined; this.shoot(x); }
    // Le puits, et la marée qui approche
    box(c, this.x - 7, this.y - 5, W + 14, H + 12, 13, T.panel); for (let x = 0; x < s.C; x++) box(c, this.x + x * q + 2, this.y + 1, q - 4, H - 2, q * .16, T.cell); const left = this.next - Math.max(0, t), whole = Math.max(6, this.from ? this.next - this.from : this.next), near = left < 3 && left > 0 && t > 0, u = clamp(left / whole, 0, 1), by = this.y + H + 12; const later = !g.plays || t > 7; if (later && this.next < SECS - 1.5) { box(c, this.x - 7, by, W + 14, 6, 3, T.line); if (u > .01) box(c, this.x - 7, by, (W + 14) * u, 6, 3, near ? COL[1] : COL[5]); }
    if (near) { const k = Math.ceil(left); if (k !== this.beep) { this.beep = k; if (g.live()) g.sfx('tick', { vol: .5, rate: 1.4 }); } c.strokeStyle = COL[1]; c.globalAlpha = .55 + Math.sin(t * 14) * .35; c.lineWidth = 3; c.beginPath(); c.roundRect(this.x - 2, this.y + H - q - 1, W + 4, q + 3, q * .2); c.stroke(); c.globalAlpha = 1; }
    // La première fois, une flèche sous chaque colonne et trois mots : ce qui est tout en bas est gagné
    if (near && !this.wave) { for (let x = 0; x < s.C; x++) { const [X] = this.mid(x, 0), Y = by + 12 + Math.sin(t * 9) * 2; c.fillStyle = COL[1]; c.beginPath(); c.moveTo(X - 6, Y); c.lineTo(X + 6, Y); c.lineTo(X, Y + 7); c.fill(); } aide(c, 'Le bas est gagné', this.x + W / 2, g.bar ? this.y + H - q * 1.6 : by + 42); }
    // Ma visée : la colonne, et ce que je prendrais
    const mine = this.piece, v = worth(mine, t), can = s.room(this.col, v, mine.s); if (this.lane >= 0 && g.live()) { c.globalAlpha = .16; box(c, this.x + this.col * q + 2, this.y + 1, q - 4, H - 2, q * .16, can ? COL[SLOT[g.id]] : COL[1]); c.globalAlpha = 1; const h = s.c[this.col].length; if (can) { const hits = mine.s ? [[this.col, h - 1]] : h < R || s.c[this.col].at(-1)?.v !== v ? [[this.col, h - 1], [this.col - 1, h], [this.col + 1, h]].filter(([a, b]) => s.c[a]?.[b]?.v === v) : [[this.col, h - 1]]; const [X, Y] = this.mid(this.col, mine.s ? h - 1 : Math.min(h, R - 1)); if (!mine.s) { c.globalAlpha = .4; tile(c, X, Y, q * .9, v, g.id); c.globalAlpha = 1; } this.hits = hits; } else this.hits = null; } else this.hits = null;
    // Les blocs
    for (let x = 0; x < s.C; x++) for (let y = 0; y < s.c[x].length; y++) {
      const e = s.c[x][y], p = this.P.get(e.id) ?? { x, y, pop: 0 }; this.P.set(e.id, p); if (p.fly && now < p.t) continue; if (p.fly) { const k = clamp((now - p.t) / 150, 0, 1); p.y = lerp(p.from, y, k * k); p.x = x; if (k >= 1) { p.fly = 0; p.sq = now; } } else { const k = Math.min(1, dt * 24); p.x += (x - p.x) * k; p.y += (y - p.y) * k; } const [X, Y] = this.mid(p.x, p.y), b = clamp((now - (p.pop || -1e4)) / 220, 0, 1), sq = clamp((now - (p.sq ?? -1e4)) / 150, 0, 1), z = q * .93 * (1 + Math.sin(b * Math.PI) * .17), wob = near && y === 0 ? Math.sin(t * 30 + x) * 1.2 : 0; c.save(); c.translate(X + wob, Y + q * .46); c.scale(1 + Math.sin(sq * Math.PI) * .08, 1 - Math.sin(sq * Math.PI) * .12); tile(c, 0, -q * .46, z, e.v, e.o); const fl = p.flip && now > p.flip.t - 140 ? clamp((now - p.flip.t) / 420, 0, 1) : 1; if (fl < 1) tile(c, 0, -q * .46, z * (1 - ease.io(fl)), e.v, p.flip.w); if (e.o === g.id && g.plays && fl >= 1) { c.strokeStyle = T.ink; c.lineWidth = 3; c.beginPath(); c.roundRect(-z / 2 + 1.5, -q * .46 - z / 2 + 1.5, z - 3, z - 3, z * .16); c.stroke(); } c.restore();
    }
    if (this.hits) for (const [x, y] of this.hits) { const [X, Y] = this.mid(x, y), z = q * (.98 + Math.sin(t * 12) * .03); c.strokeStyle = T.ink; c.lineWidth = 3.5; c.beginPath(); c.roundRect(X - z / 2, Y - z / 2, z, z, z * .2); c.stroke(); }
    // Mes deux premiers coups : où va mon nombre, cerclé, et le doigt sur la meilleure colonne
    const debut = g.live() && this.k[g.id] < 2 && t < 14 && !this.sent && this.lane < 0; if (debut) { let best = -1, y0 = -1; for (let x = 0; x < s.C; x++) { const h = s.c[x].length; if (!s.room(x, v, mine.s)) continue; const l = mine.s ? [[x, h - 1]] : [[x, h - 1], [x - 1, h], [x + 1, h]].filter(([a, b]) => s.c[a]?.[b]?.v === v); if (!l.length) continue; const score = mine.s === 'masse' ? (s.c[x].at(-1).o === g.id ? 0 : s.c[x].at(-1).v) : l.reduce((n, [a, b]) => n + 1 + (s.c[a][b].o !== null && s.c[a][b].o !== g.id ? s.c[a][b].v : 0), l[0][0] === x ? .5 : 0); if (score > y0) { y0 = score; best = x; this.vers = l; } } this.best = best; if (best >= 0) for (const [x, y] of this.vers) { const [X, Y] = this.mid(x, y), z = q * (.98 + Math.sin(t * 8) * .03); c.strokeStyle = T.ink; c.lineWidth = 3.5; c.beginPath(); c.roundRect(X - z / 2, Y - z / 2, z, z, z * .2); c.stroke(); } }
    this.ghost = this.ghost.filter(o => { const k = (now - o.t) / 1000 / o.d; if (k >= 1) return false; let X = o.X, Y = o.Y; if (o.to !== undefined) { const p = this.P.get(o.to); if (!p) return false; X = p.x; Y = p.y; } const e = o.fade ? ease.io(Math.max(0, k)) : k * k, [a, b] = this.mid(lerp(o.x, X, e), lerp(o.y, Y, e)); c.globalAlpha = o.fade ? 1 - k : 1; tile(c, a, b, q * .93 * (o.to !== undefined ? 1 - k * .3 : 1), o.v, o.o, o.kind); c.globalAlpha = 1; return true; });
    // Les mains : la mienne au-dessus du puits, celles des autres un cran plus haut
    const Y1 = this.y - q * .58, Y2 = this.y - q * 1.42, z = q * .5, seat = [], plus = !g.plays || this.k[g.id] > 1 || t > 12;
    for (const id of g.others) { if (g.outs.includes(id)) continue; const x = this.eye[id] ?? (g.others.indexOf(id) + .5) / g.others.length * s.C - .5; this.at[id] = this.at[id] === undefined ? x : this.at[id] + (x - this.at[id]) * Math.min(1, dt * 14); seat.push({ id, x: this.x + (this.at[id] + .5) * q }); }
    seat.sort((a, b) => a.x - b.x); seat.forEach((e, i) => { e.x = Math.max(e.x, i ? seat[i - 1].x + z * 1.08 : this.x + z / 2); }); for (let i = seat.length - 1, m = this.x + W - z / 2; i >= 0; i--, m = seat[i + 1].x - z * 1.08) seat[i].x = Math.min(seat[i].x, m);
    if (plus) this.vus ??= now; c.globalAlpha = clamp((now - (this.vus ?? now)) / 400, 0, 1); for (const { id, x: X } of plus ? seat : []) { const p = pick(g.seed, id, this.k[id]); tile(c, X, Y2, z, worth(p, t), id, p.s); c.fillStyle = g.color(id); c.beginPath(); c.moveTo(X - z * .16, Y2 + z * .6); c.lineTo(X + z * .16, Y2 + z * .6); c.lineTo(X, Y2 + z * .78); c.fill(); } c.globalAlpha = 1;
    if (g.plays && !g.over) { this.mx += (this.col - this.mx) * Math.min(1, dt * 26); const X = this.x + (this.mx + .5) * q, k = this.sent ? 0 : ease.back(clamp((now - this.cool + WAIT * 1000 - 60) / 200, 0, 1)), no = clamp(1 - (now - (this.no ?? -1e4)) / 260, 0, 1), sh = Math.sin(no * 22) * no * 6; if (k > 0) tile(c, X + sh, Y1, q * .92 * k, v, g.id, mine.s); const nx = pick(g.seed, g.id, this.k[g.id] + (this.sent ? 2 : 1)), side = this.col > s.C - 2 ? -1 : 1; c.globalAlpha = .75; if (plus) tile(c, X + side * q * .74, Y1 + q * .22, q * .42, worth(nx, t), g.id, nx.s); c.globalAlpha = 1; }
    if (debut && t > .4) { const s0 = mine.s === 'masse' ? 'La masse écrase un bloc' : mine.s ? 'L\'étoile prend un bloc' : this.best < 0 ? 'Touche une colonne' : `Colle ton ${v} à un ${v}`; text(c, s0, this.x + W / 2, this.y + q * .7, 19, T.ink, { w: 800 }); if (this.best >= 0) { const [X] = this.mid(this.best, 0); doigt(c, X, this.y + q * 1.8, t, 17); } } if (t > 0) { const st = Math.min(2, t / STAGE | 0); if (st !== (this.st ?? 0)) { this.st = st; g.fx.text(this.x + W / 2, this.y + q * 1.6, 'Les nombres doublent', { size: 25, dur: 1.5 }); g.sfx('warn', { vol: .5 }); g.buzz('twice'); } }
  }
}
