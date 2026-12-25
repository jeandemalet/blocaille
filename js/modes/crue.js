import { T, COL, SLOT, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box, dot, line } from '../core/mini.js';
import { hint, fell } from '../core/kit.js';

/* ---------- La crue ----------
 * Dix pile, mais la grille monte. Ce qui est au-dessus d'une case prise retombe, et une pierre ne part que si l'on prend sa voisine. */
const W = 8, H = 12, ODDS = [.17, .33, .47, .6, .72, .82, .9, .96, 1], STONE = -1;
export class Flood {
  constructor(seed) { this.seed = seed; this.t = 0; this.score = 0; this.up = 0; this.k = 0; this.hold = 0; this.dead = false; this.col = Array.from({ length: W }, () => []); for (let i = 0; i < 5; i++) this.push(this.row()); this.next = this.row(); this.ev = []; }
  row() { const r = rng(mix(this.seed, 5200 + this.k++)); return Array.from({ length: W }, () => { const v = r(); return { v: 1 + ODDS.findIndex(o => v < o), d: 0 }; }); }
  push(row) { row.forEach((e, x) => this.col[x].unshift(e)); }
  get per() { return Math.max(1.3, 5.6 * .95 ** (this.k - 6)); }
  get top() { return Math.max(...this.col.map(l => l.length)); }
  /** L'eau monte sans à-coups ; chaque prise la retient un peu. */
  step(dt) {
    if (this.dead) return; this.t += dt; if (this.hold > 0) this.hold -= dt; else this.up += dt / this.per * (this.top < 4 ? 3.2 : 1); if (this.up >= 1) { this.up -= 1; this.push(this.next); this.next = this.row(); this.ev.push(['monte']); if (this.top > H) { this.dead = true; this.ev.push(['mort']); } }
    for (const l of this.col) for (const e of l) if (e.d > 0) { e.vy = (e.vy ?? 0) + 60 * dt; e.d = Math.max(0, e.d - e.vy * dt); if (!e.d) e.vy = 0; }
  }
  sum(x, y, X, Y) { let n = 0; for (let i = x; i <= X; i++) for (let j = y; j <= Y; j++) { const e = this.col[i][j]; if (!e) continue; if (e.v === STONE) return 99; n += e.v; } return n; }
  moves(max = 99) { const l = [], h = this.top; for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) for (let Y = y; Y < h; Y++) for (let X = x; X < W; X++) { const n = this.sum(x, y, X, Y); if (n > 10) break; if (n === 10) { l.push([x, y, X, Y]); if (l.length >= max) return l; break; } } return l; }
  /** Prend le cadre, casse les pierres qui le touchent, et laisse tomber le reste. */
  take(x, y, X, Y) {
    const out = [], near = []; for (let i = x - 1; i <= X + 1; i++) for (let j = y - 1; j <= Y + 1; j++) { const e = this.col[i]?.[j]; if (!e || (i < x || i > X) && (j < y || j > Y)) continue; if (i >= x && i <= X && j >= y && j <= Y) out.push([i, j, e]); else if (e.v === STONE) near.push([i, j, e]); }
    const gone = new Set([...out, ...near].map(e => e[2])); this.col.forEach((l, i) => { let n = 0; this.col[i] = l.filter(e => { if (gone.has(e)) { n++; return false; } if (n) { e.d += n; e.vy ??= 0; } return true; }); }); const n = out.length; this.score += n + near.length; this.hold = Math.min(2.2, Math.max(0, this.hold) + .16 * n); return { out, near, n };
  }
  /** Des pierres tombées de chez un autre, dans les colonnes qui ont encore de la place. */
  recv(n, r) { const l = r.shuffle([...Array(W).keys()]).filter(x => this.col[x].length < H - 1).slice(0, n); for (const x of l) this.col[x].push({ v: STONE, d: H + 1 - this.col[x].length, vy: 0 }); return l.length; }
  str() { let s = ''; for (let j = H - 1; j >= 0; j--) for (let i = 0; i < W; i++) { const e = this.col[i][j]; s += !e ? 0 : e.v === STONE ? 9 : 2; } return s; }
}
const gift = n => n < 5 ? 0 : Math.min(4, n - 4);
export const crue = {
  id: 'crue', name: 'La crue', cat: 'calcul', rule: 'Les chiffres montent. Entoure ce qui fait dix avant qu\'ils débordent.', secs: 150, last: true, aim: true, mini: [W, H],
  how: 'Comme Dix pile, mais la grille monte, et de plus en plus vite. Chaque prise la retient un instant, et ce qui est au-dessus retombe. Cinq chiffres ou plus d\'un coup : des pierres tombent chez un autre. Une pierre part quand tu prends la case d\'à côté. Le dernier au sec gagne.',
  art: Q(1.5, 13, 6.4, 'B', 1.5) + Q(8.8, 13, 6.4, 'B', 1.5) + Q(16.1, 13, 6.4, 'G', 1.5) + Q(8.8, 5.7, 6.4, 'G', 1.5) + L('M1.500 22.200Q4 20.400 6.500 22.200T11.500 22.200T16.500 22.200T22 22.200', 'L', 2.2),
  client: g => new Rise(g),
  bot(b) {
    const s = new Flood(b.seed); let at = 2, said = 0; return {
      on(f, d) { if (d?.a) s.recv(d.a, b.rng); }, tick(t) {
        if (!b.live()) return; while (s.t < t && !s.dead) s.step(1 / 30); s.ev.length = 0; if (s.dead) { b.snap(s.str()); b.out(); return; }
        if (t > at) { const m = s.moves(60); at = t + (3.4 - b.level * 2.05) * (.6 + b.rng() * .8); if (m.length) { const size = e => (e[2] - e[0] + 1) * (e[3] - e[1] + 1), l = b.rng.shuffle(m).slice(0, 2 + b.level * 6).sort((x, y) => size(y) - size(x)), r = s.take(...l[0]), n = gift(r.n), f = b.foes(); if (n && f.length) b.to(b.rng.pick(f), { a: n }); b.score(s.score); } }
        if (t - said > .3) { said = t; b.snap(s.str()); }
      },
    };
  },
};
class Rise {
  constructor(g) { this.g = g; this.s = new Flood(g.seed); this.sel = null; this.said = 0; this.r = rng(mix(g.seed, 77 + g.id)); this.shake = 0; }
  /** En largeur, l'eau vient de la gauche : douze cases de long, huit de haut. */
  layout() { const A = this.g.area, lie = this.lie = !!this.g.bar || A.w > A.h * 1.15, nx = lie ? H : W, ny = lie ? W : H; this.q = Math.min((A.w - 20) / nx, (A.h - 12) / ny, 64); this.w = nx * this.q; this.h = ny * this.q; this.x = A.x + (A.w - this.w) / 2; this.y = A.y + (A.h - this.h) / 2; }
  /** Coin haut gauche de la case (colonne, hauteur) à l'écran. */
  pt(x, y) { const q = this.q; return this.lie ? { x: this.x + (y + this.s.up - 1) * q + 0, y: this.y + x * q } : { x: this.x + x * q, y: this.y + this.h - (y + this.s.up) * q }; }
  rc([x, y, X, Y]) { const a = this.lie ? this.pt(x, y) : this.pt(x, Y), q = this.q; return this.lie ? { x: a.x, y: a.y, w: (Y - y + 1) * q, h: (X - x + 1) * q } : { x: a.x, y: a.y, w: (X - x + 1) * q, h: (Y - y + 1) * q }; }
  cell(p) { const q = this.q, u = this.s.up; return this.lie ? { x: clamp(Math.floor((p.y - this.y) / q), 0, W - 1), y: clamp(Math.floor((p.x - this.x) / q - u + 1), 0, H - 1) } : { x: clamp(Math.floor((p.x - this.x) / q), 0, W - 1), y: clamp(Math.floor((this.y + this.h - p.y) / q - u + 1), 0, H - 1) }; }
  on(f, d) { if (!d?.a) return; const g = this.g, n = this.s.recv(d.a, this.r); if (!n) return; g.sfx('warn', { vol: .6 }); g.buzz('twice'); const p = g.foeAt(f), q = this.lie ? { x: this.x + this.w, y: this.y + this.h / 2 } : { x: this.x + this.w / 2, y: this.y }; g.fx.fly(p.x, p.y, q.x, q.y, 8, n + 1, 18); }
  lost(id) { fell(this.g, id); }
  down(p) { if (this.sel || this.s.dead || p.y < this.y - 30) return; const c = this.cell(p); this.sel = { a: c, b: c, id: p.id, p }; this.sum(); this.g.buzz('tick'); }
  move(p) { const s = this.sel; if (!s || s.id !== p.id) return; s.p = p; const c = this.cell(p); if (c.x === s.b.x && c.y === s.b.y) return; s.b = c; this.sum(); this.g.sfx('tick', { vol: .35, rate: s.n === 10 ? 1.6 : 1 }); this.g.buzz(s.n === 10 ? 'click' : 'tick'); }
  rect() { const { a, b } = this.sel; return [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)]; }
  sum() { this.sel.n = this.s.sum(...this.rect()); }
  up(p) {
    const e = this.sel, g = this.g, s = this.s; if (!e || e.id !== p.id) return; const r = this.rect(), m = this.rc(r); this.sel = null; if (e.n !== 10) { if (e.a !== e.b) g.sfx('tap', { rate: .7, vol: .6 }); return; }
    const pos = l => l.map(([i, j]) => { const o = this.pt(i, j); return [o.x + this.q / 2, o.y + this.q / 2]; }), k = s.take(...r), n = k.n; for (const [x, y] of pos(k.out)) g.fx.burst(x, y, 2, 6, 210, this.q * .2); for (const [x, y] of pos(k.near)) g.fx.burst(x, y, 8, 9, 240, this.q * .22);
    const now = performance.now(); this.run = now - (this.last ?? 0) < 2600 ? (this.run ?? 0) + 1 : 0; this.last = now; g.score(s.score); g.gain(n + k.near.length, m.x + m.w / 2, m.y + this.q / 2, { size: 22 + n * 3 }); chord(Math.min(9, n + this.run), Math.min(n + 1, 6), .8); g.sfx(k.near.length ? 'crash' : 'pop', { vol: k.near.length ? .4 : 1 }); g.buzz('heavy');
    const f = gift(n), id = f ? g.foe() : null; if (id !== null && f) { g.to(id, { a: f }); const q = g.foeAt(id); g.fx.fly(m.x + m.w / 2, m.y + m.h / 2, q.x, q.y, 8, f + 1, 20); g.sfx('swish'); }
  }
  cancel() { this.sel = null; }
  draw(c, dt, t) {
    const { g, s, q } = this, lie = this.lie; if (g.live()) while (s.t < t && !s.dead) s.step(1 / 60);
    for (const [k] of s.ev.splice(0)) if (k === 'monte') { if (this.sel) { const e = this.sel; if (e.a.y >= H - 1 || e.b.y >= H - 1) this.sel = null; else { e.a = { x: e.a.x, y: e.a.y + 1 }; e.b = { x: e.b.x, y: e.b.y + 1 }; this.sum(); } } const hi = s.top; g.sfx(hi >= H - 1 ? 'warn' : 'tick', { vol: hi >= H - 1 ? .5 : .25, rate: .8 }); if (hi >= H - 1) g.buzz('twice'); } else if (k === 'mort') { this.sel = null; g.sfx('crash'); g.buzz('fall'); g.fx.shake(18); g.snap(s.str()); g.out(); }
    if (performance.now() - this.said > 260 && g.live()) { this.said = performance.now(); g.snap(s.str()); } this.paint(c, t);
  }
  paint(c, t) {
    const { g, s, q } = this, lie = this.lie, r = this.sel && this.rect(), ten = this.sel?.n === 10, hi = s.top, hot = clamp((hi + s.up - (H - 3)) / 3, 0, 1); box(c, this.x - 6, this.y - 6, this.w + 12, this.h + 12, 12, T.panel); c.save(); c.beginPath(); rrect(c, this.x - 3, this.y - 3, this.w + 6, this.h + 6, 9); c.clip();
    if (hot > 0) { c.globalAlpha = hot * (.12 + .08 * Math.sin(t * 9)); c.fillStyle = COL[1]; if (lie) c.fillRect(this.x + this.w - q * 1.5, this.y - 6, q * 1.5 + 6, this.h + 12); else c.fillRect(this.x - 6, this.y - 6, this.w + 12, q * 1.5 + 6); c.globalAlpha = 1; }
    const one = (e, x, y, on) => { const o = this.pt(x, y + e.d), X = o.x + 1.5, Y = o.y + 1.5, z = q - 3, stone = e.v === STONE, bad = hot > 0 && y >= H - 2; box(c, X, Y, z, z, q * .16, on ? (ten ? COL[2] : T.ink) : stone ? COL[8] : bad ? COL[4] : T.cell); if (stone) { box(c, X + z * .16, Y + z * .16, z * .68, z * .68, q * .1, shade(COL[8], -.12)); } else text(c, String(e.v), o.x + q / 2, o.y + q * .53, q * .5, on ? (ten ? '#fff' : T.bg) : bad ? '#16181D' : T.ink, { w: 700 }); };
    s.col.forEach((l, x) => l.forEach((e, y) => one(e, x, y, r && x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]))); c.restore(); if (this.demo) { if (r) { const m = this.rc(r); c.strokeStyle = ten ? COL[2] : T.ink; c.lineWidth = 2; rrect(c, m.x, m.y, m.w, m.h, q * .2); c.stroke(); } return; }
    if (r) { const { x, y, w, h } = this.rc(r), n = this.sel.n, col = ten ? COL[2] : n > 10 ? COL[1] : T.ink, bx = clamp(x + w / 2, 30, g.W - 30), by = y < 46 ? y + h + 24 : y - 24; c.strokeStyle = ten ? COL[2] : T.ink; c.lineWidth = 3.5; c.save(); c.beginPath(); c.rect(this.x - 4, this.y - 4, this.w + 8, this.h + 8); c.clip(); rrect(c, x, y, w, h, q * .2); c.stroke(); c.restore(); box(c, bx - 26, by - 18, 52, 36, 10, col); if (n > 90) box(c, bx - 9, by - 9, 18, 18, 4, '#fff'); else text(c, String(n), bx, by + 1, 21, n >= 10 ? '#fff' : T.bg, { w: 800 }); }
  }
}
{ let v = null, was = 1e9, at = 0, m = null; crue.demo = [7, (c, t) => {
  if (t < was) { v = Object.create(Rise.prototype); Object.assign(v, { g: { W: 100 }, s: new Flood(8), sel: null, demo: true, lie: false, q: 100 / 6.2, w: 800 / 6.2, h: 1200 / 6.2 }); v.x = 1.6; v.y = 100 - v.h - 3; while (v.s.t < 5) v.s.step(1 / 60); at = .4; m = null; } was = t; const s = v.s; while (s.t < 5 + t) s.step(1 / 60); s.ev.length = 0;
  if (!m && t > at) { const l = s.moves(40).filter(e => e[3] < 5 && e[1] > 0 && e[2] < 6).sort((a, b) => (b[2] - b[0] + 1) * (b[3] - b[1] + 1) - (a[2] - a[0] + 1) * (a[3] - a[1] + 1)); m = l[0]; at = t; } if (m) { const k = clamp((t - at) / .7, 0, 1), [x, y, X, Y] = m; v.sel = { a: { x, y: Y }, b: { x: Math.round(lerp(x, X, k)), y: Math.round(lerp(Y, y, k)) } }; v.sum(); if (t > at + .95) { s.take(...m); v.sel = null; m = null; at = t + .55; } } v.paint(c, t);
}]; }
