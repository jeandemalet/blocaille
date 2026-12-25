// Deux stands autour de dix : des chiffres en l'air à relier, et une chenille de chiffres à percer.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, dot, text } from '../core/stand.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 150, TAU = Math.PI * 2, hue = v => 1 + v % 7, ink = h => h === 3 || h === 4 ? '#16181D' : '#FFFFFF', near = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(px - ax - dx * k, py - ay - dy * k); };
/** Le nombre dans son bloc, un peu penché. */
const chip = (c, x, y, z, h, s, a = 0, col) => { c.save(); c.translate(x, y); c.rotate(a); box(c, -z / 2, -z / 2 + z * .07, z, z, z * .22, 'rgba(0,0,0,.16)'); box(c, -z / 2, -z / 2, z, z, z * .22, col ?? COL[h]); text(c, s, 0, z * .04, z * .62, col ? T.bg : ink(h), { w: 800 }); c.restore(); };
const bubble = (c, x, y, n) => { const w = n > 9 ? 17 : 14, X = clamp(x, w / 2 + 2, 98 - w / 2), Y = Math.max(8, y); box(c, X - w / 2, Y - 6.5, w, 13, 4, n === 10 ? COL[2] : n > 10 ? COL[1] : T.ink); text(c, String(n), X, Y + .4, 8.4, n >= 10 ? '#FFFFFF' : T.bg, { w: 800 }); };

