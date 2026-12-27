import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { k01, pop, tip } from '../core/mini.js';
import { Choice, Fill, filled, paced, key, press, cell, gem, box, dot, line, now, since, born, inkOn } from '../core/kit.js';
import { big, sign } from './calcul.js';
import { shot, struck } from './coups.js';

/** Quatre réponses, dont la bonne, sans doublon. */
const four = (r, v, near, min = 0) => { const s = new Set([v]); for (let i = 0; s.size < 4 && i < 80; i++) { const w = near(r, v, i); if (w >= min && Number.isInteger(w)) s.add(w); } for (let i = 1; s.size < 4; i++) s.add(v + i); const o = r.shuffle([...s]); return { o, k: o.indexOf(v) }; };
const around = (r, v) => v + r.pick([1, -1, 2, -2, 10, -10, 3, -3]);

/* ---------- Éclair ----------
 * Des nombres passent un par un : combien en tout ? Quitte ou double : chaque bonne somme grossit la cagnotte, une erreur la vide, et il faut penser à encaisser. */
const ESECS = 75, POT = [0, 1, 3, 6, 10, 15, 21, 28, 36], eclairQ = (r, i) => ({ all: Array.from({ length: 7 }, () => 1 + r.int(i < 3 ? 6 : 9)), neg: r(), who: r(), k: r.int(1e9) });
/** La série tirée pour une cagnotte de n bonnes réponses : trois nombres, puis de plus en plus, et parfois un rouge qui s'enlève. */
const flashQ = (q, n) => { const l = q.all.slice(0, Math.min(7, 3 + n)); if (n > 1 && q.neg < .45) { const i = 1 + Math.floor(q.who * (l.length - 1)); l[i] = -Math.min(l[i], 4); } const v = l.reduce((a, b) => a + b, 0), r = rng(q.k); return { l, ms: Math.max(430, 760 - n * 45), sum: v, ...four(r, v, around, 1) }; };
export const eclair = {
  id: 'eclair', name: 'Éclair', cat: 'calcul', rule: 'Des nombres passent un par un. Donne la somme, et encaisse avant de te tromper.', secs: ESECS,
  how: 'Trois nombres défilent, un par un, et tu donnes leur somme. Juste, ta cagnotte grossit : un, trois, six, dix, quinze. Mais il passe un nombre de plus à chaque fois, plus vite, et parfois un rouge qui se retire. Entre deux séries, tu as un instant pour encaisser. Une erreur, ou la fin de la partie, et la cagnotte est perdue. Encaisser dix points ou plus embrouille la prochaine série d\'un autre.',
  art: Q(1.5, 7, 7, 'G') + Q(8.5, 5, 9, 'B', 2) + Q(17.5, 7, 6, 'G') + big(13, 12.8, '7', '#fff', 8.5) + L('M5 20H19', 'K', 2.4),
  demo: [4.6, (c, t) => { const l = [4, 7, 2], i = Math.floor((t - .3) / .55); if (t > .3 && i < 3) { const u = (t - .3) % .55 / .55; text(c, String(l[i]), 50, 34, 42 * ease.back(clamp(u * 4, 0, 1)), T.ink, { w: 800 }); } else if (i >= 3 && t < 2.8) text(c, '?', 50, 34, 34, T.sub, { w: 800 }); if (t < 2.9) { ['12', '13', '15', '11'].forEach((s, j) => cell(c, 7 + j * 22, 70, 21, s, { col: t > 2.6 && j === 1 ? COL[2] : T.cell, ink: t > 2.6 && j === 1 ? '#fff' : T.ink, k: t > 2 ? 1 : .8 })); if (t > 2.1) tip(c, 39.5, 82, k01(t, 2.4, 2.6)); return; } const got = t > 3.9; text(c, '6', 50, got ? lerp(38, 8, k01(t, 3.9, 4.3)) : 38, 40 * pop(t, 2.9), COL[2], { w: 800 }); box(c, 16, 70, 68, 21, 6, got ? COL[2] : COL[3]); text(c, 'Encaisser', 50, 81, 11, got ? '#fff' : '#16181D', { w: 800 }); tip(c, 68, 84, k01(t, 3.6, 3.85)); }],
  client: g => new Eclair(g),
  bot(b) {
    let n = 0, i = 0, run = 0, at = 3.8, mess = 0, bold = 0; const think = () => { bold = 2 + Math.floor(b.rng() * (1.6 + b.level * 3)); }; think(); return {
      on(_, d) { if (d?.a) mess = 1; },
      tick(t) { if (t < at || !b.live()) return; const l = Math.min(7, 3 + run), miss = (.05 + l * .032 + mess * .12) * (1.45 - b.level); i++; mess = 0; at = t + 1.8 + l * .6 + lerp(2.4, .9, b.level) * (.6 + b.rng() * .8); if (b.rng() < miss) { run = 0; think(); b.cast({ p: 0 }); return; } run++; const p = POT[Math.min(8, run)]; if (run >= bold || t > ESECS - 9) { n += p; b.score(n); if (p >= 10) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } run = 0; at += .5; think(); b.cast({ p: 0 }); } else b.cast({ p }); },
    };
  },
};
class Eclair extends Choice {
  constructor(g) { super(g, eclairQ, { goal: 40, wait: 420, stun: 1100 }); this.pots = {}; this.mess = 0; }
  get pot() { return POT[Math.min(8, this.run_ ?? 0)]; }
  fresh() { this.run_ ??= 0; Object.assign(this.q, flashQ(this.q, this.run_)); this.dizzy = this.mess > 0; this.mess = 0; this.play(this.run_ ? 1500 : 500); }
  play(d) { this.t0 = now() + d; this.seen = -1; this.shut = true; }
  place() { super.place(); const b = this.box, lie = b.w > b.h * 1.15, h = lie ? 58 : 62; this.A.h -= h + 10; const w = Math.min(this.A.w - 12, 300); this.bank = { x: this.A.x + (this.A.w - w) / 2, y: this.A.y + this.A.h + 4, w, h }; }
  on(f, d) { if (d?.p !== undefined) { this.pots[f] = d.p; return; } if (!d?.a) return; const A = this.A; struck(this.g, f, { x: A.x + A.w / 2, y: A.y + A.h * .45 }, 'Tout s\'embrouille !'); if (now() < this.t0) this.dizzy = true; else this.mess = 1; }
  /** On peut encaisser tant que la série n'a pas démarré. */
  get can() { return this.pot > 0 && !this.won && now() < this.t0 && now() > this.stop; }
  down(p) { if (this.can && press([this.bank], p)) return this.cash(); super.down(p); }
  key(e) { if (e.key === ' ' && this.can) this.cash(); else super.key(e); }
  cash() { const g = this.g, v = this.pot, B = this.bank; this.n += v; g.score(this.n); g.gain(v, B.x + B.w / 2, B.y - 20, { size: 30 + Math.min(20, v) }); chord(2 + this.run_, Math.min(6, this.run_ + 1), .9); g.sfx('done', { vol: .6 }); g.buzz('heavy'); g.fx.burst(B.x + B.w / 2, B.y + B.h / 2, 3, 10 + v, 320, 9); if (v >= 10) shot(g, { x: B.x + B.w / 2, y: B.y }); this.run_ = 0; this.tell(); this.t = now(); this.fresh(); }
  tell() { this.g.cast({ p: this.pot }); }
  right() { if (this.won) return; const g = this.g; this.won = now(); this.run_++; g.note(2 + this.run_ * 2, { vol: .85 }); g.sfx('place', { vol: .5 }); g.buzz('heavy'); this.tell(); }
  fail() { const g = this.g, v = this.pot; if (v) { const B = this.bank; g.fx.text(B.x + B.w / 2, B.y - 14, `${v} de perdus`, { size: 24, color: COL[1], dur: 1.4 }); g.fx.fall(B.x + B.w / 2 - 20, B.y, 40, 3); } this.run_ = 0; this.tell(); this.miss = this.q.sum; this.again = true; }
  draw(c, dt, t) {
    if (this.again && now() > this.stop) { this.again = false; this.next(); } super.draw(c, dt, t); const L = this.lanes, g = this.g; if (L.h) g.ids.forEach((id, i) => { const p = id === g.id ? this.pot : this.pots[id]; if (p) text(c, '+' + p, g.W - 14, L.y + i * L.h + L.h / 2 + 1, 13, COL[SLOT[id]], { w: 800, al: 'right' }); });
    const B = this.bank, n = now(), v = this.pot, on = this.can, k = on ? clamp((this.t0 - n) / 1500, 0, 1) : 0; key(c, B, v ? `Encaisser ${v}` : 'Cagnotte vide', { col: on ? COL[3] : T.cell, ink: on ? '#16181D' : T.sub, size: 21, r: 16 }); if (on) box(c, B.x + 14, B.y + B.h - 12, (B.w - 28) * k, 4, 2, '#16181D');
  }
  ask(c, A, k, dt, n) {
    const l = this.q.l, u = (n - this.t0) / this.q.ms, i = Math.floor(u), x = A.x + A.w / 2, y = A.y + A.h * .44, s = Math.min(A.w * .46, A.h * .6, 170), wild = this.dizzy; if (this.g.t() < 0) { this.t0 = n + 300; return; } if (this.pilot && this.g.live() && !this.shut && !this.busy && n > this.t0 + l.length * this.q.ms + 500) this.pick(this.q.k); if (this.pilot && this.can && this.run_ > 4 && n > this.t0 - 700) { this.cash(); return; }
    if (this.again) text(c, String(this.miss), x, y, s * .8, COL[1], { w: 800 }); else if (i >= 0 && i < l.length) { if (i !== this.seen) { this.seen = i; this.g.sfx('tick', { rate: l[i] < 0 ? .6 : .9 + i * .08 }); this.g.buzz('tick'); } const f = u - i, v = l[i]; c.save(); c.globalAlpha = f > .82 ? (1 - f) / .18 : 1; c.translate(x + (wild ? Math.sin(i * 2.4 + 1) * A.w * .28 : (i % 2 ? 1 : -1) * s * .12), y + (wild ? Math.cos(i * 1.9) * A.h * .16 : 0)); if (wild) c.rotate(Math.sin(i * 1.7 + 2) * 1.2 + f * (i % 2 ? .9 : -.9)); text(c, v < 0 ? '\u2212' + -v : String(v), 0, 0, s * ease.back(clamp(f * 6, 0, 1)) * (wild ? .75 : 1), v < 0 ? COL[1] : T.ink, { w: 800 }); if (wild && [6, 9].includes(Math.abs(v))) { box(c, -s * .2 + (v < 0 ? s * .18 : 0), s * .33, s * .4, s * .07, s * .035, v < 0 ? COL[1] : T.ink); } c.restore(); } else if (i >= l.length) { this.shut = false; text(c, this.won ? String(this.q.sum) : '?', x, y, s * .8, this.won ? COL[2] : T.sub, { w: 800 }); } else if (this.pot) text(c, `${l.length} nombres`, x, y, Math.min(30, A.w * .09), T.sub, { w: 700 });
    if (!this.again) l.forEach((v, j) => dot(c, x + (j - (l.length - 1) / 2) * 20, y + s * .62, 5, j <= i ? v < 0 ? COL[1] : T.ink : T.line));
  }
}

