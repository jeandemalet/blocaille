import { T, COL, SLOT, text, rrect } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q as Q, o as O, p as P } from '../core/art.js';
import { craft, hero } from '../core/ring.js';
import { chord } from '../core/audio.js';
import { PAL, fine, turn } from './arena.js';
import { aide } from './aide.js';

/* ---------- Les urgences ----------
 * Un lit à roulettes dans les couloirs d'un hôpital, un brancardier de chaque côté : un pouce chacun.
 * Les deux poussent, on file ; l'un lâche, on tourne de son côté. Le lit glisse, dérape sur le sol mouillé et cogne les murs. */
const N = 860, RUSH = N - 170, W = 3.5, SECS = 100, TAU = Math.PI * 2, PUSH = 16, DRAG = 1, BEND = 9, frac = v => v - Math.floor(v);
export class Ward {
  constructor(seed) {
    const r = rng(mix(seed, 25110)), x = this.x = new Float32Array(N + 1), z = this.z = new Float32Array(N + 1), h = this.h = new Float32Array(N + 1); let at = 0, dir = 0, bag = []; this.lines = [];
    const go = (len, f) => { for (let i = 0; i < len && at < N; i++, at++) { h[at] = f(i / len); x[at + 1] = x[at] + Math.cos(h[at]); z[at + 1] = z[at] + Math.sin(h[at]); } }, arc = q => { const from = dir * Math.PI / 2, len = Math.round(BEND * Math.PI / 2); go(len, u => from + q * Math.PI / 2 * u); dir += q; };
    // Des couloirs droits de longueur tirée au sort, joints par des coudes : on ne revient jamais en arrière, donc rien ne se croise
    while (at < N) { const a = at, len = at ? 16 + r.int(24) : 30, last = N - at < 75; go(last ? N - at : len, () => dir * Math.PI / 2); this.lines.push({ a, b: at, len: at - a }); if (at < N) arc(dir ? -dir : r() < .5 ? 1 : -1); } h[N] = h[N - 1];
    this.carts = []; this.wet = []; this.walls = []; this.gates = []; this.pads = []; this.pills = []; this.folk = []; const add = (l, s, o, more) => l.push({ s, o, ...this.place(s, o), ...more });
    this.lines.forEach((l, i) => {
      if (!i) { for (let j = 0; j < 3; j++) add(this.pills, l.a + 18 + j * 3, 0); return; } if (l.b >= N) return this.sprint(l, r, add); if (!bag.length) bag = r.shuffle(['cloison', 'chariots', 'mouille', 'sas', 'visiteurs', 'chariots', 'melange', 'cloison']); let k = bag.pop(); const a = l.a + 3, b = l.b - 3, n = b - a;
      if (k === 'cloison' && n < 17) { bag.unshift(k); k = 'chariots'; }
      if (k === 'cloison') { const g = r() < .5 ? -1 : 1, A = a + 2, B = b - 2; this.walls.push({ a: A, b: B, g }); add(this.pads, A + 3, g * W / 2); for (let s = A + 5; s < B; s += 2.6) add(this.pills, s, g * W / 2 + r.range(-.5, .5)); add(this.carts, lerp(A, B, .72), g * (r() < .5 ? .9 : 2.6), { k: r.int(3) }); if (r() < .5) this.wet.push({ a: A + 2, b: B - 2, side: -g }); }
      else if (k === 'chariots') { let o = r() < .5 ? -1 : 1; for (let s = a + 2; s < b; s += r.range(5.5, 8)) { add(this.carts, s, o * r.range(.6, 2.4), { k: r.int(3) }); if (r() < .6) add(this.pills, s + 1.5, -o * 1.6); o = -o; } }
      else if (k === 'mouille') { this.wet.push({ a: a + 1, b, side: 0 }); for (let j = 0; j < 4; j++) add(this.pills, a + 4 + j * 2.4, Math.sin(j * 1.3 + i) * 1.7); }
      else if (k === 'sas') { this.gates.push({ s: a + n * .6, T: r.range(2.6, 3.6), ph: r() }); if (r() < .6) add(this.pads, a + n * .2, r.range(-1.6, 1.6)); }
      else if (k === 'visiteurs') { for (let s = a + 3; s < b; s += r.range(6, 9)) this.folk.push({ s, T: r.range(2.6, 4.2), ph: r(), c: 1 + r.int(7) }); for (let j = 0; j < 3; j++) add(this.pills, a + 5 + j * 3, r.range(-2, 2)); }
      else { this.gates.push({ s: b - 2, T: r.range(2.8, 3.6), ph: r() }); this.wet.push({ a, b: a + n * .55, side: 0 }); add(this.carts, a + n * .35, r.range(-2, 2), { k: r.int(3) }); add(this.pads, a + 2, r.range(-1.5, 1.5)); }
    }); this.pills.forEach((p, i) => { p.i = i; });
  }
  /** Le dernier couloir : des élans, des chariots, et la porte du bloc au bout. */
  sprint(l, r, add) { for (let s = l.a + 5; s < N - 16; s += r.range(9, 13)) add(this.pads, s, r.range(-1.8, 1.8)); for (let s = l.a + 14; s < N - 20; s += r.range(11, 16)) add(this.carts, s, r.range(-2.3, 2.3), { k: r.int(3) }); }
  place(s, o = 0) { s = clamp(s, 0, N - .001); const i = s | 0, u = s - i, h = this.h[i]; return { x: lerp(this.x[i], this.x[i + 1], u) - Math.sin(h) * o, z: lerp(this.z[i], this.z[i + 1], u) + Math.cos(h) * o, h }; }
  near(x, z, s) { let b = s | 0, q = 1e9; for (let i = Math.max(0, (s | 0) - 6), e = Math.min(N, (s | 0) + 8); i <= e; i++) { const d = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2; if (d < q) { q = d; b = i; } } const h = this.h[Math.min(b, N - 1)], X = x - this.x[b], Z = z - this.z[b]; return { s: clamp(b + X * Math.cos(h) + Z * Math.sin(h), 0, N), o: -X * Math.sin(h) + Z * Math.cos(h), h }; }
  /** Ouverture d'un sas, de 0 à 1 : grand ouvert, il prévient, se ferme, puis rouvre. */
  open(g, t) { const u = frac(t / g.T + g.ph); return u < .58 ? 1 : u < .66 ? 1 - (u - .58) / .08 : u < .88 ? 0 : (u - .88) / .12; }
  shy(g, t) { const u = frac(t / g.T + g.ph); return u > .42 && u < .66; }
  slick(s, o) { return this.wet.some(w => s > w.a && s < w.b && (!w.side || o * w.side > 0)); }
  walk(f, t) { return Math.sin((t / f.T + f.ph) * TAU) * 2.7; }
}
/** Un lit : mêmes règles pour les pouces et pour les robots. */
export class Bed {
  constructor(K, o = 0) { const p = K.place(5, o); Object.assign(this, { K, t: 0, x: p.x, z: p.z, dir: p.h, vx: 0, vz: 0, w: 0, s: 5, o, L: false, R: false, hot: 0, n: 0, hop: 0, vy: 0, done: 0, ev: [], got: new Set(), gone: new Map(), pull: 1, rush: false, slip: 0 }); }
  get v() { return this.vx * Math.cos(this.dir) + this.vz * Math.sin(this.dir); }
  to(t) { while (this.t < t - 1e-6) this.step(Math.min(t - this.t, 1 / 60)); }
  /** Un choc : le malade saute sur son matelas. */
  bump(k, why) { this.vy = Math.max(this.vy, 2.5 + k * .35); this.ev.push([why, k]); }
  step(dt) {
    this.t += dt; const K = this.K, wasS = this.s; this.hot = Math.max(0, this.hot - dt); this.hop = Math.max(0, this.hop + this.vy * dt); this.vy = this.hop > 0 ? this.vy - 22 * dt : 0;
    if (this.done) { this.vx *= 1 - dt * 1.6; this.vz *= 1 - dt * 1.6; this.x += this.vx * dt; this.z += this.vz * dt; return; }
    const both = this.L && this.R, k = (this.L ? .5 : 0) + (this.R ? .5 : 0), q = K.near(this.x, this.z, this.s), wet = K.slick(q.s, q.o), last = this.s > RUSH; if (last && !this.rush) { this.rush = true; this.ev.push(['ligne']); }
    const spin = this.L === this.R ? 0 : this.L ? 2.5 : -2.5; this.w += (spin - this.w) * Math.min(1, dt * (wet ? 5 : 8)); this.dir += this.w * dt; if (both) { const a = turn(this.dir, q.h); if (Math.abs(a) < 1.2) this.dir += clamp(a, -.6, .6) * 1.1 * dt; }
    const c = Math.cos(this.dir), n = Math.sin(this.dir); let f = this.vx * c + this.vz * n, l = -this.vx * n + this.vz * c; f += (PUSH * k * (this.hot > 0 ? 1.6 : 1) * (last ? 1.3 : 1) * this.pull - f * DRAG * (k ? 1 : 2.6)) * dt; l *= Math.exp(-(wet ? .7 : 4.2) * dt); this.slip = Math.abs(l); this.vx = f * c - l * n; this.vz = f * n + l * c; this.x += this.vx * dt; this.z += this.vz * dt; this.hit(K.near(this.x, this.z, this.s), wasS);
    for (const p of K.pads) if (Math.abs(p.s - this.s) < 2 && !this.got.has(p) && (p.x - this.x) ** 2 + (p.z - this.z) ** 2 < 2.2) { this.got.add(p); this.hot = Math.max(this.hot, .9); this.vx += c * 5; this.vz += n * 5; this.ev.push(['elan']); }
    for (const p of K.pills) if (Math.abs(p.s - this.s) < 2 && !this.got.has(p) && (p.x - this.x) ** 2 + (p.z - this.z) ** 2 < 1.7) { this.got.add(p); this.n++; this.ev.push(['pilule', this.n]); if (this.n >= 6) { this.n = 0; this.hot = 2.4; this.ev.push(['turbo']); } }
    if (this.s >= N - 6) { this.done = this.t; this.ev.push(['fin']); }
  }
  /** Tout ce qui arrête un lit : murs, cloisons, sas, chariots, visiteurs. */
  hit(q, was) {
    const K = this.K, a = turn(q.h, this.dir), ext = .62 * Math.abs(Math.cos(a)) + 1.25 * Math.abs(Math.sin(a)), c = Math.cos(q.h), n = Math.sin(q.h); let { s, o } = q, vs = this.vx * c + this.vz * n, vo = -this.vx * n + this.vz * c, moved = false; const side = (lim, way) => { const e = vo * way; o = lim; moved = true; if (e > 0) { vo *= -.4; vs *= 1 - Math.min(.5, e * .055); this.dir += turn(this.dir, q.h) * Math.min(.5, e * .08 + .06); if (e > 2.6) this.bump(e, 'mur'); } };
    if (o > W - ext) side(W - ext, 1); else if (o < ext - W) side(ext - W, -1);
    for (const w of K.walls) { if (s + 1.2 < w.a || s - 1.2 > w.b) continue; const g = o < 0 ? -1 : 1; if (Math.abs(o) >= ext + .16) continue; if (was + 1.2 < w.a + .5 && s + 1.2 >= w.a && Math.abs(o) < .7) { s = w.a - 1.25; this.bump(vs, 'choc'); vs = -Math.max(3, Math.abs(vs) * .35); vo = g * 3.4; this.dir += g * .45; moved = true; } else if (s + .5 > w.a && s - .5 < w.b) side(g * (ext + .17), -g); }
    for (const g of K.gates) if (was + 1.25 < g.s && s + 1.25 >= g.s) { const u = K.open(g, this.t); if (Math.abs(o) + ext > W * u + .15) { s = g.s - 1.3; this.bump(vs, 'choc'); vs = -Math.max(2.5, Math.abs(vs) * .3); moved = true; } else this.ev.push(['porte']); }
    if (moved) { const p = K.place(s, o); if (Math.abs(s - q.s) > .02 || Math.abs(o - q.o) > .001) { this.x += (s - q.s) * c - (o - q.o) * n; this.z += (s - q.s) * n + (o - q.o) * c; } void p; this.vx = vs * c - vo * n; this.vz = vs * n + vo * c; } this.s = s; this.o = o;
    const C = Math.cos(this.dir), S = Math.sin(this.dir), near = (X, Z, R) => { for (const e of [-.7, .7]) if ((this.x + C * e - X) ** 2 + (this.z + S * e - Z) ** 2 < R * R) return true; return false; };
    for (const e of K.carts) if (Math.abs(e.s - s) < 3 && !this.gone.has(e) && near(e.x, e.z, 1.25)) { const f = Math.hypot(this.vx, this.vz); this.gone.set(e, { t: this.t, vx: this.vx * 1.3, vz: this.vz * 1.3 }); this.vx *= .5; this.vz *= .5; this.bump(f, 'chariot'); }
    for (const e of K.folk) if (Math.abs(e.s - s) < 3 && !this.gone.has(e)) { const p = K.place(e.s, K.walk(e, this.t)); if (near(p.x, p.z, 1.1)) { const f = Math.hypot(this.vx, this.vz); this.gone.set(e, { t: this.t, x: p.x, z: p.z, vx: this.vx, vz: this.vz }); this.vx *= .4; this.vz *= .4; this.bump(f, 'visiteur'); } }
  }
  shove(X, Z) { if (this.done) return; this.vx += X; this.vz += Z; this.bump(4, 'lit'); }
}
/** Un robot : il regarde plus loin quand il va vite, contourne ce qui gêne, et lâche du côté où il veut tourner. */
export function think(m, lv, r, st) {
  const K = m.K, v = Math.max(3, m.v), s = m.s; if (m.t < (st.at ?? 0)) return; st.at = m.t + lerp(.13, .04, lv) + r() * .04; let o = st.o ?? 0, slow = false; o *= .9;
  for (const w of K.walls) if (w.a - 16 < s && w.b > s) { st.w ??= new Map(); if (!st.w.has(w)) st.w.set(w, r() < .3 + lv * .5 ? w.g : -w.g); o = st.w.get(w) * W * .5; }
  for (const e of K.carts) if (e.s > s + .5 && e.s < s + 5 + v * .75 && !m.gone.has(e) && r() < .55 + lv * .5) { const wall = K.walls.some(w => e.s > w.a && e.s < w.b); if (wall) { if (Math.sign(e.o) === Math.sign(o)) o = Math.sign(e.o) * (Math.abs(e.o) < 1.75 ? 2.7 : .85); } else if (Math.abs(e.o - m.o) < 2.1 || Math.abs(e.o - o) < 2) o = e.o > 0 ? e.o - 2.4 : e.o + 2.4; break; }
  for (const e of K.folk) if (e.s > s + .5 && e.s < s + 4 + v * .6 && !m.gone.has(e) && r() < .4 + lv * .6) { const q = K.walk(e, m.t + (e.s - s) / v); if (Math.abs(q - o) < 2.1) o = q > 0 ? q - 2.5 : q + 2.5; }
  for (const g of K.gates) { const d = g.s - s - 1.3; if (d > 0 && d < 3 + v * v / 9 && K.open(g, m.t + d / v) < .95 && r() < .3 + lv) slow = d < 1.5 + v * v / 13; }
  st.o = clamp(o, -2.6, 2.6); const p = K.place(s + 3.5 + v * .38, st.o), e = turn(m.dir, Math.atan2(p.z - m.z, p.x - m.x)) - m.w * lerp(.1, .2, lv) + (r() - .5) * (1 - lv) * .5, y = lerp(.2, .07, lv); m.L = !slow && e > -y; m.R = !slow && e < y;
}
const f2 = v => Math.round(v * 100) / 100, pack = (m, t) => [Math.round(t), f2(m.x), f2(m.z), f2(m.dir), Math.round(m.s * 10) / 10, m.done ? 3 : (m.L ? 1 : 0) + (m.R ? 2 : 0) && (m.L && m.R ? 4 : m.L ? 1 : 2), f2(m.hop)], tow = (lead, s) => 1 + clamp((lead - s - 14) / 120, 0, 1) * .14;
const row = (g, id) => { const i = g.ids.indexOf(id); return { i, o: ((i % 3) - (Math.min(3, g.ids.length) - 1) / 2) * 2.1 }; };
export const urgences = {
  id: 'urgences', name: 'Les urgences', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Appuie des deux pouces pour pousser le lit. Lâche d\'un côté pour tourner de ce côté.',
  how: 'Chaque moitié de l\'écran est un brancardier. Les deux poussent : le lit file droit. Un seul pousse : il tourne vers l\'autre. Les deux lâchent : il freine. Le sol mouillé glisse, les sas se ferment, et un couloir coupé en deux a toujours un côté rapide mais encombré. Six gélules donnent un turbo. Cogne les autres lits pour les envoyer au mur.',
  art: Q(2, 9, 20, 'G', 1.5).replace(/height="[^"]*"/, 'height="4"') + P('M10 5.500H21C21.600 5.500 22 5.900 22 6.500V10H10Z', 'R') + Q(3.5, 4.6, 5, 'Y', 1.3) + P('M2 4H3.300V17H2ZM20.700 8H22V17H20.700Z', 'K') + O(4, 19, 2.3, 'K') + O(20, 19, 2.3, 'K'),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f && !fin.has(id)) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 14000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Rush(g),
  bot(b) {
    const m = new Bed(new Ward(b.seed), row(b, b.id).o), st = {}, gh = {}; let said = 0, end = false; return {
      on(f, d) { if (Array.isArray(d)) gh[f] = d; else if (d?.h) m.shove(d.h[0], d.h[1]); },
      tick(t) { if (t <= 0 || !b.live()) return; m.pull = tow(Math.max(0, ...Object.values(gh).map(q => q[4])), m.s) * lerp(.8, 1.03, b.level); while (m.t < t - 1e-6) { think(m, b.level, b.rng, st); m.step(Math.min(t - m.t, 1 / 60)); } if (!end && m.done) { end = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } m.ev.length = 0; if (t - said > .09) { said = t; if (!end) b.score(Math.floor(m.s / N * 1000)); b.cast(pack(m, b.now())); } },
    };
  },
};
urgences.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; v = new Rush({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 21, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.rob = rng(3); } if (t - was > .3) v.cam = null; was = t; v.q_ = c.getTransform().a; v.draw(c, .033, t + 2); }]; })();

