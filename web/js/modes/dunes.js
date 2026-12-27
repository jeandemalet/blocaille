import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { dot, eyes } from '../core/mini.js';
import { Ghosts } from '../core/kit.js';
import { q as Q, p as P } from '../core/art.js';

/* ---------- Dunes ----------
 * Un bloc dévale des collines. Appuyer l'alourdit : il plonge dans les descentes, et s'envole des bosses.
 * Chaque pays de 200 mètres a sa rencontre, tirée au sort : ballons, lacs, vents, tremplins, rochers ou étoiles. */
const DT = 1 / 120, LIGHT = 13, HEAVY = 44, LOW = 7.5, R = .9, TONES = [3, 7, 5, 6, 1, 2, 4], PAYS = 200, FAST = 46;
const MEETS = { ballon: 'Ballons', lac: 'Lacs', vent: 'Vents', rampe: 'Tremplins', roc: 'Rochers', ciel: 'Étoiles' };
class Sand {
  constructor(seed) { this.r = rng(mix(seed, 6400)); this.m = rng(mix(seed, 6402)); this.p = [[-40, 9], [-14, 9], [this.r.range(6, 20), this.r.range(-3, 1)]]; this.z = []; this.i = 0; this.up = true; this.it = []; this.gone = new Set(); this.bag = []; this.n = 0; this.next = 260 + this.m() * 90; }
  /** Chaque pays a son relief (l'écart des dunes, puis leur hauteur) et ses rencontres : une au début, deux qui se mêlent ensuite. */
  land(a) { const k = Math.max(0, Math.floor(a / PAYS)); while (this.z.length <= k) { const l = this.r.pick([[1, 1], [.8, .82], [1.3, 1.35], [1.15, .8], [.95, 1.2]].filter(e => e[0] !== this.z.at(-1)?.[0])), w = []; for (let i = 0; i < (this.z.length > 1 ? 2 : 1); i++) { if (!this.bag.length) this.bag = this.m.shuffle(Object.keys(MEETS)); w.push(this.bag.pop()); } l.w = [...new Set(w)]; this.z.push(Object.assign([...l], { w: l.w })); } return this.z[k]; }
  /** Des creux et des sommets, reliés par des demi-vagues. */
  more(x) { const P = this.p, r = this.r; while (P.at(-1)[0] < x) { const [a, b] = P.at(-1), hard = Math.min(1, a / 1400), [l, h] = this.land(a); if (this.up) P.push([a + r.range(11, 17 + hard * 3) * l, b + r.range(4.2, 7 + hard * 2.4) * h]); else P.push([a + r.range(12, 19 + hard * 3) * l, Math.max(-6, r.range(-2.5, 2.5))]); this.up = !this.up; this.deco(P.length - 2); } }
  put(k, x, y, w = 1, o) { this.it.push({ k, x, y, a: x - w, b: x + w, id: this.n++, ...o }); }
  /** Ce qui attend sur un sommet ou dans un creux. Tout est tiré d'avance : pareil pour tous. */
  deco(j) {
    const P = this.p, [x, y] = P[j], [x0, y0] = P[j - 1], [x1, y1] = P[j + 1], m = this.m, top = y > y0, w = this.land(x).w, a = m(), b = m(), c = m(), has = k => w.includes(k); if (x < 24) return;
    if (top) {
      const far = x1 - x; if (has('rampe') && a < .7) this.put('rampe', x, y, 1.6); if (has('roc') && a < .75) this.put('roc', x + far * (.34 + b * .16), null, .9);
      if (has('ballon')) for (let i = 0; i < 1 + Math.round(b * 2); i++) this.put('ballon', x + far * (.62 + c * .2) + i * 8.5, y1 + 6.5 + ((i + (a * 2 | 0)) % 2) * 3, 1.9);
      if (c < (has('ciel') ? .95 : .4)) for (let i = 0; i < 5; i++) { const t = .22 + i * .19; this.put('etoile', x + 27 * t, y + 1.4 + (8 + b * 4) * t - 6.5 * t * t, 1.3); }
      if (x > this.next) { this.next = x + 210 + b * 160; this.put('or', x + 9 + a * 5, y + 9.5 + c * 3, 2.2); }
    } else {
      const wide = (d, X, Y) => (X - x) * Math.acos(clamp(1 - 2 * d / Math.max(d + .1, Y - y), -1, 1)) / Math.PI; if (has('lac') && a < .85) { const d = .9 + b * .8, L = wide(d, x0, y0), M = wide(d, x1, y1); this.it.push({ k: 'lac', x, y: y + d, a: x + L, b: x + M, id: this.n++ }); }
      else if (c > (has('ciel') ? .1 : .5)) for (let i = 0; i < 4; i++) { const X = x + (i - 1.5) * 2.6; this.put('etoile', X, null, 1.3); }
      if (has('vent') && b < .8) this.put('vent', x + (a - .3) * 6, y, 3);
    }
  }
  seg(x) { this.more(x + 90); const P = this.p; let i = clamp(this.i, 0, P.length - 2); while (i > 0 && P[i][0] > x) i--; while (i < P.length - 2 && P[i + 1][0] <= x) i++; this.i = i; return [P[i], P[i + 1]]; }
  h(x) { const [a, b] = this.seg(x), u = (x - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], (1 - Math.cos(clamp(u, 0, 1) * Math.PI)) / 2); }
  d(x) { const [a, b] = this.seg(x), l = b[0] - a[0], u = clamp((x - a[0]) / l, 0, 1); return (b[1] - a[1]) * Math.PI / 2 / l * Math.sin(u * Math.PI); }
  c(x) { const [a, b] = this.seg(x), l = b[0] - a[0], u = clamp((x - a[0]) / l, 0, 1); return (b[1] - a[1]) * Math.PI * Math.PI / 2 / l / l * Math.cos(u * Math.PI); }
  /** Hauteur d'une rencontre : posée sur le sable quand elle n'en a pas. */
  at(e) { return e.y ??= this.h(e.x) + (e.k === 'roc' ? 0 : 1.1); }
}
class Glider {
  constructor(K) { this.K = K; this.t = 0; this.x = -14; this.y = K.h(-14); this.v = 8; this.vx = 8; this.vy = 0; this.air = false; this.hold = false; this.since = 0; this.row = 0; this.hot = 0; this.top = 0; this.ev = []; this.a = 0; this.n = 0; this.got = new Set(); this.fuse = 0; this.pull = 0; this.wake = false; this.chain = 0; this.wet = false; }
  copy() { return Object.assign(Object.create(Glider.prototype), this, { ev: [], got: new Set(this.got), fake: true }); }
  to_(t) { while (this.t < t - 1e-6) this.step(DT); }
  /** Un coup de pouce, au sol comme en l'air. */
  push(v) { if (this.air) this.vx = Math.max(this.vx, Math.min(FAST, this.vx + v)); else this.v = Math.max(this.v, Math.min(FAST, this.v + v)); }
  fly(vy) { if (!this.air) { this.air = true; this.since = this.t; this.top = this.y; this.y += .05; } this.vy = vy; }
  step(dt) {
    this.t += dt; const K = this.K, g = this.hold ? HEAVY : LIGHT; this.touch(dt); this.push((this.pull * 5.5 + (this.wake ? 4 : 0) + (this.t > 50 ? 3 : 0)) * dt);
    if (this.fuse > 0) { this.fuse -= dt; const y = K.h(this.x + 9) + 8; this.air = true; this.since = this.t; this.vx += (52 - this.vx) * Math.min(1, dt * 5); this.vy += ((y - this.y) * 3.4 - this.vy) * Math.min(1, dt * 7); this.x += this.vx * dt; this.y = Math.max(K.h(this.x) + .5, this.y + this.vy * dt); this.a = Math.atan2(this.vy, this.vx); if (this.fuse <= 0) this.vy = Math.min(this.vy, 4); return; }
    if (!this.air) {
      const s = K.d(this.x), th = Math.atan(s); this.v += (-g * Math.sin(th) * (this.hold && s > 0 ? 1 : .92) - this.v * this.v * .0042 - .5) * dt; if (this.v < LOW) this.v += (LOW - this.v) * Math.min(1, dt * 7); this.vx = this.v * Math.cos(th); this.vy = this.v * Math.sin(th); this.x += this.vx * dt; this.y = K.h(this.x); this.a = th;
      if (K.c(this.x) * this.vx * this.vx < -g * 1.02 && s > -.25) { this.air = true; this.since = this.t; this.top = this.y; this.ev.push(['vole', this.v]); }
    } else {
      this.vy -= g * dt; this.vx -= this.vx * this.vx * .0016 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.top = Math.max(this.top, this.y); this.a = Math.atan2(this.vy, this.vx); const h = K.h(this.x); if (this.y > h) return;
      this.y = h; this.air = false; const th = Math.atan(K.d(this.x)), old = Math.hypot(this.vx, this.vy), gap = Math.abs(this.a - th), long = this.t - this.since; this.v = clamp(old * Math.cos(Math.min(1.5, gap * 1.08)), LOW * .8, 56); this.a = th;
      if (long > .32) { if (gap < .26 && th < -.12) { this.row++; this.v = Math.min(Math.max(this.v, 50), this.v + 1.6 + Math.min(4, this.row) * .7); this.ev.push(['parfait', this.row, long]); } else if (gap > .62) { this.row = 0; this.ev.push(['dur', gap]); } else this.ev.push(['pose', gap]); }
    }
  }
  /** Les rencontres : on les prend toutes en compte, vol simulé du robot compris. */
  touch(dt) {
    const I = this.K.it, x = this.x; while (this.n < I.length && I[this.n].b < x - 60) this.got.delete(I[this.n++].id); let wet = false;
    for (let i = this.n; i < I.length && I[i].a < x + 60; i++) {
      const e = I[i]; if (x < e.a - .6 || x > e.b + .6) continue; if (e.k === 'lac') { if (this.fuse > 0 || this.y > e.y || x < e.a || x > e.b) continue; if (this.air && !this.hold && this.vx > 17 && this.vy < 0) { this.vx *= .93; this.fly(6 + Math.min(5, -this.vy * .35)); this.y = e.y + .05; this.ev.push(['ricoche']); continue; } wet = true; const v = this.air ? this.vx : this.v; if (!this.wet) this.ev.push(['plouf', v]); if (v > 11) { const f = 1 - Math.min(.9, dt * 1.7); if (this.air) { this.vx *= f; this.vy *= f; } else this.v *= f; } continue; }
      if (e.k === 'vent') { if (this.air && !this.hold && this.fuse <= 0 && this.y < e.y + 24) { if (this.vy < 13) this.vy += 62 * dt; if (!this.got.has(e.id)) { this.got.add(e.id); this.ev.push(['monte']); } } continue; }
      if (this.got.has(e.id) || (e.k === 'or' && this.K.gone.has(e.id))) continue; const y = this.K.at(e), dx = x - e.x, dy = this.y + R - y;
      if (e.k === 'rampe') { if (this.air || Math.abs(dx) > .8) continue; this.got.add(e.id); this.push(2.5); this.vx = this.v; this.fly(7 + this.v * .2); this.ev.push(['tremplin']); }
      else if (e.k === 'roc') { if (Math.abs(dx) > 1.1 || this.y > y + 1.9 || this.fuse > 0) continue; this.got.add(e.id); const v = this.air ? this.vx : this.v; if (v > 15) { if (this.air) this.vx *= .66; else this.v *= .66; this.row = 0; } this.ev.push(['roc', v]); }
      else if (e.k === 'ballon') { if (dx * dx + dy * dy > 6.8) continue; this.got.add(e.id); this.push(2); this.fly(Math.max(10, Math.abs(this.vy) * .55 + 6)); this.ev.push(['boing']); }
      else if (e.k === 'etoile') { if (dx * dx + dy * dy > 4.4) continue; this.got.add(e.id); this.chain++; this.push(.7); this.ev.push(['etoile', e]); }
      else if (e.k === 'or') { if (dx * dx + dy * dy > 11) continue; this.got.add(e.id); this.fuse = 2.4; this.ev.push(['or', e]); }
    } this.wet = wet;
  }
}
/** Le robot essaie les deux façons de finir son vol, et garde celle qui lui laisse le plus de vitesse. */
const pilot = (m, level, r) => { let next = 0; return () => { if (m.t < next) return; next = m.t + .03 + (1 - level) * .16 * r(); if (r() < (1 - level) * .12) { m.hold = r() < .5; next = m.t + .25; return; } if (!m.air) { m.hold = m.K.d(m.x + m.vx * .05) < -.05; return; } let best = 0, k = false; for (const h of [false, true]) { const q = m.copy(); q.hold = h; q.row = 0; let n = 0; while (q.air && n++ < 90) q.step(1 / 30); const v = q.v + (q.x - m.x) * .06 - (q.t - m.t) * .5; if (v > best) { best = v; k = h; } } m.hold = k; }; };