/* ---------- Quelle heure ---------- */
const HN = ['minuit', 'une heure', 'deux heures', 'trois heures', 'quatre heures', 'cinq heures', 'six heures', 'sept heures', 'huit heures', 'neuf heures', 'dix heures', 'onze heures', 'midi'];
const MN = { 0: '', 5: ' cinq', 10: ' dix', 15: ' et quart', 20: ' vingt', 25: ' vingt-cinq', 30: ' et demie', 35: ' moins vingt-cinq', 40: ' moins vingt', 45: ' moins le quart', 50: ' moins dix', 55: ' moins cinq' };
const said = m => { const h = Math.floor(m / 60) % 12 || 12, x = m % 60, H = x > 30 ? h % 12 + 1 : h, s = HN[H] + MN[x]; return (s[0].toUpperCase() + s.slice(1)).replace('Midi et demie', 'Midi et demi'); };
const heureQ = (r, i) => { const step = i < 3 ? 30 : i < 8 ? 15 : 5, m = step * r.int(720 / step), s = new Set([m]); const tricks = [m => (m % 60) * 12 + Math.round(m / 60) * 5 % 60, m => m + 60, m => m + 30, m => m - 60, m => 720 - m, m => m + step, m => m - step]; while (s.size < 4) { const v = ((r.pick(tricks)(m) % 720) + 720) % 720; s.add(v - v % step); } const o = r.shuffle([...s]); return { o, k: o.indexOf(m), m, plus: i % 2 ? 0 : 1 }; };
export const clock = (c, x, y, r, m, col = T.panel, ink = T.ink) => { dot(c, x, y + r * .06, r, 'rgba(0,0,0,.12)'); dot(c, x, y, r, col); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, k = i % 3 ? .9 : .84; c.strokeStyle = ink; c.lineWidth = r * (i % 3 ? .035 : .07); c.lineCap = 'round'; c.beginPath(); c.moveTo(x + Math.sin(a) * r * k, y - Math.cos(a) * r * k); c.lineTo(x + Math.sin(a) * r * .92, y - Math.cos(a) * r * .92); c.stroke(); } const h = m / 720 * Math.PI * 2, n = m % 60 / 60 * Math.PI * 2; line(c, ink, r * .13, [x, y], [x + Math.sin(h) * r * .48, y - Math.cos(h) * r * .48]); line(c, COL[1], r * .08, [x, y], [x + Math.sin(n) * r * .74, y - Math.cos(n) * r * .74]); dot(c, x, y, r * .1, ink); };
export const heure = {
  id: 'heure', name: 'Quelle heure', cat: 'calcul', rule: 'Touche la pendule qui donne l\'heure demandée.', secs: 60,
  how: 'Une heure écrite en toutes lettres, quatre pendules. Touche la bonne. On commence aux demi-heures, on finit à cinq minutes près, et les pendules sont de plus en plus sournoises.',
  art: O(12, 12, 10.5, 'G') + L('M12 12V5.500', 'R', 2.4) + L('M12 12L16.500 14.500', 'K', 3),
  demo: [3.6, (c, t) => { const s = t < 1.8 ? 0 : 1, M = [[465, 555, 225, 495], [180, 30, 195, 360]][s], k = [2, 1][s]; text(c, ['Quatre heures', 'Midi et demi'][s], 50, 11, 11.5, T.ink, { w: 800 }); if (!s) text(c, 'moins le quart', 50, 22, 8.5, T.sub, { w: 700 }); const u = t - s * 1.8; M.forEach((m, i) => clock(c, 27 + i % 2 * 46, 44 + (i >> 1) * 37, 16 * pop(u, i * .06), m, i === k && u > 1.3 ? COL[3] : T.cell, i === k && u > 1.3 ? '#16181D' : T.ink)); tip(c, 27 + k % 2 * 46, 44 + (k >> 1) * 37, k01(u, 1, 1.25)); }],
  client: g => new Heure(g), bot: paced(2.2, 5, 2.1, { miss: .16 }),
};
class Heure extends Choice {
  constructor(g) { super(g, heureQ, { goal: 20, wait: 340, stun: 1300 }); this.tall = .3; }
  ask(c, A, k) { const s = said(this.q.m).split(/ (?=et |moins |cinq$|dix$|vingt)/), y = A.y + A.h * .5, z = Math.min(A.w * .085, A.h * .34, 34); text(c, s[0], A.x + A.w / 2, y - (s[1] ? z * .55 : 0), z * (.8 + .2 * k), T.ink, { w: 800 }); if (s[1]) text(c, s.slice(1).join(' '), A.x + A.w / 2, y + z * .65, z * .8 * (.8 + .2 * k), T.sub, { w: 700 }); }
  paint(c, b, dt, n, k) { this.ask(c, this.A, k); this.but.forEach((o, i) => { const ok = this.won && i === this.q.k, no = n < this.stop && this.no === i, r = Math.min(o.w, o.h) * .48 * born(this.t + i * 45, 240) * (1 - .06 * (1 - since(o.t, 140))); clock(c, o.x + o.w / 2, o.y + o.h / 2, r, this.q.o[i], ok ? COL[2] : no ? COL[1] : T.panel, ok || no ? '#fff' : T.ink); }); }
}

