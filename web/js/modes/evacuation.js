// Évacuation : des blocs de couleur coincés dans une pièce, une porte par couleur. On glisse, on dégage, on fait sortir. Vider une grille cadenasse les blocs d'un autre.
import { T, COL, SLOT, shade, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box, dot, line, tip, along } from '../core/mini.js';

/* ---------- Le plan ----------
 * Une porte : côté (0 haut, 1 droite, 2 bas, 3 gauche), première case, longueur, couleur. */
const SECS = 85, OUT = [[0, -1], [1, 0], [0, 1], [-1, 0]], INKS = [1, 2, 3, 4, 5, 6, 7], CHAIN = 2.6, STREAK = 4, LOCK = 6, CLEAR = 10;
const SHAPES = ['#', '##', '##', '#/#', '#/#', '###', '#/#/#', '##/#.', '##/.#', '#./##', '.#/##', '##/##', '##/##', '###/.#.', '.#./###', '#./##/#.', '.#/##/.#', '####', '#/#/#/#', '###/#..', '#./#./##'].map(s => { const g = s.split('/'), c = []; g.forEach((r, y) => [...r].forEach((v, x) => v === '#' && c.push([x, y]))); return { c, w: g[0].length, h: g.length, n: c.length }; });
/** Un parcours en largeur des places qu'un bloc peut atteindre en glissant, les autres ne bougeant pas. */
const SEEN = new Uint32Array(128); let turn = 0;
function reach(a, W, H, s, from, axis) {
  const l = [], mx = W - s.w, my = H - s.h, o = s.c.map(([u, v]) => v * W + u), n = o.length; turn++;
  const add = (x, y) => { if (x < 0 || y < 0 || x > mx || y > my) return; const k = y * W + x; if (SEEN[k] === turn) return; SEEN[k] = turn; for (let i = 0; i < n; i++) if (a[k + o[i]] >= 0) return; l.push([x, y]); }; for (const [x, y] of from) add(x, y);
  for (let i = 0; i < l.length; i++) { const [x, y] = l[i]; if (axis !== 'h') { add(x, y - 1); add(x, y + 1); } if (axis !== 'v') { add(x + 1, y); add(x - 1, y); } } return l;
}
/** À cette place, le bloc est-il collé à la porte, d'aplomb, sans rien entre elle et lui ? */
function atDoor(a, W, H, s, x, y, d) {
  const [ox, oy] = OUT[d.side]; if (ox ? (ox > 0 ? x + s.w !== W : x !== 0) : oy > 0 ? y + s.h !== H : y !== 0) return false; const u = ox ? y : x, n = ox ? s.h : s.w; if (u < d.at || u + n > d.at + d.len) return false;
  for (const [cx, cy] of s.c) for (let X = x + cx + ox, Y = y + cy + oy; X >= 0 && Y >= 0 && X < W && Y < H; X += ox, Y += oy) if (a[Y * W + X] >= 0 && !s.c.some(([p, q]) => x + p === X && y + q === Y)) return false; return true;
}
const spots = (a, W, H, s, d) => { const l = [], [ox, oy] = OUT[d.side], n = ox ? s.h : s.w; for (let u = d.at; u + n <= d.at + d.len; u++) { const p = ox ? [ox > 0 ? W - s.w : 0, u] : [u, oy > 0 ? H - s.h : 0]; if (atDoor(a, W, H, s, ...p, d)) l.push(p); } return l; };
/** Une pièce toujours soluble : on fait entrer les blocs par leur porte, dans l'ordre inverse des sorties. */
export function room(seed, k) {
  const r = rng(mix(seed, 9400 + k)), W = 5 + (k > 1), H = 6 + (k > 0) + (k > 3), want = Math.min(12, 5 + k), tints = Math.min(6, 3 + (k > 0) + (k > 2) + (k > 4)); let best = null;
  for (let e = 0; e < 5; e++) {
    const a = new Int8Array(W * H).fill(-1), doors = [], l = [], cols = r.shuffle([...INKS]).slice(0, tints), used = [0, 1, 2, 3].map(() => []); let last = r.int(4);
    for (const col of cols) for (let i = 0; i < 40; i++) { const side = (last + 1 + r.int(3)) % 4, len = r() < (k > 1 ? .55 : .3) ? 2 : 3, room = (side % 2 ? H : W) - len, at = r.int(room + 1); if (used[side].some(([p, n]) => at < p + n && p < at + len)) continue; used[side].push([at, len]); doors.push({ side, at, len, col }); last = side; break; }
    for (let i = 0; i < 90 && l.length < want; i++) {
      const d = doors[l.length < doors.length ? l.length : r.int(doors.length)], s = SHAPES[r.int(SHAPES.length)], u = r(), v = r(); if ((OUT[d.side][0] ? s.h : s.w) > d.len || s.n > 4 && k < 1) continue; const axis = k > 0 && u < .22 && s.n < 4 ? d.side % 2 ? 'h' : 'v' : null; let from = spots(a, W, H, s, d); if (!from.length) continue;
      let all = reach(a, W, H, s, from, axis), two = null; if (k > 1 && !axis && s.n > 2 && v < .22) { const o = doors[r.int(doors.length)]; if (o !== d && atDoors(a, W, H, s, all, o)) two = o.col; } if (all.length < 2) continue;
      // Parmi quelques places, celle qui enferme le plus de monde
      let pick = null; for (let j = 0; j < 7; j++) { const [x, y] = all[r.int(all.length)], n = l.length; for (const [p, q] of s.c) a[(y + q) * W + x + p] = n; const shut = l.filter(b => !freed(a, W, H, b, doors)).length, own = atDoor(a, W, H, s, x, y, d) ? 1 : 0, w = shut * 3 - own * 4 + r(); for (const [p, q] of s.c) a[(y + q) * W + x + p] = -1; if (!pick || w > pick.w) pick = { x, y, w }; }
      for (const [p, q] of s.c) a[(pick.y + q) * W + pick.x + p] = l.length; l.push({ i: l.length, x: pick.x, y: pick.y, s, col: two ?? d.col, in: two === null ? null : d.col, axis });
    }
    const hard = l.reduce((n, b) => n + b.s.n, 0) + l.filter(b => !freed(a, W, H, b, doors)).length * 5 + l.length * 3; if (!best || hard > best.hard) best = { W, H, doors, l, hard };
  }
  // Un bloc gelé fond après quelques sorties, jamais plus que ce que la solution en fait avant lui
  const n = best.l.length, o = r(), i = r.int(Math.max(1, n - 3)), m = 1 + r.int(3), g = r.int(n); if (k > 0 && o < .75 && i < n - 1) best.l[i].ice = Math.min(m + (k > 3), n - 1 - i); if (!best.l[g].ice) best.l[g].or = true; best.doors = best.doors.filter(d => best.l.some(b => b.col === d.col || b.in === d.col)); return best;
}
const atDoors = (a, W, H, s, all, d) => all.some(([x, y]) => atDoor(a, W, H, s, x, y, d));
/** Ce bloc peut-il sortir tout de suite, sans toucher aux autres ? */
function freed(a, W, H, b, doors) { const c = a.slice(); for (const [p, q] of b.s.c) c[(b.y + q) * W + b.x + p] = -1; const all = reach(c, W, H, b.s, [[b.x, b.y]], b.axis); return doors.some(d => d.col === b.col && atDoors(c, W, H, b.s, all, d)); }

