// Quatre parcours de plus, où quelque chose pousse derrière : qui traîne est mangé.
import { T, COL, SLOT, shade } from '../core/theme.js';
import { clamp, lerp } from '../core/util.js';
import { trial, Trial, Run, pace, guy } from '../core/trial.js';
import { box, dot, line } from '../core/kit.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n;
/** Vignette : un robot joue vraiment, la vue suit. w : largeur montrée, top : haut de la fenêtre. */
const clip = (Sim, View, { seed = 7, from = 2, secs = 5, w = 100, top = 0 } = {}) => {
  let v = null, was = 1e9; const make = () => { const s = new Sim(seed, 3); v = Object.create(View.prototype); Object.assign(v, { s, g: { id: 1, ids: [1], seed, W: 100 }, w, u: 100 / w, demo: true }); while (s.t < from) go(s); }, go = s => { s.auto(); s.step(1 / 120); if (s.dead) s.back(); s.ev.length = 0; };
  return [secs, (c, t) => { if (t < was) make(); if (t - was > .3) v.e = undefined; was = t; const s = v.s; while (s.t < from + t) go(s); c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); c.scale(100 / w, 100 / w); c.translate(0, -top); v.world(c, s.t, w, .016); v.hero(c, s.state(), 1, 1, s.t, s.t); v.front?.(c, s.t, w, .016); c.restore(); }];
};

/* ---------- Traversée ----------
 * Des routes, des rivières. Un pas à la fois. */