const PURE = [1, 1, 1], INK = [.09, .095, .115], STEEL = rgb('#B9C1CC'), SKIN = [6, 5, 3, 7, 2, 1], SEA = rgb('#8CC6D8');
class Rush {
  constructor(g) { this.g = g; this.K = new Ward(g.seed); this.me = new Bed(this.K, row(g, g.id).o); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.gh = {}; this.bits = []; this.said = 0; this.cam = null; this.bang = 0; this.hold = new Map(); this.st = {}; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0, m = this.me; m.t = t; m.s = n >= 1000 ? N - 6 : clamp(n / 1000 * N, 5, N - 9); const p = this.K.place(m.s); m.x = p.x; m.z = p.z; m.dir = p.h; if (n >= 1000) m.done = t; } }
  close() { this.sc.close(); }
  feet() { const l = [...this.hold.values()]; this.me.L = l.includes(-1); this.me.R = l.includes(1); if (this.me.L && this.me.R) this.used = true; }
  down(p) { this.hold.set(p.id ?? 0, p.x < this.g.W / 2 ? -1 : 1); this.feet(); } up(p) { this.hold.delete(p?.id ?? 0); this.feet(); } cancel() { this.hold.clear(); this.feet(); }
  key(e) { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && !e.repeat) { const k = 'k' + d; if (this.hold.has(k)) this.hold.delete(k); else this.hold.set(k, d); this.feet(); } }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [] }; G.l.push(d); if (G.l.length > 14) G.l.shift(); return; } if (d?.h && g.plays) this.me.shove(d.h[0], d.h[1]);
    if (d?.p !== undefined) { const mine = d.p === g.id; g.fx.text(g.W / 2, g.area.y + g.area.h * (mine ? .34 : .16), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est arrivé', { size: mine ? 46 : 20, color: COL[SLOT[d.p]] }); if (mine) { chord(3, 6, 1); g.buzz('heavy'); } }
  }
  ghost(id, now) { const l = this.gh[id]?.l; if (!l?.length) return null; const t = now - 150; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.5); if (Math.hypot(b[1] - a[1], b[2] - a[2]) > 7) return b; return [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), a[3] + turn(a[3], b[3]) * k, lerp(a[4], b[4], k), b[5], lerp(a[6], b[6], Math.min(1, k))]; } return l[0]; }
  splash(x, y, z, n, col, k = 1) { for (let i = 0; i < n && this.bits.length < 110; i++) this.bits.push({ x, y, z, vx: (Math.random() - .5) * 7 * k, vy: 2 + Math.random() * 6 * k, vz: (Math.random() - .5) * 7 * k, col, t: 0, s: .1 + Math.random() * .15 }); }
  events() {
    const g = this.g, m = this.me, A = g.area; for (const [e, k] of m.ev) {
      if (e === 'mur') { g.sfx('hit', { vol: clamp(k * .07, .2, .7), rate: .8 }); g.buzz(k > 5 ? 'heavy' : 'click'); g.fx.shake(Math.min(9, k)); this.splash(m.x, .8, m.z, 4, STEEL, .7); }
      else if (e === 'choc') { g.sfx('crash', { vol: .6 }); g.buzz('fall'); g.fx.shake(12); this.splash(m.x, 1, m.z, 8, PURE); }
      else if (e === 'chariot') { g.sfx('crash', { vol: .55, rate: 1.3 }); g.buzz('heavy'); g.fx.shake(8); this.splash(m.x, 1.3, m.z, 12, PURE, 1.2); }
      else if (e === 'visiteur') { g.sfx('bad', { vol: .4, rate: 1.5 }); g.sfx('hit', { vol: .5 }); g.buzz('heavy'); g.fx.shake(7); g.fx.text(g.W / 2, A.y + A.h * .3, 'Pardon', { size: 26 }); }
      else if (e === 'lit') { g.sfx('hit', { vol: .7 }); g.buzz('heavy'); g.fx.shake(8); } else if (e === 'porte') g.sfx('swish', { vol: .35, rate: .8 });
      else if (e === 'elan') { g.sfx('swish', { vol: .7, rate: 1.4 }); g.buzz('click'); } else if (e === 'pilule') { g.note(2 + k * 2, { vol: .5 }); g.buzz('tick'); } else if (e === 'turbo') { chord(2, 5, .8); g.buzz('twice'); g.fx.text(g.W / 2, A.y + A.h * .28, 'Turbo', { size: 34, color: COL[7] }); }
      else if (e === 'ligne') { chord(3, 4, .8); g.sfx('go', { vol: .5 }); g.buzz('twice'); g.fx.text(g.W / 2, A.y + A.h * .2, 'Dernière ligne', { size: 30, color: COL[7] }); }
      else if (e === 'fin') { g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); for (const c of [1, 3, 5]) this.splash(m.x, 1.5, m.z, 14, PAL[c], 1.6); }
    } m.ev.length = 0;
  }
  /** Deux lits se cognent : chacun part de son côté. */
  clash(now) { const g = this.g, m = this.me; if (m.done || now < this.bang || g.t() < 2) return; for (const id of g.foes()) { const q = this.ghost(id, g.now()); if (!q || q[5] === 3) continue; const X = q[1] - m.x, Z = q[2] - m.z, d = Math.hypot(X, Z) || 1; if (d > 1.75) continue; const k = 3 + Math.min(4, Math.hypot(m.vx, m.vz) * .25); this.bang = now + 700; g.to(id, { h: [f2(X / d * k), f2(Z / d * k)] }); m.shove(-X / d * 3, -Z / d * 3); return; } }
  draw(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, sc = this.sc, { W: gw, H } = g, now = performance.now(), dark = T.dark; if (!g.demo) fine.feel(dt);
    if (t > 0 && g.live() && g.plays) { m.pull = tow(Math.max(0, ...Object.values(this.gh).map(G => G.l.at(-1)?.[4] ?? 0)), m.s); if (this.rob || this.pilot) while (m.t < t - 1e-6) { think(m, .92, this.rob ?? g.rng, this.st); m.step(Math.min(t - m.t, 1 / 60)); } else m.to(t); this.events(); if (!g.demo) this.clash(now); if (now - this.said > 80) { this.said = now; if (!m.done) g.score(Math.floor(m.s / N * 1000)); g.cast(pack(m, g.now())); } } else if (t > m.t && !g.plays) m.t = t;
    let w = m; if (!g.plays || m.done && t > m.done + 1.8) { const id = g.foes().filter(i => this.gh[i]?.l.at(-1)?.[5] !== 3).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = id !== undefined && this.ghost(id, g.now()); if (q) w = { x: q[1], z: q[2], dir: q[3], s: q[4] }; }
    const road = K.h[clamp((w.s + 7) | 0, 0, N - 1)], C = this.cam ??= { x: w.x, z: w.z, h: K.h[w.s | 0] }, e = Math.min(1, dt * 12); C.x += (w.x - C.x) * e; C.z += (w.z - C.z) * e; C.h += turn(C.h, road + turn(road, w.dir) * .3) * Math.min(1, dt * 3.4);
    const ch = Math.cos(C.h), sh = Math.sin(C.h), tall = gw / H < 1; sc.view(0, .4, g.demo ? -3 : tall ? -6 : -4.4, g.demo ? 15 : tall ? 20.5 : 17, tall ? .84 : .74, gw, H, tall ? 1 : .88); sc.far = 88; sc.span = 22; sc.at = [0, 0, -8]; sc.clear();
    const X = (x, z) => -(x - C.x) * sh + (z - C.z) * ch, Z = (x, z) => -((x - C.x) * ch + (z - C.z) * sh), far = rgb(T.bg), fade = (col, z) => { const k = clamp((-z - 34) / 34, 0, .9); return k ? col.map((v, i) => lerp(v, far[i], k)) : col; }, vis = (x, z, r = 0) => z < 9 + r && z > -66 - r && Math.abs(x) < 26 + r;
    const floor = rgb(dark ? '#3A414D' : '#F4F6F9'), alt = tint(floor, dark ? .06 : -.045), wall = rgb(dark ? '#58616F' : '#DCE2EA'), clock = Math.max(0, m.t), put = (k, x, y, z, a, b, d, col, o) => sc.put(k, x, y, z, a, b, d, fade(col, z), o), s0 = Math.max(0, Math.floor((w.s - 16) / 2) * 2), s1 = Math.min(N, w.s + 76);
    // Le couloir : un carrelage, un trait de couleur à suivre, des murs bas et des portes
    for (let i = s0, j; i < s1; i = j) {
      j = Math.min(N, i + (K.h[Math.min(N - 1, i + 2)] !== K.h[i] || i & 1 ? 1 : 2)); const one = j - i < 2, wx = (K.x[i] + K.x[j]) / 2, wz = (K.z[i] + K.z[j]) / 2, x = X(wx, wz), z = Z(wx, wz); if (!vis(x, z, 5)) continue; const a = Math.atan2(K.z[j] - K.z[i], K.x[j] - K.x[i]) - C.h, yaw = -a, ca = Math.cos(a), sa = Math.sin(a), bent = Math.abs(K.h[Math.min(N - 1, j)] - K.h[i]) > .01, zone = PAL[SKIN[Math.floor(i / 86) % 6]], hot = i >= RUSH, tile = (i >> 1) & 1;
      put('box', x, -.4, z, W * 2 + .1, .4, one ? bent ? 1.85 : 1.02 : 2.02, hot ? tint(PAL[7], (dark ? -.45 : .6) + (tile ? .06 : 0)) : tile ? floor : alt, { yaw, b: 0 }); put('box', x, .004, z, .26, .012, one ? 1.05 : 2.02, hot ? PAL[7] : zone, { yaw, b: 0 });
      for (const q of [-1, 1]) { const o = q * (W + .22), X1 = x + ca * o, Z1 = z + sa * o, L = bent ? 1.03 + q * -Math.sign(K.h[Math.min(N - 1, j)] - K.h[i]) * .42 : one ? 1.3 : 2.02; put('box', X1, -.4, Z1, .44, 1.75, L, wall, { yaw, b: .04 }); put('box', X1, .62, Z1, .5, .26, L, zone, { yaw, b: .03 }); if (!bent && i % 14 === (q > 0 ? 4 : 10)) { const D = q * (W + .52), dx = x + ca * D, dz = z + sa * D; put('box', dx, -.4, dz, .5, 3, 1.7, tint(zone, dark ? -.2 : .25), { yaw, b: .06 }); put('box', x + ca * q * (W + .25), 1.45, z + sa * q * (W + .25), .06, .5, .6, dark ? [.75, .8, .85] : PURE, { yaw, b: .02 }); } }
    }
    const seen = q => q.s > s0 && q.s < s1;
    for (const q of K.wet) for (let s = Math.max(q.a, s0); s < Math.min(q.b, s1); s += 2) { const p = K.place(s + 1, q.side * W / 2), x = X(p.x, p.z), z = Z(p.x, p.z), a = p.h - C.h; if (!vis(x, z)) continue; put('box', x, .012, z, (q.side ? W : W * 2) - .5, .014, 2.01, dark ? tint(SEA, -.45) : SEA, { yaw: -a, b: 0 }); const u = Math.sin(now / 500 + s * 2.3); put('box', x + u * 1.2, .03, z, .9, .01, .1, PURE, { yaw: -a, b: 0, a: .8 }); if (s === Math.max(q.a, s0) && q.a >= s0) for (const e of [-1, 1]) put('box', x + Math.cos(a) * (q.side ? 1.3 : 2.9), .02, z + Math.sin(a) * (q.side ? 1.3 : 2.9) + e * .17, .62, 1, .1, PAL[3], { q: [Math.sin(-e * .16) * 1, 0, 0, Math.cos(.16)], b: .04 }); }
    for (const q of K.walls) for (let s = q.a; s < q.b; s += 2) { if (s < s0 || s > s1) continue; const L = Math.min(2, q.b - s), p = K.place(s + L / 2), x = X(p.x, p.z), z = Z(p.x, p.z), a = p.h - C.h; if (!vis(x, z)) continue; put('box', x, 0, z, .34, 1.25, L + .02, s === q.a ? PAL[1] : wall, { yaw: -a, b: .05 }); if (s !== q.a) put('box', x, .62, z, .4, .24, L, PAL[3], { yaw: -a, b: .03 }); else for (const e of [-1, 1]) { const y = K.place(s - 2.2, e * W / 2), x1 = X(y.x, y.z), z1 = Z(y.x, y.z); if (e === q.g) for (const h of [-1, 1]) put('box', x1 + Math.cos(a) * h * .4, .03, z1 + Math.sin(a) * h * .4, .3, .05, 1.2, PAL[3], { yaw: -a + h * .75, b: .02, pat: 5 }); } }
    for (const q of K.pads) if (seen(q)) { const x = X(q.x, q.z), z = Z(q.x, q.z), a = q.h - C.h; if (!vis(x, z)) continue; const k = (now / 90 | 0) % 3; for (let i = 0; i < 3; i++) for (const e of [-1, 1]) { const f = i * .62 - .6, r = e * .36; put('box', x + Math.cos(a) * r + Math.sin(a) * f, .03, z + Math.sin(a) * r - Math.cos(a) * f, .34, .1, 1, tint(PAL[7], i === k ? .4 : 0), { yaw: -a + e * .75, b: .03, pat: 5 }); } }
    for (const q of K.pills) if (seen(q) && !(g.plays && m.got.has(q))) { const x = X(q.x, q.z), z = Z(q.x, q.z); if (!vis(x, z)) continue; const y = .35 + Math.sin(now / 260 + q.s) * .08, a = now / 700 + q.s; for (const e of [-1, 1]) { put('box', x + Math.cos(a) * e * .23, y, z - Math.sin(a) * e * .23, .46, .4, .4, e > 0 ? PURE : PAL[1], { yaw: a, b: .19 }); } }
    for (const q of K.gates) if (seen(q)) { const p = K.place(q.s), a = p.h - C.h, x = X(p.x, p.z), z = Z(p.x, p.z), u = K.open(q, clock), shy = K.shy(q, clock) || u < .5, j = K.shy(q, clock) ? Math.sin(now / 18) * .04 : 0; if (!vis(x, z)) continue; for (const e of [-1, 1]) { const at = o => [x + Math.cos(a) * o * e, z + Math.sin(a) * o * e], [A, B] = at(W * (.5 + u) - .02 + j), [E, F] = at(W + .35); if (u < .98) put('box', A, 0, B, W, 1.9, .3, shy ? PAL[1] : wall, { yaw: -a, b: .05 }); put('box', E, -.4, F, .8, 3.6, .8, tint(wall, -.18), { yaw: -a, b: .08 }); put('ball', E, 3.15, F, .55, .55, .55, shy ? PAL[1] : LEAF, { b: 0, pat: 5 }); } put('box', x, 2.75, z, W * 2 + .9, .4, .6, tint(wall, -.18), { yaw: -a, b: .06 }); for (let i = 0; i < 7; i++) put('box', x + Math.cos(a) * (i - 3) * .98, .008, z + Math.sin(a) * (i - 3) * .98, .5, .012, .5, i & 1 ? PURE : PAL[1], { yaw: -a, b: 0 }); }
    for (const q of K.carts) if (seen(q)) { const f = g.plays && m.gone.get(q); let x = q.x, z = q.z, y = 0, sp = 0; if (f) { const u = m.t - f.t; if (u > .9) continue; x += f.vx * u; z += f.vz * u; y = Math.max(0, 5 * u - 9 * u * u); sp = u * 9; } this.cart(X(x, z), y, Z(x, z), q.h - C.h + sp, q.k, fade, vis); }
    for (const q of K.folk) if (seen(q)) { const f = g.plays && m.gone.get(q), u = f ? m.t - f.t : 0; if (u > 1) continue; const o = K.walk(q, clock), p = f ? { x: f.x + f.vx * u * .8, z: f.z + f.vz * u * .8, h: K.h[q.s | 0] } : K.place(q.s, o), x = X(p.x, p.z), z = Z(p.x, p.z), way = Math.cos((clock / q.T + q.ph) * TAU) > 0 ? 1 : -1; if (vis(x, z)) hero(sc, x, f ? Math.max(0, u * 9 - u * u * 11) : 0, z, p.h - C.h - Math.PI / 2 + way * Math.PI / 2 + u * 8, fade(tint(PAL[q.c], .25), z), { s: 1.05, run: 1, t: now / 1300 + q.s }); }
    { const p = K.place(N - 6), a = p.h - C.h, x = X(p.x, p.z), z = Z(p.x, p.z), ca = Math.cos(a), sa = Math.sin(a); if (vis(x, z, 8)) { for (let i = 0; i < 10; i++) for (const j of [0, 1]) { const o = (i - 4.5) * W / 5; put('box', x + ca * o + sa * j * .7, .01, z + sa * o - ca * j * .7, W / 5, .03, .7, (i + j) & 1 ? INK : PURE, { yaw: -a, b: 0 }); } for (const q of [-1, 1]) put('box', x + ca * q * (W + .4), -.4, z + sa * q * (W + .4), .8, 5, .8, PURE, { yaw: -a, b: .1 }); put('box', x, 4.3, z, W * 2 + 1.7, 1.3, .8, PURE, { yaw: -a, b: .12 }); for (const [A, B] of [[1, .32], [.32, 1]]) put('box', x + sa * -.45, 4.95 - B / 2, z + ca * .45, A, B, .1, PAL[1], { yaw: -a, b: .03 }); } }
    const tags = [], here = [X(m.x, m.z), Z(m.x, m.z)]; for (const id of g.others) { const q = this.ghost(id, g.now()); if (!q) continue; const x = X(q[1], q[2]), z = Z(q[1], q[2]); if (!vis(x, z)) continue; this.bed(x, 0, z, q[3] - C.h, id, q[5] === 4 || q[5] === 1, q[5] === 4 || q[5] === 2, q[6], now + id * 400, g.plays && (z > here[1] + 1 || Math.hypot(x - here[0], z - here[1]) < 2.3) ? .45 : 1); if (z < 3) tags.push([id, x, 2.6, z]); }
    if (g.plays) { this.bed(here[0], 0, here[1], m.dir - C.h, g.id, m.L && !m.done, m.R && !m.done, m.hop, now, 1); if (m.hot > 0 && !m.done && Math.random() < dt * 40) this.splash(m.x - Math.cos(m.dir) * 1.6, .2, m.z - Math.sin(m.dir) * 1.6, 1, PAL[7], .5); if (m.slip > 2.5 && Math.random() < dt * 30) this.splash(m.x, .1, m.z, 1, K.slick(m.s, m.o) ? SEA : STEEL, .5); }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 16 * dt; b.x += b.vx * dt; b.y = Math.max(.05, b.y + b.vy * dt); b.z += b.vz * dt; if (b.t > .85) return false; const s = b.s * (1 - b.t) * 1.8; sc.put('box', X(b.x, b.z), b.y, Z(b.x, b.z), s, s, s, b.col, { b: .02, yaw: b.t * 8 }); return true; });
    if (!sc.render(c, this.q_ ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', gw / 2, H / 2, 18, T.ink, { max: gw - 40 }); if (g.demo) return;
    const A = g.area, y = A.y - (g.land ? 8 : 12), gr = c.createLinearGradient(0, y, 0, y + 26); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, gw + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, gw + 40, 26);
    for (const [id, x, h, z] of tags) { const p = sc.spot(x, h, z); if (p.y < A.y + 18 || p.x < 8 || p.x > gw - 8) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), p.x, p.y); text(c, g.name(id), p.x, p.y, 13, g.color(id), { w: 700 }); }
    { const x = A.x + 18, n = A.w - 36, Y = A.y + 8; c.fillStyle = T.line; rrect(c, x, Y - 2.5, n, 5, 2.5); c.fill(); c.fillStyle = COL[7]; rrect(c, x + n * RUSH / N, Y - 2.5, n * (1 - RUSH / N), 5, 2.5); c.fill(); for (const id of [...g.others, ...(g.plays ? [g.id] : [])]) { const me = id === g.id, s = me ? m.s : this.gh[id]?.l.at(-1)?.[4] ?? 0, X = x + clamp(s / N, 0, 1) * n; c.fillStyle = T.bg; c.beginPath(); c.arc(X, Y, me ? 9 : 7.5, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(X, Y, me ? 7 : 5.5, 0, 7); c.fill(); } }
    if (g.plays && !m.done) this.thumbs(c, A, t);
  }
  /** Les deux pouces, et les gélules ramassées. */
  thumbs(c, A, t) {
    const g = this.g, m = this.me, r = g.land ? 34 : 40, y = A.y + A.h - r - 14, ask = !this.used && t > -2; for (const e of [-1, 1]) { const x = e < 0 ? A.x + r + 16 : A.x + A.w - r - 16, on = e < 0 ? m.L : m.R, k = ask && !on ? 1 + Math.sin(performance.now() / 160) * .07 : 1; c.globalAlpha = on ? .95 : ask ? .9 : .5; c.fillStyle = on ? g.color(g.id) : T.panel; c.beginPath(); c.arc(x, y, r * k, 0, 7); c.fill(); c.globalAlpha = on ? 1 : .8; c.strokeStyle = on ? T.bg : T.sub; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; for (const d of [-7, 6]) { c.beginPath(); c.moveTo(x - 10, y + d + 5); c.lineTo(x, y + d - 5); c.lineTo(x + 10, y + d + 5); c.stroke(); } c.globalAlpha = 1; }
    { const w = 13, x = A.x + A.w / 2 - w * 3, Y = A.y + A.h - 22; for (let i = 0; i < 6; i++) { c.fillStyle = m.hot > 1 ? COL[7] : i < m.n ? COL[1] : T.line; rrect(c, x + i * w + 1.5, Y - 5, w - 3, 10, 4); c.fill(); } } if (ask && t < 7) aide(c, 'Tiens les deux', A.x + A.w / 2, y - r - 24);
  }
  /** Chariot de linge, de repas ou de matériel. */
  cart(x, y, z, a, k, fade, vis) { if (!vis(x, z)) return; const p = craft(this.sc, x, y, z, a), f = v => fade(v, z); for (const i of [-.42, .42]) for (const j of [-.42, .42]) p('ball', i, 0, j, .24, .24, .24, INK, { b: 0 }); if (k === 0) { p('box', 0, .22, 0, 1.2, .8, 1.2, f(STEEL), { b: .08 }); for (let i = 0; i < 3; i++) p('box', (i - 1) * .22, .95 + i * .12, (i % 2 - .5) * .3, .8, .3, .75, f(i & 1 ? PURE : tint(PAL[5], .4)), { b: .12, yaw: -a + i }); } else if (k === 1) { p('box', 0, .22, 0, 1.15, 1.35, 1, f(tint(PAL[2], .3)), { b: .08 }); for (let i = 0; i < 3; i++) p('box', -.02, .42 + i * .38, 0, 1.2, .08, .86, f(PURE), { b: .02 }); } else { p('box', 0, .22, 0, 1, .12, 1, f(STEEL), { b: .03 }); p('box', 0, .85, 0, 1, .12, 1, f(STEEL), { b: .03 }); p('box', .1, .34, .1, .5, .5, .5, f(PAL[1]), { b: .06 }); p('box', -.1, .97, -.1, .55, .36, .55, f(PAL[3]), { b: .06 }); p('box', -.45, .22, 0, .07, 1.3, .07, f(STEEL), { b: .02 }); } }
  /** Le lit, son malade et ses deux brancardiers. */
  bed(x, y, z, a, id, L, R, hop, t, dim) {
    a -= Math.PI / 2; const sc = this.sc, col = PAL[SLOT[id]], p = craft(sc, x, y, z, a), o = { a: dim }; for (const i of [-.95, .95]) for (const j of [-.45, .45]) p('ball', i, 0, j, .32, .32, .32, INK, { b: 0, ...o }); p('box', 0, .32, 0, 2.5, .16, 1.24, STEEL, { b: .05, ...o }); p('box', 0, .46, 0, 2.35, .3, 1.14, PURE, { b: .12, ...o }); p('box', 1.22, .3, 0, .12, .8, 1.24, STEEL, { b: .05, ...o }); p('box', -1.22, .3, 0, .12, 1.05, 1.24, STEEL, { b: .05, ...o });
    const h = hop; p('box', -.85, .74 + h * .3, 0, .5, .18, .86, PURE, { b: .09, ...o }); p('box', .32, .66 + h * .75, 0, 1.5, .38, 1.08, col, { b: .15, ...o }); p('box', -.42, .68 + h * .75, 0, .22, .4, 1.12, tint(col, .55), { b: .08, ...o }); hero(sc, x - Math.cos(a) * .72, y + .74 + h, z - Math.sin(a) * .72, a, tint(col, .3), { s: .74, dim });
    for (const [j, on] of [[-.62, L], [.62, R]]) hero(sc, x - Math.cos(a) * 1.85 - Math.sin(a) * j, y, z - Math.sin(a) * 1.85 + Math.cos(a) * j, a, tint(col, on ? .05 : -.18), { s: .82, run: on ? 1 : 0, t: t / 900 + j, dim });
  }
}
const LEAF = rgb('#8DB52B');
