import { T, COL, SLOT, block, text, rrect } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { box, dot, eyes, line } from '../core/mini.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';

/* ---------- Pattes ----------
 * Un bloc sans pattes : on les dessine, elles tournent, et il avance. Le terrain change, les pattes aussi. */
const SECS = 80, B = 1, MAX = 3.6, MIN = 1.3, G = 34, DT = 1 / 90, RES = 10, CLIMB = .34, END = 330;
const KIND = { plat: 5, marches: 1, descente: 6, mur: 7, tunnel: 2, trous: 3, bosses: 4, pente: 6 };

/** Le parcours, le même pour tous : des points de sol, des plafonds, et le nom de chaque morceau. */
class Track {
  constructor(seed) {
    const r = rng(mix(seed, 9100)), P = this.pts = [[-30, 0]], roofs = this.roofs = [], seg = this.seg = []; let x = 16, y = 0; P.push([x, y]); const go = (dx, dy = 0) => { x += dx; y += dy; P.push([x, y]); };
    let was = 'plat'; seg.push({ a: -30, k: 'plat' }); const bag = []; while (x < END - 24) {
      if (!bag.length) bag.push(...r.shuffle(['marches', 'tunnel', 'mur', 'trous', 'bosses', 'pente', 'tunnel', 'marches'])); let k = bag.pop(); if (k === was) { bag.unshift(k); k = bag.pop(); } was = k; const a = x, hard = x / END; seg.push({ a: x, k });
      if (k === 'marches') { const n = 4 + r.int(3), h = r.range(.75, 1.05 + hard * .5), w = r.range(2.3, 3.4); for (let i = 0; i < n; i++) { go(0, h); go(w); } if (r() < .6) { seg.push({ a: x, k: 'descente' }); for (let i = 0; i < n; i++) { go(0, -h); go(w); } } }
      else if (k === 'mur') { const n = 1 + r.int(2); for (let i = 0; i < n; i++) { const h = r.range(2.5, 2.9 + hard * .4); go(r.range(4, 7)); go(0, h); go(r.range(2.5, 4)); go(0, -h); } go(4); }
      else if (k === 'tunnel') { go(3); const l = r.range(13, 20), h = r.range(2.85, 3.1); roofs.push({ a: x, b: x + l, y: y + h }); go(l * .3); if (r() < .6) { const e = r.range(.2, .32); go(.8, e); go(l * .25); go(.8, -e); } if (x < roofs.at(-1).b) go(roofs.at(-1).b - x); go(3); }
      else if (k === 'trous') { const n = 4 + r.int(3); for (let i = 0; i < n; i++) { const w = r.range(1.5, 2.1 + hard * .5); go(r.range(1.8, 3)); go(0, -2.4); go(w); go(0, 2.4); } go(3); }
      else if (k === 'bosses') { const n = 3 + r.int(2), h = r.range(.9, 1.4); for (let i = 0; i < n; i++) for (let j = 1; j <= 8; j++) go(.75, h * (Math.sin(j / 8 * Math.PI) - Math.sin((j - 1) / 8 * Math.PI))); go(2); }
      else { const l = r.range(9, 14), e = r() < .5 ? 1 : -1; go(l, l * .42 * e); go(3); if (r() < .5) go(l * .8, -l * .34 * e); go(2); }
      if (r() < .75) { seg.push({ a: x, k: 'plat' }); go(r.range(5, 9)); } if (x === a) go(3);
    }
    seg.push({ a: x, k: 'plat' }); this.end = x + 14; go(60); const n = Math.ceil((x + 30) * RES), H = this.H = new Float32Array(n); let j = 0; for (let i = 0; i < n; i++) { const X = i / RES - 30 + .5 / RES; while (j < P.length - 2 && P[j + 1][0] <= X) j++; const [p, q] = [P[j], P[j + 1]]; H[i] = q[0] === p[0] ? q[1] : lerp(p[1], q[1], clamp((X - p[0]) / (q[0] - p[0]), 0, 1)); }
  }
  h(x) { return this.H[clamp((x + 30) * RES | 0, 0, this.H.length - 1)]; }
  roof(x) { for (const r of this.roofs) if (x > r.a && x < r.b) return r; return null; }
  kind(x) { let k = this.seg[0]; for (const s of this.seg) if (s.a <= x) k = s; return k; }
}
/** Le trait dessiné devient une patte : des points réguliers, reliés au corps par le plus proche. */
const shape = pts => {
  let m = 0; for (const p of pts) m = Math.max(m, Math.hypot(...p)); const k = m > MAX ? MAX / m : m < MIN ? MIN / Math.max(.05, m) : 1, l = pts.map(p => [p[0] * k, p[1] * k]); let near = l[0]; for (const p of l) if (Math.hypot(...p) < Math.hypot(...near)) near = p; const out = [l[0]]; for (let i = 1; i < l.length; i++) { let a = out.at(-1), d = Math.hypot(l[i][0] - a[0], l[i][1] - a[1]); while (d >= .3 && out.length < 90) { a = [a[0] + (l[i][0] - a[0]) * .3 / d, a[1] + (l[i][1] - a[1]) * .3 / d]; out.push(a); d = Math.hypot(l[i][0] - a[0], l[i][1] - a[1]); } } out.push(l.at(-1)); return { pts: out, ink: out.length * .3, rod: near, far: Math.max(MIN, ...out.map(p => Math.hypot(...p))) };
};
const ring = (r, n = 22) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r]), stick = r => [[0, 0], [r, 0]], hook = r => [[0, 0], [r * .6, 0], [r, .25 * r], [r * .95, .6 * r]];

