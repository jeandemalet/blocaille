// Passe-trappe : un élastique, une petite trappe, et des palets à faire passer chez les autres. Ils font pareil, et la cloche compte ce qui traîne.
import { Play, Stand, stand, booth, rng, mix, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { doigt } from './aide.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const H = 150, WALL = 32, BAND = 124, PULL = 19, EDGE = 3, PERIOD = 19, LEFT = 1, FUSE = 11, hyp = Math.hypot, TAU = Math.PI * 2, ANCH = [[3, BAND], [97, BAND]];
/** Les palets : rayon, poids, points au passage. 0 simple, 1 doré, 2 lourd, 3 pétard. */
const SORTE = [{ r: 5.4, m: 1, pts: 1 }, { r: 5.4, m: 1, pts: 3 }, { r: 7.2, m: 2.4, pts: 2 }, { r: 5.4, m: 1, pts: 2 }];
/** Les murs : où sont les trappes, si elles bougent, et ce qui gêne le passage. */
const MURS = [
  () => ({ g: [[50, 11]] }), r => ({ g: [[24 + r() * 8, 11]] }), r => ({ g: [[68 + r() * 8, 11]] }), () => ({ g: [[24, 9.5], [76, 9.5]] }), r => ({ g: [[50, 12]], move: 24, v: .9 + r() * .4 }), () => ({ g: [[50, 11]], pegs: [[50, 68], [26, 60], [74, 60]] }), r => ({ g: [[30, 10], [70, 10]], move: 12, v: 1.1 }), r => ({ g: [[r() < .5 ? 21 : 79, 11]], pegs: [[50, 62]] }), () => ({ g: [[50, 13]], bat: 1 }), () => ({ g: [[50, 9]] }),
];
/** Où part un palet tiré sous l'élastique : tout droit, un peu ramené vers le milieu quand on tire de côté. */
const elan = x => { const u = (50 - x) * .0024, d = hyp(u, 1); return [u / d, -1 / d]; };

class Planche extends Play {
  constructor(seed) {
    super(seed, 8710); this.H = H; this.l = []; this.no = 0; this.held = new Map(); const r = rng(mix(seed, 8711)); this.murs = [MURS[r.int(3)], ...r.shuffle(MURS.slice(3))].map(f => f(r)); this.drops = Array.from({ length: 8 }, (_, i) => ({ t: 3.5 + (i >> 1) * PERIOD + (i % 2) * 6 + r() * 4, k: r.pick(i < 2 ? [1, 2, 2, 1, 1, 0] : [1, 3, 2, 1, 3, 0]), x: r() })); this.turn = 0; this.bell = PERIOD; this.col = 8; this.rung = -9; this.gone = 0; this.vib = -9; this.fill = 0; this.old = []; this.pose = Array.from({ length: 4 }, () => [[50, 100], [28, 90], [72, 90], [38, 78], [62, 78], [50, 88]].map(([x, y]) => [x + (r() - .5) * 8, y + (r() - .5) * 5])); this.servir();
  }
  /** Après chaque cloche, tout le monde repart avec la même table. */
  servir() { const n = this.turn > 1 ? 6 : 5; this.pose[this.turn]?.slice(0, n).forEach(([x, y], i) => this.l.push(this.puck(0, x, y, { born: this.t + i * .05 }))); }
  puck(k, x, y, o = {}) { return { id: ++this.no, k, x, y, u: 0, v: 0, ...SORTE[k], c: null, born: this.t, fuse: k === 3 ? this.t + FUSE : 0, ...o }; }
  get mur() { return this.murs[this.turn % this.murs.length]; }
  /** Les ouvertures en ce moment. */
  gates(t = this.t) { const m = this.mur, d = m.move ? Math.sin((t - this.since0) * m.v) * m.move : 0; return m.g.map(([x, w], i) => [x + (m.g.length > 1 && i ? -d : d), w]); }
  get since0() { return this.turn * PERIOD; }
  /** Un palet arrive d'en face, avec sa couleur et, si c'est un pétard, le temps qui lui reste. */
  recv(a) { const [k, c, left] = Array.isArray(a) ? a : [0, 8, 0], g = this.gates(), [x] = g[Math.floor(this.rb() * g.length)]; this.wait = [...(this.wait ?? []), { k: SORTE[k] ? k : 0, c, left, x }]; }
  /** Il glisse par la trappe dès que la place est libre. */
  enter() { const w = this.wait?.[0]; if (!w || this.t < (this.nextIn ?? 0)) return; this.nextIn = this.t + .28; this.wait.shift(); const p = this.puck(w.k, clamp(w.x, 9, 91), 8, { c: w.c, v: 62 + this.rb() * 40, u: (this.rb() - .5) * 14, in: true }); if (w.k === 3) p.fuse = this.t + Math.max(3.5, w.left); this.l.push(p); this.ev.push(['sfx', 'swish', { vol: .3, rate: .8 }]); }
  down(x, y, id) { let best = null, top = 11; for (const p of this.l) { if (p.in || [...this.held.values()].some(h => h.p === p)) continue; const d = hyp(p.x - x, p.y - y) - p.r * .4; if (d < top) { top = d; best = p; } } if (!best) return; this.held.set(id, { p: best, x, y }); best.u = best.v = 0; this.ev.push(['sfx', 'pick', { vol: .35 }, 'tick']); }
  move(x, y, id) { const h = this.held.get(id); if (h) { h.x = x; h.y = y; } }
  up(x, y, id, cut) {
    const l = cut ? [...this.held.keys()] : [id]; for (const i of l) { const h = this.held.get(i); if (!h) continue; this.held.delete(i); const { p } = h, s = this.pull(p); if (s < .1 || cut) { if (p.y > BAND - p.r) { p.v = -40; } else { p.u = clamp(h.u ?? 0, -70, 70); p.v = clamp(h.v ?? 0, -45, 60); } continue; } const [a, b] = elan(p.x), v = (70 + 250 * s) / Math.sqrt(p.m); p.u = a * v; p.v = b * v; p.shot = this.t; this.vib = this.t; this.vx = p.x; this.vs = s; this.ev.push(['sfx', 'swish', { vol: .3 + s * .35, rate: .9 + s * .5 }, s > .7 ? 'heavy' : 'click']); }
  }
  /** De combien l'élastique est tendu, de 0 à 1. */
  pull(p) { return clamp((p.y - BAND + p.r) / PULL, 0, 1); }
  pass(p) { this.l = this.l.filter(o => o !== p); this.gone++; this.combo = this.t - (this.lastPass ?? -9) < 1.6 ? this.combo + 1 : 0; this.lastPass = this.t; const v = p.pts + Math.min(3, this.combo); this.add(v, clamp(p.x, 12, 88), WALL + 9); this.ev.push(['note', Math.min(15, 3 + this.combo * 2 + p.k), .8], ['send', [p.k, this.col, Math.max(0, +(p.fuse - this.t).toFixed(1))]], ['burst', p.k === 1 ? 3 : this.col, p.x, WALL, 9, 240, 8]); if (!this.l.some(o => !o.in) && !this.wait?.length) { this.add(5, 50, 80); this.ev.push(['say', 'Table vide', 50, 66], ['sfx', 'win', { vol: .5 }], ['ring', this.col, 50, 80, 120]); this.fill = this.t + 1.3; } }
  bang(p) { this.l = this.l.filter(o => o !== p); for (const [i, h] of this.held) if (h.p === p) this.held.delete(i); this.add(-4, p.x, p.y); this.boom = { x: p.x, y: p.y, t: this.t }; for (const o of this.l) { const d = hyp(o.x - p.x, o.y - p.y) || 1, f = clamp(1 - d / 60, 0, 1) * 190; o.u += (o.x - p.x) / d * f; o.v += (o.y - p.y) / d * f; } this.ev.push(['sfx', 'boom', { vol: .7 }, 'fall'], ['shake', 14], ['burst', 1, p.x, p.y, 22, 380, 11]); }
  step(dt) {
    const t = this.t += dt; if (this.seul && t > (this.venu ?? 1)) { this.venu = t + .95; this.recv([0, [1, 3, 6][Math.floor(t) % 3], 0]); } this.enter(); while (this.drops.length && t > this.drops[0].t) { const d = this.drops.shift(); this.recv([d.k, 8, FUSE]); if (d.k === 3) this.ev.push(['sfx', 'warn', { vol: .4 }]); } if (this.fill && t > this.fill) { this.fill = 0; if (!this.l.length) for (let i = 0; i < 2; i++) this.recv([0, 8, 0]); }
    if (t > this.bell) { const n = this.l.filter(p => !p.in); this.rung = t; this.turn++; this.bell += PERIOD; this.held.clear(); this.job = null; if (n.length) this.add(-LEFT * n.length, 82, 22); else this.add(5, 50, 74); this.ev.push(['sfx', 'cloche5', { vol: .6 }, 'heavy'], ...n.map(p => ['burst', p.k === 1 ? 3 : p.c ?? this.col, p.x, p.y, 4, 170, 8]), ...n.slice(0, 9).map(p => ['say', '−1', p.x, p.y, 1])); if (n.length > 5) this.ev.push(['shake', 8]); if (!n.length) this.ev.push(['say', 'Rien ne traîne', 50, 62]); this.l = []; this.wait = []; this.fill = 0; this.servir(); }
    for (const h of this.held.values()) { const p = h.p, px = p.x, py = p.y, X = clamp(h.x, EDGE + p.r, 100 - EDGE - p.r), Y = clamp(h.y, WALL + 16, BAND + PULL), d = hyp(X - p.x, Y - p.y), m = Math.min(d, 420 * dt); if (d > .01) { p.x += (X - p.x) / d * m; p.y += (Y - p.y) / d * m; } const a = Math.min(1, dt * 18); h.u = lerp(h.u ?? 0, (p.x - px) / dt, a); h.v = lerp(h.v ?? 0, (p.y - py) / dt, a); p.u = p.v = 0; }
    const on = new Set([...this.held.values()].map(h => h.p)), gates = this.gates(), m = this.mur, out = []; for (const p of this.l) {
      if (!on.has(p)) { const s = hyp(p.u, p.v), k = Math.max(0, s - (34 + s * .42) * dt); if (s > 0) { p.u *= k / s; p.v *= k / s; } p.x += p.u * dt; p.y += p.v * dt; }
      if (p.x < EDGE + p.r) { p.x = EDGE + p.r; this.knock(p, p.u); p.u = Math.abs(p.u) * .8; } if (p.x > 100 - EDGE - p.r) { p.x = 100 - EDGE - p.r; this.knock(p, p.u); p.u = -Math.abs(p.u) * .8; } if (!on.has(p) && p.y > BAND - p.r && !(p.shot && t - p.shot < .2 && p.v < 0)) { if (p.v > 0) { this.vib = t; this.vx = p.x; this.vs = Math.min(1, p.v / 200); p.v = -p.v * .55; } p.y = Math.min(p.y, BAND - p.r + Math.max(0, p.y - BAND + p.r) * .7); }
      // Le mur, sa trappe, et ses deux coins ronds
      if (p.in && p.y > WALL + p.r + 1.5) p.in = false; if (p.y - p.r < WALL + 2.5 && p.y + p.r > WALL - 2.5) { const g = gates.find(([x, w]) => Math.abs(p.x - x) < w); if (!g) { if (p.in) p.x = clamp(p.x, gates[0][0] - 2, gates[0][0] + 2); else if (p.y > WALL) { p.y = WALL + 2.5 + p.r; this.knock(p, p.v); p.v = Math.abs(p.v) * .72; } } else for (const e of [-1, 1]) this.peg(p, g[0] + e * (g[1] + 2.5), WALL, 2.5); }
      for (const [x, y] of m.pegs ?? []) this.peg(p, x, y, 4); if (m.bat) { const a = (t - this.since0) * 1.7, X = 50, Y = 66; for (const e of [-1, 1]) for (const q of [.35, .7, 1]) this.peg(p, X + Math.cos(a) * 17 * q * e, Y + Math.sin(a) * 17 * q * e, 2.8, e * q); this.peg(p, X, Y, 3.2); }
      if (!p.in && p.y < WALL - 6) out.push(p); if (p.in && p.v < 20) p.v += 60 * dt; if (p.k === 3 && t > p.fuse) out.push(p);
    }
    for (let q = 0; q < 2; q++) for (let i = 0; i < this.l.length; i++) for (let j = i + 1; j < this.l.length; j++) {
      const a = this.l[i], b = this.l[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || .01, o = a.r + b.r - d; if (o <= 0) continue; const nx = dx / d, ny = dy / d, wa = on.has(a) ? 0 : 1 / a.m, wb = on.has(b) ? 0 : 1 / b.m, w = wa + wb; if (!w) continue; a.x -= nx * o * wa / w; a.y -= ny * o * wa / w; b.x += nx * o * wb / w; b.y += ny * o * wb / w; const ha = on.has(a) ? [...this.held.values()].find(h => h.p === a) : a, hb = on.has(b) ? [...this.held.values()].find(h => h.p === b) : b, vn = ((hb.u ?? 0) - (ha.u ?? 0)) * nx + ((hb.v ?? 0) - (ha.v ?? 0)) * ny; if (vn >= 0) continue; const J = -1.82 * vn / w; a.u -= J * nx * wa; a.v -= J * ny * wa; b.u += J * nx * wb; b.v += J * ny * wb; if (vn < -25) this.ev.push(['sfx', 'tick', { vol: Math.min(.5, -vn / 260), rate: 1.1 }]);
    }
    for (const p of out) if (p.y < WALL - 6) this.pass(p); else if (this.l.includes(p)) this.bang(p);
  }
  knock(p, v) { if (Math.abs(v) > 35 && this.t - (p.kn ?? -9) > .08) { p.kn = this.t; this.ev.push(['sfx', 'hit', { vol: Math.min(.4, Math.abs(v) / 420), rate: 1.3 }]); } }
  peg(p, x, y, r, w = 0) { const dx = p.x - x, dy = p.y - y, d = hyp(dx, dy) || .01; if (d >= r + p.r) return; const nx = dx / d, ny = dy / d; p.x = x + nx * (r + p.r); p.y = y + ny * (r + p.r); const v = p.u * nx + p.v * ny; if (v < 0) { this.knock(p, v); p.u -= 1.75 * v * nx; p.v -= 1.75 * v * ny; } if (w) { p.u += nx * 26; p.v += ny * 26; } }
  /** Le robot amène un palet sous l'élastique, à l'endroit d'où la trappe est dans l'axe. */
  auto(dt) {
    const { t, rb, lv } = this, j = this.job; if (j && !this.l.includes(j.p)) { this.held.delete(9); this.job = null; return; } if (!j) { if (t < (this.wt ?? .8)) return; const l = this.l.filter(p => !p.in && hyp(p.u, p.v) < 90); if (!l.length) return; const p = l.reduce((a, b) => (b.k === 3 ? 60 : 0) + (b.k === 1 ? 12 : 0) + b.y * .35 - hyp(b.u, b.v) * .3 > (a.k === 3 ? 60 : 0) + (a.k === 1 ? 12 : 0) + a.y * .35 - hyp(a.u, a.v) * .3 ? b : a); this.down(p.x, p.y, 9); if (!this.held.has(9)) return; const q = this.held.get(9).p, y = BAND - q.r + PULL * lerp(.6, .92, rb()), go = .3 + (y - WALL) / 200, G = this.gates(t + 1); let best = 50, top = 1e9; for (let x = 10; x <= 90; x += .5) { const [a, b] = elan(x), X = x + a / b * (WALL - y); for (const [gx] of G) { const e = Math.abs(X - gx) * 3 + Math.abs(x - q.x) * .08 + (this.mur.pegs?.some(([u, v]) => Math.abs(x + a / b * (v - y) - u) < 9) ? 30 : 0); if (e < top) { top = e; best = x; } } } this.job = { p: q, x: best + (rb() - .5) * lerp(15, 2.4, lv), y, t: 0, x0: q.x, y0: q.y, d: lerp(1, .42, lv) * (.8 + rb() * .4), go }; return; }
    j.t += dt; const k = clamp(j.t / j.d, 0, 1), e = k * k * (3 - 2 * k); this.move(lerp(j.x0, j.x, e), lerp(j.y0, j.y, e), 9); if (k >= 1 && j.t > j.d + .12) { this.up(0, 0, 9); this.job = null; this.wt = t + lerp(.7, .1, lv) * (.6 + rb() * .8); }
  }
  look() { return this.l.flatMap(p => [p.x, p.y, p.r, p.k === 1 ? 3 : p.k === 3 ? 1 : p.c && p.c !== 8 ? p.c : 0]); }
}

/* ---------- Dessin ---------- */
/** Un palet de bois peint, avec son signe. */
const palet = (c, p, t, col, z = 1) => {
  const r = p.r * z, f = p.k === 1 ? COL[3] : p.k === 3 ? T.dark ? '#090A0D' : '#23262D' : COL[p.c ?? col]; c.save(); c.translate(p.x, p.y); dot(c, 0, .9, r, shade(f, -.34)); dot(c, 0, 0, r, f); c.strokeStyle = p.k === 3 ? '#3C414B' : shade(f, -.16); c.lineWidth = r * .16; c.beginPath(); c.arc(0, 0, r * .66, 0, 7); c.stroke();
  if (p.k === 1) { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const q = r * (i % 2 ? .2 : .46), a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); } else if (p.k === 2) for (const a of [.8, 2.36, 3.93, 5.5]) dot(c, Math.cos(a) * r * .38, Math.sin(a) * r * .38, r * .11, 'rgba(255,255,255,.85)');
  else if (p.k === 3) { const left = Math.max(0, p.fuse - t), hot = left < 4 && Math.sin(t * (left < 2 ? 34 : 20)) > 0; if (hot) dot(c, 0, 0, r * .82, COL[1]); c.strokeStyle = COL[7]; c.lineWidth = r * .2; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r * 1.06, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left / FUSE, 0, 1)); c.stroke(); text(c, String(Math.ceil(left)), 0, r * .06, r * 1.05, '#fff', { w: 800 }); } c.restore();
};
class PlancheView extends Stand {
  init() { this.s.col = this.demo ? 2 : SLOT[this.g.id]; this.s.seul = this.demo; }
  world(c, s, _, dt) {
    const t = s.t, D = T.dark, me = s.col, wood = D ? '#2B2F38' : '#E4E7EB', rail = D ? '#4A515E' : '#A9B1BD', left = s.bell - t, n = s.l.filter(p => !p.in).length; box(c, 0, 0, 100, H, 0, wood); box(c, 0, 0, 100, WALL, 0, D ? '#22262D' : '#D3D8DF'); box(c, 0, BAND, 100, H - BAND, 0, D ? '#22262D' : '#D3D8DF');
    // Le compte à rebours de la cloche, et ce qu'elle coûterait
    // Elle n'arrive qu'une fois le premier palet passé, ou après quelques secondes
    if (s.turn || s.gone || t > 7 || this.demo) s.hb ??= t; const hb = this.demo ? 1 : s.hb === undefined ? 0 : ease.back(clamp((t - s.hb) / .4, 0, 1)); c.save(); c.translate(0, -18 * (1 - hb));
    const near = left < 5, ring = t - s.rung < .8 ? Math.sin((t - s.rung) * 40) * (1 - (t - s.rung) / .8) * .5 : near ? Math.sin(t * 26) * .12 : 0; c.save(); c.translate(11, 8); c.rotate(ring); const bc = near ? COL[1] : D ? '#969DA9' : '#656B76'; c.fillStyle = bc; c.beginPath(); c.moveTo(-5, 4); c.bezierCurveTo(-3.2, 2, -4.4, -5, 0, -5); c.bezierCurveTo(4.4, -5, 3.2, 2, 5, 4); c.fill(); dot(c, 0, 5.4, 1.4, bc); c.restore(); box(c, 20, 5.4, 49, 5, 2.5, D ? '#363B44' : '#BFC6CF'); const k = clamp(left / PERIOD, 0, 1); if (k > .03) box(c, 20, 5.4, 49 * k, 5, 2.5, bc); if (n) palet(c, { x: 77, y: 7.8, r: 3.6, k: 0 }, t, me); c.restore();
    // Le mur et ses trappes
    const g = s.gates().sort((a, b) => a[0] - b[0]); let x = -2; for (const [gx, w] of [...g, [104, 2]]) { const e = gx - w; if (e > x) { box(c, x, WALL - 2.5 + 1, e - x, 5, 2.5, shade(rail, -.25)); box(c, x, WALL - 2.5, e - x, 5, 2.5, rail); } x = gx + w; } const m = s.mur; for (const [X, Y] of m.pegs ?? []) { dot(c, X, Y + 1, 4, shade(rail, -.25)); dot(c, X, Y, 4, rail); } if (m.bat) { const a = (t - s.since0) * 1.7, u = Math.cos(a) * 17, v = Math.sin(a) * 17; line(c, shade(rail, -.25), 5.6, [50 - u, 67 - v], [50 + u, 67 + v]); line(c, rail, 5.6, [50 - u, 66 - v], [50 + u, 66 + v]); dot(c, 50, 66, 1.5, wood); }
    // L'élastique : il suit le palet qu'on tire, et tremble quand il l'a lâché
    const L0 = [...s.held.values()].filter(h => h.p.y > BAND - h.p.r).sort((a, b) => a.p.x - b.p.x), w = clamp(1 - (t - s.vib) * 2.6, 0, 1), pts = [[2, BAND]]; if (L0.length) for (const { p } of L0) pts.push([p.x - p.r * .8, p.y + p.r * .75], [p.x, p.y + p.r + .3], [p.x + p.r * .8, p.y + p.r * .75]); else if (w > 0) pts.push([s.vx, BAND + Math.sin((t - s.vib) * 62) * w * 5.5 * (s.vs ?? .5)]); pts.push([98, BAND]); line(c, COL[me], 1.7, ...pts); for (const [X] of ANCH) { dot(c, X, BAND + .8, 3, shade(rail, -.25)); dot(c, X, BAND, 3, rail); }
    for (const { p } of L0) { const f = s.pull(p); if (f < .1) continue; const [a, b] = elan(p.x), far = 24 + f * 58; for (let i = 1; i < 9; i++) { const d = p.r + 3 + i * far / 9; c.globalAlpha = 1 - i / 11; dot(c, p.x + a * d, p.y + b * d, 1.05, T.ink); } c.globalAlpha = 1; }
    if (s.boom && t - s.boom.t < .35) { const q = (t - s.boom.t) / .35; c.globalAlpha = .5 * (1 - q); dot(c, s.boom.x, s.boom.y, 24 * ease.out(q), COL[1]); c.globalAlpha = 1; }
    for (const p of [...s.l].sort((a, b) => a.y - b.y)) { const b = ease.back(clamp((t - p.born) / .22, 0, 1)), h = [...s.held.values()].some(e => e.p === p); if (hyp(p.u, p.v) > 110) { c.globalAlpha = .22; line(c, COL[p.k === 1 ? 3 : p.c ?? me], p.r * 1.3, [p.x - p.u * .045, p.y - p.v * .045], [p.x, p.y]); c.globalAlpha = 1; } palet(c, p, t, me, b * (h ? 1.08 : 1)); }
    if (this.demo && n) text(c, '−' + n * LEFT, 90, 8.2, 8, near ? COL[1] : T.sub, { w: 800 });
  }
  after(c, t) {
    const s = this.s, g = this.g, u = this.u, l = s.l.filter(p => !p.in), n = l.length, near = s.bell - s.t < 5, q = this.px(90, 8.3); if (s.hb !== undefined && s.t > s.hb + .25) text(c, n ? '−' + n * LEFT : '+5', q.x, q.y, Math.min(26, 8 * u) * (near && n ? 1 + Math.abs(Math.sin(t * 6)) * .12 : 1), near && n ? COL[1] : n ? T.ink : COL[5], { w: 800 });
    // Quand la cloche va sonner, chaque palet montre ce qu'il va coûter
    if (near) for (const p of l) { const a = this.px(p.x + p.r * .8, p.y - p.r * .8), z = 2.9 * u * ease.back(clamp((5 - s.bell + s.t) / .3, 0, 1)); dot(c, a.x, a.y, z, COL[1]); text(c, '−1', a.x, a.y + .5, z * 1.15, '#fff', { w: 800 }); }
    if (g.live() && t < 14 && !s.gone && !s.held.size && l.length) this.montre(c, s, t - .5, l);
  }
  /** Le geste, montré par un doigt : il prend un palet, le tire sous l'élastique, le lâche, et le palet file par la trappe. */
  montre(c, s, t, l) {
    if (t < 0) return; const u = t % 2.6, p = l.reduce((a, b) => b.y > a.y ? b : a), [gx] = s.gates()[0], x = clamp((gx - 12.6) / .748, 12, 88), y = BAND + 12, e = ease.io(clamp((u - .25) / .8, 0, 1)), f = clamp((u - 1.35) / .45, 0, 1), [a, b] = elan(x), k = this.u; let X = lerp(p.x, x, e), Y = lerp(p.y, y, e); const fx = X, fy = Y; if (f) { const d = f * (y - WALL + 12); X = x + a * d; Y = y + b * d; }
    c.save(); c.globalAlpha = u > 1.8 ? 0 : .5; c.translate(this.F.x, this.F.y); c.scale(k, k); if (e > .5 && !f) line(c, COL[s.col], 1.7, [2, BAND], [X, Y + 5], [98, BAND]); if (e >= 1) for (let i = 1; i < 12; i++) { const d = i * (y - WALL + 4) / 12; dot(c, x + a * d, y + b * d, 1, T.ink); } palet(c, { x: X, y: Y, r: 5.4, k: 0 }, 0, s.col); c.restore();
    if (u < 1.75) { const q = this.px(fx + 2, fy + 3); doigt(c, q.x, q.y, t, 4.4 * k, u > .12 && u < 1.35 ? 1 : 0); } const q = this.px(50, BAND + 21.5); text(c, u < 1.3 ? 'Tire' : 'Lâche', q.x, q.y, Math.min(20, 5.4 * k), T.ink, { w: 800 });
  }
  /** Ce qui part garde ma couleur, et vole depuis la trappe. */
  ev(e) { if (e[0] !== 'pose') return; }
  feel(e) { if (e[0] !== 'send') return super.feel(e); const g = this.g, id = g.foe(); if (id === null) return; g.to(id, { a: e[1] }); const p = this.px(this.s.gates()[0][0], 14), q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, e[1][0] === 1 ? 3 : SLOT[g.id], e[1][0] === 2 ? 3 : 1, 22); }
  on(f, d) { if (!d?.a) return; const g = this.g, p = g.foeAt(f), q = this.px(this.s.gates()[0][0], 6); this.s.recv(d.a); g.sfx('drop', { vol: .35 }); g.buzz('tick'); g.fx.fly(p.x, p.y, q.x, q.y, SLOT[f], 1, 18); }
}

