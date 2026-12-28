import { Play, Stand, stand, booth, rng, mix, clamp, T, COL, SLOT, text, box, dot, rrect } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { o as O, q as Q, l as L } from '../core/art.js';

/* ---------- Billard ----------
 * Chacun sa table, la même pour tous. On tire en arrière, on lâche, on vide les poches, et la bombe passe d'une table à l'autre. */
const H = 168, M = 7, X0 = M, X1 = 100 - M, Y0 = M, Y1 = H - M, R = 3.5, HOLE = 5.7, DRAG = 27, TOPV = 250, PULL = 46, FUSE = 18, TURN = 13, hyp = Math.hypot;
const POCKETS = [[X0 + .6, Y0 + .6], [X1 - .6, Y0 + .6], [X0 - 1.6, H / 2], [X1 + 1.6, H / 2], [X0 + .6, Y1 - .6], [X1 - .6, Y1 - .6]], TONE = [1, 2, 7, 5, 6, 4, 1, 2, 7, 5];
/** Les tables : leur nom, et ce qui gêne dessus (deux bouts, une épaisseur, et la relance). */
const TABLES = {
  libre: ['Table libre', () => []], glace: ['Table glacée', () => []], tailles: ['Petites et grosses', () => []], rond: ['En rond', () => []],
  champi: ['Les tremplins', d => [[-1, .3], [1, .3], [0, .52]].map(([s, y]) => [50 + s * d.range(18, 24), H * y, 50 + s * d.range(18, 24), H * y, 5, 1]).map(o => (o[2] = o[0], o))],
  mur: ['Les murs', d => { const s = d() < .5 ? 1 : -1; return [[50 - s * 26, H * .3, 50 - s * 4, H * .3, 2.4, 0], [50 + s * 4, H * .5, 50 + s * 26, H * .5, 2.4, 0]]; }],
};
/** Le point d'un obstacle le plus proche. */
const nearest = ([x0, y0, x1, y1], x, y) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, k = l ? clamp(((x - x0) * dx + (y - y0) * dy) / l, 0, 1) : 0; return [x0 + dx * k, y0 + dy * k]; };
class Pool extends Play {
  constructor(seed) {
    super(seed, 8800); this.sd = seed; this.H = H; this.rack = 0; const d = rng(mix(seed, 871)), bag = []; this.kinds = ['libre']; while (this.kinds.length < 20) { if (!bag.length) bag.push(...d.shuffle(Object.keys(TABLES).slice(this.kinds.length < 2 ? 1 : 0))); this.kinds.push(bag.pop()); }
    this.holes = []; for (let i = 0; i < 60; i++) { let k; do k = d.int(6); while (k === this.holes.at(-1)); this.holes.push(k); } this.lucky = 0; this.luckT = TURN; this.set(); this.aim = null; this.run = 0; this.shot = 0; this.sunk = [];
  }
  get hole() { return this.holes[this.lucky % 60]; }
  /** Une table neuve : éparse, en triangle ou en rond, avec une bille en or dès la deuxième. */
  set() {
    const n = [4, 4, 5, 6][Math.min(3, this.rack)], d = rng(mix(this.sd, 900 + this.rack)), kind = this.kind = this.kinds[this.rack % 20], l = this.l = [], or = this.rack ? 1 + d.int(n) : 0; this.wall = TABLES[kind][1](d); this.ice = kind === 'glace'; if (this.rack++) this.ev.push(['say', TABLES[kind][0], 50, H * .62]);
    this.cue = { x: 50, y: H * .76, vx: 0, vy: 0, cue: true, r: R, z: 0 }; l.push(this.cue); let k = 0; const put = (x, y) => { ++k; l.push({ x, y, vx: 0, vy: 0, c: k === or ? 3 : TONE[(k - 1) % 10], n: k, or: k === or, r: kind === 'tailles' ? (k % 2 ? 2.7 : 4.5) : R, z: 0 }); };
    if (kind === 'rond') for (let i = 0; i < n; i++) put(50 + Math.cos(i / n * 6.283 + d() * .1) * 17, H * .36 + Math.sin(i / n * 6.283) * 17); else if (kind === 'libre' && this.rack > 1 || kind === 'glace') for (let a = 0; k < n; a++) for (let b = 0; b <= a && k < n; b++) put(50 + (b - a / 2) * R * 2.06, H * .4 - a * R * 1.8);
    else for (let i = 0; k < n && i < 600; i++) { const x = d.range(X0 + 9, X1 - 9), y = d.range(Y0 + 9, H * .64); if (this.room(x, y, i < 300 ? 5 : 1)) put(x, y); }
  }
  /** Une place vide, loin des billes, des trous et des obstacles. */
  room(x, y, gap = 1, skip = null) { return this.l.every(b => b === skip || hyp(b.x - x, b.y - y) > R + b.r + gap) && POCKETS.every(p => hyp(p[0] - x, p[1] - y) > 15) && this.wall.every(w => { const [X, Y] = nearest(w, x, y); return hyp(X - x, Y - y) > w[4] + R + 1.5; }); }
  spot(y0, y1, skip) { for (let i = 0; i < 80; i++) { const x = this.rb.range(18, 82), y = this.rb.range(y0, y1); if (this.room(x, y, 1, skip)) return [x, y]; } return [50, (y0 + y1) / 2]; }
  get still() { return this.l.includes(this.cue) && this.cue.vx === 0 && this.cue.vy === 0 && this.l.every(b => hyp(b.vx, b.vy) < 9); }
  /** Une bombe arrive d'une autre table : elle repart si on la rentre à temps. */
  recv() { if (this.l.filter(b => b.bomb).length > 1) return; const [x, y] = this.spot(H * .2, H * .6); this.l.push({ x, y, vx: 0, vy: 0, c: 9, bomb: this.t + FUSE, r: R, z: 0 }); this.ev.push(['say', 'Une bombe !', 50, H * .3, 1], ['ring', 1, x, y, 60]); }
  down(x, y, id) { if (this.hold !== undefined) return; this.hold = id; this.from = [x, y]; this.aim = null; } move(x, y, id) { if (id !== this.hold || !this.from) return; const dx = this.from[0] - x, dy = this.from[1] - y, d = hyp(dx, dy); this.aim = d < 4 ? null : { a: Math.atan2(dy, dx), p: clamp((d - 4) / PULL, .06, 1) }; }
  up(x, y, id, off) { if (id !== this.hold && id !== -1) return; const e = this.aim; this.hold = undefined; this.aim = null; this.from = null; if (e && !off) this.fire(e); }
  fire({ a, p }) { if (!this.still) { this.next = { a, p }; return; } this.next = null; if (this.live && !this.got) this.run = 0; const v = TOPV * (.12 + p * .88); this.cue.vx = Math.cos(a) * v; this.cue.vy = Math.sin(a) * v; this.shot++; this.got = 0; this.live = true; this.ev.push(['sfx', 'hit', { vol: .35 + p * .5, rate: 1.5 }, p > .7 ? 'heavy' : 'click']); }
  step(dt) {
    const t = this.t += dt; for (const b of this.l) b.z = Math.min(1, b.z + dt * 4); for (const s of this.sunk) s.t += dt; this.sunk = this.sunk.filter(s => s.t < .35); if (t > this.luckT) { this.luckT = t + TURN; this.lucky++; }
    if (this.back && t > this.back) { this.back = 0; const [x, y] = this.room(50, H * .76) ? [50, H * .76] : this.spot(H * .6, H * .85); Object.assign(this.cue, { x, y, vx: 0, vy: 0, z: 0 }); this.l.unshift(this.cue); } for (const b of [...this.l]) if (b.bomb && t > b.bomb) this.boom(b);
    if (!this.live) return; for (let k = 0; k < 3; k++) this.move1(dt / 3); if (this.back) return; if (!this.l.some(b => !b.cue && !b.bomb)) return this.clear();
    if (this.l.every(b => b.vx === 0 && b.vy === 0)) { this.live = false; if (!this.got) this.run = 0; } if (this.next && this.still) this.fire(this.next);
  }
  /** Table vidée : cinq points, une bombe chez un autre, et la table suivante. */
  clear() { this.live = false; this.next = null; this.add(5, 50, H / 2); this.ev.push(['sfx', 'done', { vol: .8 }, 'heavy'], ['ring', 3, 50, H / 2, 130], ['send', 1]); for (const b of this.l) if (b.bomb) this.ev.push(['send', 1]); this.set(); }
  boom(o) { this.l.splice(this.l.indexOf(o), 1); this.live = true; this.add(-3, clamp(o.x, 14, 86), o.y); for (const b of this.l) { const d = hyp(b.x - o.x, b.y - o.y) || 1, v = 230 * Math.max(0, 1 - d / 75); b.vx += (b.x - o.x) / d * v; b.vy += (b.y - o.y) / d * v; } this.ev.push(['burst', 1, o.x, o.y, 26, 420, 11], ['ring', 1, o.x, o.y, 150], ['sfx', 'boom', { vol: .8 }, 'fall'], ['shake', 12]); }
  /** Une bille tombe : la série, l'or, le trou doré et la bombe. */
  pot(b, i) {
    const p = POCKETS[i], x = clamp(p[0], 14, 86), y = clamp(p[1], 16, H - 16), gold = i === this.hole; this.l.splice(this.l.indexOf(b), 1); this.sunk.push({ x: b.x, y: b.y, X: p[0], Y: p[1], c: b.c, n: b.n, or: b.or, r: b.r, cue: b.cue, bomb: b.bomb, t: 0 }); b.vx = b.vy = 0;
    if (b.cue) { this.back = this.t + .7; this.run = 0; this.got = 0; this.add(-1, 50, H * .6); this.ev.push(['sfx', 'bad', { vol: .7 }, 'twice']); return; } this.run++; this.got = 1; this.add((b.bomb ? 3 : b.or ? 5 : 1) + Math.min(4, this.run - 1) + (gold ? 3 : 0), x, y); this.ev.push(['note', 3 + this.run * 2, .8], ['ring', gold ? 3 : b.c, p[0], p[1], gold ? 70 : 34], ['sfx', 'drop', { vol: .6 }, 'click']);
    if (gold) { this.lucky++; this.luckT = this.t + TURN; this.ev.push(['burst', 3, p[0], p[1], 14, 300, 9]); } if (gold || b.bomb) this.ev.push(['send', 1]);
  }
  move1(dt) {
    const l = this.l, ice = this.ice ? .4 : 1; for (const b of l) { const v = hyp(b.vx, b.vy); if (!v) continue; const k = Math.max(0, v - (DRAG + v * .42) * ice * dt) / v; b.vx *= k; b.vy *= k; if (v * k < 1.6) { b.vx = b.vy = 0; continue; } b.x += b.vx * dt; b.y += b.vy * dt; }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), s = a.r + b.r; if (d >= s || !d) continue; const x = dx / d, y = dy / d, q = (s - d) / 2 + .001, m = a.r * a.r, n = b.r * b.r; a.x -= x * q; a.y -= y * q; b.x += x * q; b.y += y * q; const v = (a.vx - b.vx) * x + (a.vy - b.vy) * y; if (v <= 0) continue; const J = v * 1.95 / (m + n); a.vx -= J * n * x; a.vy -= J * n * y; b.vx += J * m * x; b.vy += J * m * y; this.ev.push(['choc', v]); }
    for (const b of [...l]) {
      const i = POCKETS.findIndex(p => hyp(b.x - p[0], b.y - p[1]) < HOLE); if (i >= 0) { this.pot(b, i); continue; }
      for (const w of this.wall) { const [X, Y] = nearest(w, b.x, b.y), dx = b.x - X, dy = b.y - Y, d = hyp(dx, dy) || .01, s = w[4] + b.r; if (d >= s) continue; const x = dx / d, y = dy / d, v = b.vx * x + b.vy * y; b.x = X + x * s; b.y = Y + y * s; if (v >= 0) continue; const J = w[5] ? Math.max(-v * 1.85, -v + 55) : -v * 1.78; b.vx += J * x; b.vy += J * y; if (w[5]) { w.hit = this.t; this.ev.push(['sfx', 'pop', { vol: .5, rate: 1.4 }, 'tick']); } else if (v < -18) this.ev.push(['bande', -v]); }
      const m = POCKETS.some(p => hyp(b.x - p[0], b.y - p[1]) < HOLE + 2.6); if (m) { b.x = clamp(b.x, X0 - 3, X1 + 3); b.y = clamp(b.y, Y0 - 3, Y1 + 3); continue; } for (const [k, lo, hi, v] of [['x', X0 + b.r, X1 - b.r, 'vx'], ['y', Y0 + b.r, Y1 - b.r, 'vy']]) if (b[k] < lo && b[v] < 0 || b[k] > hi && b[v] > 0) { b[k] = clamp(b[k], lo, hi); const u = Math.abs(b[v]); b[v] *= -.78; if (u > 18) this.ev.push(['bande', u]); }
    }
  }
  /** Ce que touche la blanche dans cette direction : { x, y, b } au moment du contact, ou la bande. */
  ray(a) {
    const c = this.cue, X = Math.cos(a), Y = Math.sin(a); let top = 1e9, hit = null; for (const b of this.l) { if (b === c) continue; const dx = b.x - c.x, dy = b.y - c.y, k = dx * X + dy * Y, q = dx * dx + dy * dy - k * k, s = (c.r + b.r) ** 2; if (k <= 0 || q >= s) continue; const d = k - Math.sqrt(s - q); if (d < top) { top = d; hit = b; } }
    const e = Math.min(X > 0 ? (X1 - R - c.x) / X : X < 0 ? (X0 + R - c.x) / X : 1e9, Y > 0 ? (Y1 - R - c.y) / Y : Y < 0 ? (Y0 + R - c.y) / Y : 1e9); if (e < top) { top = Math.max(0, e); hit = null; } if (this.wall.length) for (let d = 0; d < top; d += .6) if (this.wall.some(w => { const [x, y] = nearest(w, c.x + X * d, c.y + Y * d); return hyp(x - c.x - X * d, y - c.y - Y * d) < w[4] + R; })) { top = d; hit = null; } return { x: c.x + X * top, y: c.y + Y * top, b: hit, d: top };
  }
  free(x, y, X, Y, skip) { const dx = X - x, dy = Y - y, d2 = dx * dx + dy * dy; if (this.wall.length) for (let k = 0; k <= 1; k += .06) if (this.wall.some(w => { const [a, b] = nearest(w, x + dx * k, y + dy * k); return hyp(a - x - dx * k, b - y - dy * k) < w[4] + R; })) return false; return this.l.every(b => { if (skip.includes(b)) return true; const k = clamp(((b.x - x) * dx + (b.y - y) * dy) / d2, 0, 1); return hyp(b.x - x - dx * k, b.y - y - dy * k) > R + b.r + .1; }); }
  /** Le robot cherche la bille la plus facile, tenté par la bombe, l'or et le trou doré, puis vise plus ou moins juste. */
  auto(dt) {
    if (!this.still) { this.mind = null; return; } this.mind ??= this.t + .5 + (1 - this.lv) * 1.5 + this.rb() * .5; if (this.t < this.mind) { if (this.plan) this.aim = { a: this.plan.a + (this.mind - this.t) * .25, p: this.plan.p * clamp(1.4 - (this.mind - this.t) * 2, .1, 1) }; return; }
    if (!this.plan) { let top = -1e9; const c = this.cue; for (const b of this.l) { if (b === c) continue; for (const [i, p] of POCKETS.entries()) { const e = Math.atan2(p[1] - b.y, p[0] - b.x), s = R + b.r, gx = b.x - Math.cos(e) * s, gy = b.y - Math.sin(e) * s, a = Math.atan2(gy - c.y, gx - c.x), cut = Math.abs(Math.atan2(Math.sin(e - a), Math.cos(e - a))), d = hyp(gx - c.x, gy - c.y), f = hyp(p[0] - b.x, p[1] - b.y); if (cut > 1.25 || !this.free(c.x, c.y, gx, gy, [c, b]) || !this.free(b.x, b.y, p[0], p[1], [c, b])) continue; const v = -cut * 60 - d * .3 - f * .5 - (i === 2 || i === 3 ? Math.abs(Math.sin(e)) * 40 : 0) + (i === this.hole ? 25 : 0) + (b.bomb ? 30 : b.or ? 15 : 0); if (v > top) { top = v; this.plan = { a, p: clamp((d * .5 + f) / 170 / Math.max(.4, Math.cos(cut)) + .16, .2, 1) * (this.ice ? .7 : 1) }; } } }
      if (!this.plan) { const b = this.l[1 + this.rb.int(Math.max(1, this.l.length - 1))] ?? c; this.plan = { a: Math.atan2(b.y - c.y, b.x - c.x) + (this.rb() - .5) * .3, p: .75 }; } this.plan.a += (this.rb() + this.rb() - 1) * (.012 + (1 - this.lv) * .075); this.mind = this.t + .45; return; }
    const e = this.plan; this.plan = null; this.mind = null; this.aim = null; this.fire(e);
  }
  look() { const p = POCKETS[this.hole], l = [clamp(p[0], 5, 95), clamp(p[1], 5, H - 5), 7, 3]; for (const w of this.wall) l.push((w[0] + w[2]) / 2, w[1], 6, 8); for (const b of this.l) l.push(b.x, b.y, b.r + 1, b.cue ? 0 : b.c); return l; }
}
class Baize extends Stand {
  ev(e) { const g = this.g, n = performance.now(); if (n - (this.last ?? 0) < 28) return; this.last = n; if (e[0] === 'choc') { g.sfx('tap', { vol: clamp(e[1] / 170, .1, .85), rate: 1.7 + Math.random() * .15 }); if (e[1] > 60) g.buzz('tick'); } else if (e[0] === 'bande') g.sfx('drop', { vol: clamp(e[1] / 400, .06, .3), rate: 1.2 }); }
  ball(c, b, k = 1) {
    const r = b.r * k; if (b.bomb) { const u = b.bomb - this.s.t, hot = u < 5; dot(c, b.x, b.y, r + .5, hot && u % .4 < .2 ? COL[1] : '#16181D'); if (hot) { c.strokeStyle = COL[1]; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y, r + 2.2 + Math.sin(this.s.t * 14) * .6, 0, 7); c.stroke(); } text(c, String(Math.max(0, Math.ceil(u))), b.x, b.y + .3, r * 1.25, '#fff', { w: 800 }); return; }
    dot(c, b.x, b.y, r, b.cue ? '#FFFFFF' : COL[b.c]); if (b.or) { dot(c, b.x, b.y, r * .62, shade(COL[3], .35)); text(c, '5', b.x, b.y + .2, r * 1.05, '#16181D', { w: 800 }); } else if (!b.cue) { dot(c, b.x, b.y, r * .56, '#FFFFFF'); text(c, String(b.n), b.x, b.y + .15, r * .84, '#16181D', { w: 800 }); } else dot(c, b.x, b.y, r * .3, COL[1]); c.globalAlpha *= .5; dot(c, b.x - r * .38, b.y - r * .42, r * .2, '#FFFFFF'); c.globalAlpha = 1;
  }
  world(c, s, t) {
    const D = T.dark, wood = D ? '#3A3F49' : '#565D6A', felt = s.ice ? (D ? '#2E4B58' : '#DCF0F6') : D ? '#23364F' : '#C3D3EA', edge = s.ice ? (D ? '#203742' : '#B4D8E4') : D ? '#1A2A3F' : '#A9BDDB'; c.fillStyle = wood; c.fillRect(0, 0, 100, H); rrect(c, X0 - 1.6, Y0 - 1.6, X1 - X0 + 3.2, Y1 - Y0 + 3.2, 3); c.fillStyle = edge; c.fill(); rrect(c, X0, Y0, X1 - X0, Y1 - Y0, 2); c.fillStyle = felt; c.fill(); for (const y of [H * .27, H * .5 - 22, H * .5 + 22, H * .73]) for (const x of [2.5, 97.5]) dot(c, x, y, .8, '#FFFFFF66');
    if (s.ice) { c.strokeStyle = '#FFFFFF55'; c.lineWidth = 1; c.lineCap = 'round'; for (const [x, y, l] of [[20, 40, 16], [62, 28, 20], [30, 96, 22], [66, 118, 14], [24, 136, 12]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l * .5); c.stroke(); } }
    c.fillStyle = edge; c.fillRect(X0, H * .76 - .3, X1 - X0, .6); for (const [i, [x, y]] of POCKETS.entries()) { const on = i === s.hole, left = s.luckT - s.t; if (on && (left > 2.5 || left % .4 > .14)) dot(c, x, y, HOLE + 2.4 + Math.sin(s.t * 5) * .5, COL[3]); dot(c, x, y, HOLE + (on ? .2 : .9), on ? shade(COL[3], -.3) : D ? '#15181E' : '#3B414C'); dot(c, x, y + .4, HOLE - (on ? .6 : 0), '#0E1014'); if (on) text(c, '+3', x < 50 ? x + 13.5 : x - 13.5, clamp(y, 13, H - 13), 7.5, D ? COL[3] : shade(COL[3], -.5), { w: 800 }); }
    for (const w of s.wall) { const [x0, y0, x1, y1, r, k] = w, u = k ? clamp(1 - (s.t - (w.hit ?? -9)) / .2, 0, 1) : 0; if (k) { dot(c, x0, y0 + 1.2, r + u, shade(COL[4], -.3)); dot(c, x0, y0, r + u * 1.4, COL[4]); dot(c, x0, y0, r * .5, '#fff'); } else { box(c, x0 - r, y0 - r + 1.4, x1 - x0 + r * 2, r * 2, r, shade(COL[8], -.3)); box(c, x0 - r, y0 - r, x1 - x0 + r * 2, r * 2, r, COL[8]); } }
    for (const q of s.sunk) { const k = 1 - q.t / .35; c.globalAlpha = k; this.ball(c, { ...q, x: q.X + (q.x - q.X) * k, y: q.Y + (q.y - q.Y) * k }, .55 + k * .45); c.globalAlpha = 1; }
    const e = s.aim; if (e && s.l.includes(s.cue)) { const q = s.cue, h = s.ray(e.a), ok = s.still, X = Math.cos(e.a), Y = Math.sin(e.a), back = R + 2.5 + e.p * 17, ink = D ? '#FFFFFF' : '#16181D'; c.save(); c.globalAlpha = ok ? .85 : .3; c.strokeStyle = ink; c.lineWidth = .75; c.lineCap = 'round'; c.setLineDash([.1, 2.4]); c.beginPath(); c.moveTo(q.x + X * (R + 1), q.y + Y * (R + 1)); c.lineTo(h.x, h.y); c.stroke(); c.setLineDash([]); c.lineWidth = .6; c.beginPath(); c.arc(h.x, h.y, R - .3, 0, 7); c.stroke(); if (h.b) { const a = Math.atan2(h.b.y - h.y, h.b.x - h.x), r = h.b.r; c.lineWidth = 1; c.strokeStyle = h.b.bomb ? ink : COL[h.b.c]; c.beginPath(); c.moveTo(h.b.x + Math.cos(a) * (r + .6), h.b.y + Math.sin(a) * (r + .6)); c.lineTo(h.b.x + Math.cos(a) * (r + 11), h.b.y + Math.sin(a) * (r + 11)); c.stroke(); } c.restore();
      c.save(); c.globalAlpha = ok ? 1 : .4; c.translate(q.x, q.y); c.rotate(e.a); c.globalAlpha *= .2; box(c, -back - 62, 1.6, 62, 2.6, 1.2, '#16181D'); c.globalAlpha = ok ? 1 : .4; box(c, -back - 62, -1.3, 62, 2.6, 1.2, '#B9783F'); box(c, -back - 62, -1.3, 24, 2.6, 1.2, COL[SLOT[this.g.id]]); box(c, -back - 3, -1, 3, 2, .6, '#FFFFFF'); c.restore(); }
    for (const b of s.l) { c.globalAlpha = .2; dot(c, b.x + .9, b.y + 1.5, b.r * b.z, '#0E1014'); c.globalAlpha = 1; } for (const b of s.l) this.ball(c, b, b.z);
    if (e) { const w = 40 * e.p; box(c, 30, H - 4.700, 40, 2, 1, '#FFFFFF33'); box(c, 30, H - 4.700, w, 2, 1, COL[e.p > .8 ? 1 : 3]); }
    if (!this.demo && !s.shot && !e && t < 6) { const k = (t * .8) % 1, x = 50, y = H * .76 + 7 + k * 22; c.globalAlpha = 1 - k; dot(c, x, y, 3.4, D ? '#FFFFFF' : '#16181D'); c.globalAlpha = 1; }
  }
}
export const billard = stand({
  id: 'billard', name: 'Billard', secs: 80, trio: true, aim: true, rule: 'Tire en arrière, puis lâche. Rentre les billes, et renvoie la bombe.',
  how: 'Glisse n\'importe où sur l\'écran, dans le sens opposé au tir : plus loin, plus fort. Des billes rentrées coup sur coup valent de plus en plus, et la bille en or vaut cinq points. Le trou doré en donne trois de plus et envoie une bombe sur la table d\'un autre, comme une table vidée, qui rapporte aussi cinq points. Une bombe chez toi ? Rentre-la avant la fin du compte, elle repart ailleurs ; sinon elle souffle tout et te coûte trois points. Chaque table est différente : glacée, à tremplins, à murs, en rond. La blanche dans un trou coûte un point.',
  art: O(9, 14, 6.4, 'Y') + O(9, 14, 3, 'K') + O(17.500, 6.500, 4.4, 'R') + L('M15.500 21.500L22 15', 'K', 2.6), demo: booth(Pool, Baize, { seed: 9, from: .4, secs: 9, top: 40, zoom: .92, left: -4 }),
}, Pool, Baize);
export { Pool };
