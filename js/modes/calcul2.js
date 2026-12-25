import { T, COL, STONE, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { k01, io, pop, tip } from '../core/mini.js';
import { key, cell, gem, panel, fit, at, box, dot, line, now, since, born, inkOn } from '../core/kit.js';
import { big } from './calcul.js';

/* ---------- Vingt et un ----------
 * Des cartes à ranger dans quatre colonnes. Pile vingt et un, la colonne part. */
const VC = 4;
class Deck {
  constructor(seed) { this.r = rng(mix(seed, 2100)); this.l = []; this.c = Array.from({ length: VC }, () => []); this.score = 0; this.run = 0; }
  at(i) { while (this.l.length <= i) this.l.push(1 + Math.min(9, this.r.int(11))); return this.l[i]; }
  /** Les colonnes, pour l'aperçu des autres. */
  str() { let s = ''; for (let y = 0; y < 6; y++) for (let k = 0; k < VC; k++) s += y < this.c[k].length ? 2 : 0; return s; }
  sum(k) { return this.c[k].reduce((a, v) => a + v, 0); }
  put(k) { const v = this.l.shift() ?? 0; this.c[k].push(v); const s = this.sum(k), l = this.c[k]; if (s === 21) { this.run++; const p = Math.max(2, l.length) + this.run - 1; this.score += p; this.c[k] = []; return { v, s, p, l }; } if (s > 21) { this.run = 0; this.c[k] = []; return { v, s, l, p: 0 }; } if (l.length >= 6) { this.run++; const p = 5 + this.run; this.score += p; this.c[k] = []; return { v, s, p, l }; } return { v, s }; }
}
export const vingtun = {
  mini: [VC, 6], cells: true, id: 'vingtun', name: 'Vingt et un', cat: 'calcul', rule: 'Range les cartes. Une colonne qui fait vingt et un part, au-delà elle brûle.', secs: 75,
  how: 'Les mêmes cartes pour tous, dans le même ordre. Touche une colonne pour y poser la tienne. Vingt et un tout rond rapporte autant de points que de cartes, et plus encore quand tu enchaînes. Une colonne qui dépasse brûle et te fait perdre du temps.',
  art: Q(1.5, 4, 9.5, 'R', 2) + Q(13, 4, 9.5, 'B', 2) + big(6.3, 12, '2', '#fff', 9.5) + big(17.7, 12, '1', '#fff', 9.5) + L('M4 19.500H20', 'K', 2.4),
  demo: [3.6, (c, t) => { const l = [[1, 9, .3], [3, 6, .9], [1, 7, 1.5], [1, 5, 2.1]], n = l.filter(e => t > e[2]).length; for (let i = 0; i < 4; i++) box(c, 6 + i * 23, 30, 20, 62, 5, T.cell); const h = [0, 0, 0, 0], s = [0, 0, 0, 0]; l.forEach(([k, v, a]) => { if (t < a) return; const y = h[k]++, u = io(t, a, a + .25), gone = k === 1 ? k01(t, 2.6, 2.85) : 0; s[k] += v; gem(c, 7 + k * 23, lerp(4, 72 - y * 18, u), 18, v, k === 1 && t > 2.4 ? 5 : 2, 1 - gone); }); for (let i = 0; i < 4; i++) if (s[i] && !(i === 1 && t > 2.6)) text(c, String(s[i]), 16 + i * 23, 24, 12, T.ink, { w: 800 }); if (n < 4) { const [k, v, a] = l[n]; gem(c, 41, 2, 18, v, 2); tip(c, 16 + k * 23, 60, k01(t, a - .3, a - .05)); } }],
  client: g => new Vingt(g),
  bot(b) { const s = new Deck(b.seed); let at = 1.6; return { tick(t) { if (t < at || !b.live()) return; at = t + 1.9 - b.level * .9 + b.rng() * .6; const v = s.at(0); let k = -1, best = -1e9; for (let i = 0; i < VC; i++) { const n = s.sum(i) + v, w = n === 21 ? 99 : n > 21 ? -50 : (n === 11 || n === 10 || n === 12 ? 6 : 0) + (21 - n < 11 ? 3 : 0) - (n > 18 ? 4 : 0) + b.rng() * (6 - b.level * 5); if (w > best) { best = w; k = i; } } if (s.put(k).p === 0) at += .8; b.score(s.score); b.snap(s.str()); } }; },
};
class Vingt {
  constructor(g) { this.g = g; this.s = new Deck(g.seed); this.s.at(3); this.t = now(); this.gone = []; this.stop = 0; this.in = Array.from({ length: VC }, () => []); }
  layout() {
    const A = this.g.area, lie = !!this.g.bar, w = Math.min(lie ? A.w * .62 : A.w - 24, 440), q = w / VC; this.q = q; this.lie = lie; const x = lie ? A.x + A.w - w - 14 : A.x + (A.w - w) / 2, top = lie ? A.y + 38 : A.y + 150, h = Math.min(A.y + A.h - top - 6, q * 4.6);
    this.col = Array.from({ length: VC }, (_, i) => ({ x: x + i * q + 4, y: top, w: q - 8, h })); this.card = lie ? { x: A.x + (A.w - w - 14) / 2, y: A.y + A.h * .38, s: Math.min(110, A.h * .3, (A.w - w - 24) * .8) } : { x: A.w / 2, y: A.y + 52, s: 88 };
  }
  slot(k, i) { const o = this.col[k], z = Math.min(o.w - 8, 74), n = Math.min(z, (o.h - z - 12) / 5); return { x: o.x + (o.w - z) / 2, y: o.y + 6 + i * n, z }; }
  down(p) { const k = this.col.findIndex(o => p.x > o.x - 4 && p.x < o.x + o.w + 4 && p.y > o.y - 60); if (k >= 0) this.put(k); }
  key(e) { const k = +e.key - 1; if (k >= 0 && k < VC) this.put(k); }
  put(k) {
    if (now() < this.stop) return; const g = this.g, n = this.s.c[k].length, o = this.col[k], r = this.s.put(k); g.snap(this.s.str()); this.s.at(3); this.t = now(); this.in[k].push({ v: r.v, t: now() }); g.sfx('place'); g.buzz('click');
    if (r.p !== undefined) { const l = this.in[k]; this.in[k] = []; this.gone.push({ k, l, t: now(), ok: r.p > 0 }); const x = o.x + o.w / 2; if (r.p) { g.score(this.s.score); g.gain(r.p, x, o.y + 40, { size: 40 }); chord(Math.min(this.s.run, 6), 3, .8); g.sfx('pop', { when: .1 }); g.buzz('heavy'); l.forEach((e, i) => { const s = this.slot(k, i); g.fx.burst(s.x + s.z / 2, s.y + s.z / 2, 5, 6, 220, 9); }); } else { this.stop = now() + 900; g.sfx('bad'); g.buzz('twice'); g.fx.shake(12); g.fx.text(x, o.y + 40, String(r.s), { size: 34, color: COL[1] }); l.forEach((e, i) => { const s = this.slot(k, i); g.fx.fall(s.x, s.y, s.z, 2, i * .03); }); } } else g.note(2 + n, { vol: .5 });
  }
  draw(c, dt, t) {
    const g = this.g, n = now(), C = this.card, v = this.s.l, u = ease.out(since(this.t, 180)); this.col.forEach((o, k) => {
      const s = this.s.sum(k), can = 21 - s === v[0]; box(c, o.x, o.y, o.w, o.h, 13, T.panel); if (can && n > this.stop) { c.strokeStyle = COL[2]; c.lineWidth = 3.5; rrect(c, o.x + 2, o.y + 2, o.w - 4, o.h - 4, 11); c.stroke(); }
      if (s) text(c, String(s), o.x + o.w / 2, o.y - 15, 22, s > 11 ? T.ink : T.sub, { w: 800 });
      this.in[k].forEach((e, i) => { const p = this.slot(k, i), m = ease.out(since(e.t, 170)); gem(c, lerp(C.x - p.z / 2, p.x, m), lerp(C.y - p.z / 2, p.y, m), p.z, e.v, 2); });
    });
    this.gone = this.gone.filter(e => { const f = since(e.t, 260); if (e.ok) e.l.forEach((x, i) => { const p = this.slot(e.k, i); gem(c, p.x, p.y, p.z, x.v, 5, 1 - f); }); return f < 1; });
    c.globalAlpha = n < this.stop ? .4 : 1; const s = C.s; cell(c, C.x - s / 2 + (1 - u) * s * .9, C.y - s / 2, s, v[0], { col: T.ink, ink: T.bg, k: .55 + .45 * u }); cell(c, this.lie ? C.x - s * .25 : C.x + s * .74, this.lie ? C.y + s * .66 : C.y - s * .1, s * .5, v[1], { col: T.panel, k: u }); c.globalAlpha = 1;
  }
}

/* ---------- Un de plus ----------
 * Un groupe de nombres égaux qu'on touche se réunit en un seul, d'un cran plus haut. */
const PN = 5;
class UpSim {
  constructor(seed) { this.r = rng(mix(seed, 1010)); this.a = []; this.score = 0; this.top = 3; do this.a = Array.from({ length: PN * PN }, () => ({ v: this.pick() })); while (!this.moves().length); }
  pick() { const r = this.r(); return r < .42 ? 1 : r < .75 ? 2 : r < .95 || this.top < 5 ? 3 : 4; }
  group(i) { const v = this.a[i]?.v, l = [i], see = new Set(l); while (l.length) { const j = l.pop(), x = j % PN; for (const k of [x && j - 1, x < PN - 1 && j + 1, j - PN, j + PN]) if (k !== false && (k || j === 1 || j === PN) && this.a[k]?.v === v && !see.has(k)) { see.add(k); l.push(k); } } return [...see]; }
  moves() { const see = new Set(), o = []; this.a.forEach((_, i) => { if (see.has(i)) return; const l = this.group(i); l.forEach(j => see.add(j)); if (l.length > 1) o.push(l); }); return o; }
  tap(i) {
    const l = this.group(i); if (l.length < 2) return null; const v = this.a[i].v, p = v * l.length; this.score += p; if (v + 1 > this.top) this.top = v + 1; const gone = l.filter(j => j !== i).map(j => ({ j, e: this.a[j] })); for (const { j } of gone) this.a[j] = null; this.a[i].v++;
    for (let x = 0; x < PN; x++) { let w = PN - 1; for (let y = PN - 1; y >= 0; y--) { const e = this.a[y * PN + x]; if (!e) continue; this.a[y * PN + x] = null; this.a[w * PN + x] = e; w--; } for (let n = 1; w >= 0; w--, n++) this.a[w * PN + x] = { v: this.pick(), born: n }; } return { p, v: v + 1, gone, i };
  }
  str() { return this.a.map(e => 1 + (e.v - 1) % 7).join(''); }
}
export const plusun = {
  id: 'plusun', name: 'Un de plus', cat: 'calcul', rule: 'Touche des nombres égaux collés : ils n\'en font plus qu\'un, un cran plus haut.', secs: 80, mini: [PN, PN],
  how: 'Des un collés font un deux, des deux font un trois, et ainsi de suite. Tout se réunit là où tu as posé le doigt. Un groupe rapporte sa valeur pour chaque case : les grands nombres comptent bien plus que les petits.',
  art: Q(1.5, 12.5, 10, 'B', 2) + Q(12.5, 12.5, 10, 'B', 2) + Q(7, 1, 10, 'O', 2) + big(6.5, 20.6, '2', '#fff', 9) + big(17.5, 20.6, '2', '#fff', 9) + big(12, 9.2, '3', '#fff', 9),
  demo: [3.4, (c, t) => { const A = [1, 3, 2, 2, 2, 1, 1, 2, 3], G = [3, 4, 7, 2], a = io(t, .9, 1.15), b = io(t, 1.25, 1.5); for (let i = 0; i < 9; i++) { const x = 11 + i % 3 * 26, y = 11 + (i / 3 | 0) * 26, g = [3, 7].includes(i), f = b > 0 && [0, 1].includes(i); if (i === 4 && a >= 1) { gem(c, x, y, 26, 3, 4, pop(t, 1.1, .3)); continue; } if (g) { if (a < 1) gem(c, lerp(x, 37, a), lerp(y, 37, a), 26, 2, 3); continue; } if (i === 0 && b) { gem(c, x, y + 26 * b, 26, 1, 2); continue; } gem(c, x, y, 26, A[i], 1 + A[i]); } if (b > .5) { gem(c, 11, 11, 26, 3, 4, pop(t, 1.5)); gem(c, 37, 63, 26, 1, 2, pop(t, 1.5)); } if (t < 1) tip(c, 50, 50, k01(t, .55, .85)); }],
  client: g => new Plusun(g),
  bot(b) { const s = new UpSim(b.seed); let at = 2; return { tick(t) { if (t < at || !b.live()) return; at = t + 1.75 - b.level * .8 + b.rng() * .5; const l = s.moves(); if (!l.length) { Object.assign(s, { a: new UpSim(mix(b.seed, s.score)).a }); at += 1.5; } else { const w = l.sort((p, q) => s.a[q[0]].v * q.length - s.a[p[0]].v * p.length), g = w[b.rng() < b.level ? 0 : b.rng.int(w.length)]; s.tap(g.reduce((a, i) => i > a ? i : a)); } b.score(s.score); b.snap(s.str()); } }; },
};
class Plusun {
  constructor(g) { this.g = g; this.s = new UpSim(g.seed); this.t = now(); this.fly = []; this.stop = 0; this.s.a.forEach((e, i) => { e.x = i % PN; e.y = (i / PN | 0) - 6; }); g.snap(this.s.str()); }
  layout() { const A = this.g.area; this.G = fit({ x: 14, y: A.y + 8, w: A.w - 28, h: A.h - 16 }, PN, PN, 92, .38); }
  down(p) {
    const g = this.g, { x, y } = at(this.G, p), i = y * PN + x; if (x < 0 || y < 0 || x >= PN || y >= PN || now() < this.stop) return; const top = this.s.top, r = this.s.tap(i); if (!r) { g.sfx('tap', { rate: .7, vol: .6 }); this.no = { i, t: now() }; g.buzz('tick'); return; }
    const q = this.G.q, X = this.G.x + (x + .5) * q, Y = this.G.y + (y + .5) * q; for (const { j, e } of r.gone) this.fly.push({ v: e.v, x: j % PN, y: j / PN | 0, X: x, Y: y, t: now() }); this.s.a.forEach((e, k) => { if (e.x === undefined) { e.x = k % PN; e.y = -e.born; } }); this.hot = this.s.a.find(e => e.v === r.v && e.y !== undefined && Math.round(e.y) === y && e.x === x); if (this.hot) this.hot.t = now();
    g.score(this.s.score); g.gain(r.p, X, Y - q * .4, { size: clamp(20 + r.p * .7, 22, 48) }); g.note(Math.min(r.v * 2, 14)); g.sfx('pop', { vol: .7 }); g.buzz(r.gone.length > 3 ? 'heavy' : 'click'); g.fx.burst(X, Y, 1 + r.v % 7, 5 + r.gone.length * 2, 220, q * .16); g.snap(this.s.str());
    if (this.s.top > top && r.v > 4) { chord(r.v - 3, 4, .8); g.fx.ring(X, Y, q * 2, 1 + r.v % 7); } if (!this.s.moves().length) { this.stop = now() + 1400; this.dead = true; g.fx.text(g.W / 2, this.G.y + this.G.h / 2, 'Bloqué', { size: 40, dur: 1.3 }); g.sfx('crash'); g.fx.shake(12); g.buzz('fall'); }
  }
  draw(c, dt) {
    const { G, s, g } = this, q = G.q, n = now(); panel(c, G); if (this.dead && n > this.stop) { this.dead = false; s.a.forEach((e, i) => g.fx.fall(G.x + e.x * q, G.y + (i / PN | 0) * q, q, 1 + e.v % 7, Math.random() * .1)); s.a = new UpSim(mix(g.seed, s.score)).a; s.a.forEach((e, i) => { e.x = i % PN; e.y = (i / PN | 0) - 6; }); g.snap(s.str()); }
    c.save(); c.beginPath(); c.rect(G.x - 4, G.y - 5, G.w + 8, G.h + 10); c.clip(); s.a.forEach((e, i) => { const Y = i / PN | 0; if (e.y < Y) { e.vy = (e.vy ?? 0) + 60 * dt; e.y = Math.min(Y, e.y + e.vy * dt); if (e.y === Y) e.vy = 0; } const no = this.no?.i === i && n - this.no.t < 220 ? Math.sin((n - this.no.t) / 15) * 4 : 0; gem(c, G.x + e.x * q + no, G.y + e.y * q, q, e.v, 1 + e.v % 7, e.t ? .8 + .2 * born(e.t, 300) : 1); });
    this.fly = this.fly.filter(f => { const u = since(f.t, 130); if (u < 1) gem(c, G.x + lerp(f.x, f.X, u) * q, G.y + lerp(f.y, f.Y, u) * q, q, f.v, 1 + f.v % 7); return u < 1; }); c.restore();
  }
}

/* ---------- Sept ----------
 * Un jeton s'en va quand son nombre dit combien de jetons se touchent dans sa ligne ou sa colonne. */
const SN = 7;
class SevenSim {
  constructor(seed) { this.r = rng(mix(seed, 707)); this.hid = rng(mix(seed, 708)); this.c = Array.from({ length: SN }, () => []); this.score = 0; this.q = []; for (let i = 0; i < 9; i++) this.c[this.r.int(SN)].push({ v: 1 + this.r.int(SN) }); while (this.step(0)) ; this.score = 0; }
  next(i = 0) { while (this.q.length <= i) this.q.push(1 + this.r.int(SN)); return this.q[i]; }
  hits() { const o = []; this.c.forEach((l, x) => l.forEach((e, y) => { if (e.v > SN) return; if (e.v === l.length) return o.push([x, y]); let a = x, b = x; while (a > 0 && this.c[a - 1][y]) a--; while (b < SN - 1 && this.c[b + 1][y]) b++; if (b - a + 1 === e.v) o.push([x, y]); })); return o; }
  /** Une vague : ce qui part, et les pierres d'à côté qui se fendent. */
  step(k) { const h = this.hits(); if (!h.length) return null; const out = h.map(([x, y]) => ({ x, y, e: this.c[x][y] })), near = new Set(); for (const [x, y] of h) for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { const e = this.c[a]?.[b]; if (e && e.v > SN) near.add(e); } for (const e of near) e.v = e.v === 9 ? 8 : 1 + this.hid.int(SN); const dead = new Set(out.map(o => o.e)); this.c = this.c.map(l => l.filter(e => !dead.has(e))); this.score += h.length * k; return out; }
  drop(x, v = this.next()) { if (this.c[x].length >= SN) return null; const e = { v }; this.c[x].push(e); return e; }
  take() { this.next(); return this.q.shift(); }
  full() { return this.c.every(l => l.length >= SN); }
  str() { let s = ''; for (let y = SN - 1; y >= 0; y--) for (let x = 0; x < SN; x++) { const e = this.c[x][y]; s += e ? (e.v > SN ? 8 : e.v) : 0; } return s; }
}
export const sept = {
  id: 'sept', name: 'Sept', cat: 'calcul', rule: 'Un jeton part quand son nombre dit combien se touchent dans sa ligne ou sa colonne.', secs: 110, mini: [SN, SN], aim: true, last: false,
  how: 'Lâche les jetons dans les colonnes. Un trois disparaît s\'il est dans une rangée ou une pile de trois, un cinq dans une rangée de cinq. Les suites s\'enchaînent et rapportent de plus en plus, et chaque suite envoie des pierres chez un adversaire. Une pierre se fend quand on fait partir ses voisins.',
  art: O(5, 18.500, 4, 'R') + O(12.5, 18.5, 4, 'Y') + O(20, 18.500, 4, 'B') + O(12.500, 6.5, 5.5, 'V') + big(12.5, 9.7, '3', '#fff', 9),
  demo: [3.4, (c, t) => { grid7(c); const y = lerp(8, 74, ease.io(k01(t, .5, 1))), go = k01(t, 1.4, 1.65), P = [[1, 5], [2, 1]]; P.forEach(([x, v]) => coin7(c, 14 + x * 24, 74, 11, v)); coin7(c, 86, 74, 11, 7); coin7(c, 86, 50, 11, 2); if (go < 1) coin7(c, 14, y, 11 * (1 - go), 4); const f = t > 1.7; if (t > 1.2 && t < 1.7) { c.strokeStyle = T.ink; c.lineWidth = 2.4; rrect(c, 1, 61, 98, 26, 13); c.stroke(); } if (f && t < 2.7) text(c, '+4', 14, 62, 15, T.ink, { w: 800 }); if (t < 1) tip(c, 14, 30, k01(t, .2, .45)); }],
  client: g => new Sept(g),
  bot(b) {
    const s = new SevenSim(b.seed); let at = 2.2, k = 0; const clone = () => { const n = Object.create(SevenSim.prototype); n.c = s.c.map(l => l.map(e => ({ v: e.v }))); n.hid = rng(5); n.score = 0; return n; };
    return { on(_, d) { if (d.a) for (let i = 0; i < d.a; i++) { const l = s.c.filter(l => l.length < SN); if (l.length) b.rng.pick(l).unshift({ v: 9 }); } }, tick(t) {
      if (t < at || !b.live()) return; at = t + 2.5 - b.level * 1.2 + b.rng() * .6; if (s.full()) { s.c = s.c.map(() => []); at += 1.8; return; } const v = s.take(); let best = -1, w = -1e9; for (let x = 0; x < SN; x++) { const n = clone(); if (!n.drop(x, v)) continue; let m = 1; while (n.step(m)) m++; const q = n.score * 3 - s.c[x].length * .7 + b.rng() * (5 - 4 * b.level); if (q > w) { w = q; best = x; } } s.drop(best, v); let m = 1; while (s.step(m)) m++; b.score(s.score); b.snap(s.str()); if (m > 2) { const f = b.foes(); if (f.length) b.to(f[k++ % f.length], { a: Math.min(m - 2, 4) }); }
    } };
  },
};
const grid7 = c => { for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) dot(c, 14 + x * 24, 26 + y * 24, 11, T.cell); };
const coin7 = (c, x, y, r, v, k = 1) => { r *= k; if (r < 1) return; dot(c, x, y, r, COL[v > SN ? STONE : v]); if (v <= SN) text(c, String(v), x, y + r * .06, r, inkOn(v), { w: 800 }); else if (v === 8) line(c, T.bg, r * .12, [x - r * .3, y - r * .5], [x + r * .1, y - r * .1], [x - r * .15, y + r * .1], [x + r * .25, y + r * .5]); };
class Sept {
  constructor(g) { this.g = g; this.s = new SevenSim(g.seed); this.s.next(2); this.m = 0; this.when = 0; this.stop = 0; this.pop = []; this.t = now(); this.over = null; this.s.c.forEach((l, x) => l.forEach((e, y) => { e.s = y + 7; })); g.snap(this.s.str()); }
  layout() { const A = this.g.area, lie = !!this.g.bar; this.lie = lie; this.G = fit(lie ? { x: A.x + 92, y: A.y, w: A.w - 104, h: A.h } : { x: 14, y: A.y + 74, w: A.w - 28, h: A.h - 84 }, SN, SN, 72, .4); this.top = lie ? { x: this.G.x - 54, y: A.y + A.h * .4 } : { x: this.G.x + this.G.w / 2, y: this.G.y - 42 }; }
  on(_, d) { if (!d.a) return; const g = this.g; for (let i = 0; i < d.a; i++) { const l = this.s.c.filter(l => l.length < SN); if (!l.length) break; const c = l[Math.random() * l.length | 0]; c.forEach(e => e.s -= 1); c.unshift({ v: 9, s: -1 }); } g.sfx('hit'); g.buzz('heavy'); g.fx.shake(9); if (!this.m) { this.m = 1; this.when = now() + 260; } g.snap(this.s.str()); }
  col(p) { const x = Math.floor((p.x - this.G.x) / this.G.q); return x >= 0 && x < SN ? x : null; }
  down(p) { this.hold = p.id; this.x = this.col(p) ?? this.x; }
  move(p) { if (this.hold === p.id) this.x = this.col(p) ?? this.x; }
  up(p) { if (this.hold !== p.id) return; this.hold = null; const x = this.col(p); this.x = null; if (x !== null) this.put(x); }
  cancel() { this.hold = null; this.x = null; }
  key(e) { const x = +e.key - 1; if (x >= 0 && x < SN) this.put(x); }
  put(x) { const g = this.g; if (this.m || now() < this.stop) return; if (this.s.c[x].length >= SN) { g.sfx('bad', { vol: .5 }); return; } const e = this.s.drop(x, this.s.take()); this.s.next(2); e.s = SN + .6; this.t = now(); this.m = 1; this.when = now() + 330; g.sfx('drop', { vol: .7 }); g.buzz('click'); g.snap(this.s.str()); }
  draw(c, dt) {
    const { g, s, G } = this, q = G.q, n = now(), r = q * .46; if (this.m && n > this.when) { const o = s.step(this.m); if (o) { const v = o.length * this.m; g.score(s.score); for (const e of o) { const X = G.x + (e.x + .5) * q, Y = G.y + (SN - .5 - e.y) * q; g.fx.burst(X, Y, e.e.v, 8, 230, q * .17); this.pop.push({ X, Y, v: e.e.v, t: n }); } const e = o[0]; g.gain(v, G.x + (e.x + .5) * q, G.y + (SN - .5 - e.y) * q, { size: 22 + this.m * 6 }); chord(Math.min(this.m + 1, 8), Math.min(o.length, 4), .7); g.sfx('pop', { rate: 1 + this.m * .08 }); g.buzz(this.m > 1 ? 'heavy' : 'click'); if (this.m > 1) g.fx.shake(this.m * 3); this.m++; this.when = n + 330; g.snap(s.str()); } else { if (this.m > 2) { const f = g.foe(); if (f !== null) { const a = Math.min(this.m - 2, 4), t = g.foeAt(f); g.to(f, { a }); g.fx.fly(G.x + G.w / 2, G.y + G.h / 2, t.x, t.y, 8, a, 24); g.sfx('pass', { vol: .7 }); } } this.m = 0; if (s.full()) { this.stop = n + 1700; s.c.forEach((l, x) => l.forEach((e, y) => g.fx.fall(G.x + x * q, G.y + (SN - 1 - y) * q, q * .9, Math.min(e.v, 8), Math.random() * .2))); s.c = s.c.map(() => []); g.fx.text(g.W / 2, G.y + G.h * .4, 'Plein', { size: 42, dur: 1.4 }); g.sfx('crash'); g.buzz('fall'); g.fx.shake(14); g.snap(s.str()); } } }
    panel(c, G); if (this.x != null) box(c, G.x + this.x * q + 1, G.y, q - 2, G.h, q * .3, T.line); for (let y = 0; y < SN; y++) for (let x = 0; x < SN; x++) dot(c, G.x + (x + .5) * q, G.y + (y + .5) * q, r, T.cell);
    c.save(); c.beginPath(); c.rect(G.x - 3, G.y - 3, G.w + 6, G.h + 6); c.clip(); s.c.forEach((l, x) => l.forEach((e, y) => { if (e.s > y) { e.vs = (e.vs ?? 0) + 75 * dt; e.s = Math.max(y, e.s - e.vs * dt); if (e.s === y) e.vs = 0; } else if (e.s < y) e.s = Math.min(y, e.s + dt * 12); coin7(c, G.x + (x + .5) * q, G.y + (SN - .5 - e.s) * q, r, e.v); })); c.restore();
    this.pop = this.pop.filter(p => { const u = since(p.t, 190); coin7(c, p.X, p.Y, r * (1 + u * .25), p.v, 1 - u); return u < 1; });
    const u = ease.out(since(this.t, 200)), X = this.x != null && !this.lie ? G.x + (this.x + .5) * q : this.top.x; this.hx = lerp(this.hx ?? X, X, Math.min(1, dt * 22)); c.globalAlpha = this.m || n < this.stop ? .55 : 1; coin7(c, this.lie ? this.top.x : this.hx, this.top.y, Math.max(26, r * 1.15), s.next(0), .6 + .4 * u); c.globalAlpha = .7; coin7(c, this.lie ? this.top.x : G.x + G.w - 18, this.top.y + (this.lie ? 62 : 4), 16, s.next(1)); c.globalAlpha = 1;
  }
}