const CQ = 8.6, NC = 7, CW = CQ * NC, HOP = .13, CHASE = pace(.45, .017, 1.7), COLX = i => (i + .5) * CQ;
class Cross extends Run {
  constructor(seed) { super(seed, 5900); this.R = []; this.row = 0; this.x = COLX(3); this.fx = this.x; this.fr = 0; this.ht = -9; this.max = 0; this.wait = 0; this.at(20); }
  at(j) {
    const { r, R } = this; while (R.length <= j) { const i = R.length, lv = Math.min(1, i / 70); if (i < 3) { R.push({ k: 0, tr: [] }); continue; } const o = R.at(-1), run = this.left ?? 0; if (run > 0) this.left--; else { this.kind = o.k ? 0 : r() < .66 ? 1 : 2; this.left = this.kind ? r.int(2 + Math.round(lv * 2)) : r() < .35 ? 1 : 0; }
      if (!this.kind) { const tr = [], n = r.int(3); for (let g = 0; g < n; g++) { const a = r.int(NC); if (!tr.includes(a)) tr.push(a); } R.push({ k: 0, tr }); } else { const s = (o.k === this.kind ? -Math.sign(o.v) : r.pick([-1, 1])) * lerp(r.range(9, 18), r.range(14, 29), lv), river = this.kind === 2, len = river ? r.range(17, 27) - lv * 4 : r.pick([9, 9, 9, 15]), gap = river ? r.range(9, 14) + lv * 3 : r.range(24, 38) - lv * 7; R.push({ k: this.kind, v: river ? s * .62 : s, len, per: len + gap, ph: r() * 200, c: r.pick([1, 2, 3, 4, 6, 7]) }); } }
    return R[j];
  }
  /** Milieu des engins (ou des troncs) d'une rangée, à l'instant t. */
  things(o, t) { const n = Math.ceil((CW + 40) / o.per) + 1, S = n * o.per, l = []; for (let i = 0; i < n; i++) l.push(mod(o.ph + o.v * t + i * o.per, S) - 20); return l; }
  get hop() { return clamp((this.t - this.ht) / HOP, 0, 1); }
  go(dx, dj) { if (this.hop < 1 || this.dead) return; const j = this.row + dj, o = this.at(Math.max(0, j)); if (j < 0) return; let x = this.x + dx * CQ; const c = clamp(Math.round(x / CQ - .5), 0, NC - 1); if (o.k === 0) { if (dx && (x < 0 || x > CW)) return; if (o.tr.includes(c)) { this.ev.push('land'); return; } x = COLX(c); } else if (o.k === 1) x = COLX(c); else x = clamp(x, 2, CW - 2); this.fx = this.x; this.fr = this.row; this.x = x; this.row = j; this.ht = this.t; this.ev.push('jump'); if (j > this.max) { this.max = j; this.score = j; if (j % 5 === 0) this.ev.push('pass'); } }
  hits(o, x, t, m = 2.7) { return o.k === 1 && this.things(o, t).some(a => Math.abs(a - x) < o.len / 2 + m); }
  floats(o, x, t, m = 1) { return o.k !== 2 || this.things(o, t).some(a => Math.abs(a - x) < o.len / 2 - m); }
  get wall() { return CHASE.at(this.t - 3) - 5; }
  step(dt) { this.t += dt; const o = this.at(this.row); this.at(this.row + 14); if (o.k === 2 && this.hop >= 1) this.x += o.v * dt; if (this.hop > .55 && this.hits(o, this.x, this.t) || this.hop >= 1 && (!this.floats(o, this.x, this.t, 0) || this.x < -1 || this.x > CW + 1) || this.row < this.wall) this.die(); }
  back() { super.back(); }
  reset() { let j = Math.max(this.row, Math.ceil(this.wall) + 4); while (this.at(j).k) j++; const o = this.at(j), c = [3, 2, 4, 1, 5, 0, 6].find(i => !o.tr.includes(i)); this.row = this.fr = j; this.x = this.fx = COLX(c); this.max = Math.max(this.max, j); this.score = this.max; }
  swipe(dx, dy) { if (Math.abs(dx) > Math.abs(dy)) this.go(Math.sign(dx), 0); else this.go(0, dy > 0 ? -1 : 1); }
  auto() {
    if (this.t < this.wait || this.hop < 1) return; this.wait = this.t + .09 + this.wob * .08; const { t, x } = this, j = this.row, ok = (J, X) => { const o = this.at(J), c = clamp(Math.round(X / CQ - .5), 0, NC - 1); if (X < 0 || X > CW) return false; if (o.k === 0) return !o.tr.includes(c); if (o.k === 1) { for (let q = HOP * .5; q < .5; q += .06) if (this.hits(o, COLX(c), t + q, 3.4)) return false; return true; } return this.floats(o, X - o.v * 0, t + HOP, 2.2) && X + o.v * .5 > 3 && X + o.v * .5 < CW - 3; };
    if (ok(j + 1, x)) return this.go(0, 1); const o = this.at(j), late = j < this.wall + 2.5, bad = o.k === 1 && [.1, .2, .3, .4].some(q => this.hits(o, x, t + q, 3)) || o.k === 2 && (x + o.v * .6 < 2 || x + o.v * .6 > CW - 2), tree = this.at(j + 1).k === 0; const l = [[1, 0], [-1, 0], [0, -1]].filter(([a, b]) => j + b >= 0 && ok(j + b, x + a * CQ)); if (bad || late || tree) { const s = l.filter(([a, b]) => !b && ok(j + 1, x + a * CQ)); if (s.length) return this.go(...s[0]); if (tree && l.some(m => !m[1])) { this.sd ??= 1; const m = l.find(m => m[0] === this.sd); if (m) return this.go(...m); this.sd = -this.sd; return; } if (bad && l.length) this.go(...l[0]); }
  }
  state() { const k = this.hop; return [lerp(this.fx, this.x, k), lerp(this.fr, this.row, k), Math.sin(k * Math.PI)]; }
}
class Crossing extends Trial {
  layout() { this.wide = CW; super.layout(); }
  get eye() { const s = this.s, [, j] = s.state(), to = Math.max(j, s.wall + 4.4); this.e = this.e === undefined || Math.abs(this.e - to) > 12 ? to : lerp(this.e, to, .1); return this.e; }
  y(j) { return 72 - (j - (this.e ?? 0)) * CQ; }
  place(s, t, n) { return [s[0], this.y(s[1]) - s[2] * 2.6]; }
  down(p) { this.o = [p.x, p.y, p.id]; } move(p) { const o = this.o; if (!o || o[2] !== p.id) return; const dx = p.x - o[0], dy = p.y - o[1]; if (Math.hypot(dx, dy) > 22) { this.o = null; if (!this.s.dead) this.s.swipe(dx, dy); } } up(p) { if (this.o?.[2] === p.id && !this.s.dead) this.s.go(0, 1); this.o = null; } cancel() { this.o = null; }
  key(e) { const m = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], ' ': [0, 1] }[e.key]; if (m && !this.s.dead) this.s.go(...m); }
  world(c, n, w) {
    this.eye; const s = this.s, e = this.e, G = T.dark ? ['#587549', '#527044'] : ['#C5D9A4', '#BBD198'], road = T.dark ? '#3A404A' : '#59616E', water = T.dark ? '#35718A' : '#8CC3D3'; for (let j = Math.floor(e - 4); j < e + 10; j++) {
      const o = j < 0 ? { k: 0, tr: [] } : s.at(j), y = this.y(j) - CQ / 2; c.fillStyle = o.k === 0 ? G[mod(j, 2)] : o.k === 1 ? road : water; c.fillRect(-1, y, CW + 2, CQ + .1); if (o.k === 1 && j + 1 < s.R.length && s.at(j + 1).k === 1) { c.fillStyle = 'rgba(255,255,255,.45)'; for (let x = 1; x < CW; x += 9) c.fillRect(x, y - .3, 5, .6); }
      if (o.k === 2) for (const a of s.things(o, n)) { box(c, a - o.len / 2, y + 1.3, o.len, CQ - 2.2, 2.8, '#7A5238'); box(c, a - o.len / 2, y + .9, o.len, CQ - 2.6, 2.8, '#A87650'); for (const q of [-.25, .1, .32]) box(c, a + q * o.len, y + 2.6 + (q > 0 ? 1.6 : 0), 3, .6, .3, '#8A5E40'); }
    }
    for (let j = Math.floor(e + 10); j > e - 4; j--) { const o = j < 0 ? { k: 0, tr: j < -1 ? [0, 1, 2, 3, 4, 5, 6] : [] } : s.at(j), y = this.y(j); if (o.k === 0) for (const a of o.tr) { const x = COLX(a); c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(x + 1, y + 2.6, 3.5, 1.6, 0, 0, 7); c.fill(); box(c, x - .8, y - .5, 1.6, 3.4, .5, '#7A5238'); dot(c, x, y - 2.4, 3.8, '#5E8A45'); dot(c, x - .8, y - 3.3, 2.5, '#79A85A'); }
      if (o.k === 1) for (const a of s.things(o, n)) { const z = o.len, d = Math.sign(o.v), k = COL[o.c]; c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.roundRect(a - z / 2 + .4, y - CQ * .33 + 1, z, CQ * .74, 1.6); c.fill(); box(c, a - z / 2, y - CQ * .37, z, CQ * .74, 1.8, shade(k, -.2)); box(c, a - z / 2, y - CQ * .39, z, CQ * .62, 1.8, k); if (z > 12) { box(c, a - d * z * .14 - z * .33, y - CQ * .34, z * .66, CQ * .5, .9, T.dark ? '#D5DAE2' : '#fff'); box(c, a + d * z * .35 - 1.1, y - CQ * .3, 2.2, CQ * .44, .7, '#26303C'); } else { box(c, a - 2.6 - d * .5, y - CQ * .29, 5.2, CQ * .42, 1, '#26303C'); box(c, a - 1.4 - d * .5, y - CQ * .29, 2.8, CQ * .42, .4, shade(k, .12)); } for (const q of [-1, 1]) dot(c, a + d * (z / 2 - .7), y - .3 + q * 1.9, .6, '#FFE9A8'); } }
  }
  front(c, n, w) { const y = this.y(this.s.wall - .5); if (y < 104) { const g = T.dark ? '#0C0E11' : '#2B2F37'; c.fillStyle = g; c.beginPath(); c.moveTo(-2, 110); for (let i = 0; i <= 12; i++) c.lineTo(i * CW / 12, y + (i % 2 ? 2.6 : 0) + Math.sin(n * 6 + i) * .5); c.lineTo(CW + 2, 110); c.fill(); } }
  hero(c, s, id, a, n) { const [x, y] = this.place(s, n, n), h = s[2]; c.save(); c.globalAlpha *= a; c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, this.y(s[1]) + 2.9, 2.9 - h * .6, 1.2, 0, 0, 7); c.fill(); for (const q of [-1, 1]) box(c, x + q * 1.4 - .7, y + 1.6, 1.4, 1.6, .5, shade(COL[SLOT[id]], -.35)); c.restore(); guy(this, c, x, y - .6, 6, id, a, 0, 2); }
}
export const traversee = trial({
  id: 'traversee', name: 'Traversée', rule: 'Touche pour avancer, glisse pour aller sur le côté. Attention aux voitures.', calm: 1.5, trio: true,
  how: 'Un point par rangée. Sur la rivière, saute de tronc en tronc : ils t\'emportent. L\'ombre avance derrière toi, de plus en plus vite. Trois vies, le dernier debout gagne.',
  art: P('M1 9H23V16H1Z', 'G') + Q(3, 9.800, 5.400, 'B', 1.300) + Q(15.500, 9.800, 5.400, 'Y', 1.300) + Q(9, 17.500, 5.500, 'R', 1.300) + L('M11.750 7V2.500M8.500 5L11.750 1.800L15 5', 'K', 2), demo: clip(Cross, Crossing, { seed: 5, from: 1, w: CW, top: 26 }),
}, Cross, Crossing);

