import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { dot, eyes } from '../core/mini.js';
import { Ghosts } from '../core/kit.js';
import { q as Q, p as P } from '../core/art.js';

/* ---------- Dunes ----------
 * Un bloc dévale des collines. Appuyer l'alourdit : il plonge dans les descentes, et s'envole des bosses. */
const DT = 1 / 120, LIGHT = 13, HEAVY = 44, LOW = 7.5, R = .9, TONES = [3, 7, 5, 6, 1, 2, 4];
class Sand {
  constructor(seed) { this.r = rng(mix(seed, 6400)); this.p = [[-40, 9], [-14, 9], [this.r.range(6, 20), this.r.range(-3, 1)]]; this.z = []; this.i = 0; this.up = true; }
  /** Des creux et des sommets, reliés par des demi-vagues. */
  /** Chaque pays de 260 mètres a son relief : l'écart des dunes, puis leur hauteur. */
  land(a) { const k = Math.max(0, Math.floor(a / 260)); while (this.z.length <= k) this.z.push(this.r.pick([[1, 1], [.8, .82], [1.3, 1.35], [1.15, .8], [.95, 1.2]].filter(e => e[0] !== this.z.at(-1)?.[0]))); return this.z[k]; }
  more(x) { const P = this.p, r = this.r; while (P.at(-1)[0] < x) { const [a, b] = P.at(-1), hard = Math.min(1, a / 1400), [l, h] = this.land(a); if (this.up) P.push([a + r.range(11, 17 + hard * 3) * l, b + r.range(4.2, 7 + hard * 2.4) * h]); else P.push([a + r.range(12, 19 + hard * 3) * l, Math.max(-6, r.range(-2.5, 2.5))]); this.up = !this.up; } }
  seg(x) { this.more(x + 60); const P = this.p; let i = clamp(this.i, 0, P.length - 2); while (i > 0 && P[i][0] > x) i--; while (i < P.length - 2 && P[i + 1][0] <= x) i++; this.i = i; return [P[i], P[i + 1]]; }
  h(x) { const [a, b] = this.seg(x), u = (x - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], (1 - Math.cos(clamp(u, 0, 1) * Math.PI)) / 2); }
  d(x) { const [a, b] = this.seg(x), l = b[0] - a[0], u = clamp((x - a[0]) / l, 0, 1); return (b[1] - a[1]) * Math.PI / 2 / l * Math.sin(u * Math.PI); }
  c(x) { const [a, b] = this.seg(x), l = b[0] - a[0], u = clamp((x - a[0]) / l, 0, 1); return (b[1] - a[1]) * Math.PI * Math.PI / 2 / l / l * Math.cos(u * Math.PI); }
}
class Glider {
  constructor(K) { this.K = K; this.t = 0; this.x = -14; this.y = K.h(-14); this.v = 8; this.vx = 8; this.vy = 0; this.air = false; this.hold = false; this.since = 0; this.row = 0; this.hot = 0; this.top = 0; this.ev = []; this.a = 0; }
  copy() { return Object.assign(Object.create(Glider.prototype), this, { ev: [] }); }
  to_(t) { while (this.t < t - 1e-6) this.step(DT); }
  step(dt) {
    this.t += dt; const K = this.K, g = this.hold ? HEAVY : LIGHT; if (!this.air) {
      const s = K.d(this.x), th = Math.atan(s); this.v += (-g * Math.sin(th) * (this.hold && s > 0 ? 1 : .92) - this.v * this.v * .0042 - .5) * dt; if (this.v < LOW) this.v += (LOW - this.v) * Math.min(1, dt * 7); this.vx = this.v * Math.cos(th); this.vy = this.v * Math.sin(th); this.x += this.vx * dt; this.y = K.h(this.x); this.a = th;
      if (K.c(this.x) * this.vx * this.vx < -g * 1.02 && s > -.25) { this.air = true; this.since = this.t; this.top = this.y; this.ev.push(['vole', this.v]); }
    } else {
      this.vy -= g * dt; this.vx -= this.vx * this.vx * .0016 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.top = Math.max(this.top, this.y); this.a = Math.atan2(this.vy, this.vx); const h = K.h(this.x); if (this.y > h) return;
      this.y = h; this.air = false; const th = Math.atan(K.d(this.x)), old = Math.hypot(this.vx, this.vy), gap = Math.abs(this.a - th), long = this.t - this.since; this.v = clamp(old * Math.cos(Math.min(1.5, gap * 1.08)), LOW * .8, 56); this.a = th;
      if (long > .32) { if (gap < .26 && th < -.12) { this.row++; this.v = Math.min(Math.max(this.v, 50), this.v + 1.6 + Math.min(4, this.row) * .7); this.ev.push(['parfait', this.row, long]); } else if (gap > .62) { this.row = 0; this.ev.push(['dur', gap]); } else this.ev.push(['pose', gap]); }
    }
  }
}
/** Le robot essaie les deux façons de finir son vol, et garde celle qui lui laisse le plus de vitesse. */
const pilot = (m, level, r) => { let next = 0; return () => { if (m.t < next) return; next = m.t + .03 + (1 - level) * .16 * r(); if (r() < (1 - level) * .12) { m.hold = r() < .5; next = m.t + .25; return; } if (!m.air) { m.hold = m.K.d(m.x + m.vx * .05) < -.05; return; } let best = 0, k = false; for (const h of [false, true]) { const q = m.copy(); q.hold = h; q.row = 0; let n = 0; while (q.air && n++ < 90) q.step(1 / 30); const v = q.v + (q.x - m.x) * .06 - (q.t - m.t) * .5; if (v > best) { best = v; k = h; } } m.hold = k; }; };

