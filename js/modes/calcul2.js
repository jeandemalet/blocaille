import { T, COL, SLOT, STONE, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { k01, io, pop, tip } from '../core/mini.js';
import { key, cell, gem, panel, fit, at, box, dot, line, now, since, born, inkOn } from '../core/kit.js';
import { big } from './calcul.js';
import { Rush, shot, struck } from './coups.js';
import { doigt } from './aide.js';

/* ---------- Vingt et un ----------
 * Des cartes à ranger dans quatre colonnes. Pile vingt et un, la colonne part. Un as vaut un ou onze, une poche garde une carte de côté. */
const VC = 4, VSECS = 75, ACE = 11;
class Deck {
  constructor(seed) { this.r = rng(mix(seed, 2100)); this.rb = rng(mix(seed, 2102)); this.l = []; this.c = Array.from({ length: VC }, () => []); this.score = 0; this.run = 0; this.pocket = null; this.wins = 0; }
  at(i) { while (this.l.length <= i) { const k = this.r(), v = 1 + Math.min(9, this.r.int(11)), gold = this.r() < .1; this.l.push({ v: k < .09 ? ACE : v, gold }); } return this.l[i]; }
  /** Les colonnes, pour l'aperçu des autres. */
  str() { let s = ''; for (let y = 0; y < 6; y++) for (let k = 0; k < VC; k++) { const e = this.c[k][y]; s += e ? e.grey ? 8 : e.gold ? 3 : 2 : 0; } return s; }
  /** Le total : chaque as passe de onze à un s'il ferait déborder. */
  tot(l) { let s = 0, n = 0; for (const e of l) { s += e.v; if (e.v === ACE) n++; } while (s > 21 && n) { s -= 10; n--; } return s; }
  sum(k) { return this.tot(this.c[k]); }
  would(k, e) { return this.tot([...this.c[k], e]); }
  swap() { const e = this.l.shift(); if (this.pocket) this.l.unshift(this.pocket); this.pocket = e; this.at(3); }
  /** Une carte grise tombe chez moi, sans jamais rien brûler. */
  recv() { const v = 2 + this.rb.int(5), o = []; for (let k = 0; k < VC; k++) if (this.c[k].length && this.c[k].length < 5 && this.sum(k) + v < 21) o.push(k); const k = o.length ? this.rb.pick(o) : [...this.c.keys()].find(k => !this.c[k].length) ?? null; if (k === null) return null; const e = { v, grey: true }; this.c[k].push(e); return { k, e }; }
  /** La meilleure colonne pour une carte ; lv de 0 à 1, plus ou moins sûr de lui. */
  best(e, rnd, lv) { let k = -1, m = -1e9; for (let i = 0; i < VC; i++) { const n = this.would(i, e), w = n === 21 ? 99 + this.c[i].length * 4 : n > 21 ? -50 + this.c[i].length : (n === 11 || n === 10 || n === 12 ? 6 : 0) + (21 - n < 11 ? 3 : 0) - (n > 18 ? 4 : 0) + rnd() * (6 - lv * 5); if (w > m) { m = w; k = i; } } return { k, m }; }
  put(k, x2 = 1) {
    const e = this.l.shift(); this.c[k].push(e); const s = this.sum(k), l = this.c[k], six = l.length >= 6; if (s < 21 && !six) return { e, s }; this.c[k] = []; if (s > 21) { this.run = 0; return { e, s, l, p: 0 }; }
    this.run++; this.wins++; const p = ((six ? 6 : Math.max(2, l.length)) + this.run - 1 + l.filter(e => e.gold).length * 3) * x2; this.score += p; return { e, s, p, l, hit: l.length >= 4 };
  }
}
/** Une carte : crème pour l'as, jaune si elle est dorée, grise si elle vient d'un autre. */
const vcard = (c, x, y, z, e, k = 1, won) => { if (k <= .02) return; const col = won ? 5 : e.grey ? 8 : e.gold ? 3 : e.v === ACE ? 7 : 2; gem(c, x, y, z, e.v === ACE ? 'A' : e.v, col, k); };
export const vingtun = {
  mini: [VC, 6], cells: true, aim: true, id: 'vingtun', name: 'Vingt et un', cat: 'calcul', rule: 'Range les cartes. Une colonne qui fait vingt et un part, au-delà elle brûle.', secs: VSECS,
  how: 'Les mêmes cartes pour tous, dans le même ordre. Touche une colonne pour y poser la tienne, touche la carte pour la garder en poche. L\'as vaut un ou onze, comme ça t\'arrange. Vingt et un rapporte autant que de cartes, plus à chaque fois que tu enchaînes, et trois de plus par carte dorée. Avec quatre cartes ou plus, tu envoies une carte grise dans une colonne d\'un autre. Une colonne qui dépasse brûle.',
  art: Q(1.5, 4, 9.5, 'R', 2) + Q(13, 4, 9.5, 'B', 2) + big(6.3, 12, '2', '#fff', 9.5) + big(17.7, 12, '1', '#fff', 9.5) + L('M4 19.500H20', 'K', 2.4),
  demo: [3.6, (c, t) => { const l = [[1, 9, .3], [3, 6, .9], [1, 11, 1.5], [1, 1, 2.1]], n = l.filter(e => t > e[2]).length; for (let i = 0; i < 4; i++) box(c, 6 + i * 23, 30, 20, 62, 5, T.cell); const h = [0, 0, 0, 0], s = [0, 0, 0, 0]; l.forEach(([k, v, a]) => { if (t < a) return; const y = h[k]++, u = io(t, a, a + .25), gone = k === 1 ? k01(t, 2.6, 2.85) : 0; s[k] += v; vcard(c, 7 + k * 23, lerp(4, 72 - y * 18, u), 18, { v }, 1 - gone, k === 1 && t > 2.4); }); for (let i = 0; i < 4; i++) if (s[i] && !(i === 1 && t > 2.6)) text(c, String(s[i]), 16 + i * 23, 24, 12, T.ink, { w: 800 }); if (n < 4) { const [k, v, a] = l[n]; vcard(c, 41, 2, 18, { v }); tip(c, 16 + k * 23, 60, k01(t, a - .3, a - .05)); } }],
  client: g => new Vingt(g),
  bot(b) {
    const s = new Deck(b.seed); let at = 1.6; s.at(3); const best = e => s.best(e, b.rng, b.level);
    return {
      on(_, d) { if (d?.a && s.recv()) b.snap(s.str()); },
      tick(t) { if (t < at || !b.live()) return; at = t + 1.9 - b.level * .9 + b.rng() * .6; let p = best(s.at(0)); if (b.rng() < b.level && p.m < 20) { const o = best(s.pocket ?? s.at(1)); if (o.m > p.m + 8 || p.m < 0 && !s.pocket) { s.swap(); at -= .5; b.snap(s.str()); return; } } const r = s.put(p.k, t > VSECS - 15 ? 2 : 1); s.at(3); if (r.p === 0) at += .8; b.score(s.score); b.snap(s.str()); if (r.hit) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } },
    };
  },
};
class Vingt {
  constructor(g) { this.g = g; this.s = new Deck(g.seed); this.s.at(3); this.t = now(); this.gone = []; this.stop = 0; this.in = Array.from({ length: VC }, () => []); this.rush = new Rush(g, VSECS); }
  layout() {
    const A = this.g.area, lie = !!this.g.bar, w = Math.min(lie ? A.w * .62 : A.w - 24, 440), q = w / VC; this.q = q; this.lie = lie; const x = lie ? A.x + A.w - w - 14 : A.x + (A.w - w) / 2, top = lie ? A.y + 38 : A.y + 150, h = Math.min(A.y + A.h - top - 6, q * 4.6);
    this.col = Array.from({ length: VC }, (_, i) => ({ x: x + i * q + 4, y: top, w: q - 8, h })); const s = lie ? Math.min(110, A.h * .3, (A.w - w - 24) * .8) : 88, cx = lie ? A.x + (A.w - w - 14) / 2 : A.w / 2, cy = lie ? A.y + A.h * .34 : A.y + 52; this.card = { x: cx, y: cy, s }; const z = s * .6; this.pk = lie ? { x: cx - z * 1.08, y: cy + s * .72, z } : { x: cx - s * .74 - z, y: cy - z / 2, z }; this.nx = lie ? { x: cx + z * .12, y: cy + s * .72, z } : { x: cx + s * .74, y: cy - z / 2, z };
  }
  slot(k, i) { const o = this.col[k], z = Math.min(o.w - 8, 74), n = Math.min(z, (o.h - z - 12) / 5); return { x: o.x + (o.w - z) / 2, y: o.y + 6 + i * n, z }; }
  down(p) { const C = this.card, P = this.pk; if (p.x > P.x - 8 && p.x < P.x + P.z + 8 && p.y > P.y - 8 && p.y < P.y + P.z + 8 || Math.abs(p.x - C.x) < C.s / 2 && Math.abs(p.y - C.y) < C.s / 2) return this.swap(); const k = this.col.findIndex(o => p.x > o.x - 4 && p.x < o.x + o.w + 4 && p.y > o.y - 34); if (k >= 0) this.put(k); }
  key(e) { const k = +e.key - 1; if (k >= 0 && k < VC) this.put(k); if (e.key === ' ') this.swap(); }
  swap() { if (now() < this.stop) return; this.s.swap(); this.t = this.pt = now(); this.g.sfx('pick', { vol: .7 }); this.g.buzz('tick'); }
  on(f, d) { if (!d?.a) return; const r = this.s.recv(), g = this.g; if (!r) return; const p = this.slot(r.k, this.in[r.k].length), q = g.foeAt(f); this.in[r.k].push({ ...r.e, t: now(), from: q }); struck(g, f, { x: p.x + p.z / 2, y: p.y + p.z / 2 }); g.snap(this.s.str()); }
  put(k) {
    if (now() < this.stop) return; const g = this.g, n = this.s.c[k].length, o = this.col[k], r = this.s.put(k, this.rush.k); g.snap(this.s.str()); this.s.at(3); this.t = now(); this.in[k].push({ ...r.e, t: now() }); g.sfx('place'); g.buzz('click'); if (r.p === undefined) { g.note(2 + n, { vol: .5 }); return; }
    const l = this.in[k], x = o.x + o.w / 2; this.in[k] = []; this.gone.push({ k, l, t: now(), ok: r.p > 0 }); if (r.p) { g.score(this.s.score); g.gain(r.p, x, o.y + 40, { size: 40 }); chord(Math.min(this.s.run, 6), 3, .8); g.sfx('pop', { when: .1 }); g.buzz('heavy'); l.forEach((e, i) => { const s = this.slot(k, i); g.fx.burst(s.x + s.z / 2, s.y + s.z / 2, e.gold ? 3 : 5, e.gold ? 14 : 6, 220, 9); }); if (r.hit) shot(g, { x, y: o.y + 60 }); }
    else { this.stop = now() + 900; g.sfx('bad'); g.buzz('twice'); g.fx.shake(12); g.fx.text(x, o.y + 40, String(r.s), { size: 34, color: COL[1] }); l.forEach((e, i) => { const s = this.slot(k, i); g.fx.fall(s.x, s.y, s.z, e.grey ? 8 : e.gold ? 3 : 2, i * .03); }); }
  }
  draw(c, dt, t) {
    if (this.pilot && this.g.live() && now() > (this.pn ?? 0)) { this.pn = now() + 1000; const p = this.s.best(this.s.at(0), Math.random, 1); if (p.m < 0 && !this.s.pocket) this.swap(); else this.put(p.k); }
    this.rush.look(t); const g = this.g, n = now(), C = this.card, v = this.s.l, P = this.pk, N = this.nx, u = ease.out(since(this.t, 180)); this.col.forEach((o, k) => {
      const s = this.s.sum(k); box(c, o.x, o.y, o.w, o.h, 13, T.panel); if (this.s.wins < 3 && this.s.would(k, v[0]) === 21 && n > this.stop) { c.strokeStyle = COL[2]; c.lineWidth = 3.5; rrect(c, o.x + 2, o.y + 2, o.w - 4, o.h - 4, 11); c.stroke(); }
      if (s) text(c, String(s), o.x + o.w / 2, o.y - 15, 22, s > 11 ? T.ink : T.sub, { w: 800 });
      this.in[k].forEach((e, i) => { const p = this.slot(k, i), m = ease.out(since(e.t, e.from ? 360 : 170)), f = e.from ?? C; vcard(c, lerp(f.x - p.z / 2, p.x, m), lerp(f.y - p.z / 2, p.y, m), p.z, e); });
    });
    this.gone = this.gone.filter(e => { const f = since(e.t, 260); if (e.ok) e.l.forEach((x, i) => { const p = this.slot(e.k, i); vcard(c, p.x, p.y, p.z, x, 1 - f, !x.gold); }); return f < 1; });
    c.globalAlpha = n < this.stop ? .4 : 1; const s = C.s, big = v[0], col = big.gold ? COL[3] : big.v === ACE ? COL[7] : T.ink; cell(c, C.x - s / 2 + (1 - u) * s * .9, C.y - s / 2, s, big.v === ACE ? 'A' : big.v, { col, ink: big.gold ? '#16181D' : big.v === ACE ? '#fff' : T.bg, k: .55 + .45 * u }); const nx = v[1]; cell(c, N.x, N.y, N.z, nx.v === ACE ? 'A' : nx.v, { col: T.panel, ink: nx.gold ? T.dark ? COL[3] : '#A97814' : T.ink, k: u });
    box(c, P.x + 1.5, P.y + 1.5, P.z - 3, P.z - 3, P.z * .17, T.cell); const e = this.s.pocket, z = P.z - 8; if (e) vcard(c, P.x + 4, P.y + 4, z, e, .7 + .3 * born(this.pt, 220)); else text(c, 'poche', P.x + P.z / 2, P.y + P.z / 2, Math.min(13, P.z * .25), T.sub, { w: 600 }); c.globalAlpha = 1; this.rush.draw(c, this.lie ? C.x + s * .74 : g.W - 34, this.lie ? C.y - s * .4 : C.y - s * .62 + 8);
  }
}

