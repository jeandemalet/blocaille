// La valise : un seul tapis pour tous, des affaires de toutes les formes. Premier qui attrape, premier servi, et l'avion n'attend pas.
import { T, COL, SLOT, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp, drawn } from '../core/util.js';
import { chord } from '../core/audio.js';
import { box, dot, line, io, k01, tip } from '../core/mini.js';
import { p as P, l as L, q as Q, o as O } from '../core/art.js';
import { Theatre } from './theatre.js';
import { aide, de } from './aide.js';

const LEN = 14, GAP = .7, FLY = [24, 46, 68, 89.6], ROOM = 3, CAT = 0, PURR = 8, INK = '#16181D', CREAM = '#FBF3E4', TAU = Math.PI * 2;
const SHOW = { vite: ['Le tapis s\'emballe', 1, 7], envers: ['Tapis à l\'envers', 2, 6], gros: ['Rien que du gros', 7, 8], or: ['Pluie de cadeaux', 3, 7] };

/* ---------- Les affaires ---------- */
/** g : la forme ; c : le fond ; w : sa chance ; d(b, o, l, q) : le dessin, en cases depuis le coin. */
const KIND = [
  { g: ['##', '##'], c: 7, w: 0, d() { } },
  { g: ['##', '##'], c: 5, w: 5, d(b, o, l) { o(.95, 1.25, .58, COL[3]); o(1.2, .68, .4, COL[3]); b(1.48, .62, .34, .18, .08, COL[7]); o(1.28, .58, .065, INK); l(shade(COL[3], -.25), .09, [.72, 1.22], [.95, 1.42], [1.22, 1.24]); } },
  { g: ['####'], c: 1, w: 4, d(b, o, l) { l(INK, .1, [.35, .5], [3.45, .5], [3.62, .62], [3.6, .78], [3.42, .8]); b(.6, .24, 2.1, .52, .24, COL[2]); l(shade(COL[2], .35), .07, [.8, .42], [2.55, .47]); l(shade(COL[2], .35), .07, [.8, .58], [2.55, .53]); } },
  { g: ['##..', '####'], c: 6, w: 3, d(b, o, l) { l('#8B5A33', .22, [1.4, 1.3], [3.45, 1.5]); b(3.28, 1.3, .5, .4, .1, INK); o(.68, .92, .52, COL[7]); o(1.26, 1.14, .42, COL[7]); o(.92, 1, .2, INK); l(CREAM, .04, [.7, .95], [3.4, 1.5]); } },
  { g: ['#.', '#.', '##'], c: 3, w: 5, d(b, o) { b(.18, .2, .62, 2.3, .16, '#A9502F'); b(.18, 1.95, 1.6, .68, .3, '#A9502F'); b(.12, 2.55, 1.72, .22, .1, INK); b(.14, .18, .7, .32, .12, CREAM); for (const y of [.85, 1.2, 1.55]) b(.5, y, .3, .09, .04, CREAM); } },
  { g: ['###', '.#.', '.#.'], c: 2, w: 3, d(b, o, l, q, f) { f(COL[4], [.2, .22], [1.12, .16], [1.5, .42], [1.88, .16], [2.8, .22], [2.8, .75], [2, .8], [1.96, 1.35], [2.02, 2.82], [.98, 2.82], [1.04, 1.35], [1, .8], [.2, .75]); b(1.03, 1.22, .94, .2, .06, CREAM); for (const [x, y] of [[1.3, 1.75], [1.68, 2.05], [1.32, 2.4]]) o(x, y, .09, CREAM); } },
  { g: ['.#.', '###', '.#.'], c: 4, w: 2, d(b, o, l) { const v = '#5E9E3E'; b(1.2, .14, .6, 2.1, .3, v); l(v, .36, [.42, 1.12], [.42, 1.5], [1.4, 1.5]); l(v, .36, [2.58, 1.05], [2.58, 1.42], [1.6, 1.42]); b(1.08, 2.14, .84, .7, .12, '#C96A35'); b(1.02, 2.08, .96, .22, .08, '#A9502F'); for (const [x, y] of [[1.42, .5], [1.6, .9], [1.4, 1.3], [1.6, 1.75]]) o(x, y, .045, CREAM); o(1.5, .16, .15, COL[1]); } },
  { g: ['#.', '##'], c: 1, w: 6, d(b, o) { b(.2, .16, .6, 1.5, .2, CREAM); b(.2, 1.16, 1.58, .62, .3, CREAM); b(.2, .3, .6, .17, .03, COL[2]); b(.2, .64, .6, .17, .03, COL[2]); b(1.42, 1.2, .36, .54, .2, COL[2]); } },
  { g: ['##'], c: 7, w: 5, d(b, o, l) { b(.2, .16, 1.6, .68, .08, CREAM); b(.2, .16, .9, .68, .08, COL[3]); b(1.02, .16, .08, .68, 0, shade(COL[3], -.3)); l('#B9B1A0', .05, [1.2, .34], [1.66, .34]); l('#B9B1A0', .05, [1.2, .5], [1.66, .5]); l('#B9B1A0', .05, [1.2, .66], [1.5, .66]); } },
  { g: ['###'], c: 5, w: 5, d(b, o, l) { b(.2, .46, 2.6, .24, .12, COL[1]); b(.24, .2, .72, .3, .06, CREAM); l('#C9C2B4', .04, [.42, .22], [.42, .46]); l('#C9C2B4', .04, [.6, .22], [.6, .46]); l('#C9C2B4', .04, [.78, .22], [.78, .46]); } },
  { g: ['#'], c: 2, w: 5, d(b, o, l) { o(.5, .5, .34, '#CFE04A'); l(CREAM, .06, [.3, .28], [.42, .5], [.3, .72]); l(CREAM, .06, [.7, .28], [.58, .5], [.7, .72]); } },
  { g: ['###', '#.#'], c: 6, w: 4, d(b, o, l) { l(INK, .2, [.5, 1.2], [.52, .66], [.9, .36], [1.5, .28], [2.1, .36], [2.48, .66], [2.5, 1.2]); b(.22, .98, .56, .82, .2, COL[1]); b(2.22, .98, .56, .82, .2, COL[1]); b(.62, 1.04, .22, .7, .1, INK); b(2.16, 1.04, .22, .7, .1, INK); } },
  { g: ['##.', '.##'], c: 3, w: 5, d(b, o, l) { l('#5E9E3E', .44, [.45, .5], [1.4, .52], [1.6, 1.46], [2.45, 1.5]); l('#CFE04A', .09, [.8, .5], [1.36, .54], [1.58, 1.42], [2.2, 1.48]); o(2.5, 1.5, .29, '#5E9E3E'); o(2.56, 1.38, .06, INK); o(2.56, 1.62, .06, INK); l(COL[1], .06, [2.74, 1.5], [2.92, 1.5]); } },
  { g: ['###', '###'], c: 4, w: 3, d(b, o) { b(.22, .42, 2.56, 1.38, .2, INK); b(.95, .2, 1.1, .4, .1, INK); b(.22, .74, 2.56, .2, 0, '#5A6273'); o(1.5, 1.14, .52, CREAM); o(1.5, 1.14, .4, COL[2]); o(1.36, 1, .11, '#fff'); o(2.45, .62, .08, COL[1]); } },
  { g: ['##', '##', '#.'], c: 5, w: 4, d(b, o, l) { l('#C98B4E', .3, [.5, 2.62], [.72, 1.7]); o(.98, .92, .76, COL[1]); l('#C98B4E', .12, [.42, 1.5], [1.2, 1.68]); o(1.62, 1.62, .15, CREAM); } },
];
/** Les quatre tours d'une forme : la liste des cases, sa largeur, sa hauteur. */
const TURN = KIND.map(k => { const l = []; let c = []; k.g.forEach((s, y) => [...s].forEach((h, x) => h === '#' && c.push([x, y]))); let w = k.g[0].length, h = k.g.length; for (let r = 0; r < 4; r++) { l.push({ c, w, h }); c = c.map(([x, y]) => [h - 1 - y, x]); [w, h] = [h, w]; } return l; });
const size = i => TURN[i][0].c.length, worth = (i, g) => size(i) * (g ? 2 : 1), flat = i => TURN[i][0].h > TURN[i][0].w ? 1 : 0, big = i => size(i) > 3;

