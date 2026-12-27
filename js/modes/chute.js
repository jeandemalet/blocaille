import { T, COL, STONE, block, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, ease, drawn } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q } from '../core/art.js';
import { box, k01, io } from '../core/mini.js';
import { rune } from './blocks.js';
import { Theatre } from './theatre.js';

/* ---------- Chute ----------
 * Des pièces de quatre tombent, une ligne pleine disparaît. Deux lignes ou plus d'un coup montent chez un autre.
 * Le même terrain de départ et les mêmes pièces pour tous : une étoile y est enterrée, le premier qui la déterre fait monter tout le monde. */
const W = 10, H = 20, BASE = [[], ['1111'], ['100', '111'], ['001', '111'], ['11', '11'], ['011', '110'], ['010', '111'], ['110', '011']], HUE = [0, 5, 2, 7, 3, 4, 6, 1];
const turnCw = m => m[0].map((_, x) => m.map(r => r[x]).reverse());
/** Les quatre quarts de tour de chaque pièce, en cases [x, y]. */
const SHAPES = BASE.map(b => { if (!b.length) return []; let m = b.map(r => [...r].map(Number)); const l = []; for (let i = 0; i < 4; i++) { const c = []; m.forEach((r, y) => r.forEach((v, x) => v && c.push([x, y]))); l.push({ c, w: m[0].length, h: m.length }); m = turnCw(m); } return l; });
/** Chaque case garde son numéro quand la pièce tourne : la case rare suit. */
for (const [k, l] of SHAPES.entries()) if (l.length) { let n = 0, m = BASE[k].map(r => [...r].map(v => +v ? ++n : 0)); for (const s of l) { s.c = []; m.forEach((r, y) => r.forEach((v, x) => { if (v) s.c[v - 1] = [x, y]; })); m = turnCw(m); } }
/** Cases rares : bombe, éclair, flocon, étoile. Une pièce est un numéro, plus huit fois sa case rare. */
const FIRE = 11, BOLT = 12, ICE = 13, STAR = 14, SIGN = { [FIRE]: 'feu', [BOLT]: 'choc', [ICE]: 'gel', [STAR]: 'or' }, tint = v => v > 9 ? { [FIRE]: 1, [BOLT]: 5, [ICE]: 5, [STAR]: 3 }[v] : v;
const cube = (c, x, y, q, v, z = 1, a = 1) => !v ? 0 : v > 9 ? rune(c, SIGN[v], x, y, q, z, a) : block(c, x, y, q, v, z, a);
/** Les terrains de départ : la hauteur de chaque colonne. */
const RELIEF = '5432002345 0123443210 0044004400 5500000055 0011223344 3330330333 4444444440 2222002222 0355555300 6000330006 1010330101 0000000000 4433003344 5555000000 0202020202'.split(' ');
const EVENTS = { barres: ['Rien que des barres', 5, 7], noir: ['Panne de lumière', 9, 6], vite: ['Accélération', 7, 9], secousse: ['Secousse', 3], doux: ['Tout ralentit', 2, 8] }, WALL = 13;
const SENT = [0, 0, 1, 2, 4], PTS = [0, 100, 300, 500, 800];
export const fallTime = t => Math.max(.06, .8 * Math.exp(-t / 30));
/** Passé quarante secondes, le sol monte pour tout le monde. */
const flood = (w, t, r) => { w.tide ??= 38; if (t > w.tide) { w.wait.push({ n: 1, h: r() * W | 0, at: t + 1.5 }); w.tide += t > 85 ? 3 : 5.5; return true; } };