export class House {
  constructor(seed) { this.seed = seed; this.k = -1; this.score = 0; this.run = 0; this.last = -9; this.owed = 0; this.next(); }
  next() { this.k++; Object.assign(this, this.ahead?.k === this.k ? this.ahead.r : room(this.seed, this.k)); this.ahead = null; this.l.forEach(e => { e.on = true; }); this.gone = 0; if (this.owed) this.lock(this.owed, this.when ?? 0); this.owed = 0; }
  /** La pièce suivante, préparée d'avance : rien ne saccade au moment d'y entrer. */
  ready() { this.ahead ??= { k: this.k + 1, r: room(this.seed, this.k + 1) }; }
  grid(but) { const a = new Int8Array(this.W * this.H).fill(-1); for (const e of this.l) if (e.on && e !== but) for (const [p, q] of e.s.c) a[(e.y + q) * this.W + e.x + p] = e.i; return a; }
  stuck(e, t) { return e.ice > this.gone || e.lock > t; }
  door(e, x = e.x, y = e.y, a = this.grid(e)) { return this.doors.find(d => d.col === e.col && atDoor(a, this.W, this.H, e.s, x, y, d)); }
  /** Il passe la porte. Un bloc double y laisse sa première couleur et reste là. */
  out(e, t) {
    this.run = t - this.last < CHAIN ? this.run + 1 : 1; this.last = t; const two = e.in !== null, gain = (e.s.n + Math.min(5, this.run - 1)) * (e.or && !two ? 3 : 1); if (two) { e.col = e.in; e.in = null; } else { e.on = false; this.gone++; }
    const done = !this.l.some(o => o.on); this.score += gain + (done ? CLEAR : 0); return { gain, two, done, hit: done || this.run % STREAK === 0 };
  }
  /** Des cadenas, pour quelques secondes : sur les blocs qui allaient sortir. */
  lock(n, t) { this.when = t; const a = this.grid(), l = this.l.filter(e => e.on && !this.stuck(e, t)), w = [...l.filter(e => freed(a, this.W, this.H, e, this.doors)), ...l.filter(e => !freed(a, this.W, this.H, e, this.doors))].slice(0, n); for (const e of w) e.lock = t + LOCK; return w; }
  look() { const a = new Array(this.W * this.H).fill(0); for (const e of this.l) if (e.on) for (const [p, q] of e.s.c) a[(e.y + q) * this.W + e.x + p] = e.col; return this.W + ':' + a.join(''); }
}
const peek = (c, m, x, y, s) => { const [w, z] = (m || '5:').split(':'), W = +w, H = Math.max(6, z.length / W), q = s / Math.max(W, H), X = x + (s - W * q) / 2, Y = y + (s - H * q) / 2; box(c, X, Y, W * q, H * q, 4, T.cell); for (let i = 0; i < z.length; i++) if (+z[i]) box(c, X + i % W * q + .4, Y + (i / W | 0) * q + .4, q - .8, q - .8, q * .2, COL[+z[i]]); };