/** Une affaire, posée le coin de sa forme tournée en x, y. */
function thing(c, i, r, x, y, q, { gold = false, z = 1, soft = false } = {}) {
  const k = KIND[i], t = TURN[i][r], b0 = TURN[i][0], g = q * .05, col = gold ? '#F2C230' : COL[k.c], on = new Set(t.c.map(([a, b]) => a + ',' + b)); c.save(); c.translate(x + t.w * q / 2, y + t.h * q / 2); c.scale(z, z); c.translate(-t.w * q / 2, -t.h * q / 2);
  const tile = (dx, C) => { c.fillStyle = C; c.beginPath(); for (const [a, b] of t.c) { const R = on.has(a + 1 + ',' + b), D = on.has(a + ',' + (b + 1)); c.roundRect(a * q + g, b * q + g + dx, q - 2 * g, q - 2 * g, q * .2); if (R) c.rect(a * q + q * .5, b * q + g + dx, q, q - 2 * g); if (D) c.rect(a * q + g, b * q + q * .5 + dx, q - 2 * g, q); } c.fill(); };
  if (!soft) tile(q * .05, shade(col, -.3)); tile(0, col);
  c.translate(t.w * q / 2, t.h * q / 2); c.rotate(r * Math.PI / 2); c.scale(q, q); c.translate(-b0.w / 2, -b0.h / 2); k.d((X, Y, w, h, R, C) => box(c, X, Y, w, h, R, C), (X, Y, R, C) => dot(c, X, Y, R, C), (C, w, ...p) => line(c, C, w, ...p), q, (C, ...p) => { c.fillStyle = C; c.beginPath(); p.forEach(e => c.lineTo(...e)); c.closePath(); c.fill(); }); c.restore();
  if (gold) { const [a, b] = t.c[0], X = x + (a + .24) * q, Y = y + (b + .24) * q; dot(c, X, Y, q * .22, INK); text(c, 'x2', X, Y + 1, q * .24, '#F2C230', { w: 800 }); }
}
/** Le chat : assis sur le tapis, ou roulé en boule dans une valise. */
function cat(c, x, y, s, t, asleep) {
  const o = COL[7], d = shade(o, -.25), a = 1 + Math.sin(t * 2.4) * .025; c.save(); c.translate(x, y); c.scale(s, s);
  if (asleep) { c.scale(a, a); c.fillStyle = o; c.beginPath(); c.ellipse(.04, .08, .8, .66, 0, 0, TAU); c.fill(); for (const u of [-.18, .16, .5]) line(c, d, .1, [u, -.5], [u + .06, -.24]); line(c, d, .22, [.74, .3], [.42, .66], [-.1, .7], [-.4, .62]); }
  else { c.fillStyle = o; c.beginPath(); c.ellipse(.16, .36, .52, .52, 0, 0, TAU); c.fill(); line(c, o, .17, [.6, .7], [.92, .4], [.8, -.05 + Math.sin(t * 5) * .1]); line(c, d, .1, [.42, .05], [.56, .2]); line(c, d, .1, [.5, .3], [.64, .4]); }
  const X = asleep ? -.4 : -.14, Y = asleep ? .16 : -.26; c.fillStyle = o; for (const u of [-1, 1]) { c.beginPath(); c.moveTo(X + u * .4, Y - .1); c.lineTo(X + u * .36, Y - .58); c.lineTo(X + u * .06, Y - .3); c.closePath(); c.fill(); } c.beginPath(); c.ellipse(X, Y, .42, .36, 0, 0, TAU); c.fill();
  for (const u of [-1, 1]) { if (asleep) line(c, INK, .055, [X + u * .19 - .09, Y - .02], [X + u * .19, Y + .05], [X + u * .19 + .09, Y - .02]); else { dot(c, X + u * .17, Y - .02, .09, '#CFE04A'); dot(c, X + u * .17, Y - .02, .045, INK); } line(c, CREAM, .03, [X + u * .16, Y + .14], [X + u * .5, Y + .1]); } dot(c, X, Y + .1, .05, COL[4]); c.restore();
}