/** Le bloc : même physique pour tous. */
class Walker {
  constructor(K, x = 0) { this.K = K; this.t = 0; this.x = x; this.y = 3; this.vx = 0; this.vy = 0; this.a = 0; this.grow = 1; this.leg = shape(ring(1.45)); this.done = 0; this.ev = []; this.stuck = 0; this.touch = 0; this.far = x; this.free = 0; }
  draw(pts) { this.leg = shape(pts); this.grow = .15; this.free = this.t; this.far = this.x; this.ev.push('pattes'); }
  to_(t) { while (this.t < t - 1e-6) this.step(DT); }
  step(dt) {
    this.t += dt; const K = this.K, L = this.leg, w = this.done ? 2.4 : 6.6 / (.62 + .25 * L.far + .022 * L.ink); this.grow = Math.min(1, this.grow + dt * 4); this.a += w * dt; this.vy -= G * dt; this.y += this.vy * dt;
    const R = this.world(), old = this.vx; let up = 0, at = null; for (const p of R) { const d = K.h(this.x + p[0]) - (this.y + p[1]); if (d > 0 && d < CLIMB + .2 * (1 - this.grow) && d > up) { up = d; at = p; } }
    const low = Math.max(K.h(this.x - B * .8), K.h(this.x), K.h(this.x + B * .8)) - (this.y - B); let rub = false; if (low > up && low < .8) { up = low; at = null; rub = true; }
    if (up > 0) { this.y += up; if (this.vy < -9) this.ev.push('pose'); this.vy = clamp(at ? w * at[0] * .55 : 0, 0, 3.2); this.touch = this.t; if (at) this.vx += (w * -at[1] - this.vx) * Math.min(1, dt * 16); else if (rub) this.vx *= 1 - Math.min(1, dt * 5); }
    this.vx = clamp(this.vx, -4, 19); let dx = this.vx * dt; const roof = K.roof(this.x + B) ?? K.roof(this.x - B);
    if (roof) { if (this.y + B > roof.y - .02) { if (this.x + B < roof.a + .4) { dx = Math.min(dx, 0); this.vx = Math.min(this.vx, 0); this.x = Math.min(this.x, roof.a - B); this.bump = this.t; } else { this.y = roof.y - B - .02; this.vy = Math.min(0, this.vy); this.a -= w * dt * .85; dx *= .15; this.bump = this.t; } } }
    let push = 0; for (const p of R) { const X = this.x + p[0], Yp = this.y + p[1]; if (K.h(X) - Yp <= CLIMB) continue; for (let e = .1; e <= .7; e += .1) if (K.h(X - e) - Yp <= CLIMB) { push = Math.max(push, e); break; } } if (push && this.grow > .9) { this.x -= Math.min(push, 9 * dt); this.vx = Math.min(this.vx, .3); dx = 0; this.bump = this.t; }
    if (dx > 0) { let hit = K.h(this.x + B + dx) - (this.y - B) > .3; if (!hit) for (const p of R) { const X = this.x + p[0]; if (K.h(X + dx) - (this.y + p[1]) > CLIMB && K.h(X) <= this.y + p[1] + CLIMB) { hit = true; break; } } if (hit) { dx = 0; this.vx = Math.min(this.vx, .6); this.bump = this.t; } }
    this.x += dx; if (this.x > this.far + .8) { this.far = this.x; this.free = this.t; } this.stuck = this.t - this.free; if (!this.done && this.x >= K.end) { this.done = this.t; this.ev.push('fin'); } if (this.x > K.end + 34) this.x = K.end + 34;
  }
  /** Les deux pattes, à un demi-tour l'une de l'autre, tournées et à l'échelle. */
  world() { const c = Math.cos(-this.a) * this.grow, s = Math.sin(-this.a) * this.grow, o = []; for (const p of this.leg.pts) { const x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c; o.push([x, y], [-x, -y]); } return o; }
}
/** Ce qui passe bien sur chaque terrain. */
const best = { plat: () => ring(2.9), marches: () => hook(3.1), descente: () => ring(2.6), mur: () => stick(3.5), tunnel: () => ring(1.55), trous: () => ring(2.8), bosses: () => ring(2.7), pente: () => ring(2.6) }, poor = () => [stick(1.6), hook(2.2), ring(1.5), stick(3.4)];
const f2 = v => Math.round(v * 100) / 100, pack = (m, t) => [Math.round(t), f2(m.x), f2(m.y), f2(m.a), m.done ? 1 : 0], thin = pts => { const n = Math.max(1, Math.ceil(pts.length / 28)); return pts.filter((_, i) => i % n === 0 || i === pts.length - 1).map(p => p.map(f2)); };
/** Un robot regarde le terrain qui vient, avec un temps de retard, et change de pattes. */
const brain = (m, level, r) => { let k = '', at = 0, wait = 0; return t => { const n = m.K.kind(m.x + 4 + level * 2).k; if (n !== k && !wait) { wait = t + .2 + (1 - level) * (.5 + 3.4 * r()); at = n; } if (wait && t > wait) { wait = 0; k = at; const p = r() > .3 + level * .68 ? r.pick(poor()) : best[k](); const z = 1 + (r() - .5) * (1 - level) * .3; m.draw(p.map(q => [q[0] * z, q[1] * z])); return true; } if (m.stuck > 1.1 + (1 - level) * 1.8 && t > (m.fix ?? 0)) { m.fix = t + 1.6; const here = m.K.kind(m.x + 1.5).k; m.draw(m.K.roof(m.x + 3) ? ring(1.45) : r.pick([best[here], best.mur, best.marches])()); return true; } return false; }; };

