import { Play, Stand, stand, booth, clamp, T, COL, SLOT, text, box, dot, rrect } from '../core/stand.js';
import { o as O, q as Q, l as L } from '../core/art.js';

/* ---------- Billard ----------
 * Chacun sa table, la même pour tous. On tire en arrière, on lâche, et on vide les poches le plus vite possible. */
const H = 168, M = 7, X0 = M, X1 = 100 - M, Y0 = M, Y1 = H - M, R = 3.5, HOLE = 5.7, DRAG = 27, TOPV = 250, PULL = 46;
const POCKETS = [[X0 + .6, Y0 + .6], [X1 - .6, Y0 + .6], [X0 - 1.6, H / 2], [X1 + 1.6, H / 2], [X0 + .6, Y1 - .6], [X1 - .6, Y1 - .6]], TONE = [1, 3, 2, 7, 5, 6, 4, 1, 3, 2];
class Pool extends Play {
  constructor(seed) { super(seed, 8800); this.H = H; this.rack = 0; this.set(); this.aim = null; this.run = 0; this.shot = 0; this.sunk = []; }
  /** Une table neuve : d'abord éparse, puis en triangle, avec de plus en plus de billes. */
  set() {
    const n = [5, 7, 8, 10][Math.min(3, this.rack++)], l = this.l = []; this.cue = { x: 50, y: H * .76, vx: 0, vy: 0, cue: true, r: R, z: 0 }; l.push(this.cue);
    if (this.rack % 2) { for (let i = 0, k = 0; k < n && i < 400; i++) { const x = this.r.range(X0 + 9, X1 - 9), y = this.r.range(Y0 + 9, H * .64); if (l.some(b => Math.hypot(b.x - x, b.y - y) < R * 3.4) || POCKETS.some(p => Math.hypot(p[0] - x, p[1] - y) < 15)) continue; l.push({ x, y, vx: 0, vy: 0, c: TONE[k % 10], n: ++k, r: R, z: 0 }); } }
    else { let k = 0; for (let a = 0; k < n; a++) for (let b = 0; b <= a && k < n; b++) l.push({ x: 50 + (b - a / 2) * R * 2.06, y: H * .4 - a * R * 1.8, vx: 0, vy: 0, c: TONE[k % 10], n: ++k, r: R, z: 0 }); }
  }
  get still() { return this.l.every(b => b.vx === 0 && b.vy === 0) && this.l.includes(this.cue); }
  down(x, y, id) { if (this.hold !== undefined) return; this.hold = id; this.from = [x, y]; this.aim = null; } move(x, y, id) { if (id !== this.hold || !this.from) return; const dx = this.from[0] - x, dy = this.from[1] - y, d = Math.hypot(dx, dy); this.aim = d < 4 ? null : { a: Math.atan2(dy, dx), p: clamp((d - 4) / PULL, .06, 1) }; }
  up(x, y, id, off) { if (id !== this.hold && id !== -1) return; const e = this.aim; this.hold = undefined; this.aim = null; this.from = null; if (e && !off) this.fire(e); }
  fire({ a, p }) { if (!this.still) { this.next = { a, p }; return; } this.next = null; const v = TOPV * (.12 + p * .88); this.cue.vx = Math.cos(a) * v; this.cue.vy = Math.sin(a) * v; this.shot++; this.got = 0; this.live = true; this.ev.push(['sfx', 'hit', { vol: .35 + p * .5, rate: 1.5 }, p > .7 ? 'heavy' : 'click']); }
  step(dt) {
    this.t += dt; for (const b of this.l) b.z = Math.min(1, b.z + dt * 4); for (const s of this.sunk) s.t += dt; this.sunk = this.sunk.filter(s => s.t < .35); if (this.back && this.t > this.back) { this.back = 0; let y = H * .76, x = 50; for (let i = 0; i < 40 && this.l.some(b => Math.hypot(b.x - x, b.y - y) < R * 2.3); i++) { x = this.r.range(20, 80); y = this.r.range(H * .6, H * .85); } Object.assign(this.cue, { x, y, vx: 0, vy: 0, z: 0 }); this.l.unshift(this.cue); }
    if (!this.live) return; for (let k = 0; k < 3; k++) this.move1(dt / 3);
    if (this.l.every(b => b.vx === 0 && b.vy === 0) && !this.back) { this.live = false; if (!this.got) this.run = 0; if (this.l.length < 2 + !this.l.includes(this.cue)) { this.add(5, 50, H / 2); this.ev.push(['say', 'Table vidée', 50, H * .38, 3], ['sfx', 'done', { vol: .8 }, 'heavy'], ['ring', 3, 50, H / 2, 130]); this.set(); } if (this.next) this.fire(this.next); }
  }
  move1(dt) {
    const l = this.l; for (const b of l) { const v = Math.hypot(b.vx, b.vy); if (!v) continue; const k = Math.max(0, v - (DRAG + v * .42) * dt) / v; b.vx *= k; b.vy *= k; if (v * k < 1.6) { b.vx = b.vy = 0; continue; } b.x += b.vx * dt; b.y += b.vy * dt; }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= R * 2 || !d) continue; const x = dx / d, y = dy / d, q = (R * 2 - d) / 2 + .001; a.x -= x * q; a.y -= y * q; b.x += x * q; b.y += y * q; const v = (a.vx - b.vx) * x + (a.vy - b.vy) * y; if (v <= 0) continue; const J = v * .975; a.vx -= J * x; a.vy -= J * y; b.vx += J * x; b.vy += J * y; this.ev.push(['choc', v]); }
    for (const b of [...l]) {
      const p = POCKETS.find(p => Math.hypot(b.x - p[0], b.y - p[1]) < HOLE); if (p) { l.splice(l.indexOf(b), 1); this.sunk.push({ x: b.x, y: b.y, X: p[0], Y: p[1], c: b.c, n: b.n, cue: b.cue, t: 0 }); b.vx = b.vy = 0; if (b.cue) { this.back = this.t + .7; this.run = 0; this.got = 0; this.add(-1, 50, H * .6); this.ev.push(['sfx', 'bad', { vol: .7 }, 'twice']); } else { this.run++; this.got = 1; const g = Math.min(5, 1 + (this.run > 1 ? this.run - 1 : 0)); this.add(g, clamp(p[0], 14, 86), clamp(p[1], 16, H - 16)); this.ev.push(['note', 3 + this.run * 2, .8], ['ring', b.c, p[0], p[1], 34], ['sfx', 'drop', { vol: .6 }, 'click']); } continue; }
      const m = POCKETS.some(p => Math.hypot(b.x - p[0], b.y - p[1]) < HOLE + 2.6); if (m) { b.x = clamp(b.x, X0 - 3, X1 + 3); b.y = clamp(b.y, Y0 - 3, Y1 + 3); continue; } for (const [k, lo, hi, v] of [['x', X0 + R, X1 - R, 'vx'], ['y', Y0 + R, Y1 - R, 'vy']]) if (b[k] < lo && b[v] < 0 || b[k] > hi && b[v] > 0) { b[k] = clamp(b[k], lo, hi); const u = Math.abs(b[v]); b[v] *= -.78; if (u > 18) this.ev.push(['bande', u]); }
    }
  }
  /** Ce que touche la blanche dans cette direction : { x, y, b } au moment du contact, ou la bande. */
  ray(a) { const c = this.cue, X = Math.cos(a), Y = Math.sin(a); let top = 1e9, hit = null; for (const b of this.l) { if (b === c) continue; const dx = b.x - c.x, dy = b.y - c.y, k = dx * X + dy * Y, q = dx * dx + dy * dy - k * k; if (k <= 0 || q >= 4 * R * R) continue; const d = k - Math.sqrt(4 * R * R - q); if (d < top) { top = d; hit = b; } } const e = Math.min(X > 0 ? (X1 - R - c.x) / X : X < 0 ? (X0 + R - c.x) / X : 1e9, Y > 0 ? (Y1 - R - c.y) / Y : Y < 0 ? (Y0 + R - c.y) / Y : 1e9); if (e < top) { top = Math.max(0, e); hit = null; } return { x: c.x + X * top, y: c.y + Y * top, b: hit, d: top }; }
  free(x, y, X, Y, skip) { const dx = X - x, dy = Y - y, d2 = dx * dx + dy * dy; return this.l.every(b => { if (skip.includes(b)) return true; const k = clamp(((b.x - x) * dx + (b.y - y) * dy) / d2, 0, 1); return Math.hypot(b.x - x - dx * k, b.y - y - dy * k) > R * 2.02; }); }
  /** Le robot cherche la bille la plus facile, puis vise plus ou moins juste. */
  auto(dt) {
    if (!this.still) { this.mind = null; return; } this.mind ??= this.t + .5 + (1 - this.lv) * 1.5 + this.rb() * .5; if (this.t < this.mind) { if (this.plan) this.aim = { a: this.plan.a + (this.mind - this.t) * .25, p: this.plan.p * clamp(1.4 - (this.mind - this.t) * 2, .1, 1) }; return; }
    if (!this.plan) { let top = -1e9; const c = this.cue; for (const b of this.l) { if (b === c) continue; for (const [i, p] of POCKETS.entries()) { const e = Math.atan2(p[1] - b.y, p[0] - b.x), gx = b.x - Math.cos(e) * R * 2, gy = b.y - Math.sin(e) * R * 2, a = Math.atan2(gy - c.y, gx - c.x), cut = Math.abs(Math.atan2(Math.sin(e - a), Math.cos(e - a))), d = Math.hypot(gx - c.x, gy - c.y), f = Math.hypot(p[0] - b.x, p[1] - b.y); if (cut > 1.25 || !this.free(c.x, c.y, gx, gy, [c, b]) || !this.free(b.x, b.y, p[0], p[1], [c, b])) continue; const v = -cut * 60 - d * .3 - f * .5 - (i === 2 || i === 3 ? Math.abs(Math.sin(e)) * 40 : 0); if (v > top) { top = v; this.plan = { a, p: clamp((d * .5 + f) / 170 / Math.max(.4, Math.cos(cut)) + .16, .2, 1) }; } } }
      if (!this.plan) { const b = this.l[1 + this.rb.int(Math.max(1, this.l.length - 1))] ?? c; this.plan = { a: Math.atan2(b.y - c.y, b.x - c.x), p: .75 }; } this.plan.a += (this.rb() + this.rb() - 1) * (.012 + (1 - this.lv) * .075); this.mind = this.t + .45; return; }
    const e = this.plan; this.plan = null; this.mind = null; this.aim = null; this.fire(e);
  }
  look() { const l = []; for (const b of this.l) l.push(b.x, b.y, 4.5, b.cue ? 0 : b.c); return l; }
}
class Baize extends Stand {
  ev(e) { const g = this.g, n = performance.now(); if (n - (this.last ?? 0) < 28) return; this.last = n; if (e[0] === 'choc') { g.sfx('tap', { vol: clamp(e[1] / 170, .1, .85), rate: 1.7 + Math.random() * .15 }); if (e[1] > 60) g.buzz('tick'); } else if (e[0] === 'bande') g.sfx('drop', { vol: clamp(e[1] / 400, .06, .3), rate: 1.2 }); }
  ball(c, b, k = 1) { const r = R * k, col = b.cue ? '#FFFFFF' : COL[b.c]; dot(c, b.x, b.y, r, col); if (!b.cue) { dot(c, b.x, b.y, r * .56, '#FFFFFF'); text(c, String(b.n), b.x, b.y + .15, r * .84, '#16181D', { w: 800 }); } else dot(c, b.x, b.y, r * .3, COL[1]); c.globalAlpha *= .5; dot(c, b.x - r * .38, b.y - r * .42, r * .2, '#FFFFFF'); c.globalAlpha = 1; }
  world(c, s, t) {
    const D = T.dark, wood = D ? '#3A3F49' : '#565D6A', felt = D ? '#23364F' : '#C3D3EA', edge = D ? '#1A2A3F' : '#A9BDDB'; c.fillStyle = wood; c.fillRect(0, 0, 100, H); rrect(c, X0 - 1.6, Y0 - 1.6, X1 - X0 + 3.2, Y1 - Y0 + 3.2, 3); c.fillStyle = edge; c.fill(); rrect(c, X0, Y0, X1 - X0, Y1 - Y0, 2); c.fillStyle = felt; c.fill(); c.fillStyle = '#FFFFFF66'; for (const y of [H * .27, H * .5 - 22, H * .5 + 22, H * .73]) for (const x of [2.5, 97.5]) dot(c, x, y, .8, '#FFFFFF66');
    c.fillStyle = edge; c.fillRect(X0, H * .76 - .3, X1 - X0, .6); for (const [x, y] of POCKETS) { dot(c, x, y, HOLE + .9, D ? '#15181E' : '#3B414C'); dot(c, x, y + .4, HOLE, '#0E1014'); }
    for (const q of s.sunk) { const k = 1 - q.t / .35; c.globalAlpha = k; this.ball(c, { ...q, x: q.X + (q.x - q.X) * k, y: q.Y + (q.y - q.Y) * k }, .55 + k * .45); c.globalAlpha = 1; }
    const e = s.aim; if (e && s.l.includes(s.cue)) { const q = s.cue, h = s.ray(e.a), ok = s.still, X = Math.cos(e.a), Y = Math.sin(e.a), back = R + 2.5 + e.p * 17, ink = D ? '#FFFFFF' : '#16181D'; c.save(); c.globalAlpha = ok ? .85 : .3; c.strokeStyle = ink; c.lineWidth = .75; c.lineCap = 'round'; c.setLineDash([.1, 2.4]); c.beginPath(); c.moveTo(q.x + X * (R + 1), q.y + Y * (R + 1)); c.lineTo(h.x, h.y); c.stroke(); c.setLineDash([]); c.lineWidth = .6; c.beginPath(); c.arc(h.x, h.y, R - .3, 0, 7); c.stroke(); if (h.b) { const a = Math.atan2(h.b.y - h.y, h.b.x - h.x); c.lineWidth = 1; c.strokeStyle = COL[h.b.c]; c.beginPath(); c.moveTo(h.b.x + Math.cos(a) * (R + .6), h.b.y + Math.sin(a) * (R + .6)); c.lineTo(h.b.x + Math.cos(a) * (R + 11), h.b.y + Math.sin(a) * (R + 11)); c.stroke(); } c.restore();
      c.save(); c.globalAlpha = ok ? 1 : .4; c.translate(q.x, q.y); c.rotate(e.a); c.globalAlpha *= .2; box(c, -back - 62, 1.6, 62, 2.6, 1.2, '#16181D'); c.globalAlpha = ok ? 1 : .4; box(c, -back - 62, -1.3, 62, 2.6, 1.2, '#B9783F'); box(c, -back - 62, -1.3, 24, 2.6, 1.2, COL[SLOT[this.g.id]]); box(c, -back - 3, -1, 3, 2, .6, '#FFFFFF'); c.restore(); }
    c.fillStyle = '#0E1014'; for (const b of s.l) { c.globalAlpha = .2; dot(c, b.x + .9, b.y + 1.5, R * b.z, '#0E1014'); c.globalAlpha = 1; } for (const b of s.l) this.ball(c, b, b.z);
    if (e) { const w = 40 * e.p; box(c, 30, H - 4.700, 40, 2, 1, '#FFFFFF33'); box(c, 30, H - 4.700, w, 2, 1, COL[e.p > .8 ? 1 : 3]); }
    if (!this.demo && !s.shot && !e && t < 6) { const k = (t * .8) % 1, x = 50, y = H * .76 + 7 + k * 22; c.globalAlpha = 1 - k; dot(c, x, y, 3.4, D ? '#FFFFFF' : '#16181D'); c.globalAlpha = 1; }
  }
}
export const billard = stand({
  id: 'billard', name: 'Billard', secs: 80, rule: 'Tire en arrière, puis lâche. Vide la table avant les autres.',
  how: 'Glisse n\'importe où sur l\'écran, dans le sens opposé au tir : plus loin, plus fort. Le trait montre où la blanche va toucher et où partira la bille. Des billes rentrées coup sur coup valent de plus en plus. La blanche dans un trou coûte un point. Une table vidée en rapporte cinq, et une autre arrive.',
  art: O(9, 14, 6.4, 'Y') + O(9, 14, 3, 'K') + O(17.500, 6.500, 4.4, 'R') + L('M15.500 21.500L22 15', 'K', 2.6), demo: booth(Pool, Baize, { seed: 9, from: .4, secs: 9, top: 40, zoom: .92, left: -4 }),
}, Pool, Baize);
