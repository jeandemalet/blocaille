import { T, COL, SLOT, block, text, rrect } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { dot, eyes, line, box } from '../core/mini.js';
import { Ghosts, tag } from '../core/kit.js';
import { o as O, l as L, q as Q } from '../core/art.js';
import { pioche } from './epreuve.js';

/* ---------- Le tracé ----------
 * Une petite voiture avance toute seule au-dessus du vide. Le doigt trace la route devant elle, et l'encre est comptée.
 * Les routes des autres portent aussi : suivre celui qui mène ne coûte rien. Tout est en unités de monde, y vers le haut. */
const DT = 1 / 120, SECS = 110, G = 12, VC = 7.4, INK = 38, PAS = .35, PEN = 40, NB = 8;
const PAYS = { ilots: 'Les îlots', piliers: 'Les piliers', marches: 'Le grand escalier', gommes: 'Les gommes', sec: 'L\'encre ne tient pas', grotte: 'La grotte', portes: 'Les portes', routes: 'En haut ou en bas', pente: 'La grande descente' };

/** Le parcours. mur : rectangle plein, on roule dessus et on s'écrase sur ses côtés ; nul : zone sans encre ; way : un chemin qui passe toujours. */
export class Monde {
  constructor(seed) {
    this.r = rng(mix(seed, 8810)); this.mur = []; this.nul = []; this.gate = []; this.gom = []; this.bon = []; this.way = [[-40, 0]]; this.haut = []; this.Z = []; const tire = pioche(this.r, Object.keys(PAYS)); let x = 11, y = 0; this.pose(-40, 11, 0); this.way.push([11, 0]);
    for (let i = 0; i < NB; i++) { let z = tire(); if (!i && (z === 'gommes' || z === 'sec' || z === 'portes')) z = tire(); this.Z.push({ x: x - 3, z }); [x, y] = this[z](x, y, i / (NB - 1)); this.bon.push({ k: 'pot', x: x + 2.5, y: y + .9 }); if (i % 2) this.bon.push({ k: 'gomme', x: x - 1.5, y: y + 3.4 }); this.pose(x, x + 7, y); this.way.push([x, y], [x + 7, y]); x += 7; }
    this.end = x - 1; this.pose(x - .5, x + 60, y); this.way.push([x + 60, y]); this.bon.forEach((e, i) => e.i = i); this.mur.sort((a, b) => a.a - b.a);
  }
  pose(a, b, y, lo = y - 1.1) { this.mur.push({ a, b, lo, hi: y }); }
  /** Hauteur du chemin sûr. */
  y(x, l = this.way) { let a = 0, b = l.length - 1; if (x <= l[0][0]) return l[0][1]; if (x >= l[b][0]) return l[b][1]; while (b - a > 1) { const m = a + b >> 1; if (l[m][0] <= x) a = m; else b = m; } return lerp(l[a][1], l[b][1], (x - l[a][0]) / (l[b][0] - l[a][0] || 1)); }
  rang(x) { let i = this.Z.length - 1; while (i > 0 && this.Z[i].x > x) i--; return i; }
  ilots(x, y, lv) { const r = this.r; for (let i = 0; i < 5; i++) { const g = lerp(5, 7.5, lv) + r() * 2, w = 3.4 + r() * 2.4, d = r.range(-3, 3); if (r() < .4) this.bon.push({ k: 'turbo', x: x + g + w / 2, y: y + d + .8 }); else if (r() < .35) this.bon.push({ k: 'pot', x: x + g / 2, y: y + Math.max(0, d) + 2.6 }); this.way.push([x, y], [x + g, y + d]); x += g; y += d; this.pose(x, x + w, y); x += w; this.way.push([x, y]); } return [x + 4, y]; }
  piliers(x, y, lv) { const r = this.r, gap = lerp(5.4, 3.9, lv), e = lerp(9.5, 8.4, lv); let s = r() < .5 ? 1 : -1; for (let i = 0; i < 5; i++) { x += e; const d = s * r.range(1.2, 3.6); s = r() < .75 ? -s : s; y += d; this.mur.push({ a: x, b: x + 1.7, lo: y - 40, hi: y - .8, pil: 1 }, { a: x, b: x + 1.7, lo: y + gap - .8, hi: y + 40, pil: 1 }); this.way.push([x - .6, y], [x + 2.2, y]); if (r() < .4) this.bon.push({ k: 'turbo', x: x + .9, y: y + .9 }); } return [x + 7, y]; }
  marches(x, y, lv) { const r = this.r, n = 4; for (let i = 0; i < n; i++) { const e = lerp(8.4, 7.4, lv) + r(), h = lerp(2.2, 3.7, lv) + r() * .8, w = 3.4 + r(); this.way.push([x, y], [x + e - .7, y + h + .1]); y += h; x += e; this.pose(x, x + w, y, y - 30); x += w; this.way.push([x, y]); if (i === 1) this.bon.push({ k: 'pot', x: x - w / 2, y: y + .9 }); } this.bon.push({ k: 'turbo', x: x + 5, y: y - 1.6 }); this.way.push([x + 14, y - 9]); return [x + 14, y - 9]; }
  gommes(x, y, lv) { const r = this.r, n = 5; this.way.push([x, y]); for (let i = 0; i < n; i++) { x += 8.2; y += r.range(-1.6, 1.6); this.way.push([x, y]); this.gom.push({ x, y: y + r.range(-.6, .6), am: r.range(2.6, 4.2), w: r.range(.9, 1.3 + lv * .7), f: r() * 6.28, d: 1.5 }); if (i % 2) this.bon.push({ k: 'pot', x: x + 4, y: y + r.range(-1, 1.6) }); if (i === 2) { this.pose(x + 2.4, x + 5.4, y); this.way.push([x + 2.4, y], [x + 5.4, y]); } } return [x + 7, y]; }
  /** Des bandes où rien ne s'écrit : il faut un tremplin avant, et une route qui attend plus bas. */
  sauts(x, y, w, e) { this.way.push([x + e - 3.4, y - .2], [x + e, y + 1.3]); this.nul.push({ a: x + e, b: x + e + w, lo: y - 17, hi: y + 18 }); const Y = y - .5 - w * .16; this.way.push([x + e + w, Y], [x + e + w + 2.4, Y]); return [x + e + w + 2.4, Y]; }
  sec(x, y, lv) { const r = this.r; this.way.push([x, y]); for (let i = 0; i < 4; i++) { const w = lerp(2.3, 3.7, lv) + r() * .6, e = 7.6 + r() * 1.5; if (r() < .5) this.bon.push({ k: 'turbo', x: x + e + w + 1.8, y: y - .2 - w * .16 }); [x, y] = this.sauts(x, y, w, e); } return [x + 4, y]; }
  grotte(x, y, lv) { const r = this.r, n = 7, F = [y]; let s = 1; for (let i = 0; i < n; i++) { s = r() < .7 ? -s : s; F.push(F.at(-1) + s * r.range(.9, lerp(1.9, 2.8, lv))); } const H = lerp(5.2, 4.2, lv); x += 3; for (let i = 1; i <= n; i++) { const w = 6.3 + r(), f = F[i], c = Math.max(f, F[i - 1], F[i + 1] ?? f) + H - 1; this.way.push([x - 3.4, F[i - 1] + .05], [x - .5, Math.max(f, F[i - 1]) + .15]); if (f < F[i - 1]) this.way.push([x + 3, f + .05]); else this.way.push([x + .3, f]); this.mur.push({ a: x, b: x + w, lo: f - 40, hi: f, roc: 1 }, { a: x, b: x + w, lo: c + r() * .5, hi: c + 40, roc: 1 }); if (r() < .3) this.bon.push({ k: 'turbo', x: x + w / 2, y: f + .9 }); x += w; } this.way.push([x, F[n]]); return [x + 4, F[n]]; }
  portes(x, y, lv) { const r = this.r, gap = lerp(5.4, 4.5, lv); this.way.push([x, y]); for (let i = 0; i < 4; i++) { x += 10; y += r.range(-1.4, 1.4); const mv = { am: r.range(1.8, 3), w: r.range(.8, 1.15 + lv * .4), f: r() * 6.28 }; this.mur.push({ a: x, b: x + 1.6, lo: y - 40, hi: y + .6 - gap / 2, mv, pil: 1 }, { a: x, b: x + 1.6, lo: y + .6 + gap / 2, hi: y + 40, mv, pil: 1 }); this.way.push([x - .6, y], [x + 2.1, y]); this.gate.push({ x, y, mv }); if (r() < .35) this.bon.push({ k: 'pot', x: x + 5.5, y: y + r.range(-2, 2) }); } return [x + 7, y]; }
  /** Un long mur coupe la route : dessus, on roule sans encre avec des turbos, mais il faut grimper et sauter les trous ; dessous, c'est tout droit. */
  routes(x, y, lv) { const r = this.r, h = lerp(4.6, 5.4, lv), a = x + 10, l = []; let X = a; for (let i = 0; i < 3; i++) { const w = 9 + r() * 2; this.mur.push({ a: X, b: X + w, lo: y + h - 1, hi: y + h }); l.push([X - (i ? .2 : .8), y + h + .1], [X + w, y + h]); this.bon.push({ k: 'turbo', x: X + w * .55, y: y + h + .9 }); X += w + 3.4; } X -= 3.4; this.way.push([x, y]); for (let i = 0; i < 3; i++) { const p = a + 5 + i * 10, up = r() < .5; if (p < X - 3) { if (up) { this.mur.push({ a: p, b: p + 1.6, lo: y + 1.6, hi: y + h - .9, pil: 1 }); this.way.push([p - 1, y - .6], [p + 2.4, y - .6]); } else { this.mur.push({ a: p, b: p + 1.6, lo: y - 40, hi: y - 1.4, pil: 1 }); this.way.push([p - 1, y - .3], [p + 2.4, y - .3]); } } } this.bon.push({ k: 'pot', x: a + 1.6, y: y + h + .9 }); this.haut.push({ a: x, b: X + 6, l: [[x, y], [a - 3, y + h * .8], ...l, [X + 6, y + 1]] }); this.way.push([X, y]); return [X + 7, y]; }
  pente(x, y, lv) { const r = this.r; this.way.push([x, y]); for (let i = 0; i < 6; i++) { x += 8.6; y -= r.range(1.8, 3.4); if (i % 2) this.bon.push({ k: 'pot', x: x - 3.6, y: y + 2.2 }); this.way.push([x - .4, y], [x + 2.2, y - .5]); y -= .5; const s = r() < .5 ? -1 : 1, z = 2 + r() * 1.4; this.mur.push(s > 0 ? { a: x, b: x + z, lo: y + 3, hi: y + 3 + z, bloc: 1 } : { a: x, b: x + z, lo: y - 1 - z, hi: y - .8, bloc: 1 }); if (r() < .45) this.bon.push({ k: 'turbo', x: x + 5, y: y - 1.2 }); } this.way.push([x + 9, y - 2]); return [x + 9, y - 2]; }
}
const bouge = (e, t) => e.mv ? e.mv.am * Math.sin(e.mv.w * t + e.mv.f) : 0, gy = (e, t) => e.y + e.am * Math.sin(e.w * t + e.f);

