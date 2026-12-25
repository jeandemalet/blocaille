import { Trial, Run, pace, trial, DT } from '../core/trial.js';
import { T, COL, SLOT, text } from '../core/theme.js';
import { clamp, lerp } from '../core/util.js';
import { box, dot, eyes } from '../core/mini.js';
import { o as O, q as Q } from '../core/art.js';

/* ---------- Perles ----------
 * Un collier avance tout seul vers des blocs chiffrés. Casser un bloc coûte autant de perles que son nombre. */
const W = 62, N = 5, Q0 = W / N, HEAD = 64, R = 2.5, GAP = 4.1, CYCLE = 6, P = pace(31, .38, 60);
const tone = v => v < 4 ? 5 : v < 9 ? 2 : v < 16 ? 6 : v < 26 ? 1 : v < 40 ? 7 : 3, mid = c => (c + .5) * Q0;
class Beads extends Run {
  constructor(seed) { super(seed, 8100); this.L = []; this.s = 0; this.x = W / 2; this.to = W / 2; this.n = 6; this.go = 0; this.tick = 0; this.row = 0; this.bolt = 0; this.j = 0; this.hit = null; this.path = [[W / 2, 0]]; }
  /** Les lignes sont tirées dans l'ordre : le parcours est le même pour tous. */
  line(k) {
    const r = this.r; while (this.L.length <= k) {
      const i = this.L.length, q = Math.floor(i / CYCLE), m = i % CYCLE, l = { b: [0, 0, 0, 0, 0], p: [0, 0, 0, 0, 0], w: [0, 0, 0, 0], top: [0, 0, 0, 0, 0], bolt: -1, sh: [0, 0, 0, 0, 0] }; this.L.push(l); if (i < 3) continue;
      const low = 1.6 + q * .8 + q * q * .012;
      if (m === CYCLE - 1) { const free = r.int(N); for (let c = 0; c < N; c++) l.b[c] = Math.max(1, Math.round(c === free ? low * r.range(.7, 1) : low * r.range(1, 2.4) + r.int(4))); }
      else if (m === 1 || m === 3) { const n = r.int(3) + (q > 6 ? 1 : 0); for (let e = 0; e < n; e++) l.b[r.int(N)] = Math.max(1, Math.round(low * r.range(.5, 1.6))); }
      else { const n = 1 + (r() < .55); for (let e = 0; e < n; e++) l.p[r.int(N)] = 1 + r.int(q < 2 ? 3 : q < 12 ? 4 : 6); if (m === 2 && q % 5 === 3) { const c = r.int(N); l.p[c] = 0; l.bolt = c; } }
      if (m !== CYCLE - 1 && m && r() < .45) l.w[r.int(N - 1)] = 1; for (let c = 0; c < N; c++) l.top[c] = l.b[c];
    } return this.L[k];
  }
  /** La ligne k occupe [k, k + 1[ fois la taille d'une case, au-dessus du départ. */
  aim(x) { this.to = clamp(x, R, W - R); }
  reset() { this.n = 8; this.bolt = 0; this.hit = null; const k = Math.floor(this.s / Q0); for (let i = k; i < k + 4; i++) this.line(i).b.fill(0); this.x = clamp(this.x, R, W - R); }
  step(dt) {
    this.t += dt; const h = this.s + R, k0 = Math.max(0, Math.floor((this.s - R * .4) / Q0)), k1 = Math.floor(h / Q0); let x = this.x + clamp(this.to - this.x, -230 * dt, 230 * dt);
    for (let k = k0; k <= k1; k++) { // sur les côtés, ni bloc ni cloison ne se traverse
      const l = this.line(k), inside = h - k * Q0 > .3; if (!inside) continue; for (let c = 0; c < N; c++) if (l.b[c] && this.s - R * .4 < (k + 1) * Q0) { const a = c * Q0, b = a + Q0; if (x > a - R * .8 && x < b + R * .8) x = this.x < a + Q0 / 2 ? Math.min(x, a - R * .8) : Math.max(x, b + R * .8); }
      for (let c = 0; c < N - 1; c++) if (l.w[c]) { const w = (c + 1) * Q0, m = R * .7 + .6; if (this.x < w && x > w - m) x = w - m; else if (this.x >= w && x < w + m) x = w + m; }
    }
    x = clamp(x, R, W - R); const old = this.s, v = P.v(this.t) * (this.t < this.bolt ? 1.25 : 1); let s = this.s + v * dt, k = Math.floor((s + R) / Q0), l = this.line(k), c = clamp(Math.floor(x / Q0), 0, N - 1), f = null;
    if (l.b[c]) f = c; else for (const e of [-1, 1]) if (l.b[c + e] && (e < 0 ? x - c * Q0 : (c + 1) * Q0 - x) < R * .8) x = e < 0 ? c * Q0 + R * .8 : (c + 1) * Q0 - R * .8; // un coin se contourne
    if (f !== null && (this.s + R) / Q0 <= k + .05) {
      s = Math.max(this.s, Math.min(s, k * Q0 - R)); const free = this.t < this.bolt; if (this.hit !== k * N + f) { this.hit = k * N + f; this.run = 0; this.tick = 0; }
      if ((this.tick -= dt) <= 0 && this.t >= this.safe - .9) { this.run++; this.tick = free ? .014 : Math.max(.026, .075 - this.run * .0024); l.b[f]--; l.sh[f] = this.t; this.score++; if (!free) this.n--; this.ev.push(['coup', this.run, x, f, k]); if (!l.b[f]) { this.ev.push(['casse', f, k, l.top[f]]); this.hit = null; } if (this.n <= 0) { this.n = 0; this.safe = -1; this.die(); } }
    } else this.hit = null;
    this.x = x; this.s = s; const e = this.path.at(-1); if (Math.hypot(e[0] - x, e[1] - s) > .5) { this.path.push([x, s]); if (this.path.length > 420) this.path.splice(0, 120); }
    for (let i = Math.max(0, Math.floor((old - R) / Q0)); i <= k1 + 1; i++) { const m = this.line(i), y = (i + .5) * Q0; if (Math.abs(y - s) > 5.4) continue; for (let c = 0; c < N; c++) { if (m.p[c] && Math.hypot(mid(c) - x, y - s) < 5.2) { this.n += m.p[c]; this.ev.push(['perle', m.p[c], mid(c), i]); m.p[c] = 0; } if (m.bolt === c && Math.hypot(mid(c) - x, y - s) < 6) { m.bolt = -1; this.bolt = this.t + 4; this.ev.push(['eclair', mid(c), i]); } } }
  }
  /** Le robot remonte le parcours des lignes lointaines jusqu'à lui, et prend la colonne la moins chère. */
  auto() {
    if (this.j++ % 9) return; const k0 = Math.floor((this.s + R + .5) / Q0), K = 11, free = this.t < this.bolt; let V = new Array(N).fill(0); for (let k = k0 + K; k >= k0; k--) {
      const l = this.line(k), U = []; for (let c = 0; c < N; c++) { const own = (l.b[c] ? (free && k < k0 + 5 ? -l.b[c] * .3 : l.b[c] + 1.2) : 0) - l.p[c] * 1.05 - (l.bolt === c ? 14 : 0); let m = 1e9; for (let d = 0; d < N; d++) { let w = Math.abs(d - c) * .12 + (Math.abs(d - c) > 2 ? 3 : 0); for (let e = Math.min(c, d); e < Math.max(c, d); e++) if (l.w[e]) w += 40; for (let e = Math.min(c, d); e <= Math.max(c, d); e++) if (e !== c && l.b[e]) w += 40; m = Math.min(m, V[d] + w); } U[c] = own + m; } V = U;
    }
    const me = clamp(Math.floor(this.x / Q0), 0, N - 1), l = this.line(k0); let best = me, low = 1e9; for (let c = 0; c < N; c++) { let w = V[c] + Math.abs(c - me) * .15; for (let e = Math.min(c, me); e < Math.max(c, me); e++) if (l.w[e] && this.s + R > k0 * Q0) w += 60; if (w < low - .01) { low = w; best = c; } } this.aim(mid(best) + (this.wob - .5) * 2);
  }
  state() { return [this.x, this.s, this.n, this.t < this.bolt ? 1 : 0]; }
}
class Thread extends Trial {
  constructor(...a) { super(...a); this.wide = W; this.tr = {}; }
  init() { this.tr = {}; }
  place(st) { return [st[0], HEAD - (st[1] - this.s.s)]; }
  down(p) { if (!this.f) this.f = { id: p.id, x: p.x }; } move(p) { const f = this.f, s = this.s; if (f?.id !== p.id || s.dead) return; s.aim(s.to + (p.x - f.x) * 1.3 / this.u); f.x = p.x; } up(p) { if (this.f?.id === p.id) this.f = null; } cancel() { this.f = null; }
  key(e) { const d = { ArrowLeft: -Q0, ArrowRight: Q0 }[e.key]; if (d) this.s.aim(this.s.to + d); }
  px(x, s) { return { x: this.F.x + x * this.u, y: this.F.y + (HEAD - (s - this.s.s)) * this.u }; }
  ev(e) {
    const g = this.g, n = performance.now(); if (e[0] === 'coup') { if (n - (this.was ?? 0) > 42) { this.was = n; g.sfx('hit', { vol: .26, rate: 1.1 + Math.min(1.1, e[1] * .035) }); g.buzz('tick'); } const p = this.px(e[2], this.s.s + R); g.fx.burst(p.x, p.y, SLOT[g.id], 2, 170, 5); }
    else if (e[0] === 'casse') { const [, c, k, v] = e, p = this.px(mid(c), (k + .5) * Q0); g.fx.burst(p.x, p.y, tone(v), 10 + Math.min(18, v), 220 + v * 6, 8); g.sfx('boom', { vol: Math.min(.7, .2 + v * .02), rate: 1.7 - Math.min(.8, v * .03) }); g.buzz(v > 9 ? 'heavy' : 'click'); if (v > 9) g.fx.shake(Math.min(12, v * .4)); if (v > 4) g.gain(v, p.x, p.y, { size: 18 + Math.min(16, v * .6) }); }
    else if (e[0] === 'perle') { const p = this.px(e[2], (e[3] + .5) * Q0); g.note(4 + Math.min(10, e[1] * 2), { vol: .55 }); g.buzz('click'); g.fx.ring(p.x, p.y, 26, SLOT[g.id]); }
    else if (e[0] === 'eclair') { const p = this.px(e[1], (e[2] + .5) * Q0); g.sfx('zap', { vol: .7 }); g.buzz('heavy'); g.fx.ring(p.x, p.y, 90, 3); g.fx.text(p.x, p.y - 30, 'Tout casse', { size: 24 }); }
  }
  world(c, t, w, dt) {
    const s = this.s, Y = d => HEAD - (d - s.s), k0 = Math.max(0, Math.floor((s.s - (100 - HEAD)) / Q0) - 1), k1 = Math.floor((s.s + HEAD) / Q0) + 1; for (let k = k0; k <= k1; k++) {
      const l = s.line(k), y = Y((k + 1) * Q0); for (let i = 0; i < N; i++) {
        const x = i * Q0; if (i < N - 1 && l.w[i] ) box(c, x + Q0 - .7, y - .4, 1.4, Q0 + .8, .7, T.dark ? '#59606B' : '#B9BEC7');
        if (l.p[i]) { const b = 1 + Math.sin(t * 5 + k + i) * .05; dot(c, x + Q0 / 2, y + Q0 / 2 + .3, 2.7 * b, COL[SLOT[this.g.id]]); text(c, String(l.p[i]), x + Q0 / 2, y + Q0 / 2 - 4.4, 3.6, T.ink, { w: 800 }); }
        if (l.bolt === i) { c.save(); c.translate(x + Q0 / 2, y + Q0 / 2); const b = 1 + Math.sin(t * 6) * .07; c.scale(b, b); dot(c, 0, 0, 4.6, COL[3]); c.fillStyle = '#16181D'; c.beginPath(); c.moveTo(.9, -3.2); c.lineTo(-2, .5); c.lineTo(-.2, .5); c.lineTo(-.9, 3.2); c.lineTo(2, -.6); c.lineTo(.2, -.6); c.fill(); c.restore(); }
        if (l.b[i]) { const v = l.b[i], q = clamp(1 - (s.t - l.sh[i]) * 11, 0, 1) * (l.sh[i] ? 1 : 0), col = tone(v), z = Q0 - .7; c.save(); c.translate(x + Q0 / 2 + Math.sin(s.t * 110) * q * .35, y + Q0 / 2 - q * .5); c.scale(1 - q * .05, 1 - q * .05); box(c, -z / 2, -z / 2, z, z, 2.4, COL[col]); c.globalAlpha = .16; box(c, -z / 2, -z / 2, z, z * .16, 1.4, '#FFFFFF'); if (q > .4) { c.globalAlpha = q * .3; box(c, -z / 2, -z / 2, z, z, 2.4, '#FFFFFF'); } c.globalAlpha = 1; text(c, String(v), 0, .35, v > 99 ? 4.6 : 5.8, col === 3 ? '#16181D' : '#FFFFFF', { w: 800 }); c.restore(); }
      }
    }
  }
  /** Le collier suit la tête à la trace. */
  hero(c, st, id, a, t) {
    const mine = id === this.g.id, s = this.s, [x, d, n, hot] = st, y = HEAD - (d - s.s); if (y < -40 || y > 160) return; let tr = mine ? s.path : this.tr[id] ??= [[x, d]]; if (!mine) { const e = tr.at(-1); if (d < e[1] - 3 || d > e[1] + 40) tr.length = 0; if (!tr.length || Math.hypot(x - e[0], d - e[1]) > .6) tr.push([x, d]); if (tr.length > 260) tr.splice(0, 80); }
    const col = COL[SLOT[id]], l = []; let px = x, pd = d, need = GAP; for (let i = tr.length - 1; i >= 0 && l.length < Math.min(n - 1, 22); i--) { let L = Math.hypot(tr[i][0] - px, tr[i][1] - pd); while (L >= need && l.length < Math.min(n - 1, 22)) { px += (tr[i][0] - px) * need / L; pd += (tr[i][1] - pd) * need / L; l.push([px, pd]); L = Math.hypot(tr[i][0] - px, tr[i][1] - pd); need = GAP; } need -= L; px = tr[i][0]; pd = tr[i][1]; }
    c.save(); c.globalAlpha *= a; for (let i = l.length - 1; i >= 0; i--) dot(c, l[i][0], HEAD - (l[i][1] - s.s), R * .86, hot > .5 && (i + (t * 14 | 0)) % 3 === 0 ? COL[3] : col); dot(c, x, y, R, col); eyes(c, x, y - .5, R * .62, 0, -.5); if (mine) { const e = x > W - 11 ? -1 : 1; text(c, String(Math.round(n)), x + e * (R + 1.4), y + .4, 4.8, T.ink, { w: 800, al: e < 0 ? 'right' : 'left' }); } c.restore();
  }
}
/** Vignette : le robot joue pour de bon, puisqu'il casse ce qu'il touche. */
const demo = (() => { let v, was = 1e9; const make = () => { const s = new Beads(11); s.wob = .5; v = Object.create(Thread.prototype); Object.assign(v, { s, tr: {}, g: { id: 1, ids: [1] }, u: 1, F: { x: 0, y: 0 } }); while (s.t < 8) { s.auto(); s.step(DT); if (s.dead) s.back(); } }; return [7, (c, t) => { if (t < was) make(); was = t; const s = v.s; while (s.t < 8 + t) { s.auto(); s.step(DT); if (s.dead) s.back(); } s.ev.length = 0; const z = 100 / W; c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); c.scale(z, z); c.translate(0, -22); v.world(c, s.t, W, 0); v.hero(c, s.state(), 1, 1, s.t); c.restore(); }]; })();
export const perles = trial({
  id: 'perles', name: 'Perles', rule: 'Glisse pour guider ton collier. Un bloc coûte autant de perles que son nombre.',
  how: 'Ramasse des perles pour t\'allonger, et passe par les petits nombres. L\'éclair casse tout sans rien coûter. Sans perle, tu perds une vie. Les blocs cassés font les points, et le dernier en vie gagne.',
  art: Q(1.5, 2, 9.6, 'V') + Q(12.9, 2, 9.6, 'R') + O(12, 14.6, 2.6, 'B') + O(10.6, 18.4, 2.1, 'B') + O(12.4, 21.800, 1.800, 'B'), demo,
}, Beads, Thread);