/* ---------- Pyramide ----------
 * Chaque brique vaut la somme des deux du dessous. */
const pyramideQ = (r, i) => {
  const n = i < 3 ? 3 : i < 9 ? 4 : 5, R = [Array.from({ length: n }, () => 1 + r.int(i < 6 ? 6 : 9))]; while (R.at(-1).length > 1) { const u = R.at(-1); R.push(u.slice(1).map((v, j) => v + u[j])); }
  const l = []; R.forEach((row, y) => row.forEach((v, x) => l.push({ x: x + y / 2, y: n - 1 - y, v, a: x, b: y, hid: true }))); const known = new Set(), id = e => e.b * 9 + e.a, at = (a, b) => l.find(e => e.a === a && e.b === b);
  const solve = () => { const k = new Set(known); for (let go = true; go;) { go = false; for (const e of l) { if (e.b === 0) continue; const p = [e, at(e.a, e.b - 1), at(e.a + 1, e.b - 1)], u = p.filter(x => !k.has(id(x))); if (u.length === 1) { k.add(id(u[0])); go = true; } } } return k.size === l.length; };
  for (const e of r.shuffle([...l])) { if (solve()) break; known.add(id(e)); } for (const e of l) if (known.has(id(e))) { known.delete(id(e)); if (!solve()) known.add(id(e)); } for (const e of l) e.hid = !known.has(id(e)); return { nx: n, ny: n, l: l.sort((a, b) => b.y - a.y || a.x - b.x), d: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0], v: n - 2 };
};
const pyraSee = filled(pyramideQ);
export const pyramide = {
  mini: pyraSee.mini, peek: pyraSee.peek, id: 'pyramide', name: 'Pyramide', cat: 'calcul', rule: 'Chaque brique vaut la somme des deux du dessous.', secs: 90,
  how: 'Remplis les briques vides : chacune vaut la somme des deux qui la portent. Tape les chiffres, la brique suivante s\'ouvre toute seule, ou touche celle que tu préfères. Les pyramides grandissent et rapportent plus.',
  art: Q(8.200, 1.5, 7.2, 'O') + Q(4.4, 9, 7.2, 'B') + Q(12.2, 9, 7.2, 'B') + Q(.6, 16.500, 7.2, 'G') + Q(8.4, 16.5, 7.2, 'G') + Q(16.2, 16.500, 7.2, 'G'),
  demo: [3.4, (c, t) => { const l = [[0, 2, 3], [1, 2, 4], [2, 2, 2], [.5, 1, 7, .9], [1.5, 1, 6, 1.6], [1, 0, 13, 2.3]]; l.forEach(([x, y, v, a]) => { const X = 8 + x * 28, Y = 8 + y * 28; if (a === undefined) cell(c, X, Y, 28, v); else if (t < a) { box(c, X + 1.5, Y + 1.5, 25, 25, 5, T.line); box(c, X + 4, Y + 4, 20, 20, 3.5, T.panel); } else gem(c, X, Y, 28, v, 2, pop(t, a, .2)); }); }],
  client: g => new Pyramide(g), bot: paced(7, 13, 5.5, { miss: .06, show: pyraSee.show, v: i => i < 3 ? 1 : i < 9 ? 2 : 3 }),
};
class Pyramide extends Fill { constructor(g) { super(g, pyramideQ, { goal: 14, wait: 520 }); } }