/** Étoile à cinq branches. */
const star = (c, x, y, r, col, a = 0, edge) => { c.beginPath(); for (let i = 0; i < 10; i++) { const k = i * Math.PI / 5 - Math.PI / 2 + a, q = i % 2 ? r * .5 : r; c.lineTo(x + Math.cos(k) * q, y + Math.sin(k) * q); } c.closePath(); c.lineJoin = 'round'; if (edge) { c.strokeStyle = edge; c.lineWidth = r * .3; c.stroke(); } c.fillStyle = col; c.fill(); };
class Desert {
  constructor(g) { this.g = g; this.K = new Sand(g.seed); this.me = new Glider(this.K); this.gh = new Ghosts(g); this.z = 1; this.cy = 6; this.bits = []; this.tail = []; this.pays = -1; const t = g.t(); if (t > 1 && g.plays && !g.demo) { this.me.t = t; this.me.x = Math.max(-14, g.scores?.[g.id] || 0); this.me.y = this.K.h(this.me.x); this.me.v = 14; } }
  down(p) { this.f ??= p.id; if (this.f === p.id) { this.me.hold = true; this.used = true; this.g.buzz('tick'); } } up(p) { if (!p || this.f === p.id) { this.f = undefined; this.me.hold = false; } } cancel() { this.up(); } key(e) { if (e.key === ' ') { this.me.hold = !this.me.hold; this.used = true; } }
  on(f, d) { if (this.gh.on(f, d) || d?.or === undefined) return; this.K.gone.add(d.or); const g = this.g; g.sfx('zap', { vol: .5 }); g.fx.text(g.W / 2, g.area.y + 40, `${g.name(f)} a la fusée`, { size: 20, color: g.color(f), dur: 1.4 }); }
  drops(x, y, n) { this.sand(x, y, n, 1.1, 5); }
  sand(x, y, n, k = 1, col) { for (let i = 0; i < n && this.bits.length < 90; i++) this.bits.push({ x, y, col, vx: this.me.vx * .35 + (Math.random() - .5) * 9 * k, vy: 2 + Math.random() * 7 * k, t: 0, s: .14 + Math.random() * .2 }); }
  events() {
    const g = this.g, m = this.me, A = g.area; for (const e of m.ev) {
      if (e[0] === 'vole') { if (e[1] > 13) { g.sfx('swish', { vol: Math.min(.5, e[1] / 50), rate: 1 + e[1] / 60 }); } }
      else if (e[0] === 'parfait') { g.note(Math.min(15, 3 + e[1] * 2), { vol: .8 }); g.buzz('click'); this.sand(m.x, m.y, 14); const p = this.at(m.x, m.y + 3); g.fx.text(p.x, p.y, e[1] > 1 ? 'Parfait ×' + e[1] : 'Parfait', { size: 20 + Math.min(16, e[1] * 3), color: COL[SLOT[g.id]] }); }
      else if (e[0] === 'etoile') { const n = m.chain, p = this.at(e[1].x, e[1].y); g.note(4 + n % 9, { vol: .5 }); g.buzz('tick'); g.fx.burst(p.x, p.y, 3, 5, 150, 7); } else if (e[0] === 'boing') { g.sfx('pop', { rate: .7 }); g.buzz('click'); const p = this.at(m.x, m.y); g.fx.burst(p.x, p.y, 1, 9, 240, 9); } else if (e[0] === 'tremplin') { g.sfx('swish', { rate: 1.4, vol: .7 }); g.buzz('click'); this.sand(m.x, m.y, 10); } else if (e[0] === 'monte') g.sfx('swish', { rate: .7, vol: .5 }); else if (e[0] === 'ricoche') { g.sfx('splash', { rate: 1.6, vol: .45 }); g.buzz('tick'); this.drops(m.x, m.y, 7); } else if (e[0] === 'plouf') { if (e[1] > 11) { g.sfx('splash', { vol: .7 }); g.buzz('heavy'); this.drops(m.x, m.y, 18); } }
      else if (e[0] === 'roc') { this.sand(m.x, m.y + 1, 12, 1.3, 8); if (e[1] > 15) { g.sfx('crash', { vol: .6 }); g.buzz('heavy'); g.fx.shake(11); } else g.sfx('dig', { vol: .5 }); } else if (e[0] === 'or') { g.cast({ or: e[1].id }); this.K.gone.add(e[1].id); g.sfx('zap'); g.note(12, { vol: .8 }); g.buzz('twice'); g.fx.shake(7); const p = this.at(m.x, m.y); g.fx.burst(p.x, p.y, 3, 22, 380, 12); g.fx.text(p.x, p.y - 40, 'Fusée !', { size: 32, color: COL[3] }); }
      else if (e[0] === 'dur') { g.sfx('place', { vol: .7, rate: .6 }); g.buzz('heavy'); g.fx.shake(Math.min(12, e[1] * 9)); this.sand(m.x, m.y, 20, 1.4); } else if (e[0] === 'pose') { g.sfx('place', { vol: .4 }); g.buzz('tick'); this.sand(m.x, m.y, 6); }
    } m.ev.length = 0;
  }
  tone(k) { this.from ??= this.g.demo ? 0 : rng(mix(this.g.seed, 6401)).int(7); return COL[TONES[(k + this.from) % 7]]; }
  at(x, y) { return { x: this.ox + (x - this.cx) * this.u, y: this.oy - (y - this.cy) * this.u }; }
  draw(c, dt, t) {
    const g = this.g, m = this.me, A = g.area; if (t > 0 && g.live() && g.plays) { if (this.pilot) this.rob ??= pilot(m, .8, g.rng); this.rob?.(); this.near(t); m.to_(t); this.events(); this.enter(); g.score(Math.max(0, Math.floor(m.x))); this.gh.tell([t, m.x, m.y, m.a]); }
    let w = m; if (!g.plays) { let best = -1e9; this.gh.each((id, a) => { if (a[1] > best) { best = a[1]; w = { x: a[1], y: a[2] }; } }); }
    const W = g.demo ? 100 : g.W, H = g.demo ? 100 : g.H, X0 = g.demo ? 0 : A.x, fast = Math.max(0, (m.air ? m.vx : m.v) - 16), want = W / ((W > H ? 40 : 29) + (g.demo ? 0 : fast * (W > H ? .7 : .55))), high = Math.max(0, w.y - this.K.h(w.x)), fit = (H * (g.demo ? .5 : .46)) / (high + 9), z = clamp(fit, want * .5, want); this.z += ((g.demo && this.z === 1 ? z : z) - this.z) * Math.min(1, dt * 3.2); this.u = this.z; this.cx = w.x; const low = this.K.h(w.x + 6) * .3 + 1; this.cy += (low - this.cy) * Math.min(1, dt * 2); this.ox = X0 + W * (W > H ? .24 : .27); this.oy = H * .74;
    this.world(c, W, H, dt); if (g.demo) return; if (!this.used && g.plays && t > .2 && t < 9) text(c, 'Appuie dans les descentes', g.W / 2, A.y + A.h - 26, 17, T.dark ? '#fff' : '#16181D', { w: 700, max: g.W - 30 });
  }
  /** Sillage des autres, et vent dans le dos de celui qui est loin derrière. */
  near(t) { const m = this.me; let best = m.x, wake = false; this.gh.each((id, a) => { best = Math.max(best, a[1]); const d = a[1] - m.x; if (d > 1.5 && d < 13 && Math.abs(a[2] - m.y) < 6) wake = true; }); m.pull = clamp((best - m.x - 20) / 170, 0, 1); if (wake && !m.wake) this.g.sfx('swish', { vol: .3, rate: 1.3 }); m.wake = wake; }
  /** On annonce le pays où l'on entre, et le vent des dix dernières secondes. */
  enter() { const g = this.g, k = Math.floor(Math.max(0, this.me.x) / PAYS), A = g.area; if (k !== this.pays) { this.pays = k; g.fx.text(g.W / 2, A.y + 74, this.K.land(k * PAYS + 1).w.map(e => MEETS[e]).join(' et '), { size: 25, dur: 1.6, rise: 18 }); if (k) g.sfx('pass', { vol: .35 }); } if (this.me.t > 50 && !this.gust) { this.gust = true; g.fx.text(g.W / 2, A.y + 112, 'Le vent se lève', { size: 22, dur: 1.8, rise: 18, color: COL[5] }); g.sfx('swish', { rate: .6 }); } }
  /** Les rencontres visibles, de l'eau jusqu'aux étoiles. */
  meets(c, sx, top, x0, x1, u, t) {
    const I = this.K.it, m = this.me, got = e => m.got.has(e.id) || (e.k === 'or' && this.K.gone.has(e.id)); for (let i = Math.max(0, m.n - 1); i < I.length && I[i].a < x1 + 60; i++) {
      const e = I[i]; if (e.b < x0 || e.a > x1) continue; const y = this.K.at(e), X = sx(e.x), Y = top(y), gone = got(e);
      if (e.k === 'lac') { c.fillStyle = this.tone(Math.floor(e.x / PAYS)) === COL[5] ? COL[2] : COL[5]; c.globalAlpha = .92; c.beginPath(); c.moveTo(sx(e.a), Y); for (let j = 0; j <= 14; j++) { const x = lerp(e.a, e.b, j / 14); c.lineTo(sx(x), Y + (j % 14 ? Math.sin(t * 3 + x) * u * .09 : 0)); } for (let j = 14; j >= 0; j--) { const x = lerp(e.a, e.b, j / 14); c.lineTo(sx(x), top(this.K.h(x)) + 1); } c.fill(); c.globalAlpha = .5; c.fillStyle = '#fff'; for (const q of [.24, .56, .76]) c.fillRect(sx(lerp(e.a, e.b, q)) - u * .6, Y + u * (.24 + q * .3), u * 1.2, Math.max(1.5, u * .1)); c.globalAlpha = 1; }
      else if (e.k === 'vent') { const w = 6 * u, H = 24 * u; c.save(); c.beginPath(); c.rect(X - w / 2, Y - H, w, H); c.clip(); c.globalAlpha = .13; c.fillStyle = COL[2]; c.fillRect(X - w / 2, Y - H, w, H); c.globalAlpha = .6; c.strokeStyle = T.dark ? '#9FB6E8' : COL[2]; c.lineWidth = Math.max(2, u * .24); c.lineCap = c.lineJoin = 'round'; const st = 4 * u; for (let q = 0; q < 8; q++) { const v = Y - ((q * st + t * u * 11) % (8 * st)); c.beginPath(); c.moveTo(X - u * 1.1, v + u * .9); c.lineTo(X, v); c.lineTo(X + u * 1.1, v + u * .9); c.stroke(); } c.restore(); }
      else if (e.k === 'rampe') { c.fillStyle = T.ink; c.beginPath(); c.moveTo(X - 2.4 * u, top(this.K.h(e.x - 2.4)) + 2); c.lineTo(X + 1.1 * u, Y - 1.5 * u); c.lineTo(X + 1.1 * u, top(this.K.h(e.x + 1.1)) + 2); c.fill(); c.fillStyle = T.bg; for (const q of [-.2, .5]) { c.beginPath(); c.moveTo(X + (q - .3) * u, Y + .1 * u); c.lineTo(X + (q + .1) * u, Y - .4 * u); c.lineTo(X + (q + .1) * u, Y + .1 * u); c.fill(); } }
      else if (e.k === 'roc' && !gone) { c.fillStyle = T.dark ? '#565D69' : '#535A66'; c.beginPath(); c.moveTo(X - 1.5 * u, top(this.K.h(e.x - 1.5)) + 2); c.lineTo(X - .7 * u, Y - 1.7 * u); c.lineTo(X + .3 * u, Y - 2.2 * u); c.lineTo(X + 1.3 * u, Y - .9 * u); c.lineTo(X + 1.7 * u, top(this.K.h(e.x + 1.7)) + 2); c.fill(); c.fillStyle = '#fff'; c.globalAlpha = .22; c.beginPath(); c.moveTo(X - .7 * u, Y - 1.7 * u); c.lineTo(X + .3 * u, Y - 2.2 * u); c.lineTo(X - .1 * u, Y - .7 * u); c.fill(); c.globalAlpha = 1; }
      else if (e.k === 'ballon' && !gone) { const b = Math.sin(t * 2 + e.id) * u * .25; c.strokeStyle = T.sub; c.lineWidth = Math.max(1, u * .1); c.beginPath(); c.moveTo(X, Y + 1.8 * u + b); c.quadraticCurveTo(X + u * .8, Y + 3 * u, X, Y + 4.2 * u); c.stroke(); dot(c, X, Y + b, 1.75 * u, COL[[1, 4, 7][e.id % 3]]); c.globalAlpha = .45; dot(c, X - .6 * u, Y - .6 * u + b, .42 * u, '#fff'); c.globalAlpha = 1; }
      else if (e.k === 'etoile' && !gone) star(c, X, Y, Math.max(this.g.demo ? 3.4 : 6, .74 * u), COL[3], Math.sin(t * 4 + e.x) * .2, T.dark || this.g.demo ? null : '#8A6410'); else if (e.k === 'or' && !gone) { const k = 1 + Math.sin(t * 7) * .09; c.strokeStyle = COL[3]; c.lineWidth = Math.max(2, u * .22); c.beginPath(); c.arc(X, Y, 2.5 * u * k, 0, 7); c.stroke(); star(c, X, Y, Math.max(12, 1.9 * u * k), COL[3], t, '#8A6410'); }
    }
  }
  world(c, W, H, dt) {
    const K = this.K, g = this.g, u = this.u, x0 = this.cx - this.ox / u - 1, x1 = x0 + (W + 30) / u + 3, st = Math.max(.5, (x1 - x0) / 90), top = y => this.oy - (y - this.cy) * u, sx = x => this.ox + (x - this.cx) * u; c.save(); if (g.demo) { c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); }
    for (const [k, h, al] of [[.18, .62, .5], [.36, .4, .85]]) { c.fillStyle = T.cell; c.globalAlpha = al; c.beginPath(); c.moveTo(-40, H + 40); for (let i = 0; i <= 26; i++) { const x = (i / 26) * (W + 80) - 40, q = (x + this.cx * u * k) / (W * .34); c.lineTo(x, H * (.74 - h * .5) - (Math.sin(q) + Math.sin(q * .47 + 2) * 1.2) * H * .035 + (this.cy) * u * k * .3); } c.lineTo(W + 40, H + 40); c.fill(); } c.globalAlpha = 1;
    const zone = Math.floor(Math.max(0, x0) / PAYS), edge = sx((zone + 1) * PAYS); const paint = off => { c.beginPath(); c.moveTo(sx(x0), H + 60); for (let x = Math.floor(x0 / st) * st; x < x1 + st; x += st) c.lineTo(sx(x), top(K.h(x)) + off * u); c.lineTo(sx(x1 + st), H + 60); c.closePath(); c.fill(); };
    const A = this.tone(zone), B = this.tone(zone + 1); c.fillStyle = A; paint(0); if (edge < W + 40) { c.save(); c.beginPath(); c.moveTo(edge, -50); c.lineTo(edge, top(K.h((zone + 1) * PAYS))); c.lineTo(edge - 26 * u, H + 60); c.lineTo(W + 60, H + 60); c.lineTo(W + 60, -50); c.clip(); c.fillStyle = B; paint(0); c.restore(); } c.globalAlpha = T.dark ? .16 : .13; c.fillStyle = T.dark ? '#000' : '#fff'; for (const o of [1.1, 3.4, 6.6, 10.8]) paint(o); c.globalAlpha = 1;
    for (let k = Math.max(1, Math.ceil(x0 / 100)); k * 100 < x1 && !g.demo; k++) { const x = sx(k * 100), y = top(K.h(k * 100)); c.fillStyle = T.ink; c.fillRect(x - 1.5, y - 30, 3, 31); const s = String(k * 100); c.beginPath(); c.moveTo(x + 1, y - 31); c.lineTo(x + 30, y - 24); c.lineTo(x + 1, y - 15); c.fill(); text(c, s, x + 2, y - 40, 13, T.ink, { w: 700 }); }
    this.meets(c, sx, top, x0, x1, u, g.demo ? this.me.t : g.t());
    const guy = (x, y, a, id, al, me) => { const s = Math.max(15, 2 * R * u * (me ? 1.15 : 1)), n = Math.hypot(1, Math.tan(clamp(a, -1.2, 1.2))), px = sx(x), py = top(y) - s * .5 * Math.min(1.25, n); c.save(); c.globalAlpha = al; c.translate(px, py); c.rotate(-clamp(a, -1.1, 1.1)); if (me && this.me.hold) c.scale(1.12, .88); if (me && this.me.fuse > 0) { const f = s * (.7 + Math.random() * .5); c.fillStyle = COL[7]; c.beginPath(); c.moveTo(-s * .45, -s * .34); c.lineTo(-s * .5 - f, 0); c.lineTo(-s * .45, s * .34); c.fill(); c.fillStyle = COL[3]; c.beginPath(); c.moveTo(-s * .45, -s * .2); c.lineTo(-s * .5 - f * .55, 0); c.lineTo(-s * .45, s * .2); c.fill(); } block(c, -s / 2, -s / 2, s, SLOT[id]); eyes(c, s * .16, -s * .12, s * .16, .8, 0); c.restore(); return [px, py, s]; };
    if (g.plays && !g.demo) { const m = this.me; if (m.v > 20 || m.air) { this.tail.push([m.x, m.y + R]); if (this.tail.length > 26) this.tail.shift(); } else this.tail.shift(); if (this.tail.length > 2) { c.lineCap = 'round'; c.strokeStyle = COL[SLOT[g.id]]; for (let i = 1; i < this.tail.length; i++) { const k = i / this.tail.length, a = this.tail[i - 1], b = this.tail[i]; c.globalAlpha = k * .35; c.lineWidth = k * R * u * .9; c.beginPath(); c.moveTo(sx(a[0]), top(a[1])); c.lineTo(sx(b[0]), top(b[1])); c.stroke(); } c.globalAlpha = 1; } }
    if (g.plays && !g.demo && (this.me.wake || this.me.pull > .15 || this.gust)) { c.strokeStyle = T.sub; c.lineCap = 'round'; c.lineWidth = 2; c.globalAlpha = this.me.wake ? .6 : .32; for (let i = 0; i < 9; i++) { const q = (i * .37 + g.t() * (2.1 + i % 3 * .4)) % 1, x = W * (1.05 - q * 1.2), y = H * (.3 + (i * .618 % 1) * .4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26 + i % 4 * 9, y); c.stroke(); } c.globalAlpha = 1; }
    const far = [], back = []; this.gh.each((id, a) => { const x = sx(a[1]); if (x < -20) { back.push([id, this.me.x - a[1]]); return; } if (x > W + 20) { far.push([id, a[1] - this.me.x]); return; } const [px, py, s] = guy(a[1], a[2], a[3], id, .6); text(c, g.name(id), px, py - s * .5 - 11, 11, g.color(id), { w: 700 }); }); for (const [l, X, s] of [[far, W, 1], [back, 0, -1]]) l.sort((a, b) => a[1] - b[1]).forEach(([id, d], i) => { const y = H * .36 + i * 27, x = X - s * 26; block(c, x - 9, y - 9, 18, SLOT[id]); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.moveTo(X - s * 12, y - 5); c.lineTo(X - s * 5, y); c.lineTo(X - s * 12, y + 5); c.fill(); if (g.plays) text(c, Math.round(d) + ' m', x - s * 14, y + 1, 13, T.ink, { w: 700, al: s > 0 ? 'right' : 'left' }); });
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > .6) return false; c.globalAlpha = 1 - b.t / .6; dot(c, sx(b.x), top(b.y), b.s * u, b.col ? COL[b.col] : this.tone(Math.floor(Math.max(0, b.x) / PAYS))); return true; }); c.globalAlpha = 1; if (g.plays) guy(this.me.x, this.me.y, this.me.a, g.id, 1, true);
    if (g.plays && !this.me.air && this.me.v > 17 && Math.random() < .5) this.sand(this.me.x - .8, this.me.y, 1, .5); c.restore();
  }
}
export const dunes = {
  id: 'dunes', name: 'Dunes', secs: 60, trio: true, arena: true, unit: 'm', cat: 'courses', rule: 'Appuie pour plonger dans les descentes, lâche pour t\'envoler. Va le plus loin possible.',
  how: 'Appuyer t\'alourdit : bien en descente, freiné en montée. Retombe dans le sens de la pente et tu gardes ta vitesse. Tous les 200 mètres, de nouvelles rencontres : les ballons et les tremplins te lancent, les colonnes de vent te portent si tu lâches, un lac se passe en ricochet sans appuyer, un rocher casse ton élan. Les étoiles font accélérer, et le premier à prendre la grosse étoile, très haut, gagne une fusée. Reste dans le sillage d\'un autre pour le rattraper.',
  art: P('M1.500 13C5 13 6 19 10 19S16 9.500 22.500 9.500V22.500H1.500Z', 'Y') + Q(7.6, 2.4, 6.6, 'R'),
  client: g => new Desert(g),
  bot(b) { const m = new Glider(new Sand(b.seed)), p = pilot(m, b.level, b.rng), at = {}; let said = 0; return { on(f, d) { if (Array.isArray(d)) at[f] = d; else if (d?.or !== undefined) m.K.gone.add(d.or); }, tick(t) { if (t <= 0 || !b.live()) return; let best = m.x; m.wake = false; for (const a of Object.values(at)) { best = Math.max(best, a[1]); if (a[1] - m.x > 1.5 && a[1] - m.x < 13 && Math.abs(a[2] - m.y) < 6) m.wake = true; } m.pull = clamp((best - m.x - 20) / 170, 0, 1); while (m.t < t) { p(); m.step(DT * 2); } for (const e of m.ev.splice(0)) if (e[0] === 'or') { m.K.gone.add(e[1].id); b.cast({ or: e[1].id }); } b.score(Math.max(0, Math.floor(m.x))); if (t - said > .09) { said = t; b.cast([t, m.x, m.y, m.a].map(v => Math.round(v * 100) / 100)); } } }; },
};
dunes.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { v = new Desert({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 8, plays: true, demo: true, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, name: () => '', color: i => COL[SLOT[i]] }); const m = v.me; v.rob = pilot(m, 1, rng(2)); v.gh.tell = () => { }; v.events = () => { m.ev.length = 0; }; v.g.score = () => { }; while (m.t < 3) { v.rob(); m.step(DT); } v.z = 2; v.cy = 3; } was = t; const m = v.me; while (m.t < 3 + t) { v.rob(); m.step(DT); } v.draw(c, .033, 0); }]; })();
export { Glider, Sand, pilot };