/* ---------- Un de plus ----------
 * Un groupe de nombres égaux qu'on touche se réunit en un seul, d'un cran plus haut. Le premier à fabriquer un nombre jamais vu le prend. */
const PN = 5, ROCK = 0, FIRST = { 5: 15, 6: 30, 7: 45, 8: 70, 9: 100 };
class UpSim {
  constructor(seed) { this.seed = seed; this.r = rng(mix(seed, 1010)); this.rb = rng(mix(seed, 1012)); this.score = 0; this.top = 3; this.fresh(); }
  /** Une grille neuve ; le plus grand nombre déjà fait garde sa place. */
  fresh() { const keep = this.a ? Math.max(...this.a.map(e => e.v)) : 0; do { this.a = Array.from({ length: PN * PN }, () => this.tile()); if (keep > 4) this.a[PN * PN - 3] = { v: keep }; } while (!this.moves().length); }
  pick() { const r = this.r(); return r < .42 ? 1 : r < .75 ? 2 : r < .95 || this.top < 5 ? 3 : 4; }
  tile() { return { v: this.pick(), gold: this.r() < .05 }; }
  group(i) { const v = this.a[i]?.v, l = [i], see = new Set(l); while (l.length) { const j = l.pop(), x = j % PN; for (const k of [x ? j - 1 : -1, x < PN - 1 ? j + 1 : -1, j - PN, j + PN]) if (this.a[k]?.v === v && !see.has(k)) { see.add(k); l.push(k); } } return [...see]; }
  moves() { const see = new Set(), o = []; this.a.forEach((e, i) => { if (see.has(i) || e.v === ROCK) return; const l = this.group(i); l.forEach(j => see.add(j)); if (l.length > 1) o.push(l); }); return o; }
  /** Une pierre remplace un petit nombre, jamais le plus grand. */
  recv() { const m = Math.max(...this.a.map(e => e.v)), o = [...this.a.keys()].filter(i => this.a[i].v !== ROCK && this.a[i].v < m), i = this.rb.pick(o); this.a[i].v = ROCK; this.a[i].gold = false; return i; }
  tap(i) {
    if (this.a[i].v === ROCK) return null; const l = this.group(i); if (l.length < 2) return null; const v = this.a[i].v, gold = l.some(j => this.a[j].gold), p = v * l.length * (gold ? 2 : 1); this.score += p; if (v + 1 > this.top) this.top = v + 1; const gone = l.filter(j => j !== i).map(j => ({ j, e: this.a[j] })), rocks = new Set(); for (const j of l) for (const k of [j % PN ? j - 1 : -1, j % PN < PN - 1 ? j + 1 : -1, j - PN, j + PN]) if (this.a[k]?.v === ROCK) rocks.add(k); for (const { j } of gone) this.a[j] = null; this.a[i].v++; this.a[i].gold = false; const broke = [...rocks]; for (const k of broke) this.a[k] = null;
    for (let x = 0; x < PN; x++) { let w = PN - 1; for (let y = PN - 1; y >= 0; y--) { const e = this.a[y * PN + x]; if (!e) continue; this.a[y * PN + x] = null; this.a[w * PN + x] = e; w--; } for (let n = 1; w >= 0; w--, n++) this.a[w * PN + x] = { ...this.tile(), born: n }; } return { p, v: v + 1, gone, i, gold, broke, hit: l.length >= 5 };
  }
  /** Le coup d'un robot : le plus payant, ou un au hasard. */
  best(rnd, lv) { const l = this.moves().sort((p, q) => this.a[q[0]].v * q.length - this.a[p[0]].v * p.length); if (!l.length) return null; const g = l[rnd() < lv ? 0 : Math.floor(rnd() * l.length)]; return Math.max(...g); }
  str() { return this.a.map(e => e.v === ROCK ? 8 : 1 + (e.v - 1) % 7).join(''); }
}
export const plusun = {
  id: 'plusun', name: 'Un de plus', cat: 'calcul', rule: 'Touche des nombres égaux collés : ils n\'en font plus qu\'un, un cran plus haut.', secs: 80, mini: [PN, PN], aim: true,
  how: 'Des un collés font un deux, des deux font un trois. Tout se réunit là où tu as posé le doigt. Un groupe rapporte sa valeur pour chaque case, le double s\'il contient une case dorée. En haut, les grands nombres à prendre : le premier de vous qui fabrique un cinq, un six, un sept l\'emporte avec ses points. Cinq cases d\'un coup envoient une pierre chez un autre, elle casse quand un groupe part à côté.',
  art: Q(1.5, 12.5, 10, 'B', 2) + Q(12.5, 12.5, 10, 'B', 2) + Q(7, 1, 10, 'O', 2) + big(6.5, 20.6, '2', '#fff', 9) + big(17.5, 20.6, '2', '#fff', 9) + big(12, 9.2, '3', '#fff', 9),
  demo: [3.4, (c, t) => { const A = [1, 3, 2, 2, 2, 1, 1, 2, 3], G = [3, 4, 7, 2], a = io(t, .9, 1.15), b = io(t, 1.25, 1.5); for (let i = 0; i < 9; i++) { const x = 11 + i % 3 * 26, y = 11 + (i / 3 | 0) * 26, g = [3, 7].includes(i), f = b > 0 && [0, 1].includes(i); if (i === 4 && a >= 1) { gem(c, x, y, 26, 3, 4, pop(t, 1.1, .3)); continue; } if (g) { if (a < 1) gem(c, lerp(x, 37, a), lerp(y, 37, a), 26, 2, 3); continue; } if (i === 0 && b) { gem(c, x, y + 26 * b, 26, 1, 2); continue; } gem(c, x, y, 26, A[i], 1 + A[i]); } if (b > .5) { gem(c, 11, 11, 26, 3, 4, pop(t, 1.5)); gem(c, 37, 63, 26, 1, 2, pop(t, 1.5)); } if (t < 1) tip(c, 50, 50, k01(t, .55, .85)); }],
  // Le serveur retient seulement qui a fait chaque grand nombre le premier
  server(s) { const by = {}; return { on(id, d) { const v = d?.top; if (!FIRST[v] || by[v] || !s.ids.includes(id)) return; by[v] = id; s.all({ first: v, id }); } }; },
  client: g => new Plusun(g),
  bot(b) {
    const s = new UpSim(b.seed); let at = 2, plus = 0; return {
      on(_, d) { if (d?.first && d.id === b.id) plus += FIRST[d.first]; else if (d?.a) { s.recv(); b.snap(s.str()); } },
      tick(t) { if (t < at || !b.live()) return; at = t + 1.75 - b.level * .8 + b.rng() * .5; const i = s.best(b.rng, b.level); if (i === null) { s.fresh(); at += 1.5; } else { const r = s.tap(i); if (FIRST[r.v]) b.send({ top: r.v }); if (r.hit) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } } b.score(s.score + plus); b.snap(s.str()); },
    };
  },
};
class Plusun {
  constructor(g) { this.g = g; this.s = new UpSim(g.seed); this.t = now(); this.fly = []; this.stop = 0; this.plus = 0; this.first = {}; this.s.a.forEach((e, i) => { e.x = i % PN; e.y = (i / PN | 0) - 6; }); g.snap(this.s.str()); }
  layout() { const A = this.g.area, lie = this.lie = !!this.g.bar, z = this.z = lie ? Math.min(52, (A.h - 16) / 5.4) : Math.min(50, (A.w - 40) / 5.6); this.G = lie ? fit({ x: A.x + z + 40, y: A.y + 4, w: A.w - z - 54, h: A.h - 8 }, PN, PN, 92, .38) : fit({ x: 14, y: A.y + z + 34, w: A.w - 28, h: A.h - z - 42 }, PN, PN, 92, .3); }
  /** Où se trouve, dans l'échelle, le nombre v à prendre. */
  rung(v) { const z = this.z, G = this.G, i = v - 5; return this.lie ? { x: G.x - z - 24, y: G.y + G.h / 2 + (1.5 - i) * z * 1.06 } : { x: G.x + G.w / 2 + (i - 2.5) * z * 1.12 + z * .06, y: G.y - z - 26 }; }
  on(f, d) {
    const g = this.g, s = this.s; if (d?.first) { this.first[d.first] = { id: d.id, t: now() }; const p = this.rung(d.first), z = this.z / 2, me = d.id === g.id; g.fx.burst(p.x + z, p.y + z, SLOT[d.id], 16, 280, 9); if (me) { const v = FIRST[d.first]; this.plus += v; g.score(s.score + this.plus); g.gain(v, p.x + z, p.y + z * 2.6, { size: 34, color: COL[SLOT[g.id]] }); chord(d.first - 1, 5, .9); g.buzz('heavy'); } else { g.sfx('steal', { vol: .6 }); g.fx.text(p.x + z, p.y + z * 2.7, g.name(d.id), { size: 17, color: g.color(d.id), dur: 1.2 }); } return; }
    if (!d?.a || this.dead) return; const i = s.recv(), q = this.G.q; s.a[i].t = now(); struck(g, f, { x: this.G.x + (i % PN + .5) * q, y: this.G.y + ((i / PN | 0) + .5) * q }); g.snap(s.str()); this.check();
  }
  check() { const g = this.g; if (this.dead || this.s.moves().length) return; this.stop = now() + 1400; this.dead = true; g.fx.text(this.G.x + this.G.w / 2, this.G.y + this.G.h / 2, 'Bloqué', { size: 40, dur: 1.3 }); g.sfx('crash'); g.fx.shake(12); g.buzz('fall'); }
  down(p) { const { x, y } = at(this.G, p); if (x < 0 || y < 0 || x >= PN || y >= PN || now() < this.stop) return; this.tap(y * PN + x); }
  tap(i) {
    const g = this.g, x = i % PN, y = i / PN | 0, r = this.s.tap(i); if (!r) { g.sfx('tap', { rate: .7, vol: .6 }); this.no = { i, t: now() }; g.buzz('tick'); return; }
    const q = this.G.q, X = this.G.x + (x + .5) * q, Y = this.G.y + (y + .5) * q; for (const { j, e } of r.gone) this.fly.push({ v: e.v, gold: e.gold, x: j % PN, y: j / PN | 0, X: x, Y: y, t: now() }); for (const j of r.broke) g.fx.burst(this.G.x + (j % PN + .5) * q, this.G.y + ((j / PN | 0) + .5) * q, 8, 12, 260, q * .2); if (r.broke.length) g.sfx('hit', { vol: .5 }); this.s.a.forEach((e, k) => { if (e.x === undefined) { e.x = k % PN; e.y = -e.born; } }); const hot = this.s.a.find(e => e.v === r.v && Math.round(e.y) === y && e.x === x); if (hot) hot.t = now();
    g.score(this.s.score + this.plus); g.gain(r.p, X, Y - q * .4, { size: clamp(20 + r.p * .7, 22, 48), color: r.gold ? COL[3] : undefined }); g.note(Math.min(r.v * 2, 14)); g.sfx('pop', { vol: .7 }); g.buzz(r.gone.length > 3 ? 'heavy' : 'click'); g.fx.burst(X, Y, r.gold ? 3 : 1 + r.v % 7, 5 + r.gone.length * 2, 220, q * .16); g.snap(this.s.str()); if (FIRST[r.v] && !this.first[r.v]) { g.send({ top: r.v }); g.fx.ring(X, Y, q * 2, 1 + r.v % 7); } if (r.hit) shot(g, { x: X, y: Y }); this.check();
  }
  draw(c, dt) {
    const { G, s, g } = this, q = G.q, n = now(); if (this.pilot && g.live() && n > Math.max(this.stop, this.pn ?? 0)) { this.pn = n + 900; const i = s.best(Math.random, .9); if (i !== null) this.tap(i); }
    panel(c, G); if (this.dead && n > this.stop) { this.dead = false; s.a.forEach((e, i) => g.fx.fall(G.x + e.x * q, G.y + (i / PN | 0) * q, q, e.v ? 1 + e.v % 7 : 8, Math.random() * .1)); s.fresh(); s.a.forEach((e, i) => { e.x = i % PN; e.y = (i / PN | 0) - 6; }); g.snap(s.str()); }
    // L'échelle des grands nombres : à qui le premier cinq, le premier six
    for (const v of [5, 6, 7, 8, 9]) { const p = this.rung(v), f = this.first[v], z = this.z, k = f ? .8 + .2 * born(f.t, 320) : 1; cell(c, p.x, p.y, z, v, { col: f ? COL[SLOT[f.id]] : T.panel, ink: f ? inkOn(SLOT[f.id]) : T.ink, k }); if (!f) text(c, '+' + FIRST[v], p.x + z / 2 + (this.lie ? -z * .5 - 15 : 0), p.y + (this.lie ? z / 2 + 1 : -9), 13, T.sub, { w: 700 }); }
    c.save(); c.beginPath(); c.rect(G.x - 4, G.y - 5, G.w + 8, G.h + 10); c.clip(); s.a.forEach((e, i) => { const Y = i / PN | 0; if (e.y < Y) { e.vy = (e.vy ?? 0) + 60 * dt; e.y = Math.min(Y, e.y + e.vy * dt); if (e.y === Y) e.vy = 0; } const no = this.no?.i === i && n - this.no.t < 220 ? Math.sin((n - this.no.t) / 15) * 4 : 0; tileOf(c, G.x + e.x * q + no, G.y + e.y * q, q, e, e.t ? .8 + .2 * born(e.t, 300) : 1); });
    this.fly = this.fly.filter(f => { const u = since(f.t, 130); if (u < 1) tileOf(c, G.x + lerp(f.x, f.X, u) * q, G.y + lerp(f.y, f.Y, u) * q, q, f, 1); return u < 1; }); c.restore();
  }
}
/** Une case : son nombre, un liseré jaune si elle est dorée, une pierre fendue sinon. */
const tileOf = (c, x, y, q, e, k) => { if (e.v === ROCK) { cell(c, x, y, q, '', { col: COL[8], k }); line(c, T.bg, q * .05, [x + q * .3, y + q * .2], [x + q * .52, y + q * .42], [x + q * .4, y + q * .58], [x + q * .66, y + q * .82]); return; } if (e.gold) { box(c, x + 1.5, y + 1.5, q - 3, q - 3, q * .17, COL[3]); const m = q * .1; gem(c, x + m, y + m, q - 2 * m, e.v, 1 + e.v % 7, k, .52); } else gem(c, x, y, q, e.v, 1 + e.v % 7, k); };