/* ---------- Petit sudoku ---------- */
const sudokuQ = (r, i) => {
  const n = i < 3 ? 4 : 6, h = 2, w = n / h, base = (y, x) => (w * (y % h) + (y / h | 0) + x) % n, mixed = (k, size) => { const G = r.shuffle([...Array(n / size).keys()]); return G.flatMap(g => r.shuffle([...Array(size).keys()]).map(v => g * size + v)); }, Y = mixed(n, h), X = mixed(n, w), D = r.shuffle([...Array(n).keys()].map(v => v + 1)), a = Y.flatMap(y => X.map(x => D[base(y, x)])), hid = new Set();
  const count = () => { const b = a.map((v, j) => hid.has(j) ? 0 : v); let c = 0; const go = () => { if (c > 1) return; let best = -1, opt = null; for (let j = 0; j < n * n; j++) if (!b[j]) { const y = j / n | 0, x = j % n, o = []; for (let v = 1; v <= n; v++) { let ok = true; for (let k = 0; k < n && ok; k++) if (b[y * n + k] === v || b[k * n + x] === v || b[((y / h | 0) * h + (k / w | 0)) * n + (x / w | 0) * w + k % w] === v) ok = false; if (ok) o.push(v); } if (!opt || o.length < opt.length) { best = j; opt = o; } } if (best < 0) { c++; return; } for (const v of opt) { b[best] = v; go(); b[best] = 0; } }; go(); return c; };
  const want = n === 4 ? 7 + i : 12 + Math.min(8, (i - 3) * 2); for (const j of r.shuffle([...Array(n * n).keys()])) { if (hid.size >= want) break; hid.add(j); if (count() !== 1) hid.delete(j); }
  return { nx: n, ny: n, w, h, l: a.map((v, j) => ({ x: j % n, y: j / n | 0, v, hid: hid.has(j) })), d: Array.from({ length: n }, (_, v) => v + 1), v: n === 4 ? 2 : 4 };
};
const sudoSee = filled(sudokuQ);
export const sudoku = {
  mini: sudoSee.mini, peek: sudoSee.peek, id: 'sudoku', name: 'Petit sudoku', cat: 'calcul', rule: 'Chaque chiffre une seule fois par ligne, par colonne et par cadre.', secs: 120,
  how: 'De petites grilles de quatre, puis de six. Chaque ligne, chaque colonne et chaque cadre contient tous les chiffres, une seule fois. Touche une case, puis un chiffre : une erreur t\'arrête un instant.',
  art: Q(1.5, 1.5, 9.8, 'B', 2) + Q(12.700, 1.5, 9.8, 'G', 2) + Q(1.5, 12.7, 9.8, 'G', 2) + Q(12.7, 12.700, 9.8, 'Y', 2) + big(6.4, 9.6, '1', '#fff', 8.5) + big(17.6, 20.800, '4', 'K', 8.5),
  demo: [3.6, (c, t) => { const A = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1], X = { 1: .7, 6: 1.3, 8: 1.9, 15: 2.5 }; for (let i = 0; i < 16; i++) { const x = 5 + i % 4 * 22 + (i % 4 > 1 ? 2 : 0), y = 5 + (i / 4 | 0) * 22 + (i > 7 ? 2 : 0), a = X[i]; if (a === undefined) cell(c, x, y, 22, A[i]); else if (t < a) { box(c, x + 1.5, y + 1.5, 19, 19, 4, T.line); box(c, x + 3.5, y + 3.5, 15, 15, 3, T.panel); } else gem(c, x, y, 22, A[i], 2, pop(t, a, .2)); } }],
  client: g => new Sudoku(g), bot: paced(13, 26, 11, { miss: .05, show: sudoSee.show, v: i => i < 3 ? 2 : 4 }),
};
class Sudoku extends Fill {
  constructor(g) { super(g, sudokuQ, { goal: 14, wait: 650 }); }
  under(c) { const { x, y, q } = this.G, { w, h, nx } = this.q; for (let j = 0; j < nx / h; j++) for (let i = 0; i < nx / w; i++) box(c, x + i * w * q - 1, y + j * h * q - 1, w * q - 1, h * q - 1, q * .2, (i + j) % 2 ? T.line : T.panel); }
}

