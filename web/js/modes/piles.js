// Les piles : des jetons à six pans. Deux piles voisines de même couleur se fondent, et dix jetons pareils s'envolent.
import { T, COL, text } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P } from '../core/art.js';
import { box } from '../core/mini.js';
import { fine } from './arena.js';

const SECS = 90, RAD = 2, TEN = 10, S3 = Math.sqrt(3), CH = .24, HUES = [1, 2, 3, 5, 6, 7], STONE = 8, DT = 1 / 60, FLY = .2, LAG = .035, PALE = COL.map(h => h ? rgb(h) : [1, 1, 1]);
const CELLS = [], AROUND = []; for (let r = -RAD; r <= RAD; r++) for (let q = -RAD; q <= RAD; q++) if (Math.abs(q + r) <= RAD) CELLS.push({ q, r, x: S3 * (q + r / 2), z: 1.5 * r });
for (const a of CELLS) AROUND.push(CELLS.map((b, i) => i).filter(i => { const b = CELLS[i], d = Math.hypot(b.x - a.x, b.z - a.z); return d > .1 && d < 1.9; }));
const top = l => { if (!l.length) return [0, 0]; const c = l.at(-1); let n = 0; while (n < l.length && l[l.length - 1 - n] === c) n++; return [c, n]; }, layers = l => l.reduce((n, c, i) => n + (c !== l[i - 1]), 0);
class Tray {
  constructor(seed) { this.seed = seed; this.t = 0; this.score = 0; this.a = CELLS.map(() => []); this.k = 0; this.hand = [null, null, null]; this.ev = []; this.job = null; this.dirty = false; this.chain = 0; this.stun = 0; this.at = 0; this.deal(); }
  /** La pile numéro k, la même pour tous. */
  piece(k) { const r = rng(mix(this.seed, 8800 + k)), kinds = HUES.slice(0, k < 12 ? 4 : k < 30 ? 5 : 6), n = 3 + r.int(4), g = r() < .4 ? 1 : r() < .75 ? 2 : 3, l = []; for (let i = 0; i < g; i++) { let c; do c = r.pick(kinds); while (c === l.at(-1)); const m = i === g - 1 ? n - l.length : Math.max(1, Math.round((n - l.length) / (g - i) + r.range(-.8, .8))); for (let j = 0; j < Math.max(1, m); j++) l.push(c); } return l; }
  deal() { this.hand = [0, 1, 2].map(i => this.piece(this.k + i)); this.k += 3; this.at = this.t; }
  put(i, c) { const l = this.hand[i]; if (!l || this.a[c].length || this.stun > this.t || this.job?.b === c) return false; this.a[c] = [...l]; this.hand[i] = null; this.fresh = c; this.chain = 0; this.dirty = true; this.ev.push(['pose', c]); if (this.hand.every(e => !e)) this.deal(); return true; }
  /** La prochaine chose à faire : une pile de dix à vider, sinon deux voisines à réunir. */
  find() {
    for (const [i, l] of this.a.entries()) { const [c, n] = top(l); if (n >= TEN && c !== STONE) return { k: 'vide', b: i, c, n }; } let best = null, val = -1e9; for (const [i, l] of this.a.entries()) { const [c, n] = top(l); if (!n || c === STONE) continue; for (const j of AROUND[i]) { const [d, m] = top(this.a[j]); if (d !== c) continue; const gi = layers(l), gj = layers(this.a[j]), v = (gi - gj) * 10 + (m - n) * .3 + (j === this.fresh ? .5 : 0) + (i === this.last ? 2 : 0); if (v > val) { val = v; best = { k: 'va', a: i, b: j, c, n }; } } } return best;
  }
  step(dt) {
    this.t += dt; const J = this.job; if (J) { if (this.t < J.end) return; this.job = null; this.dirty = true; if (J.k === 'va') { this.a[J.a].splice(-J.n); for (let i = 0; i < J.n; i++) this.a[J.b].push(J.c); this.last = J.b; } else { this.a[J.b].splice(-J.n); this.chain++; const v = J.n + (this.chain - 1) * 5; this.score += v; this.ev.push(['dix', J.b, v, this.chain, J.c]); for (const j of AROUND[J.b]) if (this.a[j].at(-1) === STONE) { this.a[j] = []; this.ev.push(['roche', j]); } if (this.chain > 1 || J.n > 12) this.ev.push(['send', 1]); } }
    if (this.dirty && !this.job) { const f = this.find(); if (!f) { this.dirty = false; if (this.a.every(l => l.length)) this.full(); return; } f.t = this.t; f.end = this.t + (f.k === 'va' ? FLY + f.n * LAG + .03 : .16 + f.n * .03); this.job = f; this.ev.push([f.k, f]); }
  }
  /** Plus une place : le plateau rend ses piles les plus mêlées. */
  full() { const l = this.a.map((e, i) => [layers(e) * 3 + e.length * .2, i]).sort((a, b) => b[0] - a[0]).slice(0, 8); this.ev.push(['plein', l.map(e => [e[1], this.a[e[1]]])]); for (const [, i] of l) this.a[i] = []; this.score = Math.max(0, this.score - 5); this.stun = this.t + 1.4; }
  recv(k) { for (let i = 0; i < k; i++) { const l = this.a.map((e, i) => i).filter(i => !this.a[i].length && this.job?.a !== i); if (l.length < 2) return; const c = l[Math.floor(Math.random() * l.length)]; this.a[c] = [STONE, STONE, STONE]; this.ev.push(['pierre', c]); } }
  /** Le meilleur coup, ou presque. */
  think(lv, rb) { let best = null, val = -1e9; this.hand.forEach((l, i) => { if (!l) return; const [c, n] = top(l); this.a.forEach((e, j) => { if (e.length || this.job?.b === j) return; let v = rb() * (1.3 - lv) * 9 - i * .1, near = 0; for (const o of AROUND[j]) { const [d, m] = top(this.a[o]); if (d === c) { near += m; v += 5 + (n + near >= TEN ? 12 : 0); } else if (d) { v += .2; if (l.length > n && l[l.length - n - 1] === d) v += 2; } } v += near * .7 - (near ? 0 : AROUND[j].filter(o => this.a[o].length).length * .5); if (v > val) { val = v; best = [i, j]; } }); }); return best; }
  look() { return this.a.map(l => { const [c] = top(l); return c * 100 + l.length; }); }
}
const hexa = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };
const peek = (c, m, x, y, s) => { const r = s / 9.2; CELLS.forEach((e, i) => { const v = m?.[i] ?? 0, k = v / 100 | 0, X = x + s / 2 + e.x * r, Y = y + s / 2 + e.z * r; c.fillStyle = k ? COL[k] : T.cell; hexa(c, X, Y, r * .93); c.fill(); if (v % 100 > 5) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(X, Y, r * Math.min(.55, v % 100 * .045), 0, 7); c.fill(); } }); };

