import { T, COL, SLOT, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { o as O, p as P, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { PAL, fine, turn } from './arena.js';
import { aide } from './aide.js';

/* ---------- Toboggan ----------
 * Un long toboggan qui tourne en l'air. On y glisse tout seul, on dirige du pouce, et l'on peut sauter
 * par-dessus le bord pour retomber plus bas : un raccourci, ou un plongeon. */
const N = 1000, W = 2.35, SECS = 100, V = 17, TAU = Math.PI * 2, GRAV = 17, LOW = 42 /* tout est dessiné sous zéro : le moteur assombrit ce qui touche le sol */;
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const bowl = o => { const a = Math.abs(o); return a < 1.1 ? 0 : (a - 1.1) ** 2 * .52; };

/** La piste : un point par unité, avec son cap et sa hauteur. Même graine, même piste. */
class Slide {
  constructor(seed) {
    const r = rng(mix(seed, 7400)), x = this.x = new Float32Array(N + 1), y = this.y = new Float32Array(N + 1), z = this.z = new Float32Array(N + 1), h = this.h = new Float32Array(N + 1), k = this.k = new Float32Array(N + 1); let c = 0, goal = 0, till = 24, slope = .15, way = r() < .5 ? 1 : -1, last = '';
    for (let i = 0; i < N; i++) {
      if (i >= till) { const m = i > N - 60 ? 'droit' : last === 'droit' || last === '' ? r.pick(['boucle', 'virage', 'boucle']) : r.pick(['droit', 'virage', 'virage']); last = m; if (r() < .62) way = -way; goal = m === 'droit' ? 0 : way / (m === 'boucle' ? r.range(13.5, 17) : r.range(17, 28)); till = i + Math.round(m === 'droit' ? r.range(16, 34) : m === 'boucle' ? r.range(1.05, 1.6) * TAU / Math.abs(goal) : r.range(.5, 1.05) * Math.PI / Math.abs(goal)); slope = m === 'boucle' ? r.range(.15, .19) : r.range(.12, .2); }
      c += clamp(goal - c, -.006, .006); k[i] = c; h[i + 1] = h[i] + c; x[i + 1] = x[i] + Math.cos(h[i]); z[i + 1] = z[i] + Math.sin(h[i]); y[i + 1] = y[i] - slope * (i > N - 30 ? .3 : 1);
    } k[N] = c;
    this.pads = []; this.ducks = []; for (let s = 40; s < N - 40; s += r.range(24, 44)) if (r() < .52) this.pads.push({ s: Math.round(s), o: r.range(-1.3, 1.3) }); else this.ducks.push({ s: Math.round(s), o: r.range(-1.6, 1.6) });
  }
  get(s) { s = clamp(s, 0, N - .001); const i = s | 0, u = s - i; return { x: lerp(this.x[i], this.x[i + 1], u), y: lerp(this.y[i], this.y[i + 1], u), z: lerp(this.z[i], this.z[i + 1], u), h: this.h[i] + (this.h[i + 1] - this.h[i]) * u, k: this.k[i] }; }
  place(s, o) { const p = this.get(s); return { x: p.x - Math.sin(p.h) * o, y: p.y + bowl(o), z: p.z + Math.cos(p.h) * o, h: p.h }; }
  /** La première piste traversée en tombant de y à Y, plus loin que s. */
  catch(x, z, y, Y, s, m = W + .55) { for (let i = Math.max(0, s | 0); i < N; i++) { const t = this.y[i]; if (t > y + .1 || t < Y) continue; const dx = x - this.x[i], dz = z - this.z[i]; if (dx * dx + dz * dz < m * m) { const o = -dx * Math.sin(this.h[i]) + dz * Math.cos(this.h[i]), f = dx * Math.cos(this.h[i]) + dz * Math.sin(this.h[i]); if (Math.abs(f) < 1.2) return { s: i + clamp(f, 0, .99), o }; } } return null; }
  /** Ce qu'il y a dessous, pour poser l'ombre et guider le vol. */
  under(x, z, y, s, m) { let best = null, q = 1e9; for (let i = Math.max(0, s | 0); i < N; i += 2) { const t = this.y[i]; if (t > y || t < y - 46) continue; const dx = x - this.x[i], dz = z - this.z[i], d = Math.hypot(dx, dz); if (d < m && d + (y - t) * .12 < q) { q = d + (y - t) * .12; best = { i, d, y: t }; } } return best; }
}

/** Un baigneur : mêmes règles pour le pouce et pour les robots. */
class Rider {
  constructor(K, o = 0) { Object.assign(this, { K, t: 0, s: 6, o, phi: 0, v: 0, to: 0, air: null, push: 0, wet: 0, done: 0, ev: [], hot: 0, quack: 0, x: 0, y: 0, z: 0, dir: 0, pull: 1, lane: 0, seen: new Set() }); this.sit(); }
  sit() { const p = this.K.place(this.s, this.o); this.x = p.x; this.y = p.y; this.z = p.z; this.dir = p.h + this.phi; }
  kick(d) { if (this.air || this.done || this.wet) return; this.phi = clamp(this.phi + d * .75, -1.1, 1.1); this.push = Math.max(this.push, .06); this.ev.push('choc'); }
  jump() { const a = this.dir; this.air = { from: this.s, vx: Math.cos(a) * this.v * .96, vz: Math.sin(a) * this.v * .96, vy: 5.6, t: 0 }; this.push = 0; this.ev.push('saute'); }
  to_(t, dt = 1 / 60) { while (this.t < t - 1e-6 && !this.done) this.step(Math.min(t - this.t, dt)); if (this.done) this.coast(t - this.done); }
  /** Arrivé : on file dans le bassin et on y flotte. */
  coast(u) { const K = this.K, d = 7 + (9 + this.lane * 1.6) * (1 - Math.exp(-u * 1.5)) + Math.min(0, u * 15 - 7), p = K.get(N - 1), e = Math.max(0, d - 7), a = p.h; if (d < 7) { this.s = N - 8 + d; this.sit(); return; } this.x = p.x + Math.cos(a) * e - Math.sin(a) * this.lane * 2.2 * Math.min(1, e / 5); this.z = p.z + Math.sin(a) * e + Math.cos(a) * this.lane * 2.2 * Math.min(1, e / 5); this.y = p.y - .25 + Math.sin(u * 2.4) * .06; this.dir = a + u * .25; }
  step(dt) {
    this.t += dt; const K = this.K; this.hot = Math.max(0, this.hot - dt); if (this.wet) { if (this.t < this.wet) { this.y -= 26 * dt; return; } this.wet = 0; this.s = this.back; this.o = this.phi = this.push = 0; this.v = 9; this.sit(); this.ev.push('repart'); return; }
    if (this.air) {
      const a = this.air; a.t += dt; const v = Math.hypot(a.vx, a.vz), h = Math.atan2(a.vz, a.vx) + this.to * 1.75 * dt; a.vx = Math.cos(h) * v; a.vz = Math.sin(h) * v; a.vy -= GRAV * dt; const y = this.y; this.x += a.vx * dt; this.z += a.vz * dt; this.y += a.vy * dt; this.dir = h;
      const u = a.vy < 0 && K.under(this.x, this.z, this.y, a.from + 8, 5.5); if (u && u.d > .8) { const g = Math.min(1, dt * 2.2); this.x += (K.x[u.i] - this.x) * g; this.z += (K.z[u.i] - this.z) * g; }
      if (a.t > .3 && a.vy < 0) { const c = K.catch(this.x, this.z, y, this.y, Math.max(0, a.from - 30)); if (c) { this.gain = c.s - a.from; this.s = c.s; this.o = clamp(c.o, -W, W); this.phi = clamp(turn(K.h[c.s | 0], h), -.7, .7); this.v = clamp(v + 2, 10, 26); this.air = null; this.sit(); this.ev.push('pose'); return; } }
      if (a.t > 4.2 || a.t > 1.1 && a.vy < 0 && !K.under(this.x, this.z, this.y, a.from - 30, 20)) { this.air = null; this.back = Math.max(6, a.from - 6); this.wet = this.t + 1; this.ev.push('plouf'); } return;
    }
    const top = (V + (this.hot > 0 ? 9 : 0)) * this.pull; this.v += (top - this.v) * Math.min(1, dt * (this.v > top ? .9 : 1.5)); this.phi = clamp(this.phi + (this.to * 3.5 - this.phi * 2.6) * dt, -1.1, 1.1); const k = K.k[Math.min(N, this.s | 0)], old = this.s;
    this.s += this.v * Math.cos(this.phi) * dt; this.o += (this.v * Math.sin(this.phi) - k * this.v * this.v * .13 - bowl(this.o) * Math.sign(this.o) * 1.6) * dt;
    if (Math.abs(this.o) >= W) { const w = Math.sign(this.o); this.o = w * W; if (this.to * w > .5 && this.phi * w > .28) { this.push += dt; if (this.push > .13) { this.sit(); this.jump(); return; } } else { this.push = Math.max(0, this.push - dt); if (this.phi * w > 0) this.phi *= 1 - Math.min(1, dt * 6); } } else this.push = Math.max(0, this.push - dt * .5);
    for (const p of K.pads) if (old < p.s && this.s >= p.s && Math.abs(p.o - this.o) < 1.15) { this.hot = .9; this.v = Math.max(this.v, V + 7); this.ev.push('elan'); } for (const p of K.ducks) if (old < p.s && this.s >= p.s && Math.abs(p.o - this.o) < .95 && !this.seen.has(p)) { this.seen.add(p); this.v *= .45; this.ev.push(['canard', p]); }
    this.sit(); if (this.s >= N - 8) { this.done = this.t; this.ev.push('fin'); }
  }
  get at() { return this.air ? this.air.from : this.wet ? this.back : this.s; }
}
/** Un robot : il vise les élans, évite les canards, et saute quand la piste repasse dessous. */
function think(m, level, r) {
  const K = m.K; if (m.air) { const u = K.under(m.x, m.z, m.y, m.air.from + 12, 26); if (!u) return 0; const j = Math.min(N, u.i + 3), a = turn(m.dir, Math.atan2(K.z[j] - m.z, K.x[j] - m.x)); return clamp(a * 1.6, -1, 1) * (.5 + level * .5); }
  if (m.leap) return m.leap; let to = 0; for (const p of K.pads) if (p.s > m.s && p.s < m.s + 22) { to = p.o; break; } for (const p of K.ducks) if (p.s > m.s && p.s < m.s + 13 && Math.abs(p.o - m.o) < 1.2) { to = p.o > 0 ? p.o - 2 : p.o + 2; break; }
  const k = K.k[m.s | 0]; return clamp((to - m.o) * .55 - m.phi * .7 + k * 9 + (r() - .5) * (1 - level) * 1.4, -.95, .95);
}
/** Un saut depuis ici retomberait-il plus loin ? Rend le côté, ou 0. */
function leap(m, level) { let best = 0, top = 55; for (const d of [-1, 1]) { const p = m.K.place(m.s, d * W), h = p.h + d * .5, v = m.v * .96; let y = p.y; for (let t = 0; t < 3.4; t += .08) { const Y = p.y + 5.6 * t - GRAV * t * t / 2, q = t < .33 ? null : m.K.catch(p.x + Math.cos(h) * v * t, p.z + Math.sin(h) * v * t, y, Y, m.s + 30, 3 + level * 3.5); y = Y; if (q) { if (q.s - m.s > top) { top = q.s - m.s; best = d; } break; } } } return best; }

export const toboggan = {
  id: 'toboggan', name: 'Toboggan', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Glisse jusqu\'en bas le premier. Saute par-dessus le bord pour couper au plus court.',
  how: 'Tu descends tout seul, le pouce dirige. Les flèches donnent de l\'élan, les canards ralentissent. Pousse fort contre le bord pour sauter dehors : si tu retombes plus bas sur la piste, tu prends de l\'avance. Sinon, tu repars d\'où tu as sauté.',
  art: L('M4 3C4 9 20 7 20 13S6 14 6 21H18', 'L', 4.6) + O(18.5, 4.5, 3, 'R') + P('M15.500 8.200H21.500V9.500H15.500Z', 'Y'),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 15000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Bath(g),
  bot(b) {
    const i = b.ids.indexOf(b.id), m = new Rider(new Slide(b.seed), (i - (b.ids.length - 1) / 2) * 3.4 / b.ids.length); m.lane = i - (b.ids.length - 1) / 2; let next = 0, said = 0, look = 6; const pos = {}; m.pull = .93 + b.level * .07; return {
      on(f, d) { if (Array.isArray(d)) pos[f] = d; else if (d?.h) m.kick(d.h); },
      tick(t) {
        if (t <= 0 || !b.live()) return; if (this.end) { m.to_(t); if (t - said > .09) { said = t; b.cast(pack(m, b.now())); } return; } if (t > next) { next = t + .06; m.to = think(m, b.level, b.rng); } if (t > look && !m.air && !m.wet) { look = t + .3; const d = m.leap ? 0 : leap(m, b.level); if (d && b.rng() < .06 + b.level * .3) { m.leap = d; look = t + 3; } } if (m.leap && (m.air || t > look - .5)) m.leap = 0; m.to_(t, 1 / 30);
        if (m.ev.includes('plouf')) look = t + 7; if (m.ev.includes('fin')) { this.end = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } m.ev.length = 0; if (t - said > .09) { said = t; if (!this.end) b.score(Math.floor(m.at / N * 1000)); b.cast(pack(m, b.now())); }
      },
    };
  },
};
const f1 = v => Math.round(v * 10) / 10, pack = (m, t) => [Math.round(t), f1(m.x), f1(m.y), f1(m.z), Math.round(m.dir * 100) / 100, f1(m.at), m.air ? 1 : m.wet ? 2 : m.done ? 3 : 0];

const film = () => { let v = null, was = 1e9, r; return [9, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; r = rng(3); v = new Bath({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 21, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.me.s = 60; v.me.v = V; v.me.t = 4; v.rob = r; } if (t - was > .3) v.cam = null; was = t; v.q = c.getTransform().a; v.draw(c, .033, t + 4); }]; };
toboggan.demo = film();

const TONE = [5, 3, 1, 6, 2, 7], DUCK = rgb('#E4AF33'), BEAK = rgb('#DE7B34'), PURE = [1, 1, 1], INK = [.09, .095, .115];
class Bath {
  constructor(g) { this.g = g; const i = g.ids.indexOf(g.id); this.K = new Slide(g.seed); this.me = new Rider(this.K, (i - (g.ids.length - 1) / 2) * 3.4 / g.ids.length); this.me.lane = i - (g.ids.length - 1) / 2; this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.gh = {}; this.bits = []; this.said = 0; this.cam = null; this.bump = 0; this.place = {}; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0; this.me.t = t; if (n >= 1000) { this.me.s = N - 8; this.me.done = t; } else this.me.s = Math.max(6, n / 1000 * N); this.me.v = 9; this.me.sit(); } }
  close() { this.sc.close(); }
  down(p) { this.p ??= { id: p.id, x: p.x }; } up(p) { if (!p || p.id === this.p?.id) { this.p = null; this.me.to = 0; } } cancel() { this.p = null; this.me.to = 0; }
  move(p) { const q = this.p; if (!q || q.id !== p.id) return; const R = 62; let d = p.x - q.x; if (Math.abs(d) > R) { q.x = p.x - Math.sign(d) * R; d = Math.sign(d) * R; } this.me.to = d / R; }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0 }[e.key]; if (d !== undefined) this.me.to = d; }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [] }; G.l.push(d); if (G.l.length > 14) G.l.shift(); return; } if (d?.h && g.plays) this.me.kick(d.h);
    if (d?.p !== undefined) { this.place[d.p] = d.n; const mine = d.p === g.id; g.fx.text(g.W / 2, g.area.y + g.area.h * (mine ? .34 : .16), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est en bas', { size: mine ? 46 : 20, color: COL[SLOT[d.p]] }); if (mine) { chord(3, 6, 1); g.buzz('heavy'); } }
  }
  ghost(id, now) { const l = this.gh[id]?.l; if (!l?.length) return null; const t = now - 150; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.6); if (Math.hypot(b[1] - a[1], b[3] - a[3]) > 9) return b; return [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k), a[4] + turn(a[4], b[4]) * k, lerp(a[5], b[5], k), b[6]]; } return l[0]; }
  splash(x, y, z, n, col, k = 1) { for (let i = 0; i < n && this.bits.length < 110; i++) this.bits.push({ x, y, z, vx: (Math.random() - .5) * 7 * k, vy: 2 + Math.random() * 6 * k, vz: (Math.random() - .5) * 7 * k, col, t: 0, s: .09 + Math.random() * .13 }); }
  events() {
    const g = this.g, m = this.me, wet = this.water; for (const e of m.ev) {
      if (e === 'elan') { g.sfx('swish', { vol: .7, rate: 1.4 }); g.buzz('click'); } else if (e === 'saute') { g.sfx('swish', { vol: .7, rate: .8 }); g.buzz('click'); } else if (e === 'pose') { g.sfx('splash', { vol: .7, rate: 1.1 }); g.buzz('heavy'); g.fx.shake(8); this.splash(m.x, m.y + .4, m.z, 16, wet); if (m.gain > 45) { chord(2, 5, .8); g.fx.text(g.W / 2, g.area.y + g.area.h * .28, 'Raccourci', { size: 34, color: COL[5] }); } }
      else if (e === 'plouf') { g.sfx('lose', { vol: .5, rate: 1.3 }); g.buzz('fall'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Raté', { size: 40 }); } else if (e === 'repart') { g.sfx('join', { vol: .6 }); this.cam = null; } else if (e === 'choc') { g.sfx('hit', { vol: .6 }); g.buzz('heavy'); g.fx.shake(7); }
      else if (e === 'fin') { g.sfx('splash'); g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); this.splash(m.x, m.y + .5, m.z, 40, wet, 1.6); } else if (e[0] === 'canard') { g.sfx('bad', { vol: .5, rate: 1.7 }); g.buzz('heavy'); g.fx.shake(6); e[1].hit = performance.now(); this.splash(m.x, m.y + .5, m.z, 10, DUCK); }
    } m.ev.length = 0;
  }
  /** On se bouscule : le plus rapide pousse, l'autre part vers le bord. */
  shove(now) { const g = this.g, m = this.me; if (m.air || m.wet || m.done || now < this.bump) return; for (const id of g.foes()) { const q = this.ghost(id, g.now()); if (!q || q[6] || Math.hypot(q[1] - m.x, q[2] - m.y, q[3] - m.z) > 1.45) continue; const h = this.K.h[m.s | 0], side = -(q[1] - m.x) * Math.sin(h) + (q[3] - m.z) * Math.cos(h) >= 0 ? 1 : -1; this.bump = now + 700; m.phi = clamp(m.phi - side * .3, -1.1, 1.1); g.to(id, { h: side }); g.sfx('hit', { vol: .7 }); g.buzz('click'); return; } }
  draw(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, sc = this.sc, { W: gw, H } = g, now = performance.now(), dark = T.dark; if (!g.demo) fine.feel(dt); this.water = dark ? [.45, .68, .78] : [.62, .82, .9];
    if (t > 0 && g.live() && g.plays) { if (this.rob) m.to = think(m, .95, this.rob); const lead = Math.max(0, ...Object.values(this.gh).map(G => G.l.at(-1)?.[5] ?? 0)); m.pull = 1 + clamp((lead - m.at) / 160, 0, 1) * .16; m.to_(t); this.events(); if (!this.rob) this.shove(now); if (now - this.said > 80) { this.said = now; if (!m.done) g.score(Math.floor(m.at / N * 1000)); g.cast(pack(m, g.now())); } }
    let w = m; if (!g.plays || m.done && t > m.done + 1.8) { const id = g.foes().filter(i => this.gh[i]?.l.at(-1)?.[6] !== 3).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0]; const q = id !== undefined && this.ghost(id, g.now()); if (q) w = { x: q[1], y: q[2], z: q[3], dir: q[4], s: q[5], air: q[6] === 1, id }; }
    const C = this.cam ??= { x: w.x, y: w.y, z: w.z, h: w.dir, d: 0 }, e = Math.min(1, dt * 14); C.x += (w.x - C.x) * e; C.z += (w.z - C.z) * e; if (!(w === m && m.wet)) C.y += (w.y - C.y) * Math.min(1, dt * 9); C.h += turn(C.h, w.air || w !== m ? w.dir : K.h[Math.min(N, (m.s + 5) | 0)] + m.phi * .3) * Math.min(1, dt * 5); C.d = lerp(C.d, w.air ? 1 : 0, Math.min(1, dt * 3)); if (w.y - C.y < -6 && !(w === m && m.wet)) C.y = w.y + 6;
    const ch = Math.cos(C.h), sh = Math.sin(C.h), tall = gw / H < 1; sc.view(0, 2.1 - LOW, -4.2, (tall ? 14.5 : 11.5) + C.d * 5, .44 + C.d * .2, gw, H, tall ? 1.12 : .9); sc.far = 105; sc.span = 20; sc.at = [0, -LOW, -9]; sc.clear();
    const X = (x, z) => -(x - C.x) * sh + (z - C.z) * ch, Z = (x, z) => -((x - C.x) * ch + (z - C.z) * sh), Y = y => y - C.y + 1.2 - LOW, white = dark ? [.82, .86, .9] : PURE;
    const bg = rgb(T.bg), pale = (c, k) => [lerp(c[0], bg[0], k), lerp(c[1], bg[1], k), lerp(c[2], bg[2], k)];
    // La piste : le fond et deux flancs par morceau, plus grossière au loin
    const piece = (i, n) => {
      const j = Math.min(N, i + n), x = (K.x[i] + K.x[j]) / 2, z = (K.z[i] + K.z[j]) / 2, px = X(x, z), pz = Z(x, z); if (pz > 14 || pz < -120 || Math.abs(px) > 74) return; const y = Y((K.y[i] + K.y[j]) / 2), a = K.h[(i + j) >> 1] - C.h, fog = clamp((-y - LOW - 3) / 48, 0, .72), base = tint(PAL[TONE[Math.floor(i / 90) % 6]], dark ? -.05 : .16), col = pale(base, fog), alt = (i / n | 0) & 1 ? col : tint(col, .1), len = Math.hypot(K.x[j] - K.x[i], K.z[j] - K.z[i], K.y[j] - K.y[i]) + .12, p = Math.asin(clamp((K.y[j] - K.y[i]) / len, -1, 1)), q0 = [0, Math.sin(-a / 2), 0, Math.cos(-a / 2)], q = qmul(q0, [Math.sin(p / 2), 0, 0, Math.cos(p / 2)]), ca = Math.cos(a), sa = Math.sin(a);
      sc.put('box', px, y - .3, pz, 2.7, .26, len, pale(tint(this.water, dark ? -.25 : .1), fog), { q, b: 0 }); for (const s of [-1, 1]) { const o = s * 1.92; sc.put('box', px + ca * o, y - .13, pz + sa * o, 1.65, .24, len, alt, { q: qmul(q, [0, 0, Math.sin(s * .36), Math.cos(s * .36)]), b: 0 }); const r = s * 2.62; sc.put('box', px + ca * r, y + .68, pz + sa * r, .34, .26, len, pale(white, fog), { q, b: .04 }); }
    };
    const s0 = clamp(Math.round((w.s ?? 0) / 4) * 4, 0, N), Ylim = C.y - 62; for (let i = 0; i < N; i += 2) { const near = i >= s0 - 16 && i < s0 + 96; if (!near && i % 4) continue; if (K.y[i] < Ylim || K.y[i] > C.y + 26 || i < s0 - 130) continue; piece(i, near ? 2 : 4); }
    const spot = (s, o, lift = 0) => { const p = K.place(s, o); return [X(p.x, p.z), Y(p.y) + lift, Z(p.x, p.z), p.h - C.h]; }, vis = s => s > s0 - 8 && s < s0 + 150 || w.air;
    const flow = (Math.max(0, t) * 24) % 7; for (let s = s0 - s0 % 7 + flow - 7; s < s0 + 70; s += 7) { if (s < 0 || s > N - 2) continue; const [x, y, z, a] = spot(s, Math.sin(s * 1.7) * .8); sc.put('box', x, y - .03, z, .1, .03, 1.5, PURE, { yaw: -a, b: 0 }); }
    for (const p of K.pads) if (vis(p.s)) { const [x, y, z, a] = spot(p.s, p.o, .02); if (z > 10 || z < -90) continue; const k = (now / 90 | 0) % 3; for (let i = 0; i < 3; i++) for (const e of [-1, 1]) { const f = i * .62 - .6, r = e * .36; sc.put('box', x + Math.cos(a) * r + Math.sin(a) * f, y + .04 - f * .15, z + Math.sin(a) * r - Math.cos(a) * f, .34, .1, 1, tint(PAL[7], i === k ? .4 : 0), { yaw: -a + e * .75, b: .03, pat: 5 }); } }
    for (const p of K.ducks) if (vis(p.s) && !(p.hit && now - p.hit > 700)) { const u = p.hit ? (now - p.hit) / 700 : 0, [x, y, z, a] = spot(p.s, p.o, .1 + Math.sin(now / 260 + p.s) * .07 + Math.sin(u * 3) * 3); if (z > 10 || z < -90) continue; const b = -a + Math.PI + Math.sin(now / 500 + p.s) * .3 + u * 9, dx = -Math.sin(b), dz = -Math.cos(b); sc.put('ball', x, y, z, 1.15, .85, 1.3, DUCK, { yaw: b, b: 0 }); sc.put('ball', x + dx * .34, y + .55, z + dz * .34, .74, .74, .74, tint(DUCK, .12), { b: 0 }); sc.put('box', x + dx * .76, y + .72, z + dz * .76, .34, .14, .3, BEAK, { yaw: b, b: .05 }); for (const e of [-1, 1]) sc.put('ball', x + dx * .62 - dz * e * .2, y + .92, z + dz * .62 + dx * e * .2, .12, .16, .12, INK, { b: 0 }); }
    { const [x, y, z, a] = spot(N - 10, 0), ca = Math.cos(a), sa = Math.sin(a); if (z > -120 && z < 12) { for (const e of [-1, 1]) sc.put('box', x + ca * e * 3, y - .4, z + sa * e * 3, .4, 5.4, .4, PAL[3], { yaw: -a, b: .08 }); sc.put('box', x, y + 4.6, z, 6.6, 1, .4, PAL[3], { yaw: -a, b: .1 }); const p = K.get(N - 1); sc.put('cyl', X(p.x + Math.cos(p.h) * 9, p.z + Math.sin(p.h) * 9), Y(p.y) - 1.2, Z(p.x + Math.cos(p.h) * 9, p.z + Math.sin(p.h) * 9), 21, 1, 21, white, { b: .1 }); sc.put('cyl', X(p.x + Math.cos(p.h) * 9, p.z + Math.sin(p.h) * 9), Y(p.y) - .32, Z(p.x + Math.cos(p.h) * 9, p.z + Math.sin(p.h) * 9), 19.4, .16, 19.4, this.water, { b: .02 }); } }
    const tags = []; for (const id of g.others) { const q = this.ghost(id, g.now()); if (!q || q[6] === 2) continue; const x = X(q[1], q[3]), z = Z(q[1], q[3]), y = Y(q[2]); if (z > 12 || z < -100) continue; this.guy(x, y, z, q[4] - C.h, PAL[SLOT[id]], q[6] === 1, now + id * 300); if (z > -42 && z < 5) tags.push([id, x, y + 2.1, z]); }
    if (g.plays) { this.guy(X(m.x, m.z), Y(m.y), Z(m.x, m.z), m.dir - C.h + (m.wet ? now / 200 : 0), PAL[SLOT[g.id]], !!m.air || !!m.wet, now, clamp(m.phi, -.6, .6)); if (!m.wet && !m.air && (m.hot > 0 || m.v > 21)) this.splash(m.x - Math.cos(m.dir), m.y + .3, m.z - Math.sin(m.dir), 1, this.water, .6); if (m.air) { const u = K.under(m.x, m.z, m.y, m.air.from + 6, 3.4); if (u) sc.put('cyl', X(m.x, m.z), Y(u.y) + .3, Z(m.x, m.z), 2, .05, 2, PAL[SLOT[g.id]], { b: .01, a: .6 }); } }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t > .8) return false; const s = b.s * (1 - b.t); sc.put('ball', X(b.x, b.z), Y(b.y), Z(b.x, b.z), s * 1.6, s * 1.6, s * 1.6, b.col, { b: 0 }); return true; });
    if (!sc.render(c, this.q ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', gw / 2, H / 2, 18, T.ink, { max: gw - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), gr = c.createLinearGradient(0, y, 0, y + 26); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, gw + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, gw + 40, 26);
    for (const [id, x, h, z] of tags) { const p = sc.spot(x, h, z); if (p.y < A.y) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), p.x, p.y); text(c, g.name(id), p.x, p.y, 13, g.color(id), { w: 700 }); }
    this.line(c); if (this.p && !m.air) { c.globalAlpha = .16; c.fillStyle = T.ink; c.beginPath(); c.arc(this.p.x, A.y + A.h * .86, 40, 0, 7); c.fill(); c.globalAlpha = .45; c.beginPath(); c.arc(this.p.x + m.to * 40, A.y + A.h * .86, 17, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (t > .2 && t < 4 && g.plays && !this.p) aide(c, 'Glisse pour diriger', gw / 2, A.y + A.h * .82);
  }
  /** Le bloc dans sa bouée. */
  guy(x, y, z, a, col, air, t, lean = 0) {
    const sc = this.sc, q = qmul([0, Math.sin(-a / 2), 0, Math.cos(-a / 2)], qmul([0, 0, Math.sin(lean * .35), Math.cos(lean * .35)], [Math.sin(air ? .12 : -.07), 0, 0, Math.cos(air ? .12 : -.07)])), up = air ? 0 : Math.sin(t / 130) * .04, D = [Math.sin(a), -Math.cos(a)], S = [Math.cos(a), Math.sin(a)], at = (f, s) => [x + D[0] * f + S[0] * s, z + D[1] * f + S[1] * s];
    sc.put('cyl', x, y + up, z, 1.65, .46, 1.65, PURE, { q, b: .2 }); for (let i = 0; i < 4; i++) { const e = i * TAU / 4 + .78, p = at(Math.cos(e) * .68, Math.sin(e) * .68); sc.put('box', p[0], y + up - .01, p[1], .44, .5, .44, col, { q, b: .12 }); } sc.put('box', x, y + .3 + up, z, .86, .86, .86, col, { q, b: .15 });
    for (const e of [-.19, .19]) { let p = at(.34, e); sc.put('ball', p[0], y + .82 + up, p[1], .3, .36, .3, PURE, { b: 0 }); p = at(.45, e); sc.put('ball', p[0], y + .9 + up, p[1], .15, .21, .15, INK, { b: 0 }); } for (const e of [-1, 1]) { const p = at(air ? .1 : -.05, e * .56); sc.put('box', p[0], y + (air ? .95 : .5) + up, p[1], .2, air ? .55 : .24, .24, tint(col, -.15), { q, b: .06 }); }
  }
  /** Qui en est où, du haut en bas. */
  line(c) {
    const g = this.g, A = g.area, h = Math.min(180, A.h * .42), x = g.W - g.sr - 22, y0 = A.y + A.h - 16 - h; c.lineCap = 'round'; c.strokeStyle = T.panel; c.lineWidth = 16; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + h); c.stroke(); c.fillStyle = COL[3]; c.fillRect(x - 6, y0 + h - 1.5, 12, 3);
    for (const id of [...g.others, ...(g.plays ? [g.id] : [])]) { const me = id === g.id, s = me ? this.me.done ? N : this.me.at : this.gh[id]?.l.at(-1)?.[5]; if (s === undefined) continue; const v = y0 + h * clamp(s / N, 0, 1); c.fillStyle = T.bg; c.beginPath(); c.arc(x, v, me ? 8 : 6, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(x, v, me ? 6.5 : 4.5, 0, 7); c.fill(); }
  }
}
