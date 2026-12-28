import { T, COL, SLOT, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, draw } from '../core/util.js';
import { chord } from '../core/audio.js';
import { C, q as Q, o as O, l as L, p as P } from '../core/art.js';
import { k01, io, pop, slot, tip } from '../core/mini.js';
import { Quiz, paced, key, cell, panel, press, row, fit, inset, at, box, dot, line, now, since, born, inkOn } from '../core/kit.js';
import { Rush, shot, struck } from './coups.js';
export { signe } from './signe.js';

const num = (c, x, y, q, v, col = T.cell, ink = T.ink, k = 1) => cell(c, x, y, q, v, { col, ink, k });
export const big = (x, y, s, c, z = 11) => `<text x="${x}" y="${y}" font-family="Lexend" font-weight="800" font-size="${z}" text-anchor="middle" fill="${C[c] ?? c}">${s}</text>`;
/** Pictogrammes des boutons : revenir, passer. */
export const back = (c, ink) => { c.strokeStyle = c.fillStyle = ink; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.arc(1, 1, 8, -2.2, 1.9); c.stroke(); c.beginPath(); c.moveTo(-10, -5); c.lineTo(-1.5, -11.5); c.lineTo(-.5, -1.5); c.fill(); };
export const skip = (c, ink) => { c.fillStyle = ink; for (const x of [-8, 2]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(x + 9, 0); c.lineTo(x, 8); c.fill(); } };
/** Grand panneau : le nombre à atteindre. */
export const sign = (c, x, y, s, t, k = 1, h = 62) => { const z = h * (.75 + .25 * k); c.font = `800 ${z * .62}px Lexend, sans-serif`; const w = Math.max(z * 1.5, c.measureText(s).width + z * .7); box(c, x - w / 2, y - z / 2, w, z, 14, T.ink); text(c, s, x, y + 2, z * .62, T.bg, { w: 800 }); };

/* ---------- Le compte ----------
 * Cinq nombres, quatre signes, et trois cibles à la fois : la facile, la moyenne et la grosse. Les nombres reviennent après chaque cible. */