export class Well {
  constructor(seed) {
    this.r = rng(mix(seed, 610)); this.g = Array.from({ length: H }, () => new Array(W).fill(0)); const r = rng(mix(seed, 611)), l = [...RELIEF[drawn(seed, RELIEF.length, 1, 612)[0]]].map(Number), hue = r.shuffle([1, 2, 3, 4, 5, 6, 7]), on = []; if (r() < .5) l.reverse(); l.forEach((h, x) => { for (let i = 0; i < h; i++) { this.g[H - 1 - i][x] = hue[(i + (x < 5 ? 0 : 1)) % 3]; if (i < 2) on.push([x, H - 1 - i]); } }); if (on.length) { const [x, y] = r.pick(on); this.g[y][x] = STAR; }
    this.n = 0; this.only = 0; this.slow = 0; this.bag = []; this.next = []; this.keep = 0; this.kept = false; this.wait = []; this.combo = 0; this.score = 0; this.dead = false; while (this.next.length < 4) this.next.push(this.draw()); this.spawn();
  }
  draw() { if (!this.bag.length) this.bag = this.r.shuffle([1, 2, 3, 4, 5, 6, 7]); const go = this.r() < .17, u = this.r.int(12); return this.bag.pop() + (go && this.n++ > 2 ? 8 * (1 + u) : 0); }
  spawn(k) { const p = k ?? (this.only || this.next.shift()); if (k === undefined && !this.only) this.next.push(this.draw()); this.k = p & 7; this.e = p >> 3; this.o = 0; const s = SHAPES[this.k][0]; this.x = (W - s.w) >> 1; this.y = -1; if (!this.fits(this.x, this.y, 0)) this.y = -2; if (!this.fits(this.x, this.y, 0)) this.dead = true; }
  fits(x, y, o, k = this.k) { return SHAPES[k][o].c.every(([a, b]) => x + a >= 0 && x + a < W && y + b < H && (y + b < 0 || !this.g[y + b][x + a])); }
  move(d) { if (!this.fits(this.x + d, this.y, this.o)) return false; this.x += d; return true; }
  /** Quart de tour, en se décalant s'il le faut. */
  turn() { const a = SHAPES[this.k][this.o], o = (this.o + 1) % 4, b = SHAPES[this.k][o], dx = Math.floor((a.w - b.w) / 2), dy = Math.sign(a.h - b.h); for (const [i, j] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, -2]]) if (this.fits(this.x + dx + i, this.y + dy + j, o)) { this.x += dx + i; this.y += dy + j; this.o = o; return true; } return false; }
  /** La case rare de la pièce : son numéro de case et son signe. */
  static gem(e) { return e ? { at: (e - 1) % 4, v: FIRE + ((e - 1) / 4 | 0) } : { at: -1, v: 0 }; }
  /** Hauteur de la pile. */
  get tall() { const y = this.g.findIndex(r => r.some(v => v)); return y < 0 ? 0 : H - y; }
  /** Secousse : chaque colonne se tasse, les lignes pleines partent. */
  settle() { for (let x = 0; x < W; x++) { const l = this.g.map(r => r[x]).filter(v => v); while (l.length < H) l.unshift(0); l.forEach((v, y) => { this.g[y][x] = v; }); } let n = 0; for (let y = 0; y < H; y++) if (this.g[y].every(v => v)) { this.g.splice(y, 1); this.g.unshift(new Array(W).fill(0)); n++; } this.score += n * 50; return n; }
  hold() { if (this.kept) return false; const k = this.keep; this.keep = this.k + 8 * this.e; this.spawn(k || undefined); this.kept = true; return true; }
  down() { if (!this.fits(this.x, this.y + 1, this.o)) return false; this.y++; return true; }
  get floor() { let y = this.y; while (this.fits(this.x, y + 1, this.o)) y++; return y; }
  /** Pose la pièce. Rend les lignes finies et les pierres à envoyer. */
  lock() {
    const cells = SHAPES[this.k][this.o].c.map(([a, b]) => [this.x + a, this.y + b]), col = HUE[this.k], gem = Well.gem(this.e), wall = this.tall >= WALL; let high = true; cells.forEach(([x, y], i) => { if (y >= 0) { this.g[y][x] = i === gem.at ? gem.v : col; high = false; } }); if (high) { this.dead = true; return { cells, col, full: [], send: 0, gems: [] }; }
    const full = []; for (let y = 0; y < H; y++) if (this.g[y].every(v => v)) full.push(y); const gems = []; let rows = full.map(y => this.g[y]); full.forEach((y, j) => rows[j].forEach((v, x) => { if (v > 9) gems.push({ v, x, y }); }));
    if (gems.some(e => e.v === FIRE)) { const y = full.at(-1) + 1, z = y < H ? y : full[0] - 1; if (z >= 0 && !full.includes(z)) { full.push(z); full.sort((a, b) => a - b); rows = full.map(y => this.g[y]); this.boom = true; } } const gone = full.length; for (const y of full) { this.g.splice(y, 1); this.g.unshift(new Array(W).fill(0)); }
    const n = gone - (this.boom ? 1 : 0); this.boom = false; let send = 0; if (n) { this.combo++; send = SENT[n] + (wall ? 1 : 0) + gems.filter(e => e.v === BOLT).length * 2 + (this.combo > 2 ? Math.min(3, this.combo - 2) : 0); this.score += PTS[n] + (this.combo - 1) * 50; let stop = send + n; while (stop && this.wait.length) { const w = this.wait[0], u = Math.min(stop, w.n); w.n -= u; stop -= u; if (!w.n) this.wait.shift(); } send = Math.min(send, stop); } else this.combo = 0;
    this.score += 4; this.kept = false; return { cells, col, full, rows, send, gems, wall, n };
  }
  /** Les pierres mûres montent par le bas, un trou par paquet. */
  rise(t) { let n = 0; while (this.wait.length && this.wait[0].at <= t) { const { n: k, h } = this.wait.shift(); for (let i = 0; i < k; i++) { if (this.g[0].some(v => v)) this.dead = true; this.g.shift(); const r = new Array(W).fill(STONE); r[h] = 0; this.g.push(r); n++; } } return n; }
  get due() { return this.wait.reduce((a, w) => a + w.n, 0); }
  str() { return this.g.map(r => r.map(v => Math.min(9, v)).join('')).join(''); }
}
/** Meilleure pose, au jugé : peu de trous, une pile basse et plate. */
function best(w, k, noise, r) {
  let b = null; for (let o = 0; o < 4; o++) {
    const s = SHAPES[k][o]; for (let x = 0; x <= W - s.w; x++) {
      let y = -2; if (!w.fits(x, y, o, k)) continue; while (w.fits(x, y + 1, o, k)) y++; if (y < 0) continue; const g = w.g.map(r => r.slice()); for (const [a, c] of s.c) if (y + c >= 0) g[y + c][x + a] = 1; let n = 0; const G = g.filter(r => { if (r.every(v => v)) { n++; return false; } return true; }); while (G.length < H) G.unshift(new Array(W).fill(0));
      let holes = 0, sum = 0, bump = 0, last = null; for (let i = 0; i < W; i++) { let h = 0; for (let j = 0; j < H; j++) if (G[j][i]) h ||= H - j; else if (h) holes++; sum += h; if (last !== null) bump += Math.abs(h - last); last = h; } const v = -.51 * sum - 3.6 * holes - .18 * bump + [0, .8, 3, 5, 9][n] + (r() - .5) * noise; if (!b || v > b.v) b = { v, o, x };
    }
  } return b;
}