/* ---------- La valise ---------- */
const CASES = [['.####.', '######', '######', '.####.'], ['#####', '#####', '#####', '#####'], ['###..', '#####', '#####', '#####', '###..'], ['######', '######', '######', '##..##'], ['.###.', '#####', '#####', '#####', '#####'], ['######', '######', '######', '######'], ['####..', '####..', '######', '######'], ['######', '##..##', '######', '######']], SKIN = [2, 1, 7, 6, 5, 2, 1, 7];
export class Trunk {
  constructor(n) { this.n = n; const g = this.g = CASES[n % CASES.length]; this.w = g[0].length; this.h = g.length; this.col = SKIN[n % SKIN.length]; this.a = Array.from({ length: this.w * this.h }, (_, i) => g[i / this.w | 0][i % this.w] === '#' ? 0 : -1); this.l = []; this.key = 1; }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.a[y * this.w + x]; }
  fits(i, r, x, y, veto) { return TURN[i][r].c.every(([a, b]) => this.at(x + a, y + b) === 0 && !veto?.(x + a, y + b)); }
  lay(i, r, x, y, gold) { const e = { i, r, x, y, gold, id: this.key++ }; for (const [a, b] of TURN[i][r].c) this.a[(y + b) * this.w + x + a] = e.id; this.l.push(e); return e; }
  take(e) { this.l = this.l.filter(o => o !== e); this.a = this.a.map(v => v === e.id ? 0 : v); }
  get size() { return this.a.filter(v => v >= 0).length; }
  get used() { return this.a.filter(v => v > 0).length; }
  get full() { return this.used === this.size; }
  /** Un point par case remplie, deux sous un cadeau, et le tout doublé quand la valise est pleine. */
  get points() { return this.l.reduce((s, e) => s + worth(e.i, e.gold), 0) * (this.full ? 2 : 1); }
  /** La meilleure place : serrée contre le bord et les voisins, sans laisser de trou d'une case. */
  best(i, noise = 0, r01 = Math.random, veto) {
    let out = null; const seen = new Set(); for (let r = 0; r < 4; r++) { const t = TURN[i][r], k = JSON.stringify(t.c.map(e => e[1] * 9 + e[0]).sort()); if (seen.has(k)) continue; seen.add(k); for (let y = 0; y <= this.h - t.h; y++) for (let x = 0; x <= this.w - t.w; x++) { if (!this.fits(i, r, x, y, veto)) continue; const on = new Set(t.c.map(([a, b]) => (y + b) * 9 + x + a)); let v = (r01() - .5) * noise; const wall = (X, Y) => this.at(X, Y) !== 0 || on.has(Y * 9 + X); for (const [a, b] of t.c) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a + dx, Y = y + b + dy; if (on.has(Y * 9 + X)) continue; if (this.at(X, Y) !== 0) v++; else if (wall(X + 1, Y) && wall(X - 1, Y) && wall(X, Y + 1) && wall(X, Y - 1)) v -= 4; } if (!out || v > out.v) out = { r, x, y, v }; } } return out;
  }
}
const theatre = seed => new Theatre(seed, SHOW, { first: 13, gap: 17, n: 5, until: 80, salt: 7797 });
/** De combien de cases le tapis a roulé à l'instant t : le même calcul chez tout le monde. */
const rolled = (th, n) => t => { const v = 2.5 + n * .62; let s = v * t * (1 + t / 260); for (const e of th.l) { const m = { vite: .8, envers: -2.1 }[e.k]; if (m) s += m * v * clamp(t - e.at, 0, SHOW[e.k][2]); } return s; };
const flight = t => FLY.findIndex(e => t < e), nextFly = t => FLY[flight(t)] ?? 90, share = t => flight(t) === FLY.length - 1 || t >= FLY[2] ? 2 : 1;

