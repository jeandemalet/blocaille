// Le sable : on creuse du doigt, les billes descendent toutes seules. Les grises se réveillent au contact, les portes multiplient, le camion n'attend pas.
import { T, COL, SLOT, onColor, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { o as O, p as P } from '../core/art.js';
import { box, dot, line } from '../core/mini.js';

const SECS = 100, W = 100, RB = 1.9, DIG = 5.4, BED = 21, CAVE = 36, MAX = 150, WAIT = 5.5, FREE = 0, SAND = 1, ROCK = 2, LAVA = 3;
/** Un niveau : le chemin d'abord, puis ce qui le gêne et ce qui l'enrichit, si bien qu'il a toujours une solution. */
const level = (seed, n) => {
  const r = rng(mix(seed, 3100 + n * 7)), rows = 3 + Math.min(3, n >> 1) + (n > 1 && r() < .4 ? 1 : 0), way = [], rocks = [], lava = [], pots = [], gates = []; let x = r.range(24, 76), y = 17; way.push([x, y]); let side = r() < .5 ? -1 : 1, plus = 0;
  for (let i = 0; i < rows; i++) {
    const w = r.range(9, 13 + Math.min(4, n)); let X = x + side * (w + r.range(11, 20)); if (X < 13 || X > 87) { side = -side; X = clamp(x + side * (w + r.range(11, 20)), 13, 87); } rocks.push({ x: clamp(x - side * 2, 8, 92), y: y + 21, w, h: 2.6 }); if (n > 0 && r() < .3 + n * .08) lava.push({ x: clamp(X + side * r.range(20, 26), 0, 100), y: y + r.range(26, 32), w: r.range(6, 9), h: 2.4 }); x = X; y += 31; way.push([x, y]);
    const k = r(); if (i === 0 || k < .5) pots.push({ x, y, r: 8.2 }); else if (plus < 2) { plus++; gates.push({ x, y, w: 9.500, k: k > .93 ? 3 : 2 }); } side = r() < .72 ? -side : side;
  }
  const H = y + 20 + CAVE, bed = clamp(x + r.range(-16, 16), 25, 75); way.push([bed, y + 21]); return { n, way, rocks: rocks.concat(gates.flatMap(g => [-1, 1].map(s => ({ x: g.x + s * (g.w + 2.4), y: g.y, w: 2.4, h: 2.4 })))), lava, pots, gates, H, bed, start: 13 };
};
/** Ce qu'un niveau rapporte au mieux. */
const worth = l => l.gates.reduce((v, g) => v * g.k, l.start + l.pots.length * 8);

/** Le bac : une grille d'un centimètre de sable, des billes, un camion. */
class Pit {
  constructor(l) {
    Object.assign(this, { l, t: 0, b: [], got: 0, lost: 0, ev: [], first: 0, gone: false, H: Math.ceil(l.H) }); const m = this.m = new Uint8Array(W * this.H).fill(SAND); const set = (x0, y0, x1, y1, v) => { for (let y = Math.max(0, Math.round(y0)); y < Math.min(this.H, y1); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, x1); x++) m[y * W + x] = v; }; this.set = set;
    set(0, this.H - CAVE, W, this.H - 5, FREE); set(0, this.H - 5, W, this.H, ROCK); for (const r of l.rocks) set(r.x - r.w, r.y - r.h, r.x + r.w, r.y + r.h, ROCK); for (const r of l.lava) set(r.x - r.w, r.y - r.h, r.x + r.w, r.y + r.h, LAVA); this.hole(...l.way[0], 10); for (const p of l.pots) this.hole(p.x, p.y, p.r);
    const R = rng(77), put = (x, y, r, n, on) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * (r - RB - .4); this.b.push({ x: x + Math.cos(a) * d + R() * .1, y: y + Math.sin(a) * d, vx: 0, vy: 0, on, g: 0, in: false, z: 0 }); } }; put(...l.way[0], 10, l.start, true); for (const p of l.pots) put(p.x, p.y, p.r, 8, false);
  }
  hole(x, y, r) { const { m, H } = this; let n = 0; for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(H - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(W - 1, x + r); i++) if (m[j * W + i] === SAND && (i + .5 - x) ** 2 + (j + .5 - y) ** 2 < r * r) { m[j * W + i] = FREE; n++; } return n; }
  dig(x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 2)); let k = 0; for (let i = 1; i <= n; i++) k += this.hole(lerp(x0, x1, i / n), lerp(y0, y1, i / n), DIG); if (k) for (const b of this.b) b.z = 0; return k; }
  get road() { return this.H - 5; }
  step(dt) {
    this.t += dt; const { m, H, l, b } = this, top = this.road - 13, X0 = l.bed - BED, X1 = l.bed + BED; if (this.first && !this.gone && (this.t - this.first > WAIT || b.every(o => o.in || !o.on || o.y > top + 9))) { this.gone = this.t; this.ev.push(['part', this.got]); }
    for (const o of b) { if (o.dead) continue; if (o.in && this.gone) { o.x += dt * 140 * (this.t - this.gone); continue; } if (o.z > 40) continue; o.vy += 150 * dt; const q = Math.exp(-dt * .5); o.vx *= q; o.vy *= q; const v = Math.hypot(o.vx, o.vy); if (v > 95) { o.vx *= 95 / v; o.vy *= 95 / v; } o.px = o.x; o.py = o.y; o.x += o.vx * dt; o.y += o.vy * dt; }
    const c = new Map(), key = (x, y) => (y / 4 | 0) * 40 + (x / 4 | 0); for (const o of b) { if (o.dead || o.in && this.gone) continue; const k = key(o.x, o.y); c.has(k) ? c.get(k).push(o) : c.set(k, [o]); }
    for (const [k, L] of c) for (const n of [0, 1, 39, 40, 41]) { const M = n ? c.get(k + n) : L; if (!M) continue; for (let i = 0; i < L.length; i++) for (let j = n ? 0 : i + 1; j < M.length; j++) { const p = L[i], q = M[j], dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * RB * RB || !d2) continue; if (p.on !== q.on) { const w = p.on ? q : p; w.on = true; w.lit = this.t; this.ev.push(['reveil', w]); } const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, e = (2 * RB - d) / 2; p.x -= nx * e; p.y -= ny * e; q.x += nx * e; q.y += ny * e; const s = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; if (s > 0) { const J = s * .58; p.vx -= nx * J; p.vy -= ny * J; q.vx += nx * J; q.vy += ny * J; if (s > 14) p.z = q.z = 0; } } }
    for (const o of b) {
      if (o.dead || o.in && this.gone) continue; if (o.x < RB) { o.x = RB; o.vx = Math.abs(o.vx) * .3; } if (o.x > W - RB) { o.x = W - RB; o.vx = -Math.abs(o.vx) * .3; } if (o.y < RB) { o.y = RB; o.vy = Math.abs(o.vy) * .2; }
      let nx = 0, ny = 0, deep = 0, hot = false; for (let j = Math.max(0, Math.floor(o.y - RB - .5)); j <= Math.min(H - 1, o.y + RB + .5); j++) for (let i = Math.max(0, Math.floor(o.x - RB - .5)); i <= Math.min(W - 1, o.x + RB + .5); i++) { const v = m[j * W + i]; if (!v) continue; const dx = o.x - clamp(o.x, i, i + 1), dy = o.y - clamp(o.y, j, j + 1), d = Math.hypot(dx, dy), e = RB - d; if (e <= 0) continue; if (v === LAVA) hot = true; if (d < .001) { nx += o.x - i - .5; ny += o.y - j - .5; deep = Math.max(deep, 1); } else { nx += dx / d * e; ny += dy / d * e; deep = Math.max(deep, e); } } if (hot) { o.dead = true; if (o.on) this.lost++; this.ev.push(['brule', o]); continue; }
      const n = Math.hypot(nx, ny); if (n > .001) { nx /= n; ny /= n; o.x += nx * deep; o.y += ny * deep; const s = o.vx * nx + o.vy * ny; if (s < 0) { o.vx -= nx * s * 1.18; o.vy -= ny * s * 1.18; const tx = -ny, ty = nx, u = o.vx * tx + o.vy * ty; o.vx -= tx * u * .012; o.vy -= ty * u * .012; } }
      if (o.y > top - 4) { for (const x of [X0, X1]) if (Math.abs(o.x - x) < RB + .8 && o.y > top) { const e = o.x < x ? -1 : 1; o.x = x + e * (RB + .8); if (o.vx * e < 0) o.vx *= -.25; } if (o.x > X0 && o.x < X1 && o.y > this.road - 5 - RB) { o.y = this.road - 5 - RB; o.vy *= -.2; o.vx *= .96; } if (!o.in && o.on && o.x > X0 && o.x < X1 && o.y > top + (o.vy < 12 ? -5 : 1)) { o.in = true; this.got++; this.first ||= this.t; this.ev.push(['camion', o]); const L = b.filter(p => p.in && !p.dead); if (L.length > 26) { L.reduce((p, q) => q.y > p.y ? q : p).dead = true; for (const p of L) p.z = 0; } } }
      for (let i = 0; i < l.gates.length; i++) { const g = l.gates[i]; if (o.g & 1 << i || !o.on || Math.abs(o.x - g.x) > g.w || !(o.py <= g.y && o.y > g.y)) continue; o.g |= 1 << i; this.ev.push(['porte', g]); for (let j = 1; j < g.k && b.length < MAX; j++) b.push({ ...o, x: o.x + (j & 1 ? 1 : -1) * 1.4, y: o.y - .4, vx: o.vx + (j & 1 ? 8 : -8), z: 0, lit: this.t }); }
      const w = Math.hypot(o.x - o.px, o.y - o.py) / dt; o.z = w < 3.2 ? o.z + 1 : 0; if (o.z > 40) o.vx = o.vy = 0;
    }
  }
  /** Tout est joué : camion parti, ou plus une bille à sauver. */
  get over() { return this.gone ? this.t - this.gone > 1.15 : !this.b.some(o => o.on && !o.dead && !o.in && o.y < this.road - 9) && (this.t - (this.empty ??= this.t) > .8); }
}

