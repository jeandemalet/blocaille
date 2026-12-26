// En voiture : une foule de voyageurs, un bus d'une couleur, cinq places sur le banc. Qui faire sortir d'abord ?
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { eyes, line } from '../core/mini.js';
import { q as Q, o as O, p as P } from '../core/art.js';

const W = 7, Q0 = 12.6, X0 = 50 - W * Q0 / 2, Y0 = 60, SEATS = 3, BENCH = 5, BAG = 9, DOOR = [50, 37], RUN = 105, HUES = [1, 2, 3, 5, 6, 7], at = i => [X0 + (i % W + .5) * Q0, Y0 + ((i / W | 0) + .5) * Q0], bench = k => [50 + (k - 2) * 13.4, 49.5];
class Bus extends Play {
  constructor(seed) { super(seed, 7649); this.H = 150; this.no = -1; this.go = []; this.away = []; this.think = 1.4; this.fast = -9; this.fresh(); }
  /** Une foule tirée au sort, coloriée à l'envers : on la vide une fois, et les bus suivent cet ordre-là. */
  fresh() {
    const { r } = this, n = ++this.no, h = Math.min(7, 4 + n), k = Math.min(6, 3 + Math.ceil(n * .7)); let ok = false; for (let q = 0; q < 60 && !ok; q++) {
      const cells = Array.from({ length: W * h }, (_, i) => i), walls = new Set(r.shuffle([...cells]).slice(0, r.int(3) + n * 2)); let free = cells.filter(i => !walls.has(i)); while (free.length % SEATS) { const i = r.pick(free); free = free.filter(e => e !== i); if (r() < .6) walls.add(i); } this.h = h; this.walls = walls; this.g = Array(W * h).fill(0); for (const i of free) this.g[i] = -1; const order = [];
      while (order.length < free.length) { const l = free.filter(i => this.g[i] && this.path(i)); if (!l.length) break; const i = r.pick(l); this.g[i] = 0; order.push(i); } if (order.length < free.length) continue;
      const hues = r.shuffle([...HUES]).slice(0, k), line = []; for (let j = 0; j < free.length / SEATS; j++) { let c; do c = r.pick(hues); while (c === line.at(-1) && hues.length > 1); line.push(c); } const seq = line.flatMap(c => [c, c, c]); for (let i = 0; i < seq.length; i++) if (r() < .3 + n * .04) { const j = Math.min(seq.length - 1, i + 1 + r.int(4)); [seq[i], seq[j]] = [seq[j], seq[i]]; } order.forEach((i, j) => { this.g[i] = seq[j]; });
      const wait = []; let b = 0, seat = 0; ok = true; const board = () => { for (let i = 0; i < wait.length && b < line.length;) if (wait[i] === line[b]) { wait.splice(i, 1); if (++seat === SEATS) { seat = 0; b++; } i = 0; } else i++; }; for (const c of seq) { wait.push(c); board(); if (wait.length > BENCH - 1) { ok = false; break; } } if (ok) { this.order = order; this.line = line; }
    }
    this.b = 0; this.seat = 0; this.bench = Array(BENCH).fill(null); this.cars = this.line.map(c => ({ c, in: 0, out: 0 })); this.from = this.t; this.head = 0; this.over = 0; this.came = this.t;
  }
  /** Le chemin d'une case jusqu'à la sortie, en haut, par les cases vides. */
  path(i) { const w = W, h = this.h, prev = new Map([[i, -1]]), q = [i]; for (let n = 0; n < q.length; n++) { const e = q[n]; if (e < w) { const p = []; for (let k = e; k !== -1; k = prev.get(k)) p.unshift(k); return p; } for (const f of [e - w, e % w ? e - 1 : -1, e % w < w - 1 ? e + 1 : -1, e + w]) if (f >= 0 && f < w * h && !prev.has(f) && !this.g[f] && !this.walls.has(f)) { prev.set(f, e); q.push(f); } } return null; }
  recv() { const k = this.bench.lastIndexOf(null); if (k < 0 || this.over || this.bench.filter(e => e?.c === BAG).length > 1) return; this.bench[k] = { c: BAG, till: this.t + 9 }; this.ev.push(['say', 'Une valise', 50, 57]); }
  down(x, y) { const X = Math.floor((x - X0) / Q0), Y = Math.floor((y - Y0) / Q0); if (X < 0 || X >= W || Y < 0 || Y >= this.h) return; const i = Y * W + X; if (this.g[i] > 0) this.tap(i); }
  walk(c, pts, to) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); this.go.push({ c, pts, L, d: 0, to }); }
  tap(i) {
    if (this.over || this.jam) return; const p = this.path(i), c = this.g[i]; if (!p) { this.no_ = [i, this.t]; this.ev.push(['sfx', 'bad', { vol: .4 }, 'tick']); return; } const pts = p.map(at); this.ev.push(['sfx', 'pick', { vol: .5, rate: 1.2 }, 'click']); this.g[i] = 0; pts.push([pts.at(-1)[0], Y0 - 3]);
    if (this.line[this.b] === c) { this.board(c, pts); return; } const k = this.bench.indexOf(null); if (k < 0) { this.g[i] = c; this.jam = this.t + .35; return; } this.bench[k] = { c }; this.walk(c, [...pts, bench(k)], k); if (!this.bench.includes(null) && !this.bench.some(e => e.c === BAG) && !this.left().some(e => this.g[e] === this.line[this.b] && this.path(e))) this.jam = this.t + 1;
  }
  left() { return this.g.flatMap((c, i) => c > 0 ? [i] : []); }
  board(c, pts) { this.walk(c, [...pts, DOOR], 100 + this.b); this.add(1, pts[0][0], pts[0][1] - 4); if (++this.seat < SEATS) return; this.seat = 0; this.b++; if (this.t - this.fast < 3) { this.quick = (this.quick ?? 0) + 1; if (this.quick % 2 === 0) this.ev.push(['send', 1]); } this.fast = this.t; this.combo++; this.add(3, 50, 30); for (let k = 0; k < BENCH && this.b < this.line.length; k++) { const e = this.bench[k]; if (e && e.c === this.line[this.b]) { this.bench[k] = null; const n = this.b; this.board(e.c, [bench(k)]); if (this.b !== n) break; } } }
  step(dt) {
    const t = this.t += dt; for (const e of this.go) { e.d += RUN * dt; if (e.d < e.L) continue; if (e.to < 100) { e.dead = true; const b = this.bench[e.to]; if (b) b.sit = t; continue; } const n = e.to - 100, car = this.cars[n]; if (n !== this.head || t < this.came + .3 || !car) continue; e.dead = true; car.in++; car.hop = t; this.ev.push(['note', 2 + car.in * 2 + Math.min(6, this.combo), .6]); if (car.in === SEATS) { car.out = t + .16; } } this.go = this.go.filter(e => !e.dead);
    const car = this.cars[this.head]; if (car?.out && t > car.out) { this.away.push({ c: car.c, t }); this.ev.push(['sfx', 'swish', { vol: .45, rate: 1.2 }, 'heavy']); this.head++; this.came = t; if (this.head === this.cars.length) { this.over = t + .7; this.add(8, 50, 90); this.ev.push(['say', 'Tout le monde est parti', 50, 100], ['sfx', 'done', { vol: .6 }]); } } this.away = this.away.filter(e => t - e.t < .6); for (let k = 0; k < BENCH; k++) if (this.bench[k]?.c === BAG && t > this.bench[k].till) this.bench[k] = null;
    if (this.over && t > this.over) this.fresh(); if (this.jam && t > this.jam) { this.jam = 0; this.add(-5, 50, 49); this.hurt(1.4); this.ev.push(['say', 'Plus de place sur le banc', 50, 57]); this.no--; this.go = []; this.fresh(); }
  }
  auto() { const { t, lv, rb } = this; if (t < this.think || this.over || this.jam || t < this.from + .5) return; this.think = t + lerp(1.15, .43, lv) * (.7 + rb() * .6); const l = this.left(), want = this.line[this.b], can = l.filter(i => this.path(i)); if (!can.length) return; const hit = can.find(i => this.g[i] === want), room = this.bench.filter(e => !e).length; const i = hit !== undefined && rb() < .5 + lv * .5 ? hit : room > 1 && rb() < (1 - lv) * .3 ? rb.pick(can) : this.order.find(i => this.g[i] > 0 && can.includes(i)); if (i !== undefined) this.tap(i); }
  look() { return [...this.g.flatMap((c, i) => c > 0 ? [...at(i), 5.4, c] : []), ...this.bench.flatMap((e, k) => [...bench(k), 4, e && e.c !== BAG ? e.c : 0]), 50, 22, 14, this.cars[this.head]?.c ?? 0]; }
}
class BusView extends Stand {
  bus(c, x, y, k, seats, s = 1, hop = 0) {
    const col = COL[k], dark = T.dark; c.save(); c.translate(x, y); c.scale(s, s * (1 + hop * .06)); c.fillStyle = dark ? '#0B0D10' : '#C3C9D3'; c.beginPath(); c.ellipse(0, 12.4, 23, 2, 0, 0, 7); c.fill(); for (const w of [-13, 13]) { dot(c, w, 10.4, 3.7, '#16181D'); dot(c, w, 10.4, 1.6, '#C3C9D3'); } box(c, -23, -11, 46, 21, 4.4, shade(col, -.3)); box(c, -23, -12, 46, 19.4, 4.4, col); box(c, -20.4, -8.6, 36, 9.6, 2.4, dark ? '#20252D' : '#EEF2F6'); box(c, 17.6, -8.6, 4, 12.6, 1.6, dark ? '#20252D' : '#EEF2F6'); dot(c, 21.6, 6, 1.1, COL[3]); for (let i = 0; i < SEATS; i++) { const X = -14.4 + i * 12; if (i < seats) { this.bl(c, X - 4, -7.4, 8, k); eyes(c, X, -3.8, 1.5, .6, 0); } else { c.globalAlpha = .22; box(c, X - 3.4, -5.4, 6.8, 6.2, 1.4, dark ? '#fff' : '#16181D'); c.globalAlpha = 1; } } box(c, -20.4, 1, 36, .9, .4, shade(col, -.2)); c.restore();
  }
  /** Un voyageur : son bloc et deux yeux, ouverts quand il peut sortir. */
  man(c, x, y, k, s, awake, t, i = 0, dx = 0) { const hop = awake === 2 ? Math.abs(Math.sin(t * 15 + i)) * 1.8 : 0; c.save(); if (hop) { c.globalAlpha = .16; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y + s * .5, s * .4, s * .12, 0, 0, 7); c.fill(); c.globalAlpha = 1; } this.bl(c, x - s / 2, y - s / 2 - hop, s, k); if (!awake) { c.globalAlpha = T.dark ? .34 : .4; box(c, x - s / 2, y - s / 2, s, s, s * .16, T.panel); c.globalAlpha = 1; } eyes(c, x, y - s * .06 - hop, s * .18, dx, awake ? -.7 : .4, !awake || (t + i * 1.7) % 4.1 < .12); c.restore(); }
  bag(c, x, y) { line(c, '#16181D', 1, [x - 1.8, y - 3.4], [x - 1.8, y - 5.4], [x + 1.8, y - 5.4], [x + 1.8, y - 3.4]); box(c, x - 4.6, y - 3.6, 9.2, 8, 1.6, '#7A5B3A'); box(c, x - 4.6, y - 3.6, 9.2, 7, 1.6, '#A9794A'); for (const d of [-2.6, 1.6]) box(c, x + d, y - 3.6, 1, 7, .2, '#7A5B3A'); }
  world(c, s, t) {
    const dark = T.dark, n = s.t; void t; box(c, -2, 33, 104, 7.4, 0, dark ? '#15181D' : '#C9CFD8'); for (let i = 0; i < 9; i++) box(c, i * 12 + 2, 36.2, 6, .9, .4, dark ? '#4B5464' : '#fff'); const u = ease.out(clamp((n - s.came) / .32, 0, 1));
    for (let i = Math.min(s.cars.length - 1, s.head + 3); i >= s.head; i--) { const car = s.cars[i], q = i - s.head + 1 - u, S = q < 1 ? lerp(1, .5, q) : .5, x = q < 1 ? lerp(50, 14, q) : 14 - (q - 1) * 25; this.bus(c, x, 34 - 12.4 * S, car.c, car.in, S, i === s.head ? clamp(1 - (n - (car.hop ?? -9)) / .16, 0, 1) : 0); } for (const e of s.away) { const q = (n - e.t) / .6; this.bus(c, 50 + q * q * 110 + q * 10, 21.6, e.c, SEATS); }
    const left = s.cars.length - s.head; if (left > 0) text(c, String(left), 93, 22, 7.5, T.sub, { w: 800 });
    for (let k = 0; k < BENCH; k++) { const [x, y] = bench(k), e = s.bench[k], hot = s.jam && Math.sin(n * 34) > 0; box(c, x - 6, y - 5.4, 12, 12, 2.6, hot ? COL[1] : dark ? '#282E38' : '#DDE1E8'); if (!e) continue; if (e.c === BAG) this.bag(c, x, y + .6); else if (!s.go.some(g => g.to === k)) this.man(c, x, y + .4, e.c, 9, 1, n, k); }
    const rise = ease.out(clamp((n - s.from) / .4, 0, 1)); for (let i = 0; i < W * s.h; i++) { const [x, y] = at(i); if (s.walls.has(i)) { c.globalAlpha = rise; box(c, x - 5.6, y - 4.8, 11.2, 11, 2, dark ? '#0E1014' : '#8D96A5'); box(c, x - 5.6, y - 5.8, 11.2, 10.4, 2, dark ? '#3A4250' : '#B9C0CC'); c.globalAlpha = 1; } else box(c, x - 5.9, y - 5.9, 11.8, 11.8, 2, dark ? '#1F242B' : '#EEF1F5'); }
    for (let i = 0; i < W * s.h; i++) { const k = s.g[i]; if (!(k > 0)) continue; const [x, y] = at(i), late = clamp((n - s.from) * 2.6 - (i / W | 0) * .16, 0, 1), no = s.no_?.[0] === i ? clamp(1 - (n - s.no_[1]) / .3, 0, 1) : 0; this.man(c, x + Math.sin(no * 26) * no * 2, y, k, 10.8 * ease.back(late), !!s.path(i), n, i); }
    for (const e of s.go) { let d = Math.min(e.d, e.L), i = 1; for (; i < e.pts.length - 1; i++) { const l = Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); if (d <= l) break; d -= l; } const a = e.pts[i - 1], b = e.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = clamp(d / l, 0, 1); this.man(c, lerp(a[0], b[0], q), lerp(a[1], b[1], q), e.c, 9.6, e.d < e.L ? 2 : 1, n, 0, Math.sign(b[0] - a[0])); }
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 7 && !this.s.score) text(c, 'Touche les voyageurs de la couleur du bus', g.W / 2, this.F.y + this.u * 5.6, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const bus = stand({
  id: 'bus', name: 'En voiture', secs: 90, cat: 'tete', trio: true, rule: 'Fais monter les voyageurs dans le bus de leur couleur.',
  how: 'On ne peut sortir que si le chemin est libre jusqu\'en haut. Le bon voyageur monte tout de suite ; les autres attendent sur le banc, qui n\'a que cinq places. Trois voyageurs et le bus part : trois points de plus. Une place vidée en rapporte huit. Des bus remplis coup sur coup posent une valise sur le banc d\'un autre. Banc plein : on recommence, avec cinq points de moins.',
  art: P('M3.5 4H20.5A2.5 2.5 0 0 1 23 6.5V17.5H1V6.5A2.5 2.5 0 0 1 3.5 4Z', 'B') + Q(3.5, 6.5, 5, 'W', 1) + Q(9.5, 6.5, 5, 'W', 1) + Q(15.5, 6.5, 5, 'W', 1) + O(7, 16.5, 2.8, 'K') + O(17, 16.5, 2.8, 'K') + O(7, 16.5, 1.1, 'W') + O(17, 16.5, 1.1, 'W'), demo: booth(Bus, BusView, { seed: 8, from: 6, secs: 8, top: 8, zoom: 1, left: 0 }),
}, Bus, BusView);
export { Bus };