/* ---------- Sept ----------
 * Un jeton s'en va quand son nombre dit combien de jetons se touchent dans sa ligne ou sa colonne.
 * Un jeton doré rapporte plus, un « plus un » pousse ses voisins d'un cran, et deux fois par partie un rang de pierres monte chez tout le monde. */
const SN = 7, SSECS = 110, RISE = [38, 72];
class SevenSim {
  constructor(seed) { this.r = rng(mix(seed, 707)); this.hid = rng(mix(seed, 708)); this.c = Array.from({ length: SN }, () => []); this.score = 0; this.q = []; for (let i = 0; i < 9; i++) this.c[this.r.int(SN)].push({ v: 1 + this.r.int(SN) }); while (this.step(0)) ; this.score = 0; }
  /** Le premier jeton a toujours une place qui le fait partir : la plus longue rangée qu'il peut compléter. */
  facile() { let m = 1; this.c.forEach((l, x) => { const y = l.length; let a = x, b = x; while (a > 0 && this.c[a - 1][y]) a--; while (b < SN - 1 && this.c[b + 1][y]) b++; if (y < SN) m = Math.max(m, b - a + 1); }); return m; }
  next(i = 0) { while (this.q.length <= i) { let v = 1 + this.r.int(SN); const k = this.r(), n = this.nth = (this.nth ?? 0) + 1; if (n === 1) v = this.facile(); this.q.push(n > 5 && k < .09 ? { v: 0, up: 1 } : { v, gold: k > .91 }); } return this.q[i]; }
  hits() { const o = []; this.c.forEach((l, x) => l.forEach((e, y) => { if (e.v > SN) return; if (e.v === l.length) return o.push([x, y]); let a = x, b = x; while (a > 0 && this.c[a - 1][y]) a--; while (b < SN - 1 && this.c[b + 1][y]) b++; if (b - a + 1 === e.v) o.push([x, y]); })); return o; }
  /** Les suites qui font partir un jeton : la colonne ou le bout de rangée, et combien ils y sont. */
  runs() { const o = new Map(); for (const [x, y] of this.hits()) { const l = this.c[x], v = l[y].v; if (v === l.length) o.set('c' + x, { x, y: 0, w: 1, h: v, v }); else { let a = x; while (a > 0 && this.c[a - 1][y]) a--; o.set('r' + a + '.' + y, { x: a, y, w: v, h: 1, v }); } } return [...o.values()]; }
  /** Une vague : ce qui part, et les pierres d'à côté qui se fendent. */
  step(k, x2 = 1) { const h = this.hits(); if (!h.length) return null; const out = h.map(([x, y]) => ({ x, y, e: this.c[x][y] })), near = new Set(); for (const [x, y] of h) for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { const e = this.c[a]?.[b]; if (e && e.v > SN) near.add(e); } for (const e of near) e.v = e.v === 9 ? 8 : 1 + this.hid.int(SN); const dead = new Set(out.map(o => o.e)); this.c = this.c.map(l => l.filter(e => !dead.has(e))); out.v = (h.length * k + out.filter(o => o.e.gold).length * 5) * x2; this.score += out.v; return out; }
  drop(x, e) { if (this.c[x].length >= SN) return null; e = { ...e }; if (e.up) { const y = this.c[x].length; e.hit = [[x - 1, y], [x + 1, y], [x, y - 1]].map(([a, b]) => this.c[a]?.[b]).filter(o => o); for (const o of e.hit) o.v = o.v > SN ? o.v === 9 ? 8 : 1 + this.hid.int(SN) : o.v % SN + 1; e.y = y; return e; } this.c[x].push(e); return e; }
  swap() { this.next(1); this.q.unshift(...this.q.splice(1, 1)); }
  /** Un rang de pierres monte ; une colonne pleine perd son jeton du haut. */
  rise() { for (const l of this.c) { if (l.length >= SN) l.pop(); l.unshift({ v: 9, s: -1 }); } }
  take() { this.next(); return this.q.shift(); }
  full() { return this.c.every(l => l.length >= SN); }
  str() { let s = ''; for (let y = SN - 1; y >= 0; y--) for (let x = 0; x < SN; x++) { const e = this.c[x][y]; s += e ? (e.v > SN ? 8 : e.v) : 0; } return s; }
}
export const sept = {
  id: 'sept', name: 'Sept', cat: 'calcul', rule: 'Lâche les jetons dans les colonnes. Un 3 part dans une suite de trois, un 5 dans une suite de cinq.', secs: SSECS, mini: [SN, SN], aim: true, last: false,
  how: 'Lâche les jetons dans les colonnes. Un trois disparaît s\'il est dans une rangée ou une pile de trois, un cinq dans une rangée de cinq. Les suites s\'enchaînent et rapportent de plus en plus, et chaque suite envoie des pierres chez un adversaire. Une pierre se fend quand on fait partir ses voisins. Touche le jeton d\'après pour les échanger. Un jeton doré vaut cinq points de plus, et le jeton plus un ajoute un à tous ceux qu\'il touche. Deux fois dans la partie, un rang de pierres monte chez tout le monde. La fin compte double.',
  art: O(5, 18.500, 4, 'R') + O(12.5, 18.5, 4, 'Y') + O(20, 18.500, 4, 'B') + O(12.500, 6.5, 5.5, 'V') + big(12.5, 9.7, '3', '#fff', 9),
  demo: [3.4, (c, t) => { grid7(c); const y = lerp(8, 74, ease.io(k01(t, .5, 1))), go = k01(t, 1.4, 1.65), P = [[1, 5], [2, 1]]; P.forEach(([x, v]) => coin7(c, 14 + x * 24, 74, 11, v)); coin7(c, 86, 74, 11, 7); coin7(c, 86, 50, 11, 2); if (go < 1) coin7(c, 14, y, 11 * (1 - go), 4); const f = t > 1.7; if (t > 1.2 && t < 1.7) { c.strokeStyle = T.ink; c.lineWidth = 2.4; rrect(c, 1, 61, 98, 26, 13); c.stroke(); } if (f && t < 2.7) text(c, '+4', 14, 62, 15, T.ink, { w: 800 }); if (t < 1) tip(c, 14, 30, k01(t, .2, .45)); }],
  client: g => new Sept(g),
  bot(b) {
    const s = new SevenSim(b.seed); let at = 2.2, k = 0, up = 0; const clone = () => { const n = Object.create(SevenSim.prototype); n.c = s.c.map(l => l.map(e => ({ v: e.v, gold: e.gold }))); n.hid = rng(5); n.score = 0; return n; };
    return { on(_, d) { if (d.a) for (let i = 0; i < d.a; i++) { const l = s.c.filter(l => l.length < SN); if (l.length) b.rng.pick(l).unshift({ v: 9 }); } }, tick(t) {
      if (up < RISE.length && t > RISE[up]) { up++; s.rise(); let m = 1; while (s.step(m)) m++; b.score(s.score); b.snap(s.str()); } if (t < at || !b.live()) return; at = t + 2.5 - b.level * 1.2 + b.rng() * .6; if (s.full()) { s.c = s.c.map(() => []); at += 1.8; return; } const v = s.take(); let best = -1, w = -1e9; for (let x = 0; x < SN; x++) { const n = clone(); if (!n.drop(x, v)) continue; let m = 1; while (n.step(m)) m++; const q = n.score * 3 - s.c[x].length * .7 + b.rng() * (5 - 4 * b.level); if (q > w) { w = q; best = x; } } s.drop(best, v); let m = 1; while (s.step(m, t > SSECS - 15 ? 2 : 1)) m++; b.score(s.score); b.snap(s.str()); if (m > 2) { const f = b.foes(); if (f.length) b.to(f[k++ % f.length], { a: Math.min(m - 2, 4) }); }
    } };
  },
};
const grid7 = c => { for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) dot(c, 14 + x * 24, 26 + y * 24, 11, T.cell); };
const coin7 = (c, x, y, r, v, k = 1) => { r *= k; if (r < 1) return; dot(c, x, y, r, COL[v > SN ? STONE : v]); if (v <= SN) text(c, String(v), x, y + r * .06, r, inkOn(v), { w: 800 }); else if (v === 8) line(c, T.bg, r * .12, [x - r * .3, y - r * .5], [x + r * .1, y - r * .1], [x - r * .15, y + r * .1], [x + r * .25, y + r * .5]); };
/** Le jeton qu'on tient ou qui dort : doré, il a un liseré ; « plus un » se lit tout seul. */
const coinOf = (c, x, y, r, e, k = 1) => { r *= k; if (r < 1) return; if (e.up) { dot(c, x, y, r, T.ink); text(c, '+1', x, y + r * .06, r * .9, T.bg, { w: 800 }); return; } if (e.gold) { dot(c, x, y, r, COL[3]); dot(c, x, y, r * .84, T.panel); coin7(c, x, y, r * .73, e.v); return; } coin7(c, x, y, r, e.v); };
class Sept {
  constructor(g) { this.rush = new Rush(g, SSECS); this.up_ = 0; this.g = g; this.s = new SevenSim(g.seed); this.s.next(2); this.m = 0; this.when = 0; this.stop = 0; this.pop = []; this.t = now(); this.over = null; this.voir = null; this.s.c.forEach((l, x) => l.forEach((e, y) => { e.s = y + 7; })); g.snap(this.s.str()); }
  layout() { const A = this.g.area, lie = !!this.g.bar; this.lie = lie; this.G = fit(lie ? { x: A.x + 92, y: A.y, w: A.w - 104, h: A.h } : { x: 14, y: A.y + 88, w: A.w - 28, h: A.h - 98 }, SN, SN, 72, .4); this.top = lie ? { x: this.G.x - 54, y: A.y + A.h * .4 } : { x: this.G.x + this.G.w / 2, y: this.G.y - 42 }; }
  on(_, d) { if (!d.a) return; const g = this.g; this.voir = null; for (let i = 0; i < d.a; i++) { const l = this.s.c.filter(l => l.length < SN); if (!l.length) break; const c = l[Math.random() * l.length | 0]; c.forEach(e => e.s -= 1); c.unshift({ v: 9, s: -1 }); } g.sfx('hit'); g.buzz('heavy'); g.fx.shake(9); if (!this.m) { this.m = 1; this.when = now() + 260; } g.snap(this.s.str()); }
  col(p) { const x = Math.floor((p.x - this.G.x) / this.G.q); return x >= 0 && x < SN ? x : null; }
  /** Ce qui partirait si je lâchais ici : le jeton posé à blanc, et ses suites. */
  essai(x) { const e = this.s.next(0), l = this.s.c[x]; if (e.up || l.length >= SN) return null; l.push(e); const o = this.s.runs(), y = l.length - 1; l.pop(); return { x, y, e, o }; }
  /** Une suite entourée, avec son nombre au bout. */
  cerne(c, r, k = 1) { const { G } = this, q = G.q, x = G.x + r.x * q, y = G.y + (SN - r.y - r.h) * q, a = c.globalAlpha; c.globalAlpha = a * k; c.strokeStyle = T.ink; c.lineWidth = 4; rrect(c, x + 1, y + 1, r.w * q - 2, r.h * q - 2, q * .48); c.stroke(); const X = r.w > 1 || r.x > SN - 2 ? x + 2 : x + q - 2, Y = y + 2; dot(c, X, Y, 12, T.ink); text(c, String(r.v), X, Y + 1, 15, T.bg, { w: 800 }); c.globalAlpha = a; }
  down(p) { if (this.nx && Math.hypot(p.x - this.nx.x, p.y - this.nx.y) < 34) { this.trade(); return; } this.hold = p.id; this.x = this.col(p) ?? this.x; }
  move(p) { if (this.hold === p.id) this.x = this.col(p) ?? this.x; }
  up(p) { if (this.hold !== p.id) return; this.hold = null; const x = this.col(p); this.x = null; if (x !== null) this.put(x); }
  cancel() { this.hold = null; this.x = null; }
  trade() { if (this.m || now() < this.stop) return; this.s.swap(); this.t = now(); this.g.sfx('swish', { vol: .5 }); this.g.buzz('click'); }
  key(e) { const x = +e.key - 1; if (x >= 0 && x < SN) this.put(x); if (e.key === ' ') this.trade(); }
  put(x) { const g = this.g; if (this.m || now() < this.stop) return; if (this.s.c[x].length >= SN) { g.sfx('bad', { vol: .5 }); return; } const e = this.s.drop(x, this.s.take()); this.s.next(2); e.s = SN + .6; this.t = now(); this.m = 1; this.when = now() + 330; this.voir = null; if (e.up) { const q = this.G.q, X = this.G.x + (x + .5) * q, Y = this.G.y + (SN - .5 - e.y) * q; g.fx.text(X, Y, '+1', { size: 30 }); g.fx.ring(X, Y, q * 1.5, 5); for (const o of e.hit) o.pt = now(); g.sfx('zap', { vol: .5 }); } g.sfx('drop', { vol: .7 }); g.buzz('click'); g.snap(this.s.str()); }
  draw(c, dt) {
    const { g, s, G } = this, q = G.q, n = now(), r = q * .46, T0 = g.t(); this.rush.look(T0); if (this.pilot && g.live() && !this.m && n > (this.pn ?? 0)) { this.pn = n + 900; const o = s.c.map((l, x) => x).filter(x => s.c[x].length < SN).sort((a, b) => s.c[a].length - s.c[b].length); if (o.length) this.put(o[Math.random() * Math.min(3, o.length) | 0]); }
    if (this.up_ < RISE.length && T0 > RISE[this.up_] && !this.m) { this.up_++; for (const l of s.c) l.forEach(e => { e.s -= 1; }); s.rise(); this.m = 1; this.when = n + 420; g.fx.text(g.W / 2, G.y + G.h * .5, 'Ça monte !', { size: 38, dur: 1.2 }); g.sfx('crash', { vol: .5 }); g.buzz('heavy'); g.fx.shake(10); g.snap(s.str()); }
    // Avant de partir, la suite s'entoure et se compte : c'est elle qui fait partir le jeton
    if (this.m && n > this.when - 110 && this.voir === null) { this.voir = s.runs(); if (this.voir.length) { this.vt = n; this.when = n + (this.m > 1 ? 250 : 340); g.sfx('tick', { vol: .4 }); } }
    if (this.m && n > this.when) { const o = s.step(this.m, this.rush.k); this.voir = null; if (o) { const v = o.v; this.good = (this.good ?? 0) + 1; g.score(s.score); for (const e of o) { const X = G.x + (e.x + .5) * q, Y = G.y + (SN - .5 - e.y) * q; g.fx.burst(X, Y, e.e.v, 8, 230, q * .17); this.pop.push({ X, Y, v: e.e.v, t: n }); } const e = o[0]; g.gain(v, G.x + (e.x + .5) * q, G.y + (SN - .5 - e.y) * q, { size: 22 + this.m * 6 }); chord(Math.min(this.m + 1, 8), Math.min(o.length, 4), .7); g.sfx('pop', { rate: 1 + this.m * .08 }); g.buzz(this.m > 1 ? 'heavy' : 'click'); if (this.m > 1) g.fx.shake(this.m * 3); this.m++; this.when = n + 330; g.snap(s.str()); } else { if (this.m > 2) { const f = g.foe(); if (f !== null) { const a = Math.min(this.m - 2, 4), t = g.foeAt(f); g.to(f, { a }); g.fx.fly(G.x + G.w / 2, G.y + G.h / 2, t.x, t.y, 8, a, 24); g.sfx('pass', { vol: .7 }); } } this.m = 0; if (s.full()) { this.stop = n + 1700; s.c.forEach((l, x) => l.forEach((e, y) => g.fx.fall(G.x + x * q, G.y + (SN - 1 - y) * q, q * .9, Math.min(e.v, 8), Math.random() * .2))); s.c = s.c.map(() => []); g.fx.text(g.W / 2, G.y + G.h * .4, 'Plein', { size: 42, dur: 1.4 }); g.sfx('crash'); g.buzz('fall'); g.fx.shake(14); g.snap(s.str()); } } }
    panel(c, G); if (this.x != null) box(c, G.x + this.x * q + 1, G.y, q - 2, G.h, q * .3, T.line); for (let y = 0; y < SN; y++) for (let x = 0; x < SN; x++) dot(c, G.x + (x + .5) * q, G.y + (y + .5) * q, r, T.cell);
    c.save(); c.beginPath(); c.rect(G.x - 3, G.y - 3, G.w + 6, G.h + 6); c.clip(); s.c.forEach((l, x) => l.forEach((e, y) => { if (e.s > y) { e.vs = (e.vs ?? 0) + 75 * dt; e.s = Math.max(y, e.s - e.vs * dt); if (e.s === y) e.vs = 0; } else if (e.s < y) e.s = Math.min(y, e.s + dt * 12); coinOf(c, G.x + (x + .5) * q, G.y + (SN - .5 - e.s) * q, r, e, e.pt ? 1 + .18 * (1 - since(e.pt, 260)) : 1); })); if (this.up_ < RISE.length && T0 > RISE[this.up_] - 3) { c.globalAlpha = .35 + .35 * Math.sin(n / 90); box(c, G.x, G.y + G.h - q * .16, G.w, q * .16, q * .08, COL[1]); c.globalAlpha = 1; } c.restore();
    if (this.voir?.length) for (const r of this.voir) { const k = ease.back(since(this.vt, 200)); this.cerne(c, r, k); }
    // Les trois premières fois, le jeu montre où le jeton partirait, puis il laisse chercher
    const aide = g.live() && (this.good ?? 0) < 3 && T0 < 40 && !this.m && n > this.stop; if (aide) { const l = this.x != null ? [this.essai(this.x)] : s.c.map((_, x) => this.essai(x)), e = l.filter(o => o?.o.length).sort((a, b) => b.o.length - a.o.length)[0]; if (e) { c.globalAlpha = .45; coinOf(c, G.x + (e.x + .5) * q, G.y + (SN - .5 - e.y) * q, r, e.e); c.globalAlpha = 1; for (const o of e.o) this.cerne(c, o, .75 + .25 * Math.sin(n / 160)); if (this.x == null && T0 > .4) doigt(c, G.x + (e.x + .5) * q, G.y + (SN - .5 - Math.min(SN - 1, e.y + 1.7)) * q, T0, 17); } }
    this.pop = this.pop.filter(p => { const u = since(p.t, 190); coin7(c, p.X, p.Y, r * (1 + u * .25), p.v, 1 - u); return u < 1; });
    const u = ease.out(since(this.t, 200)), X = this.x != null && !this.lie ? G.x + (this.x + .5) * q : this.top.x; this.hx = lerp(this.hx ?? X, X, Math.min(1, dt * 22));
    // Au-dessus du jeton tenu, la taille de la suite qu'il lui faut
    { const e = s.next(0), v = e.v; if (!e.up && n >= this.stop) { const d = 11, X = this.lie ? this.top.x : Math.min(this.hx, G.x + G.w - 74), Y = this.top.y - Math.max(26, r * 1.15) - 12, W = v * d + 7; box(c, X - W / 2, Y - 8, W, 16, 8, T.panel); for (let i = 0; i < v; i++) dot(c, X + (i - (v - 1) / 2) * d, Y, 3.7, COL[v]); } } c.globalAlpha = this.m || n < this.stop ? .55 : 1; coinOf(c, this.lie ? this.top.x : Math.min(this.hx, G.x + G.w - 74), this.top.y, Math.max(26, r * 1.15), s.next(0), .6 + .4 * u); const N = this.nx = { x: this.lie ? this.top.x : G.x + G.w - 20, y: this.top.y + (this.lie ? 72 : 2) }; box(c, N.x - 23, N.y - 23, 46, 46, 14, T.panel); coinOf(c, N.x, N.y, 17, s.next(1), .7 + .3 * u); c.globalAlpha = 1; this.rush.draw(c, this.lie ? this.top.x : G.x + 16, this.lie ? this.top.y - 58 : this.top.y, 24);
  }
}
