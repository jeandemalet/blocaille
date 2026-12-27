import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { k01, pop, tip } from '../core/mini.js';
import { Choice, paced, key, press, cell, gem, box, dot, line, now, since, born, inkOn } from '../core/kit.js';
import { big, sign } from './calcul.js';
import { Rush, shot, struck } from './coups.js';
export { pyramide, sudoku } from './chantier.js';
export { heure } from './heure.js';
export { devine } from './devine.js';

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

/* ---------- Multiples ----------
 * Des bulles montent sur tous les écrans à la fois : touche celles qui suivent la règle, avant les autres. */
const RULES = [['Les pairs', v => v % 2 === 0], ['Les multiples de 3', v => v % 3 === 0], ['Les impairs', v => v % 2 === 1], ['Les multiples de 5', v => v % 5 === 0], ['Plus que 50', v => v > 50], ['Les multiples de 4', v => v % 4 === 0], ['Ceux qui ont un 7', v => String(v).includes('7')], ['Les multiples de 7', v => v % 7 === 0], ['Deux chiffres pareils', v => v % 11 === 0 && v > 9], ['Moins que 30', v => v < 30], ['Les multiples de 9', v => v % 9 === 0], ['Les multiples de 6', v => v % 6 === 0], ['Entre 40 et 60', v => v > 40 && v < 60], ['Premier chiffre plus grand', v => v > 9 && (v / 10 | 0) > v % 10], ['Deux chiffres qui se suivent', v => v > 9 && Math.abs((v / 10 | 0) - v % 10) === 1], ['Les deux chiffres font 10', v => v > 9 && (v / 10 | 0) + v % 10 === 10], ['Un nombre fois lui-même', v => Number.isInteger(Math.sqrt(v))], ['Ceux qui ont un 3', v => String(v).includes('3')], ['Pairs et plus que 50', v => v > 50 && v % 2 === 0]], MSECS = 82;
/** Une bulle peut cacher son nombre derrière un petit calcul. */
const dress = (r, v) => { const l = [2, 3, 4, 5, 6, 7, 8, 9].filter(d => v % d === 0 && v / d > 1 && v / d < 11); if (l.length && r() < .75) { const d = r.pick(l); return `${d}×${v / d}`; } const a = 1 + r.int(9); return v > a + 2 && r() < .6 ? `${v - a}+${a}` : `${v + a}−${a}`; };
const TOUR = 12, field = (seed, n) => { const r = rng(mix(seed, 3300)), easy = sac(seed, [0, 2, 4, 9, 1, 3], 1)[0], first = [easy, ...r.shuffle(RULES.map((_, i) => i).filter(i => i !== easy))].slice(0, 7), l = []; let t = .2, px = .5; for (let i = 0; t < 7 * TOUR - 3; i++) { const k = Math.min(6, t / TOUR | 0), f = RULES[first[k]][1]; let v; const want = r() < .46; do v = 1 + r.int(99); while (f(v) !== want); let x, y = 0; do x = .06 + r() * .88; while (Math.abs(x - px) < .26 && y++ < 20); px = x; const z = r(), q = r(), e = { p: 1, say: String(v) }; if (k > 1 && z < .2) { e.say = dress(r, v); e.p = 2; } else if (q < .09) { e.kind = 'gold'; e.p = 3; } else if (want && k > 0 && q > .95 && n > 1) e.kind = 'ink'; l.push({ ...e, i, k, v, ok: want, t, x: px, d: 5.6 - t * .02 + r() * 1.2, s: r() * 6 }); t += (.62 - t * .0022) * (n > 3 ? .8 : 1) * (.6 + r() * .8); if ((t / TOUR | 0) > k) t = (k + 1) * TOUR + .9; } return { l, first }; };
export const multiples = {
  id: 'multiples', name: 'Multiples', cat: 'calcul', rule: 'Une règle, des bulles qui montent. Touche les bonnes avant les autres.', secs: MSECS, referee: true, trio: true,
  how: 'Les mêmes bulles montent sur tous les écrans. Les pairs, les multiples de trois, ceux qui ont un sept : la règle change toutes les douze secondes. Une bonne bulle est à celui qui la touche le premier, une mauvaise coûte un point. Les dorées valent trois points, celles qui cachent un petit calcul en valent deux. Crève une bulle d\'encre et les autres ne voient plus rien un instant. La dernière règle compte double.',
  art: O(7, 15, 5.8, 'B') + O(17.5, 8, 5.5, 'Y') + O(17, 19.5, 3.3, 'R') + big(7, 18.2, '6', '#fff', 9),
  demo: [3.6, (c, t) => { text(c, 'Les pairs', 50, 10, 12, T.ink, { w: 800 }); [[20, 8, 0, 1.3], [50, 13, .2, 0], [78, '3×4', -.3, 2.2], [36, 7, -1, 0]].forEach(([x, v, d, hit], i) => { const y = 100 - (t - d) * 26; if (y < 22) return; if (hit && t > hit) { const k = k01(t, hit, hit + .25); if (k < 1) { c.globalAlpha = 1 - k; bubble(c, x, 100 - (hit - d) * 26, 12 * (1 + k * .5), v, 2); c.globalAlpha = 1; } return; } bubble(c, x, y, 12, v); if (hit && t > hit - .5) tip(c, x, y, k01(t, hit - .3, hit - .05)); }); }],
  server(s) {
    const { l } = field(s.seed, s.ids.length), done = new Set(); return { on(id, d) { const e = l[d.i], t = s.t(); if (!e || done.has(d.i) || t < e.t || t > e.t + e.d + .5) return; if (e.ok) { const p = e.p * (e.k > 5 ? 2 : 1); done.add(d.i); s.add(id, p); s.all({ w: id, i: d.i, p }); } else { s.add(id, -1); s.to(id, { no: d.i }); } } };
  },
  client: g => new Multiples(g),
  bot(b) { const { l } = field(b.seed, b.ids.length), done = new Set(), q = l.filter(e => e.ok || b.rng() < .05 * (1.2 - b.level)).map(e => ({ i: e.i, at: e.t + (2.6 - b.level * 1.6) * (.45 + b.rng() * 1.1) + .35 })).filter(() => b.rng() < .55 + b.level * .4).sort((a, c) => a.at - c.at); let free = 0, blind = 0; return { on(_, d) { if (d.w !== undefined) { done.add(d.i); if (l[d.i].kind === 'ink' && d.w !== b.id) blind = 1; } }, tick(t) { if (blind) { blind = 0; free = Math.max(free, t + 2.2); } while (q.length && done.has(q[0].i)) q.shift(); if (!q.length || t < q[0].at || t < free || !b.live()) return; b.send({ i: q.shift().i }); free = t + .7 - b.level * .3; } }; },
};
const bubble = (c, x, y, r, v, col, dark) => { v = String(v); if (dark) { dot(c, x, y, r, T.ink); if (v) text(c, v, x, y + r * .06, Math.min(r * .86, r * 2.7 / v.length), T.bg, { w: 800 }); return; } dot(c, x, y, r, col ? COL[col] : T.panel); c.strokeStyle = col ? COL[col] : T.line; c.lineWidth = Math.max(1.4, r * .07); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); text(c, v, x, y + r * .06, Math.min(r * .86, r * 2.7 / v.length), col ? inkOn(col) : T.ink, { w: 800 }); };
class Multiples {
  constructor(g) { this.g = g; Object.assign(this, field(g.seed, g.ids.length)); this.gone = new Map(); this.no = new Map(); this.k = -1; this.stop = 0; this.blind = 0; this.rush = new Rush(g, MSECS, MSECS - 6 * TOUR); }
  layout() { const A = this.g.area, lie = !!this.g.bar; this.A = { x: A.x + 6, y: A.y + 62, w: A.w - 12, h: A.h - 62 }; this.r = clamp(Math.min(this.A.w * .098, this.A.h * .11), 27, 46); }
  spot(e, t) { const A = this.A, k = (t - e.t) / e.d, r = this.r; return { x: A.x + r + e.x * (A.w - 2 * r) + Math.sin(t * 1.4 + e.s) * r * .3, y: A.y + A.h + r - k * (A.h + 2 * r), k }; }
  on(_, d) { const g = this.g; if (d.no !== undefined) { const p = this.spot(this.l[d.no], g.t()); g.gain(-1, p.x, p.y, { color: COL[1], size: 30 }); return; } if (d.w === undefined || this.gone.has(d.i)) return; const e = this.l[d.i], p = this.spot(e, g.t()); this.gone.set(d.i, { ...p, w: d.w, t: now(), v: e.say }); if (e.kind === 'ink') { g.fx.burst(p.x, p.y, 8, 26, 420, this.r * .4); if (d.w !== g.id) { this.blind = now() + 2200; struck(g, d.w, { x: this.A.x + this.A.w / 2, y: this.A.y + this.A.h * .4 }, 'De l\'encre !'); } else g.fx.text(p.x, p.y - this.r, 'Ils ne voient plus rien', { size: 20, dur: 1.2 }); } if (d.w === g.id && d.p > 1) g.gain(d.p, p.x, p.y - this.r * .6, { size: 26 + d.p * 2 }); g.fx.burst(p.x, p.y, SLOT[d.w], 9, 230, this.r * .26); if (d.w === g.id) { this.run = (this.run ?? 0) + 1; g.note(Math.min(14, this.run + 1)); g.sfx('pop', { vol: .6 }); g.buzz('heavy'); } else g.sfx('pop', { vol: .25, rate: .8 }); }
  down(p) {
    const g = this.g, t = g.t(); if (now() < this.stop) return; let b = null, d = this.r * 1.35; for (const e of this.l) { if (e.t > t || e.t + e.d < t || this.gone.has(e.i) || this.no.has(e.i)) continue; const s = this.spot(e, t), D = Math.hypot(s.x - p.x, s.y - p.y); if (D < d) { d = D; b = e; } } if (!b) return;
    g.send({ i: b.i }); if (b.ok) { b.mine = now(); g.sfx('tap', { rate: 1.4 }); g.buzz('click'); } else { this.no.set(b.i, now()); this.run = 0; this.stop = now() + 500; g.sfx('bad'); g.buzz('twice'); g.fx.shake(7); }
  }
  draw(c, dt) {
    const g = this.g, t = Math.max(0, g.t()), n = now(), A = this.A, k = Math.min(6, t / TOUR | 0); if (k !== this.k) { this.k = k; this.kt = n; if (t > 1) { g.sfx('warn', { vol: .7 }); g.buzz('click'); } }
    if (this.pilot && g.live() && n > (this.pn ?? 0)) { this.pn = n + 900; const e = this.l.find(e => e.ok && e.t + 1.2 < t && e.t + e.d > t + .4 && !this.gone.has(e.i)); if (e) this.down(this.spot(e, t)); } this.rush.look(t); const hid = n < this.blind; const u = born(this.kt, 300);
    c.save(); c.beginPath(); c.rect(0, A.y - 4, g.W, g.H); c.clip(); for (const e of this.l) { if (e.t > t || this.gone.has(e.i)) continue; if (e.t + e.d < t) continue; const s = this.spot(e, t), no = this.no.get(e.i); bubble(c, s.x, s.y, this.r * (e.mine ? .9 : 1), hid ? '' : e.say, no ? 1 : e.kind === 'gold' ? 3 : 0, hid || e.kind === 'ink' && !no); }
    for (const [i, e] of this.gone) { const f = (n - e.t) / 300; if (f >= 1) continue; c.globalAlpha = 1 - f; bubble(c, e.x, e.y, this.r * (1 + f * .4), e.v, SLOT[e.w]); c.globalAlpha = 1; } c.restore();
    const say = RULES[this.first[k]][0]; sign(c, A.x + A.w / 2, A.y - 34, say, 0, u, Math.min(48, (A.w - 36) / say.length / .37)); const w = 150 * (1 - t % TOUR / TOUR); box(c, A.x + A.w / 2 - w / 2, A.y - 5, w, 4, 2, w < 30 ? COL[1] : T.sub); this.rush.draw(c, A.x + A.w - 22, A.y + 20, 24);
  }
}

