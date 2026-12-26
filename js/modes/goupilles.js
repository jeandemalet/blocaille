// Les goupilles : on tire, tout tombe. Les billes vont au seau, la lave et les bombes ailleurs. L'ordre fait tout.
import { chord } from '../core/audio.js';
import { o as O, l as L } from '../core/art.js';
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, text, box, dot } from '../core/stand.js';
import { shade, onColor } from '../core/theme.js';
import { line } from '../core/mini.js';

const H = 152, BALL = 0, GREY = 1, BOMB = 2, LAVA = 3, WATER = 4, RAD = [2.15, 2.15, 3.5, 1.75, 1.75], TH = 1.2, BK = 16, BY = H - 22, BB = H - 5, BLAST = 13;
/** Une machine : des étages fermés par des goupilles, dans une ou deux colonnes, et l'ordre qui sauve tout. */
const level = (seed, n) => {
  const r = rng(mix(seed, 5200 + n * 11)), pins = [], segs = [], cols = [], stuff = [], holes = [], sol = [], late = [];
  const seg = (ax, ay, bx, by, h = TH) => segs.push({ ax, ay, bx, by, h }), pin = (ax, ay, bx, by, ox, oy, k) => { pins.push({ i: pins.length, ax, ay, bx, by, h: 1, ox, oy, k, on: true }); return pins.length - 1; };
  /** Le contenu d'une colonne : ce qui gêne a toujours sa sortie, ou de l'eau juste au-dessus. */
  const mix2 = (k, need, bad) => { const l = Array.from({ length: k }, () => ({ k: GREY })); const free = r.shuffle([...l.keys()]); if (need) l[free.pop()].k = BALL; for (let i = 0; i < bad && free.length; i++) { const j = free.pop(), up = free.indexOf(j - 1); if (up >= 0 && r() < .55) { free.splice(up, 1); l[j].k = LAVA; l[j - 1].k = WATER; } else { l[j].k = r() < .5 ? LAVA : BOMB; l[j].out = true; } } for (const e of l) if (e.k < 2 && n > 2 && r() < .34) e.out = true; return l; };
  /** Les quatre premières machines apprennent les règles, et changent quand même d'une partie à l'autre. */
  const plan = n < 4 && r() < .55 ? [[[{ k: BALL }, { k: BOMB, out: true }, { k: GREY }], [{ k: BALL }, { k: LAVA, out: true }]][r.int(2)], mix2(3, true, 1), mix2(3 + r.int(2), true, 1), mix2(4, true, 1)].slice(n, n + 1) : [[[{ k: BALL }, { k: GREY }]], [[{ k: BALL }, { k: BOMB, out: true }, { k: GREY }]], [[{ k: BALL }], [{ k: LAVA, out: true }, { k: GREY }]], [[{ k: BALL }, { k: WATER }, { k: LAVA }, { k: GREY }]]][n] ?? (r() < .5 ? [mix2(4 + (n > 6 && r() < .6 ? 1 : 0), true, 1 + (r() < .35 + n * .06 ? 1 : 0))] : (() => { const a = mix2(2 + r.int(2), true, 1), b = mix2(2 + r.int(2), false, 1 + (n > 6 && r() < .5 ? 1 : 0)); return r() < .5 ? [a, b] : [b, a]; })()), two = plan.length > 1, y0 = two ? H - 45 : H - 40, ch = two ? 20.5 : 21;
  plan.forEach((list, ci) => {
    const x0 = two ? [13, 59][ci] : 28, x1 = two ? [41, 87][ci] : 72, w = x1 - x0, s = w * .17, top = y0 - list.length * ch, mine = [], inner = two ? (ci ? -1 : 1) : 0; const gaps = { [-1]: [], 1: [] };
    list.forEach((e, i) => {
      const low = e.out && two ? -inner : r() < .5 ? -1 : 1, y = top + (i + 1) * ch - s / 2 - 1, yl = y + s / 2, yh = y - s / 2, X = v => v < 0 ? x0 : x1, f = pin(low < 0 ? x1 : x0, yh, low < 0 ? x0 : x1, yl, -low, 0, 'sol'); e.floor = f; e.low = low; pins[f].mid = two && low !== inner;
      if (e.out) { const o = pin(X(low) + low * TH, yl - 11, X(low) + low * TH, yl - .4, 0, -1, 'porte'); e.exit = o; pins[o].side = low; gaps[low].push([yl - 11, yl + 1]); holes.push({ x: X(low), y0: yl - 11, y1: yl, side: low }); }
      const R = RAD[e.k], c = [two ? 12 : 15, two ? 11 : 14, two ? 2 : 3, two ? 9 : 12, two ? 17 : 20][e.k], m = Math.floor((w - 2) / (2 * R + .3)); for (let j = 0; j < c; j++) { const x = x0 + 1 + R + (j % m) * (2 * R + .3) + (j / m | 0) % 2 * .5, yy = lerp(yh, yl, low < 0 ? (x1 - x) / w : (x - x0) / w); stuff.push({ k: e.k, x: Math.min(x1 - R, x), y: yy - 1.4 - R - (j / m | 0) * (2 * R + .1), vx: 0, vy: 0, z: 0, px: 0, py: 0 }); }
      if (e.k === WATER) sol.push(f); else if (e.k > 1 && e.out) sol.push(e.exit, f); else if (e.k !== LAVA) mine.push(f); else mine.push(f);
    });
    for (const d of [-1, 1]) { const x = (d < 0 ? x0 : x1) + d * TH; let y = top - 1; for (const [a, b] of gaps[d]) { seg(x, y, x, a - TH); y = b + TH; } seg(x, y, x, y0); } seg(x0, top - 1 - TH, x1, top - 1 - TH); cols.push({ x0, x1, top, bot: y0 }); late.push(...mine);
  });
  if (two) { seg(41, y0, 59, y0); seg(13 - TH, y0, 38 - TH, y0 + 15); seg(87 + TH, y0, 62 + TH, y0 + 15); late.push(pin(38, y0 + 15.500, 62, y0 + 15.500, 1, 0, 'sol')); seg(38 - TH, y0 + 15, 41 - TH, y0 + 20); seg(62 + TH, y0 + 15, 59 + TH, y0 + 20); } else { seg(28 - TH, y0, 41 - TH, y0 + 11); seg(72 + TH, y0, 59 + TH, y0 + 11); seg(41 - TH, y0 + 11, 41 - TH, y0 + 14); seg(59 + TH, y0 + 11, 59 + TH, y0 + 14); }
  for (const d of [-1, 1]) seg(50 + d * (BK + TH), BY, 50 + d * (BK + TH), BB); seg(50 - BK, BB + TH, 50 + BK, BB + TH);
  return { n, two, y0, cols, pins, segs, holes, stuff, sol: [...new Set([...sol, ...late])], all: stuff.filter(e => e.k < 2).length };
};
const near = (s, x, y) => { const dx = s.bx - s.ax, dy = s.by - s.ay, u = clamp(((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return [s.ax + dx * u, s.ay + dy * u]; };
/** L'anneau d'une goupille. */
const ring = p => p.k === 'porte' ? [p.ax + p.side * 2.2, p.ay - 5.500] : p.ox < 0 ? [Math.min(p.ax, p.bx) - (p.mid ? 5 : 6.200), p.ox * (p.ax < p.bx ? 1 : -1) < 0 ? p.ay : p.by] : [Math.max(p.ax, p.bx) + (p.mid ? 5 : 6.200), p.ax > p.bx ? p.ay : p.by];

class Works extends Play {
  constructor(seed) { super(seed, 41); this.seed = seed; this.H = H; this.n = 0; this.tries = 0; this.next = 1; this.load(); }
  load() { const l = this.l = level(this.seed, this.n); this.b = l.stuff; this.got = 0; this.done = 0; this.pulled = 0; this.todo = l.sol.slice(); this.quiet = true; for (let i = 0; i < 240; i++) this.move1(1 / 60); this.quiet = false; for (const o of this.b) o.vx = o.vy = 0; this.since = this.t; this.ev.push(['neuf']); }
  /** Tout est posé ? */
  get calm() { return !this.b.some(o => !o.in && o.z < 22 && o.y < BY); }
  pull(p) { if (this.done || !p?.on) return; p.on = false; p.t = this.t; this.pulled++; this.last = this.t; for (const o of this.b) if (!o.in) o.z = 0; this.ev.push(['tire', p]); }
  down(x, y) { let best = null, top = 8.500; for (const p of this.l.pins) { if (!p.on) continue; const [qx, qy] = near(p, x, y), [rx, ry] = ring(p), d = Math.min(Math.hypot(x - qx, y - qy) + (p.k === 'sol' ? .8 : 0), Math.hypot(x - rx, y - ry) - 2); if (d < top) { top = d; best = p; } } if (best) this.pull(best); }
  auto() { if (this.done || this.t < this.next || !this.calm && this.t - Math.max(this.last ?? 0, this.since) < 4.500) return; if (!this.wait) { this.wait = this.t + lerp(3.4, .55, this.lv) * (.6 + this.rb() * .8) + (this.pulled ? 0 : lerp(3, .7, this.lv)); return; } if (this.t < this.wait) return; this.wait = 0; const left = this.l.pins.filter(p => p.on); if (!left.length) return; if (this.rb() < (1 - this.lv) * .17) return this.pull(this.rb.pick(left)); while (this.todo.length) { const p = this.l.pins[this.todo.shift()]; if (p.on) return this.pull(p); } this.pull(left[0]); }
  step(dt) {
    this.t += dt; if (this.done) { this.move1(dt); if (this.t - this.done > 1.25) { if (this.win || ++this.tries > 2) { this.n++; this.tries = 0; } this.load(); } return; } this.move1(dt);
    const live = this.b.some(o => o.k === BALL && !o.in), stuck = this.l.pins.every(p => !p.on) && this.t - this.last > 4; if ((!live || stuck) && (this.idle ??= this.t) < this.t - .55) { this.idle = undefined; const v = this.got; this.win = v >= this.l.all * .6; this.done = this.t; const sum = v + (v === this.l.all ? 5 : 0) + Math.max(0, Math.round(16 + this.l.pins.length - (this.t - this.since))); if (this.win) this.score += sum; this.ev.push(['fini', sum, this.win, v === this.l.all]); } else if (live && !stuck) this.idle = undefined;
  }
  boom(o) { if (o.dead) return; o.dead = true; for (const p of this.b) { if (p.dead) continue; const d = Math.hypot(p.x - o.x, p.y - o.y); if (d < BLAST) { if (p.k === BOMB) this.boom(p); else if (p.k !== WATER) this.kill(p); } else if (d < BLAST * 2) { p.vx += (p.x - o.x) / d * 60; p.vy += (p.y - o.y) / d * 60; p.z = 0; } } this.ev.push(['boom', o.x, o.y]); }
  kill(p) { if (p.dead) return; p.dead = true; if (p.in) { this.got--; } if (p.k < 2) this.ev.push(['brule', p]); }
  touch(p, q) {
    if (p.dead || q.dead || this.quiet) return; if (p.k > q.k) [p, q] = [q, p]; if (p.k === BALL && q.k === GREY) { q.k = BALL; q.lit = this.t; this.ev.push(['reveil', q]); } else if (q.k === BOMB && p.k < 2) this.boom(q); else if (q.k === LAVA && p.k < 2) { this.kill(p); q.dead = true; } else if (q.k === LAVA && p.k === BOMB) this.boom(p); else if (p.k === LAVA && q.k === WATER) { p.dead = q.dead = true; this.ev.push(['vapeur', p]); }
  }
  move1(dt) {
    const b = this.b, l = this.l; for (const o of b) { if (o.z > 40) continue; o.vy += 150 * dt; const q = Math.exp(-dt * .6), v = Math.hypot(o.vx *= q, o.vy *= q); if (v > 90) { o.vx *= 90 / v; o.vy *= 90 / v; } o.px = o.x; o.py = o.y; o.x += o.vx * dt; o.y += o.vy * dt; }
    const c = new Map(), key = (x, y) => (y / 7.200 | 0) * 40 + (x / 7.200 | 0) + 8; for (const o of b) { const k = key(o.x, o.y); c.has(k) ? c.get(k).push(o) : c.set(k, [o]); }
    for (const [k, A] of c) for (const n of [0, 1, 39, 40, 41]) { const M = n ? c.get(k + n) : A; if (!M) continue; for (let i = 0; i < A.length; i++) for (let j = n ? 0 : i + 1; j < M.length; j++) { const p = A[i], q = M[j]; if (p.k === q.k && p.z > 40 && q.z > 40) continue; const dx = q.x - p.x, dy = q.y - p.y, R = RAD[p.k] + RAD[q.k], d2 = dx * dx + dy * dy; if (p.k !== q.k && d2 < (R + .5) ** 2) this.touch(p, q); if (d2 >= R * R || !d2 || p.z > 40 && q.z > 40) continue; const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, mp = p.z > 40 ? 0 : RAD[q.k] ** 2, mq = q.z > 40 ? 0 : RAD[p.k] ** 2, m = mp + mq, e = R - d; p.x -= nx * e * mp / m; p.y -= ny * e * mp / m; q.x += nx * e * mq / m; q.y += ny * e * mq / m; const s = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; if (s > 0) { const J = s * 1.150; p.vx -= nx * J * mp / m; p.vy -= ny * J * mp / m; q.vx += nx * J * mq / m; q.vy += ny * J * mq / m; if (s > 14) p.z = q.z = 0; } } }
    const S = l.segs, P = l.pins; for (const o of b) {
      if (o.dead || o.z > 40) continue; const R = RAD[o.k]; for (let i = 0; i < S.length + P.length; i++) { const s = i < S.length ? S[i] : P[i - S.length]; if (s.on === false) continue; const sx = s.bx - s.ax, sy = s.by - s.ay, L2 = sx * sx + sy * sy, u = ((o.x - s.ax) * sx + (o.y - s.ay) * sy) / L2; let nx, ny, e; if (u > 0 && u < 1) { const L1 = Math.sqrt(L2); nx = -sy / L1; ny = sx / L1; if ((o.px - s.ax) * nx + (o.py - s.ay) * ny < 0) { nx = -nx; ny = -ny; } e = R + s.h - (o.x - s.ax) * nx - (o.y - s.ay) * ny; if (e > R + s.h + 4) continue; } else { const qx = u <= 0 ? s.ax : s.bx, qy = u <= 0 ? s.ay : s.by, d = Math.hypot(o.x - qx, o.y - qy) || 1; nx = (o.x - qx) / d; ny = (o.y - qy) / d; e = R + s.h - d; } if (e <= 0) continue; o.x += nx * e; o.y += ny * e; const v = o.vx * nx + o.vy * ny; if (v < 0) { o.vx = (o.vx - nx * v * 1.200) * .985; o.vy = (o.vy - ny * v * 1.200) * .985; } }
      if (!o.in && o.y > BY + 3 && Math.abs(o.x - 50) < BK) { if (o.k === BALL) { o.in = true; this.got++; this.ev.push(['seau', this.got]); if (b.filter(p => p.in && !p.dead).length > 20) b.filter(p => p.in && !p.dead).reduce((p, q) => q.y > p.y ? q : p).gone = true; for (const p of b) if (p.in) p.z = 0; } else if (o.k === BOMB) this.boom(o); else { o.dead = true; if (o.k === GREY) this.ev.push(['perdue', o.x, o.y]); } }
      if (o.y > H + 8) o.dead = true; if (o.z && Math.hypot(o.x - o.hx, o.y - o.hy) < .7) o.z++; else { o.hx = o.x; o.hy = o.y; o.z = 1; } if (o.z > 40) o.vx = o.vy = 0;
    }
    if (b.some(o => o.dead || o.gone)) this.b = b.filter(o => !o.dead && !o.gone);
  }
  look() { const o = []; for (const p of this.b) { if (o.length > 130) break; if (p.k !== WATER || o.length < 40) o.push(p.x, p.y, RAD[p.k] * 1.2, p.k === BALL ? this.hue ?? 3 : p.k === GREY ? 8 : p.k === BOMB ? 9 : p.k === LAVA ? 7 : 5); } return o; }
}

class Bench extends Stand {
  init() { this.s.hue = SLOT[this.g.id]; this.puffs = []; this.shells = []; }
  ev(e) {
    const { g, s } = this, [k, a, b, full] = e; if (k === 'neuf') { g.side = `Machine ${s.n + 1}`; this.in = performance.now(); if (s.n || s.tries) g.sfx('swish', { vol: .4 }); }
    else if (k === 'tire') { g.sfx('slice', { vol: .5, rate: a.k === 'porte' ? 1.250 : 1 }); g.buzz('click'); this.used = true; } else if (k === 'seau') { g.note(Math.min(16, 1 + (a >> 1)), { vol: .4 }); g.buzz('tick'); this.bump = performance.now(); } else if (k === 'reveil') { if (this.soon('wake', 45)) g.sfx('pop', { vol: .3, rate: 1.200 + Math.random() * .3 }); }
    else if (k === 'brule') { this.puff(a.x, a.y, T.sub, 2); if (this.soon('burn', 60)) { g.sfx('splash', { vol: .35, rate: 1.400 }); g.buzz('tick'); } } else if (k === 'vapeur') { this.puff(a.x, a.y, T.dark ? '#AEB6C2' : '#fff', 2); if (this.soon('steam', 60)) g.sfx('splash', { vol: .2, rate: 1.900 }); } else if (k === 'perdue') { this.puff(a, b, COL[8], 2); if (this.soon('lost', 80)) g.sfx('bad', { vol: .25 }); }
    else if (k === 'boom') { const p = this.px(a, b); g.sfx('boom', { vol: .8 }); g.buzz('fall'); g.fx.shake(15); g.fx.ring(p.x, p.y, BLAST * this.u * 1.500, 7); g.fx.burst(p.x, p.y, 7, 16, 360, 9); for (let i = 0; i < 5; i++) this.puff(a, b, T.sub, 1, 26); }
    else if (k === 'fini') { const p = this.px(50, BY - 12); if (b) { g.gain(a, p.x, p.y, { size: 36, color: g.color(g.id) }); chord(1, full ? 6 : 4, .9); g.buzz('heavy'); if (full) { g.fx.text(p.x, p.y - 46, 'Parfait', { size: 28 }); g.fx.burst(p.x, p.y, SLOT[g.id], 22, 380, 9); } } else { g.sfx('bad', { vol: .7 }); g.buzz('fall'); g.fx.text(p.x, p.y - 30, s.tries < 2 ? 'Raté, on recommence' : 'Raté', { size: 24, color: COL[1] }); } }
  }
  soon(k, ms) { const n = performance.now(); if (n - (this[k + 'At'] ?? 0) < ms) return false; this[k + 'At'] = n; return true; }
  puff(x, y, col, n, v = 12) { for (let i = 0; i < n; i++) this.puffs?.push({ x, y, u: (Math.random() - .5) * v, w: -6 - Math.random() * v, t: 0, r: 1.5 + Math.random() * 1.8, col }); }
  world(c, s, t, dt) {
    const l = s.l, D = T.dark, now = performance.now(), wall = D ? '#59616D' : '#8C939F', hi = D ? '#737C8A' : '#B4BAC4', low = D ? '#3E444E' : '#6E7580', room = D ? '#1D2127' : '#E4E7EC', mine = COL[s.hue ?? 1], age = this.demo ? 1 : clamp((now - (this.in ?? 0)) / 380, 0, 1), slide = this.demo ? 0 : (1 - (1 - (1 - age) ** 3)) * 110; c.save(); c.translate(slide, 0);
    const poly = (f, ...p) => { c.fillStyle = f; c.beginPath(); for (const [x, y] of p) c.lineTo(x, y); c.closePath(); c.fill(); }, y0 = l.y0, W = 2.4;
    for (const k of [0, 1]) { const o = k ? 0 : W, f = k ? room : wall; if (l.two) { poly(f, [13 - o, y0 - (k ? 1 : 0)], [87 + o, y0 - (k ? 1 : 0)], [62 + o, y0 + 15], [59 + o, y0 + 20], [41 - o, y0 + 20], [38 - o, y0 + 15]); } else poly(f, [28 - o, y0 - 1], [72 + o, y0 - 1], [59 + o, y0 + 11], [59 + o, y0 + 14], [41 - o, y0 + 14], [41 - o, y0 + 11]); if (!k) for (const q of l.cols) box(c, q.x0 - W, q.top - 1 - W, q.x1 - q.x0 + W * 2, q.bot - q.top + 2 + W, 2, wall); else { for (const q of l.cols) c.fillRect(q.x0, q.top - 1, q.x1 - q.x0, q.bot - q.top + 1.500); } }
    if (l.two) { c.fillStyle = wall; c.fillRect(41, y0 - W / 2, 18, W); } for (const q of l.cols) { c.fillStyle = hi; c.fillRect(q.x0 - W + .5, q.top, .8, q.bot - q.top - 1); c.fillStyle = low; c.fillRect(q.x1 + W - .9, q.top, .9, q.bot - q.top); }
    for (const h of l.holes) { c.fillStyle = room; c.fillRect(h.side < 0 ? h.x - W - .1 : h.x - .1, h.y0, W + .2, h.y1 - h.y0 + .6); const X = h.x + h.side * W; poly(low, [X, h.y1 + .6], [X + h.side * 3.500, h.y1 + 2.200], [X + h.side * 3.500, h.y1 + 3.400], [X, h.y1 + 3]); }
    const q = this.bump ? clamp(1 - (now - this.bump) / 130, 0, 1) * .7 : 0, by = BY + q; box(c, 50 - BK - 2.400, by, BK * 2 + 4.800, BB - BY + 3, 3, shade(mine, -.42));
    for (const o of s.b) if (o.k > 2) dot(c, o.x, o.y, RAD[o.k] * 1.42, o.k === LAVA ? '#D9481F' : COL[5]); for (const o of s.b) if (o.k > 2) dot(c, o.x, o.y - .3, RAD[o.k] * .95, o.k === LAVA ? '#F59A2B' : D ? '#7CC3D8' : '#7FC4D9');
    for (const o of s.b) { if (o.k > 2) continue; const R = RAD[o.k]; if (o.k === BOMB) { line(c, D ? '#8C939F' : '#4A505B', .9, [o.x, o.y - R + .4], [o.x + 1.200, o.y - R - 1.600]); dot(c, o.x, o.y, R, D ? '#07080A' : '#16181D'); if (D) { c.strokeStyle = '#6A717D'; c.lineWidth = .5; c.beginPath(); c.arc(o.x, o.y, R - .2, 0, 7); c.stroke(); } dot(c, o.x - R * .32, o.y - R * .34, R * .26, '#7D8592'); dot(c, o.x + 1.300, o.y - R - 1.900, .7 + Math.sin(now / 70 + o.x) * .3, COL[3]); continue; } const g = o.k === GREY, z = o.lit ? 1 + .45 * clamp(1 - (s.t - o.lit) / .25, 0, 1) : 1; dot(c, o.x, o.y, R * z, g ? D ? '#8C939F' : '#A3A9B3' : mine); dot(c, o.x - R * .3, o.y - R * .34, R * .34, g ? D ? '#B4BAC4' : '#CDD1D8' : shade(mine, .4)); }
    box(c, 50 - BK - 2.400, by + 8, BK * 2 + 4.800, BB - BY - 5, 3, mine); box(c, 50 - BK - 3.200, by - 1, 3.200, 11, 1.200, mine); box(c, 50 + BK, by - 1, 3.200, 11, 1.200, mine); text(c, `${s.got} / ${l.all}`, 50, by + 13.500, 5.400, this.demo ? '#fff' : onColor(this.g.id), { w: 800 });
    for (const p of l.pins) this.pin(c, p, s, now); const P = this.puffs ?? []; this.puffs = P.filter(p => { p.t += dt; if (p.t > .5) return false; p.x += p.u * dt; p.y += p.w * dt; c.globalAlpha = (1 - p.t / .5) * .8; dot(c, p.x, p.y, p.r * (1 + p.t * 2), p.col); c.globalAlpha = 1; return true; });
    if (!this.demo && !this.used && t > 1 && s.n === 0) { const [x, y] = ring(l.pins[l.sol[0]]), k = now / 900 % 1; c.globalAlpha = 1 - k; c.strokeStyle = T.ink; c.lineWidth = .9; c.beginPath(); c.arc(x, y, 3 + k * 5, 0, 7); c.stroke(); c.globalAlpha = 1; } c.restore();
  }
  /** Une goupille : la tige et son anneau, qui filent quand on tire. */
  pin(c, p, s, now) {
    const u = p.on ? 0 : clamp((s.t - p.t) / .32, 0, 1); if (u >= 1) return; const [rx, ry] = ring(p), D = T.dark, k = (u + u * u) * 34, door = p.k === 'porte'; let [ax, ay, bx, by] = [p.ax, p.ay, p.bx, p.by]; if (Math.hypot(ax - rx, ay - ry) < Math.hypot(bx - rx, by - ry)) [ax, ay, bx, by] = [bx, by, ax, ay]; const L0 = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L0 * k, dy = (by - ay) / L0 * k; c.save(); c.globalAlpha = 1 - u * u; c.translate(dx, dy);
    const col = door ? COL[7] : COL[3], ink = D ? '#C9CFD8' : '#4A505B', tip = door ? [bx, by - 2.500] : [bx + (rx - bx) * .55, by + (ry - by) * .55]; line(c, ink, 2.200, [ax, ay], tip); line(c, D ? '#fff' : '#8C939F', .6, [ax + (bx - ax) * .04, ay - .4 + (by - ay) * .04], [tip[0], tip[1] - .4]); c.strokeStyle = shade(col, -.25); c.lineWidth = 1.900; c.beginPath(); c.arc(rx, ry + .5, 2.700, 0, 7); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(rx, ry, 2.700, 0, 7); c.stroke(); c.restore();
  }
}
export const goupilles = stand({
  id: 'goupilles', name: 'Les goupilles', secs: 100, cat: 'tete', trio: true, rule: 'Tire les goupilles dans le bon ordre : toutes les billes dans le seau.',
  how: 'Touche une goupille et elle s\'en va. Les billes grises ne comptent que si une des tiennes les a touchées avant. La lave brûle, l\'eau l\'éteint, les bombes sautent au premier contact : fais-les sortir par les portes de côté, anneau orange. Il faut sauver six billes sur dix, sinon la machine recommence. Toutes les billes : cinq points de plus, et la vitesse en rapporte aussi.',
  art: L('M9 7H22', 'K', 2.600) + O(5.500, 7, 3.600, 'Y') + O(5.500, 7, 1.700, 'W') + O(12, 14, 2.200, 'R') + O(17, 13.500, 2.200, 'R') + O(14.500, 18.500, 2.200, 'R') + O(19.500, 18, 2.200, 'G'),
}, Works, Bench);
goupilles.demo = booth(Works, Bench, { seed: 3, from: .3, secs: 8, top: 50, zoom: 1 });
export { level as machine, Works };