/* ---------- Dix au vol ---------- */
const PULL = 40, R = 7.8, GAIN = [0, 0, 2, 4, 7, 10, 14], STAR = 0, ROCK = -1;
class Vol extends Play {
  constructor(seed) { super(seed, 7201); this.H = H; this.l = []; this.c = 0; this.next = .1; this.n = 0; this.chain = []; this.P = null; this.bits = []; this.last = -9; this.wait = 1.2; this.plan = null; }
  toss(w, v, x) { const { r } = this, up = r.range(92, 128); this.l.push({ w, v, x, vx: r.range(-1.6, 1.6), s: Math.sqrt(2 * PULL * up), a: r.range(-.22, .22), va: r.range(-.12, .12) }); }
  at(o) { const q = this.c - o.w; return [clamp(o.x + o.vx * q, R, 100 - R), H + 11 - o.s * q + PULL * q * q / 2]; }
  recv(k) { const n = this.l.filter(o => o.v === ROCK).length; for (let i = 0; i < k && n + i < 3; i++) this.toss(this.c + .2 + i * .3, ROCK, this.r.range(20, 80)); }
  /** Une volée : de quoi faire dix, et un ou deux intrus. */
  wave() {
    const { r } = this, k = this.n < 2 ? 2 : 2 + r.int(this.n < 6 ? 2 : 3), l = []; let left = 10; for (let i = 0; i < k - 1; i++) { const v = clamp(1 + r.int(Math.min(8, left - (k - 1 - i))), 1, 9); l.push(v); left -= v; } l.push(left); const more = this.n < 2 ? 1 : 1 + r.int(2); for (let i = 0; i < more && l.length < 6; i++) l.push(1 + r.int(8)); if (this.n > 3 && r() < .16) l[l.length - 1] = STAR; const X = r.shuffle([13, 31.5, 50, 68.5, 87]); r.shuffle(l).forEach((v, i) => this.toss(this.c + i * r.range(.05, .2) + (i > 4 ? .7 : 0), v, X[i % 5] + r.range(-1.5, 1.5))); this.n++; this.next = this.c + lerp(2.7, 1.8, Math.min(1, this.t / 50));
  }
  get sum() { let n = 0, star = false; for (const o of this.chain) { n += Math.max(0, o.v); star ||= o.v === STAR; } return star && this.chain.length > 1 && n < 10 ? 10 : n; }
  step(dt) { this.t += dt; this.c += dt * (this.chain.length ? .38 : 1); if (this.c > this.next) this.wave(); this.l = this.l.filter(o => this.c < o.w || this.at(o)[1] < H + 14 || this.chain.includes(o)); this.bits = this.bits.filter(b => this.t - b.t < .5); if (this.t - this.last > 3.2) this.combo = 0; }
  grab(o) {
    if (this.chain.includes(o)) return; const [x, y] = this.at(o); if (o.v === ROCK) { if (this.chain.length) { this.chain = []; this.ev.push(['sfx', 'hit', { vol: .6 }, 'heavy'], ['shake', 5]); } return; }
    this.chain.push(o); const n = this.sum; o.t = this.t; this.ev.push(['note', 2 + this.chain.length * 2], ['burst', hue(o.v), x, y, 4, 130, 5]); if (n < 10) return; const l = this.chain; this.chain = []; this.l = this.l.filter(e => !l.includes(e)); for (const e of l) { const [a, b] = this.at(e); this.bits.push({ x: a, y: b, v: e.v, t: this.t, ok: n === 10 }); this.ev.push(['burst', n === 10 ? hue(e.v) : 8, a, b, 10, 280, 8]); }
    if (n > 10) { this.combo = 0; this.stun = this.t + .75; this.ev.push(['say', `${n}, trop`, x, y - 12, 1], ['sfx', 'bad', {}, 'twice']); return; }
    this.combo = this.t - this.last < 3.2 ? this.combo + 1 : 1; this.last = this.t; this.add(GAIN[Math.min(6, l.length)] + Math.min(4, this.combo - 1), x, y - 6); this.ev.push(['chord', l.length + this.combo], ['ring', 2, x, y, 70], ['sfx', 'slice', { vol: .5 }, 'heavy']); if (l.length > 2) this.ev.push(['send', l.length > 3 ? 2 : 1]);
  }
  sweep(ax, ay, bx, by) { const l = this.l.filter(o => this.c > o.w && !this.chain.includes(o)).map(o => [o, ...this.at(o)]).filter(([, x, y]) => y < H + 5 && near(x, y, ax, ay, bx, by) < R + 1).sort((p, q) => Math.hypot(p[1] - ax, p[2] - ay) - Math.hypot(q[1] - ax, q[2] - ay)); for (const [o] of l) { if (this.out) return; this.grab(o); } }
  down(x, y, id) { if (this.P) return; this.P = { id, x, y }; this.chain = []; this.sweep(x, y, x, y); }
  move(x, y, id) { const p = this.P; if (!p || p.id !== id) return; if (!this.out) this.sweep(p.x, p.y, x, y); p.x = x; p.y = y; }
  up(x, y, id) { if (id >= 0 && this.P?.id !== id) return; this.P = null; this.chain = []; }
  auto() {
    if (this.t < this.wait) return; if (this.plan) { const o = this.plan.shift(); if (o && this.l.includes(o)) { this.grab(o); this.wait = this.t + .2 - this.lv * .08; } if (!this.plan.length) { this.plan = null; this.chain = []; this.wait = this.t + 1.5 - this.lv * .95 + this.rb() * .6; } return; }
    const l = this.l.filter(o => o.v >= 0 && this.c > o.w + .5 && this.at(o)[1] < H - 24 && this.c - o.w < 3.4), S = []; const go = (i, n, p) => { if (n === 10 && p.length > 1) return S.push(p); if (n >= 10 || p.length > 3) return; for (let j = i; j < l.length; j++) go(j + 1, l[j].v === STAR ? p.length ? 10 : 0 : n + l[j].v, [...p, l[j]]); }; go(0, 0, []); if (!S.length) { this.wait = this.t + .15; return; }
    S.sort((a, b) => b.length - a.length); this.plan = [...S[this.rb() < this.lv ? 0 : this.rb.int(S.length)]]; if (this.rb() < .1 * (1 - this.lv)) { const o = l.find(o => !this.plan.includes(o) && o.v > 0); if (o) this.plan.splice(1, 0, o); } this.wait = this.t + .75 - this.lv * .55 + this.rb() * .3;
  }
  look() { const l = []; for (const o of this.l) if (this.c > o.w) { const [x, y] = this.at(o); if (y < H + 5) l.push(x, y, R, o.v < 0 ? 8 : hue(o.v)); } return l; }
}
class VolView extends Stand {
  init() { this.k = 0; }
  ev([k, n]) { if (k === 'chord') for (let i = 0; i < 3; i++) this.g.note(4 + n + i * 2, { vol: .5 }); }
  world(c, s, t, dt) {
    this.k = lerp(this.k, s.chain.length ? 1 : 0, Math.min(1, dt * 12)); for (let i = 0; i < 5; i++) { c.fillStyle = T.cell; c.globalAlpha = .55; c.fillRect(i * 22 - 5, 0, 11, H); } c.globalAlpha = 1; if (this.k > .02) { c.globalAlpha = this.k * .5; c.fillStyle = T.bg; c.fillRect(0, 0, 100, H); c.globalAlpha = 1; }
    if (s.chain.length) { const l = s.chain.map(o => s.at(o)); if (s.P) l.push([s.P.x, s.P.y]); c.lineJoin = 'round'; if (l.length > 1) line(c, T.ink, 2.4, ...l); }
    for (const o of s.l) {
      if (s.c < o.w) continue; const [x, y] = s.at(o), on = s.chain.includes(o), a = o.a + o.va * (s.c - o.w), z = R * 2 * (on ? 1.08 + .16 * (1 - Math.min(1, (s.t - o.t) / .16)) : 1);
      if (o.v === ROCK) { chip(c, x, y, z, 8, '', a); for (const [i, j] of [[-3, -2], [2.4, .6], [-1, 3.2]]) dot(c, x + i, y + j, 1, 'rgba(0,0,0,.24)'); }
      else if (o.v === STAR) { chip(c, x, y, z, 3, '', a, on ? T.ink : COL[3]); c.fillStyle = on ? COL[3] : '#16181D'; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2 + a, d = i & 1 ? 2.3 : 5; c.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } c.fill(); }
      else chip(c, x, y, z, hue(o.v), String(o.v), a, on ? T.ink : undefined);
    }
    for (const b of s.bits) { const u = (s.t - b.t) / .5; c.globalAlpha = 1 - u; const z = R * 2 * (1 + (b.ok ? .7 : -.4) * ease.out(u)); if (b.v > 0) chip(c, b.x, b.y + (b.ok ? 0 : u * u * 40), z, b.ok ? hue(b.v) : 8, String(b.v), 0); c.globalAlpha = 1; }
    if (s.chain.length) { const e = s.at(s.chain.at(-1)), p = s.P ?? { x: e[0], y: e[1] }; bubble(c, p.x, p.y - 21, s.sum); }
  }
}
export const dixvol = stand({
  id: 'dixvol', name: 'Dix au vol', cat: 'calcul', secs: 75, aim: true, rule: 'Relie d\'un trait des chiffres en l\'air qui font dix.',
  how: 'Glisse d\'un chiffre à l\'autre sans lever le doigt : le temps ralentit et le total s\'affiche. À dix tout pile, ils éclatent. Au-dessus, tu perds un instant. Plus il y a de chiffres, plus ça rapporte, et dès trois une pierre part chez un autre. L\'étoile complète n\'importe quel total.',
  art: Q(2, 11, 7, 'R', 1.8) + Q(15, 13, 7, 'B', 1.8) + Q(8.5, 2, 7, 'Y', 1.8) + L('M5.500 14.500L12 5.500L18.500 16.500', 'K', 1.8), demo: booth(Vol, VolView, { seed: 8, from: 9, secs: 7, zoom: .667, left: -25 }),
}, Vol, VolView);