/** Un trait : des points de gauche à droite. ok[i] tombe quand une gomme passe. */
class Trait {
  constructor(id, x, y, t) { this.id = id; this.X = [x]; this.Y = [y]; this.S = [t]; this.ok = [1]; }
  add(x, y, t) { this.X.push(x); this.Y.push(y); this.S.push(t); this.ok.push(1); }
  i(x) { const X = this.X; let a = 0, b = X.length - 1; if (b < 1 || x < X[0] || x > X[b]) return -1; while (b - a > 1) { const m = a + b >> 1; if (X[m] <= x) a = m; else b = m; } return this.ok[a] && this.ok[b] ? a : -1; }
  h(x) { const i = this.i(x); return i < 0 ? undefined : lerp(this.Y[i], this.Y[i + 1], (x - this.X[i]) / (this.X[i + 1] - this.X[i])); }
}

/** Une voiture et sa plume. */
export class Auto {
  constructor(K, id = 0) { Object.assign(this, { K, id, t: 0, x: -2, y: 0, vx: 0, vy: 0, v: 0, sur: null, a: 0, encre: INK, ligne: [], cur: null, pen: null, stop: 0, turbo: -9, had: new Set(), ev: [], sent: [], aide: null, done: 0, bas: -2, gommee: null, roue: 0, aspire: 0, vite: 1 }); }
  /** Hauteur d'un appui en x. */
  h(o, x, t = this.t) { if (o instanceof Trait) return o.h(x); return x >= o.a && x <= o.b ? o.hi + bouge(o, t) : undefined; }
  *appuis(x) { for (const m of this.K.mur) { if (m.a > x + 1) break; if (m.b >= x && m.a <= x) yield m; } if (this.aide && x >= this.aide.a && x <= this.aide.b) yield this.aide; for (const l of this.ligne) if (l.X[0] <= x && l.X.at(-1) >= x) yield l; }
  /** Le meilleur appui entre deux hauteurs. */
  cherche(x, lo, hi) { let b = null, H = -1e9; for (const o of this.appuis(x)) { const h = this.h(o, x); if (h !== undefined && h >= lo && h <= hi && h > H) { H = h; b = o; } } return b && [b, H]; }
  sec(x, y) { for (const s of this.K.nul) if (x > s.a && x < s.b && y > s.lo && y < s.hi) return true; for (const m of this.K.mur) { if (m.a > x + 1) break; if (x > m.a && x < m.b) { const d = bouge(m, this.t); if (y > m.lo + d && y < m.hi + d - .15) return true; } } return false; }
  /** D'où part un nouveau trait : du bout de ma route, ou d'un point qui laisse une pente praticable jusqu'à la plume. */
  racine(x, y) {
    for (let k = .3; k < 7.5 && x - k > this.x + .2; k += PAS) { const X = x - k, p = Math.max(.7, k * 1.35), e = this.cherche(X, y - p, y + p); if (!e) continue; for (let i = 1; i < 8; i++) if (this.sec(lerp(X, x, i / 8), lerp(e[1], y, i / 8) + .1)) return [x, y]; return [X, e[1]]; } return [x, y];
  }
  /** La plume avance jusqu'à (x, y) : une suite de petits points, tant qu'il reste de l'encre. Sur un sol tout fait, elle se repose. */
  ecrit(x, y) {
    let c = this.cur; if (c && (x < c.X.at(-1) - 1.4 || !c.ok.at(-1))) c = this.cur = null; for (const m of this.K.mur) { if (m.a > x) break; if (m.b > x && Math.abs(m.hi + bouge(m, this.t) - y) < .55) { this.cur = null; return; } }
    if (!c) { const [X, Y] = this.racine(x, y); if (this.encre <= 1 || this.sec(X, Y + .1)) return; c = this.cur = new Trait(this.id, X, Y, this.t); this.ligne.push(c); this.sent.push(null, [X, Y]); }
    let e = c.X.at(-1), f = c.Y.at(-1), n = 0; if (x - e > 12) { this.cur = null; return; } while (x - e >= PAS && n++ < 40) { const s = clamp((y - f) / (x - e), -1.7, 1.7), X = e + PAS, Y = f + s * PAS, d = PAS * Math.hypot(1, s); if (this.encre < d) { this.ev.push(['sec']); this.cur = null; return; } if (this.sec(X, Y)) { this.cur = null; if (this.K.nul.some(z => X > z.a && X < z.b)) this.ev.push(['nul', X, Y]); return; } this.encre -= d; c.add(X, Y, this.t); this.sent.push([X, Y]); e = X; f = Y; this.trait = this.t; }
  }
  /** Des points tracés par un autre : [null, x, y, x, y, null…], en dixièmes. */
  recoit(id, l) { let c = this.ligne.filter(e => e.id === id).at(-1); for (const p of l) { if (!p) { c = null; continue; } const x = p[0] / 20, y = p[1] / 20; if (!c) { c = new Trait(id, x, y, this.t); this.ligne.push(c); } else if (x > c.X.at(-1)) c.add(x, y, this.t); } }
  /** Le mauvais tour : une gomme remonte la route, du bout jusqu'à moi. */
  recv() { this.gommee = { t: this.t + .35, x: this.x + 13 }; }
  chute(k, o) { if (this.done) return; this.ev.push(['choc', k]); let x = Math.min(this.bas, o ? o.a - 7 : 1e9); for (const z of this.K.nul) if (x > z.a - 6 && x < z.b) x = z.a - 6; const y = this.K.y(x); this.stop = this.t + 1.35; this.aide = { a: x - 1.8, b: x + 1.5, lo: y - .4, hi: y, aide: 1 }; this.neuf = [x, y]; this.sur = null; this.cur = null; this.chutes = (this.chutes ?? 0) + 1; }
  step(dt) {
    this.t += dt; const t = this.t, K = this.K; for (const g of K.gom) { if (Math.abs(g.x - this.x) > 34) continue; const Y = gy(g, t); for (const l of this.ligne) { if (l.X[0] > g.x + g.d || l.X.at(-1) < g.x - g.d) continue; for (let i = l.X.length - 1; i >= 0 && l.X[i] > g.x - g.d; i--) if (l.X[i] < g.x + g.d && Math.abs(l.Y[i] - Y) < 1.1) l.ok[i] = 0; } }
    const G_ = this.gommee; if (G_ && t > G_.t) { G_.x -= dt * 15; for (const l of this.ligne) for (let i = l.X.length - 1; i >= 0 && l.X[i] > G_.x; i--) if (l.S[i] < G_.t && l.X[i] < G_.x + 1.5) l.ok[i] = 0; if (G_.x < this.x - 1.5) this.gommee = null; }
    if (this.stop) { if (t < this.stop) return; this.stop = 0; [this.x, this.y] = this.neuf; this.sur = this.aide; this.v = 3.2; this.vx = this.v; this.vy = 0; this.a = 0; this.encre = Math.max(this.encre, 20); this.bas = this.x; this.ev.push(['repart']); }
    if (this.pen && !this.done) this.ecrit(this.pen[0], this.pen[1]); this.encre = Math.min(INK, this.encre + dt * (t - (this.trait ?? -9) > .12 ? 9 : 2) * this.vite);
    const o = this.sur; if (o) {
      const vc = (VC + 1.6 * clamp(this.x / K.end, 0, 1)) * (t < this.turbo ? 1.7 : 1) * (this.aspire = o instanceof Trait && o.id !== this.id ? 1.16 : 1), c = Math.cos(this.a), s = Math.sin(this.a); this.v += (-G * s + (this.v < vc ? 9 * (1 - this.v / vc) + 2 : -1 * (this.v - vc))) * dt; if (this.done) this.v *= 1 - dt * 1.4; this.v = Math.max(this.done ? 0 : 2, this.v); const vy = this.v * s, nx = this.x + this.v * c * dt; let h = this.h(o, nx), O_ = o;
      { const e = this.cherche(nx, this.y - .3, this.y + (h === undefined ? .6 : .5)); if (e && (h === undefined || e[1] > h)) { O_ = e[0]; h = e[1]; } }
      if (h === undefined || (h - this.y) / dt < vy - 3.6 && !(o.mv)) { this.sur = null; this.vx = this.v * c; this.vy = vy; this.x = nx; this.y += vy * dt; } else { this.sur = O_; this.x = nx; this.y = h; const b = this.h(O_, nx - .3), f = this.h(O_, nx + .3), p = b !== undefined && f !== undefined ? (f - b) / .6 : f !== undefined ? (f - h) / .3 : b !== undefined ? (h - b) / .3 : 0; const A = Math.atan(clamp(p, -2, 2)); this.a += (A - this.a) * Math.min(1, dt * 26); this.bas = nx; }
    } else {
      const y = this.y, ny = y + this.vy * dt - G * dt * dt / 2, nx = this.x + this.vx * dt; this.vy -= G * dt; let B = null, H = -1e9; for (const e of this.appuis(nx)) { const h = this.h(e, nx), w = this.h(e, this.x) ?? h; if (h !== undefined && y >= w - .3 && ny <= h && h > H) { H = h; B = e; } }
      this.x = nx; if (B) { const f = this.h(B, nx + .3) ?? H, b = this.h(B, nx - .3) ?? H, A = Math.atan(clamp((f - b) / .6, -2, 2)), hit = this.vx * Math.sin(A) - this.vy * Math.cos(A); this.v = Math.max(2, this.vx * Math.cos(A) + this.vy * Math.sin(A)); this.y = H; this.a = lerp(this.a, A, .6); this.sur = B; if (hit > 2.5) this.ev.push(['pose', hit]); } else { this.y = ny; this.a += (clamp(this.vy / Math.max(3, this.vx), -1, .8) * .6 - this.a) * Math.min(1, dt * 3); }
    }
    this.roue += Math.hypot(this.vx, 0) * dt; if (this.sur) { this.vx = this.v * Math.cos(this.a); this.vy = this.v * Math.sin(this.a); }
    const x = this.x, y = this.y; for (const m of K.mur) { if (m.a > x + 1) break; if (m.b < x - .5 || m === this.sur) continue; const d = bouge(m, t), hi = m.hi + d; if (y + .2 < hi && y + .95 > m.lo + d) { if (y > hi - .6) { this.y = hi; if (!this.sur) { this.v = Math.max(2, this.vx); this.a = 0; } this.sur = m; } else return this.chute('mur', m); } }
    if (y < K.y(x) - 11) return this.chute('vide'); for (const b of K.bon) if (!this.had.has(b) && Math.abs(b.x - x) < 1.15 && Math.abs(b.y - y - .5) < 1.35) { this.had.add(b); if (b.k === 'turbo') { this.turbo = t + 1.3; this.v += 3; this.vx += 2.4; } else if (b.k === 'pot') this.encre = Math.min(INK, this.encre + 18); this.ev.push([b.k, b]); }
    if (!this.done && x > K.end) { this.done = t; this.cur = this.pen = null; this.ev.push(['fin']); } if (this.ligne.length > 40 || this.ligne[0]?.X.at(-1) < x - 60) this.ligne = this.ligne.filter(l => l.X.at(-1) > x - 60).slice(-60);
  }
  /** Ce que je viens de tracer, prêt à partir. */
  envoi() { const l = this.sent; if (!l.length) return null; this.sent = []; return l.map(p => p && [Math.round(p[0] * 20), Math.round(p[1] * 20)]); }
  get part() { return this.done ? 1 : clamp((this.x + 2) / (this.K.end + 2), 0, .999); }
}