/** Un trait lissé : il passe au milieu de chaque segment. */
const trace = (c, l) => { c.moveTo(...l[0]); for (let i = 1; i < l.length - 1; i++) c.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); c.lineTo(...l.at(-1)); };
class Doodle {
  constructor(g) { this.g = g; this.K = new Track(g.seed); const i = g.ids.indexOf(g.id); this.me = new Walker(this.K, -i * .5); this.gh = {}; this.legs = {}; this.bits = []; this.said = 0; this.cy = 2; this.cx = 0; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0; this.me.t = t; this.me.x = n >= 1000 ? this.K.end + 20 : n / 1000 * this.K.end; this.me.done = n >= 1000 ? t : 0; this.me.y = this.K.h(this.me.x) + 4; } }
  layout() { const g = this.g, A = g.area, land = A.w > A.h * 1.1, m = 10; if (land) { const w = Math.min(A.h - 6, A.w * .36); this.V = { x: A.x + m, y: A.y, w: A.w - w - 3 * m, h: A.h }; this.Z = { x: A.x + A.w - w - m, y: A.y + (A.h - w) / 2, w, h: w }; } else { const h = Math.min(A.w - 2 * m, A.h * .4); this.V = { x: A.x + m, y: A.y, w: A.w - 2 * m, h: A.h - h - m }; this.Z = { x: A.x + m, y: A.y + A.h - h, w: A.w - 2 * m, h }; } this.u = Math.min(this.V.w / 25, this.V.h / 13); this.z = Math.min(this.Z.w, this.Z.h) / 2 / (MAX + .35); }
  down(p) { const Z = this.Z; if (this.pen || !this.g.live() || p.x < Z.x - 8 || p.x > Z.x + Z.w + 8 || p.y < Z.y - 8 || p.y > Z.y + Z.h + 8) return; this.pen = { id: p.id, l: [this.at(p)] }; this.g.sfx('tap', { vol: .4 }); }
  at(p) { const Z = this.Z, x = (p.x - Z.x - Z.w / 2) / this.z, y = -(p.y - Z.y - Z.h / 2) / this.z, d = Math.hypot(x, y), k = d > MAX ? MAX / d : 1; return [x * k, y * k]; }
  move(p) { const q = this.pen; if (q?.id !== p.id) return; const a = this.at(p), b = q.l.at(-1); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > .12 && q.l.length < 260) { q.l.push(a); if (q.l.length % 7 === 0) this.g.buzz('tick'); } }
  up(p) { const q = this.pen; if (!q || p && q.id !== p.id) return; this.pen = null; if (q.l.length < 3) return; this.me.draw(q.l); this.drew = true; this.g.cast({ l: thin(this.me.leg.pts) }); } cancel() { this.pen = null; }
  key(e) { const s = { 1: ring(1.8), 2: ring(2.9), 3: stick(3.5), 4: hook(3.1) }[e.key]; if (s) { this.me.draw(s); this.g.cast({ l: thin(this.me.leg.pts) }); } }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const l = this.gh[f] ??= []; l.push(d); if (l.length > 14) l.shift(); return; } if (d?.l) { this.legs[f] = shape(d.l); return; } if (d?.ask) { if (g.plays) g.to(f, { l: thin(this.me.leg.pts) }); return; }
    if (d?.p !== undefined) { const mine = d.p === g.id; g.fx.text(g.W / 2, this.V.y + this.V.h * (mine ? .3 : .16), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est arrivé', { size: mine ? 46 : 20, color: COL[SLOT[d.p]] }); if (mine) { chord(3, 6, 1); g.buzz('heavy'); } }
  }
  ghost(id) { const l = this.gh[id]; if (!l?.length) return null; const t = this.g.now() - 150; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.4); return a.map((v, j) => lerp(v, b[j], k)); } return l[0]; }
  events() {
    const g = this.g, m = this.me, n = performance.now(); for (const e of m.ev) { if (e === 'pattes') { g.sfx('pop', { vol: .7 }); g.buzz('click'); this.pop = n; } else if (e === 'pose') { g.sfx('place', { vol: .4, rate: .8 }); g.buzz('tick'); this.dust(m.x, this.K.h(m.x), 6); } else if (e === 'fin') { g.sfx('win', { vol: .7 }); g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); } } m.ev.length = 0;
    if (Math.abs(m.x - (this.stp ?? 0)) > 2.6 && m.touch === m.t) { this.stp = m.x; g.sfx('tap', { vol: .12, rate: .7 + Math.random() * .2 }); this.dust(m.x - .5, this.K.h(m.x - .5), 2); } if (m.stuck > 1.6 && n - (this.told ?? 0) > 3500 && !m.done) { this.told = n; const r = this.K.roof(m.x + 2.5); g.fx.text(g.W / 2, this.V.y + this.V.h * .2, r ? 'Trop hautes' : 'Change de pattes', { size: 24 }); g.sfx('warn', { vol: .4 }); }
  }
  dust(x, y, n) { for (let i = 0; i < n && this.bits.length < 50; i++) this.bits.push({ x, y, vx: (Math.random() - .7) * 5, vy: Math.random() * 4, t: 0, s: .12 + Math.random() * .16 }); }
  draw(c, dt, t) {
    const g = this.g, m = this.me, now = performance.now(); if (this.rob && g.live() && this.rob(t)) g.cast?.({ l: thin(m.leg.pts) });
    if (t > 0 && g.live() && g.plays) { m.to_(t); this.events(); if (now - this.said > 80) { this.said = now; if (!m.done) g.score(Math.floor(clamp(m.x / this.K.end, 0, .999) * 1000)); g.cast(pack(m, g.now())); } }
    let w = m, id = g.id; if (!g.plays || m.done && t > m.done + 2) { const k = g.foes().filter(i => this.gh[i] && !this.gh[i].at(-1)[4]).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = k !== undefined && this.ghost(k); if (q) { w = { x: q[1], y: q[2] }; id = k; } }
    const V = this.V, u = this.u, vw = V.w / u, vh = V.h / u; this.cx += (w.x - this.cx) * (Math.abs(w.x - this.cx) > 20 ? 1 : Math.min(1, dt * 9)); const gy = Math.max(this.K.h(w.x), this.K.h(w.x + 5) - 1); this.cy += (gy - this.cy) * Math.min(1, dt * 3.2);
    c.save(); rrect(c, V.x, V.y, V.w, V.h, 16); c.clip(); c.fillStyle = T.panel; c.fillRect(V.x, V.y, V.w, V.h); c.translate(V.x + V.w * .36, V.y + V.h * .72); c.scale(u, u); this.world(c, vw, vh, dt, now); c.restore(); if (g.demo) return; this.line(c); this.pad(c, now, t);
  }
  world(c, vw, vh, dt, now) {
    const K = this.K, g = this.g, X = x => x - this.cx, Y = y => -(y - this.cy), x0 = this.cx - vw * .36 - 1, x1 = this.cx + vw * .64 + 1, base = vh * .3 + 1; c.lineJoin = 'round'; for (let i = Math.floor(x0 / 7) - 1; i * 7 < x1 + 7; i++) { const h = 2 + (Math.abs(Math.sin(i * 12.9)) * 43 % 1) * 4.5; c.fillStyle = T.cell; c.globalAlpha = .5; rrect(c, X(i * 7 + this.cx * .0), base - h - vh * .34, 5.6, h + vh, .7); c.fill(); } c.globalAlpha = 1;
    const back = T.dark ? '#39404A' : '#C4CAD3', P = K.pts; let a = 0, b = P.length - 1; while (a < b - 1 && P[a + 1][0] < x0) a++; while (b > a + 1 && P[b - 1][0] > x1) b--; // le sol d'un seul tenant, coiffé morceau par morceau de sa couleur
    c.beginPath(); c.moveTo(X(P[a][0]), base + 9); for (let i = a; i <= b; i++) c.lineTo(X(P[i][0]), Y(P[i][1])); c.lineTo(X(P[b][0]), base + 9); c.closePath(); c.fillStyle = back; c.fill(); c.save(); c.clip(); c.lineWidth = 1;
    K.seg.forEach((s, i) => { const e = K.seg[i + 1]?.a ?? 1e4; if (e < x0 || s.a > x1) return; const L = P.filter(p => p[0] >= s.a - 1e-6 && p[0] <= e + 1e-6); if (!L.length || L[0][0] > s.a + .01) L.unshift([s.a, K.h(s.a + .06)]); if (L.at(-1)[0] < e - .01) L.push([Math.min(e, x1 + 9), K.h(Math.min(e, x1 + 9) - .06)]); c.beginPath(); L.forEach((p, j) => j ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.strokeStyle = COL[KIND[s.k]]; c.stroke(); }); c.restore();
    { const e = X(K.end); if (e < vw && e > -vw) { const y = Y(K.h(K.end)); for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) { c.fillStyle = (i + j) % 2 ? T.ink : T.dark ? '#59606B' : '#FFFFFF'; c.fillRect(e + i * .5, y - 6 + j * .5, .5, .5); } } }
    for (const id of g.others) { const q = this.ghost(id); if (!q || q[1] < x0 - 4 || q[1] > x1 + 4) continue; const leg = this.legs[id]; if (!leg && now - (this.ask ?? 0) > 1500) { this.ask = now; g.to(id, { ask: 1 }); } this.guy(c, X(q[1]), Y(q[2]), q[3], leg ?? (this.std ??= shape(ring(1.45))), 1, id, .42, now); }
    if (g.plays) { const m = this.me; this.guy(c, X(m.x), Y(m.y), m.a, m.leg, m.grow * (1 + .12 * Math.sin(clamp((now - (this.pop ?? 0)) / 260, 0, 1) * Math.PI)), g.id, 1, now, m.stuck > .8); }
    for (const r of K.roofs) if (r.b > x0 && r.a < x1) { rrect(c, X(r.a), Y(r.y) - 40, r.b - r.a, 40, .6); c.fillStyle = back; c.fill(); box(c, X(r.a), Y(r.y) - .5, r.b - r.a, .5, .25, COL[KIND.tunnel]); }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > .5) return false; c.globalAlpha = .5 * (1 - b.t * 2); dot(c, X(b.x), Y(b.y), b.s * (1 + b.t), T.sub); return true; }); c.globalAlpha = 1;
  }
  guy(c, x, y, a, leg, k, id, alpha, now, sad) {
    const col = COL[SLOT[id]], draw = (e, tone) => { c.save(); c.translate(x, y); c.rotate(a + e); c.scale(k, -k); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = tone; c.lineWidth = .3; c.beginPath(); c.moveTo(0, 0); c.lineTo(...leg.rod); c.stroke(); c.lineWidth = .52; c.beginPath(); trace(c, leg.pts); c.stroke(); c.restore(); };
    c.save(); c.globalAlpha = alpha; draw(Math.PI, T.dark ? '#8A93A0' : '#7B828D'); c.save(); c.translate(x, y); c.scale(1 / this.u, 1 / this.u); block(c, -B * this.u, -B * this.u, 2 * B * this.u, SLOT[id]); c.restore(); eyes(c, x + .3, y - .25, .3, sad ? 0 : .8, sad ? .8 : 0); draw(0, T.ink); dot(c, x, y, .26, col); dot(c, x, y, .12, '#fff'); c.restore();
  }
  /** Qui en est où, de gauche à droite. */
  line(c) { const g = this.g, V = this.V, x0 = V.x + 22, w = V.w - 44, y = V.y + 17; box(c, x0 - 8, y - 5, w + 16, 10, 5, T.cell); c.fillStyle = COL[3]; c.fillRect(x0 + w - 1, y - 5, 3, 10); for (const id of [...g.others, ...(g.plays ? [g.id] : [])]) { const me = id === g.id, s = me ? this.me.x : this.gh[id]?.at(-1)[1]; if (s === undefined) continue; const x = x0 + w * clamp(s / this.K.end, 0, 1); dot(c, x, y, me ? 8 : 6, T.panel); dot(c, x, y, me ? 6.5 : 4.5, COL[SLOT[id]]); } }
  /** La feuille : le bloc au milieu, à l'échelle, et le trait. */
  pad(c, now, t) {
    const g = this.g, Z = this.Z, z = this.z, x = Z.x + Z.w / 2, y = Z.y + Z.h / 2, m = this.me; box(c, Z.x, Z.y, Z.w, Z.h, 16, T.panel); c.save(); c.globalAlpha = .55; c.strokeStyle = T.line; c.lineWidth = 2; c.setLineDash([5, 7]); c.beginPath(); c.arc(x, y, MAX * z, 0, 7); c.stroke(); c.restore(); block(c, x - B * z, y - B * z, 2 * B * z, SLOT[g.id], 1, .35); dot(c, x, y, 4, T.sub);
    const path = (l, col, w) => { c.save(); c.translate(x, y); c.scale(z, -z); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); trace(c, l); c.stroke(); c.restore(); }; if (this.pen) path(this.pen.l, T.ink, .52); else if (g.plays) { c.globalAlpha = .28; path(m.leg.pts, T.ink, .52); c.globalAlpha = 1; } if (!this.pen && !this.drew && g.plays && t < 12) text(c, 'Dessine des pattes ici', x, Z.y + Z.h - 18, 16, T.ink, { w: 700, max: Z.w - 20 });
  }
}
export const pattes = {
  id: 'pattes', name: 'Pattes', secs: SECS, trio: true, cat: 'courses', rule: 'Dessine des pattes à ton bloc. Elles tournent, il avance. Arrive le premier.',
  how: 'Change de dessin quand le terrain change. Un rond roule vite, une longue tige grimpe les murs, et de petites pattes passent sous les tunnels.',
  art: Q(7.5, 6, 9, 'R') + L('M12 10.500L18.500 18V21.500', 'K', 2.6) + L('M12 10.500L5.500 3V1.800', 'K', 2.6),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 15000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Doodle(g),
  bot(b) {
    const m = new Walker(new Track(b.seed), -b.ids.indexOf(b.id) * .5), think = brain(m, b.level, b.rng); let said = 0, over = false; return {
      on(f, d) { if (d?.ask) b.to(f, { l: thin(m.leg.pts) }); },
      tick(t) { if (t <= 0 || !b.live()) return; if (!over && think(t)) b.cast({ l: thin(m.leg.pts) }); m.to_(t); if (m.ev.includes('fin')) { over = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } m.ev.length = 0; if (t - said > .09) { said = t; if (!over) b.score(Math.floor(clamp(m.x / m.K.end, 0, .999) * 1000)); b.cast(pack(m, b.now())); } },
    };
  },
};
pattes.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { const none = () => { }; v = new Doodle({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 21, plays: true, demo: true, W: 100, H: 100, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', sfx: none, note: none, buzz: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.V = { x: 0, y: 0, w: 100, h: 100 }; v.u = 6.2; v.me.x = 6; v.cx = 6; v.rob = brain(v.me, 1, rng(3)); v.me.t = 0; } was = t; v.draw(c, .033, t + .01); }]; })();
export { Walker, Track, brain, best };