const OPS = ['+', '−', '×', '÷'], apply = (a, b, o) => o === 0 ? a + b : o === 1 ? Math.abs(a - b) || null : o === 2 ? a * b : a % b === 0 ? a / b : b % a === 0 ? b / a : null, AIMS = [2, 4, 8], CSECS = 100;
/** Tout ce qu'on peut fabriquer avec chaque groupe de deux, trois ou quatre nombres, et de combien de façons. */
const made = a => { const n = a.length, at = Array.from({ length: 1 << n }, () => new Map()), bits = m => { let k = 0; for (; m; m &= m - 1) k++; return k; }; a.forEach((v, i) => at[1 << i].set(v, 1)); const by = [0, 1, 2, 3, 4].map(() => new Map()); for (let m = 1; m < 1 << n; m++) { const k = bits(m); if (k > 4) continue; if (k > 1) for (let s = (m - 1) & m; s > m >> 1 || s > (m ^ s); s = (s - 1) & m) for (const [x, p] of at[s]) for (const [y, q] of at[m ^ s]) for (let o = 0; o < 4; o++) { const v = apply(x, y, o); if (v && v < 160) at[m].set(v, Math.min(99, (at[m].get(v) ?? 0) + p * q)); } for (const [v, w] of at[m]) by[k].set(v, (by[k].get(v) ?? 0) + w); } return by; };
export const compteQ = (r, i) => {
  for (let t = 0; t < 40; t++) {
    const a = Array.from({ length: i < 2 ? 4 : 5 }, () => 1 + r.int(10)); if (i > 1 && r() < .35) a[0] = r.pick([15, 20, 25, 50]); r.shuffle(a); const by = made(a), few = [null, null, 1, 3, 4], ok = k => [...by[k]].filter(([v, w]) => v > [0, 0, 9, 9, 14][k] && v < [0, 0, 60, 100, 130][k] && w >= few[k] && !a.includes(v) && (k < 3 || !by[2].has(v)) && (k < 4 || !by[3].has(v))).map(e => e[0]), l = [2, 3, 4].map(ok); if (l.some(e => !e.length)) continue;
    return { a, aims: l.map((e, j) => ({ w: r.pick(e), p: AIMS[j] })), gold: r() < .5 ? r.int(a.length) : -1 };
  } return { a: [2, 5, 7, 10], aims: [{ w: 12, p: 2 }, { w: 34, p: 4 }, { w: 51, p: 8 }], gold: -1 };
};
export const compte = {
  id: 'compte', name: 'Le compte', rule: 'Touche un nombre, un signe, un nombre : ils n\'en font plus qu\'un. Fabrique une des trois cibles.', secs: CSECS, aim: true, trio: true,
  how: 'Tout le monde reçoit les mêmes nombres et les mêmes cibles. Touche un nombre, un signe, puis un autre nombre : ils fusionnent. Deux nombres suffisent pour la première cible, il en faut trois pour la deuxième et quatre pour la grosse : deux, quatre et huit points. Une cible faite, tes nombres reviennent. Fais les trois et c\'est six de plus, ou passe à la suite quand tu veux. Le nombre doré ajoute deux points s\'il sert. La grosse cible pose un cadenas sur un nombre d\'un autre, et la fin compte double.',
  art: Q(1.5, 1.5, 9.5, 'B', 2) + Q(13, 1.5, 9.5, 'O', 2) + L('M12 14.500V21.500M8.500 18H15.500', 'K', 2.6),
  demo: [4.6, (c, t) => { const a = io(t, .9, 1.3), b = io(t, 2.1, 2.5), m = t > 1.3, f = t > 2.5; [['15', 2], ['24', 4], ['62', 8]].forEach(([s, p], i) => { const on = f && i === 1; box(c, 5 + i * 31, 4, 28, 21, 6, on ? COL[2] : T.ink); text(c, s, 19 + i * 31, 15.5, 12, on ? '#fff' : T.bg, { w: 800 }); }); if (!f) { if (!m) { num(c, lerp(12, 44, a), 34, 27, 5, COL[2], '#fff'); num(c, 44, 34, 27, 3, COL[2], '#fff'); } else num(c, lerp(44, 30, b), lerp(34, 64, b), 27, 8, COL[7], '#fff', pop(t, 1.3)); num(c, 30, 64, 27, 3, COL[2], '#fff'); } else num(c, 27, 60, 34, 24, COL[1], '#fff', pop(t, 2.5)); text(c, f ? '+4' : m ? '×' : '+', 84, 72, 22, T.ink, { w: 800 }); }],
  client: g => new Compte(g),
  bot(b) {
    let i = 0, left = [2, 4, 8], n = 0, p = 0, at = 1e9, late = 0; const plan = t => { p = left[Math.min(left.length - 1, Math.floor(b.rng() * (.7 + b.level) * left.length))]; at = t + { 2: 6.5, 4: 11, 8: 18 }[p] * lerp(1.35, .55, b.level) * (.65 + b.rng() * .7); };
    return { on(_, d) { if (d?.a) late += 1.5; }, tick(t) { if (at === 1e9) plan(t + 1.5); if (late) { at += late; late = 0; } if (t < at || !b.live()) return; if (b.rng() < .1 * (1.4 - b.level)) { at = t + 2; return; } const x = t > CSECS - 15 ? 2 : 1; n += p * x; left = left.filter(v => v !== p); if (p === 8) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } if (!left.length) n += 6 * x; b.score(n); if (!left.length || b.rng() < .35) { left = [2, 4, 8]; i++; } plan(t); } };
  },
};
class Compte extends Quiz {
  constructor(g) { super(g, compteQ, { goal: 60, wait: 420 }); this.rush = new Rush(g, CSECS); this.lock = null; }
  fresh() { this.done = [0, 0, 0]; this.reset(); this.lock = null; }
  /** Les nombres reviennent à leur place, prêts pour une autre cible. */
  reset(d = 0) { this.l = this.q.a.map((v, i) => ({ v, i, t: now() + d + i * 45, gold: i === this.q.gold })); this.sel = this.op = null; this.old = []; }
  place() {
    const b = this.box, lie = b.w > b.h * 1.2, n = this.q.a.length, C = 3; if (lie) { const w = Math.min(150, b.w * .26), h = Math.min(62, (b.h - 90) / 3 - 8), s = Math.min((b.w - w - 34) / C, (b.h - 84) / 2, 118), x = b.x + w + 24 + (b.w - w - 34 - s * C) / 2; this.aim = [0, 1, 2].map(i => ({ x: b.x + 10, y: b.y + 4 + i * (h + 8), w, h })); this.but = row(2, b.x + 10, b.y + b.h - 58, w, 50); this.pos = this.q.a.map((_, i) => ({ x: x + (i < C ? i : i - C + (2 * C - n) / 2) * s, y: b.y + 2 + (i / C | 0) * s, w: s - 8, h: s - 8 })); this.ops = row(4, x, b.y + b.h - 72, s * C - 8, 64); return; }
    const w = Math.min(b.w - 28, 420), x = b.x + (b.w - w) / 2, s = clamp(Math.min(w / C, (b.h - 218) / 2), 58, 128), h = 66 + 2 * s + 70 + 60, y = b.y + Math.max(0, (b.h - h) * .4), X = b.x + (b.w - s * C) / 2; this.aim = row(3, x, y, w, 58, 10); this.pos = this.q.a.map((_, i) => ({ x: X + (i < C ? i : i - C + (2 * C - n) / 2) * s + 4, y: y + 72 + (i / C | 0) * s, w: s - 8, h: s - 8 })); this.ops = row(4, x, y + 74 + 2 * s, w, 60); this.but = row(2, x, y + 144 + 2 * s, w, 50);
  }
  /** Un cadenas tombe sur un nombre qu'on tient encore. */
  on(f, d) { if (!d?.a) return; const l = this.l.filter(e => !e.hot && e !== this.sel), e = l[Math.random() * l.length | 0] ?? this.l[0], p = this.pos[e.i]; this.lock = { e, t: now(), end: now() + 8000 }; struck(this.g, f, { x: p.x + p.w / 2, y: p.y + p.h / 2 }, 'Cadenas !'); }
  get chained() { return this.lock && now() < this.lock.end ? this.lock.e : null; }
  down(p) {
    if (this.busy) return; const g = this.g, o = press(this.ops, p); if (o) { const i = this.ops.indexOf(o); this.op = this.op === i ? null : i; g.sfx('tap'); g.buzz('tick'); return; }
    const u = press(this.but, p); if (u === this.but[0]) { const e = this.old.pop(); if (e) { this.l = e; this.sel = this.op = null; g.sfx('swish', { vol: .5 }); } return; } if (u) { this.pass(); return; }
    const i = this.l.findIndex(e => { const b = this.pos[e.i]; return p.x > b.x - 4 && p.x < b.x + b.w + 4 && p.y > b.y - 4 && p.y < b.y + b.h + 4; }); if (i >= 0) this.touch(this.l[i]);
  }
  /** Passer coûte un instant, sauf si on a déjà fait une cible de cette donne. */
  pass() { const free = this.done.some(v => v); if (!free) { this.stop = now() + 1200; this.long = 1200; } this.combo = 0; this.g.sfx('pass', { vol: .7 }); this.next(); }
  touch(e) {
    const g = this.g; if (e === this.chained) { g.sfx('bad', { vol: .5 }); this.lock.no = now(); return; } g.buzz('tick'); if (this.sel === null || this.op === null || this.sel === e) { this.sel = this.sel === e ? null : e; g.sfx('pick', { vol: .7 }); return; }
    const v = apply(this.sel.v, e.v, this.op); if (v === null || v > 9999) { g.sfx('bad', { vol: .7 }); this.op = null; g.fx.shake(5); return; }
    this.old.push(this.l); this.l = this.l.filter(x => x !== e && x !== this.sel); const m = { v, i: e.i, t: now(), hot: 1, gold: e.gold || this.sel.gold }, b = this.pos[e.i]; this.l.push(m); this.sel = m; this.op = null; g.sfx('place'); g.buzz('click'); g.fx.burst(b.x + b.w / 2, b.y + b.h / 2, m.gold ? 3 : 7, 8, 200, 9); const k = this.q.aims.findIndex((o, j) => o.w === v && !this.done[j]); if (k >= 0) this.win(k, m, b);
  }
  win(k, m, b) {
    const g = this.g, o = this.q.aims[k], x = this.rush.k, A = this.aim[k], v = (o.p + (m.gold ? 2 : 0)) * x, all = this.done.every((d, j) => d || j === k); this.done[k] = now(); m.ok = 1; this.n += v; g.score(this.n); g.gain(v, A.x + A.w / 2, A.y + 4, { size: 30 + o.p * 2 }); g.fx.burst(A.x + A.w / 2, A.y + A.h / 2, m.gold ? 3 : 2, 8 + o.p * 2, 260, 9); chord(3 + k * 2, 3 + k, .8); g.buzz('heavy'); this.combo++; if (k === 2) shot(g, { x: b.x + b.w / 2, y: b.y + b.h / 2 });
    if (all) { this.n += 6 * x; g.score(this.n); g.fx.text(g.W / 2, this.pos[0].y + this.pos[0].h * .7, 'Les trois !', { size: 34, dur: 1.2, color: COL[2] }); g.gain(6 * x, g.W / 2, this.pos[0].y + this.pos[0].h * .7 + 40, { size: 34 }); g.sfx('done', { vol: .7 }); this.won = now(); } else { this.keep = { m, t: now() }; this.reset(330); }
  }
  /** Le robot des photos : il cherche un chemin vers la plus grosse cible qui reste. */
  drive(n) {
    if (n < (this.pn ?? 0)) return; this.pn = n + 520; if (this.todo?.length) return this.todo.shift()(); const L = this.l.filter(e => e !== this.chained), seek = (l, w, d) => { if (!d) return null; for (const x of l) for (const y of l) if (x !== y) for (let o = 0; o < 4; o++) { const v = apply(x.v, y.v, o); if (!v || v > 400) continue; const m = { v }; if (v === w) return [[x, y, o, m]]; const s = seek([...l.filter(e => e !== x && e !== y), m], w, d - 1); if (s) return [[x, y, o, m], ...s]; } return null; };
    const k = this.done.findIndex(d => !d), s = seek(L, this.q.aims[k].w, k + 1); if (!s) return this.pass(); this.todo = s.flatMap(([x, y, o, m]) => { const real = e => e.real ?? e; return [() => { if (this.sel !== real(x)) { this.sel = null; this.touch(real(x)); } }, () => { this.op = o; }, () => { this.touch(real(y)); m.real = this.sel ?? this.l.at(-1); }]; });
  }
  paint(c, b, dt, n, k, t) {
    const g = this.g; this.rush.look(t); if (this.pilot && g.live() && !this.busy) this.drive(n);
    this.q.aims.forEach((o, i) => { const a = this.aim[i], d = this.done[i], z = k * (d ? .9 + .1 * born(d, 300) : 1); c.save(); c.translate(a.x + a.w / 2, a.y + a.h / 2); c.scale(z, z); box(c, -a.w / 2, -a.h / 2, a.w, a.h, 15, d ? COL[2] : T.ink); text(c, String(o.w), -a.w * (o.w > 99 ? .14 : .1), 1, a.h * (o.w > 99 ? .46 : .54), d ? '#fff' : T.bg, { w: 800 }); const s = Math.min(24, a.h * .4); box(c, a.w / 2 - s - 7, a.h / 2 - s - 7, s, s, s * .3, d ? 'rgba(255,255,255,.25)' : COL[3]); text(c, d ? '✓' : String(o.p), a.w / 2 - s / 2 - 7, a.h / 2 - s / 2 - 6, s * .66, d ? '#fff' : '#16181D', { w: 800 }); c.restore(); });
    const tile = (e, x, y, w, h, z, on) => { c.save(); c.translate(x + w / 2, y + h / 2); c.scale(z, z); key(c, { x: -w / 2, y: -h / 2, w, h }, String(e.v), { col: e.ok ? COL[1] : on ? T.ink : e.gold ? COL[3] : e.hot ? COL[7] : COL[2], ink: on && !e.ok ? T.bg : e.gold && !e.ok ? '#16181D' : '#fff', size: h * .42, r: 16 }); c.restore(); }, held = this.chained;
    if (this.keep && n - this.keep.t < 420) { const e = this.keep.m, p = this.pos[e.i], u = (n - this.keep.t) / 420; c.globalAlpha = 1 - u; tile(e, p.x, p.y, p.w, p.h, 1 + u * .3); c.globalAlpha = 1; }
    for (const e of this.l) { const p = this.pos[e.i], z = born(e.t); if (n < e.t) continue; tile(e, p.x + (e === held && n - (this.lock.no ?? 0) < 250 ? Math.sin(n / 14) * 4 : 0), p.y, p.w, p.h, z, this.sel === e); if (e === held) { const x = p.x + p.w / 2, y = p.y + p.h / 2, s = p.h * .5; c.globalAlpha = .55; box(c, p.x, p.y, p.w, p.h, 16, T.bg); c.globalAlpha = 1; c.strokeStyle = T.sub; c.lineWidth = s * .16; c.beginPath(); c.arc(x, y - s * .12, s * .3, Math.PI, 0); c.stroke(); box(c, x - s * .46, y - s * .12, s * .92, s * .7, s * .16, T.ink); const left = (this.lock.end - n) / 8000; box(c, x - s * .3, y + s * .16, s * .6 * left, s * .12, s * .06, T.bg); } }
    this.ops.forEach((o, i) => key(c, o, OPS[i], { col: this.op === i ? T.ink : T.panel, ink: this.op === i ? T.bg : T.ink, size: 32, off: this.sel === null })); key(c, this.but[0], back, { off: !this.old.length }); key(c, this.but[1], skip); this.rush.draw(c, g.W - 24, this.pos[0].y - 4, 22);
  }
}

/* ---------- Serpentin ----------
 * Un chemin de cases voisines dont la somme fait une des deux cibles. Des cases rouges retirent, des cases violettes doublent ce qu'on porte. */
