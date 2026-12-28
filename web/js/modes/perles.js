import { pace, DT } from '../core/trial.js';
import { T, COL, SLOT, text } from '../core/theme.js';
import { clamp, lerp } from '../core/util.js';
import { box, dot, eyes } from '../core/mini.js';
import { o as O, q as Q } from '../core/art.js';
import { epreuve, gift } from './epreuve.js';
import { Piste, Suivi, fleche } from './courses.js';

/* ---------- Perles ----------
 * Un collier avance tout seul vers des blocs chiffrés. Casser un bloc coûte autant de perles que son nombre.
 * Toutes les seize lignes, un autre passage : couloirs, portes à calcul, bombes, coffre. */
const W = 62, N = 5, Q0 = W / N, HEAD = 64, R = 2.5, GAP = 4.1, CYCLE = 6, P = pace(31, .38, 60);
const tone = v => v < 4 ? 5 : v < 9 ? 2 : v < 16 ? 6 : v < 26 ? 1 : v < 40 ? 7 : 3, mid = c => (c + .5) * Q0;
const BANDE = 16, LIEUX = { murs: 'Grands murs', couloirs: 'Trois couloirs', portes: 'Portes à calcul', bombes: 'Bombes', cloisons: 'Cloisons', coffre: 'Le coffre' };
export class Beads extends Piste {
  constructor(seed) { super(seed, 8100, Object.keys(LIEUX)); Object.assign(this, { L: [], s: 0, x: W / 2, to: W / 2, n: 6, tick: 0, bolt: 0, aimant: 0, j: 0, hit: null, path: [[W / 2, 0]] }); }
  /** Les lignes sont tirées dans l'ordre : le parcours est le même pour tous. */
  line(k) { while (this.L.length <= k) this.bande(); return this.L[k]; }
  /** Le prix d'un passage à la ligne i : il monte sans cesse. */
  prix(i) { const q = i / 6; return 1.9 + q * .95 + q * q * .013; }
  /** Une ligne : b les blocs, p les perles, w les cloisons, g les cadeaux, d les portes, or le coffre, tnt la bombe. */
  bande() {
    const r = this.r, i0 = this.L.length, z = i0 ? this.zone() : 'cloisons', low = this.prix(i0 + 8), rows = Array.from({ length: BANDE }, () => ({ b: [0, 0, 0, 0, 0], p: [0, 0, 0, 0, 0], w: [0, 0, 0, 0], top: [0, 0, 0, 0, 0], sh: [0, 0, 0, 0, 0], g: [null, null, null, null, null], bolt: -1, mag: -1, tnt: -1, or: -1, d: null })), big = i0 < 32 ? 3 : i0 < 130 ? 4 : 6;
    const v = (a, b = a) => Math.max(1, Math.round(low * (a === b ? a : r.range(a, b)))), mur = (m, k = 1) => { const free = r.int(N); for (let c = 0; c < N; c++) rows[m].b[c] = c === free ? v(.7 * k, k) : v(k, 2.3 * k) + r.int(3); return free; }, perles = (m, n = 1 + (r() < .55)) => { for (let e = 0; e < n; e++) { const c = r.int(N); if (!rows[m].b[c]) rows[m].p[c] = 1 + r.int(big); } }, blocs = (m, n) => { for (let e = 0; e < n; e++) { const c = r.int(N); rows[m].b[c] = v(.4, 1.5); } }, cloison = (m, q) => { if (r() < q) rows[m].w[r.int(N - 1)] = 1; }, lot = (m, c, q = .8) => { const g = this.lot(q); if (g && !rows[m].b[c]) { rows[m].g[c] = g; rows[m].p[c] = 0; } };
    if (z === 'murs') { for (const m of [3, 7, 11, 15]) { mur(m, .62); const c = r.int(N); if (m < 15) { rows[m].b[c] = v(1.6); lot(m + 1, c, .9); } } for (const m of [1, 5, 9, 13]) perles(m, 2); }
    else if (z === 'couloirs') { const a = r.int(2), b = 2 + r.int(2), k = r.shuffle([0, 1, 2]), L = [[0, a], [a + 1, b], [b + 1, N - 1]]; for (let m = 2; m < 13; m++) rows[m].w[a] = rows[m].w[b] = 1; perles(0, 2); L.forEach(([x, X], i) => { for (let m = 3; m < 13; m++) for (let c = x; c <= X; c++) { if (k[i] === 0) { if (m === 9) rows[m].b[c] = v(1.1, 1.5); else if (m > 3 && m < 9 && r() < .75 / (X - x + 1) + .15) rows[m].p[c] = 1 + r.int(big); } else if (k[i] === 1) { if (m === 6 || m === 10) rows[m].b[c] = v(.35, .6); if (m === 8 || m === 11) lot(m, c, .75); } else if (m % 4 === 1 && r() < .5) rows[m].p[c] = 1 + r.int(2); } }); mur(15, .8); }
    else if (z === 'portes') { for (const m of [3, 9]) { const s = 2 + r.int(2), h = r.pick([['+', 1.1, '×', 2], ['+', .6, '−', .7], ['×', 2, '÷', 2], ['+', 1.6, '+', .5], ['+', .9, '−', .5]]), f = r() < .5, D = f ? [h[2], h[3], h[0], h[1]] : h, val = (o, q) => o === '×' || o === '÷' ? q : v(q); rows[m].d = [{ a: 0, b: s - 1, op: D[0], v: val(D[0], D[1]) }, { a: s, b: N - 1, op: D[2], v: val(D[2], D[3]) }]; for (let e = m - 1; e < m + 2; e++) rows[e].w[s - 1] = 1; const bad = rows[m].d.find(e => e.op === '−' || e.op === '÷') ?? (r() < .5 ? rows[m].d[0] : rows[m].d[1]), hard = rows[m].d.find(e => e !== bad); lot(m + 1, bad.a + r.int(bad.b - bad.a + 1), 1); if (r() < .6) rows[m - 1].b[hard.a + r.int(hard.b - hard.a + 1)] = v(.5); perles(m - 2, 2); } mur(6, .8); perles(12, 2); mur(15); }
    else if (z === 'bombes') { for (const m of [4, 10, 15]) { mur(m, 1.15); const c = r.int(N); rows[m].b[c] = v(.62); rows[m].tnt = c; if (m < 15) { blocs(m - 1, 2); blocs(m + 1, 2); rows[m - 1].b[c] = 0; const e = clamp(c + r.pick([-2, 2]), 0, N - 1); rows[m + 1].b[e] = 0; lot(m + 2, e, .7); } perles(m === 15 ? 13 : m - 3, 2); } perles(7); }
    else if (z === 'coffre') { const c = 1 + r.int(3); for (let m = 9; m < 13; m++) { rows[m].w[c - 1] = 1; rows[m].w[c] = 1; } rows[11].b[c] = v(1.3); rows[11].or = c; lot(12, c, 1); for (const e of [0, 1, 2, 3, 4]) if (e !== c) rows[11].b[e] = r() < .7 ? v(.4, .8) : 0; for (const m of [1, 3, 5, 7]) perles(m, 2); blocs(4, 2); blocs(6, 2); mur(15, .75); }
    else { for (let m = i0 ? 1 : 4; m < 15; m++) { if (m % 2) blocs(m, r.int(3)); else perles(m); cloison(m, .6); } mur(7, .8); mur(15); rows[7].w.fill(0); for (const m of [6, 12]) lot(m, r.int(N), .6); }
    const n = Math.floor(i0 / BANDE), c = r.int(N), m = 13; if (n % 3 === 1) { rows[m].bolt = c; rows[m].b[c] = rows[m].p[c] = 0; rows[m].g[c] = null; } else if (n % 3 === 2) { rows[m].mag = c; rows[m].b[c] = rows[m].p[c] = 0; rows[m].g[c] = null; }
    for (const l of rows) { l.w.length = N - 1; l.top = [...l.b]; this.L.push(l); } this.Z.push({ d: i0, z });
  }
  /** Le mauvais tour : les blocs des douze lignes à venir grossissent. */
  recv() { const k = Math.floor(this.s / Q0) + 5; for (let i = k; i < k + 12; i++) { const l = this.line(i); for (let c = 0; c < N; c++) if (l.b[c]) { l.b[c] = l.top[c] = Math.ceil(l.b[c] * 1.4) + 1; l.gros = this.t; } } }
  /** Un bloc vaincu : la bombe emporte ses voisins, le coffre rend bien plus qu'il n'a coûté. */
  casse(k, f) { const l = this.line(k); this.ev.push(['casse', f, k, l.top[f]]); if (l.or === f) { const g = Math.round(l.top[f] * 2.2); l.or = -1; this.n += g; this.ev.push(['coffre', g, f, k]); } if (l.tnt === f) { l.tnt = -1; this.ev.push(['tnt', f, k]); for (let i = Math.max(0, k - 1); i <= k + 1; i++) for (let c = 0; c < N; c++) { const e = this.line(i); if (e.b[c] && (i === k || Math.abs(c - f) < 2)) { this.score += e.b[c]; e.b[c] = 0; this.casse(i, c); } } } }
  /** La ligne k occupe [k, k + 1[ fois la taille d'une case, au-dessus du départ. */
  aim(x) { this.to = clamp(x, R, W - R); }
  reset() { this.n = Math.round(8 + this.prix(this.s / Q0) * 1.2); this.bolt = 0; this.hit = null; const k = Math.floor(this.s / Q0); for (let i = k; i < k + 4; i++) this.line(i).b.fill(0); this.x = clamp(this.x, R, W - R); }
  step(dt) {
    this.t += dt; const h = this.s + R, k0 = Math.max(0, Math.floor((this.s - R * .4) / Q0)), k1 = Math.floor(h / Q0); let x = this.x + clamp(this.to - this.x, -230 * dt, 230 * dt);
    for (let k = k0; k <= k1; k++) { // sur les côtés, ni bloc ni cloison ne se traverse
      const l = this.line(k), inside = h - k * Q0 > .3; if (!inside) continue; for (let c = 0; c < N; c++) if (l.b[c] && this.s - R * .4 < (k + 1) * Q0) { const a = c * Q0, b = a + Q0; if (x > a - R * .8 && x < b + R * .8) x = this.x < a + Q0 / 2 ? Math.min(x, a - R * .8) : Math.max(x, b + R * .8); }
      for (let c = 0; c < N - 1; c++) if (l.w[c]) { const w = (c + 1) * Q0, m = R * .7 + .6; if (this.x < w && x > w - m) x = w - m; else if (this.x >= w && x < w + m) x = w + m; }
    }
    x = clamp(x, R, W - R); const old = this.s, v = P.v(this.t) * (this.t < this.bolt ? 1.25 : 1); let s = this.s + v * dt, k = Math.floor((s + R) / Q0), l = this.line(k), c = clamp(Math.floor(x / Q0), 0, N - 1), f = null;
    if (l.b[c]) f = c; else for (const e of [-1, 1]) if (l.b[c + e] && (e < 0 ? x - c * Q0 : (c + 1) * Q0 - x) < R * .8) x = e < 0 ? c * Q0 + R * .8 : (c + 1) * Q0 - R * .8; // un coin se contourne
    if (f !== null && (this.s + R) / Q0 <= k + .05) {
      s = Math.max(this.s, Math.min(s, k * Q0 - R)); const free = this.t < this.bolt; if (this.hit !== k * N + f) { this.hit = k * N + f; this.run = 0; this.tick = 0; }
      if ((this.tick -= dt) <= 0 && this.t >= this.safe - .9) { this.run++; this.tick = free ? .014 : Math.max(.026, .075 - this.run * .0024); const z = Math.min(l.b[f], free ? 9 : this.n, 1 + Math.floor(l.top[f] / 26)); l.b[f] -= z; l.sh[f] = this.t; this.score += z; if (!free) this.n -= z; this.ev.push(['coup', this.run, x, f, k]); if (!l.b[f]) { this.hit = null; this.casse(k, f); } if (this.n <= 0) { this.n = 0; this.safe = -1; if (!this.die()) this.reset(); } }
    } else this.hit = null;
    this.x = x; this.s = s; const e = this.path.at(-1); if (Math.hypot(e[0] - x, e[1] - s) > .5) { this.path.push([x, s]); if (this.path.length > 420) this.path.splice(0, 120); }
    for (let i = Math.max(0, Math.floor((old - R) / Q0)); i <= k1 + 1; i++) { const m = this.line(i), y = (i + .5) * Q0; if (m.d && old <= y && s > y) { const e = m.d.find(e => x < (e.b + 1) * Q0) ?? m.d[1], was = this.n; this.n = e.op === '+' ? was + e.v : e.op === '×' ? was * e.v : e.op === '÷' ? Math.ceil(was / e.v) : Math.max(1, was - e.v); m.pris = e; this.ev.push(['porte', this.n - was, x, i]); } if (Math.abs(y - s) > (this.t < this.aimant ? 15 : 5.4)) continue; for (let c = 0; c < N; c++) { if (m.p[c] && Math.hypot(mid(c) - x, y - s) < (this.t < this.aimant ? 17 : 5.2)) { this.n += m.p[c]; this.ev.push(['perle', m.p[c], mid(c), i]); m.p[c] = 0; } if (m.bolt === c && Math.hypot(mid(c) - x, y - s) < 6) { m.bolt = -1; this.bolt = this.t + 4; this.ev.push(['eclair', mid(c), i]); } if (m.mag === c && Math.hypot(mid(c) - x, y - s) < 6) { m.mag = -1; this.aimant = this.t + 6; this.ev.push(['aimant', mid(c), i]); } const g = m.g[c]; if (g && Math.hypot(mid(c) - x, y - s) < 6 && !this.had.has(g)) { if (g.k === 'star') this.score += 10; this.take(g); m.g[c] = null; } } }
  }
  /** Le robot remonte le parcours des lignes lointaines jusqu'à lui, et prend la colonne la moins chère. */
  auto() {
    if (this.j++ % 9) return; const k0 = Math.floor((this.s + R + .5) / Q0), K = 11, free = this.t < this.bolt; let V = new Array(N).fill(0); for (let k = k0 + K; k >= k0; k--) {
      const l = this.line(k), U = []; for (let c = 0; c < N; c++) { const own = (l.b[c] ? (free && k < k0 + 5 ? -l.b[c] * .3 : l.b[c] + 1.2) : 0) - l.p[c] * 1.05 - (l.bolt === c ? 14 : 0) + (l.or !== c ? 0 : this.n > l.b[c] + 5 ? -l.b[c] * 2 - 5 : 60) - (l.mag === c ? 5 : 0) - (l.g[c] ? 3 + this.wob * 6 : 0) - (l.tnt === c ? 2 : 0) - porte(l, c, this.n); let m = 1e9; for (let d = 0; d < N; d++) { let w = Math.abs(d - c) * .12 + (Math.abs(d - c) > 2 ? 3 : 0); for (let e = Math.min(c, d); e < Math.max(c, d); e++) if (l.w[e]) w += 40; for (let e = Math.min(c, d); e <= Math.max(c, d); e++) if (e !== c && l.b[e]) w += 40; m = Math.min(m, V[d] + w); } U[c] = own + m; } V = U;
    }
    const me = clamp(Math.floor(this.x / Q0), 0, N - 1), l = this.line(k0); let best = me, low = 1e9; for (let c = 0; c < N; c++) { let w = V[c] + Math.abs(c - me) * .15; for (let e = Math.min(c, me); e < Math.max(c, me); e++) if (l.w[e] && this.s + R > k0 * Q0) w += 60; if (w < low - .01) { low = w; best = c; } } this.aim(mid(best) + (this.wob - .5) * 2);
  }
  ou() { return this.nom(Math.floor(this.s / Q0)); }
  etat() { return [this.x, this.s, this.n, this.t < this.bolt ? 1 : 0]; }
}
/** Ce que rapporte une porte à qui a n perles. */
const porte = (l, c, n) => { const e = l.d?.find(e => c >= e.a && c <= e.b); return !e ? 0 : e.op === '+' ? e.v : e.op === '−' ? -e.v : e.op === '×' ? n : -n / 2; };
class Thread extends Suivi {
  TOUR = 'Les blocs grossissent';
  suit(a) { this.s.s = a[1]; }
  constructor(...a) { super(...a); this.wide = W; this.tr = {}; }
  init() { this.tr = {}; }
  place(st) { return [st[0], HEAD - (st[1] - this.s.s)]; }
  down(p) { if (!this.f) this.f = { id: p.id, x: p.x }; } move(p) { const f = this.f, s = this.s; if (f?.id !== p.id || s.dead) return; s.aim(s.to + (p.x - f.x) * 1.3 / this.u); f.x = p.x; } up(p) { if (this.f?.id === p.id) this.f = null; } cancel() { this.f = null; }
  key(e) { const d = { ArrowLeft: -Q0, ArrowRight: Q0 }[e.key]; if (d) this.s.aim(this.s.to + d); }
  px(x, s) { return { x: this.F.x + x * this.u, y: this.F.y + (HEAD - (s - this.s.s)) * this.u }; }
  fait(e) {
    const g = this.g, n = performance.now(); if (e[0] === 'coup') { if (n - (this.was ?? 0) > 42) { this.was = n; g.sfx('hit', { vol: .26, rate: 1.1 + Math.min(1.1, e[1] * .035) }); g.buzz('tick'); } const p = this.px(e[2], this.s.s + R); g.fx.burst(p.x, p.y, SLOT[g.id], 2, 170, 5); }
    else if (e[0] === 'casse') { const [, c, k, v] = e, p = this.px(mid(c), (k + .5) * Q0); g.fx.burst(p.x, p.y, tone(v), 10 + Math.min(18, v), 220 + v * 6, 8); g.sfx('boom', { vol: Math.min(.7, .2 + v * .02), rate: 1.7 - Math.min(.8, v * .03) }); g.buzz(v > 9 ? 'heavy' : 'click'); if (v > 9) g.fx.shake(Math.min(12, v * .4)); if (v > 4) g.gain(v, p.x, p.y, { size: 18 + Math.min(16, v * .6) }); }
    else if (e[0] === 'perle') { const p = this.px(e[2], (e[3] + .5) * Q0); g.note(4 + Math.min(10, e[1] * 2), { vol: .55 }); g.buzz('click'); g.fx.ring(p.x, p.y, 26, SLOT[g.id]); }
    else if (e[0] === 'eclair') { const p = this.px(e[1], (e[2] + .5) * Q0); g.sfx('zap', { vol: .7 }); g.buzz('heavy'); g.fx.ring(p.x, p.y, 90, 3); g.fx.text(p.x, p.y - 30, 'Tout casse', { size: 24 }); }
    else if (e[0] === 'aimant') { const p = this.px(e[1], (e[2] + .5) * Q0); g.sfx('pick', { rate: .8 }); g.buzz('click'); g.fx.ring(p.x, p.y, 90, 1); g.fx.text(p.x, p.y - 30, 'Aimant', { size: 24 }); }
    else if (e[0] === 'porte') { const p = this.px(e[2], (e[3] + .5) * Q0), ok = e[1] >= 0; g.sfx(ok ? 'done' : 'bad', { vol: .5 }); g.buzz(ok ? 'click' : 'fall'); g.fx.text(p.x, p.y - 26, (ok ? '+' : '\u2212') + Math.abs(e[1]), { size: 26, color: COL[ok ? 2 : 1] }); }
    else if (e[0] === 'coffre') { const p = this.px(mid(e[2]), (e[3] + .5) * Q0); g.sfx('win', { vol: .4, rate: 1.2 }); g.fx.burst(p.x, p.y, 3, 26, 340, 9); g.fx.text(p.x, p.y - 34, `+${e[1]} perles`, { size: 24, color: g.color(g.id) }); }
    else if (e[0] === 'tnt') { const p = this.px(mid(e[1]), (e[2] + .5) * Q0); g.sfx('boom', { vol: .8, rate: .8 }); g.buzz('heavy'); g.fx.shake(12); g.fx.ring(p.x, p.y, 130, 7); g.fx.burst(p.x, p.y, 7, 24, 380, 10); }
  }
  world(c, t, w, dt) {
    const s = this.s; s.line(0); const zi = s.rang(Math.floor(Math.max(0, s.s) / Q0) + 1), Y = d => HEAD - (d - s.s); if (!this.demo) this.say(zi, LIEUX[s.Z[zi].z]); const k0 = Math.max(0, Math.floor((s.s - (100 - HEAD)) / Q0) - 1), k1 = Math.floor((s.s + HEAD) / Q0) + 1; for (let k = k0; k <= k1; k++) {
      const l = s.line(k), y = Y((k + 1) * Q0); if (l.d) for (const e of l.d) { const ok = e.op === '+' || e.op === '×', col = COL[ok ? 2 : 1], X = e.a * Q0 + .8, Z = (e.b - e.a + 1) * Q0 - 1.6; c.globalAlpha = l.pris ? .18 : .3; box(c, X, y + 1.5, Z, Q0 - 3, 1.6, col); c.globalAlpha = l.pris && l.pris !== e ? .3 : 1; box(c, X, y + 1.5, Z, 1.2, .6, col); box(c, X, y + Q0 - 2.7, Z, 1.2, .6, col); text(c, e.op + e.v, X + Z / 2, y + Q0 / 2 + .3, 6.4, T.ink, { w: 800 }); c.globalAlpha = 1; } for (let i = 0; i < N; i++) {
        const x = i * Q0; if (i < N - 1 && l.w[i] ) box(c, x + Q0 - .7, y - .4, 1.4, Q0 + .8, .7, T.dark ? '#59606B' : '#B9BEC7');
        if (l.p[i]) { const b = 1 + Math.sin(t * 5 + k + i) * .05; dot(c, x + Q0 / 2, y + Q0 / 2 + .3, 2.7 * b, COL[SLOT[this.g.id]]); text(c, String(l.p[i]), x + Q0 / 2, y + Q0 / 2 - 4.4, 3.6, T.ink, { w: 800 }); }
        if (l.bolt === i) { c.save(); c.translate(x + Q0 / 2, y + Q0 / 2); const b = 1 + Math.sin(t * 6) * .07; c.scale(b, b); dot(c, 0, 0, 4.6, COL[3]); c.fillStyle = '#16181D'; c.beginPath(); c.moveTo(.9, -3.2); c.lineTo(-2, .5); c.lineTo(-.2, .5); c.lineTo(-.9, 3.2); c.lineTo(2, -.6); c.lineTo(.2, -.6); c.fill(); c.restore(); }
        if (l.mag === i) { c.save(); c.translate(x + Q0 / 2, y + Q0 / 2); c.rotate(Math.sin(t * 5) * .2); dot(c, 0, 0, 4.6, T.panel); c.lineWidth = 2.1; c.lineCap = 'butt'; c.strokeStyle = COL[1]; c.beginPath(); c.moveTo(-2.1, 1); c.arc(0, -.4, 2.1, Math.PI, 0); c.lineTo(2.1, 1); c.stroke(); c.strokeStyle = COL[8]; c.beginPath(); for (const q of [-2.1, 2.1]) { c.moveTo(q, 1); c.lineTo(q, 2.7); } c.stroke(); c.restore(); }
        if (l.g[i]) gift(c, l.g[i].k, x + Q0 / 2, y + Q0 / 2, 3.1, t);
        if (l.b[i]) { const v = l.b[i], tnt = l.tnt === i, or = l.or === i, q = clamp(1 - (s.t - l.sh[i]) * 11, 0, 1) * (l.sh[i] ? 1 : 0), col = tnt ? 9 : or ? 3 : tone(v), z = Q0 - .7; c.save(); c.translate(x + Q0 / 2 + Math.sin(s.t * 110) * q * .35, y + Q0 / 2 - q * .5); c.scale(1 - q * .05, 1 - q * .05); box(c, -z / 2, -z / 2, z, z, 2.4, tnt ? '#2B2F37' : COL[col]); if (tnt) { c.strokeStyle = COL[7]; c.lineWidth = 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(2.6, -3.4); c.quadraticCurveTo(3.4, -5.4, 5, -4.6); c.stroke(); dot(c, 5, -4.6, .9 + Math.sin(t * 20) * .3, COL[3]); } if (or) { box(c, -z / 2, -.9 - 3.6, z, 1.1, 0, '#8A6410'); box(c, -1.2, -5, 2.4, 2, .5, '#8A6410'); } c.globalAlpha = .16; box(c, -z / 2, -z / 2, z, z * .16, 1.4, '#FFFFFF'); if (q > .4) { c.globalAlpha = q * .3; box(c, -z / 2, -z / 2, z, z, 2.4, '#FFFFFF'); } c.globalAlpha = 1; text(c, String(v), 0, or ? 1.7 : .35, v > 99 ? 4.6 : 5.8, col === 3 ? '#16181D' : '#FFFFFF', { w: 800 }); c.restore(); }
      }
    }
  }
  front(c, n) { super.front(c, n); if (!this.demo) this.gh.each((id, a) => { const d = a[2] - this.s.s; if (d > HEAD + 2 || d < HEAD - 104) fleche(this, c, id, a[1], d > 0, Math.abs(d) / Q0, W); }); }
  /** Le collier suit la tête à la trace. */
  hero(c, st, id, a, t) {
    const mine = id === this.g.id, s = this.s, [x, d, n, hot] = st, y = HEAD - (d - s.s); if (y < -40 || y > 160) return; let tr = mine ? s.path : this.tr[id] ??= [[x, d]]; if (!mine) { const e = tr.at(-1); if (d < e[1] - 3 || d > e[1] + 40) tr.length = 0; if (!tr.length || Math.hypot(x - e[0], d - e[1]) > .6) tr.push([x, d]); if (tr.length > 260) tr.splice(0, 80); }
    const col = COL[SLOT[id]], l = []; let px = x, pd = d, need = GAP; for (let i = tr.length - 1; i >= 0 && l.length < Math.min(n - 1, 22); i--) { let L = Math.hypot(tr[i][0] - px, tr[i][1] - pd); while (L >= need && l.length < Math.min(n - 1, 22)) { px += (tr[i][0] - px) * need / L; pd += (tr[i][1] - pd) * need / L; l.push([px, pd]); L = Math.hypot(tr[i][0] - px, tr[i][1] - pd); need = GAP; } need -= L; px = tr[i][0]; pd = tr[i][1]; }
    c.save(); c.globalAlpha *= a; for (let i = l.length - 1; i >= 0; i--) dot(c, l[i][0], HEAD - (l[i][1] - s.s), R * .86, hot > .5 && (i + (t * 14 | 0)) % 3 === 0 ? COL[3] : col); dot(c, x, y, R, col); if (mine) { this.halo(c, x, y, R * 1.9); if (s.t < s.aimant && !this.demo) { c.strokeStyle = COL[1]; c.lineWidth = .6; c.setLineDash([2, 2]); c.lineDashOffset = t * 12; c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke(); c.setLineDash([]); } } eyes(c, x, y - .5, R * .62, 0, -.5); if (mine) { const e = x > W - 11 ? -1 : 1; text(c, String(Math.round(n)), x + e * (R + 1.4), y + .4, 4.8, T.ink, { w: 800, al: e < 0 ? 'right' : 'left' }); } c.restore();
  }
}
/** Vignette : le robot joue pour de bon, puisqu'il casse ce qu'il touche. */
const demo = (() => { let v, was = 1e9; const make = () => { const s = new Beads(11); s.wob = .5; v = Object.create(Thread.prototype); Object.assign(v, { s, demo: true, tr: {}, g: { id: 1, ids: [1] }, u: 1, F: { x: 0, y: 0 } }); while (s.t < 8) { s.auto(); s.step(DT); if (s.dead) s.back(); } }; return [7, (c, t) => { if (t < was) make(); was = t; const s = v.s; while (s.t < 8 + t) { s.auto(); s.step(DT); if (s.dead) s.back(); } s.ev.length = 0; const z = 100 / W; c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); c.scale(z, z); c.translate(0, -22); v.world(c, s.t, W, 0); v.hero(c, s.state(), 1, 1, s.t); c.restore(); }]; })();
export const perles = epreuve({
  id: 'perles', geste: 'Glisse pour guider', name: 'Perles', rule: 'Glisse pour guider ton collier. Un bloc coûte autant de perles que son nombre.',
  how: 'Ramasse des perles pour t\'allonger, et passe par les petits nombres. Chaque passage est différent : trois couloirs dont un seul paie, portes qui ajoutent ou divisent, bombes à faire sauter, coffre qui rend plus qu\'il ne coûte. L\'éclair casse tout, l\'aimant attire les perles. Cinq étoiles font grossir les blocs de celui qui mène. Sans perle, tu perds une vie. Les blocs cassés font les points, et le dernier en vie gagne.',
  art: Q(1.5, 2, 9.6, 'V') + Q(12.9, 2, 9.6, 'R') + O(12, 14.6, 2.6, 'B') + O(10.6, 18.4, 2.1, 'B') + O(12.4, 21.800, 1.800, 'B'), demo,
}, Beads, Thread);