/* ---------- Hélice ----------
 * On tourne la tour, la bille tombe par les trous. */
const HZ = 12, HR = 27, HI = 7, HE = .34, HS = 24, FRONT = Math.PI / 2, CEIL = pace(6.5, .16, 21);
class Helix extends Run {
  constructor(seed) { super(seed, 6000); this.L = []; this.k = 0; this.z = -8; this.v = 0; this.A = 0; this.fall = 0; this.gone = []; this.at(20); }
  /** Un étage : HS parts, 0 vide, 1 plein, 2 rouge. */
  at(i) { const { r, L } = this; while (L.length <= i) { const n = L.length, lv = Math.min(1, n / 60), g = Array(HS).fill(1), hole = (w, a) => { for (let j = 0; j < w; j++) g[mod(a + j, HS)] = 0; }, a = n ? r.int(HS) : 12; hole(Math.round(lerp(6, 4, lv)), a); if (r() < .4) hole(3, a + 8 + r.int(6)); if (n > 1) for (let q = 0; q < 1 + r.int(2 + Math.round(lv * 2)); q++) { const b = r.int(HS), w = 2 + r.int(2 + Math.round(lv * 2)); for (let j = 0; j < w; j++) if (g[mod(b + j, HS)]) g[mod(b + j, HS)] = 2; } if (n && !g.some(v => v === 1)) g[mod(a + 9, HS)] = 1; if (!n) for (let j = 4; j < 9; j++) g[j] = 1; L.push({ g, c: [2, 5, 6, 7, 3][(n / 8 | 0) % 5] }); } return L[i]; }
  part(A = this.A) { return Math.floor(mod(FRONT - A, TAU) / TAU * HS); }
  get wall() { return CEIL.at(this.t - 2.5) - 34; }
  step(dt) {
    this.tic = dt; this.t += dt; this.v = Math.min(95, this.v + 190 * dt); this.z += this.v * dt; const f = this.k * HZ; this.gone = this.gone.filter(g => this.t - g.t < .7); if (this.z < this.wall) this.die();
    if (this.v > 0 && this.z >= f - 2.4) { const o = this.at(this.k), p = o.g[this.part()], smash = this.fall > 2; this.at(this.k + 14); if (p === 0 || smash) { if (this.z >= f - 1.4 || smash) { this.gone.push({ ...o, z: f, t: this.t, A: this.A, s: smash && p > 0 }); if (p && smash) { this.fall = 0; this.v = -40; this.ev.push('smash'); } else this.fall++; this.k++; this.score = this.k; this.ev.push('pass'); } } else { if (p === 2) this.die(); this.z = f - 2.4; this.v = -43; this.fall = 0; this.hit = this.t; this.ev.push('land'); } }
  }
  reset() { while (this.k * HZ - 8 < this.wall + 26) this.k++; this.z = this.k * HZ - 9; this.v = 0; this.fall = 0; this.score = this.k; }
  spin(d) { this.A += d; }
  /** Tourne vers le trou le plus proche, sans toucher le rouge au rebond, et sans tomber dessus à l'étage d'après. */
  auto() {
    const dt = this.tic ?? 1 / 60, SP = 4.2, st = TAU / HS, f = this.k * HZ - 2.4 - this.z, tau = f <= 0 ? 0 : (-this.v + Math.sqrt(Math.max(0, this.v * this.v + 380 * f))) / 190, a = mod(FRONT - this.A, TAU), at = (i, q, m = 0) => this.at(i).g[mod(Math.floor(q / st + m), HS)], red = (i, q) => [-.4, 0, .4].some(m => at(i, q, m) === 2), g = this.at(this.k).g; let d = 99, low = 1e9;
    const trap = (i, q, n) => n > 2 || at(i, q) === 1 && !red(i, q) ? 0 : red(i, q) ? 1 : i > this.k + 3 ? 0 : trap(i + 1, q, n + 1) * .7;
    for (let i = 0; i < HS; i++) if (!g[i] && !g[mod(i + 1, HS)]) { const e = mod((i + 1) * st - a + Math.PI, TAU) - Math.PI, k = Math.abs(e) + 2.2 * trap(this.k + 1, a + e, this.fall + 1); if (k < low) { low = k; d = e; } }
    const w = Math.sign(d) || 1, open = this.fall < 3 && at(this.k, a) === 0 && tau < .09 && trap(this.k + 1, a, this.fall + 1); let go = null; if (!open) for (const s of [w, -w]) { const m = Math.min(s === w ? Math.abs(d) : 1.2, SP * tau); for (let u = m; u >= 0 && go === null; u -= .04) if (this.fall > 2 || !red(this.k, a + s * u)) go = s * u; if (go !== null) break; } this.A -= this.way = clamp(go ?? d, -SP * dt, SP * dt);
  }
  /** La tête ailleurs : le doigt continue sur sa lancée. */
  drift() { this.A -= Math.sign(this.way || 1) * 1.5 * (this.tic ?? 1 / 60); }
  state() { return [this.z, this.A, this.v]; }
}
class Tower extends Trial {
  layout() { this.wide = 70; super.layout(); }
  get cam() { const to = this.s.k * HZ - 40; this.e = this.e === undefined || Math.abs(this.e - to) > 90 ? to : lerp(this.e, to, .11); return this.e; }
  place(s) { const a = FRONT + (this.s.A - s[1]) * -1, R = (HR + HI) / 2 + 1; return [this.w / 2 + Math.cos(a) * R, s[0] - (this.e ?? 0) + Math.sin(a) * R * HE - 1]; }
  down(p) { this.o = [p.x, p.id]; } move(p) { if (this.o?.[1] !== p.id) return; this.s.spin(-(p.x - this.o[0]) * (this.demo ? 1 : .0135)); this.o[0] = p.x; } up() { this.o = null; } cancel() { this.o = null; } key(e) { if (e.key === 'ArrowLeft') this.s.spin(.26); if (e.key === 'ArrowRight') this.s.spin(-.26); }
  ev(e) { const g = this.g; if (e === 'land') { g.sfx('tap', { vol: .3, rate: .8 }); this.runs = -1; } else if (e === 'smash') { g.sfx('boom', { vol: .6, rate: 1.3 }); g.buzz('heavy'); g.fx.shake(8); const p = this.spot(this.s.state()); g.fx.burst(p.x, p.y, 7, 18, 380, 11); } else { super.ev(e); g.buzz('tick'); } }
  /** Un étage en perspective : le dessus, puis la tranche du devant. */
  ring(c, x, y, o, A, k = 1, a = 1) {
    const st = TAU / HS, P = (r, q) => [x + Math.cos(q) * r * k, y + Math.sin(q) * r * HE * k], col = [null, COL[o.c], COL[1]]; c.globalAlpha = a; for (const front of [0, 1]) for (let i = 0; i < HS; i++) { const p = o.g[i]; if (!p) continue; const q = A + i * st, m = Math.sin(q + st / 2) > 0; if (front !== +m) continue; const e = st * 1.04, f = col[p]; if (m) { c.fillStyle = shade(f, -.32); c.beginPath(); for (let j = 0; j <= 3; j++) c.lineTo(...P(HR, q + e * j / 3)); for (let j = 3; j >= 0; j--) { const [X, Y] = P(HR, q + e * j / 3); c.lineTo(X, Y + 3.6 * k); } c.fill(); } for (const b of [q, q + st]) { const j = b === q ? i - 1 : i + 1; if (!o.g[mod(j, HS)] && Math.cos(b) * (b === q ? 1 : -1) > 0) { c.fillStyle = shade(f, -.42); c.beginPath(); const [X, Y] = P(HR, b), [U, V] = P(HI, b); c.moveTo(X, Y); c.lineTo(X, Y + 3.6 * k); c.lineTo(U, V + 3.6 * k); c.lineTo(U, V); c.fill(); } } }
    for (let i = 0; i < HS; i++) { const p = o.g[i]; if (!p) continue; const q = A + i * st, e = st * 1.03; c.fillStyle = p === 1 && i % 2 ? shade(col[p], .05) : col[p]; c.beginPath(); for (let j = 0; j <= 3; j++) c.lineTo(...P(HR, q + e * j / 3)); for (let j = 3; j >= 0; j--) c.lineTo(...P(HI - 1, q + e * j / 3)); c.fill(); } c.globalAlpha = 1;
  }
  world(c, n, w) {
    const s = this.s, e = this.cam, x = w / 2, core = T.dark ? '#3A404A' : '#C9CFD8', i1 = Math.floor((e + 104) / HZ), post = (a, b) => { c.fillStyle = core; c.fillRect(x - HI, a, HI * 2, b - a); c.fillStyle = shade(core, -.12); c.fillRect(x + HI * .3, a, HI * .7, b - a); }; post(-4, 106); for (let i = i1; i >= s.k; i--) { const y = i * HZ - e; this.ring(c, x, y, s.at(i), -0 + this.turn(s.A), 1); post(y - HZ + 1, y); c.fillStyle = core; c.beginPath(); c.ellipse(x, y, HI, HI * HE, 0, 0, Math.PI); c.fill(); }
    post(-4, s.k * HZ - e - HZ + 2); for (const g of s.gone) { const q = (n - g.t) / .7; if (q >= 0 && q < 1) this.ring(c, x, g.z - e - q * (g.s ? -14 : 9), g, this.turn(g.A) + q, 1 + q * (g.s ? .9 : .4), 1 - q); } const y = s.wall - e; if (y > -8) { c.fillStyle = T.dark ? '#0C0E11' : '#2B2F37'; c.beginPath(); c.moveTo(-2, -10); for (let i = 0; i <= 12; i++) c.lineTo(i * w / 12, y + (i % 2 ? 0 : 3)); c.lineTo(w + 2, -10); c.fill(); }
  }
  turn(A) { return A; }
  hero(c, s, id, a, n) { const [x, y] = this.place(s), me = id === this.g.id, near = me && this.s.hit && n - this.s.hit < .09 ? .8 : 1, st = clamp(s[2] / 260, -.12, .3); if (me && this.s.fall > 2) for (let i = 1; i < 5; i++) { c.globalAlpha = .4 - i * .08; dot(c, x, y - i * 3, 2.6 - i * .35, i % 2 ? COL[3] : COL[7]); } c.globalAlpha = a; c.fillStyle = 'rgba(0,0,0,.2)'; if (me) { c.beginPath(); c.ellipse(x, this.s.k * HZ - this.e + (HR + HI) / 2 * HE + .6, 2.6, .9, 0, 0, 7); c.fill(); } c.save(); c.translate(x, y); c.scale((2 - near) * (1 - st * .5), near * (1 + st)); guy(this, c, 0, -2.6, me ? 5.6 : 4.6, id, me ? 1 : .8, 0, 2); c.restore(); c.globalAlpha = 1; }
}
export const helice = trial({
  id: 'helice', name: 'Hélice', rule: 'Glisse pour tourner la tour. Tombe par les trous, jamais sur le rouge.', calm: 1.5, trio: true,
  how: 'Trois étages traversés d\'un coup, et tu casses le suivant, même rouge. Le plafond descend de plus en plus vite. Trois vies, le dernier debout gagne.',
  art: L('M12 1V23', 'G', 4) + P('M2 8Q12 13 22 8V10.500Q12 15.500 2 10.500Z', 'B') + P('M2 17Q12 22 22 17V19.500Q12 24.500 2 19.500Z', 'V') + O(7.500, 5.500, 2.600, 'R'), demo: clip(Helix, Tower, { seed: 9, from: 2, w: 70, top: 14 }),
}, Helix, Tower);