export const evacuation = {
  id: 'evacuation', name: 'Évacuation', cat: 'blocs', secs: SECS, mini: [1, 1], peek, aim: true, trio: true, rule: 'Glisse chaque bloc jusqu\'à la porte de sa couleur.',
  how: 'La même pièce pour tous. Un bloc rapporte ses cases, le doré trois fois plus, et une pièce vidée dix points. Des sorties qui se suivent de près rapportent de plus en plus : prépare le terrain, puis fais tout sortir d\'un coup. Quatre à la suite, ou une pièce vidée, et tu cadenasses deux blocs d\'un autre pendant six secondes. Un bloc à flèches ne glisse que dans un sens, un bloc gelé fond après quelques sorties, un bloc à deux couleurs passe par deux portes.',
  art: Q(2.5, 4, 8.5, 'B', 1.8) + Q(2.5, 12.5, 8.5, 'B', 1.8) + Q(20, 3, 2.6, 'B', 1) + Q(20, 6, 2.6, 'B', 1) + Q(20, 9, 2.6, 'B', 1) + L('M13.2 7.5H17M15.2 5.300L17.400 7.500L15.200 9.700', 'K', 1.700) + Q(13.5, 14.5, 6.5, 'R', 1.6),
  client: g => new Rescue(g),
  bot(b) {
    const s = new House(b.seed); let at = 2.6, said = 0, turn = b.id, think = true; return {
      on(_, d) { if (d.a) { s.lock(d.a, b.t()); at += 1.2; } },
      /** Il réfléchit avant chaque pièce, puis enchaîne dans l'ordre de la solution. */
      tick(t) { if (!b.live()) return; if (t - said > .5) { said = t; b.snap(s.look()); } if (t < at) return; if (think) { think = false; at = t + (2.6 - b.level * 1.7) * (.7 + b.rng() * .6); return; } const e = s.l.filter(o => o.on).at(-1); if (!e) return; if (s.stuck(e, t)) { at = t + .6; return; } const r = s.out(e, t); at = t + (4.2 - b.level * 2.4) * (.6 + b.rng() * .8); const f = b.foes(); if (r.hit && f.length) b.to(f[turn++ % f.length], { a: 2 }); if (r.done) { s.next(); think = true; at += .8; } b.score(s.score); },
    };
  },
  demo: [6.8, (c, t) => {
    const q = 18, X = 14, Y = 14, W = 4, H = 4, doors = [{ side: 1, at: 2, len: 2, col: 1 }, { side: 0, at: 0, len: 2, col: 2 }, { side: 2, at: 1, len: 1, col: 3 }]; walls(c, X, Y, q, W, H, doors); const go = (a, b, from, to) => along(t, [a, ...from], [b, ...to]); c.save(); c.beginPath(); c.rect(X - q * .3, Y - q * .3, W * q + q * .6, H * q + q * .6); c.clip();
    const R = t < 3 ? [0, 2] : go(3, 3.9, [0, 2], [5, 2]), V = t < 2 ? go(.7, 1.4, [2, 1], [2, 0]) : [2, 0], B = t < 4.4 ? [0, 0] : go(4.4, 5.1, [0, 0], [0, -2.6]), y0 = t < 2.4 ? go(1.8, 2.4, [3, 2], [3, 1]) : [3, 1], J = t < 5.4 ? y0 : t < 5.9 ? go(5.4, 5.8, [3, 1], [1, 1]) : go(5.8, 6.3, [1, 1], [1, 5]);
    slab(c, X + V[0] * q, Y + V[1] * q, q, SHAPES[0], 5); slab(c, X + R[0] * q, Y + R[1] * q, q, SHAPES[11], 1); slab(c, X + B[0] * q, Y + B[1] * q, q, SHAPES[1], 2); slab(c, X + J[0] * q, Y + J[1] * q, q, SHAPES[0], 3); c.restore();
    const f = t < 1.6 ? [V, .5, .5] : t < 2.7 ? [J, .5, .5] : t < 3.6 ? [R, 1, 1] : t < 4.9 ? [B, 1, .5] : t < 6.1 ? [J, .5, .5] : null; if (f) tip(c, X + (f[0][0] + f[1]) * q, Y + (f[0][1] + f[2]) * q, 1);
  }],
};