export const sable = {
  id: 'sable', name: 'Le sable', secs: SECS, trio: true, cat: 'adresse', rule: 'Creuse le sable du doigt pour mener les billes jusqu\'au camion.',
  how: 'Les billes tombent toutes seules là où tu creuses. Touche les grises avec les tiennes : elles se réveillent et te suivent. Passer une porte multiplie tes billes, la lave les brûle. Dès la première bille dans la benne, le camion part six secondes plus tard. Chaque bille livrée vaut un point, puis un nouveau terrain arrive.',
  art: P('M2 3H9C9 9 15 9 15 15V22H2Z', 'Y') + P('M15 3H22V22H20.500V13C20.500 8 14.500 8 14.500 3Z', 'Y') + O(11.900, 5, 2, 'R') + O(16, 11, 2, 'R') + O(17.900, 16, 2, 'R') + O(17.800, 20.500, 2, 'R'),
  server: () => ({}), client: g => new Dig(g),
  bot(b) { let n = 0, sum = 0, from = .5, len = 0, l = null, said = -1, luck = 1; return { tick(t) { if (t <= 0 || !b.live()) return; if (!l) { l = level(b.seed, n); luck = b.rng.range(.8, 1.12); } len ||= (7 + l.way.length * 1.5) * lerp(1.45, .95, b.level) * b.rng.range(.85, 1.2); const best = worth(l) * lerp(.42, .86, b.level), k = clamp((t - from - len) / 4, 0, 1), v = Math.round(sum + best * luck * k); if (v !== said) { said = v; b.score(v); } if (k >= 1) { sum = v; n++; from = t + 1.4; l = null; len = 0; } } }; },
};
sable.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { was = t; const none = () => { }; v = new Dig({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 5, plays: true, demo: true, W: 100, H: 100, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.pilot = true; } const d = Math.min(2, t - was); was = t; v.draw(c, d, t); }]; })();