/* ---------- La chenille ----------
 * Des chiffres avancent à la queue leu leu vers le trou. On en lance un dans la file : ce qui se suit et fait dix disparaît, et le devant recule. */
const D = 9.6, CX = 50, CY = 76, SPIN = 1.86, PATH = (() => { const l = []; let len = 0, was = null; for (let i = 0; i <= 2600; i++) { const u = i / 2600, a = -2.2 + u * SPIN * TAU, k = 1 - u * .585, p = [CX + Math.cos(a) * 43.5 * k, CY + Math.sin(a) * 66 * k]; if (was) len += Math.hypot(p[0] - was[0], p[1] - was[1]); while (l.length <= len) l.push(p); was = p; } return l; })(), LONG = PATH.length - 1;
const on = d => { const i = clamp(d | 0, 0, PATH.length - 2), u = d - i, a = PATH[i], b = PATH[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
/** La plus longue suite collée qui fait dix et passe par i. */
const tens = (l, i, m = .9) => { const tight = j => l[j - 1].d - l[j].d < D + m; let best = null; for (let a = i; a >= 0; a--) { let n = 0; for (let b = a; b < l.length; b++) { if (b > a && !tight(b)) break; n += l[b].v; if (n > 10) break; if (n === 10 && b >= i && (!best || b - a > best[1] - best[0])) best = [a, b]; } if (a > 0 && !tight(a)) break; } return best; };
class Chenille extends Play {
  constructor(seed) { super(seed, 7202); this.H = H; this.l = []; this.id = 0; for (let i = 0; i < 13; i++) this.l.push(this.ball(70 - i * D)); this.shot = null; this.rush = 0; this.wait = 1.6; this.aim = null; this.cur = this.draw(); this.nxt = this.draw(); this.kick = 0; this.chain = 0; this.dead = 0; this.join = null; this.a = -1.57; }
  num() { const u = this.r(); return u < .17 ? 1 : u < .34 ? 2 : u < .5 ? 3 : u < .65 ? 4 : u < .78 ? 5 : u < .88 ? 6 : u < .95 ? 7 : 8; }
  ball(d) { return { id: this.id++, v: this.num(), d, x: null, y: null, t: -9 }; }
  /** Le plus souvent, un chiffre qui sert à quelque chose. */
  draw() { const { r, l } = this; if (r() < .76 && l.length > 2) { const ok = []; for (let i = 0; i < l.length; i++) { let n = 0; for (let j = i; j < Math.min(l.length, i + 3); j++) { n += l[j].v; if (n < 10 && n > 1) ok.push(10 - n); } } if (ok.length) return r.pick(ok); } return this.num(); }
  recv(k) { this.rush = Math.max(this.rush, this.t) + .7 * k; this.ev.push(['say', 'Poussée', 50, 60, 1]); }
  burst([a, b]) {
    const { l } = this, n = b - a + 1, gone = l.splice(a, n), [x, y] = on(gone[n >> 1].d); this.chain++; gone.forEach((o, i) => { const [X, Y] = on(o.d); this.ev.push(['burst', hue(o.v), X, Y, 9, 260, 8], ['note', 3 + this.chain * 2 + i]); }); this.add(n * Math.min(4, this.chain) + (n > 3 ? n - 3 : 0), x, y); this.ev.push(['ring', 2, x, y, 60], ['sfx', 'pop', { rate: 1 + this.chain * .1 }, 'heavy']); if (this.chain > 1) this.ev.push(['say', `Enchaînement ${this.chain}`, 50, 52]);
    if (n > 3 || this.chain > 1) this.ev.push(['send', Math.min(3, Math.max(n - 3, this.chain - 1))]); for (let i = 0; i < a; i++) l[i].back = true; this.join = a > 0 && a < l.length ? l[a - 1].id : null;
  }
  step(dt) {
    const t = this.t += dt, { l } = this; if (t < this.dead) return; const v = (t < 1.2 ? 60 : lerp(7, 15, Math.min(1, t / 75))) * (t < this.rush ? 5 : 1); while (!l.length || l.at(-1).d > 0) l.push(this.ball(l.length ? l.at(-1).d - D : 0)); l.at(-1).d += v * dt; let loose = false;
    for (let i = l.length - 2; i >= 0; i--) { const a = l[i], lim = l[i + 1].d + D; if (a.d <= lim) { a.d = lim; if (a.back) { a.back = false; if (this.join === a.id) { this.join = null; this.ev.push(['sfx', 'drop', { vol: .4 }, 'click']); const q = tens(l, i); if (q && q[1] > i) { this.burst(q); return; } this.chain = 0; } } } else if (a.back) { a.d = Math.max(lim, a.d - 75 * dt); loose = true; } }
    if (!loose && !this.shot && this.join === null) this.chain = 0;
    if (l[0].d > LONG - 4) { this.dead = this.stun = t + 1.5; for (const o of l.splice(0, Math.ceil(l.length * .62))) { const [x, y] = on(o.d); this.ev.push(['burst', hue(o.v), x, y, 5, 300, 8]); } this.add(-5, 50, 60); this.ev.push(['say', 'Avalée', 50, 76], ['sfx', 'crash', {}, 'fall'], ['shake', 14]); this.chain = 0; this.shot = null; this.join = null; return; }
    for (let i = 0; i < 3 && this.shot; i++) { const s = this.shot; s.x += s.u * 200 * dt / 3; s.y += s.w * 200 * dt / 3; const h = this.touch(s.x, s.y); if (h) this.put(h, s); else if (s.x < -6 || s.x > 106 || s.y < -6 || s.y > H + 6) this.shot = null; }
  }
  touch(x, y) { let b = null, m = D * .92; for (let i = 0; i < this.l.length; i++) { const [X, Y] = on(this.l[i].d), q = Math.hypot(X - x, Y - y); if (q < m) { m = q; b = i; } } if (b === null) return null; const d = this.l[b].d, [X, Y] = on(d), [U, V] = on(d + 2); return { i: b, front: (x - X) * (U - X) + (y - Y) * (V - Y) > 0 }; }
  /** La bille entre dans la file, et pousse celles de devant. */
  put({ i, front }, s) { const { l } = this, o = { id: this.id++, v: s.v, d: front ? l[i].d + D : l[i].d, x: s.x, y: s.y, t: this.t }; for (let j = front ? i - 1 : i, d = o.d + D; j >= 0 && l[j].d < d; j--) { l[j].d = d; d += D; } const at = front ? i : i + 1; l.splice(at, 0, o); this.shot = null; this.chain = 0; const q = tens(l, at); if (q) this.burst(q); else this.ev.push(['sfx', 'place', { vol: .6 }, 'click']); }
  fire(a) { if (this.shot || this.t < this.dead || this.t < 1.2) return; this.a = a; this.shot = { x: CX, y: CY, u: Math.cos(a), w: Math.sin(a), v: this.cur }; this.cur = this.nxt; this.nxt = this.draw(); this.kick = this.t; this.ev.push(['sfx', 'swish', { vol: .4, rate: 1.5 }, 'click']); }
  swap() { [this.cur, this.nxt] = [this.nxt, this.cur]; this.kick = this.t; this.ev.push(['sfx', 'pick', {}, 'tick']); }
  down(x, y, id) { if (this.aim) return; if (Math.hypot(x - CX, y - CY) < 11) { this.swap(); return; } this.aim = { id, a: Math.atan2(y - CY, x - CX) }; }
  move(x, y, id) { const p = this.aim; if (p && p.id === id && Math.hypot(x - CX, y - CY) > 5) p.a = Math.atan2(y - CY, x - CX); }
  up(x, y, id, off) { const p = this.aim; if (!p || id >= 0 && p.id !== id) return; this.aim = null; if (!off) this.fire(p.a); }
  /** Où finirait un tir dans cette direction, et à quelle distance. */
  ray(a) { const u = Math.cos(a), w = Math.sin(a); for (let d = 12; d < 90; d += 1.6) { const h = this.touch(CX + u * d, CY + w * d); if (h) return { ...h, d }; } return null; }
  worth(h, v) { const l = [...this.l], at = h.front ? h.i : h.i + 1; l.splice(at, 0, { v, d: this.l[h.i].d + (h.front ? .5 : -.5) }); const q = tens(l, at, 2); return q ? q[1] - q[0] + 1 : 0; }
  auto() {
    if (this.t < this.wait || this.shot) return; let best = 0, A = null, other = false; for (let i = 0; i < 72; i++) { const a = i * TAU / 72 + this.rb() * .05, h = this.ray(a); if (!h) continue; const n = this.worth(h, this.cur), m = this.worth(h, this.nxt); if (n > best) { best = n; A = a; other = false; } if (m > best + .5) { best = m; A = a; other = true; } }
    if (other) { this.swap(); this.wait = this.t + .35; return; } if (A === null) { const [x, y] = on(this.l.at(-2)?.d ?? 5); A = Math.atan2(y - CY, x - CX); } this.fire(A + (this.rb() - .5) * (1 - this.lv) * .3); this.wait = this.t + 1.9 - this.lv * 1.2 + this.rb() * .7;
  }
  look() { const l = []; for (const o of this.l) if (o.d > -2) l.push(...on(o.d), D * .52, hue(o.v)); return l; }
}
class ChenilleView extends Stand {
  init() { this.a = -1.57; }
  world(c, s, t, dt) {
    const k = Math.min(1, dt * 22), num = (v, x, y, z) => { dot(c, x, y, z, COL[hue(v)]); text(c, String(v), x, y + z * .07, z * 1.37, ink(hue(v)), { w: 800 }); }; c.lineCap = c.lineJoin = 'round'; for (const [w, col] of [[13.4, T.line], [11.6, T.cell]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i < PATH.length; i += 3) c.lineTo(...PATH[i]); c.stroke(); }
    const [hx, hy] = PATH.at(-1), hot = clamp((s.l[0].d - LONG + 90) / 80, 0, 1); dot(c, hx, hy, 7.2 + hot * Math.sin(s.t * 12) * .7, hot > .3 ? COL[1] : T.line); dot(c, hx, hy, 5.6, T.dark ? '#000' : '#16181D');
    if (s.aim) { const a = s.aim.a, h = s.ray(a), q = h?.d ?? 92; for (let d = 13; d < q - 3; d += 5.5) dot(c, CX + Math.cos(a) * d, CY + Math.sin(a) * d, .9, T.sub); if (h) dot(c, ...on(s.l[h.i].d + (h.front ? D / 2 : -D / 2)), 2.2, T.ink); }
    for (let i = s.l.length - 1; i >= 0; i--) { const o = s.l[i], [x, y] = on(o.d); if (o.d < 0) continue; o.x = o.x === null ? x : lerp(o.x, x, k); o.y = o.y === null ? y : lerp(o.y, y, k); const z = D / 2 * (1 + .25 * (1 - Math.min(1, (s.t - o.t) / .18))); dot(c, o.x, o.y + .7, z, 'rgba(0,0,0,.18)'); num(o.v, o.x, o.y, z); }
    { const [x, y] = PATH[0]; dot(c, x, y, 7.4, T.line); dot(c, x, y, 5.8, T.dark ? '#000' : '#16181D'); }
    { const d = Math.min(LONG, s.l[0].d + D * .92), [x, y] = on(d), [u, w] = on(d - 1.5), a = Math.atan2(y - w, x - u), far = this.fx === undefined || Math.hypot(this.fx - x, this.fy - y) > 40; this.fx = far ? x : lerp(this.fx, x, k); this.fy = far ? y : lerp(this.fy, y, k); const X = this.fx, Y = this.fy; for (const q of [-.7, .7]) { const p = [X + Math.cos(a + q) * 7.6, Y + Math.sin(a + q) * 7.6]; line(c, T.ink, .9, [X, Y], p); dot(c, ...p, 1.2, T.ink); } dot(c, X, Y, 5.2, T.ink); for (const e of [-1, 1]) { const ex = X + Math.cos(a) * 1.4 - Math.sin(a) * e * 2.1, ey = Y + Math.sin(a) * 1.4 + Math.cos(a) * e * 2.1; dot(c, ex, ey, 1.6, T.bg); dot(c, ex + Math.cos(a) * .5, ey + Math.sin(a) * .5, .8, T.ink); } }
    const go = s.aim?.a ?? s.a; this.a += Math.atan2(Math.sin(go - this.a), Math.cos(go - this.a)) * Math.min(1, dt * 20); const u = clamp((s.t - s.kick) / .2, 0, 1), back = (1 - ease.out(u)) * 3; c.save(); c.translate(CX, CY); c.rotate(this.a); box(c, -9 - back, -9, 18, 18, 6, T.ink); box(c, 5 - back, -3.4, 10, 6.8, 2, T.ink); c.restore();
    num(s.cur, CX - Math.cos(this.a) * back, CY - Math.sin(this.a) * back, Math.max(.4, 5.6 * ease.back(u))); num(s.nxt, CX, CY + 15.5, 3.5); if (s.shot) num(s.shot.v, s.shot.x, s.shot.y, D / 2);
  }
}
export const chenille = stand({
  id: 'chenille', name: 'La chenille', cat: 'calcul', secs: 80, aim: true, rule: 'Lance un chiffre dans la file. Ce qui se suit et fait dix disparaît.',
  how: 'La chenille avance vers son trou. Vise du doigt et lâche pour lancer ; touche le canon pour échanger avec le chiffre suivant. Quand un morceau disparaît, le devant recule et peut refaire dix tout seul. Quatre chiffres d\'un coup, ou deux dix d\'affilée, poussent la chenille d\'un autre.',
  art: O(4.4, 16, 3.6, 'R') + O(10.4, 13.2, 3.6, 'Y') + O(16.2, 10, 3.6, 'B') + O(19.4, 4.6, 3.2, 'K') + O(18.6, 4.2, .8, 'Y') + O(20.6, 4.2, .8, 'Y') + L('M11 22V18.500', 'G', 2), demo: booth(Chenille, ChenilleView, { seed: 5, from: 6, secs: 8, zoom: .667, left: -25 }),
}, Chenille, ChenilleView);
