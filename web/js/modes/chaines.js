// Trois puits où tout se joue aux réactions en chaîne : gouttes, colonnes, bulles.
import { T, COL, STONE, SLOT, block, rrect, shade, text } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { box, dot, line, k01, io, eyes } from '../core/mini.js';

const W = 6, H = 12, key = (x, y) => y * W + x, AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], SAT = [[0, -1], [1, 0], [0, 1], [-1, 0]], pace = t => Math.max(.07, .68 * Math.exp(-t / 42)), GRIP = 2.8;
/** Passé une minute, des pierres tombent pour tout le monde. */
const tide = (w, t) => { w.tide ??= 60; if (t < w.tide) return; w.wait.push({ n: 3, at: t + 1.4 }); w.tide += t > 100 ? 4 : 7.5; };

/** Un puits de six colonnes. trio : la pièce est une colonne de trois qu'on fait tourner sur elle-même. */
class Pit {
  constructor(seed, trio) { this.r = rng(mix(seed, trio ? 8100 : 8000)); this.trio = trio; this.inks = trio ? [1, 2, 3, 5, 6] : [1, 2, 3, 5]; this.g = Array.from({ length: H }, () => new Array(W).fill(0)); this.next = []; this.wait = []; this.score = 0; this.dead = false; while (this.next.length < 3) this.next.push(this.draw()); this.spawn(); }
  draw() { return Array.from({ length: this.trio ? 3 : 2 }, () => this.r.pick(this.inks)); }
  spawn() { this.p = this.next.shift(); this.next.push(this.draw()); this.x = 2; this.y = 0; this.o = 0; if (this.g[0][2]) this.dead = true; }
  cells(x = this.x, y = this.y, o = this.o, p = this.p) { return this.trio ? p.map((c, i) => [x, y - i, c]) : [[x, y, p[0]], [x + SAT[o][0], y + SAT[o][1], p[1]]]; }
  fits(x, y, o = this.o) { return this.cells(x, y, o).every(([a, b]) => a >= 0 && a < W && b < H && (b < 0 || !this.g[b][a])); }
  move(d) { if (!this.fits(this.x + d, this.y)) return false; this.x += d; return true; }
  turn() { if (this.trio) { this.p = [this.p[2], this.p[0], this.p[1]]; return true; } for (const o of [(this.o + 1) % 4, (this.o + 2) % 4]) for (const [i, j] of [[0, 0], [-1, 0], [1, 0], [0, -1]]) if (this.fits(this.x + i, this.y + j, o)) { this.x += i; this.y += j; this.o = o; return true; } return false; }
  down() { if (!this.fits(this.x, this.y + 1)) return false; this.y++; return true; }
  get floor() { let y = this.y; while (this.fits(this.x, y + 1)) y++; return y; }
  /** La pièce se pose ; ce qui dépasse en haut est perdu. */
  lock() { for (const [x, y, c] of this.cells().sort((a, b) => b[1] - a[1])) if (y >= 0) this.g[y][x] = c; this.score += 2; this.n = 0; this.sum = 0; }
  /** Tout ce qui flotte tombe. Rend [x, y, hauteur de chute]. */
  settle() { const l = []; for (let x = 0; x < W; x++) { let to = H - 1; for (let y = H - 1; y >= 0; y--) { const c = this.g[y][x]; if (!c) continue; if (to !== y) { this.g[to][x] = c; this.g[y][x] = 0; l.push([x, to, to - y]); } to--; } } return l; }
  match() {
    const s = new Set(), g = this.g; if (this.trio) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = g[y][x]; if (!c || c === STONE) continue; for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = [[x, y]]; let X = x + a, Y = y + b; while (g[Y]?.[X] === c) { l.push([X, Y]); X += a; Y += b; } if (l.length > 2) for (const [i, j] of l) s.add(key(i, j)); } } return s; }
    const was = new Set(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = g[y][x]; if (!c || c === STONE || was.has(key(x, y))) continue; const l = [[x, y]]; was.add(key(x, y)); for (let i = 0; i < l.length; i++) for (const [a, b] of AROUND) { const X = l[i][0] + a, Y = l[i][1] + b; if (g[Y]?.[X] === c && !was.has(key(X, Y))) { was.add(key(X, Y)); l.push([X, Y]); } } if (l.length > 3) for (const [i, j] of l) s.add(key(i, j)); } return s;
  }
  /** Éclate un groupe, et les pierres qui le touchent. Rend [x, y, couleur]. */
  pop(s) { const l = [], st = new Set(); for (const k of s) { const x = k % W, y = k / W | 0; l.push([x, y, this.g[y][x]]); for (const [a, b] of AROUND) if (this.g[y + b]?.[x + a] === STONE) st.add(key(x + a, y + b)); } const n = l.length; for (const k of st) l.push([k % W, k / W | 0, STONE]); for (const [x, y] of l) this.g[y][x] = 0; this.n++; this.sum += n; const v = n * 10 * (this.n === 1 ? 1 : 4 * (this.n - 1)); this.score += v; l.v = v; return l; }
  /** Pierres gagnées une fois la chaîne finie ; elles effacent d'abord celles qui arrivent. */
  spoils() { if (!this.n) return 0; let v = Math.max(0, this.sum - (this.trio ? 4 : 5)) + [0, 0, 5, 11, 18, 27, 36][Math.min(6, this.n)]; while (v && this.wait.length) { const w = this.wait[0], u = Math.min(v, w.n); w.n -= u; v -= u; if (!w.n) this.wait.shift(); } return Math.min(24, v); }
  /** Les pierres mûres tombent d'en haut, douze au plus à la fois. */
  hail(t, r) { let n = 0; for (const w of [...this.wait]) if (w.at <= t && n < 12) { const u = Math.min(12 - n, w.n); w.n -= u; n += u; if (!w.n) this.wait.splice(this.wait.indexOf(w), 1); } const l = [], col = r.shuffle([0, 1, 2, 3, 4, 5]); for (let i = 0; i < n; i++) { const x = col[i % W]; let y = H - 1; while (y >= 0 && this.g[y][x]) y--; if (y < 0) continue; this.g[y][x] = STONE; l.push([x, y, y + 2 + (i / W | 0)]); } return l; }
  get due() { return this.wait.reduce((a, w) => a + w.n, 0); } str() { return this.g.map(r => r.join('')).join(''); }
  copy() { const c = Object.create(Pit.prototype); Object.assign(c, this, { g: this.g.map(r => r.slice()), p: [...this.p], wait: [] }); return c; }
  /** Joue tout d'un coup, pour les robots. */
  all() { this.settle(); for (let s; (s = this.match()).size;) { this.pop(s); this.settle(); } }
}
function choose(w, lv, r) {
  let b = null; const tall = Math.max(...Array.from({ length: W }, (_, x) => { let y = 0; while (y < H && !w.g[y][x]) y++; return H - y; })); for (let o = 0; o < (w.trio ? 3 : 4); o++) for (let x = 0; x < W; x++) {
    const c = w.copy(); if (w.trio) for (let i = 0; i < o; i++) c.turn(); else c.o = o; c.x = x; c.y = w.trio ? 0 : 1; if (!c.fits(x, c.y)) { c.y = 0; if (!c.fits(x, 0)) continue; } const p = [...c.p]; c.y = c.floor; const l = c.cells(); c.lock(); c.all(); if (c.g[0][2]) continue; let v = c.n ? c.sum * 2 + (c.n > 1 ? c.n * c.n * 9 : tall > 7 ? 8 : -5) : 0, bump = 0, last = null; for (let X = 0; X < W; X++) { let y = 0; while (y < H && !c.g[y][X]) y++; const h = H - y; v -= h > 8 ? (h - 8) * 6 : h * .3; if (X === 2 && h > 9) v -= 30; if (last !== null) bump += Math.abs(last - h); last = h; } v -= bump * .35;
    for (const [X, Y, k] of l) if (c.g[Y]?.[X] === k) for (const [A, B] of w.trio ? [...AROUND, [1, 1], [-1, 1], [1, -1], [-1, -1]] : AROUND) if (c.g[Y + B]?.[X + A] === k) v += 1.6; v += r() * (1 - lv) * 12; if (!b || v > b.v) b = { v, x, o, p };
  } return b;
}
const make = (trio, m) => ({
  secs: 150, last: true, cat: 'blocs', mini: [W, H], aim: true, ...m, client: g => new Pile(g, trio),
  bot(b) {
    const w = new Pit(mix(b.seed, b.id + 3), trio); let at = 1.4, turn = 0; return {
      on(f, d) { if (d.n) w.wait.push({ n: d.n, at: b.t() + 3 }); }, tick(t) {
        if (!b.live()) return; tide(w, t); if (t < at) return; const s = choose(w, b.level, b.rng); if (s) { w.p = s.p; w.x = s.x; if (!trio) { w.o = s.o; w.y = w.fits(s.x, 1) ? 1 : 0; } w.y = w.floor; } else w.y = w.floor; w.lock(); w.all(); const v = w.spoils(); if (v) { const l = b.foes(); if (l.length) b.to(l[turn++ % l.length], { n: v }); } if (!w.n) w.hail(t, b.rng); w.spawn(); b.score(w.score); b.snap(w.str()); if (w.dead) b.out(); at = t + (Math.max(.55, 2.2 - b.level * 1.1 - t * .006) + w.n * .5) * (.8 + b.rng() * .4);
      },
    };
  },
});

