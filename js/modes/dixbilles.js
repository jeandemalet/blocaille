// Dix aux billes : on envoie une bille numérotée, et deux billes qui se touchent en faisant dix éclatent, même si on ne l'a pas voulu.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, text, box, dot, rrect } from '../core/stand.js';
import { o as O, l as L } from '../core/art.js';

const H = 156, M = 4, X0 = M, X1 = 100 - M, Y0 = M, Y1 = H - 30, R = 6.4, HOME = [50, H - 14], DRAG = 30, TOPV = 235, PULL = 38, FULL = 17;
const hue = v => 1 + v % 7, ink = h => h === 3 || h === 4 ? '#16181D' : '#FFFFFF';
class Billes extends Play {
  constructor(seed) { super(seed, 9600); this.H = H; this.l = []; this.pop = []; this.n = 0; this.set(8); this.hand = this.draw1(); this.next = this.draw1(); this.aim = null; this.ready = 0; this.chain = 0; this.due = []; }
  put(v, x, y) { this.l.push({ x, y, v, vx: 0, vy: 0, z: 0, k: ++this.n }); }
  place(v, r = this.r) { for (let i = 0; i < 80; i++) { const x = r.range(X0 + R + 1, X1 - R - 1), y = r.range(Y0 + R + 1, Y1 - 34); if (this.l.some(b => Math.hypot(b.x - x, b.y - y) < R * (i < 50 ? 2.7 : 2.1))) continue; this.put(v, x, y); return; } }
  set(k) { for (let i = 0; i < k; i++) this.place(1 + this.r.int(9)); }
  /** La bille suivante : le plus souvent, elle a de quoi faire dix sur la table. */
  draw1() { const l = this.l.filter(b => b.v !== this.hand); return l.length && this.r() < .8 ? 10 - this.r.pick(l).v : 1 + this.r.int(9); }
  recv(k) { for (let i = 0; i < k; i++) this.due.push(this.t + .3 + i * .15); }
  get still() { return this.l.every(b => !b.vx && !b.vy); }
  down(x, y, id) { if (this.hold !== undefined) return; this.hold = id; this.from = [x, y]; this.aim = null; }
  move(x, y, id) { if (id !== this.hold || !this.from) return; const dx = this.from[0] - x, dy = this.from[1] - y, d = Math.hypot(dx, dy), a = clamp(Math.atan2(dx, dy), -1.35, 1.35); this.aim = d < 4 || dy < 0 && d < 12 ? null : { a, p: clamp((d - 4) / PULL, .15, 1) }; }
  up(x, y, id, off) { if (id !== this.hold && id !== -1) return; const e = this.aim; this.hold = undefined; this.from = null; this.aim = null; if (e && !off) this.fire(e); }
  fire({ a, p }) {
    if (this.t < this.ready) return; const v = TOPV * (.3 + p * .7); this.l.push({ x: HOME[0], y: HOME[1], v: this.hand, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, z: 1, k: ++this.n, shot: true }); this.shots = (this.shots ?? 0) + 1; this.hand = this.next; this.next = this.draw1(); this.ready = this.t + .55; this.chain = 0; this.ev.push(['sfx', 'swish', { vol: .4, rate: 1.2 }, 'click']);
  }
  step(dt) {
    this.t += dt; while (this.due.length && this.t > this.due[0]) { this.due.shift(); this.place(1 + this.rb.int(9), this.rb); }
    for (const b of this.l) b.z = Math.min(1, b.z + dt * 5); this.pop = this.pop.filter(p => this.t - p.t < .4); for (let i = 0; i < 2; i++) this.roll(dt / 2);
    if (this.l.length > FULL && this.still) { this.over ??= this.t + .5; if (this.t > this.over) { for (const b of this.l) this.pop.push({ x: b.x, y: b.y, v: b.v, t: this.t, bad: true }); this.l = []; this.over = undefined; this.add(-4, 50, 50); this.hurt(1.2); this.set(8); } } else this.over = undefined;
    if (this.l.length < 5 && this.still) { this.set(4); this.ev.push(['sfx', 'place', { vol: .4 }]); }
  }
  roll(dt) {
    const l = this.l; for (const b of l) { const v = Math.hypot(b.vx, b.vy); if (!v) continue; const k = Math.max(0, v - (DRAG + v * .75) * dt) / v; b.vx *= k; b.vy *= k; if (v * k < 2) { if (b.y > Y1 - R) b.vy = -26; else { b.vx = b.vy = 0; b.shot = false; continue; } } b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < X0 + R && b.vx < 0 || b.x > X1 - R && b.vx > 0) { b.x = clamp(b.x, X0 + R, X1 - R); b.vx *= -.8; this.wall(b); } if (b.y < Y0 + R && b.vy < 0) { b.y = Y0 + R; b.vy *= -.8; this.wall(b); } if (b.y > Y1 - R && b.vy > 0) { b.y = Math.min(b.y, Math.max(Y1 - R, b.y)); b.vy *= -.8; this.wall(b); } }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= R * 2 || !d) continue; if (a.v + b.v === 10 && (a.vx || a.vy || b.vx || b.vy)) { this.burst(a, b); return; }
      const x = dx / d, y = dy / d, q = (R * 2 - d) / 2 + .001; a.x = clamp(a.x - x * q, X0 + R, X1 - R); b.x = clamp(b.x + x * q, X0 + R, X1 - R); a.y -= y * q; b.y += y * q; const v = (a.vx - b.vx) * x + (a.vy - b.vy) * y; if (v <= 0) continue; const J = v * .95; a.vx -= J * x; a.vy -= J * y; b.vx += J * x; b.vy += J * y; this.ev.push(['choc', v]);
    }
  }
  wall(b) { const v = Math.hypot(b.vx, b.vy); if (v > 22) this.ev.push(['choc', v * .5]); }
  /** Dix : les deux s'en vont et leur souffle pousse les voisines, qui peuvent faire dix à leur tour. */
  burst(a, b) {
    this.l = this.l.filter(o => o !== a && o !== b); const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; this.chain++; for (const o of [a, b]) this.pop.push({ x: o.x, y: o.y, v: o.v, t: this.t }); for (const o of this.l) { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1, k = 1 - d / 34; if (k <= 0) continue; o.vx += dx / d * 95 * k; o.vy += dy / d * 95 * k; }
    this.add(Math.min(6, 1 + this.chain), x, y); this.ev.push(['burst', hue(a.v), a.x, a.y, 9, 270, 8], ['burst', hue(b.v), b.x, b.y, 9, 270, 8], ['ring', hue(a.v), x, y, 80], ['note', 3 + this.chain * 2, .8], ['sfx', 'pop', { vol: .6 }, this.chain > 1 ? 'heavy' : 'click']); if (this.chain === 3) this.ev.push(['send', 2], ['say', 'En chaîne', x, y - 14]); else if (this.chain > 3) this.ev.push(['send', 1]);
  }
  /** Où va la bille dans cette direction : les rebonds, puis la première touchée. */
  ray(a, far = 190) {
    let x = HOME[0], y = HOME[1], X = Math.sin(a), Y = -Math.cos(a), left = far; const pts = [[x, y]]; for (let n = 0; n < 3 && left > 0; n++) {
      let top = left, hit = null, side = 0; for (const b of this.l) { const dx = b.x - x, dy = b.y - y, k = dx * X + dy * Y, q = dx * dx + dy * dy - k * k; if (k <= 0 || q >= 4 * R * R) continue; const d = k - Math.sqrt(4 * R * R - q); if (d < top) { top = d; hit = b; } } const w = X > 0 ? (X1 - R - x) / X : X < 0 ? (X0 + R - x) / X : 1e9, h = Y < 0 ? (Y0 + R - y) / Y : 1e9; if (Math.min(w, h) < top) { top = Math.max(0, Math.min(w, h)); hit = null; side = w < h ? 1 : 2; }
      x += X * top; y += Y * top; left -= top; pts.push([x, y]); if (hit) return { pts, b: hit, d: far - left, n }; if (side === 1) X = -X; else if (side === 2) Y = -Y; else break; }
    return { pts, b: null, d: far - left };
  }
  auto() {
    if (this.t < this.ready || this.due.length) return; if (!this.still && this.rb() < .97) return; this.mind ??= this.t + lerp(1.3, .25, this.lv) + this.rb() * .5; if (this.t < this.mind) { if (this.plan) this.aim = { a: this.plan.a + (this.mind - this.t) * .4, p: this.plan.p }; return; }
    if (!this.plan) { let top = -1e9; for (let i = 0; i <= 90; i++) { const a = -1.3 + i / 90 * 2.6, h = this.ray(a); if (!h.b) continue; const ok = h.b.v + this.hand === 10, v = (ok ? 100 : 0) - h.d * .2 - h.n * 25 + this.rb() * lerp(70, 12, this.lv); if (v > top) { top = v; this.plan = { a, p: ok ? .9 : .5 }; } } this.plan ??= { a: 0, p: .5 }; this.plan.a += (this.rb() + this.rb() - 1) * lerp(.11, .015, this.lv); this.mind = this.t + .4; return; }
    const e = this.plan; this.plan = null; this.mind = null; this.aim = null; this.fire(e);
  }
  look() { const l = []; for (const b of this.l) l.push(b.x, b.y, 6, hue(b.v)); return l; }
}
class Table extends Stand {
  ev(e) { const g = this.g, n = performance.now(); if (e[0] !== 'choc' || n - (this.last ?? 0) < 28) return; this.last = n; g.sfx('tap', { vol: clamp(e[1] / 170, .08, .8), rate: 1.5 + Math.random() * .15 }); if (e[1] > 60) g.buzz('tick'); }
  marble(c, x, y, v, k = 1, on) { const r = R * k, h = hue(v); dot(c, x, y, r, COL[h]); if (on) { c.lineWidth = 1.2; c.strokeStyle = T.ink; c.beginPath(); c.arc(x, y, r + 1.3, 0, 7); c.stroke(); } text(c, String(v), x, y + r * .06, r * 1.15, ink(h), { w: 800 }); const a = c.globalAlpha; c.globalAlpha = a * .45; dot(c, x - r * .5, y - r * .55, r * .17, '#FFFFFF'); c.globalAlpha = a; }
  world(c, s, t) {
    const D = T.dark; rrect(c, X0 - 2, Y0 - 2, X1 - X0 + 4, Y1 - Y0 + 4, 7); c.fillStyle = T.cell; c.fill(); const full = clamp((s.l.length - FULL + 4) / 4, 0, 1); if (full > 0) { c.globalAlpha = full * (.35 + .25 * Math.sin(t * 9)); c.lineWidth = 1.6; c.strokeStyle = COL[1]; c.stroke(); c.globalAlpha = 1; }
    const e = s.aim, h = e && s.ray(e.a), ok = h?.b && h.b.v + s.hand === 10; if (h) { c.save(); c.globalAlpha = s.t < s.ready ? .3 : .8; c.strokeStyle = T.ink; c.lineWidth = .9; c.lineCap = 'round'; c.setLineDash([.1, 2.8]); c.beginPath(); h.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]); const [x, y] = h.pts.at(-1); c.lineWidth = .7; c.beginPath(); c.arc(x, y, R - .4, 0, 7); c.stroke(); c.restore(); }
    c.globalAlpha = D ? .35 : .14; for (const b of s.l) dot(c, b.x + .8, b.y + 1.6, R * b.z, '#0E1014'); c.globalAlpha = 1; for (const b of s.l) this.marble(c, b.x, b.y, b.v, b.z, ok && h.b === b);
    for (const p of s.pop) { const k = (s.t - p.t) / .4; c.globalAlpha = 1 - k; this.marble(c, p.x, p.y + (p.bad ? k * k * 30 : 0), p.v, p.bad ? 1 - k * .5 : 1 + k * .5); c.globalAlpha = 1; }
    const wait = clamp((s.ready - s.t) / .55, 0, 1), back = e ? e.p * 6 : 0, x = HOME[0] - (e ? Math.sin(e.a) * back : 0), y = HOME[1] + (e ? Math.cos(e.a) * back : 0); dot(c, HOME[0], HOME[1], R + 3, T.cell); this.marble(c, x, y, s.hand, 1.15 - wait * .8); this.marble(c, 83, H - 12, s.next, .66); text(c, 'Ensuite', 83, H - 22.500, 4.6, T.sub, { w: 600 });
    if (e) { box(c, 6, H - 14, 26, 2.4, 1.2, T.cell); box(c, 6, H - 14, 26 * e.p, 2.4, 1.2, COL[SLOT[this.g.id]]); }
    if (!this.demo && !s.shots && !e && t < 7) { const k = (t * .8) % 1; c.globalAlpha = .7 * (1 - k); dot(c, HOME[0], HOME[1] + k * 13, 3, T.ink); c.globalAlpha = 1; }
  }
}
export const dixbilles = stand({
  id: 'dixbilles', name: 'Dix aux billes', cat: 'calcul', secs: 75, aim: true, rule: 'Tire en arrière, lâche, et touche la bille qui fait dix avec la tienne.',
  how: 'Deux billes qui se touchent et font dix éclatent, et leur souffle pousse les voisines : elles peuvent faire dix à leur tour, et la chaîne rapporte de plus en plus. Trois d\'affilée envoient deux billes chez un autre. Une bille qui rate reste sur la table. Quand elle déborde, tout est balayé et tu perds quatre points.',
  art: O(8, 8, 5.6, 'R') + O(17, 15.500, 5.6, 'B') + L('M4 21.500L7.500 17', 'K', 2) + O(19.500, 4.500, 2.4, 'Y'), demo: booth(Billes, Table, { seed: 7, from: 1, secs: 8, top: 26, zoom: .98, left: -1 }),
}, Billes, Table);
