// Deux stands : un ballon à escorter jusqu'en haut, une ligne à remonter pleine de poissons.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const H = 150, TAU = Math.PI * 2;

/* ---------- L'escorte ----------
 * Un ballon monte tout seul. Le doigt tient un bouclier rond qui pousse tout ce qui lui tombe dessus. */
const BX = 50, BY = 112, BR = 7, SR = 6.6, KINDS = ['mur', 'pile', 'roue', 'boulet', 'pluie', 'vé', 'tour', 'pendule', 'tir', 'tir'];
class Escorte extends Play {
  constructor(seed) { super(seed, 7301); this.H = H; this.l = []; this.alt = 0; this.next = 26; this.n = 0; this.gate = []; this.P = { x: BX, y: BY - 22, tx: BX, ty: BY - 22, on: false }; this.streak = 0; this.pop = -9; this.wait = 0; this.last = ''; this.m = 0; }
  /** Un bloc ou une boule. m : son poids ; il flotte tant qu'on ne l'a pas touché. */
  put(x, y, r, c, o = {}) { this.l.push({ x, y, r, c, vx: 0, vy: 0, a: 0, va: 0, m: r * r / 20, box: true, free: false, ...o }); }
  wave() {
    const { r } = this, lv = Math.min(1, this.n / 16), y = -14; let k; do k = this.n < 3 ? ['mur', 'pile', 'tour'][this.n] : r.pick(KINDS); while (k === this.last && this.n > 2); this.last = k; const c = 1 + r.int(7), d = r() < .5 ? -1 : 1; let tall = 10;
    if (k === 'mur') { const h = 1 + (lv > .5 ? 1 : 0); for (let j = 0; j < h; j++) for (let i = 0; i < 10; i++) this.put(5 + i * 10, y - j * 10, 4.8, (c + j - 1) % 7 + 1); tall = h * 10; }
    else if (k === 'pile') { const w = 4 + Math.round(lv * 2), x = BX + r.range(-10, 10); for (let j = 0; j < w; j++) for (let i = 0; i <= j; i++) this.put(x + (i - j / 2) * 10.2, y - (w - 1 - j) * 10.2, 4.8, (c + j - 1) % 7 + 1); tall = w * 10; }
    else if (k === 'tour') { const x = BX + r.range(-5, 5), w = 5 + Math.round(lv * 3); for (let i = 0; i < w; i++) for (const s of [-5, 5]) this.put(x + s, y - i * 10, 4.8, (c + i - 1) % 7 + 1); tall = w * 10; }
    else if (k === 'roue') { const q = 7 + Math.round(lv * 3), R = 20 + lv * 5, o = { cx: BX, cy: y - R, R, w: d * r.range(.7, 1.2 + lv) }; for (let i = 0; i < q; i++) this.put(0, -999, 4.6, i % 2 ? c : c % 7 + 1, { orb: o, q: i / q * TAU, box: false }); tall = R * 2; }
    else if (k === 'boulet') { for (let i = 0; i < 1 + Math.round(lv); i++) this.put(BX + d * r.range(4, 14) * (i ? -1 : 1), y - i * 26, 11, 9, { box: false, m: 15, free: true, vy: 4 }); tall = 24 + lv * 26; }
    else if (k === 'pluie') { const q = 10 + Math.round(lv * 8); for (let i = 0; i < q; i++) this.put(r.range(18, 82), y - i * 7, r.range(3, 4.6), 1 + r.int(7), { box: false, free: true, vx: r.range(-4, 4), vy: 6 }); tall = q * 7; }
    else if (k === 'vé') { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) this.put(BX + s * (4 + i * 8), y - (5 - i) * -8 - 40, 4.6, s < 0 ? c : c % 7 + 1); tall = 48; }
    else if (k === 'tir') { const q = 2 + Math.round(lv * 3); for (let i = 0; i < q; i++) { const g = i % 2 ? d : -d, T = 2.1; this.put(BX + g * 60, y - 4, r.range(4.4, 6.6), c, { box: false, free: true, vx: -g * 60 / T * 1.42, vy: -20, wait: i * .75 }); } tall = 8 + q * 14; }
    else { const o = { cx: BX, cy: y - 8, L: 34, w: r.range(1.5, 2.2), p: r() * 6 }; for (let i = 1; i < 6; i++) this.put(0, -999, i === 5 ? 7 : 3.4, i === 5 ? 9 : 8, { arm: o, k: i / 5, box: false, m: i === 5 ? 6 : 1 }); tall = 30; }
    this.gate.push({ y: y - tall - 6, k }); this.next = this.alt + tall + lerp(37, 15, lv); this.n++;
  }
  recv(k) { for (let i = 0; i < Math.min(2, k); i++) this.put(BX + this.r.range(-16, 16), -14 - i * 24, 10, 9, { box: false, m: 13, free: true, vy: 10 }); this.ev.push(['say', 'Boulet', 50, 14, 1]); }
  get speed() { return lerp(21, 46, Math.min(1, this.t / 60)); }
  step(dt) {
    const t = this.t += dt; if (this.out) { this.l = this.l.filter(o => (o.y += 60 * dt) < H + 20 && o.y > -90); return; } const v = this.speed * dt, S = this.P; this.alt += v; if (this.alt > this.next) this.wave(); const q = Math.hypot(S.tx - S.x, S.ty - S.y), m = Math.min(q, 260 * dt), ox = S.x, oy = S.y; if (q > .01) { S.x += (S.tx - S.x) / q * m; S.y += (S.ty - S.y) / q * m; } S.vx = (S.x - ox) / dt; S.vy = (S.y - oy) / dt;
    const m1 = Math.floor(this.alt / 12); if (m1 > this.m) { this.score += m1 - this.m; this.m = m1; }
    const seen = new Set(); for (const o of this.l) { const c = o.orb ?? o.arm; if (c && !seen.has(c)) { seen.add(c); c.cy += v; if (o.arm) c.p += c.w * dt; } if (o.orb && !o.free) { o.q += c.w * dt; o.x = c.cx + Math.cos(o.q) * c.R; o.y = c.cy + Math.sin(o.q) * c.R; } else if (o.arm && !o.free) { const a = Math.sin(c.p) * 1.15; o.x = c.cx + Math.sin(a) * c.L * o.k; o.y = c.cy + Math.cos(a) * c.L * o.k; } else if (o.wait > 0) o.wait -= dt; else { o.y += v; if (o.free) { o.vy += 46 * dt; o.vx *= 1 - .35 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; if (o.x < o.r && o.vx < 0 || o.x > 100 - o.r && o.vx > 0) { if (o.in) { o.vx *= -.72; o.va *= -1; } } else o.in = true; } } }
    this.l = this.l.filter(o => o.y < H + 16 && o.x > -20 && o.x < 120); const l = this.l; for (let i = 0; i < l.length; i++) {
      const a = l[i]; if (a.y > -12) { const dx = a.x - S.x, dy = a.y - S.y, d = Math.hypot(dx, dy) || .01, e = a.r + SR - d; if (e > 0) { const x = dx / d, y = dy / d, w = Math.max(0, (S.vx - a.vx) * x + (S.vy - a.vy) * y), k = clamp(3 / a.m, .3, 1); if (!a.free || w > 25) { this.ev.push(['sfx', 'hit', { vol: clamp(w / 260, .08, .4), rate: 1.3 }, 'tick']); } a.free = true; a.x += x * e; a.y += y * e; a.vx += x * (w * 1.05 * k + 10); a.vy += y * (w * 1.05 * k + 10); a.va = clamp(a.vx * .08, -6, 6); } }
      for (let j = i + 1; j < l.length; j++) { const b = l[j]; if (!a.free && !b.free) continue; const dx = b.x - a.x, dy = b.y - a.y, s = a.r + b.r; if (Math.abs(dx) > s || Math.abs(dy) > s) continue; const d = Math.hypot(dx, dy) || .01, e = s - d; if (e <= 0) continue; const x = dx / d, y = dy / d, M = a.m + b.m, w = (a.vx - b.vx) * x + (a.vy - b.vy) * y; if (e > .3 || w > 4) { a.free = b.free = true; } a.x -= x * e * b.m / M; a.y -= y * e * b.m / M; b.x += x * e * a.m / M; b.y += y * e * a.m / M; if (w > 0) { const J = 1.35 * w * a.m * b.m / M; a.vx -= x * J / a.m; a.vy -= y * J / a.m; b.vx += x * J / b.m; b.vy += y * J / b.m; a.va += x * .8; b.va -= x * .8; } }
      if (Math.hypot(a.x - BX, a.y - BY) < a.r * (a.box ? 1.02 : .96) + BR - 1) return this.burst();
    }
    for (const g of [...this.gate]) { g.y += v; if (g.y > BY + 6) { this.gate.splice(this.gate.indexOf(g), 1); this.streak++; this.add(2 + Math.min(8, this.streak), BX, BY - 14); this.ev.push(['note', Math.min(15, 3 + this.streak), .8], ['ring', 2, BX, BY, 60]); if (this.streak % 4 === 0) { this.ev.push(['say', `${this.streak} d'affilée`, 50, 60], ['send', this.streak > 7 ? 2 : 1]); } } }
  }
  burst() { this.pop = this.t; this.streak = 0; this.stun = this.t + 1.5; this.gate = []; this.next = this.alt + 34; for (const o of this.l) { o.free = true; } this.ev.push(['burst', 0, BX, BY, 26, 420, 9], ['sfx', 'boom', { vol: .6, rate: 1.5 }, 'fall'], ['shake', 12]); }
  down(x, y, id) { if (this.P.on) return; this.P.on = true; this.P.id = id; this.P.ax = this.P.tx - x; this.P.ay = this.P.ty - y; if (Math.hypot(this.P.ax, this.P.ay) > 16) this.P.ax = 0, this.P.ay = -9; this.move(x, y, id); } move(x, y, id) { const p = this.P; if (!p.on || p.id !== id) return; p.tx = clamp(x + p.ax, 2, 98); p.ty = clamp(y + p.ay, 4, H - 4); } up(x, y, id) { if (id < 0 || this.P.id === id) this.P.on = false; }
  auto() {
    if (this.t < this.wait) return; this.wait = this.t + .04 + (1 - this.lv) * .2; let b = null, top = 1e9; for (const o of this.l) { if (o.y > BY + 10 || o.y < 8) continue; const tt = (BY - o.y) / (this.speed + Math.max(0, o.vy)), x = o.x + o.vx * tt * .7, q = Math.abs(x - BX) - o.r - BR; if (q > 5) continue; const d = Math.hypot(o.x - BX, o.y - BY) + q; if (d < top) { top = d; b = o; } } const p = this.P, e = (1 - this.lv) * 15; if (!b) { p.tx = lerp(p.tx, BX, .2); p.ty = lerp(p.ty, BY - 26, .2); return; }
    const s = b.x >= BX ? 1 : -1, low = b.y > BY - 40; p.tx = clamp(b.x - s * (low ? b.r + 2 : 1) + (this.rb() - .5) * e, 3, 97) + (low ? s * 7 : 0); p.ty = clamp(b.y + (low ? 2 : b.r + 3) + (this.rb() - .5) * e, 6, BY - 12);
  }
  look() { const l = [BX, BY, BR, 1]; for (const o of this.l) if (o.y > -5) l.push(o.x, o.y, o.r, o.c); l.push(this.P.x, this.P.y, SR, 8); return l; }
}
class EscorteView extends Stand {
  init() { this.cl = Array.from({ length: 7 }, (_, i) => [(i * 37 + 11) % 100, i * 26, 6 + i * 5 % 6]); }
  world(c, s, t, dt) {
    for (const [x, y, r] of this.cl) { const Y = (y + s.alt * .45) % 185 - 18; c.fillStyle = T.cell; for (const [a, b, k] of [[0, 0, 1], [-1, .3, .7], [1, .25, .75]]) { c.beginPath(); c.arc(x + a * r, Y + b * r, r * k, 0, 7); c.fill(); } } for (const g of s.gate) if (g.y > -4) { c.globalAlpha = .5; for (let i = 0; i < 10; i++) { c.fillStyle = T.line; c.fillRect(i * 10 + 2, g.y, 6, .9); } c.globalAlpha = 1; }
    const arms = new Map(); for (const o of s.l) if (o.arm && !o.free) arms.set(o.arm, o); for (const [a, o] of arms) line(c, T.sub, 1.2, [a.cx, a.cy], [a.cx + (o.x - a.cx) / o.k, a.cy + (o.y - a.cy) / o.k]);
    for (const o of s.l) { const col = o.c === 9 ? T.ink : COL[o.c]; if (o.box) { const z = o.r * 1.9; c.save(); c.translate(o.x, o.y); c.rotate(o.a); box(c, -z / 2, -z / 2, z, z, 1.9, col); box(c, -z / 2 + 1.3, -z / 2 + 1.2, z - 2.6, 1.3, .6, 'rgba(255,255,255,.28)'); c.restore(); } else { dot(c, o.x, o.y, o.r, col); c.globalAlpha = .3; dot(c, o.x - o.r * .32, o.y - o.r * .36, o.r * .24, '#fff'); c.globalAlpha = 1; } }
    if (!s.out || s.stun - s.t < .55) { const k = s.out ? ease.back(clamp(1 - (s.stun - s.t) / .55, 0, 1)) : 1, y = BY + Math.sin(s.t * 2.2) * .7, x = BX, col = COL[SLOT[this.g.id] ?? 1]; c.save(); c.translate(x, y); c.scale(k, k); line(c, T.sub, .6, [0, BR + 1], [Math.sin(s.t * 3) * 1.4, BR + 6], [Math.sin(s.t * 3 + 1) * 1.6, BR + 12]); c.fillStyle = shade(col, -.18); c.beginPath(); c.moveTo(-1.6, BR + 2); c.lineTo(1.6, BR + 2); c.lineTo(0, BR - 1); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, BR, BR * 1.12, 0, 0, 7); c.fill(); c.globalAlpha = .4; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-2.5, -3, 1.4, 2.4, .5, 0, 7); c.fill(); c.globalAlpha = 1; c.restore(); }
    const p = s.P; c.globalAlpha = .16; dot(c, p.x, p.y, SR + 2, T.ink); c.globalAlpha = 1; dot(c, p.x, p.y, SR, T.ink); dot(c, p.x, p.y, SR - 1.7, T.panel); dot(c, p.x, p.y, 2.2, T.ink); if (s.t < 2.6 && !this.demo) text(c, 'Tiens le bouclier', 50, 52, 6.4, T.ink, { w: 700 });
  }
}
export const escorte = stand({
  id: 'escorte', name: 'L\'escorte', secs: 75, aim: true, rule: 'Ton ballon monte. Pousse du doigt tout ce qui va le toucher.',
  how: 'Tiens le bouclier rond et ouvre le passage. Chaque obstacle franchi rapporte, et de plus en plus tant que le ballon tient. Quatre d\'affilée envoient un boulet chez un autre. S\'il éclate, la série repart de zéro.',
  art: O(12, 15, 4.6, 'R') + L('M12 19.600V23', 'G', 1.2) + L('M6.500 9.500A7 7 0 0 1 17.500 9.500', 'K', 2) + Q(1, 2, 5, 'B', 1) + Q(9.5, 1, 5, 'Y', 1) + Q(18, 2.5, 5, 'O', 1), demo: booth(Escorte, EscorteView, { seed: 9, from: 4, secs: 7, top: 20, zoom: .78, left: -14 }),
}, Escorte, EscorteView);