/** Un robot tient la plume : il vise le chemin sûr, un peu de travers, et lève parfois la main trop longtemps. */
export const main = (m, lv, r) => {
  const p = r() * 9, haut = m.K.haut.map(() => r() < .25 + lv * .4); let rep = -9, loin = 0, oubli = 3 + r() * 9; return () => {
    const K = m.K, t = m.t, x = m.x; if (t > oubli) { loin = t + .25 + r() * .45 + (1 - lv) * .5; oubli = t + lerp(1.8, 26, lv) * (.4 + r() * 1.2); } if (m.stop) rep = m.stop; if (t < loin || m.done || m.stop) { m.pen = null; return; }
    const z = K.Z[K.rang(x + 3)].z; let X = x + Math.min(z === 'gommes' ? 3.1 : 5.2, 1.4 + (t - rep) * 5), i = K.haut.findIndex(e => X > e.a && X < e.b), l = i >= 0 && haut[i] ? K.haut[i].l : K.way, y = K.y(X, l) + .12; const w = (1 - lv) * 1.3; y += Math.sin(t * 1.3 + p) * w * .7 + Math.sin(t * 3.1 + p) * w * .3;
    const T_ = t + (X - x) / 7.5; for (const g of K.gate) if (Math.abs(g.x + .8 - X) < 5) { const k = clamp(1 - (Math.abs(g.x + .8 - X) - 1.4) / 4, 0, 1); y += bouge(g, t + (g.x + .8 - x) / Math.max(3.5, (m.v + 8) / 2)) * k * lerp(.6, 1, lv); } for (const g of K.gom) if (Math.abs(g.x - X) < 3.6) { const Y = gy(g, T_ - .1), d = K.y(g.x) - Y; if (Math.abs(d) < 2.3) y += ((d >= 0 ? 2.4 : -2.4) - d) * clamp(1.6 - Math.abs(g.x - X) / 3, 0, 1); }
    let libre = false; for (const o of m.appuis(X)) { const h = m.h(o, X); if (h !== undefined && h > y - .4 && h < y + (o instanceof Trait ? .8 : .45) && (o.id !== m.id || !(o instanceof Trait))) libre = true; } m.pen = libre ? null : [X, y]; if (!m.pen) m.cur = null;
  };
};
const pack = m => [m.t, m.x, m.y, m.a, m.vx, m.stop ? 1 : 0];