const SW = 6, SH = 7, PSECS = 80, near = (a, b) => a !== b && Math.abs(a % SW - b % SW) < 2 && Math.abs((a / SW | 0) - (b / SW | 0)) < 2, PLUS = [0, 7];
export class PathSim {
  constructor(seed) { this.r = rng(mix(seed, 850)); this.rb = rng(mix(seed, 852)); this.rc = rng(mix(seed, 853)); this.n = 0; this.a = []; while (this.a.length < SW * SH) this.a.push(this.pick()); this.score = 0; this.want = [0, 0]; this.aim(0); this.aim(1); }
  /** Une case neuve : un chiffre, un rouge qui se retire, un « fois deux », et parfois de l'or. Les surprises arrivent peu à peu. */
  pick() { const k = this.r(), v = 1 + Math.min(this.r.int(9), this.r.int(11)), late = this.n++ > 60 ? 1 : .5; return k < .1 * late && this.a.filter(e => e?.v < 0).length < 7 ? { v: -Math.min(5, v) } : k < .15 * late ? { x: 2 } : { v, gold: k > .955 }; }
  walk(r, n) { const l = []; let i; do i = r.int(SW * SH); while (this.a[i].stone && r() < .98); l.push(i); while (l.length < n) { const o = [], x = i % SW, y = i / SW | 0; for (let Y = Math.max(0, y - 1); Y <= Math.min(SH - 1, y + 1); Y++) for (let X = Math.max(0, x - 1); X <= Math.min(SW - 1, x + 1); X++) { const j = Y * SW + X; if (j !== i && !this.a[j].stone && !l.includes(j)) o.push(j); } if (!o.length) break; l.push(i = r.pick(o)); } return l; }
  plus(s, i) { const e = this.a[i]; return e.x ? s * 2 : s + (e.v ?? 0); }
  sum(l) { return l.reduce((s, i) => this.plus(s, i), 0); }
  /** La cible k, prise sur un vrai chemin de la grille : la petite, puis la grande qui rapporte sept de plus. */
  aim(k) { const [lo, hi, n] = k ? [26, 50, 6] : [10, 22, 4]; let w = 0; for (let t = 0; t < 400; t++) { w = this.sum(this.walk(this.r, n + this.r.int(3))); if (w >= lo && w <= hi && !this.want.includes(w)) break; w = 0; } this.want[k] = w || lo + this.r.int(hi - lo); }
  /** Une cible que des pierres ou un éboulement ont rendue impossible est remplacée. */
  check() { for (const k of [0, 1]) { let ok = false; for (let t = 0; t < 400 && !ok; t++) { let s = 0; const l = this.walk(this.rc, k ? 9 : 6); for (let j = 0; j < l.length && !ok; j++) { s = this.plus(s, l[j]); ok = j > 0 && s === this.want[k]; } } if (!ok) { this.want[k] = 0; this.aim(k); } } }
  find(r, len) { let b = null, top = 0; for (let i = 0; i < 220; i++) { const l = this.walk(r, len); let s = 0; for (let j = 0; j < l.length; j++) { s = this.plus(s, l[j]); const k = this.want.indexOf(s); if (k >= 0 && j) { const p = this.pay(l.slice(0, j + 1), k); if (p > top) { top = p; b = l.slice(0, j + 1); } } } } return b; }
  pay(l, k) { const n = l.length; return n * (n - 1) / 2 + PLUS[k] + l.filter(i => this.a[i].gold).length * 5; }
  recv() { const o = [...this.a.keys()].filter(i => !this.a[i].stone), l = this.rb.shuffle(o).slice(0, Math.min(2, Math.max(0, o.length - 33))); for (const i of l) this.a[i] = { stone: 1 }; this.check(); return l; }
  take(l, mult = 1) {
    const k = this.want.indexOf(this.sum(l)), v = this.pay(l, k) * mult; this.score += v; const fall = new Array(SW * SH).fill(0), broke = []; for (const i of l) { this.a[i] = null; } for (const i of l) for (let j = 0; j < SW * SH; j++) if (this.a[j]?.stone && near(i, j)) { this.a[j] = null; broke.push(j); }
    for (let x = 0; x < SW; x++) { let y = SH - 1; for (let j = SH - 1; j >= 0; j--) if (this.a[j * SW + x]) { const e = this.a[j * SW + x]; this.a[j * SW + x] = null; this.a[y * SW + x] = e; fall[y * SW + x] = y - j; y--; } const m = y + 1; for (; y >= 0; y--) { this.a[y * SW + x] = this.pick(); fall[y * SW + x] = m; } } this.want[k] = 0; this.aim(k); this.check(); return { v, fall, broke, k, hit: l.length > 5 };
  }
  str() { return this.a.map(e => e.stone ? 8 : e.gold ? 3 : e.x ? 6 : e.v < 0 ? 1 : [2, 5, 7][e.v % 3]).join(''); }
}
export const serpentin = {
  id: 'serpentin', name: 'Serpentin', rule: 'Trace un chemin dont la somme fait une des deux cibles. Plus il est long, plus il rapporte.', secs: PSECS, mini: [SW, SH], aim: true, trio: true,
  how: 'Glisse le doigt de case en case, dans tous les sens, pour que la somme tombe pile sur une cible. Deux cases rapportent un point, cinq en rapportent dix, et la grande cible sept de plus. Une case rouge se retire, une case violette double ce que tu portes déjà : garde-la pour la fin. L\'or vaut cinq points. Un chemin de six cases fait tomber deux pierres chez un autre ; elles se cassent quand un chemin passe à côté. La fin compte double.',
  art: Q(1.5, 1.5, 6.4, 'L') + Q(8.8, 1.5, 6.4, 'L') + Q(8.8, 8.800, 6.4, 'L') + Q(16.1, 8.8, 6.4, 'L') + Q(16.1, 16.1, 6.4, 'L') + L('M4.700 4.700H12V12H19.300V19', 'K', 2),
  demo: [3.6, (c, t) => { sign(c, 33, 13, '11', t, 1, 20); sign(c, 67, 13, '24', t, 1, 20); const A = [4, 2, 7, '×2', 3, 6, 5, 8, 2], l = [2, 1, 4, 3], won = t > 2.2, m = Math.min(4, Math.floor(k01(t, .4, 1.9) * 4.6)); for (let i = 0; i < 9; i++) { const j = l.indexOf(i), on = j >= 0 && j < m; num(c, 14 + i % 3 * 24, 27 + (i / 3 | 0) * 24, 24, A[i], on ? COL[won ? 2 : 5] : i === 3 ? COL[6] : T.cell, on || i === 3 ? '#fff' : T.ink, on && won ? 1 - k01(t, 2.4, 2.7) : 1); } if (m > 1 && !won) line(c, '#ffffff99', 3, ...l.slice(0, m).map(i => [26 + i % 3 * 24, 39 + (i / 3 | 0) * 24])); if (m && !won) { const i = l[m - 1]; tip(c, 26 + i % 3 * 24, 39 + (i / 3 | 0) * 24); } }],
  client: g => new Path(g),
  bot(b) { const s = new PathSim(b.seed); let at = 3; return { on(_, d) { if (d?.a) { s.recv(); b.snap(s.str()); } }, tick(t) { if (t < at || !b.live()) return; at = t + 6.8 - b.level * 3.3 + b.rng() * 2; const l = s.find(b.rng, 4 + Math.round(b.level * 3)); if (l) { const r = s.take(l, t > PSECS - 15 ? 2 : 1); b.score(s.score); b.snap(s.str()); if (r.hit) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } } } }; },
};
class Path {
  constructor(g) { this.g = g; this.s = new PathSim(g.seed); this.l = null; this.t = now(); this.wt = [this.t, this.t]; this.fall = null; this.rush = new Rush(g, PSECS); g.snap(this.s.str()); }
  layout() { const A = this.g.area, lie = this.lie = !!this.g.bar; if (lie) { this.G = fit({ x: A.x + 120, y: A.y, w: A.w - 130, h: A.h }, SW, SH); this.o = [0, 1].map(i => ({ x: this.G.x - 70, y: A.y + A.h * (.3 + i * .32) })); } else { this.G = fit({ x: A.x + 14, y: A.y + 74, w: A.w - 28, h: A.h - 84 }, SW, SH, 74, .3); this.o = [0, 1].map(i => ({ x: A.w / 2 + (i ? 58 : -58), y: this.G.y - 44 })); } }
  hit(p, m) { const { x, y } = at(this.G, p), q = this.G.q; if (x < 0 || y < 0 || x >= SW || y >= SH) return -1; if (m && Math.hypot(p.x - this.G.x - (x + .5) * q, p.y - this.G.y - (y + .5) * q) > q * .44) return -1; return y * SW + x; }
  mid(i) { const q = this.G.q; return { x: this.G.x + (i % SW + .5) * q, y: this.G.y + ((i / SW | 0) + .5) * q }; }
  on(f, d) { if (!d?.a) return; const g = this.g, l = this.s.recv(); this.l = null; this.fall = null; for (const i of l) { this.s.a[i].t = now(); const p = this.mid(i); struck(g, f, p, i === l[0] ? 'Des pierres !' : ''); g.fx.burst(p.x, p.y, 8, 10, 230, this.G.q * .18); } g.fx.shake(8); g.snap(this.s.str()); }
  down(p) { const i = this.hit(p); if (i < 0 || this.l || this.s.a[i].stone) return; this.l = [i]; this.id = p.id; this.g.sfx('tap', { vol: .5 }); this.g.buzz('tick'); }
  move(p) { if (!this.l || p.id !== this.id) return; const i = this.hit(p, true), l = this.l; if (i < 0 || i === l.at(-1)) return; if (i === l.at(-2)) { l.pop(); this.g.sfx('tap', { vol: .3, rate: .8 }); } else if (near(i, l.at(-1)) && !l.includes(i) && !this.s.a[i].stone) { l.push(i); const ok = this.s.want.includes(this.s.sum(l)); this.g.note(l.length - 1, { vol: .45 }); if (this.s.a[i].x) this.g.sfx('zap', { vol: .35 }); this.g.buzz(ok ? 'click' : 'tick'); } }
  up(p) { if (!this.l || p.id !== this.id) return; const l = this.l; this.l = null; this.close(l); }
  close(l) {
    const s = this.s, g = this.g, q = this.G.q, k = s.want.indexOf(s.sum(l)); if (l.length < 2 || k < 0) { if (l.length > 1) g.sfx('tap', { rate: .7, vol: .6 }); return; }
    for (const i of l) { const p = this.mid(i), e = s.a[i]; g.fx.burst(p.x, p.y, e.gold ? 3 : e.x ? 6 : e.v < 0 ? 1 : 5, e.gold ? 14 : 6, 210, q * .2); } const e = this.mid(l.at(-1)), r = s.take(l, this.rush.k); this.fall = r.fall; this.t = now(); this.wt[r.k] = now(); for (const i of r.broke) { const p = this.mid(i); g.fx.burst(p.x, p.y, 8, 9, 240, q * .18); } if (r.broke.length) g.sfx('hit', { vol: .5 }); g.score(s.score); g.gain(r.v, e.x, e.y - q * .5, { size: 24 + l.length * 3 }); chord(l.length, l.length, .8); g.sfx('pop'); g.buzz('heavy'); g.snap(s.str()); if (r.k) g.fx.ring(this.o[1].x, this.o[1].y, 70, 3); if (r.hit) shot(g, e);
  }
  cancel() { this.l = null; }
  draw(c, dt, t) {
    const { G, s, l, g } = this, q = G.q, n = l ? s.sum(l) : 0, ok = l?.length > 1 && s.want.includes(n), over = n > Math.max(...s.want), k = since(this.t, 300); this.rush.look(t); if (this.pilot && g.live() && !l && now() > (this.pn ?? 0)) { this.pn = now() + 2600; const m = s.find(this.pr ??= rng(7), 7); if (m) this.close(m); }
    panel(c, G); s.want.forEach((w, i) => { const o = this.o[i], z = born(this.wt[i]), on = ok && n === w, h = 58 * (.8 + .2 * z), W = 92; box(c, o.x - W / 2, o.y - h / 2, W, h, 15, on ? COL[2] : T.ink); text(c, String(w), o.x, o.y + 2, 34 * (.8 + .2 * z), on ? '#fff' : T.bg, { w: 800 }); if (i) { box(c, o.x + W / 2 - 22, o.y - h / 2 - 9, 30, 21, 7, COL[3]); text(c, '+7', o.x + W / 2 - 7, o.y - h / 2 + 2, 13, '#16181D', { w: 800 }); } });
    s.a.forEach((e, i) => {
      const x = i % SW, y = i / SW | 0, on = l?.includes(i), d = this.fall ? this.fall[i] * q * (1 - ease.out(k)) : 0; if (y * q - d < -q * .6) return; const X = G.x + x * q, Y = G.y + y * q - d; if (e.stone) { const z = born(e.t, 240); num(c, X, Y, q, '', COL[8], T.ink, z); line(c, T.bg, q * .05, [X + q * .3, Y + q * .2], [X + q * .52, Y + q * .42], [X + q * .4, Y + q * .58], [X + q * .66, Y + q * .82]); return; }
      const col = on ? ok ? COL[2] : over ? COL[1] : T.ink : e.x ? COL[6] : e.gold ? COL[3] : T.cell, ink = on ? ok || over ? '#fff' : T.bg : e.x ? '#fff' : e.gold ? '#16181D' : e.v < 0 ? COL[1] : T.ink; num(c, X, Y, q, e.x ? '×2' : e.v < 0 ? '−' + -e.v : e.v, col, ink);
    });
    if (l) { const P = l.map(i => { const p = this.mid(i); return [p.x, p.y]; }); c.globalAlpha = .35; if (P.length > 1) line(c, ok || over ? '#fff' : T.bg, q * .1, ...P); c.globalAlpha = 1; const [x, y] = P.at(-1), by = y - q * .95; box(c, x - 27, by - 19, 54, 38, 11, ok ? COL[2] : over ? COL[1] : T.ink); text(c, String(n), x, by + 1, 22, ok || over ? '#fff' : T.bg, { w: 800 }); } this.rush.draw(c, this.lie ? this.o[0].x : g.W - 24, this.lie ? this.o[1].y + 56 : this.o[0].y, 24);
  }
}