/* ---------- La pêche ----------
 * L'hameçon plonge : on évite les poissons pour aller profond. Au premier touché, il remonte, et là on en accroche le plus possible. */
const FISH = [[4.4, 7, 1], [5.2, 5, 2], [6.2, 3, 4], [7.4, 1, 7], [8.8, 6, 12]], DEEP = [0, 40, 95, 165, 250], SEA = 34, CAP = 12, FLOOR = 330;
class Peche extends Play {
  constructor(seed) { super(seed, 7302); this.H = H; this.d = 0; this.x = 50; this.tx = 50; this.hold = []; this.st = 'haut'; this.at = .6; this.fish = []; this.far = 0; this.caught = []; this.wait = 0; this.v = 0; this.swing = 0; this.stock(400); }
  stock(to) {
    const { r } = this; while (this.far < to) {
      this.far += r.range(6.5, 10.5); const d = this.far + 14, s = r() < .5 ? -1 : 1; let k = 0; for (let i = 0; i < 5; i++) if (d > DEEP[i] && r() < .55) k = i;
      if (d > 60 && r() < .07) this.fish.push({ d, x: r.range(12, 88), k: -1, s, v: r.range(5, 12), p: r() * 9 }); else this.fish.push({ d, x: r.range(8, 92), k, s, v: r.range(7, 14 + d * .03), p: r() * 9 });
    }
  }
  recv(k) { for (let i = 0; i < k; i++) this.fish.push({ d: Math.max(20, this.d + (this.st === 'remonte' ? -50 - i * 20 : 62 + i * 22)), x: clamp(this.x + (i ? 20 : 0), 10, 90), k: -1, s: this.r() < .5 ? -1 : 1, v: 14, p: 0, tmp: true }); this.ev.push(['say', 'Méduse', 50, 44, 1]); }
  step(dt) {
    const t = this.t += dt, { r } = this; for (const f of this.fish) { if (f.gone || Math.abs(f.d - this.d) > 170) continue; f.x += f.s * f.v * dt; if (f.x > 104) f.s = -1; else if (f.x < -4) f.s = 1; f.y = f.k < 0 ? Math.sin(t * 1.6 + f.p) * 5 : 0; }
    const m = clamp(this.tx - this.x, -150 * dt, 150 * dt); this.x += m; this.swing = lerp(this.swing, clamp(m / dt / 150, -1, 1), Math.min(1, dt * 9));
    if (this.st === 'haut') { if (t < this.at) return; this.st = 'plonge'; this.v = 22; this.ev.push(['sfx', 'splash', { vol: .4 }, 'click']); }
    if (this.st === 'plonge') { this.v = Math.min(64, this.v + 20 * dt); this.d += this.v * dt; const f = this.near(2.4); if (f || this.d > FLOOR) { this.st = 'remonte'; this.v = 0; this.ev.push(['shake', 5], ['sfx', 'hit', { vol: .4 }, 'heavy']); if (f) this.take(f); else this.ev.push(['say', 'Le fond', 50, 60]); } return; }
    this.v = Math.min(62 + this.d * .04, this.v + 60 * dt); this.d -= this.v * dt; if (this.hold.length < CAP) { const f = this.near(5.5); if (f) this.take(f); } if (this.d > 0) return;
    this.d = 0; this.st = 'haut'; const l = this.hold, sum = l.reduce((a, k) => a + FISH[k][2], 0); this.at = t + .5 + l.length * .05; this.caught = l.map((k, i) => ({ k, t: t + i * .05, x: this.x, i })); this.hold = [];
    if (l.length) { this.add(sum, this.x, 26); this.ev.push(['sfx', 'splash', { vol: .7 }, 'heavy'], ['burst', 5, this.x, SEA, 14, 300, 7]); if (l.length >= 7) this.ev.push(['send', l.length >= CAP ? 2 : 1], ['say', l.length >= CAP ? 'Ligne pleine' : 'Belle prise', 50, 58]); }
    this.fish = this.fish.filter(f => !f.tmp); for (const f of this.fish) if (f.gone) { f.gone = false; f.x = r.range(8, 92); f.s = r() < .5 ? -1 : 1; }
  }
  near(m) { for (const f of this.fish) { if (f.gone || this.t < (f.shy ?? 0)) continue; const q = f.k < 0 ? 4.6 : FISH[f.k][0]; if (Math.abs(f.d + (f.y ?? 0) - this.d) < q * .5 + m - 1 && Math.abs(f.x - this.x) < q + m - 2) return f; } return null; }
  take(f) {
    if (f.k < 0) { const n = this.hold.length, k = n - Math.ceil(n / 2); this.hold.length = Math.ceil(n / 2); f.shy = this.t + 3; this.ev.push(['sfx', 'zap', { vol: .7 }, 'twice'], ['shake', 9]); if (k) this.ev.push(['say', `−${k} poisson${k > 1 ? 's' : ''}`, this.x, 60, 1]); return; }
    f.gone = true; this.hold.push(f.k); this.hop = this.t; this.ev.push(['note', 2 + this.hold.length]);
  }
  down(x, y, id) { this.p = id; this.tx = clamp(x, 5, 95); } move(x, y, id) { if (this.p === id) this.tx = clamp(x, 5, 95); }
  auto() {
    if (this.t < this.wait) return; this.wait = this.t + .04 + (1 - this.lv) * .1; const l = this.fish.filter(f => !f.gone && Math.abs(f.d - this.d) < 60);
    if (this.st === 'plonge') {
      let b = this.x, top = -1e9; for (let x = 8; x <= 92; x += 6) { let q = -Math.abs(x - this.x) * .12; for (const f of l) { const e = f.d - this.d; if (e < -4 || e > 44) continue; const tt = e / Math.max(30, this.v), X = f.x + f.s * f.v * tt, w = Math.abs(X - x) - (f.k < 0 ? 5 : FISH[f.k][0]) - 3; if (w < 4) q -= (5 - w) * (1.6 - e / 32); } q += this.rb() * (1 - this.lv) * 16; if (q > top) { top = q; b = x; } } this.tx = b; return;
    }
    if (this.st !== 'remonte' || this.hold.length >= CAP) { this.tx = 50; return; }
    let b = null, top = 0; for (const f of l) { const e = this.d - f.d; if (e < 2 || e > 40 || f.k < 0) continue; const tt = e / Math.max(20, this.v), X = f.x + f.s * f.v * tt, D = Math.abs(X - this.x); if (D > tt * 130 + 5) continue; const w = (FISH[f.k][2] + 2) / (1 + D * .04 + e * .05); if (w > top) { top = w; b = X; } } if (b !== null) this.tx = clamp(b + (this.rb() - .5) * (1 - this.lv) * 14, 5, 95);
  }
  look() { const cam = Math.max(0, this.d - 40), l = [this.x, SEA + this.d - cam, 4, 9]; for (const f of this.fish) if (!f.gone) { const y = SEA + f.d - cam; if (y > SEA - 5 && y < H) l.push(f.x, y, f.k < 0 ? 4 : FISH[f.k][0] * .8, f.k < 0 ? 4 : FISH[f.k][1]); } return l; }
}
/** Un poisson, l'avant vers la droite, sa valeur sur le flanc. */
function fish(c, k, x, y, a, dir, wag, s = 1) {
  const [r, col] = FISH[k], C = COL[col], w = r * 1.05 * s, h = r * (k === 2 ? .82 : k === 3 ? .56 : .66) * s; c.save(); c.translate(x, y); c.rotate(a); c.scale(dir, 1); c.fillStyle = shade(C, -.16); c.beginPath(); c.moveTo(-w * .7, 0); c.lineTo(-w * 1.5, -h * .8 + wag * h * .5); c.lineTo(-w * 1.28, wag * h * .3); c.lineTo(-w * 1.5, h * .8 + wag * h * .5); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(-w * .4, -h * .7); c.quadraticCurveTo(0, -h * 1.65, w * .4, -h * .7); c.fill(); c.fillStyle = C; c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.fill(); if (k === 1 || k === 4) { c.save(); c.clip(); c.fillStyle = shade(C, .3); for (const q of [-.55, -.05]) c.fillRect(w * q, -h, w * .2, h * 2); c.restore(); }
  dot(c, w * .56, -h * .2, r * .2 * s, '#fff'); dot(c, w * .62, -h * .2, r * .1 * s, '#16181D'); c.restore();
}
const blend = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(k, 0, 1)))).join()})`; };
class PecheView extends Stand {
  init() { this.cam = 0; this.bub = Array.from({ length: 16 }, (_, i) => [(i * 61 + 13) % 100, i * 27 % 160, .5 + i % 4 * .3]); }
  world(c, s, t, dt) {
    const want = s.st === 'remonte' ? s.d - 74 : s.d - 36; this.cam = lerp(this.cam, Math.max(0, want), 1 - Math.exp(-dt * (this.demo ? 60 : 7))); if (Math.abs(this.cam - want) > 60) this.cam = Math.max(0, want); const Y = d => SEA + d - this.cam, top = Y(0), k = this.cam / 260, up = T.dark ? '#2B5468' : '#A9D3DF', lo = T.dark ? '#10182E' : '#33549A';
    if (top > 0) { c.fillStyle = T.panel; c.fillRect(0, 0, 100, top + 2); } const g = c.createLinearGradient(0, Math.max(0, top), 0, H); g.addColorStop(0, blend(up, lo, k)); g.addColorStop(1, blend(up, lo, k + .42)); c.fillStyle = g; c.beginPath(); if (top > -4) { c.moveTo(0, top); for (let x = 0; x <= 100; x += 4) c.lineTo(x, top + Math.sin(x * .16 + s.t * 2) * .9); c.lineTo(100, H); c.lineTo(0, H); c.fill(); } else c.fillRect(0, 0, 100, H);
    c.fillStyle = 'rgba(255,255,255,.2)'; for (const [x, y, r] of this.bub) { const v = ((y - this.cam * .8 - s.t * 9) % 165 + 165) % 165; if (v < top + 3) continue; c.beginPath(); c.arc(x + Math.sin(s.t * 2 + y) * 1.5, v, r, 0, 7); c.fill(); }
    for (let d = 50; d <= 300; d += 50) { const y = Y(d); if (y > 4 && y < H) { c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, y, 5, .8); text(c, d / 10 + ' m', 7, y + .4, 4.2, 'rgba(255,255,255,.6)', { w: 700, al: 'left' }); } } const fl = Y(FLOOR + 8); if (fl < H + 6) { c.fillStyle = T.dark ? '#5B5140' : '#D9C08E'; c.beginPath(); c.moveTo(0, H + 1); for (let x = 0; x <= 100; x += 5) c.lineTo(x, fl + Math.sin(x * .13) * 3); c.lineTo(100, H + 1); c.fill(); }
    // La barque suit le fil, la ligne part du bout de la canne
    const bx = clamp(s.x, 14, 86), by = top + Math.sin(s.t * 1.8) * .7, hx = s.x, hy = Y(s.d) + (s.st === 'haut' ? -4 : 0); if (top > -30) {
      const col = COL[SLOT[this.g.id] ?? 1], R = Math.sin(s.t * 1.8 + 1) * .03; c.save(); c.translate(bx - 9, by); c.rotate(R); line(c, T.sub, .9, [2, -9], [9, -17]); c.fillStyle = col; c.beginPath(); c.moveTo(-13, -4); c.lineTo(12, -4); c.quadraticCurveTo(10, 4.5, 4, 4.5); c.lineTo(-7, 4.5); c.quadraticCurveTo(-12, 4, -13, -4); c.fill(); c.fillStyle = shade(col, -.2); c.fillRect(-13.6, -5.2, 26.4, 1.9); box(c, -4.4, -13, 7.4, 8, 1.9, col); dot(c, -.6, -10.4, 1.4, '#fff'); dot(c, 2, -10.4, 1.4, '#fff'); dot(c, -.1, -10.2, .7, '#16181D'); dot(c, 2.4, -10.2, .7, '#16181D'); c.restore();
      line(c, T.dark ? '#D8DCE4' : '#4A4F5C', .45, [bx, by - 17], [hx, Math.min(hy - 2.5, top)], [hx, hy - 2.5]);
    } else line(c, 'rgba(255,255,255,.7)', .45, [hx, 0], [hx, hy - 2.5]);
    for (const f of s.fish) { if (f.gone) continue; const y = Y(f.d + (f.y ?? 0)); if (y < -12 || y > H + 12) continue; if (f.k < 0) { this.jelly(c, f.x, y, s.t + f.p, s.t < (f.shy ?? 0)); continue; } fish(c, f.k, f.x, y, 0, f.s, Math.sin(s.t * 9 + f.p)); text(c, FISH[f.k][2], f.x - f.s * FISH[f.k][0] * .18, y + .2, FISH[f.k][0] * .78, f.k === 2 ? '#16181D' : '#fff', { w: 800 }); }
    // La grappe au bout du fil
    s.hold.forEach((q, i) => { const last = i === s.hold.length - 1, z = last ? Math.max(.05, ease.back(clamp((s.t - s.hop) / .22, 0, 1))) : 1, a = i * 2.4, R = 2.5 + Math.sqrt(i) * 3.4; fish(c, q, hx + Math.cos(a) * R - s.swing * 2, hy + 4 + Math.abs(Math.sin(a)) * R * 1.1 + i * .5, -Math.PI / 2 + Math.cos(a) * .7 + s.swing * .4 + Math.sin(s.t * 16 + i * 2) * .14, 1, Math.sin(s.t * 20 + i), z * .85); });
    c.save(); c.translate(hx, hy); c.rotate(s.swing * .35); c.lineCap = 'round'; c.strokeStyle = s.st === 'plonge' ? '#fff' : COL[3]; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, -2.6); c.lineTo(0, 1.4); c.arc(-1.9, 1.4, 1.9, 0, 2.7); c.stroke(); dot(c, 0, -3, 1, c.strokeStyle); c.restore(); if (s.st === 'remonte') { const n = s.hold.length; text(c, n >= CAP ? 'Plein' : `${n} sur ${CAP}`, 94, H - 7, 6, '#fff', { w: 800, al: 'right' }); }
    // La pêche saute dans la barque
    for (const q of s.caught) { const u = (s.t - q.t) / .5; if (u < 0 || u > 1) continue; const x = lerp(q.x, bx - 12 + q.i % 4 * 2, u), y = lerp(top, by - 4, u) - Math.sin(u * Math.PI) * 20; fish(c, q.k, x, y, u * 6 + q.i, 1, 0, .85 * (1 - u * .4)); }
    if (s.t < 2.8 && !this.demo) text(c, 'Évite, puis attrape tout', 50, 122, 6.4, '#fff', { w: 700 });
  }
  jelly(c, x, y, t, off) { const w = 4.8 + Math.sin(t * 3.2) * .6; c.globalAlpha = off ? .3 : .92; c.lineCap = 'round'; for (let i = -1.5; i < 2; i++) { c.strokeStyle = shade(COL[4], -.12); c.lineWidth = .8; c.beginPath(); c.moveTo(x + i * 2, y + 1); c.quadraticCurveTo(x + i * 2 + Math.sin(t * 4 + i) * 2, y + 4.5, x + i * 2.2 + Math.sin(t * 4 + i + 1) * 1.6, y + 8.4); c.stroke(); } c.fillStyle = COL[4]; c.beginPath(); c.ellipse(x, y + 1, w, 5.4, 0, Math.PI, TAU); c.closePath(); c.fill(); dot(c, x - 1.6, y - 1.4, .8, '#16181D'); dot(c, x + 1.6, y - 1.4, .8, '#16181D'); c.globalAlpha = 1; }
}
export const peche = stand({
  id: 'peche', name: 'La pêche', secs: 80, aim: true, rule: 'Plonge en évitant les poissons, puis remonte en les attrapant tous.',
  how: 'Glisse le doigt pour guider l\'hameçon. Il descend tant que rien ne le touche : plus il va profond, plus les poissons valent cher. Au premier contact il remonte, et tu en accroches douze au plus. Sept prises envoient une méduse chez un autre, qui fait lâcher la moitié de la ligne.',
  art: L('M12 1.500V13.500A3 3 0 0 1 6 13.500', 'K', 1.8) + P('M13 18C15 14.500 19 14.500 20.500 18C19 21.500 15 21.500 13 18Z', 'O') + P('M13.800 18L10 15.500V20.500Z', 'O') + O(18.4, 17.2, .8, 'K') + L('M2 5H8.500M15.500 5H22', 'B', 1.8), demo: booth(Peche, PecheView, { seed: 4, from: .4, secs: 8, top: 8 }),
}, Peche, PecheView);