export const chute = {
  id: 'chute', name: 'Chute', rule: 'Glisse pour déplacer, touche pour tourner, un coup vers le bas pour lâcher.', secs: 150, trio: true, last: true, mini: [W, H], aim: true,
  how: 'Même terrain et mêmes pièces pour tous, jamais les mêmes d\'une partie à l\'autre. Deux lignes ou plus d\'un coup font monter des pierres chez un adversaire. Le premier qui déterre l\'étoile en envoie à tout le monde. La bombe emporte une rangée de plus, l\'éclair en envoie deux, le flocon ralentit la chute. Au-dessus du trait rouge, chaque ligne frappe plus fort. Le dernier debout gagne.',
  server(s) { let done = false; return { on(id, d) { if (d.dig && !done) { done = true; s.all({ dug: id }); } }, tick() { } }; },
  art: q(9, 1.5, 6, 'V') + q(2.5, 8, 6, 'V') + q(9, 8, 6, 'V') + q(15.5, 8, 6, 'V') + q(2.5, 16, 6, 'L') + q(15.5, 16, 6, 'O'),
  demo: [3.4, (c, t) => {
    const Q = 15, X = 12.5, Y = 5, hit = t > 1.62, z = 1 - k01(t, 1.8, 2.05), d = io(t, 2.05, 2.3) * 2; box(c, X - 3, Y - 3, 5 * Q + 6, 6 * Q + 6, 6, T.bg); block(c, X, Y + (3 + d) * Q, Q, 1); for (const [j, i, k] of [[4, 0, 5], [4, 4, 2], [5, 0, 7], [5, 1, 7], [5, 3, 3], [5, 4, 3]]) block(c, X + i * Q, Y + j * Q, Q, k, z);
    const x = io(t, .5, .8), y = hit ? 4 : Math.min(-.6 + t * 1.1, 1.05) + 2.95 * k01(t, 1.5, 1.62); for (const [i, j] of [[0, 0], [1, 0], [2, 0], [1, 1]]) if (y + j > -.7) block(c, X + (x + i) * Q, Y + (y + j) * Q, Q, 6, z);
    const f = k01(t, 2, 2.7); if (f > 0 && f < 1) for (const i of [0, 1, 2]) block(c, 30 + i * 12 + f * 30, 66 - f * 80, 11, STONE);
  }],
  client: g => new Drop(g),
  bot(b) {
    const w = new Well(b.seed), th = new Theatre(b.seed, EVENTS, { first: 18, gap: 17, salt: 7793 }); let at = 1.2, turn = 0; const say = () => { b.score(w.score); b.snap(w.str()); };
    return {
      on(f, d) { if (d.n) w.wait.push({ n: d.n, h: d.h, at: b.t() + 3.2 }); if (d.dug !== undefined && d.dug !== b.id) w.wait.push({ n: 2, h: b.rng.int(W), at: b.t() + 3.2 }); },
      tick(t) { if (!b.live()) return; flood(w, t, b.rng); if (th.tick(t) === 'secousse') { w.settle(); say(); } w.only = th.has('barres') ? 1 : 0; if (t < at) return; const s = best(w, w.k, 6.5 - b.level * 6 + (th.has('noir') ? 4 : 0), b.rng); if (s) { w.o = s.o; w.x = s.x; w.y = -2; w.y = w.floor; } const r = w.lock(); if (r.gems.some(e => e.v === STAR)) b.send({ dig: 1 }); if (r.send) { const l = b.foes(); if (l.length) b.to(l[turn++ % l.length], { n: r.send, h: b.rng.int(W) }); } if (!r.full.length) w.rise(t); if (!w.dead) w.spawn(); say(); if (w.dead) b.out(); at = t + Math.max(.4, 2.3 - b.level * 1.35 - t * .006) * (.75 + b.rng() * .5); },
    };
  },
};