/* ---------- Dans l'ordre ----------
 * Une seule grille pour tous : le prochain nombre est à celui qui le touche le premier. La règle change à chaque grille. */
const KINDS = { up: 'En montant', down: 'À rebours', step: '', low: 'Le plus petit qui reste', high: 'Le plus grand qui reste', sum: 'Fais le calcul', dance: 'Ils changent de place', messy: 'Tout de travers' };
/** La grille n° k. seq[j] est la case du j-ième nombre à trouver, v[j] sa valeur, gold ceux qui valent trois. */
const ordreG = (seed, k) => {
  const r = rng(mix(seed, 870 + k)), pool = rng(mix(seed, 869)).shuffle(['down', 'step', 'low', 'sum', 'dance', 'high', 'messy']), kind = k ? pool[(k - 1) % pool.length] : 'up', w = k === 0 || kind === 'low' || kind === 'high' || kind === 'sum' ? 4 : r() < .5 ? 4 : 5, n = w * w, x = kind === 'step' ? r.pick([2, 3, 5, 10]) : 1;
  let v = Array.from({ length: n }, (_, i) => (i + 1) * x); if (kind === 'low' || kind === 'high') { const l = r.shuffle(Array.from({ length: 99 }, (_, i) => i + 1)).slice(0, n); v = l.sort((a, b) => a - b); } if (kind === 'down' || kind === 'high') v.reverse(); const ask = v.map(z => { if (kind !== 'sum') return String(z); const a = z > 1 ? 1 + r.int(z - 1) : 1; return z > 1 ? `${a} + ${z - a}` : '3 \u2212 2'; });
  return { k, kind, w, n, x, v, ask, seq: r.shuffle([...Array(n).keys()]), gold: new Set(r.shuffle([...Array(n).keys()].slice(3)).slice(0, 3)), mix: v.map(() => [r(), r()]), tilt: v.map(() => [r() * 2 - 1, r()]), say: kind === 'step' ? `De ${x} en ${x}` : KINDS[kind] };
};
/** Le i-ième nombre vient d'être trouvé : dans la grille qui danse, deux de ceux qui restent échangent leur place. */
const danced = (G, i) => { const m = G.n - i - 1; if (G.kind !== 'dance' || m < 2) return; const [a, b] = G.mix[i], p = i + 1 + Math.floor(a * m), q = i + 1 + (p - i - 1 + 1 + Math.floor(b * (m - 1))) % m; [G.seq[p], G.seq[q]] = [G.seq[q], G.seq[p]]; };
export const ordre = {
  id: 'ordre', name: 'Dans l\'ordre', rule: 'Une grille pour tous. Touche les nombres dans l\'ordre, avant les autres.', secs: 80, referee: true, trio: true,
  how: 'La même grille sur tous les écrans. Le nombre demandé est à celui qui le trouve le premier : la case prend sa couleur. Les cases bordées de jaune valent trois, alors repère-les d\'avance. À chaque grille la règle change : à rebours, de cinq en cinq, le plus petit qui reste, un petit calcul, des nombres qui changent de place ou tout de travers.',
  art: Q(1.5, 1.5, 9.8, 'G', 2) + Q(12.7, 1.5, 9.8, 'R', 2) + Q(1.5, 12.7, 9.8, 'B', 2) + Q(12.7, 12.7, 9.8, 'G', 2) + big(17.6, 10, '1', '#fff', 9.5) + big(6.4, 21.2, '2', '#fff', 9.5),
  demo: [3.6, (c, t) => { const A = [4, 1, 7, 9, 3, 5, 2, 8, 6], k = Math.min(9, Math.floor(t / .36)); for (let i = 0; i < 9; i++) { const x = 11 + i % 3 * 26, y = 11 + (i / 3 | 0) * 26, on = A[i] <= k, col = [2, 1, 2, 2, 1, 1, 2, 1, 2][A[i] - 1]; slot(c, x, y, 26); num(c, x, y, 26, A[i], on ? COL[col] : T.cell, on ? '#fff' : T.ink, on ? pop(t, A[i] * .36, .2) : 1); } }],
  server(s) { let k = 0, i = 0, G = ordreG(s.seed, 0), wait = false; return { on(id, d) { if (wait || d.k !== k || G.seq[i] !== d.i) return; const v = G.gold.has(i) ? 3 : 1; s.add(id, v); s.all({ w: id, i: d.i, k, j: i, v }); danced(G, i); i++; if (i === G.n) { wait = true; s.after(1.3, () => { k++; i = 0; wait = false; G = ordreG(s.seed, k); s.all({ g: k }); }); } } }; },
  client: g => new Ordre(g),
  bot(b) { let i = 0, G = ordreG(b.seed, 0), at = 1; const plan = () => { const hard = { low: 1.25, high: 1.25, sum: 1.3, dance: 1.25, messy: 1.2 }[G.kind] ?? 1; at = Math.max(0, b.t()) + (.45 + (2.6 - b.level * 1.7) * (1 - i / G.n * .8) * (G.w - 1) / 4) * hard * (.5 + b.rng() * 1.1); }; return { on(_, d) { if (d.g !== undefined) { i = 0; G = ordreG(b.seed, d.g); plan(); at += .5; } else if (d.w !== undefined) { danced(G, i); i++; plan(); } }, tick(t) { if (t < at || !b.live() || i >= G.n) return; at = t + 1; b.send({ i: G.seq[i], k: G.k }); } }; },
};
class Ordre {
  constructor(g) { this.g = g; this.stop = 0; this.run = 0; this.set(0); }
  set(k) { this.i = 0; this.G = ordreG(this.g.seed, k); this.by = []; this.at = this.G.seq.map(c => ({ x: c % this.G.w, y: c / this.G.w | 0 })); this.t = this.wt = now(); this.stop = 0; if (this.g.area) this.layout(); }
  layout() { const A = this.g.area, lie = this.lie = !!this.g.bar, w = this.G.w, n = w === 4 ? 104 : 92; this.b = fit(lie ? { x: A.x + 176, y: A.y + 6, w: A.w - 186, h: A.h - 12 } : { x: 12, y: A.y + 98, w: A.w - 24, h: A.h - 108 }, w, w, n, .35); this.o = lie ? { x: A.x + 12 + (this.b.x - A.x - 24) / 2, y: A.y + A.h * .42 } : { x: A.w / 2, y: this.b.y - 58 }; }
  mid(cell) { const { b, G } = this, q = b.q; return { x: b.x + (cell % G.w + .5) * q, y: b.y + ((cell / G.w | 0) + .5) * q }; }
  on(f, d) {
    const g = this.g; if (d.g !== undefined) { this.set(d.g); g.sfx('swish'); return; } if (d.w === undefined || d.k !== this.G.k || d.j !== this.i) return; const p = this.mid(d.i), q = this.b.q, gold = d.v > 1; this.by[d.j] = { id: d.w, t: now() }; danced(this.G, this.i); this.i++; this.wt = now(); g.fx.burst(p.x, p.y, SLOT[d.w], gold ? 16 : 7, 210, q * .16); if (gold) g.gain(d.v, p.x, p.y - q * .3, { size: 32, color: g.color(d.w) });
    if (d.w === g.id) { this.run++; g.note(Math.min(12, this.run)); g.buzz(gold ? 'heavy' : 'click'); if (gold) chord(5, 3, .7); } else { this.run = 0; g.sfx('steal', { vol: gold ? .6 : .35 }); } if (this.G.kind === 'dance') g.sfx('swish', { vol: .25, rate: 1.4 }); if (this.i === this.G.n) { const m = {}; for (const e of this.by) m[e.id] = (m[e.id] ?? 0) + 1; const top = +Object.keys(m).sort((a, c) => m[c] - m[a])[0]; g.fx.text(this.b.x + this.b.w / 2, this.b.y + this.b.h / 2, top === g.id ? 'La grille est à toi' : `À ${g.name(top)}`, { size: 30, dur: 1.2, color: g.color(top) }); }
  }
  down(p) { const { x, y } = at(this.b, p), G = this.G; if (x < 0 || y < 0 || x >= G.w || y >= G.w) return; this.tap(y * G.w + x); }
  tap(i) { const g = this.g, G = this.G, j = G.seq.indexOf(i); if (this.by[j] || now() < this.stop) return; if (j === this.i) g.send({ i, k: G.k }); else { this.stop = now() + 700; this.no = j; g.sfx('bad', { vol: .7 }); g.buzz('twice'); g.fx.shake(6); } }
  draw(c, dt, t) {
    const { b, G, g } = this, q = b.q, n = now(); if (this.pilot && g.live() && this.i < G.n && n > (this.pn ?? 0)) { this.pn = n + 1100; this.tap(G.seq[this.i]); } panel(c, b); const e = Math.min(1, dt * 11);
    G.v.forEach((v, j) => { const m = G.seq[j], P = this.at[j], X = m % G.w, Y = m / G.w | 0, far = Math.abs(P.x - X) + Math.abs(P.y - Y) > .02; P.x = far ? lerp(P.x, X, e) : X; P.y = far ? lerp(P.y, Y, e) : Y; const x = b.x + P.x * q, y = b.y + P.y * q, by = this.by[j], no = n < this.stop && this.no === j, gold = G.gold.has(j), k = by ? .8 + .2 * born(by.t, 220) : born(this.t + (X + Y) * 25), ink = no ? '#fff' : by ? inkOn(SLOT[by.id]) : T.ink, [tilt, z] = G.kind === 'messy' ? G.tilt[j] : [0, .5]; cell(c, x, y, q, '', { col: no ? COL[1] : by ? COL[SLOT[by.id]] : gold ? COL[3] : T.cell, k }); if (gold && !by && !no) { const m = q * .1; box(c, x + m, y + m, q - 2 * m, q - 2 * m, q * .1, T.panel); } c.save(); c.translate(x + q / 2, y + q * .53); c.rotate(tilt * 2.2); text(c, String(v), 0, 0, q * (G.kind === 'messy' ? lerp(.26, .6, z) : .42) * k, ink, { w: 700 }); c.restore(); });
    if (this.i < G.n) { const hunt = G.kind === 'low' || G.kind === 'high', o = this.o, gold = G.gold.has(this.i), k = born(this.wt, 200); if (hunt) { const l = G.say.split(' qui '); sign(c, o.x, o.y - 8, l[0], 0, born(this.t, 200), this.lie ? 40 : 52); text(c, 'qui reste', o.x, o.y + (this.lie ? 26 : 34), 15, T.sub, { w: 600 }); } else { sign(c, o.x, o.y - 8, G.ask[this.i], 0, k, G.kind === 'sum' ? 52 : 60); text(c, G.say, o.x, o.y + 36, 15, T.sub, { w: 600, max: this.lie ? 160 : g.W - 30 }); } if (gold && !hunt) text(c, 'vaut 3', o.x + (this.lie ? 0 : 96), o.y + (this.lie ? 58 : -8), 16, T.dark ? COL[3] : '#A97814', { w: 800 }); }
  }
}