const Q = 4, PAD = 80;
class Dig {
  constructor(g) { this.g = g; this.n = 0; this.sum = 0; this.f = null; this.acc = 0; this.puffs = []; if (g.plays && !g.demo && g.t() > 2) this.sum = g.scores?.[g.id] || 0; this.fresh(); }
  fresh() {
    const g = this.g, l = this.l = level(g.seed, this.n), pit = this.pit = new Pit(l); this.eye = 0; this.f = null; this.way = 0; this.in = performance.now(); g.side = `Terrain ${this.n + 1}`; const D = T.dark, tones = this.tones = D ? ['#9A7748', '#6E5230', '#46351F'] : ['#EBCB92', '#C99E5E', '#AD8148'];
    this.top ??= document.createElement('canvas'); this.low ??= document.createElement('canvas'); const r = rng(mix(g.seed, 900 + this.n)); for (const [cv, col] of [[this.top, tones[0]], [this.low, tones[1]]]) { cv.width = W * Q; cv.height = (pit.H + PAD) * Q; const c = cv.getContext('2d'); c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height); if (cv === this.top) for (let i = 0; i < 330; i++) { c.fillStyle = r() < .5 ? shade(tones[0], .16) : shade(tones[0], -.09); const x = r() * W * Q, y = r() * (pit.H + PAD) * Q, s = 2 + r() * 5; c.beginPath(); c.ellipse(x, y, s * 1.5, s * .7, r() * 3, 0, 7); c.fill(); } } this.theme = T.dark;
    this.wipe(...l.way[0], ...l.way[0], 10); for (const p of l.pots) this.wipe(p.x, p.y, p.x, p.y, p.r); for (const cv of [this.top, this.low]) cv.getContext('2d').clearRect(0, (pit.H - CAVE + PAD) * Q, W * Q, CAVE * Q);
  }
  wipe(x0, y0, x1, y1, r) { for (const cv of [this.top, this.low]) { const c = cv.getContext('2d'); c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineWidth = r * 2 * Q; c.strokeStyle = '#000'; c.beginPath(); c.moveTo(x0 * Q, (y0 + PAD) * Q); c.lineTo(x1 * Q + .01, (y1 + PAD) * Q); c.stroke(); c.globalCompositeOperation = 'source-over'; } }
  frame() { const A = this.g.area, land = A.w > A.h * 1.1, k = this.g.demo ? 1 : Math.min((A.w - 12) / W, land ? A.h / 96 : A.h / 118, 5.4), w = W * k; return { k, x: A.x + (A.w - w) / 2, y: A.y, w, h: A.h, see: A.h / k }; }
  at(p) { const F = this.frame(); return [(p.x - F.x) / F.k, (p.y - F.y) / F.k + this.eye]; }
  get able() { return this.g.plays && this.g.live() && !this.pit.gone; }
  down(p) { if (!this.able || this.f) return; const [x, y] = this.at(p); this.f = { id: p.id, x, y, p }; this.used = true; this.cut(x, y, x, y); }
  move(p) { if (this.f?.id !== p.id) return; this.f.p = p; this.trail(); } up(p) { if (this.f?.id === p.id) this.f = null; } cancel() { this.f = null; }
  trail() { const f = this.f; if (!f || !this.able) return; const [x, y] = this.at(f.p); if (Math.hypot(x - f.x, y - f.y) < .6) return; this.cut(f.x, f.y, x, y); f.x = x; f.y = y; }
  cut(x0, y0, x1, y1) { const g = this.g, n = this.pit.dig(x0, y0, x1, y1); if (!n) return; this.wipe(x0, y0, x1, y1, DIG); this.dust = (this.dust ?? 0) + n; for (let i = 0; i < Math.min(3, n / 12); i++) this.puffs.push({ x: x1 + (Math.random() - .5) * 8, y: y1 + (Math.random() - .5) * 8, vx: (Math.random() - .5) * 26, vy: -10 - Math.random() * 14, t: 0, s: .7 + Math.random() * 1.1 }); if (this.dust > 90) { this.dust = 0; g.sfx('dig', { vol: .22, rate: .85 + Math.random() * .4 }); g.buzz('tick'); } }
  /** Pour les vignettes et les essais : le doigt suit le chemin prévu. */
  auto(dt) { const w = this.l.way, a = w[this.way], b = w[this.way + 1]; if (!b || this.pit.gone) return; const lead = Math.max(0, ...this.pit.b.filter(o => o.on && !o.dead).map(o => o.y)); if (this.way && lead < a[1] - 13) return; this.u = Math.min(1, (this.u ?? 0) + dt * (this.g.demo ? 1.5 : 1.25)); const x = lerp(a[0], b[0], this.u), y = lerp(a[1], b[1], this.u ** 1.15), [X, Y] = this.last ?? a; this.cut(X, Y, x, y); this.last = [x, y]; this.hand = [x, y]; if (this.u >= 1) { this.u = 0; this.way++; } }
  events() {
    const g = this.g, F = this.frame(), P_ = (x, y) => [F.x + x * F.k, F.y + (y - this.eye) * F.k]; let wake = 0, dbl = 0; for (const [e, o] of this.pit.ev.splice(0)) {
      if (e === 'reveil') wake++; else if (e === 'porte') { dbl++; o.hit = performance.now(); } else if (e === 'camion') { this.sum++; g.score(this.sum); const n = this.pit.got; g.note(Math.min(16, 2 + (n >> 1)), { vol: .4 }); g.buzz('tick'); this.bump = performance.now(); if (n === 1) { g.sfx('warn', { vol: .35 }); } }
      else if (e === 'brule') { const [x, y] = P_(o.x, o.y); g.sfx('splash', { vol: .35, rate: 1.4 }); g.fx.burst(x, y, o.on ? SLOT[g.id] : 8, 3, 120, 5); } else if (e === 'part') { const [x, y] = P_(this.l.bed, this.pit.road - 18), best = o >= worth(this.l) * .8; g.gain(o, x, y, { size: 34, color: g.color(g.id) }); chord(1, clamp(2 + (o >> 3), 3, 6), .9); g.sfx('swish', { vol: .7, rate: .7 }); g.buzz(best ? 'heavy' : 'twice'); if (best) g.fx.burst(x, y, SLOT[g.id], 20, 360, 9); }
    } if (wake) { g.sfx('pop', { vol: .35, rate: 1.1 + Math.random() * .3 }); g.buzz('tick'); } if (dbl) g.sfx('good', { vol: .18, rate: 1.2 });
  }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(), F = this.frame(); if (this.theme !== T.dark) { const s = this.pit; this.repaint(s); }
    if (t > 0 && g.live() && g.plays) { for (let left = g.demo ? dt : Math.min(dt, .1); left > 1e-4; left -= .033) { const d = Math.min(.033, left), pit = this.pit; if (this.pilot) this.auto(d); this.trail(); this.acc += d; while (this.acc >= 1 / 120) { this.acc -= 1 / 120; pit.step(1 / 120); } this.events(); if (pit.over) { this.n++; this.last = null; this.u = 0; if (!pit.first) { g.sfx('bad', { vol: .4 }); } this.fresh(); break; } } }
    const pit = this.pit, l = this.l;
    // La caméra suit le gros des billes, un peu en avance
    { const on = pit.b.filter(o => o.on && !o.dead).map(o => o.y).sort((a, b) => b - a), y = on.length ? on[Math.floor(on.length * .12)] : pit.H, goal = clamp((pit.first ? pit.H : y) - F.see * (g.demo ? .4 : .36), Math.min(0, pit.H - F.see), Math.max(0, pit.H - F.see)); if (pit.H < F.see) this.eye = pit.H - F.see; else this.eye += (goal - this.eye) * Math.min(1, dt * (pit.first ? 3 : 2.4)); } const age = clamp((now - this.in) / 420, 0, 1), slide = g.demo || !this.n ? 0 : (1 - ease.out(age)) * F.w * 1.1;
    c.save(); rrect(c, F.x, F.y, F.w, F.h, g.demo ? 0 : 16); c.clip(); c.fillStyle = this.tones[2]; c.fillRect(F.x, F.y, F.w, F.h); c.translate(F.x + slide, F.y); c.scale(F.k, F.k); c.translate(0, -this.eye); const y0 = this.eye, y1 = y0 + F.see;
    { const y = pit.H - CAVE; c.fillStyle = T.dark ? '#1B2430' : '#CFE4EC'; c.fillRect(0, y, W, CAVE); c.fillStyle = T.dark ? '#2B3138' : '#8E949E'; c.fillRect(0, pit.road, W, 5); for (let i = 0; i < 6; i++) { c.fillStyle = T.dark ? '#59616C' : '#fff'; c.fillRect(4 + i * 18, pit.road + 2, 9, .9); } }
    for (const q of l.gates) { const hot = q.hit ? clamp(1 - (now - q.hit) / 200, 0, 1) : 0; c.globalAlpha = .3 + hot * .5; box(c, q.x - q.w, q.y - 3.4, q.w * 2, 6.8, 1.4, '#fff'); c.globalAlpha = 1; }
    this.truck(c, now); const mine = COL[SLOT[g.id]], hi = shade(mine, .35); for (const o of pit.b) { if (o.dead || o.y < y0 - 3 || o.y > y1 + 3) continue; const r = RB * (o.lit ? 1 + .5 * clamp(1 - (pit.t - o.lit) / .25, 0, 1) : 1), a = o.on ? mine : T.dark ? '#8C939F' : '#9BA1AB'; dot(c, o.x, o.y, r, a); dot(c, o.x - r * .3, o.y - r * .34, r * .34, o.on ? hi : T.dark ? '#B4BAC4' : '#C6CBD2'); } this.truck(c, now, true);
    { const sy = Math.max(-PAD, y0 - 2), h = Math.min(pit.H - sy, F.see + 4); if (h > 0) { c.drawImage(this.low, 0, (sy + PAD) * Q, W * Q, h * Q, 0, sy + 1.500, W, h); c.drawImage(this.top, 0, (sy + PAD) * Q, W * Q, h * Q, 0, sy, W, h); } }
    for (const r of l.rocks) { box(c, r.x - r.w, r.y - r.h + 1.2, r.w * 2, r.h * 2, 1.3, T.dark ? '#3E444E' : '#6B717C'); box(c, r.x - r.w, r.y - r.h - .3, r.w * 2, r.h * 2, 1.3, T.dark ? '#6A717D' : '#9AA0AB'); box(c, r.x - r.w + 1, r.y - r.h + .5, r.w * 2 - 2, .9, .45, T.dark ? '#858C98' : '#BCC1C9'); }
    for (const r of l.lava) { box(c, r.x - r.w, r.y - r.h, r.w * 2, r.h * 2, 1.4, '#A8321F'); box(c, r.x - r.w + .7, r.y - r.h + .7, r.w * 2 - 1.4, r.h * 2 - 1.4, 1, '#E2552F'); for (let i = 0; i < 3; i++) { const k = (now / 900 + i * .37) % 1; dot(c, r.x + (i - 1) * r.w * .6, r.y + 1.2 - k * 2.4, .85 * Math.sin(k * 3.14), '#F6B23C'); } }
    for (const q of l.gates) { const hot = q.hit ? clamp(1 - (now - q.hit) / 200, 0, 1) : 0; c.globalAlpha = .4; box(c, q.x - q.w, q.y - 3.4, q.w * 2, 6.8, 1.4, COL[1]); c.globalAlpha = 1; text(c, '×' + q.k, q.x, q.y + .3, 6 + hot * 1.500, '#fff', { w: 800 }); }
    this.puffs = this.puffs.filter(p => { p.t += dt; if (p.t > .45) return false; p.vy += 90 * dt; p.x += p.vx * dt; p.y += p.vy * dt; dot(c, p.x, p.y, p.s * (1 - p.t / .45), this.tones[0]); return true; }); if (this.pilot && this.hand && !pit.gone) { c.globalAlpha = .55; dot(c, this.hand[0], this.hand[1], 3.6, T.panel); c.globalAlpha = 1; }
    if (g.plays && !this.used && !this.pilot && t > -1 && !g.demo) { const u = (now / 1500) % 1, [a, b] = l.way, x = lerp(a[0], b[0], u), y = lerp(a[1] + 4, b[1], u); c.globalAlpha = Math.sin(u * Math.PI); dot(c, x, y, 5, T.panel); dot(c, x, y, 3.6, mine); c.globalAlpha = 1; } c.restore(); if (g.demo) return;
    if (!pit.first && this.eye + F.see < pit.H - 8) { const x = F.x + l.bed * F.k, y = F.y + F.h - 26; box(c, x - 19, y - 16, 38, 32, 11, T.panel); const s = 1 + Math.sin(now / 260) * .06; line(c, T.ink, 3.6, [x - 8 * s, y - 4], [x, y + 5 * s], [x + 8 * s, y - 4]); }
    if (pit.first && !pit.gone) { const k = clamp(1 - (pit.t - pit.first) / WAIT, 0, 1), w = F.w * .5, x = F.x + F.w / 2, y = F.y + 16; box(c, x - w / 2 - 3, y - 3, w + 6, 14, 7, T.panel); box(c, x - w / 2, y, Math.max(8, w * k), 8, 4, k < .35 ? COL[1] : T.ink); }
  }
  repaint(pit) { const D = this.theme = T.dark, tones = this.tones = D ? ['#9A7748', '#6E5230', '#46351F'] : ['#EBCB92', '#C99E5E', '#AD8148']; for (const [cv, col] of [[this.top, tones[0]], [this.low, tones[1]]]) { const c = cv.getContext('2d'); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, W * Q, (pit.H + PAD) * Q); c.globalCompositeOperation = 'source-over'; } }
  /** Le camion : le fond d'abord, puis la ridelle devant les billes. */
  truck(c, now, front) {
    const p = this.pit, dx = p.gone ? 70 * (p.t - p.gone) ** 2 : 0, x = this.l.bed + dx, y = p.road, col = COL[SLOT[this.g.id]], b = this.bump ? clamp(1 - (now - this.bump) / 120, 0, 1) * .5 : 0; if (!front) { box(c, x - BED - .8, y - 13.500 + b, BED * 2 + 1.6, 10, 1.4, shade(col, -.45)); return; }
    box(c, x - BED - .8, y - 6.500 + b, BED * 2 + 1.6, 4, 1, shade(col, -.15)); for (const s of [-1, 1]) box(c, x + s * BED - .8, y - 13.500 + b, 1.6, 11, .7, shade(col, -.15)); box(c, x + BED + .8, y - 11.500 + b, 9, 9, 2, col); box(c, x + BED + 4, y - 10 + b, 4.4, 3.8, .9, T.dark ? '#9FB8C6' : '#E6F2F7'); for (const q of [-BED + 6, -BED + 14, BED + 4]) { dot(c, x + q, y - 1.8, 2.6, '#16181D'); dot(c, x + q, y - 1.8, 1.1, '#9AA0AB'); } if (p.got) text(c, String(p.got), x, y - 4.3 + b, 4.4, onColor(this.g.id), { w: 800 });
  }
}