export const piles = {
  id: 'piles', name: 'Les piles', cat: 'blocs', secs: SECS, wide: true, mini: [1, 1], peek, rule: 'Pose les piles côte à côte. Les couleurs pareilles se rejoignent, et dix d\'un coup s\'envolent.',
  how: 'Glisse une des trois piles sur une case libre : les mêmes piles arrivent pour tous. Quand deux voisines ont la même couleur au sommet, les jetons sautent de l\'une à l\'autre. Dix pareils ou plus rapportent un point chacun. Deux piles vidées d\'un même coup envoient une pierre chez un autre ; elle part quand on vide une pile à côté.',
  art: P('M12 11.500L20 15V19.500L12 23L4 19.500V15Z', 'B') + P('M12 7L20 10.500V14.500L12 18L4 14.500V10.500Z', 'Y') + P('M12 1L20 4.500V9.500L12 13L4 9.500V4.500Z', 'R'),
  client: g => new Board(g, new Tray(g.seed)),
  bot(b) { const s = new Tray(b.seed); let at = 2, said = 0; return { on(f, d) { if (d?.a) s.recv(d.a); }, tick(t) { while (s.t < t) s.step(DT); for (const e of s.ev.splice(0)) if (e[0] === 'send') { const l = b.foes(); if (l.length) b.to(b.rng.pick(l), { a: 1 }); } if (t > at && s.stun < s.t) { at = t + lerp(3.6, 1.35, b.level) * (.7 + b.rng() * .6); const m = s.think(b.level, b.rng); if (m) s.put(...m); } b.score(s.score); if (t - said > .3) { said = t; b.snap(s.look()); } } }; },
};
class Board {
  constructor(g, s) { this.g = g; this.s = s; this.sc = new Scene(); this.sc.ground.mode = 3; this.drag = null; this.pick = null; this.bits = []; this.born = new Map(); this.said = 0; this.lift = CELLS.map(() => 0); }
  close() { this.sc.close(); }
  get tall() { return this.g.W / this.g.H < 1; }
  /** Où attend la pile i du plateau de mains. */
  seat(i) { return this.tall ? { x: (i - 1) * 3.1, z: 6.7 } : { x: 7.3, z: (i - 1) * 3.1 + .2 }; }
  frame() {
    const { W, H } = this.g, r = W / H, sc = this.sc; if (this.demo) { sc.view(0, .5, -.3, 13, 1, W, H); this.sc.far = 60; return; } const A = this.g.area, free = A.h / H; if (this.tall) { const d = Math.max(10.6 / r, 15.8 / free) / .753, mid = (A.y + A.h / 2) / H - .5; sc.view(0, 0, 2.1 - mid * d * .86, d, 1.02, W, H); } else { const d = Math.max(16.5 / (r * A.w / W), 11.6 / free) / .753, mid = (A.y + A.h / 2) / H - .5, off = ((A.x + A.w / 2) / W - .5) * d * .753 * r; sc.view(2.7 - off, 0, .3 - mid * d * .86, d, 1.05, W, H); } sc.far = 90;
  }
  /** Le point du plan de hauteur h que montre le doigt. */
  under(p, h = 0) { const { W, H } = this.g, e = this.sc.eye, a = this.sc.at, n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, x = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], f = n([a[0] - e[0], a[1] - e[1], a[2] - e[2]]), r = n(x(f, [0, 1, 0])), u = x(r, f), k = Math.tan(.36), X = (p.x / W * 2 - 1) * k * W / H, Y = (1 - p.y / H * 2) * k, d = f.map((v, i) => v + r[i] * X + u[i] * Y), t = (h - e[1]) / d[1]; return { x: e[0] + d[0] * t, z: e[2] + d[2] * t }; }
  spot(x, z, m = 1.15) { let o = -1, q = m; CELLS.forEach((e, i) => { const d = Math.hypot(e.x - x, e.z - z); if (d < q && !this.s.a[i].length) { q = d; o = i; } }); return o; }
  on(f, d) { if (!d?.a) return; const g = this.g; this.s.recv(d.a); g.sfx('warn', { vol: .6 }); g.buzz('twice'); }
  down(p) {
    if (this.drag || !this.sc.vp) return; const q = this.under(p, .3); let o = -1, m = this.tall ? 1.75 : 1.7; for (let i = 0; i < 3; i++) { const e = this.seat(i), d = Math.hypot(e.x - q.x, e.z - q.z); if (this.s.hand[i] && d < m) { m = d; o = i; } } if (o >= 0) { this.drag = { id: p.id, i: o, x: this.seat(o).x, z: this.seat(o).z, X: q.x, Z: q.z, px: p.x, py: p.y, t: performance.now() }; this.g.sfx('tap', { vol: .5 }); this.g.buzz('tick'); return; }
    if (this.pick !== null && this.s.hand[this.pick]) { const c = this.spot(q.x, q.z, 1.05); if (c >= 0) this.drop(this.pick, c); }
  }
  move(p) { const d = this.drag; if (!d || d.id !== p.id) return; const q = this.under(p, .3); d.X = q.x; d.Z = q.z; if (Math.hypot(p.x - d.px, p.y - d.py) > 9) d.far = true; }
  up(p) { const d = this.drag; if (!d || d.id !== p.id) return; this.drag = null; if (!d.far) { this.pick = this.pick === d.i ? null : d.i; return; } const c = this.aim(d); if (c >= 0) this.drop(d.i, c); else { this.back = { i: d.i, x: d.x, z: d.z, t: performance.now() }; this.g.sfx('drop', { vol: .3 }); } }
  cancel() { this.drag = null; }
  aim(d) { return d.far ? this.spot(d.X, d.Z - 1.1) : -1; }
  drop(i, c) { if (this.s.put(i, c)) { this.pick = null; this.lift[c] = 1; } }
  key(e) { const n = +e.key; if (n >= 1 && n <= 3) this.pick = n - 1; if (e.key === 'Enter' || e.key === ' ') { const m = this.s.think(1, Math.random); if (m) this.drop(...m); } }
  boom(c, col, n = 14, y = 1) { const e = CELLS[c]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 4; this.bits.push({ x: e.x, y, z: e.z, vx: Math.cos(a) * v, vy: 3 + Math.random() * 5, vz: Math.sin(a) * v, t: 0, s: .14 + Math.random() * .16, col }); } }
  ev(e) {
    const g = this.g, [k, a, v, n, col] = e, at = c => this.sc.spot(CELLS[c].x, 1.4, CELLS[c].z); if (k === 'pose') { g.sfx('place', { vol: .6 }); g.buzz('click'); } else if (k === 'va') { const N = a.n; for (let i = 0; i < Math.min(N, 9); i++) setTimeout(() => { if (!g.over) g.note(2 + i, { vol: .28 }); }, (FLY * .8 + i * LAG) * 1000); }
    else if (k === 'dix') { this.boom(a, PALE[col], 22); chord(2 + n, 4 + n, .8); g.buzz('heavy'); if (!this.demo) { const p = at(a); g.gain(v, p.x, p.y, { size: 34 + n * 5 }); if (n > 1) g.fx.text(g.W / 2, g.area.y + g.area.h * .14, n + ' de suite', { size: 26, color: COL[3] }); } } else if (k === 'vide') g.sfx('swish', { vol: .5, rate: 1.2 });
    else if (k === 'plein') { for (const [c, l] of a) this.boom(c, PALE[l.at(-1)], 8); g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(14); if (!this.demo) { g.fx.text(g.W / 2, g.area.y + g.area.h * .36, 'Plateau plein', { size: 30, color: COL[1] }); g.gain(-5, g.W / 2, g.area.y + g.area.h * .46, { size: 32, color: COL[1] }); } }
    else if (k === 'pierre') { this.lift[a] = 1.6; this.boom(a, PALE[8], 8, .5); g.sfx('hit', { vol: .5, rate: .7 }); } else if (k === 'roche') { this.boom(a, PALE[8], 14, .5); g.sfx('crash', { vol: .35, rate: 1.4 }); } else if (k === 'send' && !this.demo) { const id = g.foe(); if (id !== null) { g.to(id, { a: 1 }); const p = { x: g.W / 2, y: g.area.y + g.area.h * .4 }, q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, 8, 3, 22); g.sfx('swish'); } }
  }
  chip(x, y, z, c, { q = null, s = 1, a = 1 } = {}) { this.sc.put('hex', x, y, z, 1.84 * s, CH * .94, 1.84 * s, c === STONE ? rgb(T.dark ? '#767D8A' : '#9AA1AD') : tint(PALE[c], T.dark ? .03 : .06), { b: .07, q, a }); }
  stack(l, x, y, z, s = 1, a = 1) { l.forEach((c, i) => this.chip(x, y + i * CH * s, z, c, { s, a })); }
  draw(c, dt, t) {
    const { g, sc, s } = this, now = performance.now(), D = T.dark; if (!this.demo) fine.feel(dt); if (g.live()) while (s.t < t) s.step(DT); if (this.pilot && g.live() && t > (this.pt ?? 1.5)) { this.pt = t + 1.1; const m = s.think(.95, Math.random); if (m) this.drop(...m); }
    this.frame(); sc.clear(); for (const e of s.ev.splice(0)) this.ev(e); if (!this.demo) { g.score(s.score); if (now - this.said > 200) { this.said = now; g.snap(s.look()); } } const J = s.job, u = J ? s.t - J.t : 0, over = this.drag ? this.aim(this.drag) : -1, base = rgb(D ? '#2B313A' : '#D3D8E0'), hot = this.pick !== null;
    CELLS.forEach((e, i) => { const free = !s.a[i].length, on = i === over; sc.put('hex', e.x, -.34, e.z, 1.92, .3, 1.92, on ? tint(base, D ? .35 : -.22) : free && hot ? tint(base, D ? .12 : -.07) : base, { b: .06 }); this.lift[i] = Math.max(0, this.lift[i] - dt * 5); const l = s.a[i]; if (!l.length) return; let n = l.length; if (J && (J.k === 'va' ? J.a : J.b) === i) n -= J.n; const y0 = ease.io(Math.min(1, this.lift[i])) * .9; for (let k = 0; k < n; k++) this.chip(e.x, y0 + k * CH, e.z, l[k]); });
    if (J?.k === 'va') { const a = CELLS[J.a], b = CELLS[J.b], la = s.a[J.a].length, lb = s.a[J.b].length, dx = b.x - a.x, dz = b.z - a.z; for (let k = 0; k < J.n; k++) { const w = clamp((u - k * LAG) / FLY, 0, 1), y0 = (la - 1 - k) * CH, y1 = (lb + k) * CH, m = ease.io(w); this.chip(a.x + dx * m, lerp(y0, y1, m) + Math.sin(w * Math.PI) * 1.35, a.z + dz * m, J.c, { q: w > 0 && w < 1 ? tilt(dz, -dx, m * Math.PI) : null }); } }
    else if (J) { const a = CELLS[J.b], n0 = s.a[J.b].length; for (let k = 0; k < J.n; k++) { const w = clamp((u - k * .03) / .16, 0, 1); if (w < 1) this.chip(a.x, (n0 - 1 - k) * CH + w * 1.1, a.z, J.c, { s: 1 - w }); } }
    if (!this.demo) for (let i = 0; i < 3; i++) { const l = s.hand[i], e = this.seat(i), k = ease.back(clamp((s.t - s.at - i * .07) / .28, 0, 1)); sc.put('hex', e.x, -.2, e.z, 1.7, .14, 1.7, base, { b: .05 }); if (!l) continue; const d = this.drag?.i === i ? this.drag : null, b = this.back?.i === i ? this.back : null; if (d) { const X = d.far ? over >= 0 ? CELLS[over].x : d.X : e.x, Z = d.far ? over >= 0 ? CELLS[over].z : d.Z - 1.1 : e.z, q = Math.min(1, dt * 24); d.x = lerp(d.x, X, q); d.z = lerp(d.z, Z, q); this.stack(l, d.x, .75, d.z); continue; } let x = e.x, z = e.z; if (b) { const q = ease.out(clamp((now - b.t) / 200, 0, 1)); x = lerp(b.x, x, q); z = lerp(b.z, z, q); if (q >= 1) this.back = null; } this.stack(l, x, this.pick === i ? .5 + Math.sin(now / 160) * .1 : 0, z, .9 * Math.max(.02, k)); }
    this.bits = this.bits.filter(b => (b.t += dt) < .8); for (const b of this.bits) { b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = b.s * (1 - b.t / .8); sc.put('box', b.x, b.y, b.z, k, k, k, b.col, { b: 0, yaw: b.t * 9 }); }
    if (!sc.render(c, this.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', g.W / 2, g.H / 2, 18, T.ink, { max: g.W - 40 }); if (this.demo) return;
    // Le compte des jetons pareils, sur les piles qui approchent de dix
    s.a.forEach((l, i) => { const [k, n] = top(l); if (n < 4 || k === STONE || J && (J.a === i || J.b === i)) return; const p = sc.spot(CELLS[i].x, l.length * CH, CELLS[i].z); text(c, String(n), p.x, p.y + 1, n > 7 ? 19 : 16, k === 3 || k === 4 ? '#16181D' : '#fff', { w: 800 }); });
    if (t > .3 && t < 7 && s.k === 3 && s.hand.every(Boolean) && !this.drag) { const p = sc.spot(0, 0, 4.3); if (this.tall) text(c, 'Glisse une pile sur le plateau', g.W / 2, p.y + 6, 17, T.ink, { w: 700, max: g.W - 24 }); }
  }
}
{ let v = null, was = 1e9; piles.demo = [8, (c, t) => { const none = () => { }; if (t < was) { v?.close(); const s = new Tray(6); v = new Board({ id: 1, ids: [1], W: 100, H: 100, area: { x: 0, y: 0, w: 100, h: 100 }, over: true, live: () => false, sfx: none, note: none, buzz: none, gain: none, fx: new Proxy({}, { get: () => none }) }, s); v.demo = true; v.n = 0; const r = v.r = rng(5); for (let i = 0; i < 7; i++) { const m = s.think(.9, r); if (m) s.put(...m); for (let k = 0; k < 200; k++) s.step(DT); } s.ev.length = 0; v.t0 = s.t; v.nx = .3; } const dt = clamp(t - was, 0, .1); was = t; const s = v.s; if (t > v.nx) { v.nx = t + 1.15; const m = s.think(1, v.r); if (m && s.put(...m)) v.lift[m[1]] = 1; } while (s.t < v.t0 + t) s.step(DT); v.q = c.getTransform().a; v.draw(c, dt || .016, t); }]; }