/* ---------- La monnaie ----------
 * Des clients font la queue. On paie avec les pièces de sa bourse, jamais les mêmes, et plus on en donne, plus ça rapporte. */
const COINS = [200, 100, 50, 20, 10, 5], euro = v => (v / 100).toFixed(2).replace('.', ',') + ' €', GIVE = [0, 1, 2, 4, 6, 9, 12, 15, 18, 21, 24];
export const coin = (c, x, y, r, v) => { const G = '#D9A93A', S = '#B9BEC6', K = '#B8693F'; dot(c, x, y + r * .09, r, v === 5 ? '#8C4C2B' : v === 200 ? '#8D939C' : '#A97F22'); dot(c, x, y, r, v === 200 ? S : v === 5 ? K : G); if (v >= 100) dot(c, x, y, r * .7, v === 200 ? G : S); text(c, v >= 100 ? v / 100 + '€' : String(v), x, y + r * .05, r * .82, '#2B2416', { w: 800 }); };
/** Toutes les façons de faire l'appoint : combien de pièces chacune demande. */
const ways = (l, w) => { const o = new Map(); for (let m = 1; m < 1 << l.length; m++) { let s = 0, n = 0; for (let i = 0; i < l.length; i++) if (m >> i & 1) { s += l[i]; n++; } if (s === w && !o.has(n)) o.set(n, m); } return o; };
/** Un client : son prix, son caractère, et la bourse qu'on a sous la main. Il y a toujours une façon courte et une longue. */
const monnaieQ = (r, i) => {
  const n = i < 2 ? 6 : i < 6 ? 8 : 9, kinds = i < 2 ? COINS.slice(1, 5) : i < 5 ? COINS.slice(0, 5) : COINS, k = r(), mood = i < 2 ? 0 : k < .2 ? 1 : k < .38 ? 2 : 0, look = [2, 7, 5, 6, 4][r.int(5)]; let best = null;
  for (let t = 0; t < 60; t++) { const l = Array.from({ length: n }, () => r.pick(kinds)), o = r.shuffle([...l.keys()]).slice(0, 3 + r.int(i < 2 ? 2 : 4)), w = o.reduce((a, j) => a + l[j], 0); if (w < 40 || w > 720) continue; const W = ways(l, w), a = Math.min(...W.keys()), b = Math.max(...W.keys()), q = { l, w, W, a, b, mood, look, spot: l.map(() => [r(), r()]), wait: mood === 1 ? 7 : 12 }; if (a > 1 && b - a >= (i < 2 ? 1 : 2)) return q; if (a > 1 && !best) best = q; } return best ?? { l: [50, 20, 20, 10, 10, 10], w: 50, W: ways([50, 20, 20, 10, 10, 10], 50), a: 1, b: 4, mood: 0, look: 2, spot: [[.2, .2], [.5, .3], [.8, .2], [.2, .7], [.5, .8], [.8, .7]], wait: 12 };
};
/** Le pourboire : cinq pour un client pressé servi à temps, quatre pour un généreux, un sinon. */
const tipOf = (q, s) => s > q.wait ? 0 : [1, 5, 4][q.mood];
export const monnaie = {
  id: 'monnaie', name: 'La monnaie', rule: 'Fais l\'appoint avec les pièces de ta bourse. Plus tu en donnes, plus tu gagnes.', secs: 75,
  how: 'Chaque client annonce son prix, et ta bourse change à chaque fois. Touche une pièce pour la poser, retouche-la pour la reprendre. L\'appoint avec deux pièces rapporte deux points, avec cinq il en rapporte neuf. Servi avant que sa jauge soit vide, le client laisse un pourboire : gros s\'il est pressé, en rouge, ou généreux, en jaune. À partir de cinq pièces, tu jettes des boutons de chemise dans la bourse d\'un autre : il doit les pousser du doigt.',
  art: O(8.5, 10, 7, 'Y') + O(8.5, 10, 4, 'G') + O(17, 16.500, 5.5, 'O'),
  demo: [4.2, (c, t) => { box(c, 26, 5, 62, 21, 7, T.ink); text(c, '0,70 €', 57, 16.5, 13, T.bg, { w: 800 }); face(c, 4, 6, 19, 5, 1 - t / 9); const V = [[50, 14, 72], [20, 38, 70], [20, 62, 74], [10, 86, 70], [20, 26, 90], [10, 74, 92]], P = [1, 2, 4, 3]; box(c, 8, 32, 84, 24, 7, t > 3.2 ? COL[2] : T.panel); V.forEach(([v, x, y], i) => { const j = P.indexOf(i), k = j < 0 ? 0 : io(t, .5 + j * .6, .8 + j * .6); coin(c, lerp(x, 22 + j * 18.5, k), lerp(y, 44, k), 9.4, v); }); if (t > 3.2) text(c, '+6', 52, 70, 22 * pop(t, 3.2), T.ink, { w: 800 }); const j = Math.floor((t - .3) / .6); if (t > .3 && j < 4) { const v = V[P[j]]; tip(c, v[1], v[2], k01(t, .3 + j * .6, .5 + j * .6)); } }],
  client: g => new Monnaie(g),
  bot(b) {
    let i = 0, n = 0, bad = 0, q = null, from = 0, at = 0, k = 0; const plan = t => { q = monnaieQ(draw(b.seed, 9000, i), i); const o = [...q.W.keys()].sort((a, c) => a - c); k = o[Math.min(o.length - 1, Math.floor(b.rng() * (1 + b.level * 1.6) * o.length * .7))]; from = t; at = t + (lerp(3.6, 1.5, b.level) + k * lerp(1.1, .52, b.level)) * (.75 + b.rng() * .6) + bad * .5; bad = 0; };
    return { on(_, d) { if (d?.a) bad += d.a; }, tick(t) { if (!q) { if (t > .3) plan(t); return; } if (t < at || !b.live()) return; if (b.rng() < .14 * (1.3 - b.level)) { at = t + 1.6; return; } n += GIVE[k] + tipOf(q, t - from); b.score(n); if (k > 4) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 2 }); } i++; plan(t + .35); } };
  },
};
/** Un client : un bloc avec des yeux, dont l'humeur se lit. */
const face = (c, x, y, s, col, k, open = 1) => { box(c, x, y + s * .06, s, s, s * .24, shade(COL[col], -.25)); box(c, x, y, s, s, s * .24, COL[col]); const ink = inkOn(col), e = s * .1; for (const d of [-1, 1]) { box(c, x + s / 2 + d * s * .19 - e, y + s * .36 - e * open, 2 * e, 2 * e * open, e * open, ink); if (k < .34) line(c, ink, s * .05, [x + s / 2 + d * s * .3, y + s * .17], [x + s / 2 + d * s * .1, y + s * .25]); } c.strokeStyle = ink; c.lineWidth = s * .06; c.lineCap = 'round'; c.beginPath(); if (k > .34) c.arc(x + s / 2, y + s * .56, s * .17, .35, Math.PI - .35); else c.arc(x + s / 2, y + s * .84, s * .17, Math.PI + .45, -.45); c.stroke(); };
const button = (c, x, y, r, col, a) => { c.save(); c.translate(x, y); c.rotate(a); dot(c, 0, r * .1, r, shade(COL[col], -.3)); dot(c, 0, 0, r, COL[col]); dot(c, 0, 0, r * .72, shade(COL[col], -.12)); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) dot(c, u * r * .24, v * r * .24, r * .13, T.panel); c.restore(); };
class Monnaie extends Quiz {
  constructor(g) { super(g, monnaieQ, { goal: 70, wait: 480 }); this.junk = []; this.ids = 0; }
  fresh() { this.inT = this.q.l.map(() => 0); this.outT = this.q.l.map(() => 0); this.order = []; this.from = Math.max(0, this.g.t()); this.gone = 0; }
  get sum() { return this.order.reduce((a, i) => a + this.q.l[i], 0); }
  place() {
    const b = this.box, lie = b.w > b.h * 1.15, H = lie ? { x: b.x + b.w * .47, y: b.y + 4, w: b.w * .53 - 14, h: b.h - 12 } : { x: b.x + 14, y: b.y + 196, w: b.w - 28, h: b.h - 206 }, n = this.q.l.length; this.heap = H; this.R = Math.min(Math.sqrt(H.w * H.h / n / 4.7), 50, H.h / 4.4);
    const x = lie ? b.x + 12 : b.x + 16, w = lie ? b.w * .47 - 34 : b.w - 32; this.top = { x, y: b.y + 6, w, h: 62 }; this.tray = { x, y: b.y + 84, w, h: lie ? Math.min(150, b.h - 96) : 98 };
    // Le tas : chaque pièce pousse un peu ses voisines
    const R = this.R, P = this.q.spot.map(([u, v]) => ({ x: lerp(H.x + R, H.x + H.w - R, u), y: lerp(H.y + R, H.y + H.h - R, v) })); for (let k = 0; k < 90; k++) for (let i = 0; i < n; i++) { for (let j = i + 1; j < n; j++) { const dx = P[j].x - P[i].x || .1, dy = P[j].y - P[i].y || .1, d = Math.hypot(dx, dy), q = R * 2.12 - d; if (q > 0) { P[i].x -= dx / d * q / 2; P[i].y -= dy / d * q / 2; P[j].x += dx / d * q / 2; P[j].y += dy / d * q / 2; } } P[i].x = clamp(P[i].x, H.x + R, H.x + H.w - R); P[i].y = clamp(P[i].y, H.y + R, H.y + H.h - R); } this.pos = P;
  }
  spotOf(k) { const P = this.tray, n = Math.max(5, this.order.length), r = Math.min(this.R * .8, P.h * .32, (P.w - 20) / n / 2.08), w = r * 2.08; return { x: P.x + 10 + r + k * w, y: P.y + P.h * .37, r }; }
  /** Des boutons tombent sur les pièces qu'on n'a pas encore posées. */
  on(f, d) { if (!d?.a) return; const g = this.g, H = this.heap; struck(g, f, { x: H.x + H.w / 2, y: H.y + H.h * .3 }, 'Des boutons !'); const l = [...this.pos.keys()].filter(i => !this.order.includes(i)); for (let k = 0; k < d.a && this.junk.length < 5; k++) { const i = l.length ? l.splice(Math.random() * l.length | 0, 1)[0] : 0, p = this.pos[i]; this.junk.push({ u: (p.x + (Math.random() - .5) * this.R * .5 - H.x) / H.w, v: (p.y + (Math.random() - .5) * this.R * .5 - H.y) / H.h, a: Math.random() * 3, col: [1, 6, 5][Math.random() * 3 | 0], t: now() + k * 90 }); } }
  spotJ(e) { const H = this.heap; return { x: H.x + clamp(e.u, 0, 1) * H.w, y: H.y + clamp(e.v, 0, 1) * H.h }; }
  down(p) {
    if (this.busy) return; const g = this.g, n = now(); for (let k = this.junk.length - 1; k >= 0; k--) { const e = this.junk[k], s = this.spotJ(e); if (Math.hypot(s.x - p.x, s.y - p.y) < this.R * 1.1) { this.junk.splice(k, 1); (this.fling ??= []).push({ ...e, ...s, vx: (s.x - g.W / 2) * 3 + (Math.random() - .5) * 200, t: n }); g.sfx('tick', { rate: 1.3 }); g.buzz('tick'); return; } }
    for (let k = this.order.length - 1; k >= 0; k--) { const e = this.spotOf(k), i = this.order[k]; if (Math.hypot(e.x - p.x, e.y - p.y) < e.r * 1.1) { this.order.splice(k, 1); this.outT[i] = n; g.sfx('pick', { vol: .6 }); g.buzz('tick'); this.see(); return; } }
    const i = this.pos.findIndex((e, i) => !this.order.includes(i) && Math.hypot(e.x - p.x, e.y - p.y) < this.R * 1.12); if (i >= 0) this.lay(i);
  }
  lay(i) { const g = this.g; this.inT[i] = now(); this.order.push(i); g.note(this.order.length + 1, { vol: .6 }); g.sfx('tap', { rate: 1.5, vol: .5 }); g.buzz('click'); this.see(); if (this.sum > this.q.w) g.sfx('bad', { vol: .4 }); }
  see() { if (this.sum !== this.q.w) return; const g = this.g, k = this.order.length, P = this.tray, x = P.x + P.w / 2, v = GIVE[k], more = tipOf(this.q, g.t() - this.from); chord(3 + k, Math.min(k + 1, 6), .7); this.right(x, P.y + P.h * .3, v + more); if (more > 1) { g.fx.burst(this.top.x + 31, this.top.y + 31, 3, 16, 260, 9); g.fx.text(P.x + P.w * .8, P.y + 4, 'pourboire', { size: 17, dur: 1 }); } if (k > 4) shot(g, { x, y: P.y + P.h / 2 }, { a: 2 }); }
  paint(c, b, dt, n, k, t) {
    const g = this.g, q = this.q, s = this.sum, over = s > q.w, P = this.tray, U = this.top, left = clamp(1 - (Math.max(0, t) - this.from) / q.wait, 0, 1), hop = this.won ? Math.abs(Math.sin((n - this.won) / 80)) * 7 : left < .34 && g.live() ? Math.sin(n / 45) * 1.4 : 0; if (!this.won && g.live() && t - this.from > q.wait * 2.2) { g.sfx('leave', { vol: .5 }); this.combo = 0; this.next(); return; }
    if (this.pilot && g.live() && !this.won && n > (this.pn ?? 0)) { this.pn = n + 420; const m = [...q.W.entries()].sort((a, b) => b[0] - a[0])[0][1], i = q.l.findIndex((_, j) => m >> j & 1 && !this.order.includes(j)); if (this.junk.length) this.down(this.spotJ(this.junk.at(-1))); else if (i >= 0) this.lay(i); }
    // Le client, sa patience, son prix
    const F = 56, X = U.x + (1 - k) * -40, col = q.mood === 1 ? 1 : q.mood === 2 ? 3 : q.look; face(c, X, U.y + 2 - hop, F, col, this.won ? 1 : left, n % 3100 < 130 ? .15 : 1); box(c, U.x + F + 14, U.y, U.w - F - 14, 46, 14, T.ink); text(c, euro(q.w), U.x + F + 14 + (U.w - F - 14) / 2, U.y + 24, 30 * (.8 + .2 * k), T.bg, { w: 800 }); box(c, U.x + F + 14, U.y + 52, U.w - F - 14, 7, 3.5, T.cell); if (left > .01) box(c, U.x + F + 14, U.y + 52, (U.w - F - 14) * left, 7, 3.5, left < .34 ? COL[1] : q.mood === 2 ? COL[3] : T.sub);
    // Le plateau et la bourse
    box(c, P.x, P.y, P.w, P.h, 16, this.won ? COL[2] : T.panel); const y = P.y + P.h - 15; text(c, euro(s), P.x + P.w - 12, y, 17, this.won ? '#fff' : over ? COL[1] : T.sub, { w: 700, al: 'right' }); if (this.order.length) text(c, this.order.length > 1 ? `${this.order.length} pièces, ${GIVE[this.order.length]} points` : 'une pièce', P.x + 12, y, 14, this.won ? '#fff' : T.sub, { w: 600, al: 'left' });
    this.pos.forEach((p, i) => { const j = this.order.indexOf(i), z = born(this.t + i * 28, 240); dot(c, p.x, p.y, this.R * .5, T.cell); if (j >= 0) { const e = this.spotOf(j), u = ease.out(since(this.inT[i], 190)); coin(c, lerp(p.x, e.x, u), lerp(p.y, e.y, u) - Math.sin(u * Math.PI) * 18, lerp(this.R, e.r, u), q.l[i]); } else { const u = 1 - ease.out(since(this.outT[i] || -1e6, 170)), e = this.spotOf(0); coin(c, lerp(p.x, e.x, u), lerp(p.y, e.y, u), this.R * z * [1, .96, .94, .9, .84, .84][COINS.indexOf(q.l[i])], q.l[i]); } });
    for (const e of this.junk) { const s = this.spotJ(e), u = ease.back(clamp((n - e.t) / 260, 0, 1)); if (n > e.t) button(c, s.x, s.y - (1 - Math.min(1, u)) * 120, this.R * 1.05, e.col, e.a); } this.fling = this.fling?.filter(e => { const u = (n - e.t) / 1000; button(c, e.x + e.vx * u, e.y - 260 * u + 900 * u * u, this.R * 1.05, e.col, e.a + u * 9); return u < .8; });
    if (g.live() && t < 7 && this.i < 2 && !this.order.length) text(c, 'Plus tu donnes de pièces, plus tu gagnes', P.x + P.w / 2, P.y + P.h * .42, 15, T.sub, { w: 600, max: P.w - 20 });
  }
}