class Drop {
  constructor(g) { this.g = g; this.w = new Well(g.seed); this.th = new Theatre(g.seed, EVENTS, { first: 18, gap: 17, salt: 7793 }); this.f = 0; this.lockAt = 0; this.p = null; this.gone = []; this.lift = 0; this.tell(); }
  tell() { this.g.snap(this.w.str()); }
  layout() { const A = this.g.area, side = 74; this.q = Math.floor(Math.min((A.w - side - 22) / W, (A.h - 6) / H)); const w = this.q * W; this.x = Math.round((A.w - w - side) / 2); const free = Math.max(0, A.h - this.q * H); this.y = A.y + (this.g.bar ? free / 2 : Math.min(free - 2, Math.max(38, free / 2 - 2))); this.sx = this.x + w + 12; }
  down(p) { if (p.x > this.sx - 6 && p.y > this.y + this.q * 9.4) return this.keep(); this.p = { id: p.id, x: p.x, y: p.y, X: p.x, Y: p.y, l: [[p.t, p.y]], moved: false }; }
  move(p) {
    const o = this.p; if (!o || o.id !== p.id || this.w.dead) return; const s = clamp(this.q * .82, 19, 34); o.l.push([p.t, p.y]); if (o.l.length > 8) o.l.shift();
    while (Math.abs(p.x - o.x) >= s) { const d = Math.sign(p.x - o.x); o.x += d * s; o.moved = true; if (this.w.move(d)) { this.g.sfx('tap', { vol: .4, rate: 1.3 }); this.g.buzz('tick'); this.lockAt = 0; } }
    const [t0, y0] = o.l[0], v = (p.y - y0) / Math.max(1, p.t - t0), dy = p.y - o.Y, steep = Math.abs(dy) > Math.abs(p.x - o.X); if (dy > 46 && v > 1.05 && steep) { this.p = null; return this.slam(); }
    while (p.y - o.y >= s) { o.y += s; o.moved = true; if (steep && this.w.down()) { this.f = 0; this.g.sfx('tap', { vol: .2, rate: 1.7 }); } } if (o.y > p.y) o.y = p.y;
  }
  up(p) { const o = this.p; if (!o || o.id !== p.id) return; this.p = null; if (!o.moved && Math.hypot(p.x - o.X, p.y - o.Y) < 14) this.turn(); }
  cancel() { this.p = null; }
  key(e) { const w = this.w; if (e.key === 'ArrowLeft') w.move(-1); else if (e.key === 'ArrowRight') w.move(1); else if (e.key === 'ArrowUp') this.turn(); else if (e.key === 'ArrowDown') w.down(); else if (e.key === ' ') this.slam(); else if (e.key === 'c') this.keep(); }
  turn() { if (this.w.dead) return; if (this.w.turn()) { this.g.sfx('pick', { vol: .6 }); this.g.buzz('tick'); this.lockAt = 0; } else this.g.sfx('tap', { rate: .7, vol: .4 }); }
  keep() { if (this.w.dead || !this.w.hold()) return; this.g.sfx('swish', { vol: .5, rate: 1.4 }); this.g.buzz('tick'); this.lockAt = 0; this.f = 0; }
  slam() { const w = this.w, y0 = w.y; if (w.dead) return; w.y = w.floor; this.trail = { x: w.x, y0, y1: w.y, s: SHAPES[w.k][w.o], c: HUE[w.k], t: performance.now() }; this.g.fx.shake(3); this.put(); }
  /** Un robot joue à ma place, pour les photos de contrôle. */
  drive(now) { if (now < (this.pn ?? 0)) return; this.pn = now + 480; const w = this.w, s = best(w, w.k, .4, Math.random); if (!s) return; w.o = s.o; w.x = s.x; w.y = -2; this.slam(); }
  get ground() { return !this.w.fits(this.w.x, this.w.y + 1, this.w.o); }
  on(f, d) {
    if (d.dug !== undefined) { const g = this.g, me = d.dug === g.id, x = this.x + this.q * W / 2, y = this.y + this.q * 5; g.fx.text(x, y, me ? 'Étoile déterrée' : g.name(d.dug) + ' a l\'étoile', { size: 24, dur: 1.6, color: COL[me ? 3 : 1] }); if (me) { chord(6, 5, .9); g.buzz('heavy'); for (const id of g.foes()) { const e = g.foeAt(id); g.fx.fly(x, y, e.x, e.y, 3, 5, 16); } } else if (g.live()) { this.w.wait.push({ n: 2, h: Math.random() * W | 0, at: g.t() + 3.2 }); g.sfx('warn'); g.buzz('twice'); } return; }
    if (!d.n || !this.g.live()) return; this.w.wait.push({ n: d.n, h: d.h, at: this.g.t() + 3.2 }); this.g.sfx('warn'); this.g.buzz('twice'); const p = this.g.foeAt(f); this.g.fx.fly(p.x, p.y, this.x - 5, this.y + this.q * (H - 2), STONE, Math.min(6, d.n * 2), 14); }
  put() {
    const g = this.g, w = this.w, q = this.q, now = performance.now(), r = w.lock(); g.sfx('place'); g.buzz('click'); this.lockAt = 0; this.f = 0;
    if (r.full.length) {
      const n = r.n, cx = this.x + q * W / 2, y = this.y + q * r.full[0]; this.gone.push({ y: r.full, rows: r.rows, t: now }); chord(w.combo + n, n + 2, .9); if (n > 1) { g.sfx('boom', { vol: .3 + n * .1 }); g.fx.shake(4 + n * 3); } g.buzz('heavy'); g.gain(PTS[n], cx, y, { size: 26 + n * 5 }); if (w.combo > 1) g.fx.text(cx, y - 40, '×' + w.combo, { size: 26, color: COL[3] });
      for (const [j, y] of r.full.entries()) for (let i = 0; i < W; i += 2) if (r.rows[j][i]) g.fx.burst(this.x + (i + .5) * q, this.y + (y + .5) * q, tint(r.rows[j][i]), 2, 200, q * .25); if (r.wall && r.send) g.fx.text(cx, y + 34, 'Dos au mur', { size: 20, color: COL[1] });
      for (const e of r.gems) { const X = this.x + (e.x + .5) * q, Y = this.y + (e.y + .5) * q; g.fx.ring(X, Y, 80, tint(e.v)); g.sfx(e.v === FIRE ? 'boom' : 'zap', { vol: .6 }); if (e.v === ICE) { w.slow = g.t() + 9; g.fx.text(X, Y - 24, 'Tout doux', { size: 22, color: COL[5] }); } if (e.v === FIRE) g.fx.shake(14); if (e.v === STAR) g.send({ dig: 1 }); }
      if (r.send) { const id = g.foe(); if (id !== null) { g.to(id, { n: r.send, h: Math.random() * W | 0 }); const p = g.foeAt(id); g.fx.fly(cx, y, p.x, p.y, STONE, r.send * 2, 16); } }
    } else { const n = w.rise(g.t()); if (n) { this.lift = n; this.upT = now; g.sfx('hit', { vol: .7, rate: .8 }); g.fx.shake(8); g.buzz('heavy'); } }
    g.score(w.score); if (!w.dead) w.spawn(); this.tell(); if (w.dead) g.out();
  }
  draw(c, dt, t) {
    const g = this.g, w = this.w, q = this.q, now = performance.now(), X = this.x, Y = this.y;
    if (this.pilot && g.live() && !w.dead) this.drive(now); const th = this.th, dark = th.has('noir');
    if (g.live() && !w.dead) {
      flood(w, t, Math.random); if (th.tick(t) === 'secousse') { const n = w.settle(); g.fx.shake(18); g.sfx('crash', { vol: .7 }); g.buzz('fall'); if (n) { g.score(w.score); chord(n, 3, .8); } while (!w.fits(w.x, w.y, w.o) && w.y > -2) w.y--; this.tell(); } w.only = th.has('barres') ? 1 : 0;
      this.f += dt; const s = Math.min(1.1, fallTime(t) * (th.has('vite') ? .45 : 1) * (th.has('doux') || t < w.slow ? 2.4 : 1)); if (this.ground) { this.lockAt ||= now + 480; if (now > this.lockAt) this.put(); } else { this.lockAt = 0; while (this.f > s) { this.f -= s; if (!w.down()) break; } } }
    c.fillStyle = T.panel; rrect(c, X - 5, Y - 5, q * W + 10, q * H + 10, 10); c.fill(); c.fillStyle = T.cell; c.globalAlpha = .55; for (let x = 1; x < W; x++) c.fillRect(X + x * q - .5, Y, 1, q * H); for (let y = 1; y < H; y++) c.fillRect(X, Y + y * q - .5, q * W, 1); c.globalAlpha = 1;
    const e = this.gone.at(-1), k = e ? clamp((now - e.t) / 240, 0, 1) : 1, rise = this.lift ? (1 - ease.out(clamp((now - this.upT) / 200, 0, 1))) * this.lift * q : 0; c.save(); c.beginPath(); c.rect(X - 5, Y - 5, q * W + 10, q * H + 10); c.clip();
    for (let y = 0; y < H; y++) { let off = rise; if (k < 1) off -= e.y.filter(v => v >= y).length * q * (1 - ease.io(k)); for (let x = 0; x < W; x++) if (w.g[y][x]) cube(c, X + x * q, Y + y * q + off, q, w.g[y][x], 1, dark ? .07 : 1); }
    if (w.tall > 9) { c.globalAlpha = w.tall >= WALL ? 1 : .4; c.fillStyle = COL[1]; for (let x = 0; x < W; x++) c.fillRect(X + (x + .2) * q, Y + (H - WALL + 1) * q - 1, q * .6, 2); c.globalAlpha = 1; }
    if (k < 1) e.y.forEach((y, i) => { for (let x = 0; x < W; x++) cube(c, X + x * q, Y + y * q, q, e.rows[i][x], 1 - ease.out(clamp(k * 1.6 - Math.abs(x - 4.5) * .07, 0, 1))); });
    if (this.trail) { const u = (now - this.trail.t) / 170; if (u < 1) { const { x, y0, y1, s, c: col } = this.trail; c.globalAlpha = (1 - u) * .28; c.fillStyle = COL[col]; for (let i = 0; i < s.w; i++) { const l = s.c.filter(a => a[0] === i).map(a => a[1]); if (l.length) c.fillRect(X + (x + i) * q + 2, Y + Math.max(0, y0) * q, q - 4, (y1 + Math.min(...l) - Math.max(0, y0)) * q); } c.globalAlpha = 1; } }
    if (!w.dead) { const s = SHAPES[w.k][w.o], f = w.floor; c.globalAlpha = .28; c.fillStyle = COL[HUE[w.k]]; for (const [a, b] of s.c) if (f + b >= 0) { rrect(c, X + (w.x + a) * q + 1.5, Y + (f + b) * q + 1.5, q - 3, q - 3, q * .17); c.fill(); } c.globalAlpha = 1; const gem = Well.gem(w.e); s.c.forEach(([a, b], i) => { if (w.y + b >= 0) cube(c, X + (w.x + a) * q, Y + (w.y + b) * q, q, i === gem.at ? gem.v : HUE[w.k]); }); }
    c.restore(); const due = w.due; if (due) { const soon = w.wait[0].at - t < 1.2; c.fillStyle = COL[1]; c.globalAlpha = soon && (now / 120 | 0) % 2 ? .5 : 1; const h = Math.min(H, due) * q; rrect(c, X - 12, Y + q * H - h, 5, h, 2.5); c.fill(); c.globalAlpha = 1; }
    // Pièces à venir, et la pièce gardée
    const sx = this.sx, z = 13, mini = (p, y, a = 1) => { const k = p & 7, gem = Well.gem(p >> 3), s = SHAPES[k][0], ox = sx + (58 - s.w * z) / 2, oy = y - s.h * z / 2; s.c.forEach(([i, j], n) => cube(c, ox + i * z, oy + j * z, z, n === gem.at ? gem.v : HUE[k], 1, a)); };
    c.fillStyle = T.panel; rrect(c, sx, Y - 5, 58, q * 8.4 + 5, 10); c.fill(); w.next.slice(0, 3).forEach((k, i) => mini(k, Y + q * (1.4 + i * 2.7), i ? .75 : 1)); c.fillStyle = T.panel; rrect(c, sx, Y + q * 9.4, 58, q * 3.4, 10); c.fill(); w.keep ? mini(w.keep, Y + q * 11.1, w.kept ? .35 : 1) : text(c, 'Garder', sx + 29, Y + q * 11.1, 12, T.sub, { w: 600 });
    g.bar ? th.draw(c, g, t, Y + 6, X / 2 - 4) : th.draw(c, g, t, Math.max(g.area.y - 4, Y - 42), X + q * W / 2);
  }
}
