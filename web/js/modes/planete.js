// La petite planète : une seule planète pour tous. On tourne autour, on lâche sa bille, elle tombe vers le centre ; deux pareilles n'en font qu'une, au profit du dernier qui a lancé.
import { T, COL, SLOT, shade, text } from '../core/theme.js';
import { rng, mix, clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { dot, eyes, io, k01, tip } from '../core/mini.js';
import { o as O, l as L } from '../core/art.js';
import { Theatre } from './theatre.js';
import { say, pilote } from './outils5.js';

const SHOW = { pluie: ['Pluie de météores', 1], seisme: ['La planète tremble', 7], jokers: ['Des jokers pour tous', 4], envers: ['La planète change de sens', 5], double: ['Tout compte double', 3, 9] }, TAU = Math.PI * 2, SECS = 90, LAST = 15;
/** Rayons, points et couleurs par taille, de 1 à 7. Deux 7 : supernova. 0 : le joker. */
const RAD = [.8, .7, .92, 1.17, 1.46, 1.8, 2.2, 2.65], PTS = [0, 0, 1, 3, 6, 10, 16, 25], NOVA = 45, HUE = [9, 3, 4, 7, 1, 5, 2, 6], CORE = 1.75, AIR = 8.9, ORB = 10.4, G = 34, H = 1 / 60;
const rest = n => clamp(n * .34, .75, 2), wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
/** La k-ième bille d'un joueur : la même suite pour tout le monde. */
const ball = (seed, k) => { const u = rng(mix(seed, 8800 + k))(); return u < .04 ? 0 : u < .36 ? 1 : u < .66 ? 2 : u < .88 ? 3 : 4; };
/** Où s'arrête une bille lâchée droit vers le centre, et ce qu'elle touche. */
export function fall(l, a, r) { const c = Math.cos(a), s = Math.sin(a); let top = CORE + r, hit = null; for (const b of l) { const u = b.x * c + b.y * s, v = Math.abs(b.y * c - b.x * s), R = r + b.r; if (u <= 0 || v >= R) continue; const d = u + Math.sqrt(R * R - v * v); if (d > top) { top = d; hit = b; } } return [top, hit]; }

/** La planète, simulée par l'hôte dans son propre repère, qui tourne. */
export class Globe {
  constructor(seed) { this.seed = seed; this.l = []; this.no = 0; this.t = 0; this.ev = []; const r = rng(mix(seed, 8790)), k = r.int(4); this.spin = r() < .5 ? 1 : -1; for (let i = 0; i < 18; i++) { const a = [i * 2.4, (i % 3) * TAU / 3 + r() * .7, (i % 2) * Math.PI + r() * 1.3, r() * TAU][k]; this.add([1, 2, 3, 1, 2, 4][r.int(6)], a + r() * .2, 5 + i * .32, null); } }
  add(v, a, d, by) { const b = { i: ++this.no, v, r: RAD[v], x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, by, t: this.t, k: this.no, out: 0 }; if (by !== null) { b.vx = -Math.cos(a) * 15; b.vy = -Math.sin(a) * 15; } this.l.push(b); return b; }
  step() {
    const l = this.l; this.t += H; for (const b of l) { const d = Math.hypot(b.x, b.y) || 1; b.ox = b.x; b.oy = b.y; b.vx -= b.x / d * G * H; b.vy -= b.y / d * G * H; const k = b.touch ? .965 : .998; b.vx *= k; b.vy *= k; b.x += b.vx * H; b.y += b.vy * H; b.touch = false; }
    const twin = []; for (let n = 0; n < 5; n++) { for (let i = 0; i < l.length; i++) { const a = l[i]; for (let j = i + 1; j < l.length; j++) { const b = l[j], x = b.x - a.x, y = b.y - a.y, R = a.r + b.r, q = x * x + y * y; if (q >= (R + .05) * (R + .05)) continue; const d = Math.sqrt(q) || .01; if (!n && (a.v === b.v || !a.v || !b.v)) twin.push([a, b]); if (d >= R) continue; const m = a.r * a.r, w = b.r * b.r, p = (R - d) / d / (m + w); a.x -= x * p * w; a.y -= y * p * w; b.x += x * p * m; b.y += y * p * m; a.touch = b.touch = true; } } for (const b of l) { const d = Math.hypot(b.x, b.y) || .01, R = CORE + b.r; if (d < R) { b.x *= R / d; b.y *= R / d; b.touch = true; } } }
    for (const b of l) { const m = Math.max(4.5, Math.hypot(b.vx, b.vy)); b.vx = (b.x - b.ox) / H; b.vy = (b.y - b.oy) / H; const q = Math.hypot(b.vx, b.vy); if (q > m) { b.vx *= m / q; b.vy *= m / q; } if (Math.hypot(b.x, b.y) + b.r * .5 > AIR && this.t - b.t > 1.4) { b.out += H; if (b.out > 1.1) { b.dead = true; this.ev.push(['z', b]); } } else b.out = 0; }
    for (const [a, b] of twin) { if (a.dead || b.dead || a.v !== b.v && a.v && b.v) continue; const v = Math.max(a.v, b.v) || 1, late = a.k > b.k ? a : b, m = a.r * a.r, w = b.r * b.r; a.dead = b.dead = true; const x = (a.x * m + b.x * w) / (m + w), y = (a.y * m + b.y * w) / (m + w); if (v === 7) { const l = this.l.filter(o => !o.dead && Math.hypot(o.x - x, o.y - y) < 4.6 + o.r); for (const o of l) o.dead = true; this.ev.push(['nova', a, b, x, y, late.by, l]); for (const o of this.l) if (!o.dead) { const X = o.x - x, Y = o.y - y, d = Math.hypot(X, Y) || 1; o.vx += X / d * 14; o.vy += Y / d * 14; } continue; } const c = { i: ++this.no, v: v + 1, r: RAD[v + 1], x, y, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, by: late.by, t: this.t, k: late.k, out: 0 }; this.l.push(c); this.ev.push(['f', a, b, c]); }
    if (twin.length || l.some(b => b.dead)) this.l = this.l.filter(b => !b.dead);
  }
}
const theatre = seed => new Theatre(seed, SHOW, { first: 15, gap: 14, n: 5, until: 80, salt: 7806 }), z = v => Math.round(v * 20);

export const planete = {
  id: 'planete', name: 'La petite planète', cat: 'blocs', secs: SECS, referee: true, rule: 'Tourne autour de la planète et lâche ta bille : deux pareilles n\'en font qu\'une.',
  how: 'Glisse le doigt autour de la planète, lâche, et ta bille tombe tout droit vers le centre. Deux billes pareilles qui se touchent en font une plus grosse, et les points vont au dernier qui a lancé, même si les billes étaient à un autre. Plus elles sont grosses, plus elles rapportent. Deux violettes : supernova, tout saute autour et tu gagnes quarante-cinq points. Le joker va avec tout. Une bille qui dépasse le cercle s\'envole. Le dernier recharge plus vite. Les quinze dernières secondes comptent double.',
  art: O(12, 12, 4.500, 'K') + O(5.200, 8, 3.300, 'Y') + O(12, 4, 3.300, 'R') + O(18.600, 9, 3.300, 'B') + L('M4 17.500A10 10 0 0 0 20 17.500', 'G', 2),
  demo: [3.6, (c, t) => {
    const X = 50, Y = 52, a = lerp(-2.7, -1.95, io(t, .3, 1.1)), f = k01(t, 1.2, 1.6), f2 = f * f, done = t > 1.6, big = t > 2.05; dot(c, X, Y, 46, T.panel); const put = (A, D, r, col, k = 1) => dot(c, X + Math.cos(A) * D, Y + Math.sin(A) * D, r * k, COL[col]); dot(c, X, Y, 13, T.dark ? '#4A515D' : '#16181D'); eyes(c, X, Y - 1, 4, Math.cos(a), Math.sin(a));
    put(.3, 24, 10, 1); put(1.5, 22, 8, 7); put(2.5, 21, 7, 3); if (!done) { put(-1.95, 21, 8, 7); put(-1.15, 23, 9.5, 1); } else if (!big) { put(-1.95, 23, 9.5, 1, ease.back(k01(t, 1.6, 1.8))); put(lerp(-1.15, -1.25, k01(t, 1.8, 2.05)), 23, 9.5, 1); } else put(-1.6, 25, 12, 5, ease.back(k01(t, 2.05, 2.3)));
    if (!done) put(a, lerp(43, 36, f2), 8, 7); if (t < 1.25) tip(c, X + Math.cos(a) * 43, Y + Math.sin(a) * 43);
  }],
  server(s) {
    const g = new Globe(s.seed), th = theatre(s.seed), ready = {}, n = {}, aim = {}, sent = new Map(), r = s.rng, joke = {}; let turn = r() * TAU, w = .2 * g.spin, now = 0, next = 0, said = 0; for (const id of s.ids) n[id] = 0;
    const last = id => { const v = s.score[id] ?? 0; return s.ids.length > 1 && s.t() > 12 && s.ids.every(o => o === id || (s.score[o] ?? 0) > v); }, gain = v => v * (th.has('double') || s.t() > s.secs - LAST ? 2 : 1), pack = b => [b.i, b.v, z(b.x), z(b.y)];
    const news = () => { for (const e of g.ev) { if (e[0] === 'z') s.all({ z: e[1].i }); else if (e[0] === 'f') { const [, a, b, c] = e, p = c.by === null ? 0 : gain(PTS[c.v]); if (p) s.add(c.by, p); s.all({ f: [a.i, b.i, ...pack(c), c.by, p] }); } else { const [, a, b, x, y, by, l] = e, p = by === null ? 0 : gain(NOVA + l.length * 2); if (p) s.add(by, p); s.all({ nova: [a.i, b.i, z(x), z(y), by, p, l.map(o => o.i)] }); } } g.ev.length = 0; };
    return {
      init() { for (let i = 0; i < 240; i++) g.step(); g.ev.length = 0; s.all({ n: g.l.map(pack), w: [+turn.toFixed(3), w] }); },
      on(id, d) {
        const t = s.t(); if (typeof d.a === 'number') { aim[id] = d.a; s.all({ a: [id, d.a] }); return; } if (typeof d.l !== 'number' || !Number.isFinite(d.l) || t > s.secs || t < (ready[id] ?? 0) - .15) return;
        const v = joke[id] ? 0 : ball(s.seed, n[id]); if (joke[id]) joke[id] = 0; else n[id]++; const c = +(rest(s.ids.length) * (last(id) ? .65 : 1)).toFixed(2); ready[id] = t + c; const b = g.add(v, d.l, ORB, id); s.all({ l: [id, ...pack(b), c, n[id]] });
      },
      tick(t) {
        const e = th.tick(t); if (e === 'pluie') for (let i = 0; i < 9; i++) s.after(i * .32, () => { const b = g.add(r() < .12 ? 0 : 1 + r.int(4), r() * TAU, ORB, null); s.all({ n: [pack(b)] }); }); if (e === 'seisme') { for (let k = 0; k < 4; k++) s.after(k * .45, () => { for (const b of g.l) { const d = Math.hypot(b.x, b.y) || 1, u = 9 + r() * 7, q = (r() - .5) * 18; b.vx += b.x / d * u - b.y / d * q; b.vy += b.y / d * u + b.x / d * q; } s.all({ q: 1 }); }); } if (e === 'jokers') { for (const id of s.ids) joke[id] = 1; s.all({ j: 1 }); }
        if (now) turn += w * Math.min(.2, t - now); if (e === 'envers') { w = -w * 1.7; if (Math.abs(w) > .6) w = Math.sign(w) * .3; said = 0; } if (t > said) { said = t + 4; s.all({ w: [+turn.toFixed(3), +w.toFixed(3)] }); }
        now = t; let k = 0; while (g.t < t && k++ < 8) g.step(); if (g.t < t - .3) g.t = t; news(); if (t > next) { next = t + 1 / 11; const l = []; for (const b of g.l) { const x = z(b.x), y = z(b.y), o = sent.get(b.i); if (!o || Math.abs(o[0] - x) + Math.abs(o[1] - y) > 1) { sent.set(b.i, [x, y]); l.push(b.i, x, y); } } if (l.length) s.all({ m: l }); }
      },
    };
  },
  client: g => new Orbit(g),
  bot(b) {
    const m = new Map(), Lv = b.level, r = b.rng; let at = 1 + r(), k = 0, joker = false, goal = null, cur = r() * TAU, tell = 0, miss = 0;
    const pick = () => { const l = [...m.values()], v = joker ? 0 : ball(b.seed, k), R = RAD[v]; let best = cur, top = -1e9; for (let i = 0; i < 6 + Lv * 42; i++) { const a = r() * TAU, [d, h] = fall(l, a, R); let q = -d * .5 + r() * (1 - Lv) * 16; if (h) { if (!v || !h.v || h.v === v) { const w = Math.max(v, h.v) + 1; q += 4 + (w > 7 ? 70 : PTS[w] * 2); const X = Math.cos(a) * d, Y = Math.sin(a) * d; for (const o of l) if (o !== h && o.v === w && Math.hypot(o.x - X, o.y - Y) < RAD[w] + o.r + .8) q += PTS[Math.min(7, w + 1)] * Lv * 2; } else q -= 3 + Math.abs(h.v - v) * Lv; } if (q > top) { top = q; best = a; } } return best; };
    return {
      on(_, d) {
        const put = ([i, v, x, y]) => m.set(i, { v, r: RAD[v], x: x / 20, y: y / 20 }); if (d.n) d.n.forEach(put); if (d.l) { put(d.l.slice(1)); if (d.l[0] === b.id) { at = b.t() + d.l[5] + lerp(1.1, .1, Lv) * (.4 + r()); k = d.l[6]; joker = false; goal = null; } } if (d.m) for (let i = 0; i < d.m.length; i += 3) { const e = m.get(d.m[i]); if (e) { e.x = d.m[i + 1] / 20; e.y = d.m[i + 2] / 20; } } if (d.f) { m.delete(d.f[0]); m.delete(d.f[1]); put(d.f.slice(2)); } if (d.z) m.delete(d.z); if (d.nova) { m.delete(d.nova[0]); m.delete(d.nova[1]); for (const i of d.nova[6]) m.delete(i); } if (d.j) joker = true;
      },
      tick(t) {
        if (!b.live()) return; if (goal === null && t > at - .55) goal = pick(); if (goal !== null) { cur += clamp(wrap(goal - cur), -.13, .13) * .8; if (t > tell) { tell = t + .22; b.send({ a: +cur.toFixed(2) }); } } if (t < at || goal === null || Math.abs(wrap(goal - cur)) > .03) return; const v = joker ? 0 : ball(b.seed, k), h = fall([...m.values()], goal, RAD[v])[1]; if (r() < Lv && miss < 3 && v && h?.v && h.v !== v) { miss++; goal = pick(); return; } miss = 0; at = t + 1.5; b.send({ l: +(goal + (r() - .5) * (1 - Lv) * .16).toFixed(3) }); goal = null;
      },
    };
  },
};

class Orbit {
  constructor(g) { this.g = g; this.m = new Map(); this.th = theatre(g.seed); this.a = -Math.PI / 2 + g.ids.indexOf(g.id) / g.ids.length * TAU; this.aims = {}; this.k = Object.fromEntries(g.ids.map(i => [i, 0])); this.joke = {}; this.turn = 0; this.w = 0; this.ready = 0; this.full = 1; this.sent = 0; this.dust = Array.from({ length: 26 }, (_, i) => [rng(mix(g.seed, 60 + i))() * TAU, .3 + rng(mix(g.seed, 90 + i))() * .66]); this.look = 0; }
  layout() { const A = this.g.area, land = !!this.g.bar; this.u = Math.min(A.w - 12, A.h - (land ? 14 : 150), 640) / 2 / (ORB + 1.25); this.cx = A.x + A.w / 2; this.cy = land ? A.y + A.h / 2 + 4 : A.y + 44 + (A.h - 150) / 2; this.land = land; }
  put([i, v, x, y], o = {}) { const e = { v, r: RAD[v], x: x / 20, y: y / 20, X: x / 20, Y: y / 20, t: performance.now(), ...o }; this.m.set(i, e); return e; }
  spot(x, y) { const c = Math.cos(this.turn), s = Math.sin(this.turn); return [this.cx + (x * c - y * s) * this.u, this.cy + (x * s + y * c) * this.u]; }
  get next() { return this.joke[this.g.id] ? 0 : ball(this.g.seed, this.k[this.g.id]); }
  point(p) { const x = p.x - this.cx, y = p.y - this.cy; if (Math.hypot(x, y) > this.u) { this.a = Math.atan2(y, x); this.moved = true; } }
  down(p) { if (!this.g.live()) return; this.held = true; this.point(p); this.g.buzz('tick'); } move(p) { if (this.held) this.point(p); }
  up() { if (!this.held) return; this.held = false; this.shoot(); } cancel() { this.held = false; }
  key(e) { if (e.type === 'keyup') return; if (e.key === 'ArrowLeft') this.a -= .12; else if (e.key === 'ArrowRight') this.a += .12; else if (e.key === ' ') this.shoot(); }
  shoot() { const { g } = this, now = performance.now(); if (!g.live()) return; if (now < this.ready) { this.want = this.ready - now < 380; if (!this.want) { this.flash = now; g.sfx('tap', { rate: .7, vol: .4 }); } return; } if (now - (this.asked ?? -1e9) < 700) return; this.asked = now; this.want = false; this.done = true; g.send({ l: +wrap(this.a - this.turn).toFixed(3) }); }
  obey(d) { if (d.l !== undefined) this.done = true; if (d.a !== undefined) this.a = d.a + this.turn; this.g.send(d); }
  on(_, d) {
    const { g, u } = this, now = performance.now(); if (d.w) { const [a, w] = d.w; if (!this.w) this.turn = a; else this.off = wrap(a - this.turn); if (this.w && Math.sign(w) !== Math.sign(this.w)) { g.sfx('swish', { vol: .6 }); g.buzz('click'); } this.w = w; } if (d.n) { for (const e of d.n) this.put(e); if (d.n.length === 1) g.sfx('drop', { vol: .2 }); } if (d.a) this.aims[d.a[0]] = { ...this.aims[d.a[0]], a: d.a[1] };
    if (d.l) { const [id, ...e] = d.l; this.put(e, { by: id }); this.k[id] = d.l[6]; this.joke[id] = 0; if (id === g.id) { this.asked = 0; this.full = d.l[5] * 1000; this.ready = now + this.full; g.sfx('drop', { vol: .5, rate: 1.3 - e[1] * .08 }); g.buzz('click'); } else if (this.aims[id]) this.aims[id].t = now; }
    if (d.m) for (let i = 0; i < d.m.length; i += 3) { const e = this.m.get(d.m[i]); if (e) { e.X = d.m[i + 1] / 20; e.Y = d.m[i + 2] / 20; } }
    if (d.f) {
      const [a, b, i, v, x, y, by, p] = d.f; this.m.delete(a); this.m.delete(b); const e = this.put([i, v, x, y], { by, pop: now }), [X, Y] = this.spot(e.x, e.y), me = by === g.id; this.look = now; this.eye = [e.x, e.y]; if (me || v > 4) { g.fx.burst(X, Y, HUE[v], 4 + v * 2, 170 + v * 26, u * (.2 + v * .04)); g.fx.ring(X, Y, u * RAD[v] * 1.7, by === null ? 8 : SLOT[by]); }
      if (me) { if (now - (this.hot ?? -1e9) > 1100) this.run = 0; this.hot = now; this.run++; g.gain(p, X, Y - u * RAD[v], { size: clamp(18 + p * 1.1, 20, 54) }); g.note(Math.min(16, v + this.run * 2), { vol: .8 }); g.buzz(v > 4 || this.run > 2 ? 'heavy' : 'click'); if (this.run > 2) g.fx.text(g.W / 2, this.cy - u * 5, `${this.run} de suite`, { size: 20 + this.run * 2, dur: 1, color: g.color(by) }); if (v > 5) { g.fx.shake(9); chord(4, 4, .6); } } else g.sfx('pop', { vol: v > 4 ? .35 : .12, rate: 1.5 - v * .1 });
    }
    if (d.z) { const e = this.m.get(d.z); this.m.delete(d.z); if (e) { const [X, Y] = this.spot(e.x, e.y); (this.away ??= []).push({ ...e, X, Y, a: Math.atan2(Y - this.cy, X - this.cx), t: now }); if (e.by === g.id) g.sfx('leave', { vol: .4 }); } }
    if (d.nova) { const [a, b, x, y, by, p, l] = d.nova, [X, Y] = this.spot(x / 20, y / 20); this.m.delete(a); this.m.delete(b); for (const i of l) { const e = this.m.get(i); if (e) { const q = this.spot(e.x, e.y); g.fx.burst(q[0], q[1], HUE[e.v], 6, 330, u * .4); } this.m.delete(i); } this.nova = { X, Y, t: now }; for (const k of [3, 6, by === null ? 8 : SLOT[by]]) g.fx.burst(X, Y, k, 16, 520, u * .5); g.fx.ring(X, Y, u * 7, 3); g.fx.ring(X, Y, u * 10, 6); g.sfx('boom', { vol: .7 }); g.fx.shake(20); g.buzz('fall'); g.fx.text(g.W / 2, this.cy, 'Supernova', { size: 42, dur: 1.5, color: by === null ? T.ink : g.color(by) }); if (by === g.id) { g.gain(p, X, Y - u * 2, { size: 60 }); chord(6, 8, 1); } }
    if (d.q) { g.fx.shake(13); g.sfx('boom', { vol: .3, rate: .7 }); g.buzz('twice'); } if (d.j) for (const i of g.ids) this.joke[i] = 1;
  }
  /** Une bille : sa couleur, et un dessin par taille pour la reconnaître sans la couleur. */
  orb(c, x, y, v, r, a = 0) {
    if (r < 1) return; const col = v ? COL[HUE[v]] : T.ink, d = v ? shade(col, v === 6 || v === 7 ? .2 : -.16) : T.panel; dot(c, x, y, r, col); if (!v) { [1, 3, 2, 5].forEach((k, i) => { const q = performance.now() / 500 + i * Math.PI / 2; dot(c, x + Math.cos(q) * r * .48, y + Math.sin(q) * r * .48, r * .27, COL[k]); }); return; }
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip(); c.fillStyle = c.strokeStyle = d; c.lineWidth = r * .2; if (v === 1) dot(c, r * .3, r * .3, r * .34, d); else if (v === 2) { dot(c, -r * .3, -r * .28, r * .26, d); dot(c, r * .38, r * .3, r * .32, d); } else if (v === 3) { c.fillRect(-r, -r * .16, r * 2, r * .36); } else if (v === 4) { for (const [X, Y, R] of [[-.4, -.35, .24], [.42, -.1, .3], [-.15, .5, .2]]) dot(c, X * r, Y * r, R * r, d); } else if (v === 5) { c.fillRect(-r, -r * .52, r * 2, r * .26); c.fillRect(-r, r * .02, r * 2, r * .42); } else if (v === 6) { c.beginPath(); c.arc(0, 0, r * .52, 0, 7); c.stroke(); dot(c, 0, 0, r * .2, d); } else { c.beginPath(); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU, R = r * (i % 2 ? .34 : .74); c.lineTo(Math.cos(q) * R, Math.sin(q) * R); } c.fill(); } c.restore();
  }
  draw(c, dt, t) {
    const { g, u, cx, cy } = this, now = performance.now(), live = g.live(), S = T.dark; this.th.tick(t); if (this.pilot) pilote(this, planete); this.turn += this.w * dt; if (this.off) { const k = this.off * Math.min(1, dt * 4); this.turn += k; this.off -= k; }
    // L'air, l'orbite, le noyau
    const alarm = [...this.m.values()].some(e => Math.hypot(e.x, e.y) + e.r * .5 > AIR && now - e.t > 1600); dot(c, cx, cy, AIR * u, T.panel); for (const [a, d] of this.dust) { const [x, y] = this.spot(Math.cos(a) * d * AIR, Math.sin(a) * d * AIR); dot(c, x, y, u * .09, T.cell); } c.setLineDash([u * .5, u * .5]); c.lineCap = 'butt'; c.lineDashOffset = -this.turn * AIR * u; c.lineWidth = alarm ? 4 : 2.5; c.strokeStyle = alarm && (now / 140 | 0) % 2 ? COL[1] : T.line; c.beginPath(); c.arc(cx, cy, AIR * u, 0, 7); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
    const jig = now - this.look < 260 ? Math.sin((now - this.look) / 260 * Math.PI) * .12 : 0; dot(c, cx, cy, CORE * u * (1 + jig), S ? '#4A515D' : '#16181D'); const e0 = this.look && now - this.look < 1500 && this.eye ? (([x, y]) => Math.atan2(y - cy, x - cx))(this.spot(...this.eye)) : this.a; eyes(c, cx, cy, u * .62, Math.cos(e0), Math.sin(e0), now % 3600 < 130);
    const l = [...this.m.values()]; for (const e of l) { const k = Math.min(1, dt * 16); e.x = lerp(e.x, e.X, k); e.y = lerp(e.y, e.Y, k); const [x, y] = this.spot(e.x, e.y); let s = 1; if (e.pop) { const p = clamp((now - e.pop) / 260, 0, 1); s = lerp(.72, 1, ease.back(p)); if (p >= 1) e.pop = 0; } this.orb(c, x, y, e.v, e.r * u * s - .6, this.turn + e.x * 1.3); }
    this.away = (this.away ?? []).filter(e => { const k = (now - e.t) / 900; if (k > 1) return false; const d = k * k * u * 7; c.globalAlpha = 1 - k; this.orb(c, e.X + Math.cos(e.a) * d, e.Y + Math.sin(e.a) * d, e.v, e.r * u * (1 - k * .5), k * 5); c.globalAlpha = 1; return true; }); if (this.nova) { const k = (now - this.nova.t) / 420; if (k < 1) { c.globalAlpha = 1 - k; dot(c, this.nova.X, this.nova.Y, u * (2 + k * 7), COL[3]); c.globalAlpha = 1; } }
    // L'échelle des tailles, et la bille d'après
    const n = 7, hot = g.plays === false ? -1 : this.next, side = this.land && (g.area.w - (ORB + 1.25) * 2 * u) / 2 > 76; if (!this.land || side) { const W = Math.min(g.area.w - 36, 420), low = g.area.y + g.area.h, Y = low - 40, q = side ? (g.area.h - 64) / n : W / n, X = side ? g.area.x + 34 : cx - W / 2 + q / 2; for (let v = 1; v <= n; v++) { const x = side ? X : X + (v - 1) * q, y = side ? g.area.y + 62 + (v - .5) * q : Y, R = Math.min(q * .4, 20) * (.5 + v / 14); this.orb(c, x, y, v, R); if (v === hot || hot === 0) { c.strokeStyle = T.ink; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, R + 4, 0, 7); c.stroke(); } side ? text(c, String(v < n ? PTS[v + 1] : NOVA), x + 32, y + 1, 13, T.sub, { w: 700 }) : text(c, String(v < n ? PTS[v + 1] : NOVA), x, y + 31, 13, T.sub, { w: 700 }); } }
    // Les autres sur l'orbite, puis moi, ma bille prête et sa ligne de chute
    for (const id of g.others) { const o = this.aims[id]; if (!o) continue; const a = o.a + this.turn; o.s = o.s === undefined ? a : o.s + wrap(a - o.s) * Math.min(1, dt * 9); const x = cx + Math.cos(o.s) * ORB * u, y = cy + Math.sin(o.s) * ORB * u, v = this.joke[id] ? 0 : ball(g.seed, this.k[id]), k = clamp((now - (o.t ?? 0)) / 300, .3, 1), r = Math.min(RAD[v], 1.1) * u * .72 * k; dot(c, x, y, r + 3.5, g.color(id)); this.orb(c, x, y, v, r); say(c, g.name(id), clamp(cx + Math.cos(o.s) * (ORB - 1.7) * u, 26, g.W - 26), cy + Math.sin(o.s) * (ORB - 1.7) * u, 12, g.color(id)); }
    if (g.plays !== false) {
      const v = this.next, r = RAD[v], k = clamp(1 - (this.ready - now) / this.full, 0, 1), ok = k >= 1, x = cx + Math.cos(this.a) * ORB * u, y = cy + Math.sin(this.a) * ORB * u, fl = now - (this.flash ?? -1e9) < 240 && (now / 60 | 0) % 2; if (live && ok) { const a = this.a - this.turn, [d, h] = fall(l, a, r), X = cx + Math.cos(this.a) * d * u, Y = cy + Math.sin(this.a) * d * u, good = h && (h.v === v || !v || !h.v); c.strokeStyle = T.ink; c.lineWidth = 2.5; c.setLineDash([3, 7]); c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + Math.cos(this.a) * (ORB - r - .3) * u, cy + Math.sin(this.a) * (ORB - r - .3) * u); c.lineTo(X, Y); c.stroke(); c.setLineDash([]); c.lineWidth = good ? 4 : 2; c.beginPath(); c.arc(X, Y, r * u - 1, 0, 7); c.stroke(); if (good) { const [hx, hy] = this.spot(h.x, h.y); c.beginPath(); c.arc(hx, hy, h.r * u + 1 + Math.sin(now / 90), 0, 7); c.stroke(); } }
      const s = Math.min(r, 1.25) * u * (ok ? 1 : .55 + k * .3); dot(c, x, y, s + 7, fl ? T.ink : T.panel); c.globalAlpha = ok ? 1 : .45; this.orb(c, x, y, v, s); c.globalAlpha = 1; c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = T.line; c.beginPath(); c.arc(x, y, s + 6, 0, 7); c.stroke(); c.strokeStyle = g.color(g.id); c.beginPath(); c.arc(x, y, s + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(.001, k)); c.stroke(); if (ok && !this.rang && live) { this.rang = true; g.sfx('tick', { vol: .25, rate: 1.4 }); if (this.want) this.shoot(); } if (!ok) this.rang = false;
      if (live && now - this.sent > 200) { const a = +wrap(this.a - this.turn).toFixed(2); if (Math.abs(wrap(a - (this.last ?? 9))) > .04) { this.sent = now; this.last = a; if (!this.pilot) g.send({ a }); } }
    }
    const top = g.area.y + 4, shown = this.th.draw(c, g, t, top, g.bar ? g.area.x + 100 : g.W / 2); if (!shown && live) { if (t > g.secs - LAST) text(c, 'Tout compte double', g.bar ? g.area.x + 100 : g.W / 2, top + 16, 17, T.ink, { w: 700 }); else if (!this.done && t > .3) say(c, this.held ? 'Lâche pour lancer' : 'Tourne autour, puis lâche', g.bar ? g.area.x + 112 : g.W / 2, top + 16 + Math.sin(t * 4) * 2, g.bar ? 16 : 19); }
  }
}