/* ---------- Anneaux ----------
 * On ne traverse que sa couleur. */
const INK4 = [1, 2, 3, 5], GAPY = 50, TH = 3.4, FLOOR = pace(7.5, .11, 17), KICK = 47, FALL = 128;
class Rings extends Run {
  constructor(seed) { super(seed, 6100); this.O = []; this.y = 0; this.v = KICK; this.k = 0; this.top = 0; this.wait = 0; this.ring(6); }
  ring(i) { const { r, O } = this; while (O.length <= i) { const n = O.length, lv = Math.min(1, n / 24), two = n > 5 && r() < .3; O.push({ y: 34 + n * GAPY, R: r.range(15, 18.5), w: r.pick([-1, 1]) * lerp(r.range(1.5, 2), r.range(2.1, 3), lv), ph: r() * TAU, c: r.int(4), two }); } return O[i]; }
  /** Couleur de la balle : elle change après chaque anneau. */
  get c() { return this.ring(this.k).c; }
  arc(o, a, t, s = 1) { return Math.floor(mod(a - o.ph - o.w * s * t, TAU) / TAU * 4); }
  bad(y, t, k = this.k, m = 0) { for (const i of [k - 1, k, k + 1]) { if (i < 0) continue; const o = this.ring(i), d = y - o.y, c = this.ring(i > k ? k : i).c; if (i < k) continue; for (const [R, s] of o.two ? [[o.R, 1], [o.R - 6.5, -1]] : [[o.R, 1]]) { const a = d > 0 ? -Math.PI / 2 : Math.PI / 2; if (Math.abs(Math.abs(d) - R) < TH / 2 + 1.7 + m * 4 && (this.arc(o, a + m, t, s) !== c || m && this.arc(o, a - m, t, s) !== c)) return true; } } return false; }
  get wall() { return FLOOR.at(this.t - 3) - 62; }
  step(dt) { this.t += dt; this.v -= FALL * dt; this.y += this.v * dt; const o = this.ring(this.k); this.ring(this.k + 4); if (this.y > this.top) this.top = this.y; if (this.y < this.low) { this.y = this.low; this.v = Math.max(0, this.v); } if (this.bad(this.y, this.t)) this.die(); if (this.y > o.y + o.R + 7) { this.k++; this.score = this.k; this.ev.push('pass'); } if (this.y < this.wall) this.die(); }
  /** On ne retombe pas plus bas que l'anneau passé. */
  get low() { const o = this.k ? this.ring(this.k - 1) : null; return o ? o.y + o.R + 4.5 : -4; }
  reset() { const o = this.ring(this.k); if (o.y - o.R - 9 < this.wall + 22) { this.k++; this.score = this.k; } this.y = this.ring(this.k).y - this.ring(this.k).R - 9; this.v = KICK * .5; }
  tap() { this.v = KICK; this.ev.push('jump'); }
  /** Cherche une suite de coups qui passe l'anneau, sinon une qui tient en l'air. */
  auto() {
    if (this.t < this.wait) return; this.wait = this.t + .06; const N = 8, o = this.ring(this.k), out = this.y - o.y < -o.R, goal = o.y + (out ? 5 - o.R : o.R + 6), hov = o.y + (out ? -o.R - 9 : -2); let first = null;
    const go = (y, v, t, n, need) => { if (need && y > goal) return true; if (!n) return !need; for (const a of need || y < hov ? [1, 0] : [0, 1]) { if (a && v > 28) continue; let Y = y, V = a ? KICK : v, q = t, ok = true; for (let i = 0; i < 5 && ok; i++) { V -= FALL * .02; Y += V * .02; q += .02; ok = !this.bad(Y, q, this.k, .13) && Y > this.wall; } if (ok && go(Y, V, q, n - 1, need)) { if (n === N) first = a; return true; } } return false; };
    if (!go(this.y, this.v, this.t, N, true) && !go(this.y, this.v, this.t, N, false)) first = this.v < 0 ? 1 : 0; if (first) this.tap();
  }
  state() { return [this.y, this.v]; }
}
class Anneaux extends Trial {
  layout() { this.wide = 62; super.layout(); }
  get cam() { const s = this.s, to = Math.max(s.y + 14, s.ring(s.k).y - 8); this.e = this.e === undefined || Math.abs(this.e - to) > 120 ? to : lerp(this.e, to, .07); return this.e; }
  y(y) { return 50 - (y - (this.e ?? 0)); } place(s) { return [this.w / 2, this.y(s[0])]; }
  arcs(c, x, y, R, a, th = TH, A = 1) { c.lineWidth = th; c.lineCap = 'butt'; for (let i = 0; i < 4; i++) { c.globalAlpha = A; c.strokeStyle = COL[INK4[i]]; c.beginPath(); c.arc(x, y, R, a + i * TAU / 4 + .035, a + (i + 1) * TAU / 4 - .035); c.stroke(); } c.globalAlpha = 1; }
  world(c, n, w) {
    this.cam; const s = this.s, x = w / 2; for (let i = Math.max(0, s.k - 1); i < s.k + 4; i++) { const o = s.ring(i), y = this.y(o.y); if (y < -30 || y > 130) continue; const old = i < s.k ? .25 : 1; this.arcs(c, x, y, o.R, o.ph + o.w * n, TH, old); if (o.two) this.arcs(c, x, y, o.R - 6.5, o.ph - o.w * n, TH, old); const Y = this.y(o.y + GAPY / 2 + 1), nx = s.ring(i + 1); if (i >= s.k) { c.save(); c.translate(x, Y); c.rotate(n * 2); for (let j = 0; j < 4; j++) { c.fillStyle = COL[INK4[j]]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 2.4, j * TAU / 4, (j + 1) * TAU / 4); c.fill(); } c.restore(); dot(c, x, Y, 1.2, COL[INK4[nx.c]]); } }
    const y = this.y(s.wall); if (y < 104) { c.fillStyle = T.dark ? '#0C0E11' : '#2B2F37'; c.beginPath(); c.moveTo(-2, 110); for (let i = 0; i <= 12; i++) c.lineTo(i * w / 12, y + (i % 2 ? 3 : 0)); c.lineTo(w + 2, 110); c.fill(); }
  }
  hero(c, s, id, a) { const [x, y] = this.place(s); if (id !== this.g.id) { const X = x + (this.g.ids.indexOf(id) - (this.g.ids.length - 1) / 2) * 9; if (Math.abs(y) < 200) guy(this, c, X, y, 4, id, a, 0, 2); return; } const k = COL[INK4[this.s.c]], st = clamp(s[1] / 300, -.14, .2); c.save(); c.translate(x, y); c.scale(1 - st * .5, 1 + st); dot(c, 0, 0, 2.9, shade(k, -.25)); dot(c, 0, -.15, 2.6, k); for (const q of [-1, 1]) { dot(c, q * .95, -.5, .75, '#fff'); dot(c, q * .95, -.6 - st * 1.5, .36, '#16181D'); } c.restore(); }
}
export const anneaux = trial({
  id: 'anneaux', name: 'Anneaux', rule: 'Touche pour sauter. Ne traverse que la partie de ta couleur.', calm: 1.6, trio: true,
  how: 'La balle change de couleur après chaque anneau. Les pointes montent derrière toi, et plus loin les anneaux se dédoublent. Trois vies, le dernier debout gagne.',
  art: `<g fill="none" stroke-width="3.600"><path d="M12 2.500A8.500 8.500 0 0 1 20.500 11" stroke="#C5402D"/><path d="M20.500 11A8.500 8.500 0 0 1 12 19.500" stroke="#2C54A6"/><path d="M12 19.500A8.500 8.500 0 0 1 3.500 11" stroke="#E4AF33"/><path d="M3.500 11A8.500 8.500 0 0 1 12 2.500" stroke="#4B9AB3"/></g>` + O(12, 11, 2.600, 'R') + L('M12 22.800V22.600', 'K', 2), demo: clip(Rings, Anneaux, { seed: 4, from: 3, w: 62, top: 14 }),
}, Rings, Anneaux);

