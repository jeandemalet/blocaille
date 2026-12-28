// Catapulte : une main de boulets par château, à lancer dans l'ordre qu'on veut, et tout s'écroule pour de vrai.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text, rrect } from '../core/stand.js';
import { Corps, Monde } from '../core/corps.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 112, U = 7, GY = 99, G = 14, STEP = 1 / 60, SX = 2, SY = 2.3, TOPV = 17.5, PULL = 32, BALL = [[0, 0, .44, .24], [0, 0, .24, .44], [0, 0, .36, .36]];
/** Ce dont un château est fait : demi-largeur, demi-hauteur, poids. */
const MAT = { post: [.2, .75, .5], beam: [1.32, .17, .5], rock: [.5, .5, 1.5], guard: [.42, .42, .6], keg: [.4, .5, .7], deck: [3.3, .17, .4], crate: [.5, .5, .45], king: [.48, .48, .6] }, KEYS = Object.keys(MAT);
/** Les boulets : vitesse, grosseur, poids. */
const SHOT = { rond: [1, 1, 2.6], lourd: [.9, 1.35, 7], bombe: [1, 1, 2], trio: [1, .92, 2.4], or: [1, 1, 3.2] }, PLANS = ['pont', 'pyramide', 'donjon', 'muraille', 'tours', 'poudre'];
class Siege extends Play {
  constructor(seed) { super(seed, 9700); this.H = H; this.n = 0; this.id = 1; this.acc = 0; this.aim = null; this.ready = 0; this.shots = 0; this.walls = 0; this.wind = -9; this.late = []; this.plans = rng(mix(seed, 971)).shuffle([...PLANS]); this.big = false; this.build(); }
  put(k, x, y, o) { const [w, h, d] = MAT[k]; return this.W.add(new Corps([[0, 0, w, h]], { x, y: y + h, d, fr: .7, id: this.id++, k, ...o })); }
  /** Un nouveau château : le premier est simple, les autres suivent un ordre tiré au sort, et la forteresse finit la partie. */
  build() {
    const { n } = this, r = rng(mix(this.seed, 977 + n)), W = this.W = new Monde(-G, 12); this.id = 1; W.add(new Corps([[0, 0, 40, 1]], { fixed: true, id: 0, y: -1, x: 10, base: true, fr: .9 })); let g = 0;
    const guard = (x, y) => { this.put('guard', x, y, { c: g++, blink: r() * 4 }); }, king = (x, y) => { this.put('king', x, y, { c: g++, blink: r() * 4 }); }, some = (k, ...l) => l.forEach(([x, y]) => this.put(k, x, y)), floor = (x, y) => { some('post', [x - .98, y], [x + .98, y]); some('beam', [x, y + 1.5]); return y + 1.84; };
    this.big = this.t > 50 && !this.fort; const kind = !n ? 'tours' : this.big ? 'forteresse' : this.plans[(n - 1) % 6], s = r.range(-.5, .5); if (this.big) this.fort = true; this.kind = kind;
    if (kind === 'tours') { const m = n ? 2 : 1 + r.int(2), X = m > 1 ? [7.8, 11.6] : [r.range(7.4, 11.8)]; for (const o of X) { const x = o + r.range(-.4, .4), f = 1 + r.int(n ? 3 : 1); let y = 0; for (let i = 0; i < f; i++) { if (r() < .5 || !n) guard(x, y); else if (r() < .4) some('rock', [x, y]); y = floor(x, y); } guard(x + r.range(-.4, .4), y); } }
    else if (kind === 'pont') { const x = 9.6 + s; floor(x - 2.1, 0); floor(x + 2.1, 0); some('deck', [x, 1.84]); guard(x, 0); if (r() < .5) some('keg', [x - 2.1, 0]); else guard(x + 2.1, 0); const y = 2.18; for (const o of r.shuffle([-2.4, -.8, .8, 2.4]).slice(0, 3)) guard(x + o, y); }
    else if (kind === 'pyramide') { const x = 9.4 + s; for (let i = 0; i < 4; i++) for (let k = 0; k < 4 - i; k++) { const X = x + (k - (3 - i) / 2) * 1.06, e = r(); if (i === 3) king(X, i); else if (i && e < .28 && g < 3) guard(X, i); else some(e > .9 ? 'keg' : 'crate', [X, i]); } if (g < 3) guard(x + 3.4, 0); guard(x - 3.2, 0); }
    else if (kind === 'donjon') { const x = 9.8 + s; let y = 0; for (let i = 0; i < 4; i++) { if (i % 2 === 0 || r() < .4) guard(x, y); y = floor(x, y); } king(x, y); some('rock', [x - 1.8, 0], [x + 1.8, 0]); some(r() < .5 ? 'keg' : 'crate', [x - 1.8, 1]); }
    else if (kind === 'muraille') { const h = 3 + r.int(3); for (let i = 0; i < h; i++) some('rock', [6 + s, i]); const y = floor(9.2 + s, 0); guard(9.2 + s, 0); guard(9.2 + s, y); guard(7.3 + s, 0); guard(11.6 + s, 0); some('rock', [12.8 + s, 0]); }
    else if (kind === 'poudre') { const x = 9.4 + s; floor(x - 2.3, 0); some('keg', [x - 2.3, 0]); guard(x - 2.3, 1.84); some('crate', [x, 0], [x, 1]); guard(x, 2); guard(x - 4.1, 0); const y = floor(x + 2.3, 0); some('keg', [x + 2.3, 0]); guard(x + 2.3, y); floor(x + 2.3, y); guard(x + 2.3, y + 1.84); }
    else { for (const x of [6.8, 9.6, 12.4]) floor(x, 0); guard(6.8, 0); some('keg', [9.6, 0]); guard(12.4, 0); some('deck', [9.6, 1.84]); let y = 2.18; for (const x of [7.4, 11.8]) guard(x, y); y = floor(9.6, y); king(9.6, y); some('crate', [9.6, 2.18]); }
    this.deal(n); this.born = this.t; this.ready = this.t + .55; this.end = 0; this.quiet = 0; this.hit = 0; this.late = []; const k = this.walls; this.walls = 0; if (k) this.recv('mur', k); if (this.big) this.ev.push(['say', 'La forteresse, ×2 !', 50, 20, 7], ['sfx', 'warn', { vol: .5 }, 'heavy']); this.n++;
  }
  /** La main de boulets : la même pour tous, château par château. */
  deal(n) { const r = rng(mix(this.seed, 1741 + n)), l = r.shuffle(['lourd', 'bombe', 'trio']); this.hand = (n ? this.big ? ['rond', ...l] : ['rond', l[0], r() < .22 ? 'or' : l[1]] : ['rond', 'rond', l[0]]).map(k => ({ k, used: false })); this.sel = 0; }
  get left() { return this.hand.filter(h => !h.used).length; }
  get max() { return this.hand.length; }
  /** Un mur de pierre tombé du ciel, devant le château. */
  recv(e, k = 1) {
    if (e === 'vent') { this.wind = this.t + 14; this.ev.push(['say', 'Vent de face', 50, 44, 5], ['sfx', 'swish', { vol: .5, rate: .5 }]); return; }
    if (this.end) { this.walls = Math.min(3, this.walls + k); return; } const l = this.W.l.filter(b => b.wall).length; for (let i = 0; i < k * 2 && l + i < 5; i++) this.put('rock', 4.1, 6 + (l + i) * 1.4, { wall: true }); this.W.wake(); this.quiet = 0; this.ev.push(['say', 'Un mur pour toi', 50, 44, 1]);
  }
  get guards() { return this.W.l.filter(b => b.k === 'guard' || b.k === 'king'); }
  /** Le trio qui vole encore d'un bloc. */
  get fly() { return this.W.l.find(b => b.ball === 'trio' && !b.cut && this.t - b.at < 2.5); }
  down(x, y, id) {
    if (this.hold !== undefined) return; const f = this.fly; if (f) { this.cut(f); return; }
    if (y > GY && x < 2 + this.max * 13) { const i = Math.floor((x - 2) / 13); if (i >= 0 && !this.hand[i].used) { this.sel = i; this.chose = true; this.ev.push(['sfx', 'tick', { vol: .6 }, 'tick']); } }
    this.hold = id; this.from = [x, y]; this.aim = null;
  }
  move(x, y, id) { if (id !== this.hold || !this.from) return; const dx = this.from[0] - x, dy = y - this.from[1], d = Math.hypot(dx, dy); this.aim = d < 4 || dx < -3 && dy < 3 ? null : { a: clamp(Math.atan2(dy, dx), -.35, 1.5), p: clamp((d - 3) / PULL, .15, 1) }; }
  up(x, y, id, off) { if (id !== this.hold && id !== -1) return; const e = this.aim; this.hold = undefined; this.from = null; this.aim = null; if (e && !off) this.fire(e); }
  speed(p, k = this.hand[this.sel].k) { return TOPV * (.35 + p * .65) * SHOT[k][0]; }
  ball(k, x, y, vx, vy, z, o) { return this.W.add(new Corps(BALL.map(l => l.map(v => v * z)), { x, y, d: SHOT[k][2], fr: .6, id: this.id++, vx, vy, w: -5, ball: k, z, at: this.t, ...o })); }
  fire({ a, p }) {
    if (this.t < this.ready || !this.left || this.end) return; const h = this.hand[this.sel], v = this.speed(p); h.used = true; this.gold = h.k === 'or'; this.shots++; this.hit = 0; this.ready = this.t + .7; this.shot = this.t; this.quiet = 0; this.W.wake(); this.ball(h.k, SX, SY, Math.cos(a) * v, Math.sin(a) * v, SHOT[h.k][1]); this.sel = Math.max(0, this.hand.findIndex(h => !h.used)); this.ev.push(['sfx', 'swish', { vol: .6, rate: h.k === 'lourd' ? .6 : .8 }, 'heavy']);
  }
  /** Le trio s'ouvre en trois. */
  cut(b) { b.cut = true; this.W.l = this.W.l.filter(e => e !== b); for (const e of [-1, 0, 1]) this.ball('trio', b.x, b.y + e * .62, b.vx * 1.06, b.vy + e * 3.2, .66, { cut: true }); this.ev.push(['sfx', 'zap', { vol: .4, rate: 1.4 }, 'click'], ['ring', 6, b.x * U, GY - b.y * U, 60]); }
  /** Tout ce qui est près vole ; les gardes tombent, les tonneaux suivent. */
  boom(x, y, R) {
    const W = this.W; W.wake(); this.quiet = 0; this.ev.push(['burst', 7, x * U, GY - y * U, 24, 380, 11], ['ring', 7, x * U, GY - y * U, 140], ['sfx', 'boom', { vol: .7 }], ['shake', 9]);
    for (const b of [...W.l]) { if (b.base || !W.l.includes(b)) continue; const dx = b.x - x, dy = b.y - y + .3, d = Math.max(.4, Math.hypot(dx, dy)); if (d > R) continue; const k = (1 - d / R) * 13; if (b.k === 'keg') { this.late.push([this.t + .14, b]); continue; } if ((b.k === 'guard' || b.k === 'king') && d < R * .72) { this.pop(b); continue; } if ((b.k === 'post' || b.k === 'crate') && d < R * .5) { this.ev.push(['casse', b.x, b.y, b.a, b.k]); W.l = W.l.filter(e => e !== b); continue; } b.vx += dx / d * k; b.vy += dy / d * k; b.w += (dx > 0 ? -1 : 1) * k * .4; }
  }
  pop(b) { const [x, y] = [b.x * U, GY - b.y * U], v = (b.k === 'king' ? 5 : 0) + Math.min(3, ++this.hit); this.W.l = this.W.l.filter(e => e !== b); this.W.wake(); this.add(v * (this.big ? 2 : 1) * (this.gold ? 2 : 1), x, y - 5); this.ev.push(['paf', b.x, b.y, b.c], ['note', 3 + this.hit * 2, .8], ['sfx', b.k === 'king' ? 'done' : 'pop', { vol: .6 }, 'heavy']); }
  step(dt) {
    this.t += dt; this.acc += dt; if (this.acc < STEP - 1e-6) return; this.acc -= STEP; const { W } = this;
    if (this.t < this.wind) for (const b of W.l) if (b.ball && b.y > 1 && this.t - b.at < 2) b.vx -= 5 * STEP;
    while (this.late.length && this.t > this.late[0][0]) { const b = this.late.shift()[1]; if (W.l.includes(b)) { W.l = W.l.filter(e => e !== b); this.boom(b.x, b.y, b.ball ? 2.7 : 2.5); } }
    if (this.quiet < 8) {
      const gone = new Set(), split = new Set(); for (let i = 0; i < 2; i++) { W.step(STEP / 2); for (const [a, b, v, x, y] of W.hits) { if (this.t - this.born > .5) for (const [e, o] of [[a, b], [b, a]]) { const big = o.ball === 'lourd'; if ((e.k === 'guard' || e.k === 'king') && v > (o.ball ? 2 : 4.3)) gone.add(e); else if ((e.k === 'post' || e.k === 'beam' || e.k === 'crate' || e.k === 'deck') && v > (big ? 5 : o.ball ? 8.5 : 12)) split.add(e); else if (e.k === 'keg' && v > (o.ball ? 2.5 : 5) && !this.late.some(l => l[1] === e)) this.late.push([this.t + .05, e]); else if (e.ball === 'bombe' && !e.lit) { e.lit = true; this.late.push([this.t, e]); } } if (v > 2) this.ev.push(['choc', v, x, y]); } }
      let still = true; for (const b of W.l) { if (b.base) continue; if (b.x > 16.5 || b.x < -2 || b.y < -2) (b.k === 'guard' || b.k === 'king' ? gone : split).add(b); else if (b.rest < .2) still = false; } for (const b of split) { if (!W.l.includes(b)) continue; if (b.x < 16.5 && b.x > -2 && !b.ball) this.ev.push(['casse', b.x, b.y, b.a, b.k]); W.l = W.l.filter(e => e !== b); W.wake(); } for (const b of gone) if (W.l.includes(b)) this.pop(b); this.quiet = still ? this.quiet + 1 : 0;
    }
    if (this.end) { if (this.t > this.end) this.build(); return; } const g = this.guards.length; if (!g) { const used = this.max - this.left, k = 1 + this.left * 2; this.add(k * (this.big ? 2 : 1), 50, 33); this.ev.push(['say', this.left ? 'Château rasé' : 'De justesse', 50, 22], ['ring', 3, 50, 60, 160], ['sfx', 'done', { vol: .8 }, 'heavy']); if (used < 2) this.ev.push(['send', 'mur']); else if (used < 3 && (this.duo = !this.duo)) this.ev.push(['send', 'vent']); this.end = this.t + 1; } else if (!this.left && this.t > this.shot + 1.2 && (this.quiet > 5 || this.t > this.shot + 3.6)) { this.ev.push(['sfx', 'lose', { vol: .4 }]); this.end = this.t + .35; }
  }
  auto() {
    const f = this.fly; if (f && f.x > 5.4 && this.lv > .3) this.cut(f);
    if (this.t < this.ready || this.end || !this.left) return; if (this.quiet < 2 && this.shot > this.born && this.t < this.shot + 1.9) return; this.mind ??= this.t + lerp(1.2, .3, this.lv) + this.rb() * .5; if (this.t < this.mind) { if (this.plan) this.aim = { a: this.plan.a + (this.mind - this.t) * .3, p: this.plan.p * clamp(1.2 - (this.mind - this.t), .3, 1) }; return; }
    if (!this.plan) { const l = this.guards; if (!l.length) return; const free = this.hand.map((h, i) => h.used ? -1 : i).filter(i => i >= 0); this.sel = this.rb.pick(free); const wind = this.t < this.wind ? -5 : 0, b = this.rb() < this.lv ? l.reduce((m, e) => e.x - e.y * .8 < m.x - m.y * .8 ? e : m) : this.rb.pick(l), x = b.x - SX, y = b.y - SY, wall = this.W.l.some(e => e.wall); let a = .5, p = .7 + this.rb() * .3; for (; p <= 1.02; p += .06) { const v = this.speed(p), q = v ** 4 - G * (G * x * x + 2 * y * v * v); if (q < 0) continue; a = Math.atan((v * v + (wall ? 1 : -1) * Math.sqrt(q)) / (G * x)); break; } this.plan = { a: clamp(a + (this.rb() + this.rb() - 1) * lerp(.16, .025, this.lv), -.35, 1.5), p: Math.min(1, p - wind * .012) }; this.mind = this.t + .5; return; }
    const e = this.plan; this.plan = null; this.mind = null; this.aim = null; this.fire(e);
  }
  look() { const l = []; for (const b of this.W.l) if (!b.base) l.push(b.x * U, GY - b.y * U, b.a * 57.3 % 360, b.ball ? 9 : KEYS.indexOf(b.k)); return l; }
}
const WOOD = '#C98A55', HUE = [WOOD, WOOD, COL[8], COL[1], COL[7], WOOD, WOOD, COL[3]];
/** Le signe de chaque boulet, dans sa case comme en vol. */
const TINT = { rond: null, lourd: '#2A2E37', bombe: COL[1], trio: COL[6], or: COL[3] }, NAME = { rond: 'Boulet rond', lourd: 'Boulet lourd : il défonce', bombe: 'Bombe : elle explose', trio: 'Trio : touche en vol', or: 'Boulet d\'or : points doublés' };
/** Le château d'un autre, en petit. */
const peek = (c, m, x, y, s) => { const k = s / H, w = 100 * k, X = x + (s - w) / 2; c.save(); rrect(c, X, y, w, s, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) for (let i = 1; i < m.length; i += 4) { const v = m[i + 3], [a, b] = v === 9 ? [.5, .5] : MAT[KEYS[v]] ?? [.4, .4]; c.save(); c.translate(X + m[i] * k, y + m[i + 1] * k); c.rotate(-m[i + 2] / 57.3); c.fillStyle = v === 9 ? T.ink : HUE[v]; c.fillRect(-a * U * k, -b * U * k, a * U * k * 2, b * U * k * 2); c.restore(); } c.fillStyle = T.sub; c.fillRect(X, y + GY * k, w, s); c.restore(); };
class Champ extends Stand {
  init() { this.bits = []; this.dust = []; }
  bit(x, y, n, col, z, v) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: (Math.random() - .4) * v, vy: Math.random() * v, a: Math.random() * 6, w: (Math.random() - .5) * 14, z: z * (.6 + Math.random() * .7), col, t: 0 }); if (this.bits.length > 90) this.bits.splice(0, 30); }
  ev([k, a, x, y, m]) {
    const g = this.g; if (k === 'choc') { const n = performance.now(); if (n - (this.last ?? 0) > 55) { this.last = n; g.sfx('place', { vol: Math.min(.8, .08 + a * .045), rate: 1.2 - Math.min(.5, a * .03) }); if (a > 5) g.buzz(a > 9 ? 'heavy' : 'click'); } if (a > 6) { for (let i = 0; i < 4; i++) this.dust.push({ x, y, vx: (Math.random() - .5) * 5, vy: Math.random() * 2, r: .2 + Math.random() * .3, t: 0 }); if (a > 9) g.fx.shake(Math.min(9, a * .6)); } }
    else if (k === 'paf') this.bit(a, x, 9, this.hue(y), .34, 9); else if (k === 'casse') { this.bit(a, x, 7, m === 'rock' ? COL[8] : m === 'keg' ? COL[7] : WOOD, .36, 7); g.sfx('hit', { vol: .5, rate: 1.3 }); }
  }
  /** Les gardes portent la couleur des autres. */
  hue(c) { const l = this.g.others; return l?.length ? COL[SLOT[l[c % l.length]]] : COL[[1, 3, 5, 6, 2][c % 5]]; }
  slab(c, w, h, col, lit) { const a = w * U, b = h * U; box(c, -a, -b, a * 2, b * 2, Math.min(a, b) * .35, col); c.globalAlpha = .22; box(c, -a, -b, a * 2, Math.max(.5, b * .36), Math.min(a, b) * .35, lit ?? '#FFFFFF'); c.globalAlpha = .16; box(c, -a, b - Math.max(.4, b * .28), a * 2, Math.max(.4, b * .28), Math.min(a, b) * .3, '#16181D'); c.globalAlpha = 1; }
  stone(c, x, y, a, k = 'rond', z = 1) {
    c.save(); c.translate(x, y); c.rotate(-a); const r = .46 * U * z; if (k === 'lourd' && T.dark) dot(c, 0, 0, r + .5, '#8D95A2'); dot(c, 0, 0, r, TINT[k] ?? (T.dark ? '#8D95A2' : '#4B515C')); if (k === 'bombe') { dot(c, 0, 0, r * .5, '#16181D'); dot(c, 0, 0, r * .24, COL[3]); } if (k === 'trio') for (let i = 0; i < 3; i++) dot(c, Math.cos(i * 2.094 - 1.57) * r * .45, Math.sin(i * 2.094 - 1.57) * r * .45, r * .24, '#FFFFFF'); if (k === 'lourd') box(c, -r * .5, -r * .16, r, r * .32, r * .12, '#FFFFFF'); c.globalAlpha = .28; dot(c, -r * .3, -r * .34, r * .34, '#FFFFFF'); c.globalAlpha = 1; c.restore();
  }
  world(c, s, t, dt) {
    const D = T.dark, u = ease.out(clamp((s.t - s.born) / .45, 0, 1)), out = s.end && s.end - s.t < .3 ? 1 - (s.end - s.t) / .3 : 0, dx = (1 - u) * 90 + out * out * -110; for (const [x, w, h] of [[-4, 34, 40], [22, 40, 25], [54, 30, 50], [78, 44, 33]]) { c.fillStyle = T.cell; c.globalAlpha = .6; box(c, x, GY - h, w, h + 6, 5, T.cell); c.globalAlpha = 1; } c.fillStyle = D ? '#2F353F' : '#C9CFD8'; c.fillRect(0, GY, 100, H - GY); c.fillStyle = D ? '#3C434F' : '#B7BEC9'; c.fillRect(0, GY, 100, 1.3);
    c.save(); c.translate(dx, 0); const ball = s.W.l.findLast(b => b.ball), next = s.hand[s.sel].k, wind = s.t < s.wind;
    if (wind) for (let i = 0; i < 9; i++) { const q = ((i * .37 + s.t * (.7 + i % 3 * .2)) % 1), y = 12 + i * 9; c.globalAlpha = .45 * Math.sin(q * Math.PI); box(c, 108 - q * 125, y, 12 + i % 3 * 5, 1, .5, COL[5]); } c.globalAlpha = 1; for (const b of s.W.l) { if (b.base) continue; const x = b.x * U, y = GY - b.y * U; if (b.ball) { this.stone(c, x, y, b.a, b.ball, b.z); continue; } const [w, h] = MAT[b.k]; c.save(); c.translate(x, y); c.rotate(-b.a); if (b.k === 'keg') { this.slab(c, w, h, COL[1]); for (const o of [-.55, .3]) box(c, -w * U, o * h * U, w * U * 2, h * U * .22, .3, '#16181D'); dot(c, 0, -h * U * .02, 1.1, COL[3]); } else if (b.k === 'crate') { this.slab(c, w, h, WOOD); line(c, '#8A5E39', .8, [-w * U * .6, h * U * .6], [w * U * .6, -h * U * .6]); } else if (b.k !== 'guard' && b.k !== 'king') this.slab(c, w, h, b.k === 'rock' ? D ? '#7A828F' : COL[8] : WOOD); else {
      if (b.k === 'king') { c.fillStyle = COL[7]; const a = w * U, y = -h * U + .4; c.beginPath(); c.moveTo(-a * .8, y); c.lineTo(-a * .9, y - 3); c.lineTo(-a * .4, y - 1.4); c.lineTo(0, y - 3.6); c.lineTo(a * .4, y - 1.4); c.lineTo(a * .9, y - 3); c.lineTo(a * .8, y); c.fill(); }
      this.slab(c, w, h, b.k === 'king' ? COL[3] : this.hue(b.c)); const z = U * .42, q = ball ? Math.atan2(b.y - ball.y, ball.x - b.x) + b.a : Math.PI, shut = (s.t + b.blink) % 3.4 < .12, near = ball && Math.hypot(ball.x - b.x, ball.y - b.y) < 5; for (const o of [-.4, .4]) { box(c, o * z - z * .27, -z * (near ? .5 : .4), z * .54, shut ? z * .12 : z * (near ? .82 : .66), z * .24, '#FFFFFF'); if (!shut) dot(c, o * z + Math.cos(q) * z * .1, -z * .08 + Math.sin(q) * z * .14, z * .16, '#16181D'); } } c.restore(); }
    c.restore();
    this.bits = this.bits.filter(b => (b.t += dt) < .8); for (const b of this.bits) { b.vy -= 22 * dt; b.x += b.vx * dt; b.y = Math.max(.1, b.y + b.vy * dt); const z = b.z * U * (1 - (b.t / .8) ** 3); c.save(); c.translate(b.x * U, GY - b.y * U); c.rotate(b.a + b.w * b.t); box(c, -z / 2, -z / 2, z, z, z * .2, b.col); c.restore(); } this.dust = this.dust.filter(d => (d.t += dt) < .5); for (const d of this.dust) { c.globalAlpha = .4 * (1 - d.t / .5); dot(c, (d.x + d.vx * d.t) * U, GY - (d.y + d.vy * d.t) * U, d.r * U * (1 + d.t * 2), T.sub); } c.globalAlpha = 1;
    if (ball && ball.y * U > GY + 3) { const x = clamp(ball.x * U, 4, 96); c.fillStyle = T.ink; c.beginPath(); c.moveTo(x, 2.500); c.lineTo(x - 2.600, 6.500); c.lineTo(x + 2.600, 6.500); c.fill(); }
    // Le lance-pierre, et le chemin que prendra le boulet
    const e = s.aim, k = e ? e.p : 0, x = SX * U, y = GY - SY * U, bx = x - (e ? Math.cos(e.a) * k * 1.8 * U : 0), by = y + (e ? Math.sin(e.a) * k * 1.8 * U : 0), load = s.left > 0 && !s.end ? clamp((s.t - s.ready + .3) / .3, 0, 1) : 0, wood = D ? '#8A5E39' : '#A86E40'; line(c, wood, 2, [x + 1.6, GY + .6], [x + 1.6, y + 3], [x + 4, y - 2.4]); if (load) line(c, '#5B2B22', 1.1, [x + 4, y - 1.6], [bx, by]); if (load) this.stone(c, bx, lerp(GY - 3, by, ease.out(load)), 0, next, SHOT[next][1]); if (load) line(c, '#5B2B22', 1.1, [x - 2, y - 1.6], [bx, by]); line(c, wood, 2, [x + 1.6, y + 3], [x - 2, y - 2.4]);
    if (e && load) { const v = s.speed(k); for (let i = 1; i < 13; i++) { const q = i * .075, X = SX + Math.cos(e.a) * v * q - (wind ? 2.5 * q * q : 0), Y = SY + Math.sin(e.a) * v * q - G * q * q / 2; if (Y < 0) break; c.globalAlpha = 1 - i / 14; dot(c, X * U, GY - Y * U, .95 - i * .03, T.ink); } c.globalAlpha = 1; }
    // La main : une case par boulet, celle qui part est cerclée
    s.hand.forEach((h, i) => { const X = 2.5 + i * 13, on = !h.used && i === s.sel; c.globalAlpha = h.used ? .25 : 1; if (on) box(c, X - .8, GY + 1.6, 13.600 - 1, 11.2, 3, T.ink); box(c, X, GY + 2.400, 11, 9.600, 2.4, D ? '#1D2127' : '#EEF1F5'); if (!h.used) this.stone(c, X + 5.500, GY + 7.200, 0, h.k, Math.min(1.1, SHOT[h.k][1])); }); c.globalAlpha = 1;
    if (!this.demo && !s.end && s.left && !s.fly) text(c, NAME[next], 4 + s.max * 13, GY + 7.500, 4.1, T.ink, { w: 600, al: 'left', max: 92 - s.max * 13 }); if (s.fly && !this.demo) text(c, 'Touche !', 50, 24, 8, T.ink, { w: 800 });
    if (!this.demo && !s.shots && !e && t < 7) { const q = (t * .8) % 1; c.globalAlpha = .7 * (1 - q); dot(c, x + 4 - q * 13, y + 2 + q * 9, 2.6, T.ink); c.globalAlpha = 1; }
  }
}
export const catapulte = stand({
  id: 'catapulte', name: 'Catapulte', secs: 80, aim: true, peek, rule: 'Tire en arrière, puis lâche. Fais tomber tous les gardes de leur château.',
  how: 'Glisse n\'importe où sur l\'écran, dans le sens opposé au tir : plus loin, plus fort. Touche une case en bas pour choisir ton boulet : le lourd défonce, la bombe explose, le trio s\'ouvre en trois si tu touches l\'écran en vol. Les tonneaux rouges sautent, et le roi vaut cinq points de plus. Un château rasé d\'un seul boulet envoie un mur de pierre chez un autre ; en deux boulets, une fois sur deux, un vent de face. Le premier château après cinquante secondes est la forteresse : tout y compte double.',
  art: Q(13, 15, 7, 'O') + Q(13, 7.500, 7, 'B') + O(4.500, 6.500, 3.4, 'K') + L('M2.500 21.500V16.500', 'O', 2.4) + L('M8.500 8L10.500 9.500', 'G', 1.8), demo: booth(Siege, Champ, { seed: 3, from: .6, secs: 9, top: 8, zoom: 1 }),
}, Siege, Champ);
export { Siege };