/* ---------- Dessin ---------- */
/** Un signe par couleur, le même sur le bloc et sur sa porte. */
function mark(c, col, x, y, r, ink) {
  c.fillStyle = ink; if (col === 2) return dot(c, x, y, r, ink); if (col === 5) { c.lineWidth = r * .62; c.strokeStyle = ink; c.beginPath(); c.arc(x, y, r * .72, 0, 7); c.stroke(); return; } if (col === 4) { box(c, x - r * 1.05, y - r * .36, r * 2.1, r * .72, r * .15, ink); box(c, x - r * .36, y - r * 1.05, r * .72, r * 2.1, r * .15, ink); return; } c.beginPath(); const n = [0, 3, 0, 4, 0, 0, 4, 6][col], a0 = col === 3 ? Math.PI / 4 : -Math.PI / 2; for (let i = 0; i < n; i++) { const z = r * (col === 6 && i % 2 ? .62 : 1.18), a = a0 + i * Math.PI * 2 / n; c.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); } c.fill();
}
const skin = (c, x, y, q, s, col, ins) => { c.fillStyle = col; const r = Math.max(.5, q * .2 - ins * .4), has = (u, v) => s.c.some(([a, b]) => a === u && b === v); c.beginPath(); for (const [u, v] of s.c) { const X = x + u * q + ins, Y = y + v * q + ins, z = q - ins * 2, e = has(u + 1, v), d = has(u, v + 1); c.roundRect(X, Y, z, z, r); if (e) c.rect(X + z - r, Y, ins * 2 + r * 2, z); if (d) c.rect(X, Y + z - r, z, ins * 2 + r * 2); if (e && d && has(u + 1, v + 1)) c.rect(X + z - r, Y + z - r, ins * 2 + r * 2, ins * 2 + r * 2); } c.fill('nonzero'); };
/** La case la plus au cœur d'une forme : là où vont le signe et le nombre. */
const heart = s => { const x = (s.w - 1) / 2, y = (s.h - 1) / 2; if (s.c.length === s.w * s.h) return [x + .5, y + .5]; const l = [...s.c].sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y) || b[1] - a[1])[0]; return [l[0] + .5, l[1] + .5]; };
/** Un bloc d'un seul tenant. */
export function slab(c, x, y, q, s, col, { two = null, or = false, axis = null, k = 1, lift = 0 } = {}) {
  if (k <= 0) return; const [hx, hy] = heart(s); c.save(); if (k !== 1) { const X = x + s.w * q / 2, Y = y + s.h * q / 2; c.translate(X, Y); c.scale(k, k); c.translate(-X, -Y); } if (lift) skin(c, x, y + q * .13 * lift, q, s, 'rgba(0,0,0,.22)', q * .02); const f = COL[col]; skin(c, x, y + q * .035, q, s, shade(f, -.26), q * .035); skin(c, x, y - q * .035, q, s, f, q * .035);
  if (two !== null) { skin(c, x, y - q * .02, q, s, shade(COL[two], -.26), q * .2); skin(c, x, y - q * .045, q, s, COL[two], q * .2); }
  const top = two ?? col, X = x + hx * q, Y = y + (hy - .035) * q; if (or) { c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = q * .05; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 10; i++) { const z = q * (i % 2 ? .13 : .27), a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(X + Math.cos(a) * z, Y + Math.sin(a) * z); } c.closePath(); c.fill(); c.stroke(); }
  else if (axis) { const h = axis === 'h', n = Math.max(.3, (h ? s.w : s.h) / 2 - .24) * q, w = q * .14, cx = h ? x + s.w * q / 2 : X, cy = h ? Y : y + s.h * q / 2 - q * .035, at = (u, v) => h ? [cx + u, cy + v] : [cx + v, cy + u], ink = '#fff'; line(c, ink, q * .08, at(-n, 0), at(n, 0)); for (const d of [-1, 1]) line(c, ink, q * .08, at(d * (n - w), -w), at(d * n, 0), at(d * (n - w), w)); }
  else mark(c, top, X, Y, q * .15, shade(COL[top], -.3)); c.restore();
}
/** Le sol, les murs et les portes. */
export function walls(c, x, y, q, W, H, doors, pulse = null) {
  const m = q * .3, D = T.dark; box(c, x - m, y - m, W * q + m * 2, H * q + m * 2, q * .28, D ? '#4A515D' : '#B9BFC9'); box(c, x, y, W * q, H * q, q * .1, D ? '#1C2026' : '#EEF0F3'); for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) box(c, x + u * q + q * .04, y + v * q + q * .04, q * .92, q * .92, q * .14, T.cell);
  for (const d of doors) { const h = d.side % 2 === 0, n = d.len * q, z = pulse?.(d) ?? 0, w = m + z, X = h ? x + d.at * q : d.side === 1 ? x + W * q : x - w, Y = h ? d.side === 2 ? y + H * q : y - w : y + d.at * q; box(c, X + (h ? q * .05 : 0), Y + (h ? 0 : q * .05), h ? n - q * .1 : w, h ? w : n - q * .1, q * .07, COL[d.col]); for (let i = 0; i < d.len; i++) mark(c, d.col, X + (h ? (i + .5) * q : w / 2), Y + (h ? w / 2 : (i + .5) * q), m * .27, shade(COL[d.col], -.34)); }
}