export const valise = {
  id: 'valise', name: 'La valise', cat: 'blocs', secs: 90, aim: true, rule: 'Attrape les affaires avant les autres, range-les, et boucle ta valise avant le départ.',
  how: 'Fais glisser une affaire du tapis jusque dans ta valise ; touche celles que tu tiens en main pour les tourner. Un point par case remplie, et le double si la valise est pleine. Boucle-la avant que l\'avion parte, sinon elle reste au sol. Le chat file dormir dans la valise de celui que tu vises : chatouille-le pour le chasser. Le dernier vol compte double.',
  art: L('M8.500 7V4.500H15.500V7', 'K', 2.200) + `<rect x="2" y="7" width="20" height="14" rx="3" fill="#2C54A6"/>` + Q(5, 10, 4, 'Y') + Q(10, 10, 4, 'R') + Q(5, 15, 4, 'P', 1) + Q(10, 15, 4, 'P', 1) + O(17.5, 14, 2.2, 'W'),
  mini: [1, 1], peek(c, m, x, y, s) {
    if (!m) return box(c, x, y, s, s, 4, T.cell); const t = new Trunk(m[0]), k = s / 6.6, X = x + (s - t.w * k) / 2, Y = y + (s - t.h * k) / 2 + k * .2; box(c, X + t.w * k * .32, Y - k * .75, t.w * k * .36, k * .9, k * .25, shade(COL[t.col], -.25)); t.a.forEach((v, i) => { if (v >= 0) box(c, X + i % t.w * k - k * .22, Y + (i / t.w | 0) * k - k * .22, k * 1.44, k * 1.44, k * .3, COL[t.col]); });
    t.a.forEach((v, i) => { if (v >= 0) box(c, X + i % t.w * k + .4, Y + (i / t.w | 0) * k + .4, k - .8, k - .8, k * .15, T.panel); }); for (let j = 2; j < m.length; j += 4) for (const [a, b] of TURN[m[j]][m[j + 1] % 4].c) box(c, X + (m[j + 2] + a) * k, Y + (m[j + 3] + b) * k, k, k, 0, m[j + 1] > 3 ? '#F2C230' : COL[KIND[m[j]].c]); if (m[1]) cat(c, x + s / 2, y + s / 2, s * .26, performance.now() / 1000, true);
  },
  demo: [4, (c, t) => {
    box(c, -4, 8, 108, 26, 0, T.cell); for (let i = 0; i < 9; i++) dot(c, (i * 14 - t * 12 % 14) + 4, 34, 2.4, T.sub); const x0 = 84 - t * 12, got = t > .9, u = io(t, .9, 1.7); thing(c, 9, 0, 110 - t * 12, 16, 10); thing(c, 6, 0, 44 - t * 12 - 26, 9, 8);
    const shut = k01(t, 2.3, 2.6), gone = io(t, 2.9, 3.6), Y = -gone * 90; c.save(); c.translate(gone * 40, Y); box(c, 38, 42, 24, 10, 3, shade(COL[2], -.25)); box(c, 18, 47, 64, 46, 6, COL[2]); for (let i = 0; i < 12; i++) box(c, 22 + i % 4 * 14 + .7, 50.5 + (i / 4 | 0) * 13.3, 12.6, 12.4, 2, T.panel); thing(c, 7, 0, 22, 50, 13.6); thing(c, 11, 2, 36, 63.5, 13.6); if (t > 1.7) thing(c, 1, 0, 50 - 0, 50, 13.6); if (shut > 0) box(c, 18, 47, 64, 46 * ease.out(shut), 6, shade(COL[2], .12)); if (shut === 1) text(c, '+24', 50, 71, 14, '#fff', { w: 800 }); c.restore();
    if (t < 1.7) { const X = got ? lerp(x0 - 10.8, 50, u) : x0, Y1 = got ? lerp(11, 50, u) : 11; thing(c, 1, 0, X, Y1, got ? lerp(10, 13.6, u) : 10); if (t > .5) tip(c, X + 12, Y1 + 14, clamp((t - .5) * 4, 0, 1)); }
  }],
  server(s) {
    const th = theatre(s.seed), roll = rolled(th, s.ids.length), r = s.rng; let m = [], k = 1, puss = 9, last = -1; const say = o => s.all({ m, ...o }), X = (e, t) => LEN - (roll(t) - e[2]), W = i => TURN[i][flat(i)].w;
    const mk = () => { const t = s.t(); if (t > puss) { puss = Math.max(t + 11, 0) + r() * 4; const f = nextFly(t) - 6.5; if (puss > f && t < f - 3) puss = f; return [CAT, 0]; } const l = KIND.map((e, i) => i && (!th.has('gros') || size(i) > 4) ? e.w : 0); let v = r() * l.reduce((a, b) => a + b); let i = 1; for (; i < l.length - 1; i++) if ((v -= l[i]) < 0) break; return [i === last ? 1 + r.int(KIND.length - 1) : i, th.has('or') ? r() < .7 ? 1 : 0 : r() < .09 ? 1 : 0]; };
    const spawn = (t, x, side) => { const [i, g] = mk(); last = i; const w = W(i), at = side ? -w / 2 : x + w / 2; m.push([k++, i, +(roll(t) + at - LEN).toFixed(3), g]); };
    return {
      init() { for (let x = 1; x < LEN - 1;) { const [i, g] = mk(), w = W(i); m.push([k++, i, x + w / 2 - LEN, g]); x += w + GAP; } say(); },
      on(id, { k: K, r: back }) {
        const t = s.t(); if (t > s.secs) return; if (Array.isArray(back)) { const [i, g] = back; if (KIND[i] && i !== CAT) { m.push([k++, i, +(roll(t) + 1).toFixed(3), g ? 1 : 0]); say(); } return; }
        const j = m.findIndex(e => e[0] === K); if (j < 0) return s.to(id, { no: K }); const e = m[j]; m.splice(j, 1); s.to(id, { ok: K, i: e[1], g: e[3] }); say({ w: [id, K] });
      },
      tick(t) {
        th.tick(t); const n = m.length; if (th.has('envers')) { m = m.filter(e => X(e, t) - W(e[1]) / 2 < LEN + .3); if (!m.some(e => X(e, t) - W(e[1]) / 2 < GAP)) spawn(t, 0, true); else if (m.length === n) return; } else { m = m.filter(e => X(e, t) + W(e[1]) / 2 > -.2); if (!m.some(e => X(e, t) + W(e[1]) / 2 > LEN - GAP)) spawn(t, LEN); else if (m.length === n) return; } say();
      },
    };
  },
  client: g => new Bagage(g),
  bot(b) {
    const th = theatre(b.seed), roll = rolled(th, b.ids.length); let m = [], n = 0, tr = new Trunk(0), at = 1 + b.rng(), want = null, purr = 0, sc = 0, up = 0; const seen = {}, show = () => b.snap([n, purr > b.t() ? 1 : 0, ...tr.l.flatMap(e => [e.i, e.r + (e.gold ? 4 : 0), e.x, e.y])]), X = (e, t) => LEN - (roll(t) - e[2]);
    const seal = () => { sc += (tr.points + up) * share(b.t()); up = 0; b.score(sc); tr = new Trunk(++n); show(); at = b.t() + 1.2 + b.rng(); };
    return {
      on(f, d) {
        if (d.c) { purr = b.t() + lerp(PURR, 2.2, b.level); show(); } if (d.up) up = 10; if (d.m) m = d.m; if (d.no !== undefined && want === d.no) { want = null; at = b.t() + .5; }
        if (d.ok !== undefined) { want = null; if (d.i === CAT) { const l = b.foes(); if (l.length) b.to(b.rng.pick(l), { c: 1 }); } else { const o = tr.best(d.i, (1 - b.level) * 8, b.rng); if (o) { tr.lay(d.i, o.r, o.x, o.y, d.g); show(); } } at = b.t() + (3.3 - b.level * 2) * (.7 + b.rng() * .6); }
      },
      tick(t) {
        const fl = flight(t); if (fl !== (seen.f ?? fl)) { tr = new Trunk(n); show(); } seen.f = fl; if (purr && t > purr) { purr = 0; show(); } if (!b.live() || want !== null || t < at || purr) return; const left = nextFly(t) - t;
        if (tr.used && (tr.full || left < 1.2 + b.level * 1.5 || tr.size - tr.used < 4 && b.rng() < .02 * (1.2 - b.level))) return seal(); const l = m.filter(e => { const x = X(e, t); return x > 1.5 && x < LEN - 3 - (e[0] * 7 + b.id * 3) % 6; }).map(e => ({ e, o: e[1] === CAT ? b.rng() < .1 + b.level * .5 ? { v: 9 } : null : tr.best(e[1], (1 - b.level) * 8, b.rng) })).filter(e => e.o); if (!l.length) { at = t + .5; if (tr.used > tr.size * .7) seal(); return; }
        l.sort((p, q) => q.o.v + size(q.e[1]) * .5 + q.e[3] * 5 - p.o.v - size(p.e[1]) * .5 - p.e[3] * 5); want = l[0].e[0]; b.send({ k: want }); at = t + 1;
      },
    };
  },
};