/* ---------- Multiples ----------
 * Des bulles montent sur tous les écrans à la fois : touche celles qui suivent la règle, avant les autres. */
const RULES = [['Les pairs', v => v % 2 === 0], ['Les multiples de 3', v => v % 3 === 0], ['Les impairs', v => v % 2 === 1], ['Les multiples de 5', v => v % 5 === 0], ['Plus que 50', v => v > 50], ['Les multiples de 4', v => v % 4 === 0], ['Ceux qui ont un 7', v => String(v).includes('7')], ['Les multiples de 7', v => v % 7 === 0], ['Deux chiffres pareils', v => v % 11 === 0 && v > 9], ['Moins que 30', v => v < 30], ['Les multiples de 9', v => v % 9 === 0]];
const TOUR = 12, field = (seed, n) => { const r = rng(mix(seed, 3300)), easy = sac(seed, [0, 2, 4, 9, 1, 3], 1)[0], first = [easy, ...r.shuffle(RULES.map((_, i) => i).filter(i => i !== easy))].slice(0, 7), l = []; let t = .2; for (let i = 0; t < 7 * TOUR - 3; i++) { const k = Math.min(6, t / TOUR | 0), f = RULES[first[k]][1]; let v; const want = r() < .46; do v = 1 + r.int(99); while (f(v) !== want); l.push({ i, k, v, ok: want, t, x: .1 + r() * .8, d: 5.6 - t * .02 + r() * 1.2, s: r() * 6 }); t += (.62 - t * .0022) * (n > 3 ? .8 : 1) * (.6 + r() * .8); if ((t / TOUR | 0) > k) t = (k + 1) * TOUR + .9; } return { l, first }; };
export const multiples = {
  id: 'multiples', name: 'Multiples', cat: 'calcul', rule: 'Une règle, des bulles qui montent. Touche les bonnes avant les autres.', secs: 82, referee: true, trio: true,
  how: 'Les mêmes bulles montent sur tous les écrans. Les pairs, les multiples de trois, ceux qui ont un sept : la règle change toutes les douze secondes. Une bonne bulle est à celui qui la touche le premier, une mauvaise coûte un point.',
  art: O(7, 15, 5.8, 'B') + O(17.5, 8, 5.5, 'Y') + O(17, 19.5, 3.3, 'R') + big(7, 18.2, '6', '#fff', 9),
  demo: [3.6, (c, t) => { text(c, 'Les pairs', 50, 10, 12, T.ink, { w: 800 }); [[20, 8, 0, 1.3], [50, 13, .2, 0], [78, 26, -.3, 2.2], [36, 7, -1, 0]].forEach(([x, v, d, hit], i) => { const y = 100 - (t - d) * 26; if (y < 22) return; if (hit && t > hit) { const k = k01(t, hit, hit + .25); if (k < 1) { c.globalAlpha = 1 - k; bubble(c, x, 100 - (hit - d) * 26, 12 * (1 + k * .5), v, 2); c.globalAlpha = 1; } return; } bubble(c, x, y, 12, v); if (hit && t > hit - .5) tip(c, x, y, k01(t, hit - .3, hit - .05)); }); }],
  server(s) {
    const { l } = field(s.seed, s.ids.length), done = new Set(); return { on(id, d) { const e = l[d.i], t = s.t(); if (!e || done.has(d.i) || t < e.t || t > e.t + e.d + .5) return; if (e.ok) { done.add(d.i); s.add(id, 1); s.all({ w: id, i: d.i }); } else { s.add(id, -1); s.to(id, { no: d.i }); } } };
  },
  client: g => new Multiples(g),
  bot(b) { const { l } = field(b.seed, b.ids.length), done = new Set(), q = l.filter(e => e.ok || b.rng() < .05 * (1.2 - b.level)).map(e => ({ i: e.i, at: e.t + (2.6 - b.level * 1.6) * (.45 + b.rng() * 1.1) + .35 })).filter(() => b.rng() < .55 + b.level * .4).sort((a, c) => a.at - c.at); let free = 0; return { on(_, d) { if (d.w !== undefined) done.add(d.i); }, tick(t) { while (q.length && done.has(q[0].i)) q.shift(); if (!q.length || t < q[0].at || t < free || !b.live()) return; b.send({ i: q.shift().i }); free = t + .7 - b.level * .3; } }; },
};
const bubble = (c, x, y, r, v, col) => { dot(c, x, y, r, col ? COL[col] : T.panel); c.strokeStyle = col ? COL[col] : T.line; c.lineWidth = Math.max(1.4, r * .07); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); text(c, String(v), x, y + r * .06, r * .86, col ? inkOn(col) : T.ink, { w: 800 }); };
class Multiples {
  constructor(g) { this.g = g; Object.assign(this, field(g.seed, g.ids.length)); this.gone = new Map(); this.no = new Map(); this.k = -1; this.stop = 0; }
  layout() { const A = this.g.area, lie = !!this.g.bar; this.A = { x: A.x + 6, y: A.y + 62, w: A.w - 12, h: A.h - 62 }; this.r = clamp(Math.min(this.A.w * .098, this.A.h * .11), 27, 46); }
  spot(e, t) { const A = this.A, k = (t - e.t) / e.d, r = this.r; return { x: A.x + r + e.x * (A.w - 2 * r) + Math.sin(t * 1.4 + e.s) * r * .3, y: A.y + A.h + r - k * (A.h + 2 * r), k }; }
  on(_, d) { const g = this.g; if (d.no !== undefined) { const p = this.spot(this.l[d.no], g.t()); g.gain(-1, p.x, p.y, { color: COL[1], size: 30 }); return; } if (d.w === undefined || this.gone.has(d.i)) return; const e = this.l[d.i], p = this.spot(e, g.t()); this.gone.set(d.i, { ...p, w: d.w, t: now(), v: e.v }); g.fx.burst(p.x, p.y, SLOT[d.w], 9, 230, this.r * .26); if (d.w === g.id) { this.run = (this.run ?? 0) + 1; g.note(Math.min(14, this.run + 1)); g.sfx('pop', { vol: .6 }); g.buzz('heavy'); } else g.sfx('pop', { vol: .25, rate: .8 }); }
  down(p) {
    const g = this.g, t = g.t(); if (now() < this.stop) return; let b = null, d = this.r * 1.35; for (const e of this.l) { if (e.t > t || e.t + e.d < t || this.gone.has(e.i) || this.no.has(e.i)) continue; const s = this.spot(e, t), D = Math.hypot(s.x - p.x, s.y - p.y); if (D < d) { d = D; b = e; } } if (!b) return;
    g.send({ i: b.i }); if (b.ok) { b.mine = now(); g.sfx('tap', { rate: 1.4 }); g.buzz('click'); } else { this.no.set(b.i, now()); this.run = 0; this.stop = now() + 500; g.sfx('bad'); g.buzz('twice'); g.fx.shake(7); }
  }
  draw(c, dt) {
    const g = this.g, t = Math.max(0, g.t()), n = now(), A = this.A, k = Math.min(6, t / TOUR | 0); if (k !== this.k) { this.k = k; this.kt = n; if (t > 1) { g.sfx('warn', { vol: .7 }); g.buzz('click'); } } const u = born(this.kt, 300);
    c.save(); c.beginPath(); c.rect(0, A.y - 4, g.W, g.H); c.clip(); for (const e of this.l) { if (e.t > t || this.gone.has(e.i)) continue; if (e.t + e.d < t) continue; const s = this.spot(e, t), no = this.no.get(e.i); bubble(c, s.x, s.y, this.r * (e.mine ? .9 : 1), e.v, no ? 1 : 0); }
    for (const [i, e] of this.gone) { const f = (n - e.t) / 300; if (f >= 1) continue; c.globalAlpha = 1 - f; bubble(c, e.x, e.y, this.r * (1 + f * .4), e.v, SLOT[e.w]); c.globalAlpha = 1; } c.restore();
    sign(c, A.x + A.w / 2, A.y - 34, RULES[this.first[k]][0], 0, u, 48); const w = 150 * (1 - t % TOUR / TOUR); box(c, A.x + A.w / 2 - w / 2, A.y - 5, w, 4, 2, w < 30 ? COL[1] : T.sub);
  }
}