/* ---------- La partie ---------- */
class Rescue {
  constructor(g) { this.g = g; this.s = new House(g.seed); this.away = []; this.born = performance.now(); this.door = new Map(); g.snap?.(this.s.look()); }
  layout() { const A = this.g.area, { W, H } = this.s; this.q = Math.min((A.w - 26) / (W + .6), (A.h - 40) / (H + .6), 78); this.w = W * this.q; this.h = H * this.q; this.x = (A.x ?? 0) + (A.w - this.w) / 2; this.y = A.y + (A.h - 26 - this.h) / 2; this.drop(); }
  /** Le bloc sous le doigt : le bord d'un voisin compte aussi, un petit bloc se rate vite. */
  under(p) { const x = (p.x - this.x) / this.q, y = (p.y - this.y) / this.q; let best = null, top = .35; for (const e of this.s.l) { if (!e.on) continue; for (const [u, v] of e.s.c) { const d = Math.hypot(Math.max(0, Math.abs(x - e.x - u - .5) - .5), Math.max(0, Math.abs(y - e.y - v - .5) - .5)); if (d < top) { top = d; best = e; } } } return best; }
  down(p) {
    if (this.d || this.done) return; const e = this.under(p), g = this.g; if (!e) return; if (this.s.stuck(e, g.t())) { e.no = performance.now(); g.sfx('tap', { rate: .6, vol: .6 }); g.buzz('twice'); return; }
    this.d = { id: p.id, e, fx: e.x, fy: e.y, ox: p.x / this.q - e.x, oy: p.y / this.q - e.y, a: this.s.grid(e), t: performance.now() }; g.sfx('pick', { vol: .5 }); g.buzz('tick');
  }
  /** Rien d'autre à cette place, même entre deux cases ? */
  clear(e, a, x, y) { const { W, H } = this.s, m = .05; for (const [u, v] of e.s.c) { const x0 = Math.floor(x + u + m), x1 = Math.floor(x + u + 1 - m), y0 = Math.floor(y + v + m), y1 = Math.floor(y + v + 1 - m); for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) if (X < 0 || Y < 0 || X >= W || Y >= H || a[Y * W + X] >= 0) return false; } return true; }
  move(p) {
    const d = this.d; if (!d || d.id !== p.id) return; const { e, a } = d, tx = e.axis === 'v' ? d.fx : p.x / this.q - d.ox, ty = e.axis === 'h' ? d.fy : p.y / this.q - d.oy, S = .1, cx = Math.round(d.fx), cy = Math.round(d.fy);
    for (let i = 0; i < 160; i++) {
      const dx = clamp(tx - d.fx, -S, S), dy = clamp(ty - d.fy, -S, S), wide = Math.abs(tx - d.fx) > Math.abs(ty - d.fy); let go = false; const slide = (h, v) => { if (Math.abs(v) < .004) return; const X = h ? d.fx + v : d.fx, Y = h ? d.fy : d.fy + v; if (this.clear(e, a, X, Y)) { d.fx = X; d.fy = Y; go = true; return; }
        // Presque en face du passage : il s'y glisse tout seul
        if (h !== wide) return; const o = h ? d.fy : d.fx, r = Math.round(o), k = clamp(r - o, -S, S); if (Math.abs(k) > .004 && Math.abs(r - o) < .42 && this.clear(e, a, h ? d.fx + Math.sign(v) * .1 : r, h ? r : d.fy + Math.sign(v) * .1)) { if (h) d.fy += k; else d.fx += k; go = true; } else { const z = h ? Math.round(d.fx) : Math.round(d.fy), w = z - (h ? d.fx : d.fy); if (Math.sign(w) === Math.sign(v) && Math.abs(w) < S && Math.abs(w) > .004 && this.clear(e, a, h ? z : d.fx, h ? d.fy : z)) { if (h) d.fx = z; else d.fy = z; go = true; } } };
      if (wide) { slide(true, dx); slide(false, dy); } else { slide(false, dy); slide(true, dx); } if (this.leave(tx, ty)) return; if (!go) break;
    } if (Math.round(d.fx) !== cx || Math.round(d.fy) !== cy) this.g.buzz('tick');
  }
  /** Collé à sa porte et poussé dehors : il sort. */
  leave(tx, ty) { const d = this.d, x = Math.round(d.fx), y = Math.round(d.fy); if (Math.abs(d.fx - x) > .3 || Math.abs(d.fy - y) > .3) return false; const o = this.s.door(d.e, x, y, d.a); if (!o) return false; const [ox, oy] = OUT[o.side]; if ((tx - x) * ox + (ty - y) * oy < .2) return false; d.e.x = x; d.e.y = y; this.go(d.e, o); return true; }
  up(p) { if (this.d?.id === p.id) { this.move(p); this.drop(); } } cancel() { this.drop(); }
  drop() { const d = this.d; if (!d) return; this.d = null; const { e } = d; let x = Math.round(d.fx), y = Math.round(d.fy); if (!this.clear(e, d.a, x, y)) { x = e.x; y = e.y; } const was = e.x !== x || e.y !== y; e.from = [d.fx, d.fy, performance.now()]; e.x = x; e.y = y; const o = this.s.door(e, x, y, d.a); if (o && this.g.live()) return this.go(e, o); if (was) { this.g.sfx('tick', { vol: .5, rate: .8 }); this.g.snap(this.s.look()); } }
  go(e, o) {
    const g = this.g, s = this.s, n = performance.now(), t = g.t(), col = e.col, d = this.d; this.d = null; const from = d ? [d.fx, d.fy] : [e.x, e.y], r = s.out(e, t), [ox, oy] = OUT[o.side], X = this.x + (e.x + e.s.w / 2 + ox * e.s.w / 2) * this.q, Y = this.y + (e.y + e.s.h / 2 + oy * e.s.h / 2) * this.q; this.door.set(o, n);
    if (r.two) { e.pop = n; g.sfx('slice', { vol: .7 }); } else this.away.push({ e: { ...e, col }, from, o, t: n }); g.score(s.score); g.gain(r.gain, X - ox * 24, Y - oy * 24, { size: 24 + Math.min(14, r.gain * 2), color: e.or && !r.two ? COL[3] : undefined }); g.fx.burst(X, Y, col, 8 + e.s.n * 3, 260, this.q * .13); g.note(Math.min(16, s.run * 2), { vol: .8 }); if (!r.two) g.sfx('swish', { vol: .55, rate: .9 + s.run * .06 }); g.buzz(s.run > 2 ? 'heavy' : 'click');
    if (r.hit) { const id = g.foe(); if (id !== null) { g.to(id, { a: 2 }); const p = g.foeAt(id); g.fx.fly(X, Y, p.x, p.y, SLOT[g.id], 5, 15); g.sfx('pass', { vol: .6 }); this.sent = n; } } if (r.done) { this.done = n; g.gain(CLEAR, this.x + this.w / 2, this.y + this.h / 2, { size: 46 }); chord(4, 5, .9); g.buzz('heavy'); } g.snap(s.look());
  }
  /** Des cadenas arrivent. */
  on(f, d) { if (!d.a) return; const g = this.g, s = this.s; if (this.done) { s.owed = d.a; return; } const l = s.lock(d.a, g.t()), p = g.foeAt(f); if (this.d && l.includes(this.d.e)) this.drop(); for (const e of l) { const [u, v] = heart(e.s); g.fx.fly(p.x, p.y, this.x + (e.x + u) * this.q, this.y + (e.y + v) * this.q, SLOT[f], 4, 14); e.shut = performance.now(); } g.sfx('warn', { vol: .5 }); g.sfx('drop', { vol: .7, when: .15 }); g.buzz('twice'); }
  /** Le robot des photos de contrôle. */
  drive(n) { if (n < (this.pn ?? 0) || this.done) return; this.pn = n + 1500; const e = this.s.l.filter(o => o.on).at(-1), a = this.s.grid(e); if (this.s.stuck(e, this.g.t())) return; const l = reach(a, this.s.W, this.s.H, e.s, [[e.x, e.y]], e.axis); for (const [x, y] of l) { const o = this.s.door(e, x, y, a); if (o) { e.x = x; e.y = y; this.go(e, o); return; } } }
  draw(c, dt, t) {
    const n = performance.now(), g = this.g, s = this.s, d0 = this.d; if (this.pilot && g.live()) this.drive(n); if (!d0 && !this.done && n - this.born > 900) s.ready(); if (this.done && n - this.done > 800) { this.done = 0; this.away = []; this.door.clear(); s.when = g.t(); s.next(); this.born = n; this.layout(); g.sfx('join', { vol: .5 }); g.snap(s.look()); }
    const { q, x, y } = this, d = this.d; walls(c, x, y, q, s.W, s.H, s.doors, o => { const k = clamp((n - (this.door.get(o) ?? -1e4)) / 260, 0, 1); return Math.sin(k * Math.PI) * q * .16 + (d && d.e.col === o.col ? q * (.07 + Math.sin(n / 110) * .05) : 0); });
    c.save(); c.beginPath(); c.rect(x - q * .3, y - q * .3, this.w + q * .6, this.h + q * .6); c.clip(); this.away = this.away.filter(o => { const k = (n - o.t) / 230; if (k >= 1) return false; const [ox, oy] = OUT[o.o.side], z = k * k * (ox ? o.e.s.w : o.e.s.h) * 1.15; slab(c, x + (lerp(o.from[0], o.e.x, Math.min(1, k * 4)) + ox * z) * q, y + (lerp(o.from[1], o.e.y, Math.min(1, k * 4)) + oy * z) * q, q, o.e.s, o.e.col, { or: o.e.or, axis: o.e.axis }); return true; }); c.restore();
    for (const e of s.l) if (e.on && e !== d?.e) this.one(c, e, n, t); if (d) slab(c, x + d.fx * q, y + d.fy * q - q * .04, q, d.e.s, d.e.col, { two: d.e.in, or: d.e.or, axis: d.e.axis, lift: ease.out(clamp((n - d.t) / 90, 0, 1)) });
    // La série : elle retombe si on traîne
    const left = clamp(1 - (t - s.last) / CHAIN, 0, 1), k = left > 0 ? s.run % STREAK : 0, w = 17, Y = y + this.h + q * .3 + 15, X = x + this.w / 2 - (STREAK - 1) * w / 2, full = n - (this.sent ?? -1e4) < 480; for (let i = 0; i < STREAK; i++) dot(c, X + i * w, Y, full ? 6.4 : i < k ? 5.6 : 4.4, full || i < k ? COL[SLOT[g.id]] : T.line); if (k && left < 1) box(c, X - 6, Y + 11, ((STREAK - 1) * w + 12) * left, 4, 2, COL[SLOT[g.id]]);
  }
  one(c, e, n, t) {
    const { q, s } = this, k = ease.back(clamp((n - this.born - e.i * 35) / 260, 0, 1)); if (k <= 0) return; let X = e.x, Y = e.y; if (e.from) { const u = ease.out(clamp((n - e.from[2]) / 110, 0, 1)); X = lerp(e.from[0], X, u); Y = lerp(e.from[1], Y, u); if (u >= 1) e.from = null; } const no = clamp(1 - (n - (e.no ?? -1e4)) / 280, 0, 1), px = this.x + X * q + Math.sin(no * 24) * no * q * .08, py = this.y + Y * q, pop = 1 + Math.sin(clamp((n - (e.pop ?? -1e4)) / 260, 0, 1) * Math.PI) * .1, [hx, hy] = heart(e.s); slab(c, px, py, q, e.s, e.col, { two: e.in, or: e.or, axis: e.axis, k: k * pop });
    const ice = (e.ice ?? 0) - s.gone; if (ice > 0) { c.globalAlpha = .8 * k; skin(c, px, py - q * .035, q, e.s, T.dark ? '#9CC7DA' : '#CDE9F4', q * .035); c.globalAlpha = 1; text(c, String(ice), px + hx * q, py + (hy - .02) * q, q * .52, '#1F4E63', { w: 800 }); e.cold = ice; } else if (e.cold) { e.cold = 0; e.pop = n; this.g.fx.burst(px + hx * q, py + hy * q, 5, 16, 260, q * .13); this.g.sfx('slice', { vol: .5, rate: 1.4 }); }
    const u = (e.lock ?? 0) - Math.max(0, t); if (u > 0 && t > 0) { const z = q * .34 * ease.back(clamp((n - (e.shut ?? 0)) / 240, 0, 1)), a = px + hx * q, b = py + (hy - .03) * q; dot(c, a, b, z * 1.22, T.ink); c.strokeStyle = COL[1]; c.lineWidth = q * .07; c.lineCap = 'round'; c.beginPath(); c.arc(a, b, z * 1.05, -Math.PI / 2, -Math.PI / 2 + 6.283 * u / LOCK); c.stroke(); c.strokeStyle = T.bg; c.lineWidth = z * .2; c.beginPath(); c.arc(a, b - z * .16, z * .3, Math.PI, 0); c.stroke(); box(c, a - z * .45, b - z * .14, z * .9, z * .64, z * .14, T.bg); }
  }
}