/* ---------- Liane ----------
 * On s'accroche, on se balance, on lâche. */
const SG = 92, REACH = 50, LP = pace(24, .8, 66);
class Swing extends Run {
  constructor(seed) { super(seed, 6200); this.N = [{ x: 30, y: 16 }]; this.hold = false; this.i = 0; this.wait = 0; this.node(30); this.hang(0); }
  /** Pendu à une liane : on part de là, et on y reste un moment tant qu'on n'a rien touché. */
  hang(i) { const o = this.N[i]; this.h = this.i = i; this.x = o.x - 14; this.y = o.y + 17; this.L = Math.hypot(14, 17); this.vx = 22; this.vy = 16; this.got = this.t; }
  node(i) { const { r, N } = this; while (N.length <= i) { const n = N.length, lv = Math.min(1, n / 40), o = N.at(-1); N.push({ x: o.x + r.range(24, 31) + lv * 12, y: clamp(o.y + r.range(-9, 9), 9, 32) }); } return N[i]; }
  get wall() { return LP.at(this.t - 3.5) - 42; }
  /** La meilleure prise : devant, à portée. */
  pick() { let b = -1, bs = 1e9; for (let i = Math.max(0, this.i - 2); this.node(i).x < this.x + REACH; i++) { const o = this.N[i], d = Math.hypot(o.x - this.x, o.y - this.y); if (d > REACH || o.y > this.y - 2 || o.x < this.x - 6) continue; const s = Math.abs(o.x - this.x - 15) + d * .2; if (s < bs) { bs = s; b = i; } } return b; }
  grab() { if (this.h >= 0) return; const i = this.pick(); if (i < 0) return; this.h = i; this.i = Math.max(this.i, i); const o = this.N[i]; this.L = Math.max(9, Math.hypot(o.x - this.x, o.y - this.y)); this.ev.push('grab'); }
  drop() { if (this.h < 0) return; this.h = -1; this.vx = Math.max(this.vx * 1.04, 22); this.vy = this.vy * 1.04 - 9; this.ev.push('jump'); }
  tap() { this.hold = true; this.grab(); } free() { this.hold = false; this.drop(); }
  step(dt) {
    this.t += dt; if (this.hold && this.h < 0) this.grab(); else if (!this.hold && this.h >= 0 && this.t > this.idle) this.drop(); this.vy += SG * dt; if (this.h >= 0) { const o = this.N[this.h], s = Math.hypot(this.vx, this.vy); if (this.vx > 0 && s < 74) { this.vx *= 1 + .5 * dt; this.vy *= 1 + .5 * dt; } this.x += this.vx * dt; this.y += this.vy * dt; this.L = Math.max(12, this.L - 5 * dt); const dx = this.x - o.x, dy = this.y - o.y, d = Math.hypot(dx, dy) || 1; if (d > this.L) { const nx = dx / d, ny = dy / d, vr = this.vx * nx + this.vy * ny; this.x = o.x + nx * this.L; this.y = o.y + ny * this.L; if (vr > 0) { this.vx -= vr * nx; this.vy -= vr * ny; } } } else { this.x += this.vx * dt; this.y += this.vy * dt; if (this.vy > 80) this.vy = 80; } if (this.y < 3) { this.y = 3; this.vy = Math.max(0, this.vy); }
    this.score = Math.max(this.score, this.x / 10); const p = Math.floor(this.x / 60); if (p > (this.pp ?? 0)) { this.pp = p; this.ev.push('pass'); } if (this.y > 97 || this.x < this.wall) this.die(); if (this.y > 97) { this.y = 97; this.vy = -60; }
  }
  reset() { this.hold = false; this.x = Math.max(this.x, this.wall + 34); let i = 0; while (this.node(i).x < this.x + 12) i++; this.hang(i); }
  auto() { if (this.h < 0) { this.hold = false; if (this.t > this.wait && (this.vy > 4 || this.y > 48)) { this.tap(); if (this.h >= 0) this.got = this.t; } } else { const o = this.N[this.h], dx = this.x - o.x; if (dx > this.L * .5 && this.vy < 0 || dx > this.L * .8 || this.vx < 0 && dx > 0 && this.t - this.got > .4) { this.free(); this.wait = this.t + .16; } } }
  /** La tête ailleurs : lâche trop tôt. */
  drift() { if (this.h >= 0 && this.t - this.got > .12) this.free(); }
  state() { return [this.x, this.y, this.h, this.vx, this.vy]; }
}
class Vines extends Trial {
  get cam() { const to = this.s.x; this.e = this.e === undefined || Math.abs(this.e - to) > 60 ? to : lerp(this.e, to, .14); return this.e; }
  X(x) { return x - (this.e ?? 0) + this.w * .36; } place(s) { return [this.X(s[0]), s[1]]; }
  up() { this.s.free(); } cancel() { this.s.free(); } key(e) { if (e.key === ' ') { if (this.s.hold) this.s.free(); else this.s.tap(); } }
  ev(e) { if (e === 'grab') { this.g.sfx('pick', { vol: .6 }); this.g.buzz('click'); } else super.ev(e); }
  world(c, n, w) {
    this.cam; const s = this.s, e = this.e; for (const [v, h, k] of [[.18, 44, .5], [.4, 26, .9]]) { c.globalAlpha = k; c.fillStyle = T.cell; for (let i = -1; i < w / 13 + 2; i++) { const j = i + Math.floor(e * v / 13), x = j * 13 - e * v; box(c, x, 100 - h - mod(j * 7919, 11) * 1.6, 11.5, 90, 1.5, T.cell); } } c.globalAlpha = 1;
    c.fillStyle = T.dark ? '#2A2F37' : '#C9CFD8'; c.fillRect(-1, -1, w + 2, 4.5); for (let i = Math.floor(e / 8) - 6; i * 8 - e < w; i++) box(c, this.X(i * 8), 3, 7.4, 1.4, .5, T.line); for (let i = 0; i < s.N.length; i++) { const o = s.N[i], x = this.X(o.x); if (x < -6) continue; if (x > w + 6) break; line(c, T.line, .8, [x, 3], [x, o.y]); const on = i === s.h || s.h < 0 && i === (this.demo ? -1 : s.pick()); dot(c, x, o.y, on ? 2.8 : 2.2, on ? COL[7] : COL[8]); dot(c, x, o.y, 1, T.panel); }
    c.fillStyle = COL[1]; c.beginPath(); c.moveTo(-1, 101); const k = mod(this.X(0), 6); for (let i = -1; i < w / 6 + 2; i++) { c.lineTo(k + i * 6, 101); c.lineTo(k + i * 6 + 3, 94.5); } c.lineTo(w + 6, 101); c.fill(); const wl = this.X(s.wall); if (wl > -4) { c.fillStyle = T.dark ? '#0C0E11' : '#2B2F37'; c.beginPath(); c.moveTo(-10, -2); for (let i = 0; i <= 14; i++) c.lineTo(wl + (i % 2 ? 3 : 0), i * 102 / 14); c.lineTo(-10, 102); c.fill(); }
  }
  hero(c, s, id, a) { const [x, y] = this.place(s), h = Math.round(s[2]); let rot = clamp(s[4] / 140, -.5, .5); if (h >= 0 && this.s.node(h)) { const o = this.s.N[h], X = this.X(o.x); if (Math.hypot(X - x, o.y - y) < REACH + 12) { c.globalAlpha *= a; line(c, WOODY, .9, [x, y - 1], [X, o.y]); c.globalAlpha /= a; rot = Math.atan2(x - X, y - o.y) * -.7; } } guy(this, c, x, y, 6.6, id, a, rot); }
}
const WOODY = '#B98A5E';
export const liane = trial({
  id: 'liane', name: 'Liane', rule: 'Reste appuyé pour t\'accrocher et te balancer, lâche pour sauter.', calm: 1.4, trio: true,
  how: 'Lâche en remontant pour aller loin. En bas, des pointes. Derrière, l\'ombre avance de plus en plus vite. Trois vies, le dernier debout gagne.',
  art: O(6, 4, 2.600, 'O') + O(19, 6, 2.600, 'G') + L('M6 4L13.500 14', 'K', 1.800) + Q(10.700, 11.500, 7, 'R', 1.500) + P('M1 23L4.500 18.500L8 23L11.500 18.500L15 23L18.500 18.500L22 23Z', 'V'), demo: clip(Swing, Vines, { seed: 6, from: 2 }),
}, Swing, Vines);