/** Une goutte : elle se colle à ses voisines de même couleur. nb : liaisons à droite et en bas. */
const goutte = (c, x, y, q, col, { k = 1, sx = 1, nb = 0, look = 0, shut = false } = {}) => {
  if (k <= .02) return; if (col === STONE) { const m = q * .06; c.save(); c.translate(x + q / 2, y + q / 2); c.scale(k, k); dot(c, 0, q * .02, q * .43, shade(COL[8], -.25)); dot(c, 0, -q * .01, q * .41, COL[8]); line(c, shade(COL[8], -.28), q * .07, [-q * .16, -q * .16], [q * .16, q * .16]); line(c, shade(COL[8], -.28), q * .07, [q * .16, -q * .16], [-q * .16, q * .16]); c.restore(); return; }
  const f = COL[col], z = q * .88; c.fillStyle = f; if (nb & 1) c.fillRect(x + q * .6, y + q * .2, q * .8, q * .6); if (nb & 2) c.fillRect(x + q * .2, y + q * .6, q * .6, q * .8); c.save(); c.translate(x + q / 2, y + q / 2); c.scale(k * sx, k * (2 - sx)); box(c, -z / 2, -z / 2, z, z, z * .42, f); c.globalAlpha *= .3; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-z * .2, -z * .3, z * .13, z * .07, -.6, 0, 7); c.fill(); c.globalAlpha /= .3; eyes(c, 0, -z * .02, z * .17, 0, look, shut); c.restore();
};
class Pile {
  constructor(g, trio) { this.g = g; this.trio = trio; this.w = new Pit(mix(g.seed, g.id + 3), trio); this.f = 0; this.lockAt = 0; this.p = null; this.phase = 'play'; this.off = new Map(); this.pops = []; this.r = rng(mix(g.seed, g.id + 77)); this.tell(); }
  tell() { this.g.snap(this.w.str()); }
  layout() { const A = this.g.area, side = 66; this.q = Math.floor(Math.min((A.w - side - 22) / W, (A.h - 8) / H, 60)); const w = this.q * W; this.x = Math.round((A.w - w - side) / 2); this.y = A.y + Math.max(0, (A.h - this.q * H) / 2); this.sx = this.x + w + 12; }
  down(p) { this.p = { id: p.id, x: p.x, y: p.y, X: p.x, Y: p.y, l: [[p.t, p.y]], moved: false }; }
  move(p) {
    const o = this.p; if (!o || o.id !== p.id || this.w.dead || this.phase !== 'play') return; const s = clamp(this.q * .72, 19, 38); o.l.push([p.t, p.y]); if (o.l.length > 8) o.l.shift(); while (Math.abs(p.x - o.x) >= s) { const d = Math.sign(p.x - o.x); o.x += d * s; o.moved = true; if (this.w.move(d)) { this.g.sfx('tap', { vol: .4, rate: 1.3 }); this.g.buzz('tick'); this.lockAt = 0; } }
    const [t0, y0] = o.l[0], v = (p.y - y0) / Math.max(1, p.t - t0), dy = p.y - o.Y, steep = Math.abs(dy) > Math.abs(p.x - o.X); if (dy > 46 && v > 1.05 && steep) { this.p = null; return this.slam(); } while (p.y - o.y >= s) { o.y += s; o.moved = true; if (steep && this.w.down()) { this.f = 0; this.g.sfx('tap', { vol: .2, rate: 1.7 }); } } if (o.y > p.y) o.y = p.y;
  }
  up(p) { const o = this.p; if (!o || o.id !== p.id) return; this.p = null; if (!o.moved && Math.hypot(p.x - o.X, p.y - o.Y) < 14) this.turn(); } cancel() { this.p = null; }
  key(e) { const w = this.w; if (this.phase !== 'play') return; if (e.key === 'ArrowLeft') w.move(-1); else if (e.key === 'ArrowRight') w.move(1); else if (e.key === 'ArrowUp') this.turn(); else if (e.key === 'ArrowDown') w.down(); else if (e.key === ' ') this.slam(); }
  turn() { if (this.w.dead || this.phase !== 'play') return; if (this.w.turn()) { this.g.sfx('pick', { vol: .6 }); this.g.buzz('tick'); this.lockAt = 0; this.tw = performance.now(); } else this.g.sfx('tap', { rate: .7, vol: .4 }); }
  slam() { const w = this.w; if (w.dead || this.phase !== 'play') return; const d = w.floor - w.y; w.y = w.floor; this.g.fx.shake(3); this.put(d); }
  on(f, d) { if (!d.n || !this.g.live()) return; this.w.wait.push({ n: d.n, at: this.g.t() + 3 }); this.g.sfx('warn'); this.g.buzz('twice'); const p = this.g.foeAt(f); this.g.fx.fly(p.x, p.y, this.x + this.q * W / 2, this.y, STONE, Math.min(8, d.n), 14); }
  /** Fait tomber en douceur les cases déplacées. */
  glide(l) { const n = performance.now(); let m = 0; for (const [x, y, d] of l) { this.off.set(key(x, y), { d, t: n, T: 62 * Math.sqrt(d) }); m = Math.max(m, 62 * Math.sqrt(d)); } return m; }
  put(fast = 0) { const g = this.g, w = this.w; g.sfx('place', { vol: fast ? 1 : .7 }); g.buzz('click'); w.lock(); this.lockAt = 0; this.f = 0; this.phase = 'fall'; this.until = performance.now() + this.glide(w.settle()) + 20; this.hailed = false; }
  /** Une étape de la chaîne à la fois : tomber, éclater, tomber. */
  step(now) {
    const { g, w, q } = this; if (this.phase === 'fall') { const s = w.match(); if (s.size) { this.phase = 'pop'; this.hot = s; this.until = now + 260; this.ht = now; return; } if (w.n) { const v = w.spoils(); if (v) { const id = g.foe(); if (id !== null) { g.to(id, { n: v }); const p = g.foeAt(id); g.fx.fly(this.x + q * W / 2, this.y + q * 5, p.x, p.y, STONE, Math.min(9, v), 16); g.sfx('swish'); } } } else if (!this.hailed) { this.hailed = true; const l = w.hail(g.t(), this.r); if (l.length) { this.until = now + this.glide(l) + 60; g.sfx('drop', { rate: .7 }); g.fx.shake(4 + l.length); g.buzz('heavy'); return; } } g.score(w.score); w.spawn(); this.phase = 'play'; this.born = now; this.tell(); if (w.dead) g.out(); return; }
    if (this.phase === 'pop') { const l = w.pop(this.hot); this.hot = null; let X = 0, Y = 0; for (const [x, y, c] of l) { const px = this.x + (x + .5) * q, py = this.y + (y + .5) * q; X += px / l.length; Y += py / l.length; g.fx.burst(px, py, c, 5, 210, q * .24); } chord(w.n * 2, Math.min(7, 2 + w.n), .9); g.buzz('heavy'); if (w.n > 1) { g.sfx('boom', { vol: .3 + w.n * .1 }); g.fx.shake(4 + w.n * 3); g.fx.text(X, Y - 38, `Chaîne de ${w.n}`, { size: 22 + w.n * 3, color: COL[3] }); } g.gain(l.v, X, Y, { size: Math.min(46, 24 + l.length + w.n * 4) }); g.score(w.score); this.phase = 'fall'; this.until = now + this.glide(w.settle()) + 90; this.tell(); }
  }
  piece(c, x, y, q, col, o) { if (this.trio) block(c, x, y, q, col, o?.k ?? 1); else goutte(c, x, y, q, col, o); }
  draw(c, dt, t) {
    const { g, w, q, x: X, y: Y } = this, now = performance.now(); if (g.live() && !w.dead) { tide(w, t); if (this.phase === 'play') { this.f += dt; if (!w.fits(w.x, w.y + 1)) { this.lockAt ||= now + 420; if (now > this.lockAt) this.put(); } else { this.lockAt = 0; const s = pace(t); while (this.f > s) { this.f -= s; if (!w.down()) break; } } } else if (now > this.until) this.step(now); }
    box(c, X - 5, Y - 5, q * W + 10, q * H + 10, 12, T.panel); c.globalAlpha = .6; for (let x = 0; x < W; x += 2) box(c, X + x * q, Y, q, q * H, 4, T.cell); c.globalAlpha = w.g.slice(0, 3).some(r => r[2]) ? .35 + .2 * Math.sin(now / 90) : .16; c.strokeStyle = COL[1]; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(X + 2.3 * q, Y + .3 * q); c.lineTo(X + 2.7 * q, Y + .7 * q); c.moveTo(X + 2.7 * q, Y + .3 * q); c.lineTo(X + 2.3 * q, Y + .7 * q); c.stroke(); c.globalAlpha = 1; c.save(); c.beginPath(); c.rect(X - 5, Y - 5, q * W + 10, q * H + 10); c.clip();
    for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) { const v = w.g[y][x]; if (!v) continue; const k = key(x, y), o = this.off.get(k); let off = 0, sx = 1; if (o) { const e = (now - o.t) / o.T; if (e >= 1) { const b = (now - o.t - o.T) / 160; if (b >= 1) this.off.delete(k); else sx = 1 + Math.sin(b * Math.PI) * .13; } else off = -o.d * (1 - e * e) * q; } const hot = this.hot?.has(k), e = hot ? (now - this.ht) / 260 : 0, still = !off && !hot && v !== STONE, same = (a, b) => still && w.g[y + b]?.[x + a] === v && !this.hot?.has(key(x + a, y + b)) && !this.off.has(key(x + a, y + b)); if (hot && (now / 45 | 0) % 2) c.globalAlpha = .55; this.piece(c, X + x * q, Y + y * q + off, q, v, { k: hot ? 1 + Math.sin(e * Math.PI) * .16 - Math.max(0, e - .7) * 1.6 : 1, sx, nb: (same(1, 0) ? 1 : 0) | (same(0, 1) ? 2 : 0), shut: hot || Math.sin(now / 700 + x * 3 + y * 5) > .985 }); c.globalAlpha = 1; }
    if (this.phase === 'play' && !w.dead) { const f = w.floor; const hs = Array.from({ length: W }, (_, x) => { let y = H - 1; while (y >= 0 && w.g[y][x]) y--; return y; }); c.globalAlpha = .3; for (const [x, , v] of w.cells(w.x, f).sort((a, b) => b[1] - a[1])) { const y = hs[x]--; if (y >= 0) { c.fillStyle = COL[v]; rrect(c, X + (x + .16) * q, Y + (y + .16) * q, q * .68, q * .68, q * (this.trio ? .12 : .34)); c.fill(); } } c.globalAlpha = 1; const s = pace(t), fall = w.fits(w.x, w.y + 1) ? Math.min(1, this.f / s) : 0, k = Math.min(1, (now - (this.born ?? 0)) / 130); for (const [x, y, v] of w.cells()) this.piece(c, X + x * q, Y + (y - 1 + fall + (fall ? 0 : 1)) * q, q, v, { k: ease.back(k), look: .8 }); } c.restore();
    const due = w.due; if (due) { const soon = w.wait[0].at - t < 1.2, n = Math.min(12, due), z = Math.min(16, q * .4); for (let i = 0; i < n; i++) { c.globalAlpha = soon && (now / 120 | 0) % 2 ? .4 : 1; dot(c, X + z * .6 + i * z * 1.02, Y - 1, z * .42, i % 6 === 5 ? COL[1] : COL[8]); } c.globalAlpha = 1; }
    const sx = this.sx, z = Math.min(26, q * .7); w.next.slice(0, 2).forEach((p, i) => { const h = p.length * z + 18, y = Y - 5 + i * (h + 10); box(c, sx, y, 52, h, 10, T.panel); p.forEach((v, j) => { c.globalAlpha = i ? .7 : 1; this.piece(c, sx + 26 - z / 2, y + 9 + (p.length - 1 - j) * z, z, v); c.globalAlpha = 1; }); });
  }
}
/** Vignette : une pièce tombe, un groupe éclate, le reste tombe et éclate à son tour. */
const demoPit = trio => [4.4, (c, t) => {
  const q = 15, X = 5, Y = 5, m = trio ? [[0, 5, 2], [1, 5, 2], [0, 4, 3], [1, 4, 1], [3, 5, 1], [4, 5, 5], [3, 4, 5], [5, 5, 1], [4, 4, 3]] : [[0, 5, 2], [1, 5, 2], [0, 4, 2], [1, 4, 1], [2, 5, 1], [3, 5, 1], [3, 4, 5], [4, 5, 5], [5, 5, 3], [4, 4, 5]], P = trio ? [[2, 1, 2], [2, 0, 1], [2, -1, 3]] : [[2, 0, 2], [2, -1, 1]];
  const dy = Math.min(t * 1.6, 1) + 3 * k01(t, 1.2, 1.4), a = k01(t, 1.7, 2), f = io(t, 2, 2.25), b = k01(t, 2.5, 2.8), f2 = io(t, 2.8, 3.05), all = [...m, ...P.map(([x, y, v]) => [x, y + dy, v])], one = ([x, y, v]) => t > 1.4 && v === 2 && (!trio || y > 4.5), two = ([x, , v]) => t > 1.4 && v === 1 && (!trio || x < 4);
  box(c, X - 3, Y - 3, q * 6 + 6, q * 6 + 6, 6, T.cell); for (const e of all) { const [x, y, v] = e, k = one(e) ? 1 - a : two(e) ? 1 - b : 1; if (k <= 0) continue; const under = h => all.filter(o => o[0] === x && o[1] > y && h(o)).length, d = under(one) * f + under(two) * f2; if (trio) block(c, X + x * q, Y + (y + d) * q, q, v, k); else goutte(c, X + x * q, Y + (y + d) * q, q, v, { k }); }
  if (t > 2.6 && t < 3.6) text(c, 'Chaîne de 2', 50, 34 - (t - 2.6) * 10, 12, T.ink, { w: 800 });
}];
export const gouttes = make(false, {
  id: 'gouttes', name: 'Gouttes', rule: 'Quatre gouttes collées de la même couleur éclatent. Vise la réaction en chaîne.',
  how: 'Glisse pour déplacer, touche pour tourner, un coup vers le bas pour lâcher. Quand un groupe éclate, le reste tombe et peut éclater à son tour : plus la chaîne est longue, plus tu envoies de cailloux. La croix bouchée, c\'est fini.',
  art: O(6.500, 17.500, 5, 'R') + O(17, 17.500, 5, 'R') + L('M6.500 17.500H17', 'R', 6) + O(6.500, 6.800, 5, 'B') + O(17, 6.800, 5, 'Y') + O(5, 6.500, 1, 'K') + O(8.200, 6.500, 1, 'K') + O(15.500, 6.500, 1, 'K') + O(18.700, 6.500, 1, 'K'), demo: demoPit(false),
});
export const colonnes = make(true, {
  id: 'colonnes', name: 'Colonnes', rule: 'Aligne trois blocs de la même couleur, dans n\'importe quel sens.',
  how: 'Glisse pour déplacer, touche pour faire tourner les trois couleurs, un coup vers le bas pour lâcher. Les diagonales comptent. Une chaîne envoie des pierres chez un autre. La croix bouchée, c\'est fini.',
  art: Q(9.250, 1, 6, 'Y') + Q(9.250, 7.700, 6, 'R') + Q(9.250, 14.400, 6, 'B') + Q(2, 16.400, 6, 'B') + Q(16.500, 16.400, 6, 'B'), demo: demoPit(true),
});