class Desert {
  constructor(g) { this.g = g; this.K = new Sand(g.seed); this.me = new Glider(this.K); this.gh = new Ghosts(g); this.z = 1; this.cy = 6; this.bits = []; this.tail = []; const t = g.t(); if (t > 1 && g.plays && !g.demo) { this.me.t = t; this.me.x = Math.max(-14, g.scores?.[g.id] || 0); this.me.y = this.K.h(this.me.x); this.me.v = 14; } }
  down(p) { this.f ??= p.id; if (this.f === p.id) { this.me.hold = true; this.used = true; this.g.buzz('tick'); } } up(p) { if (!p || this.f === p.id) { this.f = undefined; this.me.hold = false; } } cancel() { this.up(); } key(e) { if (e.key === ' ') { this.me.hold = !this.me.hold; this.used = true; } }
  on(f, d) { this.gh.on(f, d); }
  sand(x, y, n, k = 1) { for (let i = 0; i < n && this.bits.length < 90; i++) this.bits.push({ x, y, vx: this.me.vx * .35 + (Math.random() - .5) * 9 * k, vy: 2 + Math.random() * 7 * k, t: 0, s: .14 + Math.random() * .2 }); }
  events() {
    const g = this.g, m = this.me, A = g.area; for (const e of m.ev) {
      if (e[0] === 'vole') { if (e[1] > 13) { g.sfx('swish', { vol: Math.min(.5, e[1] / 50), rate: 1 + e[1] / 60 }); } }
      else if (e[0] === 'parfait') { g.note(Math.min(15, 3 + e[1] * 2), { vol: .8 }); g.buzz('click'); this.sand(m.x, m.y, 14); const p = this.at(m.x, m.y + 3); g.fx.text(p.x, p.y, e[1] > 1 ? 'Parfait ×' + e[1] : 'Parfait', { size: 20 + Math.min(16, e[1] * 3), color: COL[SLOT[g.id]] }); }
      else if (e[0] === 'dur') { g.sfx('place', { vol: .7, rate: .6 }); g.buzz('heavy'); g.fx.shake(Math.min(12, e[1] * 9)); this.sand(m.x, m.y, 20, 1.4); } else if (e[0] === 'pose') { g.sfx('place', { vol: .4 }); g.buzz('tick'); this.sand(m.x, m.y, 6); }
    } m.ev.length = 0;
  }
  tone(k) { this.from ??= this.g.demo ? 0 : rng(mix(this.g.seed, 6401)).int(7); return COL[TONES[(k + this.from) % 7]]; }
  at(x, y) { return { x: this.ox + (x - this.cx) * this.u, y: this.oy - (y - this.cy) * this.u }; }
  draw(c, dt, t) {
    const g = this.g, m = this.me, A = g.area; if (t > 0 && g.live() && g.plays) { this.rob?.(); m.to_(t); this.events(); g.score(Math.max(0, Math.floor(m.x))); this.gh.tell([t, m.x, m.y, m.a]); }
    let w = m; if (!g.plays) { let best = -1e9; this.gh.each((id, a) => { if (a[1] > best) { best = a[1]; w = { x: a[1], y: a[2] }; } }); }
    const W = g.demo ? 100 : g.W, H = g.demo ? 100 : g.H, X0 = g.demo ? 0 : A.x, want = W / (W > H ? 40 : 29), high = Math.max(0, w.y - this.K.h(w.x)), fit = (H * (g.demo ? .5 : .46)) / (high + 9), z = clamp(fit, want * .5, want); this.z += ((g.demo && this.z === 1 ? z : z) - this.z) * Math.min(1, dt * 3.2); this.u = this.z; this.cx = w.x; const low = this.K.h(w.x + 6) * .3 + 1; this.cy += (low - this.cy) * Math.min(1, dt * 2); this.ox = X0 + W * (W > H ? .24 : .27); this.oy = H * .74;
    this.world(c, W, H, dt); if (g.demo) return; if (!this.used && g.plays && t > .2 && t < 9) text(c, 'Appuie dans les descentes', g.W / 2, A.y + A.h - 26, 17, T.dark ? '#fff' : '#16181D', { w: 700, max: g.W - 30 });
  }
  world(c, W, H, dt) {
    const K = this.K, g = this.g, u = this.u, x0 = this.cx - this.ox / u - 1, x1 = x0 + (W + 30) / u + 3, st = Math.max(.5, (x1 - x0) / 90), top = y => this.oy - (y - this.cy) * u, sx = x => this.ox + (x - this.cx) * u; c.save(); if (g.demo) { c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); }
    for (const [k, h, al] of [[.18, .62, .5], [.36, .4, .85]]) { c.fillStyle = T.cell; c.globalAlpha = al; c.beginPath(); c.moveTo(-40, H + 40); for (let i = 0; i <= 26; i++) { const x = (i / 26) * (W + 80) - 40, q = (x + this.cx * u * k) / (W * .34); c.lineTo(x, H * (.74 - h * .5) - (Math.sin(q) + Math.sin(q * .47 + 2) * 1.2) * H * .035 + (this.cy) * u * k * .3); } c.lineTo(W + 40, H + 40); c.fill(); } c.globalAlpha = 1;
    const zone = Math.floor(Math.max(0, x0) / 260), edge = sx((zone + 1) * 260); const paint = off => { c.beginPath(); c.moveTo(sx(x0), H + 60); for (let x = Math.floor(x0 / st) * st; x < x1 + st; x += st) c.lineTo(sx(x), top(K.h(x)) + off * u); c.lineTo(sx(x1 + st), H + 60); c.closePath(); c.fill(); };
    const A = this.tone(zone), B = this.tone(zone + 1); c.fillStyle = A; paint(0); if (edge < W + 40) { c.save(); c.beginPath(); c.moveTo(edge, -50); c.lineTo(edge, top(K.h((zone + 1) * 260))); c.lineTo(edge - 26 * u, H + 60); c.lineTo(W + 60, H + 60); c.lineTo(W + 60, -50); c.clip(); c.fillStyle = B; paint(0); c.restore(); } c.globalAlpha = T.dark ? .16 : .13; c.fillStyle = T.dark ? '#000' : '#fff'; for (const o of [1.1, 3.4, 6.6, 10.8]) paint(o); c.globalAlpha = 1;
    for (let k = Math.max(1, Math.ceil(x0 / 100)); k * 100 < x1 && !g.demo; k++) { const x = sx(k * 100), y = top(K.h(k * 100)); c.fillStyle = T.ink; c.fillRect(x - 1.5, y - 30, 3, 31); const s = String(k * 100); c.beginPath(); c.moveTo(x + 1, y - 31); c.lineTo(x + 30, y - 24); c.lineTo(x + 1, y - 15); c.fill(); text(c, s, x + 2, y - 40, 13, T.ink, { w: 700 }); }
    const guy = (x, y, a, id, al, me) => { const s = Math.max(15, 2 * R * u * (me ? 1.15 : 1)), n = Math.hypot(1, Math.tan(clamp(a, -1.2, 1.2))), px = sx(x), py = top(y) - s * .5 * Math.min(1.25, n); c.save(); c.globalAlpha = al; c.translate(px, py); c.rotate(-clamp(a, -1.1, 1.1)); if (me && this.me.hold) c.scale(1.12, .88); block(c, -s / 2, -s / 2, s, SLOT[id]); eyes(c, s * .16, -s * .12, s * .16, .8, 0); c.restore(); return [px, py, s]; };
    if (g.plays && !g.demo) { const m = this.me; if (m.v > 20 || m.air) { this.tail.push([m.x, m.y + R]); if (this.tail.length > 26) this.tail.shift(); } else this.tail.shift(); if (this.tail.length > 2) { c.lineCap = 'round'; c.strokeStyle = COL[SLOT[g.id]]; for (let i = 1; i < this.tail.length; i++) { const k = i / this.tail.length, a = this.tail[i - 1], b = this.tail[i]; c.globalAlpha = k * .35; c.lineWidth = k * R * u * .9; c.beginPath(); c.moveTo(sx(a[0]), top(a[1])); c.lineTo(sx(b[0]), top(b[1])); c.stroke(); } c.globalAlpha = 1; } }
    const far = []; this.gh.each((id, a) => { const x = sx(a[1]); if (x < -30) return; if (x > W + 20) { far.push(id); return; } const [px, py, s] = guy(a[1], a[2], a[3], id, .6); text(c, g.name(id), px, py - s * .5 - 11, 11, g.color(id), { w: 700 }); }); far.forEach((id, i) => { const y = H * .42 + i * 26; dot(c, W - 24, y, 9, COL[SLOT[id]]); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.moveTo(W - 12, y - 5); c.lineTo(W - 5, y); c.lineTo(W - 12, y + 5); c.fill(); });
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > .6) return false; c.globalAlpha = 1 - b.t / .6; dot(c, sx(b.x), top(b.y), b.s * u, this.tone(Math.floor(Math.max(0, b.x) / 260))); return true; }); c.globalAlpha = 1; if (g.plays) guy(this.me.x, this.me.y, this.me.a, g.id, 1, true);
    if (g.plays && !this.me.air && this.me.v > 17 && Math.random() < .5) this.sand(this.me.x - .8, this.me.y, 1, .5); c.restore();
  }
}
export const dunes = {
  id: 'dunes', name: 'Dunes', secs: 60, trio: true, arena: true, unit: 'm', cat: 'courses', rule: 'Appuie pour plonger dans les descentes, lâche pour t\'envoler. Va le plus loin possible.',
  how: 'Le bloc avance seul. Appuyer l\'alourdit : bien en descente, freiné en montée. Retombe dans le sens de la pente et tu gardes ta vitesse, plusieurs fois de suite et tu accélères.',
  art: P('M1.500 13C5 13 6 19 10 19S16 9.500 22.500 9.500V22.500H1.500Z', 'Y') + Q(7.6, 2.4, 6.6, 'R'),
  client: g => new Desert(g),
  bot(b) { const m = new Glider(new Sand(b.seed)), p = pilot(m, b.level, b.rng); let said = 0; return { tick(t) { if (t <= 0 || !b.live()) return; while (m.t < t) { p(); m.step(DT * 2); } m.ev.length = 0; b.score(Math.max(0, Math.floor(m.x))); if (t - said > .09) { said = t; b.cast([t, m.x, m.y, m.a].map(v => Math.round(v * 100) / 100)); } } }; },
};
dunes.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { v = new Desert({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 8, plays: true, demo: true, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, name: () => '', color: i => COL[SLOT[i]] }); const m = v.me; v.rob = pilot(m, 1, rng(2)); v.gh.tell = () => { }; v.events = () => { m.ev.length = 0; }; v.g.score = () => { }; while (m.t < 3) { v.rob(); m.step(DT); } v.z = 2; v.cy = 3; } was = t; const m = v.me; while (m.t < 3 + t) { v.rob(); m.step(DT); } v.draw(c, .033, 0); }]; })();
export { Glider, Sand, pilot };
