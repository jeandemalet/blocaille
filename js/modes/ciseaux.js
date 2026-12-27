// Deux stands : des rubans de chiffres à couper pile à dix, et une bille qui peint tout le labyrinthe.
import { Play, Stand, stand, booth, clamp, lerp, rng, mix, T, COL, SLOT, box, dot, text, rrect } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line, eyes } from '../core/mini.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const H = 150, hue = v => 1 + v % 7, ink = h => h === 3 || h === 4 ? '#16181D' : '#FFFFFF';

/* ---------- Ciseaux ----------
 * Des rubans de chiffres descendent vers la broyeuse. Un trait du doigt coupe : ce qui tombe doit faire dix. */
const TW = 23, TH = 16.5, SAW = 139, WAYS = [[30, 70], [19, 50, 81]], FIN = 60;
class Ciseaux extends Play {
  constructor(seed) { super(seed, 7401); this.H = H; this.rb3 = 0; this.rush = -9; this.l = [0, 1, 2].map(i => ({ i, y: 52 - i * 22, x: WAYS[0][i] ?? 81, v: [], cuts: [], to: [], r: rng(mix(seed, 7410 + i)), n: 0, jam: -9 })); this.bits = []; this.trail = []; this.P = null; this.wait = 1.4; for (const b of this.l) this.feed(b); }
  /** cuts : la longueur de chaque morceau, dans l'ordre ; to : ce qu'il doit faire. Les deux premiers rubans font toujours dix, le troisième porte son propre nombre, qui change à chaque morceau. */
  feed(b) { while (b.v.length < 14) { const { r } = b, k = b.n++ < 2 ? 2 : 2 + r.int(b.n < 5 ? 2 : 3), to = b.i === 2 ? r.pick([7, 8, 9, 11, 12, 13, 14, 15]) : 10; let l, left; do { l = []; left = to; for (let i = 0; i < k - 1; i++) { const v = clamp(1 + r.int(Math.min(9, Math.max(1, left - (k - 1 - i)))), 1, 9); l.push(v); left -= v; } } while (left < 1 || left > 9); l.push(left); b.to.push(to); b.v.push(...r.shuffle(l)); b.cuts.push(k); } }
  get on() { return this.t < 22 ? 2 : 3; }
  recv(k) { this.rush = Math.max(this.t, this.rush) + 2.5 + k * 1.5; this.ev.push(['say', 'Plus vite', 50, 40, 1]); }
  step(dt) {
    const t = this.t += dt, n = this.on; if (t > FIN && !this.late) { this.late = t; this.ev.push(['say', 'Tout compte double', 50, 62, 1], ['sfx', 'go', { vol: .5 }, 'heavy']); } this.rb3 = clamp((t - 22) / .8, 0, 1); this.bits = this.bits.filter(b => t - b.t < 1.1); if (this.out) return; const base = lerp(8, 17, Math.min(1, t / 60)) * (t < this.rush ? 1.8 : 1);
    for (const b of this.l) { if (b.i >= n) continue; b.x = lerp(WAYS[0][b.i] ?? 104, WAYS[1][b.i], ease.io(this.rb3)); b.y += base * (1 + 3.4 * clamp(1 - b.y / 100, 0, 1)) * dt; if (b.y < SAW) continue; const k = this.drop(b), h = this.cutOff(b, k); this.combo = 0; this.add(-2, b.x, SAW - 14); this.bits.push({ ...h, saw: true }); this.ev.push(['burst', hue(h.l[0]), b.x, SAW - 3, 16, 260, 8], ['sfx', 'crash', { vol: .5, rate: 1.3 }, 'twice'], ['shake', 8]); }
  }
  drop(b) { return b.cuts[0]; }
  /** Les k premiers chiffres s'en vont. */
  cutOff(b, k) { const h = { x: b.x, y: b.y, l: b.v.splice(0, k), t: this.t, d: this.r() < .5 ? -1 : 1 }; b.y -= k * TH; b.cuts.shift(); b.to.shift(); b.toT = this.t; this.feed(b); return h; }
  pay(v, x, y) { this.add(v * (this.late ? 2 : 1), x, y); }
  cut(b, y) {
    const j = Math.round((b.y - y) / TH); if (j < 1 || j > b.v.length || b.y - j * TH < -4 || this.out) return false; let n = 0; for (let i = 0; i < j; i++) n += b.v[i]; const Y = b.y - j * TH;
    if (n !== b.to[0]) { b.jam = this.t; b.bad = j; this.combo = 0; this.stun = this.t + .7; this.ev.push(['say', String(n), b.x, Y, 1], ['sfx', 'bad', {}, 'twice']); return false; }
    const h = this.cutOff(b, j); this.bits.push(h); this.combo++; this.pay(j + Math.min(5, this.combo >> 1) + (b.i === 2 ? 1 : 0), b.x, Y + j * TH / 2); this.ev.push(['note', 2 + Math.min(12, this.combo)], ['sfx', 'slice', { vol: .6, rate: 1.1 }, 'click'], ['ring', hue(h.l[0]), b.x, Y + j * TH / 2, 60]); if (this.combo % 5 === 0) this.ev.push(['send', this.combo > 9 ? 2 : 1]); return true;
  }
  down(x, y, id) { this.P = { id, x, y, X: x, Y: y, n: 0, ok: 0 }; this.trail = [[x, y, this.t]]; }
  move(x, y, id) {
    const p = this.P; if (!p || p.id !== id) return; this.trail.push([x, y, this.t]); if (this.trail.length > 24) this.trail.shift(); for (const b of this.l) { if (b.i >= this.on || (p.x - b.x) * (x - b.x) > 0 || x === p.x) continue; const k = (b.x - p.x) / (x - p.x); p.n++; if (this.cut(b, p.y + (y - p.y) * k)) p.ok++; if (p.ok === 2) { p.ok = 0; this.pay(5, 50, y - 10); this.ev.push(['say', 'Double', 50, Math.max(16, y - 22)]); } } p.x = x; p.y = y;
  }
  up(x, y, id) { const p = this.P; this.P = null; if (!p || p.id !== id || p.n || Math.hypot(x - p.X, y - p.Y) > 5) return; const b = this.l.find(b => b.i < this.on && Math.abs(b.x - x) < TW / 2 + 3); if (b) this.cut(b, y); }
  auto() {
    if (this.t < this.wait) return; let b = null; for (const o of this.l) if (o.i < this.on && o.y - o.cuts[0] * TH > 1 && (!b || o.y - o.cuts[0] * 6 > b.y - b.cuts[0] * 6)) b = o; if (!b) return; const k = b.cuts[0]; this.wait = this.t + (.35 + k * .22) * lerp(2.5, .8, this.lv) * (.7 + this.rb() * .7); const j = this.rb() < (1 - this.lv) * .16 ? Math.max(1, k + (this.rb() < .5 ? -1 : 1)) : k; this.trail = [-1, 0, 1].map(i => [b.x + i * 16, b.y - j * TH - i * 2, this.t]); this.cut(b, b.y - j * TH);
  }
  look() { const l = []; for (const b of this.l) if (b.i < this.on) for (let i = 0; i < b.v.length; i++) { const y = b.y - (i + .5) * TH; if (y < 0) break; l.push(b.x, y, 8, hue(b.v[i])); } return l; }
}
class CiseauxView extends Stand {
  tile(c, x, y, v, head, tail) { const h = hue(v), C = COL[h]; c.fillStyle = C; c.beginPath(); c.roundRect(x - TW / 2, y, TW, TH + .15, [tail ? 2.6 : 0, tail ? 2.6 : 0, head ? 2.6 : 0, head ? 2.6 : 0]); c.fill(); c.fillStyle = shade(C, -.2); for (const s of [-1, 1]) for (const q of [.25, .75]) { c.beginPath(); c.arc(x + s * (TW / 2 - 2.1), y + TH * q, .95, 0, 7); c.fill(); } text(c, String(v), x, y + TH / 2 + .5, 11.4, ink(h), { w: 800 }); }
  seam(c, x, y) { c.fillStyle = T.panel; for (let i = 0; i < 6; i++) c.fillRect(x - TW / 2 + 1.1 + i * 3.7, y - .45, 2.2, .9); }
  world(c, s, t) {
    c.fillStyle = T.cell; for (let i = 0; i < 3; i++) for (const b of s.l) { const y = (s.t * 14 + i * 50) % 150; if (b.i < s.on) { c.globalAlpha = .7; c.beginPath(); c.moveTo(b.x - 4, y); c.lineTo(b.x + 4, y); c.lineTo(b.x, y + 5); c.fill(); c.globalAlpha = 1; } }
    const hot = Math.max(...s.l.filter(b => b.i < s.on).map(b => b.y)) > SAW - 24; for (const b of s.l) { if (b.i >= s.on) continue; const x = b.x + (s.t - b.jam < .45 ? Math.sin((s.t - b.jam) * 60) * 2 * (1 - (s.t - b.jam) / .45) : 0); for (let i = 0; i < b.v.length; i++) { const y = b.y - (i + 1) * TH; if (y < -TH) break; this.tile(c, x, y, b.v[i], i === 0, false); if (i) this.seam(c, x, y + TH); } if (s.t - b.jam < .6 && b.bad) line(c, COL[1], 1.4, [x - TW / 2 - 3, b.y - b.bad * TH], [x + TW / 2 + 3, b.y - b.bad * TH]); }
    // La broyeuse, au bas, tourne plus vite quand un ruban s'approche
    for (let i = 0; i < 9; i++) { const x = i * 12.5, a = s.t * (hot ? 7 : 2.4) * (i % 2 ? -1 : 1); c.save(); c.translate(x, SAW + 5); c.rotate(a); c.fillStyle = hot ? COL[1] : i % 2 ? T.sub : shade(T.dark ? '#5A606C' : '#A9AFBA', -.1); c.beginPath(); for (let j = 0; j < 16; j++) { const r = j % 2 ? 7.6 : 5.6, q = j / 16 * Math.PI * 2; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.fill(); dot(c, 0, 0, 1.7, T.panel); c.restore(); } box(c, -2, SAW + 7.5, 104, 10, 0, T.ink);
    for (const b of s.bits) { const u = s.t - b.t, n = b.l.length; if (b.saw) { if (u > .35) continue; c.save(); c.beginPath(); c.rect(0, 0, 100, SAW + 4); c.clip(); c.translate(0, u * 200); b.l.forEach((v, i) => this.tile(c, b.x + Math.sin(u * 70 + i) * 1.4, b.y - (i + 1) * TH, v)); c.restore(); continue; } const cy = b.y - n * TH / 2, k = 1 - clamp((u - .55) / .5, 0, 1); c.save(); c.globalAlpha = k; c.translate(b.x + b.d * u * 26, cy - u * 34 + u * u * 190); c.rotate(b.d * u * 2.6); c.scale(1 + Math.sin(Math.min(1, u * 5) * Math.PI) * .12, 1); b.l.forEach((v, i) => { this.tile(c, 0, n * TH / 2 - (i + 1) * TH, v, i === 0, i === n - 1); if (i) this.seam(c, 0, n * TH / 2 - i * TH); }); c.restore(); }
    box(c, -2, -2, 104, 8, 0, T.ink); for (const b of s.l) if (b.i < s.on) { const o = b.i === 2, z = o ? 1 + .25 * Math.max(0, 1 - (s.t - (b.toT ?? -9)) * 4) : 1, h = 12.5 * z; box(c, b.x - TW / 2 - 2.5, 1.6, TW + 5, h, 3.4, s.t < s.rush ? COL[1] : o ? COL[3] : T.ink); text(c, String(b.to[0]), b.x, 1.6 + h / 2 + .4, 9 * z, s.t < s.rush ? '#fff' : o ? '#16181D' : T.bg, { w: 800 }); } if (s.late) text(c, 'x2', 34.5, 18, 6, COL[1], { w: 800 }); const l = s.trail.filter(p => s.t - p[2] < .16); if (l.length > 1) { for (let i = 1; i < l.length; i++) line(c, T.ink, .6 + i / l.length * 1.8, l[i - 1], l[i]); }
    if (s.t < 3 && !this.demo) text(c, 'Coupe ce qui fait dix', 50, 118, 6.6, T.ink, { w: 700 });
  }
}
export const ciseaux = stand({
  id: 'ciseaux', name: 'Ciseaux', cat: 'calcul', secs: 75, aim: true, rule: 'Coupe chaque ruban au bon endroit : le bout qui tombe doit faire dix.',
  how: 'Passe le doigt en travers du ruban, entre deux chiffres. Tout ce qui est en dessous s\'en va, et ça doit faire dix pile. Deux rubans coupés d\'un seul geste, c\'est cinq points de plus. Cinq bonnes coupes d\'affilée accélèrent les rubans d\'un autre. Un troisième ruban arrive en route : lui, il porte son propre nombre, qui change à chaque coupe. La fin compte double.',
  art: Q(8, 1, 8, 'Y', 1) + Q(8, 9, 8, 'O', 1) + Q(8, 18, 8, 'B', 1) + L('M2 20L21 14M2 14.500L21 19.500', 'K', 1.8) + O(2.6, 21.4, 1.8, 'R') + O(2.6, 13, 1.8, 'R'), demo: booth(Ciseaux, CiseauxView, { seed: 8, from: 6, secs: 7, top: 0 }),
}, Ciseaux, CiseauxView);

/* ---------- Le rouleau ----------
 * La bille file jusqu'au mur et peint tout sur son passage. Quand plus une case n'est blanche, labyrinthe suivant. */
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], SPEED = 30;
/** Un labyrinthe creusé par des glissades, d'où l'on peut toujours tout peindre. */
function carve(r, W, Hc, goal) {
  for (let go = 0; go < 200; go++) {
    const g = new Uint8Array(W * Hc), at = (x, y) => x < 0 || y < 0 || x >= W || y >= Hc ? 2 : g[y * W + x]; let x = r.int(W), y = r.int(Hc), last = -1, n = 1; const start = y * W + x; g[start] = 1;
    for (let k = 0; k < 60 && n < goal; k++) { const opts = []; for (let d = 0; d < 4; d++) { if (last >= 0 && d % 2 === last % 2) continue; const [dx, dy] = DIR[d]; for (let l = 1; ; l++) { if (at(x + dx * l, y + dy * l) === 2) break; if (l > 1 && at(x + dx * (l + 1), y + dy * (l + 1)) !== 1) opts.push([d, l]); if (l > 7) break; } } if (!opts.length) break; const [d, l] = r.pick(opts), [dx, dy] = DIR[d]; for (let i = 1; i <= l; i++) { const q = (y + dy * i) * W + x + dx * i; if (!g[q]) { g[q] = 1; n++; } } x += dx * l; y += dy * l; if (at(x + dx, y + dy) === 0) g[(y + dy) * W + x + dx] = 2; last = d; }
    if (n < goal * .8) continue; for (let i = 0; i < g.length; i++) if (g[i] === 2) g[i] = 0; const m = { W, H: Hc, g, start, n, go: new Map() }; if (fine(m)) return m;
  }
  return null;
}
/** Où mène une glissade, et ce qu'elle peint. */
const slide = (m, p, d) => { const l = []; let x = p % m.W, y = p / m.W | 0; const [dx, dy] = DIR[d]; for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= m.W || y >= m.H || !m.g[y * m.W + x]) return l; l.push(y * m.W + x); } };
function fine(m) {
  const seen = new Set([m.start]), all = new Set([m.start]), back = new Map(), q = [m.start]; for (const p of q) for (let d = 0; d < 4; d++) { const l = slide(m, p, d); if (!l.length) continue; for (const i of l) all.add(i); const e = l.at(-1); if (!back.has(e)) back.set(e, []); back.get(e).push(p); if (!seen.has(e)) { seen.add(e); q.push(e); } }
  if (all.size < m.n) return false; const home = new Set([m.start]), k = [m.start]; for (const p of k) for (const o of back.get(p) ?? []) if (!home.has(o)) { home.add(o); k.push(o); } return home.size === seen.size;
}
class Rouleau extends Play {
  constructor(seed) { super(seed, 7402); this.H = H; this.seed = seed; this.n = 0; this.was = null; this.wait = .8; this.build(); }
  build() { const k = this.n, W = Math.min(9, 5 + (k + 1 >> 1)), Hc = Math.min(11, 6 + (k >> 1)), r = rng(mix(this.seed, 7500 + k)); this.m = carve(r, W, Hc, Math.min(52, 14 + k * 5)) ?? carve(r, 6, 7, 16); this.ink = new Float64Array(W * Hc).fill(-1); this.p = this.m.start; this.x = this.p % this.m.W; this.y = this.p / this.m.W | 0; this.run = null; this.q = []; this.left = this.m.n; this.born = this.t; this.moves = 0; this.paint(this.p, true); }
  paint(i, first) { if (this.ink[i] >= 0) return false; this.ink[i] = this.t; this.left--; if (!first) this.score++; return true; }
  recv(k) { const l = []; for (let i = 0; i < this.ink.length; i++) if (this.ink[i] >= 0 && i !== this.p) l.push(i); for (const i of this.r.shuffle(l).slice(0, 2 + k * 2)) { this.ink[i] = -1; this.left++; } this.ev.push(['say', 'Effacé', 50, 24, 1]); }
  turn(d) { if (this.q.length < 2 && this.t > this.born + .25) this.q.push(d); }
  step(dt) {
    this.t += dt; if (this.done) { if (this.t < this.done) return; this.done = 0; this.n++; this.was = { m: this.m, ink: this.ink, n: this.n - 1, t: this.t }; this.build(); this.ev.push(['sfx', 'swish', { vol: .5 }]); return; }
    if (!this.run) { while (this.q.length) { const d = this.q.shift(), l = slide(this.m, this.p, d); if (!l.length) { this.ev.push(['sfx', 'tap', { vol: .3, rate: .7 }, 'tick']); continue; } this.run = { d, l, u: 0, i: 0, new: 0 }; this.moves++; this.ev.push(['sfx', 'swish', { vol: .22, rate: 1.5 }]); break; } if (!this.run) return; }
    const e = this.run, s = this.p; e.u += SPEED * dt; while (e.i < e.l.length && e.u >= e.i + .5) if (this.paint(e.l[e.i++])) e.new++; const k = Math.min(e.u, e.l.length), [dx, dy] = DIR[e.d]; this.x = s % this.m.W + dx * k; this.y = (s / this.m.W | 0) + dy * k; if (e.u < e.l.length) return;
    this.p = e.l.at(-1); this.hit = this.t; this.hd = e.d; this.run = null; this.ev.push(['sfx', 'place', { vol: .25, rate: 1.2 }, 'tick']); if (e.new) this.ev.push(['note', Math.min(14, 2 + Math.round((1 - this.left / this.m.n) * 12)), .45]); if (this.left) return;
    const v = 8 + Math.min(12, this.n * 2); this.add(v, 50, 60); this.done = this.t + .75; this.ev.push(['chord', this.n], ['burst', this.tone, 50, 72, 26, 420, 10], ['sfx', 'win', { vol: .35 }, 'heavy']); if (this.n % 2) this.ev.push(['send', 1 + (this.n > 4 ? 1 : 0)]);
  }
  get tone() { return [1, 2, 3, 6, 5, 7][this.n % 6]; }
  down(x, y, id) { this.P = { id, x, y }; }
  move(x, y, id) { const p = this.P; if (!p || p.id !== id) return; const dx = x - p.x, dy = y - p.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 5.5) return; const d = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3; p.x = x; p.y = y; if (d === p.d && this.t - p.t < .16) { p.t = this.t; return; } p.d = d; p.t = this.t; this.turn(d); }
  up(x, y, id) { if (this.P?.id === id) this.P = null; }
  /** Le chemin le plus court vers une case encore blanche. */
  auto() {
    if (this.t < this.wait || this.run || this.done || this.t < this.born + .3) return; this.wait = this.t + lerp(.62, .2, this.lv) * (.6 + this.rb() * .8); if (this.rb() < (1 - this.lv) * .4) return this.turn(this.rb() * 4 | 0); const from = new Map([[this.p, null]]), q = [this.p]; for (const p of q) for (let d = 0; d < 4; d++) { const l = slide(this.m, p, d); if (!l.length) continue; if (l.some(i => this.ink[i] < 0)) { let e = p, k = d; while (from.get(e)) [e, k] = from.get(e); return this.turn(k); } const o = l.at(-1); if (!from.has(o)) { from.set(o, [p, d]); q.push(o); } }
  }
  look() { const { m } = this, a = [], b = []; for (let y = 0; y < m.H; y++) { let u = 0, v = 0; for (let x = 0; x < m.W; x++) { const i = y * m.W + x; if (m.g[i]) u |= 1 << x; if (this.ink[i] >= 0) v |= 1 << x; } a.push(u); b.push(v); } return [m.W, m.H, this.tone, this.x, this.y, ...a, ...b]; }
}
class RouleauView extends Stand {
  ev([k, n]) { if (k === 'chord') for (let i = 0; i < 3; i++) this.g.note(5 + n % 5 + i * 2, { vol: .5 }); }
  key(e) { const d = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key); if (d >= 0) this.s.turn(d); }
  /** Un labyrinthe creusé dans la planche ; la peinture gagne chaque case en rond. */
  board(c, m, ink, tone, now, X, Y, z) {
    const at = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.g[y * m.W + x], C = COL[tone], D = T.dark, floor = D ? '#0F1115' : '#D3D7DF', wall = D ? '#050608' : '#AEB4C0';
    c.beginPath(); for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (at(x, y)) c.rect(X + x * z - .1, Y + y * z - .1, z + .2, z + .2); c.fillStyle = floor; c.fill(); c.save(); c.clip();
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const t = ink[y * m.W + x]; if (t < 0) continue; const u = clamp((now - t) / .2, 0, 1); c.fillStyle = C; if (u >= 1) c.fillRect(X + x * z - .1, Y + y * z - .1, z + .2, z + .2); else { c.beginPath(); c.arc(X + (x + .5) * z, Y + (y + .5) * z, z * (.5 + .3 * u), 0, 7); c.fill(); } }
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (at(x, y) && !at(x, y - 1)) { c.fillStyle = ink[y * m.W + x] >= 0 ? shade(C, -.3) : wall; c.fillRect(X + x * z - .1, Y + y * z - .1, z + .2, z * .24); } c.restore();
  }
  fit(m) { const z = Math.min(92 / m.W, 126 / m.H); return [50 - m.W * z / 2, 76 - m.H * z / 2, z]; }
  world(c, s) {
    const u = ease.io(clamp((s.t - s.born) / .35, 0, 1)); c.fillStyle = T.panel; if (s.was && u < 1) { const [X, Y, z] = this.fit(s.was.m); this.board(c, s.was.m, s.was.ink, [1, 2, 3, 6, 5, 7][s.was.n % 6], s.t, X - u * 110, Y, z); } const { m } = s, [X0, Y, z] = this.fit(m), X = X0 + (s.was ? (1 - u) * 110 : 0), wave = s.done ? 1 - (s.done - s.t) / .75 : 0; c.save(); if (wave) { const k = 1 + Math.sin(Math.min(1, wave * 2) * Math.PI) * .035; c.translate(50, 76); c.scale(k, k); c.translate(-50, -76); } this.board(c, m, s.ink, s.tone, s.t, X, Y, z);
    if (wave) for (let i = 0; i < m.g.length; i++) if (m.g[i]) { const x = i % m.W, y = i / m.W | 0, q = clamp(wave * 2.4 - (x + y) / (m.W + m.H), 0, 1), a = Math.sin(q * Math.PI) * .5; if (a > 0) { c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(X + x * z, Y + y * z, z, z); } }
    // La bille s'étire dans sa course et s'écrase contre le mur
    const e = s.run, h = s.t - (s.hit ?? -9), R = z * .4, bx = X + (s.x + .5) * z, by = Y + (s.y + .56) * z, col = COL[SLOT[this.g.id] ?? 1]; let sx = 1, sy = 1; if (e) { const k = Math.min(.45, e.u * .2); if (e.d % 2) { sy = 1 + k; sx = 1 - k * .5; } else { sx = 1 + k; sy = 1 - k * .5; } } else if (h < .22) { const k = Math.sin(h / .22 * Math.PI) * .28; if (s.hd % 2) { sy = 1 - k; sx = 1 + k; } else { sx = 1 - k; sy = 1 + k; } }
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(bx, by + R * .28, R * sx, R * sy, 0, 0, 7); c.fill(); c.save(); c.translate(bx, by - R * .1); c.scale(sx, sy); dot(c, 0, 0, R * 1.08, '#fff'); dot(c, 0, 0, R * .92, col); const d = DIR[e?.d ?? s.hd ?? 1]; eyes(c, d[0] * R * .15, -R * .1 + d[1] * R * .1, R * .34, d[0], d[1]); c.restore(); c.restore();
    if (s.t < 3 && !this.demo) text(c, 'Glisse pour lancer la bille', 50, 143, 6, T.ink, { w: 700 });
  }
}
/** En petit : les cases et la peinture, en deux masques par ligne. */
const peek = (c, m, x, y, s) => { c.save(); rrect(c, x, y, s, s, 4); c.fillStyle = T.cell; c.fill(); if (m) { const [, W, h, tone, bx, by, ...l] = m, z = Math.min(s * .92 / W, s * .92 / h), X = x + (s - W * z) / 2, Y = y + (s - h * z) / 2; for (let j = 0; j < h; j++) for (let i = 0; i < W; i++) { if (!(l[j] >> i & 1)) continue; c.fillStyle = l[h + j] >> i & 1 ? COL[tone] : T.dark ? '#0F1115' : '#B9BFCA'; c.fillRect(X + i * z, Y + j * z, z + .3, z + .3); } dot(c, X + (bx + .5) * z, Y + (by + .5) * z, z * .42, T.ink); } c.restore(); };
export const rouleau = stand({
  id: 'rouleau', name: 'Le rouleau', cat: 'tete', secs: 80, aim: true, peek, rule: 'Lance la bille de mur en mur jusqu\'à peindre toutes les cases.',
  how: 'Un glissement du doigt et la bille file jusqu\'au prochain mur. Chaque case peinte vaut un point, un labyrinthe terminé bien plus. On ne peut jamais rester coincé. Un labyrinthe sur deux efface de la peinture chez un autre.',
  art: P('M2 2H22V8H8V22H2Z', 'R') + P('M8 8H22V22H16V14H8Z', 'G') + O(5, 19, 3, 'K') + O(5, 19, 1.8, 'Y'), demo: booth(Rouleau, RouleauView, { seed: 6, from: .2, secs: 7, top: 26 }),
}, Rouleau, RouleauView);