/* ---------- Bulles ----------
 * On vise, on tire, trois pareilles éclatent et ce qui pend tombe. */
const BC = 8, BRW = 13, DY = .866, INK = [1, 2, 3, 5, 6], SPEED = 30, FLOOR = BRW * DY + 1.35, HI = FLOOR + .5, cx = (r, c, p) => c + .5 + ((r + p) % 2 ? .5 : 0), cy = r => r * DY + .5, size = (r, p) => (r + p) % 2 ? BC - 1 : BC;
class Froth {
  constructor(seed) { this.r = rng(mix(seed, 8200)); this.p = 0; this.R = []; this.score = 0; this.dead = false; for (let i = 0; i < 4; i++) this.R.push(this.line(i)); this.cur = this.pick(); this.nx = this.pick(); this.pushAt = 15; this.wait = 0; }
  line(r) { const l = []; for (let c = 0; c < size(r, this.p); c++) l.push(c && this.r() < .45 ? l[c - 1] : this.r.pick(INK)); return l; }
  pick() { const s = new Set(this.R.flat().filter(v => v && v !== STONE)); return this.r.pick(s.size ? [...s] : INK); }
  get(r, c) { return c < 0 || c >= size(r, this.p) || r < 0 ? 0 : this.R[r]?.[c] ?? 0; }
  near(r, c) { const o = (r + this.p) % 2 ? 1 : 0; return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]].filter(([a, b]) => a >= 0 && b >= 0 && b < size(a, this.p)); }
  /** Trajet d'un tir : points de rebond, case d'arrivée. */
  ray(a) { let x = BC / 2, y = FLOOR, dx = Math.cos(a), dy = Math.sin(a); const P = [[x, y]], st = .08; for (let i = 0; i < 900; i++) { x += dx * st; y += dy * st; if (x < .5) { x = 1 - x; dx = -dx; P.push([x, y]); } else if (x > BC - .5) { x = 2 * BC - 1 - x; dx = -dx; P.push([x, y]); } let hit = y <= .5; if (!hit) { const R0 = Math.max(0, Math.floor((y - .5) / DY) - 1); for (let r = R0; r < R0 + 4 && !hit; r++) for (let c = 0; c < size(r, this.p); c++) if (this.get(r, c) && Math.hypot(cx(r, c, this.p) - x, cy(r) - y) < .86) { hit = true; break; } } if (hit) break; } P.push([x, y]); let b = null, d = 9; for (let r = Math.max(0, Math.round((y - .5) / DY) - 1); r <= Math.round((y - .5) / DY) + 1; r++) for (let c = 0; c < size(r, this.p); c++) { if (this.get(r, c)) continue; if (r && !this.near(r, c).some(([a, b]) => this.get(a, b))) continue; const e = Math.hypot(cx(r, c, this.p) - x, cy(r) - y); if (e < d) { d = e; b = [r, c]; } } return { P, to: b }; }
  set(r, c, v) { while (this.R.length <= r) this.R.push(new Array(size(this.R.length, this.p)).fill(0)); this.R[r][c] = v; }
  /** Ce qui éclate et ce qui tombe si l'on pose la couleur v ici. */
  land(r, c, v) { this.set(r, c, v); const g = [[r, c]], was = new Set([r * 9 + c]); for (let i = 0; i < g.length; i++) for (const [a, b] of this.near(...g[i])) if (this.get(a, b) === v && !was.has(a * 9 + b)) { was.add(a * 9 + b); g.push([a, b]); } if (g.length < 3) return { pop: [], fall: [] }; const pop = g.map(([a, b]) => [a, b, v]); for (const [a, b] of g) for (const [i, j] of this.near(a, b)) if (this.get(i, j) === STONE) { pop.push([i, j, STONE]); this.R[i][j] = 0; } for (const [a, b] of g) this.R[a][b] = 0; return { pop, fall: this.loose() }; }
  loose() { const ok = new Set(), q = []; (this.R[0] ?? []).forEach((v, c) => { if (v) { ok.add(c); q.push([0, c]); } }); for (let i = 0; i < q.length; i++) for (const [a, b] of this.near(...q[i])) if (this.get(a, b) && !ok.has(a * 9 + b)) { ok.add(a * 9 + b); q.push([a, b]); } const l = []; this.R.forEach((row, r) => row.forEach((v, c) => { if (v && !ok.has(r * 9 + c)) { l.push([r, c, v]); row[c] = 0; } })); while (this.R.length && this.R.at(-1).every(v => !v)) this.R.pop(); return l; }
  push() { this.p ^= 1; this.R.unshift(this.line(0)); }
  /** Une bulle envoyée par un autre s'accroche sous la mousse. */
  stick(v) { const l = []; for (let r = 0; r <= this.R.length; r++) for (let c = 0; c < size(r, this.p); c++) if (!this.get(r, c) && (r === 0 || this.near(r, c).some(([a, b]) => a < r && this.get(a, b)))) l.push([r, c]); const m = l.sort((a, b) => a[0] - b[0]).slice(0, 10), [r, c] = this.r.pick(m); this.set(r, c, v); return [r, c]; }
  get over() { return this.R.length >= BRW && this.R.slice(BRW - 1).some(r => r.some(v => v)); }
  after(n) { return n < 5 ? 0 : Math.min(8, n - 4); }
  str() { return this.p + this.R.map(r => r.join('') + (r.length < BC ? '0' : '')).join('').slice(0, BC * BRW); }
}
const every = t => t > 90 ? 4.5 : t > 50 ? 8 : 12;
const mousse = (c, m, x, y, s) => { const k = s / (BRW * DY + 1), w = BC * k, X = x + (s - w) / 2; c.save(); box(c, X, y, w, s, 4, T.cell); c.beginPath(); c.rect(X, y, w, s); c.clip(); if (m) for (let i = 1; i < m.length; i++) { const v = +m[i], r = (i - 1) / BC | 0, q = (i - 1) % BC; if (v) dot(c, X + cx(r, q, +m[0]) * k, y + cy(r) * k, k * .46, COL[v]); } c.restore(); };
const bulle = (c, x, y, r, v, k = 1) => { if (k <= .02) return; r *= k; dot(c, x, y, r, shade(COL[v], -.2)); dot(c, x, y - r * .06, r * .92, COL[v]); c.globalAlpha *= .32; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - r * .32, y - r * .42, r * .28, r * .16, -.7, 0, 7); c.fill(); c.globalAlpha /= .32; if (v === STONE) { line(c, shade(COL[8], -.3), r * .16, [x - r * .3, y - r * .3], [x + r * .3, y + r * .3]); line(c, shade(COL[8], -.3), r * .16, [x + r * .3, y - r * .3], [x - r * .3, y + r * .3]); } };
export const bulles = {
  id: 'bulles', name: 'Bulles', rule: 'Vise et tire. Trois bulles pareilles éclatent, et tout ce qui pend tombe.', secs: 150, last: true, cat: 'blocs', mini: [1, 1], peek: mousse, aim: true,
  how: 'Pose le doigt pour viser, lâche pour tirer, les murs font rebond. Touche la bulle d\'à côté pour échanger. Cinq bulles ou plus d\'un coup en envoient chez un autre. Le plafond descend, de plus en plus vite.',
  art: O(6, 5.500, 4.200, 'R') + O(14.800, 5.500, 4.200, 'R') + O(10.400, 12.800, 4.200, 'B') + O(19.200, 12.800, 3.800, 'Y') + L('M10.500 22L13.500 18.500', 'K', 2.200),
  demo: [4.2, (c, t) => { const u = 11.5, X = 4, l = [[0, 0, 1], [0, 1, 1], [0, 2, 3], [0, 3, 3], [0, 4, 2], [0, 5, 2], [0, 6, 5], [0, 7, 5], [1, 0, 2], [1, 1, 5], [1, 2, 3], [1, 3, 1], [1, 4, 2], [1, 5, 6], [2, 3, 1], [2, 4, 1]], go = k01(t, 1, 1.45), hit = t > 1.45, a = k01(t, 1.5, 1.75), f = Math.max(0, t - 1.7), P = [[46, 92], [92 - 5.8 - .2, 58], [cx(2, 5, 0) * u + X, cy(2) * u + 4]], L1 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), L2 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]), d = go * (L1 + L2), at = d < L1 ? [lerp(P[0][0], P[1][0], d / L1), lerp(P[0][1], P[1][1], d / L1)] : [lerp(P[1][0], P[2][0], (d - L1) / L2), lerp(P[1][1], P[2][1], (d - L1) / L2)]; for (const [r, q, v] of l) { const hot = v === 2 && q > 3 && (r === 0 || r === 1), drop = hit && r === 2 || hit && r === 1 && q === 5; const x = cx(r, q, 0) * u + X, y = cy(r) * u + 4; if (hot) bulle(c, x, y, u * .48, v, 1 - a); else bulle(c, x, y + (drop ? f * f * 150 : 0), u * .48, v); } if (!hit) for (let i = 1; i < 14; i++) { const e = i * 6; if (e < d || e > L1 + L2) continue; const p = e < L1 ? [lerp(P[0][0], P[1][0], e / L1), lerp(P[0][1], P[1][1], e / L1)] : [lerp(P[1][0], P[2][0], (e - L1) / L2), lerp(P[1][1], P[2][1], (e - L1) / L2)]; dot(c, ...p, 1, T.sub); } if (a < 1) bulle(c, at[0], at[1], u * .48, 2, hit ? 1 - a : 1); if (t > 1.6) bulle(c, 46, 92, u * .48, 5, ease.back(k01(t, 1.6, 1.85))); bulle(c, 64, 94, u * .34, 3); }],
  client: g => new Bubbles(g),
  bot(b) {
    const w = new Froth(mix(b.seed, b.id + 3)); let at = 1.4, turn = 0, m = null, ray = -24; const copy = () => { const c = Object.create(Froth.prototype); Object.assign(c, w, { R: w.R.map(r => r.slice()) }); return c; }; return {
      on(_, d) { if (d.n) w.wait += d.n; }, tick(t) {
        if (!b.live()) return; if (t > w.pushAt) { w.pushAt = t + every(t); w.push(); ray = -24; m = null; } if (t >= at) {
          for (let k = 0; k < 6 && ray <= 24; k++) { const i = ray++; const a = -Math.PI / 2 + i * .052 + (b.rng() - .5) * .03, { to } = w.ray(a); if (!to) continue; const c = copy(), { pop, fall } = c.land(...to, w.cur); let v = pop.length * 3 + fall.length * 5 - to[0] * .7 + b.rng() * (1 - b.level) * 14; if (!pop.length) v += w.near(...to).filter(([r, q]) => w.get(r, q) === w.cur).length * 3.5; if (!m || v > m.v) m = { v, to }; }
          if (ray <= 24) return; ray = -24; if (m && !w.get(...m.to)) { const { pop, fall } = w.land(...m.to, w.cur), n = pop.length + fall.length; w.score += pop.length * 10 + fall.length * 20; const k = w.after(n); if (k) { const l = b.foes(); if (l.length) b.to(l[turn++ % l.length], { n: k }); } if (!pop.length) while (w.wait > 0) { w.wait--; w.stick(b.rng() < .35 ? STONE : b.rng.pick(INK)); } } m = null; w.cur = w.nx; w.nx = w.pick(); if (!w.R.length) for (let i = 0; i < 4; i++) w.push(); at = t + Math.max(.8, 2.3 - b.level * 1) * (.75 + b.rng() * .5); b.score(w.score); b.snap(w.str()); } if (w.over && !w.dead) { w.dead = true; b.snap(w.str()); b.out(); }
      },
    };
  },
};
class Bubbles {
  constructor(g) { this.g = g; this.w = new Froth(mix(g.seed, g.id + 3)); this.a = -Math.PI / 2; this.shot = null; this.falls = []; this.lift = 0; this.tell(); this.load = 0; }
  tell() { this.g.snap(this.w.str()); }
  layout() { const A = this.g.area, u = this.u = Math.min((A.w - 16) / BC, (A.h - 6) / HI); this.x = A.x + (A.w - u * BC) / 2; this.y = A.y + (A.h - u * HI) / 2; }
  px(x, y) { return [this.x + x * this.u, this.y + y * this.u]; }
  aim(p) { const [x, y] = this.px(BC / 2, FLOOR), dy = p.y - y, dx = p.x - x; if (dy > -6 && Math.abs(dx) < this.u) return false; this.a = clamp(Math.atan2(Math.min(-4, dy), dx), -Math.PI + .14, -.14); return true; }
  down(p) { const [x, y] = this.px(BC / 2 + 1.7, FLOOR + .1); if (Math.hypot(p.x - x, p.y - y) < this.u * .85) { const w = this.w; [w.cur, w.nx] = [w.nx, w.cur]; this.load = performance.now(); this.g.sfx('pick'); this.g.buzz('tick'); return; } this.f = p.id; this.on1 = this.aim(p); } move(p) { if (p.id === this.f) this.on1 = this.aim(p); } up(p) { if (p.id !== this.f) return; this.f = null; if (this.on1) this.fire(); this.on1 = false; } cancel() { this.f = null; this.on1 = false; }
  key(e) { if (e.key === 'ArrowLeft') this.a = Math.max(-Math.PI + .14, this.a - .06); if (e.key === 'ArrowRight') this.a = Math.min(-.14, this.a + .06); if (e.key === ' ') this.fire(); }
  fire() { const w = this.w; if (this.shot || w.dead) return; const r = w.ray(this.a); if (!r.to) return; let l = 0; const S = [0]; for (let i = 1; i < r.P.length; i++) { l += Math.hypot(r.P[i][0] - r.P[i - 1][0], r.P[i][1] - r.P[i - 1][1]); S.push(l); } this.shot = { ...r, S, l, d: 0, v: w.cur, p: w.p, n: w.R.length }; w.cur = w.nx; w.nx = w.pick(); this.load = performance.now(); this.g.sfx('swish', { rate: 1.3, vol: .6 }); this.g.buzz('click'); }
  on(f, d) { if (!d.n || !this.g.live()) return; const g = this.g; this.w.wait += d.n; g.sfx('warn'); g.buzz('twice'); const p = g.foeAt(f), [x, y] = this.px(BC / 2, FLOOR - 2); g.fx.fly(p.x, p.y, x, y, SLOT[f], Math.min(8, d.n), 14); }
  hit() {
    const { g, w, shot: s, u } = this; this.shot = null; const [r, c] = s.to, { pop, fall } = w.land(r, c, s.v), n = pop.length + fall.length; this.bump = { r, c, t: performance.now() }; if (!n) { g.sfx('place', { vol: .6 }); g.buzz('tick'); if (w.wait > 0) { const k = Math.min(8, w.wait); w.wait -= k; for (let i = 0; i < k; i++) { const v = w.r() < .35 ? STONE : w.r.pick(INK), [a, b] = w.stick(v); this.falls.push({ in: true, r: a, c: b, v, t: performance.now() + i * 40 }); } g.sfx('drop'); g.fx.shake(6); g.buzz('heavy'); } this.tell(); return; }
    let X = 0, Y = 0; pop.forEach(([a, b, v], i) => { const [x, y] = this.px(cx(a, b, w.p), cy(a)); X += x / pop.length; Y += y / pop.length; g.fx.burst(x, y, v, 6, 230, u * .2); g.note(Math.min(14, i + 2), { when: i * .035 + .001, vol: .6 }); }); for (const [a, b, v] of fall) this.falls.push({ x: cx(a, b, w.p), y: cy(a), v, t: performance.now(), vx: (Math.random() - .5) * 3 }); g.sfx('pop'); g.buzz('heavy'); if (fall.length) { g.sfx('boom', { vol: .2 + fall.length * .05 }); g.fx.shake(3 + fall.length); } const v = pop.length * 10 + fall.length * 20; w.score += v; g.score(w.score); g.gain(v, X, Y, { size: Math.min(46, 22 + n * 2) }); const k = w.after(n); if (k) { const id = g.foe(); if (id !== null) { g.to(id, { n: k }); const p = g.foeAt(id); g.fx.fly(X, Y, p.x, p.y, SLOT[g.id], k, 15); } } if (!w.R.length) { g.fx.text(g.W / 2, this.y + u * 4, 'Tout est propre', { size: 30 }); w.score += 200; for (let i = 0; i < 4; i++) w.push(); this.lift = 4; } this.tell();
  }
  draw(c, dt, t) {
    const { g, w, u } = this, now = performance.now(); if (g.live() && !w.dead) { if (t > w.pushAt && !this.shot) { w.pushAt = t + every(t); w.push(); this.lift = 1; g.sfx('hit', { vol: .5, rate: .8 }); g.buzz('click'); this.tell(); } if (this.shot) { const s = this.shot; s.d += SPEED * dt; if (s.d >= s.l) this.hit(); } if (w.over && !w.dead && !this.shot) { w.dead = true; this.tell(); g.out(); } } this.lift = Math.max(0, this.lift - dt * 5);
    const [X, Y] = [this.x, this.y]; box(c, X - 5, Y - 5, u * BC + 10, u * HI + 10, 14, T.panel); const ly = Y + ((BRW - 1) * DY + .06) * u, near = w.R.length >= BRW - 2; c.strokeStyle = near ? COL[1] : T.line; c.globalAlpha = near ? .5 + .4 * Math.sin(now / 110) : 1; c.lineWidth = 2; c.setLineDash([7, 7]); c.beginPath(); c.moveTo(X + 4, ly); c.lineTo(X + u * BC - 4, ly); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; const soon = w.pushAt - t; c.save(); c.beginPath(); c.roundRect(X - 5, Y - 5, u * BC + 10, u * HI + 10, 14); c.clip(); const sh = soon < 1 && g.live() ? Math.sin(now / 22) * 1.6 : 0, off = -this.lift * DY * u, inc = new Set(this.falls.filter(f => f.in).map(f => f.r * 9 + f.c));
    w.R.forEach((row, r) => row.forEach((v, q) => { if (!v || inc.has(r * 9 + q)) return; const b = this.bump, d = b ? Math.hypot(cx(r, q, w.p) - cx(b.r, b.c, w.p), cy(r) - cy(b.r)) : 9, e = b ? (now - b.t) / 180 : 1, m = d < 2 && e < 1 ? Math.sin(e * Math.PI) * .1 * (2 - d) : 0; bulle(c, X + (cx(r, q, w.p) + (b ? (cx(r, q, w.p) - cx(b.r, b.c, w.p)) * m : 0)) * u + sh, Y + (cy(r) - m) * u + off, u * .48, v); }));
    this.falls = this.falls.filter(f => now - f.t < (f.in ? 260 : 900)); for (const f of this.falls) { const q = (now - f.t) / 1000; if (f.in) { const k = clamp(q / .26, 0, 1); if (q > 0) bulle(c, X + cx(f.r, f.c, w.p) * u, lerp(Y + HI * u, Y + cy(f.r) * u, ease.out(k)), u * .48, f.v); } else bulle(c, X + (f.x + f.vx * q) * u, Y + (f.y + q * q * 26 - q * 2) * u, u * .48, f.v); }
    const pts = (P, S, a, b, f) => { for (let e = a; e < b; e += .52) { let i = 1; while (i < S.length - 1 && S[i] < e) i++; const k = (e - S[i - 1]) / Math.max(.001, S[i] - S[i - 1]); f(lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k), e); } }; if (!this.shot && g.live() && !w.dead) { const r = w.ray(this.a), S = [0]; let l = 0; for (let i = 1; i < r.P.length; i++) { l += Math.hypot(r.P[i][0] - r.P[i - 1][0], r.P[i][1] - r.P[i - 1][1]); S.push(l); } c.globalAlpha = this.on1 ? .8 : .3; pts(r.P, S, .8 + now / 900 % .52, l - .3, (x, y) => dot(c, X + x * u, Y + y * u, u * .06, COL[w.cur])); if (r.to && this.on1) { c.globalAlpha = .3; bulle(c, X + cx(r.to[0], r.to[1], w.p) * u, Y + cy(r.to[0]) * u, u * .46, w.cur); } c.globalAlpha = 1; }
    const [bx, by] = [X + BC / 2 * u, Y + FLOOR * u], k = ease.back(clamp((now - this.load) / 200, 0, 1)); c.save(); c.translate(bx, by); c.rotate(this.a + Math.PI / 2); box(c, -u * .22, -u * 1.02, u * .44, u * .7, u * .12, T.sub); c.restore(); dot(c, bx, by, u * .62, T.cell); bulle(c, bx, by, u * .48, w.cur, k); bulle(c, bx + u * 1.7, by + u * .1, u * .34, w.nx); if (this.shot) { const s = this.shot; let i = 1; while (i < s.S.length - 1 && s.S[i] < s.d) i++; const e = clamp((s.d - s.S[i - 1]) / Math.max(.001, s.S[i] - s.S[i - 1]), 0, 1); bulle(c, X + lerp(s.P[i - 1][0], s.P[i][0], e) * u, Y + lerp(s.P[i - 1][1], s.P[i][1], e) * u, u * .48, s.v); } if (w.wait) for (let i = 0; i < Math.min(8, w.wait); i++) dot(c, X + u * (.4 + i * .36), by + u * .2, u * .13, COL[8]); c.restore();
  }
}