const jeu = stand({
  id: 'passetrappe', name: 'Passe-trappe', secs: PERIOD * 4 + .6, trio: true, aim: true, rule: 'Tire tes palets avec l\'élastique et fais-les passer par la trappe : ils tombent chez un autre.',
  how: 'Prends un palet, tire-le sous l\'élastique, et lâche quand la trappe est dans l\'axe. Chaque palet passé rapporte, et ceux qui se suivent de près rapportent plus. Mais les autres t\'en envoient aussi. Toutes les dix-neuf secondes la cloche sonne : chaque palet qui traîne chez toi coûte un point, puis tout le monde repart avec une table neuve et une autre trappe. Vide ta table et gagne cinq points. Le doré en vaut trois, le lourd deux, et le pétard explose chez celui qui l\'a encore à zéro.',
  art: Q(1.5, 6, 7.5, 'G', 1) + Q(1.5, 6, 7.5, 'G', 1) + Q(15, 6, 7.5, 'G', 1) + O(12, 5, 3, 'B') + L('M2 16L9.500 20.500H14.500L22 16', 'K', 1.8) + O(12, 16.6, 3.6, 'B'),
  demo: booth(Planche, PlancheView, { seed: 5, from: 2, secs: 7.5, top: 0, zoom: .667, left: -25 }),
}, Planche, PlancheView);
export const passetrappe = {
  ...jeu, bot(b) { const s = new Planche(b.seed); let said = 0; s.lv = b.level; s.rb = b.rng; s.robot = true; s.col = SLOT[b.id]; return { on(f, d) { if (d?.a) s.recv(d.a); }, tick(t) { while (s.t < t) { s.auto(1 / 60); s.step(1 / 60); } for (const e of s.ev.splice(0)) if (e[0] === 'send') { const l = b.foes(); if (l.length) b.to(b.rng.pick(l), { a: e[1] }); } b.score(Math.floor(s.score)); if (t - said > .25) { said = t; b.snap([H, ...s.look().map(v => Math.round(v))]); } } }; },
};
export { Planche };
