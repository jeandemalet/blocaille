import { T, COL, SLOT, text, rrect, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { dot, eyes, line, box } from '../core/mini.js';
import { Ghosts, tag } from '../core/kit.js';
import { o as O, l as L, q as Q } from '../core/art.js';
import { pioche } from './epreuve.js';

/* ---------- La paroi ----------
 * On grimpe à mains nues : le doigt attrape une prise et tire vers le bas, tout le mur descend avec lui. Un coup sec, on lâche, et on s'envole.
 * On peut aussi attraper les autres, ou la corde qui pend sous celui qui mène. Tout est en unités de mur, y vers le haut. */
const DT = 1 / 120, SECS = 110, G = 24, L_ = 12, BRAS = 4.8, VM = 14, JET = 12, NB = 9, CORDE = 9;
const VOIES = { prises: 'Grosses prises', friables: 'Ça s\'effrite', rails: 'Prises à roulettes', glace: 'Prises gelées', pierres: 'Chute de pierres', surplombs: 'Les surplombs', barres: 'Les barres', roues: 'Les grandes roues', voies: 'Échelle ou ressorts', piquants: 'Ça pique' };

export class Mur {
  constructor(seed) {
    this.r = rng(mix(seed, 9920)); this.h = []; this.dalle = []; this.piton = [{ x: L_ / 2, y: 0 }]; this.roc = []; this.bon = []; this.way = []; this.Z = []; const tire = pioche(this.r, Object.keys(VOIES)); this.x = L_ / 2; let y = 1.6;
    for (let i = 0; i < NB; i++) { let z = i ? tire() : 'prises'; if (i === 1 && z === 'prises') z = tire(); this.Z.push({ y: y - .8, z }); const y0 = y; y = this[z](y, i / (NB - 1), y + 26); this.Z.at(-1).h = y - .8; const n = this.way.filter(h => h.y > y0 + 5 && h.y < y - 3), a = n[n.length >> 1]; if (i % 2 && a) this.bon.push({ k: 'savon', x: clamp(a.x + (a.x > L_ / 2 ? -3 : 3), 1, L_ - 1), y: a.y + .4 }); else if (i && a) this.bon.push({ k: 'gant', x: clamp(a.x + (a.x > L_ / 2 ? -2.6 : 2.6), 1, L_ - 1), y: a.y + .8 }); this.repos(y); y += 2.8; }
    // au départ, chacun a une prise au-dessus de sa tête, où qu'il soit placé
    for (const [X, Y] of [[2.2, 2.6], [4.2, 2.5], [7.8, 2.5], [9.8, 2.6], [6, 2.7], [3.2, 4.5], [8.8, 4.5]]) this.leurre(X, Y, { r: .62 });
    this.end = y - 1.2; this.h.sort((a, b) => a.y - b.y); this.h.forEach((h, i) => { h.i = i; h.c ??= [1, 2, 3, 5, 6, 7][i * 5 % 6]; }); this.way.forEach((h, i) => h.w = i); this.bon.forEach((b, i) => b.i = i);
  }
  /** Une prise du chemin sûr : à portée de la précédente. */
  pas(x, y, o = {}) { this.x = x = clamp(x, 1.2, L_ - 1.2); const h = { x, y, k: 'bonne', r: .62, ...o }; this.h.push(h); this.way.push(h); if (y - this.piton.at(-1).y > 7) this.piton.push({ x, y: y - .2 }); return h; }
  leurre(x, y, o = {}) { if (x < .9 || x > L_ - .9 || this.h.some(h => Math.abs(h.y - y) < 3 && Math.hypot(h.x - x, h.y - y) < 1.75 + (h.am ?? 0))) return; this.h.push({ x, y, k: 'bonne', r: .55, ...o }); }
  repos(y) { this.pas(this.x + (this.x > L_ / 2 ? -1.4 : 1.4), y, { r: .72 }); this.pas(this.x + (this.x > L_ / 2 ? -1.2 : 1.2), y + 1.4, { r: .72 }); }
  dx(m = 3) { const r = this.r, d = r.range(.8, m), s = this.x > L_ - 3 ? -1 : this.x < 3 ? 1 : r() < .5 ? -1 : 1; return this.x + s * d; }
  prises(y, lv, top) { const r = this.r; while (y < top) { y += r.range(1.9, 2.8); this.pas(this.dx(), y); for (let i = 0; i < 3; i++) this.leurre(r.range(1, L_ - 1), y + r.range(-1, 1)); } return y + 1.5; }
  friables(y, lv, top) { const r = this.r; let n = 0; while (y < top) { y += r.range(1.9, 2.7); this.pas(this.dx(), y, { k: ++n % 4 ? 'friable' : 'bonne' }); for (let i = 0; i < 2; i++) this.leurre(r.range(1, L_ - 1), y + r.range(-1, 1), { k: r() < .8 ? 'friable' : 'bonne' }); } return y + 1.5; }
  rails(y, lv, top) { const r = this.r; let n = 0; while (y < top) { y += r.range(2, 2.7); if (++n % 3) this.pas(L_ / 2 + r.range(-1.2, 1.2), y, { am: r.range(2.4, 3.6), w: r.range(.9, 1.4 + lv * .6), f: r() * 6.28 }); else this.pas(r.range(3.5, L_ - 3.5), y); if (r() < .4) this.leurre(r() < .5 ? 1.2 : L_ - 1.2, y + 1.2); } return y + 1.5; }
  glace(y, lv, top) { const r = this.r; let n = 0; while (y < top) { y += r.range(1.9, 2.6); this.pas(this.dx(2.8), y, { k: ++n % 5 ? 'glace' : 'bonne' }); for (let i = 0; i < 2; i++) this.leurre(r.range(1, L_ - 1), y + r.range(-1, 1), { k: 'glace' }); } return y + 1.5; }
  pierres(y, lv, top) { const r = this.r, y0 = y; while (y < top) { y += r.range(2, 2.8); this.pas(this.dx(), y); for (let i = 0; i < 2; i++) this.leurre(r.range(1, L_ - 1), y + r.range(-1, 1)); } this.roc.push({ lo: y0, hi: y + 9, p: lerp(1.7, 1.15, lv), f: r(), s: r.int(1e6), v: 9 }); return y + 1.5; }
  /** Des dalles barrent la paroi : il faut passer par le trou, d'un bord puis de l'autre. */
  surplombs(y, lv, top) { const r = this.r; let s = r() < .5 ? 1 : -1; while (y < top) { const w = lerp(3.8, 3.1, lv), c = s > 0 ? L_ - w / 2 : w / 2; for (const k of [.3, .66, 1]) { y += 2.1; this.pas(lerp(this.x, c, k), y); } this.leurre(L_ - c, y - 2); this.dalle.push(s > 0 ? { a: 0, b: L_ - w, lo: y + .9, hi: y + 1.7 } : { a: w, b: L_, lo: y + .9, hi: y + 1.7 }); y += 2.9; this.pas(c + r.range(-.4, .4), y); s = -s; } return y + 1.5; }
  barres(y, lv, top) { const r = this.r; while (y < top) { const l = r.range(4.2, 6.4), X = clamp(this.dx(3.2), 1.6, L_ - 1.6); y += 1.7; this.pas(X, y, { k: 'barre', len: l, r: .34 }); y += l - .6; if (r() < .6) this.leurre(r.range(1, L_ - 1), y - l / 2); } return y + 1.5; }
  roues(y, lv, top) { const r = this.r; let s = r() < .5 ? 1 : -1; while (y < top) { y += 3.7; const R = 2.3, X = L_ / 2 + s * r.range(.4, 1.6), w = (r() < .5 ? -1 : 1) * r.range(.8, 1.2 + lv * .5); for (let i = 0; i < 5; i++) this.h.push({ x: X, y, k: 'roue', r: .55, R, w, f: i * 1.2566, m: !i }); y += 3.7; this.pas(clamp(X + r.range(-1.5, 1.5), 2, L_ - 2), y); s = -s; } return y + 1.5; }
  /** Une cloison : à gauche ou à droite, une échelle serrée ; de l'autre côté, des ressorts entre des oursins. */
  voies(y, lv, top) { const r = this.r, s = r() < .5 ? -1 : 1, m = L_ / 2, y0 = y + 2.6; this.pas(m - s * .8, y + 1.4); this.pas(m + s * 2.2, y + 2.9); let Y = y + 2.9, k = 1; while (Y < top - 1.5) { Y += 1.7; k = -k; this.pas(m + s * (3.1 + k * 1.1), Y); } let R = y + 2.8, q = 1; while (R < top - 5) { this.h.push({ x: m - s * (3 + q * .9), y: R, k: 'ressort', r: .8 }); if (R > y + 4) this.leurre(m - s * (3 - q * 1.4), R + r.range(-.5, 1.5), { k: 'oursin' }); R += lerp(5.6, 6.4, lv); q = -q; } this.leurre(m - s * 2.6, top - 1.2); this.dalle.push({ a: m - .3, b: m + .3, lo: y0 + 1.6, hi: top - 1.6 }); return Y + 2; }
  piquants(y, lv, top) { const r = this.r; while (y < top) { y += r.range(2, 2.7); const h = this.pas(this.dx(), y); for (let i = 0; i < 4; i++) this.leurre(r.range(1, L_ - 1), y + r.range(-1.2, 1.2), { k: r() < .72 ? 'oursin' : 'bonne' }); } return y + 1.5; }
  rang(y) { let i = this.Z.length - 1; while (i > 0 && this.Z[i].y > y) i--; return i; }
  /** Les pierres en l'air à l'instant t : [x, y]. */
  *pierre(t) { for (const e of this.roc) { const D = (e.hi - e.lo + 6) / e.v; for (let j = Math.ceil((t - D) / e.p); j * e.p < t; j++) { const x = 1 + (Math.abs(Math.sin((j + e.s) * 12.9898)) * 43758.5 % 1) * (L_ - 2); yield [x, e.hi - (t - j * e.p) * e.v, e]; } } }
}
/** Où est une prise à l'instant t. */
export const ici = (h, t) => h.am ? [h.x + h.am * Math.sin(h.w * t + h.f), h.y] : h.R ? [h.x + Math.cos(h.w * t + h.f) * h.R, h.y + Math.sin(h.w * t + h.f) * h.R] : [h.x, h.y];

/** Un grimpeur. main : la prise tenue, et où mon corps veut être par rapport à elle. */
export class Grimpeur {
  constructor(K, id = 0, x = L_ / 2) { Object.assign(this, { K, id, t: 0, x, y: .7, vx: 0, vy: 0, main: null, sol: true, gele: -9, gant: -9, savon: -9, casse: new Map(), had: new Set(), p: 0, haut: 0, ev: [], done: 0, foes: [], pris: {}, mou: -9, tete: 0 }); this.hist = []; }
  get bras() { return BRAS + (this.t < this.gant ? 1.4 : 0); }
  /** La prise la plus proche d'un point, à portée de bras. */
  vise(x, y, m = .95) {
    const t = this.t; let b = null, D = 1e9; for (const h of this.K.h) { if (h.y < y - 9) continue; if (h.y > y + 4) break; if (this.casse.has(h)) { if (t - this.casse.get(h) < 4) continue; this.casse.delete(h); } let [X, Y] = ici(h, t); if (h.len) Y = clamp(y, Y, Y + h.len); const d = Math.hypot(X - x, Y - y) - h.r; if (d < m && d < D && this.libre(X, Y)) { D = d; b = { h, dy: h.len ? Y - h.y : 0 }; } }
    if (D > .2) for (const [id, X, Y, tete] of this.foes) { if (t < (this.pris[id] ?? 0)) continue; let Q = Y, d = Math.hypot(X - x, Y - y) - .7; if (tete && y < Y - 1 && y > Y - CORDE) { d = Math.abs(X - x) - .2; Q = y; } if (d < m * .8 && d < D && this.libre(X, Q)) { D = d; b = { h: { riv: id, x: X, y: Y, r: .6, k: 'rival' }, dy: Q - Y }; } } return b;
  }
  /** À portée, et pas de l'autre côté d'une dalle. */
  libre(x, y) { if (Math.hypot(x - this.x, y - this.y) > this.bras + .25) return false; for (const d of this.K.dalle) if (d.hi > this.y - 6 && d.lo < this.y + 6) for (let i = 1; i < 8; i++) { const X = lerp(this.x, x, i / 8), Y = lerp(this.y, y, i / 8); if (X > d.a && X < d.b && Y > d.lo && Y < d.hi) return false; } return true; }
  ou(M) { const h = M.h; if (h.riv !== undefined) { const f = this.foes.find(f => f[0] === h.riv); return f ? [f[1], f[2] + M.dy] : null; } const [x, y] = ici(h, this.t); return [x, y + M.dy - M.gl]; }
  prend(b) {
    if (this.t < this.gele || this.done) return false; const h = b.h; if (h.k === 'oursin') { this.ev.push(['pique', h]); this.sonne(-5); return false; } if (h.k === 'ressort') { this.vy = 18.5; this.vx = clamp((h.x - this.x) * 1.4, -4, 4); this.y = Math.max(this.y, Math.min(h.y - .2, this.y + 1)); this.main = null; this.sol = false; this.ev.push(['ressort', h]); return false; }
    const M = { h, dy: b.dy, gl: 0, t: this.t }, p = (this.main = M, this.ou(M)); if (!p) { this.main = null; return false; } M.ox = this.x - p[0]; M.oy = this.y - p[1]; this.sol = false; this.hist.length = 0; if (h.riv !== undefined) { this.pris[h.riv] = this.t + 3.2; this.ev.push(['accroche', h.riv]); } else this.ev.push(['prise', h]); return true;
  }
  /** On lâche : le corps garde son élan. */
  lache() { if (!this.main) return; const l = this.hist, a = l[0], b = l.at(-1); this.main = null; if (a && b[0] > a[0]) { const d = b[0] - a[0]; this.vx = clamp((b[1] - a[1]) / d, -8, 8); this.vy = clamp((b[2] - a[2]) / d, -6, JET); if (this.vy > 6) this.ev.push(['elan', this.vy]); } else this.vx = this.vy = 0; }
  sonne(v) { this.main = null; this.vy = Math.min(this.vy, v); this.vx = 0; this.gele = this.t + .4; }
  /** Un autre s'est accroché à moi. */
  tire() { if (this.t < this.mou || this.done) return false; this.mou = this.t + 1.2; if (this.main) this.main.oy -= 1; else this.vy -= 4; this.y -= .4; this.sol = false; return true; }
  recv() { this.savon = this.t + 4.5; }
  bouge(dx, dy) {
    let x = clamp(this.x + dx, .75, L_ - .75), y = this.y + dy; const R = .6; for (const d of this.K.dalle) { if (d.hi < y - 3 || d.lo > y + 3) continue; if (x + R > d.a && x - R < d.b && this.y + R > d.lo && this.y - R < d.hi) x = x < (d.a + d.b) / 2 && d.a > 0 ? d.a - R - .01 : d.b < L_ ? d.b + R + .01 : this.x; if (x + R > d.a && x - R < d.b && y + R > d.lo && y - R < d.hi) { if (this.y > (d.lo + d.hi) / 2) { y = d.hi + R + .01; if (this.vy < -3) this.ev.push(['pose']); this.vy = Math.max(0, this.vy); this.appui = true; } else { y = d.lo - R - .01; const e = d.a > 0 ? d.a - R - .02 : d.b + R + .02; if (Math.abs(e - x) < 2) x += clamp(e - x, -.07, .07); this.butte = true; if (this.vy > 5) this.ev.push(['tete']); this.vy = Math.min(0, this.vy); } } } this.x = x; this.y = y;
  }
  step(dt) {
    this.t += dt; const t = this.t, K = this.K, M = this.main; if (this.done) { this.vy *= .9; return; } this.appui = false;
    if (M) {
      const h = M.h, p0 = this.ou(M), mal = t < this.gant ? 0 : t < this.savon ? 3.6 : h.k === 'glace' ? 1.8 : 0; if (!p0) this.lache(); else {
        if (mal) M.gl += mal * dt; const [px, py] = this.ou(M); let X = px + M.ox, Y = py + M.oy; const mx = this.bras; Y = Math.min(Y, py + 2.1); const D = Math.hypot(X - px, Y - py); if (D > mx) { X = px + (X - px) * mx / D; Y = py + (Y - py) * mx / D; } M.ox = X - px; M.oy = Y - py; let dx = X - this.x, dy = Y - this.y; const d = Math.hypot(dx, dy), mv = VM * (t < this.gant ? 1.25 : 1) * dt; if (d > mv) { dx *= mv / d; dy *= mv / d; } this.vx = this.vy = 0; this.butte = false; this.bouge(dx, dy); if (this.butte) { M.ox = this.x - px; M.oy = Math.min(M.oy, this.y - py + .25); } this.hist.push([t, this.x, this.y]); while (this.hist.length > 2 && t - this.hist[0][0] > .07) this.hist.shift();
        if (Math.hypot(this.x - px, this.y - py) > mx + 1.6 || M.gl > 3.4) { this.ev.push(['glisse']); this.lache(); } else if (h.k === 'friable' && t - M.t > .75 && t > this.gant) { this.casse.set(h, t); this.ev.push(['casse', h]); this.lache(); } else if (h.riv !== undefined && t - M.t > 1.7) this.lache();
      }
    } else if (!this.sol) {
      this.vy = Math.max(-19, this.vy - G * dt); this.vx *= 1 - dt * .8; this.bouge(this.vx * dt, this.vy * dt); const q = K.piton[this.p], bas = q.y - (this.p ? .9 : -.7); if (this.vy < 0 && this.y < bas) { this.y = bas; if (this.p && this.vy < -4) this.ev.push(['corde']); this.vy = this.vx = 0; this.sol = true; } else if (this.appui && this.vy <= 0) { this.vy = 0; this.vx = 0; }
    }
    while (this.p < K.piton.length - 1 && this.y > K.piton[this.p + 1].y + .4) { this.p++; this.ev.push(['clip', K.piton[this.p]]); } if (this.y > this.haut) this.haut = this.y;
    if (t > this.gele + .7) for (const [x, y] of K.pierre(t)) if (Math.abs(x - this.x) < 1.15 && Math.abs(y - this.y) < 1.1) { this.ev.push(['choc']); this.sonne(-6); this.sol = false; break; }
    for (const b of K.bon) if (!this.had.has(b) && Math.hypot(b.x - this.x, b.y - this.y) < 1.5) { this.had.add(b); if (b.k === 'gant') this.gant = t + 6; this.ev.push([b.k, b]); }
    if (this.y > K.end) { this.done = t; this.main = null; this.ev.push(['fin']); }
  }
  get part() { return this.done ? 1 : clamp(this.y / this.K.end, 0, .999); }
}
/** Un robot : il suit le chemin sûr, saute des prises quand il peut, et rate son coup de temps en temps. */
export const guide = (m, lv, r) => {
  let quand = 0, but = null, rate = 0; const vit = lerp(6.8, 9.5, lv); return dt => {
    const t = m.t, K = m.K, W = K.way; if (m.done || t < quand) return; const M = m.main, sur = M ? M.h : null; const bon = h => { if (m.casse.has(h) && t - m.casse.get(h) < 4) return false; let [x, y] = ici(h, t); if (h.len) y = clamp(m.y + 3, y, y + h.len); return Math.hypot(x - m.x, y - m.y) < m.bras * .94 && m.libre(x, y) ? y : false; };
    if (!but || t > but.t) { let b = null, B = m.y + (M ? .2 : -4); for (const h of K.h) { if (h.y < m.y - 4) continue; if (h.y > m.y + 8) break; if (h === sur && !h.len || h.k === 'oursin') continue; const y = bon(h); if (y !== false && y > B && (!K.dalle.length || h.w !== undefined || h.k !== 'bonne' || h.R)) { B = y; b = h; } } if (!M && lv > .4 && r() < .1) for (const [id, x, y] of m.foes) if (y > m.y && t > (m.pris[id] ?? 0) && Math.hypot(x - m.x, y - m.y) < m.bras) { m.prend({ h: { riv: id, x, y, r: .6, k: 'rival' }, dy: 0 }); quand = t + .15; return; } but = b ? { h: b, t: t + .5 } : null; }
    if (but && (!M || m.y > (m.ou(M)?.[1] ?? 0) + .7 || t - M.t > .55 || sur.k === 'friable' && t - M.t > .45)) { const y = bon(but.h); if (y !== false && (but.h !== sur || y > m.y + 1)) { quand = t + lerp(.21, .09, lv) * (.6 + r() * .8); if (r() < lerp(.06, .015, lv)) { quand += .3 + r() * .5; if (r() < .6) m.lache(); but = null; return; } const h = but.h; but = null; m.prend({ h, dy: h.len ? y - h.y : 0 }); return; } but = null; }
    if (m.main) { const w = m.main.h.w, n = w !== undefined ? W[w + 1] : W.find(h => h.y > m.y + 1), p = m.ou(m.main), nx = n ? ici(n, t)[0] : m.x; if (!p) return; const vx = clamp(clamp(nx - p[0], -3, 3) - m.main.ox, -vit * dt, vit * dt); m.main.ox += vx; m.main.oy = Math.min(1.9, m.main.oy + vit * dt); } else if (m.sol && !but) { const h = K.h.filter(h => h.y > m.y - 2 && bon(h) !== false && h.k !== 'oursin')[0]; if (h) but = { h, t: t + .4 }; }
  };
};
const pack = m => { const p = m.main && m.ou(m.main); return [m.t, m.x, m.y, p ? p[0] : m.x, p ? p[1] : m.y - 2, p ? 1 : 0]; };

/** Ce que voit le joueur : son grimpeur au milieu, et le mur qui descend sous son doigt. */
class Voie {
  constructor(g) {
    this.g = g; this.K = new Mur(g.seed); const n = g.ids?.length ?? 1, m = this.me = new Grimpeur(this.K, g.id, L_ / 2 + (Math.max(0, g.ids.indexOf(g.id)) - (n - 1) / 2) * 1.5); this.gh = new Ghosts(g); this.cx = m.x; this.cy = m.y; this.bits = []; this.doigt = new Map(); this.said = 0; this.sw = 0; const t = g.t();
    if (t > 1 && g.plays && !g.demo) { const s = g.scores?.[g.id] || 0; m.t = t; if (s >= 1000) { m.y = this.K.end + 1; m.done = t; } else if (s > 0) { const y = s / 1000 * this.K.end; while (m.p < this.K.piton.length - 1 && this.K.piton[m.p + 1].y < y) m.p++; const q = this.K.piton[m.p]; m.x = q.x; m.y = q.y - .8; } }
  }
  layout() { const A = this.g.area, land = A.w > A.h * 1.1; this.u = land ? A.h / 12.6 : Math.min(A.w / 10, A.h / 14); }
  set pilot(v) { this.rob = v ? guide(this.me, 1, rng(5)) : null; }
  px(x, y) { const A = this.g.area; return { x: A.x + A.w / 2 + (x - this.cx) * this.u, y: A.y + A.h * .62 - (y - this.cy) * this.u }; }
  monde(x, y) { const A = this.g.area; return [(x - A.x - A.w / 2) / this.u + this.cx, (A.y + A.h * .62 - y) / this.u + this.cy]; }
  /** Chaque doigt posé cherche une prise ; le dernier qui en tient une mène le corps, les autres gardent la leur. */
  down(p) { const f = { x: p.x, y: p.y }; this.doigt.set(p.id, f); this.saisit(p.id, f, true); this.vu = true; }
  move(p) { const f = this.doigt.get(p.id); if (!f) return; const m = this.me; if (this.tient === p.id && m.main) { m.main.ox -= (p.x - f.x) / this.u; m.main.oy += (p.y - f.y) / this.u; } f.x = p.x; f.y = p.y; }
  up(p) { const f = this.doigt.get(p.id); this.doigt.delete(p.id); if (this.tient !== p.id || !f) return; this.tient = undefined; const m = this.me; for (const [id, o] of this.doigt) if (o.b) { const q = m.ou({ ...o.b, gl: 0 }); if (q && m.libre(q[0], q[1]) && m.prend(o.b)) { this.tient = id; return; } } m.lache(); }
  cancel() { this.doigt.clear(); this.tient = undefined; this.me.lache(); }
  saisit(id, f, neuf) { const m = this.me, g = this.g; if (!g.live() || m.t <= 0 || m.done) return; const [x, y] = this.monde(f.x, f.y), b = m.vise(x, y, neuf ? 1.05 : .5); if (!b) { if (neuf && m.K.h.some(h => { const q = ici(h, m.t); return Math.hypot(q[0] - x, q[1] - y) < h.r + .3; })) { this.loin = [x, y, performance.now()]; g.sfx('tick', { vol: .5 }); } return; } if (m.prend(b)) { this.tient = id; f.b = b; } }
  on(f, d) {
    const g = this.g, m = this.me; if (this.gh.on(f, d)) return; if (d?.p === 1 && d.n === undefined) { if (g.live() && g.plays && m.tire()) { g.sfx('steal'); g.buzz('twice'); g.fx.shake(6); g.fx.text(g.W / 2, g.area.y + 118, `${g.name(f)} s'accroche à toi`, { size: 22, dur: 1.4, rise: 12, color: g.color(f) }); } return; }
    if (d?.a) { if (g.live() && g.plays && !m.done) { m.recv(); g.sfx('warn'); g.buzz('twice'); g.fx.text(g.W / 2, g.area.y + 118, `${g.name(f)} savonne tes prises`, { size: 23, dur: 1.7, rise: 12, color: g.color(f) }); } return; }
    if (d?.q !== undefined) { const mine = d.q === g.id; g.fx.text(g.W / 2, g.area.y + (mine ? g.area.h * .3 : 84), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.q) + ' est en haut', { size: mine ? 46 : 20, dur: mine ? 2 : 1.4, color: COL[SLOT[d.q]] }); if (mine) { g.sfx('win'); g.buzz('heavy'); } }
  }
  poudre(x, y, n, col, v = 5) { for (let i = 0; i < n && this.bits.length < 70; i++) this.bits.push({ x, y, vx: (Math.random() - .5) * v, vy: Math.random() * v, t: 0, s: .08 + Math.random() * .14, col }); }
  events() {
    const g = this.g, m = this.me; for (const [k, a] of m.ev.splice(0)) { const p = this.px(m.x, m.y);
      if (k === 'prise') { g.sfx('place', { vol: .45, rate: 1 + (m.y % 6) * .05 }); g.buzz('click'); const q = ici(a, m.t); this.poudre(q[0], a.len ? m.y + 2 : q[1], 4, '#FFFFFF', 3); } else if (k === 'elan') g.sfx('swish', { vol: .3 + a * .03, rate: 1.2 }); else if (k === 'clip') g.sfx('tick', { vol: .6, rate: .8 });
      else if (k === 'casse') { g.sfx('crash', { vol: .35, rate: 1.5 }); g.buzz('twice'); this.poudre(a.x, a.y, 12, T.sub, 7); } else if (k === 'glisse') { g.sfx('bad', { vol: .4 }); g.buzz('twice'); } else if (k === 'ressort') { g.sfx('zap', { vol: .5, rate: .8 }); g.buzz('heavy'); this.bond = [a, performance.now()]; }
      else if (k === 'pique' || k === 'choc') { g.sfx('hit'); g.buzz('fall'); g.fx.shake(11); this.poudre(m.x, m.y, 12, COL[SLOT[g.id]], 8); if (k === 'pique') g.fx.text(p.x, p.y - 40, 'Aïe', { size: 26, color: COL[1] }); } else if (k === 'corde') { g.sfx('drop', { vol: .5 }); g.buzz('heavy'); this.tendu = performance.now(); } else if (k === 'tete') { g.sfx('hit', { vol: .4 }); g.buzz('click'); }
      else if (k === 'accroche') { g.to(a, { p: 1 }); g.sfx('steal', { vol: .7 }); g.buzz('heavy'); g.fx.text(p.x, p.y - 50, `Merci ${g.name(a)}`, { size: 20, color: g.color(a) }); } else if (k === 'gant') { g.sfx('pick'); g.buzz('click'); g.fx.text(p.x, p.y - 44, 'Bras longs', { size: 22 }); }
      else if (k === 'savon') { const l = g.foes(), Y = i => this.gh.at(i)?.[2] ?? -9, id = l.length ? l.reduce((u, v) => Y(v) > Y(u) ? v : u) : null; g.sfx('pop', { rate: .8 }); g.buzz('click'); if (id !== null) { g.to(id, { a: 1 }); const q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, 5, 6, 16); g.fx.text(p.x, p.y - 44, `Du savon pour ${g.name(id)}`, { size: 20, color: g.color(id) }); } }
      else if (k === 'fin') { g.score(1000 + Math.max(0, Math.round((SECS - m.done) * 10))); g.send({ f: 1 }); this.dire(true); }
    }
  }
  dire(now) { const g = this.g, m = this.me, n = performance.now(); if (!now && n - this.said < 85) return; this.said = n; if (!m.done) g.score(Math.floor(m.part * 1000)); this.gh.tell(pack(m), true); }
  draw(c, dt, t) {
    const g = this.g, m = this.me, A = g.area; if (!this.u) this.layout(); const tete = [null, -1]; this.gh.each((id, q) => { if (q[2] > tete[1]) { tete[0] = id; tete[1] = q[2]; } }); m.foes.length = 0; if (t > .5) this.gh.each((id, q) => { if (q[2] < this.K.end) m.foes.push([id, q[1], q[2], id === tete[0] && q[2] > m.y]); });
    if (g.plays && t > 0 && (g.live() || m.done)) { let n = 0; while (m.t < t && n++ < 400) { if (this.rob) this.rob(DT); else { if (this.tient !== undefined && !m.main) this.tient = undefined; if (!m.main) for (const [id, f] of this.doigt) if (this.tient === undefined && !f.b) this.saisit(id, f); if (!m.main && n === 1) for (const f of this.doigt.values()) if (f.b && m.t - (f.pose ?? (f.pose = m.t)) > .25) { f.b = null; f.pose = undefined; } } m.step(DT); this.cam(m, DT, 60); } if (!g.demo) { this.events(); this.dire(); } else m.ev.length = 0; }
    if (!g.plays || m.done && t > m.done + 1.6) { let w = null; this.gh.each((id, q) => { if (q[2] < this.K.end - .1 && (!w || q[2] > w.y)) w = { x: q[1], y: q[2] }; }); if (w) this.cam(w, dt, 5); }
    if (!g.demo) { const i = this.K.rang(this.cy + 1); if (i > (this.zi ?? -1)) { this.zi = i; g.fx.text(g.W / 2, A.y + 74, VOIES[this.K.Z[i].z], { size: 26, dur: 1.7, rise: 12 }); if (i) g.sfx('pass', { vol: .35 }); } }
    c.save(); if (!g.demo) { rrect(c, A.x + (g.land ? 0 : 8), A.y, A.w - (g.land ? 0 : 16), A.h, 16); c.clip(); } c.fillStyle = T.bg; c.fillRect(A.x, A.y, A.w, A.h); const o = this.px(0, 0); c.translate(o.x, o.y); c.scale(this.u, -this.u); this.scene(c, dt, t); c.restore(); if (!g.demo) this.cadre(c, t);
  }
  cam(m, dt, k) { this.cx += (m.x - this.cx) * Math.min(1, dt * k); this.cy += (m.y - this.cy) * Math.min(1, dt * k); }
  scene(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, D = T.dark, A = g.area, hw = A.w / this.u / 2 + 1, x0 = this.cx - hw, x1 = this.cx + hw, y0 = this.cy - A.h * .38 / this.u - 1, y1 = this.cy + A.h * .62 / this.u + 1, now = Math.max(0, t), n = performance.now();
    c.fillStyle = T.panel; c.fillRect(-.2, Math.max(-.1, y0), L_ + .4, Math.min(K.end + 2.4, y1) - Math.max(-.1, y0)); for (let j = Math.floor(y0 / 2.4); j * 2.4 < y1; j++) for (let i = 0; i < 3; i++) { const q = Math.abs(Math.sin(j * 7.13 + i * 3.7) * 43758.5) % 1; if (q < .55 && j * 2.4 > 0 && j * 2.4 < K.end) { c.globalAlpha = .55; for (let e = 0; e < 2; e++) box(c, i * 4 + .3 + q * 1.6 + e * .5, j * 2.4 + q + e * .62, 1.7 + q, .54, .06, T.cell); c.globalAlpha = 1; } }
    for (const z of K.Z) { const X = z.y; if (X > y0 && X < y1 && X > 1) { c.globalAlpha = .5; box(c, 0, X - .05, L_, .1, .05, T.sub); c.globalAlpha = 1; } if (z.z === 'glace' && X < y1 && z.h > y0) { c.globalAlpha = D ? .16 : .3; box(c, 0, Math.max(X, y0), L_, Math.min(z.h, y1) - Math.max(X, y0), 0, COL[5]); c.globalAlpha = 1; } }
    if (y0 < 0) { c.fillStyle = D ? '#3A404B' : '#C9CED7'; c.fillRect(x0, y0, x1 - x0, -y0); } if (K.end + 2.4 < y1) { const Y = K.end + 1.2; for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? T.ink : D ? '#59606B' : '#FFFFFF'; c.fillRect(i * .6, Y + j * .6, .61, .61); } }
    for (const d of K.dalle) if (d.hi > y0 && d.lo < y1) { box(c, d.a - .2, d.lo, d.b - d.a + .4, d.hi - d.lo, .22, D ? '#59606D' : '#59606D'); box(c, d.a - .2, d.hi - .22, d.b - d.a + .4, .22, .1, D ? '#7A8393' : '#858E9C'); }
    const q = K.piton[m.p], cord = D ? '#8A93A0' : '#9AA2AF'; for (const e of K.piton) if (e.y > y0 && e.y < y1 && e.y > 1) { dot(c, e.x + .9, e.y, .16, cord); dot(c, e.x + .9, e.y, .07, T.panel); } if (g.plays && !m.done && m.p) { const X = q.x + .9, mou = Math.max(0, Math.min(1.6, 2.2 - Math.abs(m.y - q.y) * .2)); c.strokeStyle = cord; c.lineWidth = .1; c.beginPath(); c.moveTo(X, q.y); c.quadraticCurveTo((X + m.x) / 2 + mou * .4, (q.y + m.y) / 2 - mou, m.x, m.y - .4); c.stroke(); }
    for (const h of K.h) { if (h.y + (h.len ?? 0) < y0 - 3) continue; if (h.y > y1 + 3) break; this.prise(c, h, now, n); }
    for (const b of K.bon) if (!m.had.has(b) && b.y > y0 && b.y < y1) this.objet(c, b, t);
    for (const [x, y] of K.pierre(now)) { if (y > y0 - 2 && y < y1 + 1) { c.save(); c.translate(x, y); c.rotate(now * 3 + x); box(c, -.72, -.72, 1.44, 1.44, .4, '#7A5238'); box(c, -.42, -.1, .5, .4, .14, '#936849'); c.restore(); } else if (y >= y1 && y < y1 + 9) { const Y = this.cy + A.h * .62 / this.u - 1.6, k = 1 - (y - y1) / 9; c.globalAlpha = .4 + .6 * k; c.fillStyle = COL[1]; c.beginPath(); c.moveTo(x - .42, Y); c.lineTo(x + .42, Y); c.lineTo(x, Y - .6); c.fill(); c.globalAlpha = 1; } }
    for (const b of this.bits) { b.t += dt; b.vy -= 12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = clamp(1.6 - b.t * 2.6, 0, 1); c.fillStyle = b.col; c.fillRect(b.x - b.s, b.y - b.s, b.s * 2, b.s * 2); } this.bits = this.bits.filter(b => b.t < .62); c.globalAlpha = 1;
    const noms = [], tete = m.foes.find(f => f[3]); this.gh.each((id, s) => { const [, x, y, hx, hy, on] = s; if (tete && tete[0] === id && y - CORDE < y1) { const dx = Math.sin(now * 2.2) * .25; c.strokeStyle = COL[SLOT[id]]; c.lineWidth = .2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - .4); c.quadraticCurveTo(x + dx * 2, y - CORDE / 2, x + dx, y - CORDE); c.stroke(); for (let k = 2; k < CORDE; k += 1.7) dot(c, x + dx * k / CORDE * 1.4, y - k, .24, COL[SLOT[id]]); } if (y < y0 - 2 || y > y1 + 2) return; const pres = Math.hypot(x - m.x, y - m.y) < 1.3; c.globalAlpha = pres && g.plays ? .5 : .92; this.corps(c, id, x, y, on > .5 ? [hx, hy] : null, 0, now, .9); c.globalAlpha = 1; noms.push([id, x, y + 1.25]); });
    if (g.plays) { const p = m.main && m.ou(m.main); this.sw = lerp(this.sw, clamp(-m.vx * .1 + (p ? (p[0] - m.x) * -.1 : 0), -.6, .6), Math.min(1, dt * 7)); let autre = null; for (const [id, f] of this.doigt) if (id !== this.tient && f.b && m.main) { const e = m.ou({ ...f.b, gl: 0 }); if (e && Math.hypot(e[0] - m.x, e[1] - m.y) < m.bras + .5) autre = e; } this.corps(c, g.id, m.x, m.y + (this.tendu && n - this.tendu < 300 ? Math.sin((n - this.tendu) / 48) * .2 : 0), p, this.sw, now, 1, autre, m); }
    if (this.loin && n - this.loin[2] < 260) { c.globalAlpha = 1 - (n - this.loin[2]) / 260; line(c, COL[SLOT[g.id]], .2, [m.x, m.y], [lerp(m.x, this.loin[0], m.bras / Math.max(m.bras, Math.hypot(this.loin[0] - m.x, this.loin[1] - m.y))), lerp(m.y, this.loin[1], m.bras / Math.max(m.bras, Math.hypot(this.loin[0] - m.x, this.loin[1] - m.y)))]); c.globalAlpha = 1; }
    for (const [id, x, y] of noms) { c.save(); c.translate(x, y); c.scale(1 / this.u, -1 / this.u); tag(c, g.name(id), 0, 0, SLOT[id], 12); c.restore(); }
  }
  /** Une prise. Celles que mon bras atteint sont en couleur, les autres pâlissent. */
  prise(c, h, t, n) {
    const m = this.me, [x, y] = ici(h, t), pres = Math.hypot(x - m.x, (h.len ? clamp(m.y, y, y + h.len) : y) - m.y) < m.bras + .25, D = T.dark; if (m.casse.has(h)) { const e = m.t - m.casse.get(h); if (e < 4) { if (e < .7) { c.globalAlpha = 1 - e / .7; dot(c, x - .2, y - e * e * 14, .3, '#A98B6B'); dot(c, x + .25, y - .2 - e * e * 11, .26, '#A98B6B'); c.globalAlpha = 1; } return; } }
    if (h.am) { box(c, h.x - h.am - .3, y - .12, h.am * 2 + .6, .24, .12, T.line); } if (h.R && h.m) { c.strokeStyle = T.line; c.lineWidth = .3; c.beginPath(); c.arc(h.x, h.y, h.R, 0, 7); c.stroke(); dot(c, h.x, h.y, .5, T.line); for (let i = 0; i < 5; i++) { const a = h.w * t + h.f + i * 1.2566; line(c, T.line, .16, [h.x, h.y], [h.x + Math.cos(a) * h.R, h.y + Math.sin(a) * h.R]); } }
    c.save(); c.translate(x, y); c.globalAlpha = pres ? 1 : .5; const M = m.main?.h === h ? m.main : null; if (M) c.translate(0, -M.gl);
    if (h.k === 'barre') { box(c, -.24, -.3, .48, h.len + .6, .24, shade(COL[h.c], -.25)); box(c, -.24, -.3, .3, h.len + .6, .15, COL[h.c]); for (const e of [-.1, h.len + .1]) dot(c, 0, e, .34, D ? '#59606D' : '#858E9C'); }
    else if (h.k === 'oursin') { c.rotate(h.y); c.fillStyle = D ? '#A9333A' : '#23262D'; c.beginPath(); for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9, r = i % 2 ? .42 : .82; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); dot(c, 0, 0, .24, COL[1]); }
    else if (h.k === 'ressort') { const u = this.bond?.[0] === h ? clamp((n - this.bond[1]) / 400, 0, 1) : 1, e = Math.sin(u * 9) * (1 - u) * .4; box(c, -.75, -.5, 1.5, .3, .12, D ? '#59606D' : '#858E9C'); for (const s of [-.4, .4]) line(c, T.sub, .12, [s - .15, -.2], [s + .15, -.05], [s - .15, .1], [s + .15, .25 + e]); box(c, -.85, .25 + e, 1.7, .36, .16, COL[1]); }
    else { const col = h.k === 'friable' ? '#A98B6B' : h.k === 'glace' ? '#8FCBE3' : COL[h.c], r = h.r, j = M && h.k === 'friable' ? Math.sin(n / 14) * .06 : 0; c.translate(j, 0); c.rotate((h.i * 1.7 % 1 - .5) * .7); box(c, -r * 1.12, -r * .92, r * 2.24, r * 1.72, r * .7, shade(col, -.28)); box(c, -r * 1.12, -r * .76, r * 2.24, r * 1.6, r * .7, col); if (h.k === 'friable') { const k = M ? clamp((m.t - M.t) / .75, 0, 1) : .3; c.strokeStyle = '#5E452E'; c.lineWidth = .08 + k * .1; c.beginPath(); c.moveTo(-r * .7, r * .3); c.lineTo(-r * .1, 0); c.lineTo(r * .1, r * .4); c.moveTo(-r * .1, 0); c.lineTo(r * .3, -r * .5); c.lineTo(r * .8, -r * .2); c.stroke(); } else if (h.k === 'glace') { box(c, -r * .7, r * .2, r * .9, r * .24, .06, '#FFFFFFCC'); c.fillStyle = col; c.beginPath(); c.moveTo(-r * .5, -r * .7); c.lineTo(-r * .3, -r * 1.35); c.lineTo(-r * .1, -r * .7); c.moveTo(r * .2, -r * .7); c.lineTo(r * .4, -r * 1.2); c.lineTo(r * .6, -r * .7); c.fill(); } else dot(c, 0, .02, r * .2, shade(col, -.3)); }
    if (m.t < m.savon && pres && !M && h.k !== 'oursin') for (let i = 0; i < 3; i++) { c.globalAlpha = .7; dot(c, Math.sin(t * 2 + i * 2 + h.i) * .5, .4 + i * .2, .16 + i * .05, '#FFFFFF'); } c.restore(); c.globalAlpha = 1;
  }
  /** Un grimpeur : un bloc à deux bras. */
  corps(c, id, x, y, main, sw, t, k, autre, m) {
    const col = COL[SLOT[id]], som = shade(col, -.3), a = sw, S = [[-.42 * k, .2], [.42 * k, .2]], bras = (s, p) => { const X = x + s[0], Y = y + s[1], d = Math.hypot(p[0] - X, p[1] - Y), pli = Math.max(0, 2.6 - d) * .5 * Math.sign(s[0] || 1); c.strokeStyle = som; c.lineWidth = .34 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo((X + p[0]) / 2 + pli, (Y + p[1]) / 2 - Math.abs(pli) * .5, p[0], p[1]); c.stroke(); dot(c, p[0], p[1], .36 * k, col); dot(c, p[0], p[1], .16 * k, '#FFFFFFAA'); };
    c.lineCap = 'round'; for (const s of [-.3, .3]) { const l = Math.sin(t * 7 + s * 9 + id) * (main ? .12 : .3); line(c, som, .3 * k, [x + s * k, y - .4 * k], [x + s * k + a * .7 + l, y - 1.05 * k], [x + s * k + a * 1.2 + l * .6, y - 1.5 * k]); }
    const g = main && main[0] < x ? 0 : 1; if (!main) { bras(S[0], [x - 1.1 + a, y + .9 + Math.sin(t * 9) * .15]); bras(S[1], [x + 1.1 + a, y + .9 + Math.cos(t * 9) * .15]); } else { bras(S[1 - g], autre ?? [x + (g ? -1 : 1) * .9 + a, y - .5]); bras(S[g], main); }
    c.save(); c.translate(x, y); c.rotate(a * .5); box(c, -.62 * k, -.66 * k, 1.24 * k, 1.3 * k, .3 * k, som); box(c, -.62 * k, -.54 * k, 1.24 * k, 1.18 * k, .3 * k, col); c.scale(1, -1); const mal = m && (m.t < m.gele || !m.main && m.vy < -6); eyes(c, 0, -.16 * k, .22 * k, main ? clamp((main[0] - x) * .5, -1, 1) : 0, mal ? 1 : -1); c.restore();
  }
  objet(c, b, t) { c.save(); c.translate(b.x, b.y + Math.sin(t * 4 + b.x) * .12); c.globalAlpha = .28; dot(c, 0, 0, .95, COL[b.k === 'savon' ? 5 : 3]); c.globalAlpha = 1; if (b.k === 'savon') { box(c, -.6, -.4, 1.2, .74, .3, COL[4]); box(c, -.34, .02, .68, .14, .07, '#FFFFFF99'); dot(c, .5, .5, .22, '#FFFFFF'); dot(c, .16, .62, .14, '#FFFFFF'); } else { box(c, -.4, -.55, .8, .8, .24, COL[3]); for (let i = 0; i < 3; i++) box(c, -.4 + i * .28, .05, .24, .6, .12, COL[3]); box(c, -.66, -.2, .36, .5, .15, COL[3]); box(c, -.4, -.62, .8, .26, .08, '#8A6410'); } c.restore(); }
  /** La course, en hauteur sur le côté. */
  cadre(c, t) {
    const g = this.g, m = this.me, A = g.area, x = A.x + A.w - 24, y = A.y + A.h - 28, h = A.h - 56, at = v => y - h * clamp(v / this.K.end, 0, 1); c.globalAlpha = .85; box(c, x - 12, A.y + 12, 24, A.h - 24, 12, T.panel); c.globalAlpha = 1; box(c, x - 3, y - h, 6, h, 3, T.line); for (const z of this.K.Z) if (z.y > 2) box(c, x - 5, at(z.y) - 1, 10, 2, 1, T.sub + '66'); this.gh.each((id, q) => { dot(c, x, at(q[2]), 8, T.panel); dot(c, x, at(q[2]), 6, COL[SLOT[id]]); }); if (g.plays) { dot(c, x, at(m.y), 10, T.panel); dot(c, x, at(m.y), 8, COL[SLOT[g.id]]); }
    if (t < 6 && g.plays && !this.rob && m.haut < 5) { const s = !this.vu ? 'Attrape une prise' : 'Tire vers le bas, puis attrape la suivante'; text(c, s, g.W / 2, A.y + A.h - 34, 18, T.ink, { w: 700, max: A.w - 90 }); }
  }
}
export const paroi = {
  id: 'paroi', name: 'La paroi', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Attrape une prise et tire vers le bas pour grimper. Le premier en haut gagne.',
  how: 'Tire une prise vers le bas pour monter, lâche d\'un coup sec pour bondir, puis attrape la suivante ; avec deux pouces, tu ne lâches jamais. Certaines prises s\'effritent, glissent ou piquent, et des pierres tombent sous les flèches rouges. Si tu tombes, ta corde te retient au dernier piton. Attrape un autre joueur, ou la corde qui pend sous le premier : tu montes et il descend. Le savon fait glisser celui qui mène, le gant allonge tes bras. Neuf passages tirés au sort.',
  art: L('M12 11L6.500 4M13 12L18 8', 'B', 2.4) + O(6, 3.6, 2.8, 'Y') + O(19, 7.6, 2.8, 'R') + Q(8, 9.5, 9, 'B', 2.4) + L('M10.500 18V22M14.500 18V21', 'B', 2.4),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f && !fin.has(id)) { fin.add(id); s.all({ q: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 14000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Voie(g),
  bot(b) {
    const n = b.ids.length, m = new Grimpeur(new Mur(b.seed), b.id, L_ / 2 + (b.ids.indexOf(b.id) - (n - 1) / 2) * 1.5), p = guide(m, b.level, b.rng), at = {}; let said = 0, over = false; return {
      on(f, d) { if (Array.isArray(d)) at[f] = d; else if (d?.p === 1 && d.n === undefined) m.tire(); else if (d?.a) m.recv(); },
      tick(t) {
        if (t <= 0 || !b.live()) return; const l = b.foes().filter(i => at[i] && at[i][2] < m.K.end), h = l.length ? l.reduce((a, i) => at[i][2] > at[a][2] ? i : a) : null; m.foes = t > .5 ? l.map(i => [i, at[i][1], at[i][2], i === h]) : []; while (m.t < t) { p(1 / 60); m.step(1 / 60); }
        for (const e of m.ev.splice(0)) if (e[0] === 'savon') { if (h !== null) b.to(h, { a: 1 }); } else if (e[0] === 'accroche') b.to(e[1], { p: 1 }); else if (e[0] === 'fin') { over = true; b.score(1000 + Math.max(0, Math.round((SECS - m.done) * 10))); b.send({ f: 1 }); }
        if (t - said > .09) { said = t; if (!over) b.score(Math.floor(m.part * 1000)); b.cast(pack(m).map(v => +v.toFixed(2))); }
      },
    };
  },
};
/** Vignette : le guide grimpe pour de bon. */
paroi.demo = (() => { let v = null, was = 1e9; return [7, (c, t) => { if (t < was) { v = new Voie({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 4, plays: true, demo: true, area: { x: 0, y: 0, w: 100, h: 100 }, W: 100, H: 100, t: () => 0, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]] }); v.layout(); v.u = 9; v.pilot = true; v.draw(c, .033, 3); } was = t; c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); v.draw(c, .033, 3 + t); c.restore(); }]; })();