/* ---------- L'écran ---------- */
class Bagage {
  constructor(g) { this.g = g; this.th = theatre(g.seed); this.roll = rolled(this.th, g.ids.length); this.m = []; this.n = 0; this.tr = new Trunk(0); this.hand = [null, null]; this.sc = 0; this.perk = 0; this.born = 0; this.r = rng(mix(g.seed, 9211 + g.id)); this.puss = null; this.went = []; this.f0 = 0; this.show(); }
  show() { this.g.snap([this.n, this.puss ? 1 : 0, ...this.tr.l.flatMap(e => [e.i, e.r + (e.gold ? 4 : 0), e.x, e.y])]); }
  layout() {
    const { g } = this, A = g.area, side = this.side = !!g.bar; this.u = side ? Math.min(A.w / LEN, A.h * .06, 30) : Math.min(A.w / LEN, A.h * .052, 34); this.bw = this.u * LEN; this.bx = A.x + (A.w - this.bw) / 2; this.sky = A.y + (side ? 14 : 56); this.by = this.sky + 22; this.bh = this.u * 3.25;
    const y = this.by + this.bh + 40, h = A.y + A.h - y - (side ? 14 : 124); this.cell = Math.min(h / 5, (side ? A.w * .52 : A.w - 44) / 6, 58); this.cx = side ? A.x + A.w * .34 : A.x + A.w / 2; this.cy = y + h / 2;
    const s = side ? Math.min(92, h * .5) : 92, py = A.y + A.h - 104; this.slots = side ? [0, 1].map(i => ({ x: A.x + A.w * .68 + i * (s + 10), y: y - 14, w: s, h: s })) : [0, 1].map(i => ({ x: i ? A.x + A.w - s - 14 : A.x + 14, y: py, w: s, h: s })); this.btn = side ? { x: A.x + A.w * .68, y: y - 14 + s + 16, w: s * 2 + 10, h: 54 } : { x: A.x + s + 26, y: py + 18, w: A.w - 2 * s - 52, h: 56 };
  }
  /** Le coin haut gauche de la valise, cases en px. */
  at(t = this.tr) { return { x: this.cx - t.w * this.cell / 2, y: this.cy - t.h * this.cell / 2 }; }
  where(e, t) { const i = e[1], o = TURN[i][flat(i)], x = LEN - (this.roll(t) - e[2]); return { x: this.bx + (x - o.w / 2) * this.u, y: this.by + (3.1 - o.h) * this.u, w: o.w * this.u, h: o.h * this.u }; }
  /** La case visée par ce que je tiens : au-dessus du doigt, pour la voir. */
  aimed(h) { const t = TURN[h.i][h.r], q = this.cell, o = this.at(), up = h.touch ? q * (t.h / 2 + .55) : 0, x = h.x - t.w * q / 2, y = h.y - up - t.h * q / 2; return { X: x, Y: y, x: Math.round((x - o.x) / q), y: Math.round((y - o.y) / q) }; }
  veto = (x, y) => this.puss ? x >= this.puss.x && x < this.puss.x + 2 && y >= this.puss.y && y < this.puss.y + 2 : false;
  down(p) {
    const { g } = this, now = performance.now(); if (!g.live()) return; if (this.held) { this.spin(this.held); return; } const inb = (b, m = 0) => p.x > b.x - m && p.x < b.x + b.w + m && p.y > b.y - m && p.y < b.y + b.h + m;
    if (this.puss) { const o = this.at(), q = this.cell; if (inb({ x: o.x + this.puss.x * q, y: o.y + this.puss.y * q, w: 2 * q, h: 2 * q }, 8)) { this.puss.n++; this.puss.hit = now; g.sfx('pop', { rate: 1 + this.puss.n * .15 }); g.buzz('click'); if (this.puss.n > 3) this.shoo(); return; } }
    if (inb(this.btn, 4)) { this.seal(); return; } const touch = p.touch !== false; for (let i = 0; i < 2; i++) if (inb(this.slots[i], 4) && this.hand[i]) { const e = this.hand[i]; this.hand[i] = null; this.held = { ...e, slot: i, id: p.id, x: p.x, y: p.y, x0: p.x, y0: p.y, t: now, touch }; g.sfx('pick', { vol: .4 }); return; }
    if (p.y > this.by - 14 && p.y < this.by + this.bh + 12) { const t = g.t(); let b = null, d = 1e9; for (const e of this.m) { const w = this.where(e, t); if (!inb(w, 12)) continue; const D = Math.abs(p.x - w.x - w.w / 2); if (D < d) { d = D; b = e; } } if (!b) return; if (b[1] !== CAT && this.hand.every(Boolean)) { g.sfx('bad', { vol: .4 }); g.buzz('tick'); this.packed = now; return; } this.held = { i: b[1], r: flat(b[1]), gold: b[3], k: b[0], wait: true, id: p.id, x: p.x, y: p.y, x0: p.x, y0: p.y, t: now, touch }; g.send({ k: b[0] }); g.buzz('tick'); return; }
    const o = this.at(), x = Math.floor((p.x - o.x) / this.cell), y = Math.floor((p.y - o.y) / this.cell), v = this.tr.at(x, y); if (v > 0 && !this.veto(x, y)) { const e = this.tr.l.find(l => l.id === v); if (!e || e.wait) return; this.tr.take(e); this.held = { i: e.i, r: e.r, gold: e.gold, home: e, id: p.id, x: p.x, y: p.y, x0: p.x, y0: p.y, t: now, touch }; g.sfx('pick', { vol: .4 }); }
  }
  spin(h) { h.r = (h.r + 1) % 4; h.turn = performance.now(); this.g.sfx('tap', { rate: 1.4, vol: .5 }); this.g.buzz('tick'); }
  move(p) { const h = this.held; if (h && h.id === p.id) { h.x = p.x; h.y = p.y; if (Math.hypot(p.x - h.x0, p.y - h.y0) > 12) h.far = true; } }
  up(p) {
    const h = this.held, { g } = this; if (!h || h.id !== p.id) return; this.held = null; if (h.i === CAT) return; const back = () => { if (h.home) { const e = h.home; if (this.tr.fits(e.i, e.r, e.x, e.y)) this.tr.lay(e.i, e.r, e.x, e.y, e.gold); return; } const i = h.slot !== undefined && !this.hand[h.slot] ? h.slot : this.hand.findIndex(e => !e); if (i >= 0) this.hand[i] = { i: h.i, r: h.r, gold: h.gold, k: h.k, wait: h.wait, t: performance.now() }; };
    if (!h.far) { if (h.slot !== undefined || h.home) this.spin(h); if (h.home) { if (this.tr.fits(h.i, h.r, h.home.x, h.home.y, this.veto)) { this.tr.lay(h.i, h.r, h.home.x, h.home.y, h.gold); this.show(); return; } this.show(); h.home = null; } return back(); }
    const a = this.aimed(h); if (this.tr.fits(h.i, h.r, a.x, a.y, this.veto)) { const e = this.tr.lay(h.i, h.r, a.x, a.y, h.gold); e.k = h.k; e.wait = h.wait; e.t = performance.now(); g.sfx('place'); g.buzz('click'); this.show(); if (this.tr.full) { const o = this.at(); g.fx.text(this.cx, o.y - 26, 'Pleine, x2', { size: 26, color: COL[1], dur: 1.2 }); g.sfx('done', { vol: .6 }); } return; }
    if (h.y < this.by + this.bh && !h.wait) { g.send({ r: [h.i, h.gold ? 1 : 0] }); g.sfx('swish', { vol: .4 }); if (h.home) this.show(); return; } if (h.y < this.by + this.bh + 10 || h.home) g.sfx('tap', { rate: .7 }); back(); this.show();
  }
  cancel() { const h = this.held; if (h) { h.far = true; h.x = h.y = -999; this.held = h; this.up({ id: h.id }); } }
  key(e) { if (e.key === ' ' || e.key === 'r') { const h = this.held ?? this.hand.find(Boolean); if (h) this.spin(h); } if (e.key === 'Enter') this.seal(); }
  shoo() { const { g } = this, o = this.at(), q = this.cell; g.fx.fly(o.x + (this.puss.x + 1) * q, o.y + (this.puss.y + 1) * q, -40, o.y - 60, 7, 5, 16); this.puss = null; g.sfx('zap', { vol: .5 }); this.show(); }
  /** On boucle : les points partent avec l'avion. */
  seal() {
    const { g, tr } = this, now = performance.now(); if (!g.live() || !tr.used || tr.l.some(e => e.wait) || this.held?.home) return; if (this.puss) { this.puss.hit = now; g.sfx('bad', { vol: .5 }); g.buzz('twice'); g.fx.text(this.cx, this.at().y - 26, 'Le chat dort dedans', { size: 22, dur: 1 }); return; }
    const k = share(g.t()), v = (tr.points + this.perk) * k; this.sc += v; g.score(this.sc); this.bye = { tr, t: now, v, full: tr.full }; g.gain(v, this.cx, this.cy, { size: tr.full ? 46 : 32 }); g.sfx('drop'); g.buzz('heavy'); if (tr.full) { chord(6, 6, .9); g.fx.burst(this.cx, this.cy, tr.col, 26, 380, 10); g.fx.shake(8); } else g.sfx('pass', { vol: .5 }); this.perk = 0; this.tr = new Trunk(++this.n); this.born = now + 420; this.show();
  }
  /** L'avion est parti : ce qui n'est pas bouclé reste au sol. */
  left() { const { g, tr } = this, o = this.at(), q = this.cell; this.plane = performance.now(); g.sfx('swish', { rate: .6 }); if (!tr.used) return; for (const e of tr.l) for (const [a, b] of TURN[e.i][e.r].c) g.fx.fall(o.x + (e.x + a) * q, o.y + (e.y + b) * q, q * .9, KIND[e.i].c, Math.random() * .15); this.tr = new Trunk(this.n); this.born = performance.now() + 500; g.fx.text(this.cx, this.cy, 'Restée au sol', { size: 34, dur: 1.6, color: COL[1] }); g.sfx('crash'); g.buzz('fall'); g.fx.shake(14); this.show(); }
  on(f, d) {
    const { g } = this, now = performance.now(); if (d.c) { const tr = this.tr, l = []; for (let y = 0; y < tr.h - 1; y++) for (let x = 0; x < tr.w - 1; x++) if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => tr.at(x + a, y + b) >= 0)) l.push([x, y]); const [x, y] = this.r.pick(l); this.puss = { x, y, n: 0, t: g.t(), end: g.t() + PURR, born: now }; const e = g.foeAt(f), o = this.at(); g.fx.fly(e.x, e.y, o.x + (x + 1) * this.cell, o.y + (y + 1) * this.cell, 7, 4, 18); g.sfx('warn', { vol: .6 }); g.buzz('twice'); g.fx.text(this.cx, o.y - 26, `Le chat ${de(g.name(f))}`, { size: 22, dur: 1.4, color: g.color(f) }); this.show(); return; }
    if (d.up) { this.perk = 10; g.sfx('flag', { vol: .5 }); g.fx.text(this.cx, this.cy, 'Surclassé, +10', { size: 28, dur: 1.5, color: COL[3] }); }
    if (d.w && d.w[0] !== g.id) { const e = this.m.find(o => o[0] === d.w[1]); if (e) { const w = this.where(e, g.t()), F = g.foeAt(d.w[0]); g.fx.fly(w.x + w.w / 2, w.y + w.h / 2, F.x, F.y, e[1] === CAT ? 7 : KIND[e[1]].c, 2, 14); } } if (d.m) this.m = d.m;
    const mine = [this.held, ...this.hand, ...this.tr.l].find(e => e?.wait && e.k === (d.ok ?? d.no)); if (d.ok !== undefined) { if (mine) mine.wait = false; if (d.i === CAT) { if (this.held?.k === d.ok) this.held = null; const id = g.foe(); if (id !== null) { const e = g.foeAt(id); g.to(id, { c: 1 }); g.fx.fly(g.W / 2, this.by, e.x, e.y, 7, 4, 18); g.sfx('swish'); g.fx.text(g.W / 2, this.by + this.bh / 2, `Le chat file chez ${g.name(id)}`, { size: 22, dur: 1.2 }); } } else g.sfx('pick', { vol: .5 }); }
    if (d.no !== undefined && mine) { if (this.held === mine) this.held = null; this.hand = this.hand.map(e => e === mine ? null : e); if (this.tr.l.includes(mine)) { this.tr.take(mine); this.show(); } g.fx.text(g.W / 2, this.by + this.bh + 20, 'Raflé', { size: 26, dur: .9, color: COL[1] }); g.sfx('steal', { vol: .6 }); g.buzz('twice'); }
  }
  /** Une main sur l'écran de démonstration : elle attrape, range et boucle. */
  play(t) {
    if (t < (this.next ?? 1.2)) return; this.next = t + .75; const { g } = this; if (this.puss) { this.puss.n++; if (this.puss.n > 3) this.shoo(); return; } const i = this.hand.findIndex(e => e && !e.wait); if (i >= 0) { const e = this.hand[i], o = this.tr.best(e.i); this.hand[i] = null; if (o) { const l = this.tr.lay(e.i, o.r, o.x, o.y, e.gold); l.t = performance.now(); this.show(); g.sfx('place'); } else g.send({ r: [e.i, e.gold ? 1 : 0] }); return; }
    if (this.tr.full || this.tr.used && nextFly(t) - t < 2 || this.tr.size - this.tr.used < 3) return this.seal(); const l = this.m.filter(e => { const w = this.where(e, t); return w.x > this.bx && w.x + w.w < this.bx + this.bw && (e[1] === CAT || this.tr.best(e[1])); }).map(e => ({ e, v: e[1] === CAT ? 9 : this.tr.best(e[1]).v + size(e[1]) * .4 })).sort((a, b) => b.v - a.v)[0]; if (l) { const b = l.e; if (b[1] === CAT) { g.send({ k: b[0] }); return; } this.hand[0] = { i: b[1], r: flat(b[1]), gold: b[3], k: b[0], wait: true, t: performance.now() }; g.send({ k: b[0] }); }
  }
  /** Le bagage : sa coque suit la forme, ses cases, ce qu'il contient. */
  trunk(c, tr, x, y, q, lid = 0) {
    const col = COL[tr.col], dark = shade(col, -.28), b = q * .2, shell = (dy, C, m) => { c.fillStyle = C; c.beginPath(); tr.a.forEach((v, i) => { if (v >= 0) c.roundRect(x + i % tr.w * q - m, y + (i / tr.w | 0) * q - m + dy, q + 2 * m, q + 2 * m, m * 1.4); }); c.fill(); };
    const top = tr.g[0].indexOf('#') + tr.g[0].lastIndexOf('#') + 1, hx = x + top * q / 2; c.strokeStyle = dark; c.lineWidth = q * .15; c.lineJoin = 'round'; rrect(c, hx - q * .62, y - b - q * .36, q * 1.24, q * .7, q * .16); c.stroke(); for (const u of [.12, .88]) box(c, x + tr.w * q * u - q * .16, y + tr.h * q + b - q * .06, q * .32, q * .2, q * .07, INK); shell(q * .07, dark, b); shell(0, col, b);
    tr.a.forEach((v, i) => { if (v >= 0) box(c, x + i % tr.w * q + 1.5, y + (i / tr.w | 0) * q + 1.5, q - 3, q - 3, q * .12, T.panel); }); const now = performance.now(); for (const e of tr.l) thing(c, e.i, e.r, x + e.x * q, y + e.y * q, q, { gold: e.gold, z: e.t ? 1 + Math.sin(clamp((now - e.t) / 180, 0, 1) * Math.PI) * .08 : 1 });
    if (lid > 0) { c.save(); c.beginPath(); c.rect(x - q, y - q, tr.w * q + 2 * q, q + (tr.h * q + b) * ease.out(lid)); c.clip(); shell(0, col, b); for (const u of [.2, .8]) box(c, x + tr.w * q * u - q * .13, y - b, q * .26, tr.h * q + 2 * b, 0, dark); c.restore(); }
  }
  plan(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.beginPath(); c.roundRect(-1, -.17, 2.1, .34, .17); c.fill(); for (const u of [-1, 1]) { c.beginPath(); c.moveTo(.3, u * .1); c.lineTo(-.25, u * .95); c.lineTo(-.55, u * .95); c.lineTo(-.25, u * .1); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-.6, u * .1); c.lineTo(-.95, u * .45); c.lineTo(-1.12, u * .45); c.lineTo(-.95, u * .1); c.closePath(); c.fill(); } c.restore(); }
  draw(c, dt, t) {
    const { g, u, bx, by, bw, bh } = this, now = performance.now(), live = g.live(), A = g.area, tt = Math.max(0, t); this.th.tick(t); if (this.pilot && live) this.play(t); const fl = flight(t); if (t > 0 && live && fl !== this.f0) { this.f0 = fl; this.left(); if (fl === FLY.length - 1) { g.fx.text(g.W / 2, by + bh + 22, 'Dernier vol, tout double', { size: 26, dur: 1.8, color: COL[1] }); g.sfx('go', { vol: .5 }); } const l = g.ids.filter(i => !g.outs?.includes(i)), low = Math.min(...l.map(i => g.scores[i] ?? 0)); if (l.length > 1 && (g.scores[g.id] ?? 0) === low && l.filter(i => (g.scores[i] ?? 0) === low).length === 1) this.on(-1, { up: 1 }); }
    if (this.puss && t > this.puss.end) this.shoo(); if (t > FLY[FLY.length - 1] && !this.off && t < 90) { this.off = true; this.left(); }
    // le vol : l'avion avance jusqu'au départ
    const from = FLY[Math.max(0, fl) - 1] ?? 0, to = nextFly(tt), k = clamp((tt - from) / (to - from), 0, 1), left = Math.max(0, to - tt), hot = left < 5 && live, W = Math.min(bw, A.w - 28) - 56, sx = A.x + (A.w - W - 56) / 2, y = this.sky; box(c, sx, y - 2, W, 4, 2, T.cell); box(c, sx, y - 2, W * k, 4, 2, hot ? COL[1] : T.sub); const pl = this.plane && now - this.plane < 700 ? (now - this.plane) / 700 : 0; if (pl) this.plan(c, sx + W + pl * 90, y - pl * pl * 70, 13, T.ink); this.plan(c, sx + W * k, y, 13 + (hot ? Math.sin(t * 14) * 1.5 : 0), hot ? COL[1] : T.ink); text(c, `${Math.ceil(left)} s`, sx + W + 34, y + 1, hot ? 18 : 15, hot ? COL[1] : T.sub, { w: 800 });
    if (hot && Math.ceil(left) !== this.tic) { this.tic = Math.ceil(left); g.sfx('tick', { vol: .5 }); if (this.tr.used) g.buzz('click'); }
    // le tapis
    const s = this.roll(tt) * u; c.save(); c.beginPath(); c.rect(A.x, by - 20, A.w, bh + 40); c.clip(); const X = this.side ? bx : A.x, w = this.side ? bw : A.w; box(c, X, by, w, bh, this.side ? 10 : 0, T.cell); const st = u * 1.6; c.fillStyle = T.panel; c.globalAlpha = .55; for (let i = -1; i * st < w + st; i++) { const x = X + i * st - ((s % st) + st) % st; if (x > X - 3 && x < X + w - 1) c.fillRect(x, by + 4, 2.5, bh - 12); } c.globalAlpha = 1; box(c, X, by + bh - 5, w, 9, 4, T.dark ? '#3A4250' : '#8E96A4'); for (let i = -1; i * st < w + st; i++) { const x = X + i * st - ((s % st) + st) % st; if (x > X + 3 && x < X + w - 3) dot(c, x, by + bh - .5, 2.6, T.bg); }
    if (this.side) { c.beginPath(); c.rect(X, by - 20, w, bh + 40); c.clip(); } for (const e of this.m) { if (this.held?.k === e[0]) continue; const p = this.where(e, tt); if (p.x > A.x + A.w + 40 || p.x + p.w < A.x - 40) continue; if (e[1] === CAT) cat(c, p.x + p.w / 2, p.y + p.h * .52, u * 1.15, t, false); else thing(c, e[1], flat(e[1]), p.x, p.y, u, { gold: e[3] }); } c.restore();
    // ma valise, et celle qui s'en va
    const b = clamp((now - this.born) / 300, 0, 1), o = this.at(), q = this.cell; if (b > 0) { c.save(); c.translate(0, (1 - ease.back(b)) * 60); c.globalAlpha = b; this.trunk(c, this.tr, o.x, o.y, q); c.globalAlpha = 1; if (this.perk) { const x = o.x + this.tr.w * q - 6, y1 = o.y - q * .2; box(c, x - 24, y1 - 12, 48, 24, 8, COL[3]); text(c, '+10', x, y1 + 1, 15, INK, { w: 800 }); } c.restore(); }
    if (this.puss) { const e = this.puss, z = ease.back(clamp((now - e.born - 250) / 250, 0, 1)), j = now - (e.hit ?? 0) < 200 ? Math.sin(now / 18) * 4 : 0, x = o.x + (e.x + 1) * q + j, y1 = o.y + (e.y + 1) * q; if (z > 0) { cat(c, x, y1, q * 1.08 * z, t, true); for (let i = 0; i < 3; i++) { const a = (t * .5 + i / 3) % 1; c.globalAlpha = Math.sin(a * Math.PI); text(c, 'z', x + q * (.5 + a * .5), y1 - q * (.6 + a * .9), 11 + a * 9, T.ink, { w: 800 }); } c.globalAlpha = 1; } }
    if (this.bye) { const e = this.bye, z = (now - e.t) / 1000; if (z > .85) this.bye = null; else { const m = ease.io(clamp((z - .32) / .5, 0, 1)), a = this.at(e.tr); c.save(); c.translate(this.cx, this.cy); c.translate(m * A.w * .42, -m * (this.cy - this.sky)); c.scale(1 - m * .85, 1 - m * .85); c.rotate(m * .4); c.translate(-this.cx, -this.cy); this.trunk(c, e.tr, a.x, a.y, q, clamp(z / .24, 0, 1)); c.restore(); } }
    // les mains
    this.slots.forEach((e, i) => { const full = now - (this.packed ?? -1e9) < 300; box(c, e.x, e.y, e.w, e.h, 16, full ? COL[1] : T.panel); const h = this.hand[i]; if (!h) { if (!this.held && t < 12) text(c, 'Main', e.x + e.w / 2, e.y + e.h / 2, 14, T.sub, { w: 600 }); return; } const p = TURN[h.i][h.r], z = Math.min((e.w - 16) / Math.max(p.w, p.h), 30); c.globalAlpha = h.wait ? .5 : 1; this.twist(c, h, e.x + e.w / 2, e.y + e.h / 2, z); c.globalAlpha = 1; });
    const B = this.btn, ok = live && this.tr.used > 0, pts = (this.tr.points + this.perk) * share(tt); box(c, B.x, B.y + 3, B.w, B.h, 16, ok ? shade(this.tr.full ? COL[1] : COL[2], -.28) : T.cell); box(c, B.x, B.y, B.w, B.h, 16, ok ? this.tr.full ? COL[1] : COL[2] : T.cell); text(c, 'Boucler', B.x + B.w / 2, B.y + (ok ? 19 : 29), 17, ok ? '#fff' : T.sub, { w: 700, max: B.w - 12 }); if (ok) text(c, `+${pts}`, B.x + B.w / 2, B.y + 40, 18, '#fff', { w: 800 });
    if (live && !this.tr.used && !this.held && t < 12 && !this.demo) aide(c, 'Glisse dans la valise', o.x + this.tr.w * q / 2, o.y + this.tr.h * q / 2);
    // ce que je tiens
    const h = this.held; if (h && h.i !== CAT) { if (h.far) { const a = this.aimed(h); if (this.tr.fits(h.i, h.r, a.x, a.y, this.veto)) for (const [dx, dy] of TURN[h.i][h.r].c) box(c, o.x + (a.x + dx) * q + 2, o.y + (a.y + dy) * q + 2, q - 4, q - 4, q * .14, shade(COL[KIND[h.i].c], .1), c.globalAlpha = .45); c.globalAlpha = h.wait ? .75 : 1; const p = TURN[h.i][h.r]; this.twist(c, h, a.X + p.w * q / 2, a.Y + p.h * q / 2, q); } else this.twist(c, h, h.slot !== undefined ? this.slots[h.slot].x + this.slots[h.slot].w / 2 : h.x, h.slot !== undefined ? this.slots[h.slot].y + this.slots[h.slot].h / 2 : h.y, h.slot !== undefined ? 26 : u * 1.15); c.globalAlpha = 1; }
    if (this.side) this.th.draw(c, g, t, B.y + B.h + 14, B.x + B.w / 2); else this.th.draw(c, g, t, A.y + 8, g.W / 2);
  }
  /** Une affaire centrée en x, y, qui finit de tourner. */
  twist(c, h, x, y, q) { const p = TURN[h.i][h.r], a = h.turn ? 1 - ease.out(clamp((performance.now() - h.turn) / 160, 0, 1)) : 0; c.save(); c.translate(x, y); c.rotate(-a * Math.PI / 2); thing(c, h.i, h.r, -p.w * q / 2, -p.h * q / 2, q, { gold: h.gold }); c.restore(); }
}