/* ---------- Ratures ----------
 * Avant chaque grille on choisit : une petite vite faite, une grande qui rapporte, une contre la montre qui vaut double ou rien. */
const RSECS = 120, WORTH = { 3: 3, 4: 7, 5: 13 }, HASTE = { 3: 13, 4: 26, 5: 46 }, TWIST = { plain: '', haste: 'vite, ou rien', veil: 'deux totaux cachés' };
/** La i-ième offre, la même pour tous : trois tailles, dont une ou deux avec leur piège. */
const offer = (seed, i) => { const r = rng(mix(seed, 9400 + i)), l = [3, 4, 5].map(n => ({ n, kind: 'plain', k: r.int(1e9) })), a = r.int(3), b = (a + 1 + r.int(2)) % 3; if (i > 0) { l[a].kind = r() < .6 ? 'haste' : 'veil'; if (r() < .45) l[b].kind = l[a].kind === 'haste' ? 'veil' : 'haste'; } for (const e of l) e.v = Math.round(WORTH[e.n] * (e.kind === 'haste' ? 2 : e.kind === 'veil' ? 1.5 : 1)); return l; };
const raturesQ = ({ n, kind, k, v }) => { const r = rng(k); for (; ;) { const a = Array.from({ length: n * n }, () => 1 + r.int(9)), m = a.map(() => r() < .6), S = (k, f) => a.reduce((s, v, j) => s + (f(j) === k && m[j] ? v : 0), 0), R = [], K = []; for (let j = 0; j < n; j++) { R.push(S(j, j => j / n | 0)); K.push(S(j, j => j % n)); } if (R.every(v => v) && K.every(v => v) && m.some(v => !v)) return { n, a, m, R, K, v, kind, hidR: kind === 'veil' ? r.int(n) : -1, hidK: kind === 'veil' ? r.int(n) : -1 }; } };
/** Ce que les autres voient : les cases barrées, en miroir pour qu'on ne copie pas. */
const barred = (n, f) => { let s = ''; for (let i = 0; i < n * n; i++) s += f((i / n | 0) * n + n - 1 - i % n) ? 1 : 0; return s; };
export const ratures = {
  mini: [], cells: true, id: 'ratures', name: 'Ratures', rule: 'Choisis ta grille, puis barre des nombres : chaque ligne et chaque colonne fait son total.', secs: RSECS, aim: true, trio: true,
  how: 'Tout le monde a les mêmes grilles au choix. La petite vaut trois points, la moyenne sept, la grande treize. Celle au chrono vaut double, mais finie trop tard elle ne vaut plus rien ; celle aux totaux cachés vaut moitié plus. Touche ou balaie les nombres en trop pour les barrer. Une grille moyenne ou grande jette deux taches d\'encre sur les totaux d\'un autre. À la fin, une grille pas finie ne compte pas : choisis bien la dernière, tout compte double.',
  art: Q(1.5, 1.5, 9.8, 'L', 2) + Q(12.7, 1.5, 9.8, 'G', 2) + Q(1.5, 12.7, 9.8, 'G', 2) + Q(12.7, 12.7, 9.8, 'L', 2) + L('M14 10L21 3M3 21L10 14', 'K', 2.2),
  demo: [4.8, (c, t) => { if (t < 1.1) { [[3, 3], [4, 14], [5, 13]].forEach(([n, v], i) => { const x = 4 + i * 32, on = t > .75 && i === 0; box(c, x, 24, 28, 50, 6, on ? T.ink : T.panel); for (let k = 0; k < n * n; k++) box(c, x + 4 + k % n * 20 / n, 29 + (k / n | 0) * 20 / n, 18 / n, 18 / n, 1, on ? T.bg : T.cell); text(c, '+' + v, x + 14, 63, 11, on ? T.bg : i === 1 ? COL[1] : T.ink, { w: 800 }); }); tip(c, 20, 52, k01(t, .5, .75)); return; } t -= 1.1; const A = [4, 7, 2, 5, 1, 6, 3, 8, 9], X = [1, 5, 6], R = [6, 6, 17], K = [9, 9, 11]; const k = X.filter((_, i) => t > .7 + i * .7).length; for (let i = 0; i < 9; i++) { const x = 6 + i % 3 * 22, y = 26 + (i / 3 | 0) * 22, j = X.indexOf(i), off = j >= 0 && j < k; num(c, x, y, 22, A[i], off ? T.bg : T.cell, off ? T.sub : T.ink); if (off) line(c, COL[1], 2.4, [x + 5, y + 17], [x + 17, y + 5]); } R.forEach((v, i) => text(c, v, 83, 37 + i * 22, 12, i < [0, 1, 2, 3][k] ? COL[2] : T.sub, { w: 800 })); K.forEach((v, i) => text(c, v, 17 + i * 22, 15, 12, k === 3 ? COL[2] : T.sub, { w: 800 })); if (k < 3) { const i = X[k]; tip(c, 17 + i % 3 * 22, 37 + (i / 3 | 0) * 22, k01(t, .5 + k * .7, .7 + k * .7)); } }],
  client: g => new Ratures(g),
  bot(b) {
    let i = 0, n = 0, e = null, q = null, from = 0, at = 1.5, said = 0; const go = t => {
      const l = offer(b.seed, i), left = RSECS - t, need = e => ({ 3: 11, 4: 23, 5: 42 }[e.n] * lerp(1.5, .62, b.level) * (e.kind === 'veil' ? 1.25 : 1)), ok = l.filter(e => need(e) < left * .9 && (e.kind !== 'haste' || need(e) < HASTE[e.n] * 1.05)), best = (ok.length ? ok : l.slice(0, 1)).map(e => [e.v / need(e) * (.6 + b.rng() * .8), e]).sort((p, q) => q[0] - p[0])[0][1]; e = best; q = raturesQ(e); from = t; at = t + need(e) * (.7 + b.rng() * .6);
    };
    return { on(_, d) { if (d?.a && e) at += 2.5; }, tick(t) { if (!e) { if (t > at) go(t); return; } if (t > said) { said = t + .5; const l = q.m.map((v, j) => v ? -1 : j).filter(j => j >= 0), on = new Set(l.slice(0, Math.floor(clamp((t - from) / (at - from), 0, 1) * l.length))); b.snap(barred(q.n, j => on.has(j))); } if (t < at || !b.live()) return; if (e.kind !== 'haste' || t - from < HASTE[e.n]) { n += e.v * (t > RSECS - 15 ? 2 : 1); b.score(n); if (e.n > 3) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } } i++; e = null; at = t + 1.2 + b.rng(); } };
  },
};
class Ratures extends Quiz {
  constructor(g) { super(g, i => i, { goal: 40, wait: 700 }); this.rush = new Rush(g, RSECS); }
  /** Une nouvelle offre : tant qu'on n'a pas choisi, pas de grille. */
  fresh() { this.of = offer(this.g.seed, this.i); this.on_ = null; this.ink = null; }
  choose(e) { const g = this.g; this.on_ = e; this.q = raturesQ(e); this.x = this.q.a.map(() => 0); this.at = Math.max(0, g.t()); this.t = now(); this.tick(); g.sfx('place'); g.buzz('click'); this.place(); g.snap(barred(this.q.n, () => 0)); }
  tick() { const { n, a, R, K } = this.q, S = f => Array.from({ length: n }, (_, k) => a.reduce((s, v, j) => s + (f(j) === k && !this.x[j] ? v : 0), 0)); this.r = S(j => j / n | 0).map((v, i) => v === R[i]); this.k = S(j => j % n).map((v, i) => v === K[i]); }
  place() {
    const b = this.box; if (!this.on_) { const lie = b.w > b.h * 1.15, w = Math.min(b.w - 28, 520); this.cards = lie ? row(3, b.x + (b.w - w) / 2, b.y + b.h * .24, w, Math.min(b.h * .6, 210), 12) : [0, 1, 2].map(i => { const h = Math.min((b.h - 70) / 3 - 12, 128); return { x: b.x + 16, y: b.y + 56 + i * (h + 12), w: b.w - 32, h }; }); return; }
    const n = this.q.n; this.G = fit(inset({ ...b, y: b.y + 22, h: b.h - 22 }, 12, 4), n + 1, n + 1, 86, .4); this.pass = { x: this.G.x + 4, y: this.G.y + 4, w: this.G.q - 10, h: this.G.q - 8 };
  }
  on(f, d) { if (!d?.a) return; const g = this.g, b = this.box; if (!this.on_) { struck(g, f, { x: b.x + b.w / 2, y: b.y + b.h * .4 }, 'À côté'); return; } const n = this.q.n, l = [...Array(2 * n).keys()].filter(i => i !== this.q.hidK && i !== n + this.q.hidR), o = [0, 1].map(() => l.splice(Math.random() * l.length | 0, 1)[0]); this.ink = { l: o, t: now(), end: now() + 7000 }; const z = this.G.q; o.forEach((i, j) => { const e = i >= n; struck(g, f, { x: this.G.x + (e ? .5 : i + 1.5) * z, y: this.G.y + (e ? i - n + 1.5 : .5) * z }, j ? '' : 'De l\'encre !'); }); }
  cellAt(p) { const n = this.q.n, { x, y } = at(this.G, p); return x < 1 || y < 1 || x > n || y > n ? -1 : (y - 1) * n + x - 1; }
  down(p) {
    if (this.busy) return; if (!this.on_) { const c = press(this.cards, p, 4); if (c) this.choose(this.of[this.cards.indexOf(c)]); return; } if (press([this.pass], p, 0)) { this.wrong(1500); this.next(); return; } const i = this.cellAt(p); if (i < 0) return; this.pen = { id: p.id, to: !this.x[i], i }; this.cross(i);
  }
  move(p) { if (!this.pen || this.pen.id !== p.id || this.busy || !this.on_) return; const i = this.cellAt(p); if (i < 0 || i === this.pen.i) return; this.pen.i = i; if (!!this.x[i] !== this.pen.to) this.cross(i); }
  up() { this.pen = null; } cancel() { this.pen = null; }
  cross(i) {
    const g = this.g, n = this.q.n; this.x[i] = this.x[i] ? 0 : now(); g.snap(barred(n, j => this.x[j])); const was = this.r.concat(this.k).filter(v => v).length; this.tick(); const is = this.r.concat(this.k).filter(v => v).length; g.sfx(this.x[i] ? 'slice' : 'pick', { vol: .5 }); g.buzz('click'); if (is > was) g.note(is, { vol: .5 });
    if (is === 2 * n) { const e = this.on_, x = this.G.x + this.G.w / 2, y = this.G.y + this.G.h / 2, late = this.left <= 0; this.pen = null; if (late) { this.won = now(); this.combo = 0; g.sfx('tap'); g.fx.text(x, y, 'Trop tard', { size: 30 }); return; } chord(3, 5, .7); this.right(x, y, e.v * this.rush.k); if (n > 3) shot(g, { x, y }); }
  }
  get left() { return this.on_?.kind === 'haste' ? 1 - (Math.max(0, this.g.t()) - this.at) / HASTE[this.on_.n] : 1; }
  paint(c, b, dt, m, k) {
    const g = this.g; this.rush.look(g.t()); if (this.pilot && g.live() && !this.busy && m > (this.pn ?? 0)) { this.pn = m + 700; if (!this.on_) this.choose(this.of[(this.i + 1) % 3]); else { const i = this.q.m.findIndex((v, j) => !v !== !!this.x[j]); if (i >= 0) this.cross(i); } } if (!this.on_) return this.menu(c, b, m);
    const { G, q } = this, z = G.q, n = q.n, left = this.left; if (left < 1) { const w = G.w - z; box(c, G.x + z, G.y - 17, w, 9, 4.5, T.cell); if (left > 0) box(c, G.x + z, G.y - 17, w * left, 9, 4.5, left < .3 ? COL[1] : COL[3]); if (left <= 0 && !this.dead) { this.dead = this.on_; g.sfx('bad', { vol: .6 }); g.buzz('twice'); g.fx.text(G.x + G.w / 2, G.y + G.h / 2, 'Trop tard', { size: 34, color: COL[1], dur: 1.2 }); this.combo = 0; this.next(); this.dead = null; return; } }
    panel(c, { x: G.x + z, y: G.y + z, w: n * z, h: n * z }, 5); for (let j = 0; j < n; j++) for (const e of [0, 1]) { const veil = (e ? q.hidR : q.hidK) === j && !this.won, ok = (e ? this.r : this.k)[j] && !veil, x = G.x + (e ? 0 : j + 1) * z, y = G.y + (e ? j + 1 : 0) * z; if (ok) box(c, x + z * .12, y + z * .2, z * .76, z * .6, z * .16, COL[2]); text(c, veil ? '?' : String((e ? q.R : q.K)[j]), x + z / 2, y + z * .52, z * .38, ok ? '#fff' : veil ? T.sub : T.ink, { w: 800 }); }
    // Une tache d'encre cache un total, puis sèche
    if (this.ink && m < this.ink.end && !this.won) for (const i of this.ink.l) { const e = i >= n, x = G.x + (e ? .5 : i + 1.5) * z, y = G.y + (e ? i - n + 1.5 : .5) * z, u = born(this.ink.t, 260) * clamp((this.ink.end - m) / 500, 0, 1), col = T.dark ? '#59627A' : '#2A3040'; for (let p = 0; p < 9; p++) { const a = p * .7 + i, d = p ? z * (.24 + .1 * ((p * 7 + i) % 3) / 2) * u : 0; dot(c, x + Math.cos(a) * d, y + Math.sin(a) * d, z * (p ? .11 + .05 * (p % 3) : .3) * u, col); } }
    key(c, this.pass, skip, { r: 10 }); q.a.forEach((v, i) => { const x = G.x + (1 + i % n) * z, y = G.y + (1 + (i / n | 0)) * z, off = this.x[i]; num(c, x, y, z, v, this.won ? COL[2] : off ? T.panel : T.cell, this.won ? '#fff' : off ? T.sub : T.ink, k); if (off) { const u = ease.out(since(off, 150)), a = z * .22, d = z * .56 * u; line(c, COL[1], z * .07, [x + a, y + z - a], [x + a + d, y + z - a - d]); } }); this.rush.draw(c, G.x + z * .5, G.y - 14, 20);
  }
  /** Les trois grilles au choix : leur taille, ce qu'elles rapportent, leur piège. */
  menu(c, b, m) {
    const g = this.g, lie = this.cards[0].y === this.cards[1].y; text(c, 'Laquelle ?', b.x + b.w / 2, this.cards[0].y - 28, 24, T.ink, { w: 800 }); this.rush.draw(c, b.x + b.w - 40, this.cards[0].y - 28, 24);
    this.cards.forEach((o, i) => {
      const e = this.of[i], u = born(this.t + i * 60, 260), hot = e.kind === 'haste', s = Math.min(lie ? o.w * .5 : o.h * .68, lie ? o.h * .46 : 90), d = 4 * since(o.t, 140); c.save(); c.translate(o.x + o.w / 2, o.y + o.h / 2); c.scale(u, u); c.translate(-o.x - o.w / 2, -o.y - o.h / 2); box(c, o.x, o.y + 5, o.w, o.h - 5, 18, shade(T.panel, T.dark ? -.4 : -.14)); box(c, o.x, o.y + 4 - d, o.w, o.h - 5, 18, T.panel);
      const X = lie ? o.x + (o.w - s) / 2 : o.x + 18, Y = lie ? o.y + 16 : o.y + (o.h - s) / 2, z = s / e.n; for (let k = 0; k < e.n * e.n; k++) box(c, X + k % e.n * z + 1, Y + (k / e.n | 0) * z + 1, z - 2, z - 2, z * .18, (k * 7 + e.k) % 5 < 2 ? hot ? COL[1] : COL[5] : T.cell); const tx = lie ? o.x + o.w / 2 : X + s + 22, al = lie ? 'center' : 'left', y = lie ? o.y + s + 42 : o.y + o.h / 2 - (e.kind === 'plain' ? 0 : 12), n = `${e.v * this.rush.k} points`; text(c, n, tx, y, lie ? 22 : 27, T.ink, { w: 800, al }); if (e.kind !== 'plain') text(c, hot ? `en ${HASTE[e.n]} s, ou rien` : TWIST[e.kind], tx, y + (lie ? 24 : 28), lie ? 13 : 16, hot ? COL[1] : T.sub, { w: 700, al, max: lie ? o.w - 12 : o.w - s - 50 }); c.restore();
    });
  }
}