/** Ce que voit le joueur : la voiture à gauche, la plume sous le doigt, la route entre les deux. */
class Piste {
  constructor(g) {
    this.g = g; this.K = new Monde(g.seed); const m = this.me = new Auto(this.K, g.id); this.gh = new Ghosts(g); this.cx = m.x; this.cy = 0; this.bits = []; this.said = 0; this.pl = 0; const t = g.t();
    if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0; m.t = t; m.bas = n >= 1000 ? this.K.end + 6 : Math.max(-2, n / 1000 * this.K.end); if (n >= 1000) { m.x = m.bas; m.y = this.K.y(m.x); m.done = t; } else if (n > 0) { m.chute('vide'); m.ev.length = 0; } }
  }
  layout() { const A = this.g.area, land = A.w > A.h * 1.1; this.u = land ? A.h / 14.5 : Math.min(A.w / 14.5, A.h / 17); this.ax = land ? .26 : .2; }
  set pilot(v) { this.rob = v ? main(this.me, 1, rng(5)) : null; }
  down(p) { if (this.pid === undefined) { this.pid = p.id; this.tip = [p.x, p.y]; this.me.cur = null; this.vu = true; } } move(p) { if (p.id === this.pid) this.tip = [p.x, p.y]; } up(p) { if (p.id === this.pid) this.cancel(); } cancel() { this.pid = this.tip = undefined; this.me.pen = this.me.cur = null; }
  on(f, d) {
    const g = this.g; if (this.gh.on(f, d)) return; if (d?.l) { this.me.recoit(f, d.l); return; } if (d?.a && g.live() && !this.me.done) { this.me.recv(); g.sfx('warn'); g.buzz('twice'); g.fx.text(g.W / 2, g.area.y + 118, `${g.name(f)} gomme ta route`, { size: 24, dur: 1.6, rise: 12, color: g.color(f) }); return; }
    if (d?.p !== undefined) { const mine = d.p === g.id; g.fx.text(g.W / 2, g.area.y + (mine ? g.area.h * .3 : 70), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est arrivé', { size: mine ? 46 : 20, dur: mine ? 2 : 1.4, color: COL[SLOT[d.p]] }); if (mine) { g.sfx('win'); g.buzz('heavy'); } }
  }
  /** Où tombe un point du monde sur l'écran. */
  px(x, y) { const g = this.g, A = g.area; return { x: A.x + A.w * this.ax + (x - this.cx) * this.u, y: A.y + A.h * .56 - (y - this.cy) * this.u }; }
  monde(x, y) { const A = this.g.area; return [(x - A.x - A.w * this.ax) / this.u + this.cx, (A.y + A.h * .56 - y) / this.u + this.cy]; }
  poudre(x, y, n, col, v = 5) { for (let i = 0; i < n && this.bits.length < 70; i++) this.bits.push({ x, y, vx: (Math.random() - .5) * v, vy: Math.random() * v, t: 0, s: .1 + Math.random() * .16, col }); }
  events() {
    const g = this.g, m = this.me; for (const [k, a, b] of m.ev.splice(0)) { const p = this.px(m.x, m.y + 1), n = performance.now();
      if (k === 'pose') { g.sfx('place', { vol: clamp(a / 16, .15, .6), rate: .9 }); if (a > 6) { g.buzz('click'); g.fx.shake(a * .6); } this.poudre(m.x, m.y, 5, T.sub); this.tasse = n; }
      else if (k === 'choc') { g.sfx(a === 'mur' ? 'crash' : 'lose', { vol: .7 }); g.buzz('fall'); g.fx.shake(14); this.poudre(m.x, m.y + .5, 18, COL[SLOT[g.id]], 11); } else if (k === 'repart') { g.sfx('pop'); g.buzz('click'); }
      else if (k === 'turbo') { g.sfx('swish', { rate: 1.3 }); g.buzz('heavy'); this.poudre(a.x, a.y, 8, COL[3], 8); } else if (k === 'pot') { g.sfx('pick'); g.buzz('click'); this.poudre(a.x, a.y, 8, COL[SLOT[g.id]], 7); }
      else if (k === 'gomme') { const l = g.foes(), X = i => this.gh.at(i)?.[1] ?? -9, id = l.length ? l.reduce((u, v) => X(v) > X(u) ? v : u) : null; g.sfx('zap', { vol: .7 }); if (id !== null) { g.to(id, { a: 1 }); const q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, 4, 5, 22); g.fx.text(p.x + 40, p.y - 34, `Une gomme pour ${g.name(id)}`, { size: 20, color: g.color(id) }); } }
      else if (k === 'sec' && n - (this.dit ?? 0) > 1400) { this.dit = n; g.sfx('bad', { vol: .4 }); g.buzz('twice'); g.fx.text(p.x + 60, p.y - 44, 'Plus d\'encre', { size: 22, color: COL[1] }); } else if (k === 'nul' && n - (this.dit2 ?? 0) > 300) { this.dit2 = n; g.sfx('tick', { vol: .4 }); this.poudre(a, b, 4, T.sub, 4); }
      else if (k === 'fin') { g.score(1000 + Math.max(0, Math.round((SECS - m.done) * 10))); g.send({ f: 1 }); this.dire(true); }
    }
  }
  dire(now) { const g = this.g, m = this.me, n = performance.now(); if (!now && n - this.said < 85) return; this.said = n; if (!m.done) g.score(Math.floor(m.part * 1000)); const l = m.envoi(); if (l) g.cast({ l }); this.gh.tell(pack(m), true); }
  draw(c, dt, t) {
    const g = this.g, m = this.me, A = g.area; if (!this.u) this.layout(); if (g.plays && t > 0 && (g.live() || m.done)) { if (g.over && !m.done) this.tip = undefined; let n = 0; while (m.t < t && n++ < 400) { if (this.rob) { if (n % 4 === 1) this.rob(); } else m.pen = this.tip && this.pl !== m.t ? this.monde(this.tip[0], this.tip[1] - PEN) : null; m.vite = this.rang() > 1 ? 1.4 : 1; m.step(DT); this.cam(m, DT); } if (!g.demo) { if (m.sent.length > 4 && t - (this.gratte ?? 0) > .16) { this.gratte = t; g.buzz('tick'); } this.events(); this.dire(); } else m.ev.length = m.sent.length = 0; }
    if (!g.plays || m.done && t > m.done + 2) { let w = null; this.gh.each((id, q) => { if (q[1] < this.K.end && (!w || q[1] > w.x)) w = { x: q[1], y: q[2], id }; }); if (w) { this.vois = w.id; this.cam(w, dt, 3); m.x = Math.max(m.x, m.done ? this.K.end + 6 : w.x); } }
    if (!g.demo) { const i = this.K.rang(this.cx + 1.5); if (i !== this.zi) { this.zi = i; g.fx.text(g.W / 2, A.y + 84, PAYS[this.K.Z[i].z], { size: 26, dur: 1.7, rise: 12 }); if (i) g.sfx('pass', { vol: .35 }); } }
    c.save(); if (!g.demo) { rrect(c, A.x + (g.land ? 0 : 8), A.y, A.w - (g.land ? 0 : 16), A.h, 16); c.clip(); } c.fillStyle = T.panel; c.fillRect(A.x, A.y, A.w, A.h); const o = this.px(0, 0); c.translate(o.x, o.y); c.scale(this.u, -this.u); this.scene(c, dt, t); c.restore(); if (!g.demo) this.cadre(c, t);
  }
  cam(m, dt, k = 14) { this.cx += (m.x - this.cx) * Math.min(1, dt * k); const y = m.y + clamp((m.vy ?? 0) * .22, -2.4, 1.6); this.cy += (y - this.cy) * Math.min(1, dt * 4.5); }
  /** Ma place dans la course, à partir de 0. */
  rang() { let n = 0; for (const id of this.g.others) { const l = this.gh.l[id]?.at(-1); if (l && l[1] > this.me.x) n++; } return n; }
  scene(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, D = T.dark, A = g.area, x0 = this.cx - A.w * this.ax / this.u - 1, x1 = x0 + A.w / this.u + 2, y0 = this.cy - A.h * .44 / this.u - 1, y1 = y0 + A.h / this.u + 2, now = Math.max(0, t), mur = D ? '#4A5160' : '#59606D', clair = D ? '#5D6575' : '#717A89';
    for (let i = Math.floor(x0 * .4 / 6) - 1; i * 6 < x1 * .4 + (x0 * .6) + 60 && i * 6 + x0 * .6 < x1 + 6; i++) { const X = i * 6 + x0 * .6, h = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1; box(c, X, lerp(y0, y1, .02 + h * .26) - 30, 4.2, 30, .5, T.cell); }
    for (const z of K.nul) if (z.b > x0 && z.a < x1) { c.save(); c.beginPath(); c.rect(z.a, y0, z.b - z.a, y1 - y0); c.clip(); c.fillStyle = D ? '#3A2A2C' : '#F3DAD5'; c.fillRect(z.a, y0, z.b - z.a, y1 - y0); c.strokeStyle = D ? '#5B3A3B' : '#E6BDB5'; c.lineWidth = .34; for (let y = Math.floor(y0 / 1.3) * 1.3 - 6; y < y1; y += 1.3) { c.beginPath(); c.moveTo(z.a, y); c.lineTo(z.b, y + z.b - z.a); c.stroke(); } c.restore(); }
    for (const o of K.mur) { if (o.a > x1) break; if (o.b < x0) continue; const d = bouge(o, now), lo = Math.max(o.lo + d, y0 - 2), hi = Math.min(o.hi + d, y1 + 2), w = o.b - o.a; if (hi <= lo) continue; box(c, o.a, lo, w, hi - lo, .28, o.mv ? COL[6] : mur); if (o.pil || o.bloc) { if (o.hi + d < y1) box(c, o.a - .12, hi - .5, w + .24, .5, .2, o.mv ? '#8D77B5' : clair); if (o.lo + d > y0) box(c, o.a - .12, lo, w + .24, .5, .2, o.mv ? '#8D77B5' : clair); } else if (o.hi + d < y1) box(c, o.a, hi - .3, w, .3, .14, clair); }
    if (m.aide && t < m.stop + 3 && m.aide.b > x0) box(c, m.aide.a, m.aide.lo, m.aide.b - m.aide.a, .4, .2, COL[8]);
    { const X = K.end; if (X < x1) for (let i = 0; i < 3; i++) for (let j = 0; j < 40; j++) { const y = Math.floor(y0 / .6) * .6 + j * .6; if (y < K.y(X)) continue; c.fillStyle = (i + j) % 2 ? T.ink : D ? '#59606B' : '#FFFFFF'; c.fillRect(X + i * .6, y, .61, .61); } }
    c.lineCap = c.lineJoin = 'round'; for (const mine of [false, true]) for (const l of m.ligne) { if (l.id === g.id !== mine || l.X.at(-1) < x0 || l.X[0] > x1) continue; const col = COL[SLOT[l.id]]; c.globalAlpha = mine ? 1 : .8; c.beginPath(); let on = false; for (let i = 0; i < l.X.length; i++) { if (!l.ok[i]) { on = false; continue; } on ? c.lineTo(l.X[i], l.Y[i] - .16) : c.moveTo(l.X[i], l.Y[i] - .16); on = true; } c.strokeStyle = col; c.lineWidth = mine ? .42 : .34; c.stroke(); } c.globalAlpha = 1;
    for (const b of K.bon) if (!m.had.has(b) && b.x > x0 - 1 && b.x < x1 + 1) this.objet(c, b, t);
    for (const b of this.bits) { b.t += dt; b.vy -= 12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = clamp(1.6 - b.t * 2.6, 0, 1); c.fillStyle = b.col; c.fillRect(b.x - b.s, b.y - b.s, b.s * 2, b.s * 2); } this.bits = this.bits.filter(b => b.t < .62); c.globalAlpha = 1;
    if (m.gommee && m.t > m.gommee.t - .3) this.gomme(c, m.gommee.x, K.y(m.gommee.x) + Math.sin(t * 30) * .4, 2.4);
    const noms = []; this.gh.each((id, q) => { if (q[1] < x0 - 2 || q[1] > x1 + 2) return; c.globalAlpha = q[5] > .5 ? .25 : Math.abs(q[1] - m.x) < 1.6 && g.plays ? .5 : .9; this.auto(c, id, q[1], q[2], q[3], q[1], .86); c.globalAlpha = 1; noms.push([id, q[1], q[2] + 2.1]); });
    if (g.plays && !m.stop) { if (m.t < m.turbo) for (let i = 1; i < 4; i++) { c.globalAlpha = .34 / i; box(c, m.x - .9 - i * .75, m.y + .3 + i * .05, 1.2, .8 - i * .12, .25, COL[3]); } c.globalAlpha = 1; this.auto(c, g.id, m.x, m.y, m.a, m.roue, 1); } else if (g.plays) { const k = clamp(1 - (m.stop - m.t) / .5, 0, 1); c.globalAlpha = .4 + k * .6; this.auto(c, g.id, m.neuf[0], m.neuf[1] + (1 - k) * 6, 0, 0, 1); c.globalAlpha = 1; }
    for (const e of K.gom) if (e.x > x0 - 3 && e.x < x1 + 3) { line(c, D ? '#454B57' : '#D3D8DF', .16, [e.x, e.y - e.am], [e.x, e.y + e.am]); this.gomme(c, e.x, gy(e, now), e.d); }
    for (const [id, x, y] of noms) { c.save(); c.translate(x, y); c.scale(1 / this.u, -1 / this.u); tag(c, g.name(id), 0, 0, SLOT[id], 12); c.restore(); }
    const pen = m.pen; if (pen && !m.done) this.crayon(c, pen[0], pen[1], m.encre / INK);
  }
  auto(c, id, x, y, a, roue, k) { const col = COL[SLOT[id]]; c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); for (const e of [-.52, .52]) { dot(c, e, .34, .36, T.dark ? '#A4ACB9' : '#23262D'); c.save(); c.translate(e, .34); c.rotate(-roue * 2.6); const j = T.dark ? '#3A3F49' : '#C9CED7'; box(c, -.17, -.05, .34, .1, .04, j); box(c, -.05, -.17, .1, .34, .04, j); c.restore(); } box(c, -.95, .46, 1.9, .58, .2, col); box(c, -.62, .9, 1.14, .62, .22, col); c.save(); c.translate(.1, 1.16); c.scale(1, -1); eyes(c, .05, 0, .2, .8, 0); c.restore(); c.restore(); }
  gomme(c, x, y, d) { c.save(); c.translate(x, y); box(c, -d, -1.1, d * 2, 2.2, .4, '#E39590'); box(c, -d, -1.1, d * .9, 2.2, .4, '#4B9AB3'); box(c, -d + .5, -1.1, d * .9 - .5, 2.2, 0, '#4B9AB3'); box(c, -d + .4, .55, d * 2 - .8, .22, .1, '#FFFFFF66'); c.restore(); }
  crayon(c, x, y, k) { c.save(); c.translate(x, y); c.rotate(-.62); c.scale(1.05, 1.05); const L = 2.1; c.fillStyle = '#F2D9B0'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-.3, -.75); c.lineTo(.3, -.75); c.fill(); c.fillStyle = COL[SLOT[this.g.id]]; c.beginPath(); c.moveTo(0, 0); c.lineTo(-.12, -.3); c.lineTo(.12, -.3); c.fill(); box(c, -.3, -.75 - L, .6, L, .06, T.line); box(c, -.3, -.75 - L * k, .6, L * k, .06, k < .22 ? COL[1] : COL[SLOT[this.g.id]]); c.restore(); }
  objet(c, b, t) { const y = b.y + Math.sin(t * 4 + b.x) * .12; c.save(); c.translate(b.x, y); if (b.k === 'turbo') { box(c, -.95, -.62, 1.9, 1.24, .3, COL[3]); c.strokeStyle = '#16181D'; c.lineWidth = .22; for (const e of [-.45, .1]) { c.beginPath(); c.moveTo(e, .34); c.lineTo(e + .36, 0); c.lineTo(e, -.34); c.stroke(); } } else if (b.k === 'pot') { box(c, -.62, -.62, 1.24, 1.02, .26, COL[SLOT[this.g.id]]); box(c, -.36, .34, .72, .34, .08, T.dark ? '#C9CED7' : '#3A3F49'); box(c, -.36, -.36, .3, .44, .1, '#FFFFFF77'); } else { dot(c, 0, 0, 1.02, COL[4] + '55'); c.rotate(.3); box(c, -.72, -.4, 1.44, .8, .18, '#E39590'); box(c, -.72, -.4, .6, .8, .18, '#4B9AB3'); } c.restore(); }
  /** L'encre et la course, en haut du terrain. */
  cadre(c, t) {
    const g = this.g, m = this.me, A = g.area, x = A.x + 26, w = A.w - 52, y = A.y + 20; c.globalAlpha = .88; box(c, A.x + 14, A.y + 6, A.w - 28, g.plays && !m.done ? 52 : 28, 14, T.panel); c.globalAlpha = 1; box(c, x, y - 3, w, 6, 3, T.line); const pt = (v, id, r) => { dot(c, x + w * clamp(v / this.K.end, 0, 1), y, r + 2, T.panel); dot(c, x + w * clamp(v / this.K.end, 0, 1), y, r, COL[SLOT[id]]); }; for (const z of this.K.Z) box(c, x + w * z.x / this.K.end - 1, y - 5, 2, 10, 1, T.sub + '66'); this.gh.each((id, q) => pt(q[1], id, 6)); if (g.plays) pt(m.x, g.id, 8);
    if (g.plays && !m.done) { const k = m.encre / INK, X = A.x + 26, Y = A.y + 44, W = 96; box(c, X, Y - 7, W, 14, 7, T.line); if (k > .04) box(c, X, Y - 7, Math.max(14, W * k), 14, 7, k < .22 ? COL[1] : COL[SLOT[g.id]]); text(c, 'Encre', X + W + 8, Y + 1, 13, T.sub, { al: 'left', w: 700 }); if (m.aspire > 1 && m.sur) text(c, 'Sa route te porte', g.W / 2, A.y + A.h - 26, 16, T.sub, { w: 700 }); }
    if (t < 5 && g.plays && !this.vu && !this.rob) text(c, 'Pose le doigt devant ta voiture', g.W / 2, A.y + A.h * .8, 18, T.ink, { w: 700, max: A.w - 40 });
  }
}
export const trace = {
  id: 'trace', name: 'Le tracé', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Trace la route du doigt, juste devant ta voiture. Elle roule dessus.',
  how: 'La voiture avance toute seule, à toi de lui dessiner un chemin entre les piliers et par-dessus le vide. L\'encre se vide quand tu traces et revient quand tu lèves le doigt. Les routes des autres te portent aussi, et un peu plus vite que la tienne. Sur les zones rayées rien ne s\'écrit : fais un tremplin juste avant. La gomme rose efface la route de celui qui mène. Huit passages tirés au sort, et le premier au bout gagne.',
  art: L('M2 17C6 17 8 20 12 17S18 9 22 9', 'B', 2.6) + Q(4.5, 9, 8, 'R', 2) + O(6.4, 17, 2, 'K') + O(11, 17, 2, 'K') + L('M22 9L19.500 3.500', 'Y', 2.6),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f && !fin.has(id)) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 14000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Piste(g),
  bot(b) {
    const m = new Auto(new Monde(b.seed), b.id), p = main(m, b.level, b.rng), at = {}; let said = 0, over = false, n = 0; return {
      on(f, d) { if (Array.isArray(d)) at[f] = d; else if (d?.l) m.recoit(f, d.l); else if (d?.a) m.recv(); },
      tick(t) {
        if (t <= 0 || !b.live()) return; m.vite = Object.values(at).filter(q => q[1] > m.x).length > 1 ? 1.4 : 1; while (m.t < t) { if (n++ % 3 === 0) p(); m.step(1 / 60); }
        for (const e of m.ev.splice(0)) if (e[0] === 'gomme') { const l = b.foes().filter(i => at[i]); if (l.length) b.to(l.reduce((a, i) => at[i][1] > at[a][1] ? i : a), { a: 1 }); } else if (e[0] === 'fin') { over = true; b.score(1000 + Math.max(0, Math.round((SECS - m.done) * 10))); b.send({ f: 1 }); }
        if (t - said > .09) { said = t; if (!over) b.score(Math.floor(m.part * 1000)); const l = m.envoi(); if (l) b.cast({ l }); b.cast(pack(m).map(v => +v.toFixed(2))); }
      },
    };
  },
};
/** Vignette : le pilote conduit pour de bon. */
trace.demo = (() => { let v = null, was = 1e9; return [7, (c, t) => { if (t < was) { v = new Piste({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 5, plays: true, demo: true, area: { x: 0, y: 0, w: 100, h: 100 }, W: 100, H: 100, t: () => 0, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]] }); v.layout(); v.u = 8; v.pilot = true; v.draw(c, .033, 3); } was = t; c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); v.draw(c, .033, 3 + t); c.restore(); }]; })();