/* ---------- Devine ----------
 * Un nombre secret, le même pour tous. Chaque essai dit plus ou moins, à tout le monde. */
export const devine = {
  id: 'devine', name: 'Devine', cat: 'calcul', rule: 'Un nombre secret. Chaque essai resserre l\'étau pour tout le monde.', secs: 100, referee: true, trio: true,
  how: 'Un nombre se cache entre un et cent. Glisse le doigt sur la règle et lâche pour proposer. Trop grand, trop petit : la réponse se voit sur tous les écrans, et la règle se resserre. Il faut attendre un peu entre deux essais, alors ne donne pas la solution au voisin.',
  art: big(12, 17.5, '?', 'K', 18) + Q(1, 9.5, 5, 'B') + Q(18, 9.500, 5, 'R'),
  demo: [4, (c, t) => { const S = [[0, 1, 100, 60, 1], [1.2, 1, 60, 24, 2], [2.4, 24, 60, 42, 1]], i = t < 1.2 ? 0 : t < 2.4 ? 1 : 2, [a, lo, hi, v, w] = S[i], u = t - a; box(c, 8, 60, 84, 7, 3.5, T.cell); text(c, String(lo), 12, 80, 10, T.sub, { w: 700 }); text(c, String(hi), 88, 80, 10, T.sub, { w: 700 }); const x = 8 + 84 * (v - lo) / (hi - lo); block(c, x - 8, 55, 16, w, pop(u, .15)); if (u > .3) { text(c, i === 2 && u > .7 ? '42' : String(v), 50, 30, 30, i === 2 && u > .7 ? COL[1] : T.ink, { w: 800 }); if (u > .6 && i < 2) line(c, T.sub, 3, ...(i ? [[74, 35], [80, 25], [86, 35]] : [[74, 25], [80, 35], [86, 25]])); } }],
  server(s) {
    let v, lo, hi, k = -1, open = false; const ask = () => { k++; lo = 1; hi = 100; v = 2 + s.rng.int(98); open = true; s.all({ k }); }, last = {};
    return { tick() { if (k < 0) ask(); }, on(id, d) { const t = s.t(); if (!open || d.k !== k || t < (last[id] ?? -9) + 1.2 || !(d.v >= lo && d.v <= hi)) return; last[id] = t; const n = Math.round(d.v); if (n === v) { open = false; s.add(id, 1); s.all({ k, w: id, v }); s.after(1.7, ask); return; } if (n < v) lo = Math.max(lo, n + 1); else hi = Math.min(hi, n - 1); s.all({ k, f: id, v: n, lo, hi, up: n < v }); } };
  },
  client: g => new Devine(g),
  bot(b) { let k = -1, lo = 1, hi = 100, at = 1e9, last = -9; const plan = () => { at = Math.max(Math.max(0, b.t()), last + 1.25) + (2.6 - b.level * 1.8) * (.35 + b.rng() * 1.1); }; return { on(_, d) { if (d.w !== undefined) { at = 1e9; return; } if (d.lo !== undefined) { lo = d.lo; hi = d.hi; return; } if (d.k !== undefined && d.v === undefined) { k = d.k; lo = 1; hi = 100; plan(); } }, tick(t) { if (t < at || !b.live()) return; last = t; const w = hi - lo, m = w < 4 ? lo + b.rng.int(w + 1) : Math.round(lerp(lo, hi, .5 + (b.rng() - .5) * (1.1 - b.level * .6))); b.send({ k, v: clamp(m, lo, hi) }); plan(); } }; },
};
class Devine {
  constructor(g) { this.g = g; this.k = -1; this.lo = this.a = 1; this.hi = this.z = 100; this.log = []; this.next = 0; }
  layout() { const A = this.g.area, w = Math.min(A.w - 56, 620); this.R = { x: A.x + (A.w - w) / 2, w, y: A.y + A.h * (this.g.bar ? .7 : .66) }; this.S = { x: A.x + A.w / 2, y: A.y + A.h * (this.g.bar ? .3 : .3), s: Math.min(A.h * .3, A.w * .4, 150) }; }
  on(_, d) {
    const g = this.g, n = now(); if (d.w !== undefined) { this.won = d; this.wt = n; this.log.push({ id: d.w, v: d.v, t: n, ok: 1 }); if (d.w === g.id) { chord(4, 4, .9); g.buzz('heavy'); g.gain(1, this.S.x, this.S.y - this.S.s * .5, { size: 44 }); } else g.sfx('steal', { vol: .6 }); g.fx.burst(this.S.x, this.S.y, SLOT[d.w], 24, 340, 12); g.fx.shake(8); return; }
    if (d.f !== undefined) { this.lo = d.lo; this.hi = d.hi; this.log.push({ id: d.f, v: d.v, t: n, up: d.up }); this.say = this.log.at(-1); g.sfx(d.f === g.id ? 'place' : 'tap', { vol: d.f === g.id ? .8 : .5, rate: d.up ? 1.25 : .8 }); if (d.f === g.id) g.buzz('click'); if (this.v !== null && this.v !== undefined) this.v = clamp(this.v, this.lo, this.hi); return; }
    if (d.k !== undefined) { this.k = d.k; this.won = null; this.lo = 1; this.hi = 100; this.log = []; this.say = null; this.next = 0; this.v = null; this.t = n; g.sfx('swish', { vol: .5 }); }
  }
  val(p) { const R = this.R; return Math.round(clamp(lerp(this.a, this.z, (p.x - R.x) / R.w), this.lo, this.hi)); }
  down(p) { if (this.won || p.y < this.R.y - 110) return; this.id = p.id; this.v = this.val(p); this.g.buzz('tick'); }
  move(p) { if (this.id !== p.id) return; const v = this.val(p); if (v !== this.v) { this.v = v; this.g.sfx('tick', { vol: .25, rate: .8 + (v - this.lo) / (this.hi - this.lo + 1) * .7 }); this.g.buzz('tick'); } }
  up(p) { if (this.id !== p.id) return; this.id = null; this.shoot(); }
  cancel() { this.id = null; this.v = null; }
  key(e) { const v = this.v ?? Math.round((this.lo + this.hi) / 2); if (e.key === 'ArrowLeft') this.v = clamp(v - 1, this.lo, this.hi); if (e.key === 'ArrowRight') this.v = clamp(v + 1, this.lo, this.hi); if (e.key === 'Enter') this.shoot(); }
  shoot() { if (this.v == null || this.won) return; const n = now(); if (n < this.next) { this.g.sfx('bad', { vol: .4 }); this.v = null; return; } this.next = n + 1500; this.g.send({ k: this.k, v: this.v }); this.v = null; }
  draw(c, dt) {
    const { g, R, S } = this, n = now(), e = Math.min(1, dt * 9); this.a = lerp(this.a, Math.max(1, this.lo - (this.hi - this.lo) * .04), e); this.z = lerp(this.z, Math.min(100, this.hi + (this.hi - this.lo) * .04), e); const X = v => R.x + (v - this.a) / (this.z - this.a || 1) * R.w;
    const big = this.won ? this.won.v : this.v ?? '?', f = this.say; text(c, String(big), S.x, S.y, S.s * (this.won ? .9 + .1 * born(this.wt) : .9), this.won ? COL[SLOT[this.won.w]] : this.v != null ? T.ink : T.sub, { w: 800 });
    if (f && !this.won && n - f.t < 1900) { const y = S.y + S.s * .72, k = born(f.t, 220); c.globalAlpha = clamp((1900 - (n - f.t)) / 300, 0, 1); block(c, S.x - 74, y - 13, 26, SLOT[f.id]); text(c, `${f.v}`, S.x - 24, y + 1, 24 * k, T.ink, { w: 800 }); text(c, f.up ? 'trop petit' : 'trop grand', S.x + 44, y + 1, 16, T.sub, { w: 600 }); c.globalAlpha = 1; }
    box(c, R.x - 8, R.y - 8, R.w + 16, 16, 8, T.cell); const lo = X(this.lo), hi = X(this.hi); box(c, lo - 6, R.y - 8, hi - lo + 12, 16, 8, T.line); text(c, String(this.lo), lo, R.y + 32, 20, T.ink, { w: 800 }); if (this.hi > this.lo) text(c, String(this.hi), Math.max(hi, lo + 34), R.y + 32, 20, T.ink, { w: 800 });
    for (const m of this.log) { const x = X(m.v); if (x < R.x - 30 || x > R.x + R.w + 30) continue; const k = born(m.t, 240); block(c, x - 11, R.y - 11, 22, SLOT[m.id], k, m.ok ? 1 : .55); }
    if (this.v != null && !this.won) { const x = X(this.v); block(c, x - 17, R.y - 17, 34, SLOT[g.id]); text(c, String(this.v), x, R.y - 36, 24, T.ink, { w: 800 }); }
    const w = clamp((this.next - n) / 1500, 0, 1); if (w > 0) box(c, S.x - 70 * w, R.y + 56, 140 * w, 6, 3, COL[SLOT[g.id]]); else if (this.k === 0 && !this.log.length && g.live()) text(c, 'Glisse sur la règle, lâche pour proposer', S.x, R.y + 62, 15, T.sub, { max: g.W - 20 });
  }
}
