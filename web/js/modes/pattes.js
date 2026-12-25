import { T, COL, SLOT, block, text, rrect } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { box, dot, eyes, line } from '../core/mini.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';

/* ---------- Pattes ----------
 * Un bloc sans pattes : on les dessine, elles tournent, et il avance. Chaque course tire ses propres épreuves au sort. */
const SECS = 90, B = 1, MAX = 3.6, MIN = 1.3, G = 34, DT = 1 / 90, RES = 10, CLIMB = .34, END = 450, TALL = 2.5;
const KIND = { plat: 5, marches: 1, descente: 6, mur: 7, tunnel: 2, trous: 3, bosses: 4, pente: 6, dents: 1, glace: 5, boue: 7, eau: 2, tapis: 6, ressort: 1, gouffre: 3, dalles: 3, presse: 2, scies: 1, etage: 4 };
/** Les épreuves par famille : une course en prend dans chacune, jamais les mêmes. */
const FAMILY = [[['tunnel', 'presse', 'scies', 'etage'], 2], [['marches', 'mur', 'ressort'], 2], [['glace', 'boue', 'eau', 'tapis'], 2], [['trous', 'gouffre', 'dalles'], 1], [['bosses', 'pente', 'dents'], 1]];

/** Le parcours, le même pour tous : des points de sol, ce qui pend, ce qui glisse, ce qui bouge, et le nom de chaque morceau. */
class Track {
  constructor(seed, only) {
    const r = rng(mix(seed, 9100)), P = this.pts = [[-30, 0]], roofs = this.roofs = [], seg = this.seg = [], decks = this.decks = [], slabs = this.slabs = [], pads = this.pads = [], pools = this.pools = [], saws = this.saws = [], surf = this.surf = [], bolts = this.bolts = []; let x = 16, y = 0; P.push([x, y]);
    const go = (dx, dy = 0) => { x += dx; y += dy; P.push([x, y]); }, on = (k, f, v = 0) => { const a = x; f(); surf.push({ a, b: x, k, v }); }, hill = (n, h) => { for (let i = 0; i < n; i++) for (let j = 1; j <= 8; j++) go(.75, h * (Math.sin(j / 8 * Math.PI) - Math.sin((j - 1) / 8 * Math.PI))); }, steps = (n, h, w) => { for (let i = 0; i < n; i++) { go(0, h); go(w); } };
    const menu = only ?? FAMILY.flatMap(([l, n]) => r.shuffle([...l]).slice(0, n)); this.scene = r.int(4); let was = '', bag = []; seg.push({ a: -30, k: 'plat' });
    const make = {
      marches: h => { const big = r() < .35, n = big ? 2 + r.int(2) : 4 + r.int(4), e = big ? r.range(1.5, 2) : r.range(.75, 1.05 + h * .5), w = big ? r.range(3.2, 5) : r.range(2.2, 3.4); steps(n, e, w); if (r() < .6) { seg.push({ a: x, k: 'descente' }); steps(n, -e, w); } },
      mur: h => { const n = 1 + r.int(3); for (let i = 0; i < n; i++) { const e = r.range(4, 4.3 + h * .3), low = r() < .4 ? r.range(.8, 1.4) : 0; go(r.range(3.5, 6.5)); if (low) { go(0, low); go(r.range(1.6, 3)); } go(0, e); go(r.range(2.4, 5)); go(0, -e - low); } go(4); },
      tunnel: () => { go(3); const l = r.range(12, 20), a = x, e = r.range(2.85, 3.1), q = r(); roofs.push({ a, b: x + l, y: y + e }); go(l * .25); if (q < .3) { const e = r.range(.2, .32); go(.8, e); go(l * .25); go(.8, -e); } else if (q < .55) on('boue', () => go(l * .4)); else if (q < .8) on('tapis', () => go(l * .45), -3.4); if (x < a + l) go(a + l - x); go(3); },
      trous: h => { const n = 3 + r.int(4); for (let i = 0; i < n; i++) { go(r.range(1.8, 3.6)); go(0, -2.4); go(r.range(1.4, 2.2 + h * .5)); go(0, 2.4); } go(3); },
      bosses: h => { const f = () => hill(2 + r.int(4), r.range(.8, 1.4)); if (r() < .3 + h * .3) on('boue', f); else f(); go(2); },
      pente: () => { const l = r.range(8, 14), e = r() < .5 ? 1 : -1; go(l, l * .42 * e); go(3); if (r() < .6) go(l * .8, -l * .34 * e); go(2); },
      dents: h => { const n = 4 + r.int(4), e = r.range(.9, 1.3 + h * .3), w = r.range(2.6, 3.8), up = r() < .5; for (let i = 0; i < n; i++) if (up) { go(w, e); go(0, -e); } else { go(0, e); go(w, -e); } go(2); },
      glace: h => { go(2); on('glace', () => { const l = r.range(7, 10 + h * 3), s = r.range(.34, .5); go(l, l * s); go(r.range(2, 5)); if (r() < .7) { seg.push({ a: x, k: 'descente' }); go(l * 1.1, -l * s); } go(r.range(2, 8)); }); go(2); },
      boue: h => { go(1); on('boue', () => { const l = r.range(10, 15 + h * 4); go(l * .5, r.range(-.6, .6)); go(l * .5, r.range(-.6, .6)); }); go(2); },
      eau: h => { go(1); const a = x, D = 5.4; go(3, -D); go(r.range(9, 15 + h * 5)); go(9, D); pools.push({ a, b: x, y: y - .35 }); go(2); },
      tapis: h => { go(1); const back = r() < .65; on('tapis', () => { const l = r.range(11, 17); if (r() < .4) { go(l * .3); steps(2 + r.int(2), r.range(.5, .8), 2.6); go(l * .3); } else go(l); }, back ? -4.5 - h * 1.5 : 6); go(2); },
      ressort: h => { const n = 1 + r.int(2); let up = 0; for (let i = 0; i < n; i++) { go(r.range(3, 5)); pads.push({ a: x, b: x + 2.8, y, v: 22, go: 6 }); go(2.8); const e = r.range(3.9, 4.8 + h * .3); go(0, e); up += e; go(r.range(5, 8)); } seg.push({ a: x, k: 'descente' }); while (up > .1) { const e = Math.min(up, r.range(1.6, 3)); go(0, -e); go(r.range(2.6, 4)); up -= e; } },
      gouffre: h => { go(4); pads.push({ a: x, b: x + 2.2, y, v: 15, go: 11 }); go(2.2); go(0, -2.8); go(r.range(5.5, 7.5 + h)); go(0, 2.8); go(5); },
      dalles: h => { go(2); const n = 5 + r.int(4), y0 = y; go(0, -2.7); for (let i = 0; i < n; i++) { slabs.push({ a: x, b: x + 2.3, y: y0, i: slabs.length, d: r.range(.5, .75) - h * .12 }); go(2.3); } go(0, 2.7); go(4); },
      presse: () => { const n = 2 + r.int(2), per = r.range(2.8, 3.8), ph = r(); go(3); for (let i = 0; i < n; i++) { roofs.push({ a: x, b: x + 3.2, y: y + 2.95, hi: y + 8, per, ph: ph + i * r.pick([.25, .5]) }); go(3.2); go(r.range(2.2, 4)); } go(2); },
      scies: () => { const n = 3 + r.int(4); go(3); for (let i = 0; i < n; i++) { saws.push({ x, y: y + r.range(4.3, 4.5), r: .95, ph: r() * 6 }); go(r.range(3.6, 5.5)); } go(1); },
      etage: () => { go(4); const l = r.range(15, 22), a = x, top = y + 3.2; decks.push({ a, b: x + l, y: top, u: top - .35, i: decks.length }); bolts.push({ x: a + l * .3, y: top + 1.2 }, { x: a + l * .75, y: top + 1.2 }); go(l * .3); if (r() < .6) on('boue', () => go(l * .4)); if (x < a + l) go(a + l - x); go(4); },
    };
    while (x < END - 26) { if (!bag.length) bag = r.shuffle([...menu]); let k = bag.pop(); if (k === was) { bag.unshift(k); k = bag.pop() ?? k; } was = k; const h = clamp(x / END, 0, 1), a = x; seg.push({ a, k }); make[k](h); if (r() < .72 - h * .35) { seg.push({ a: x, k: 'plat' }); const l = r.range(4, 9); if (r() < .5) bolts.push({ x: x + l * .6, y: y + (r() < .5 ? 1.3 : 4.7) }); go(l); } else go(1.5); }
    seg.push({ a: x, k: 'plat' }); this.end = x + 14; go(60); const n = Math.ceil((x + 30) * RES), H = this.H = new Float32Array(n), S = this.S = new Uint8Array(n); let j = 0; for (let i = 0; i < n; i++) { const X = i / RES - 30 + .5 / RES; while (j < P.length - 2 && P[j + 1][0] <= X) j++; const [p, q] = [P[j], P[j + 1]]; H[i] = q[0] === p[0] ? q[1] : lerp(p[1], q[1], clamp((X - p[0]) / (q[0] - p[0]), 0, 1)); }
    for (const l of [slabs, decks]) l.forEach(s => { for (let i = Math.ceil((s.a + 30) * RES); i < (s.b + 30) * RES; i++) S[i] = l === slabs ? 1 : 2; });
  }
  h(x) { return this.H[clamp((x + 30) * RES | 0, 0, this.H.length - 1)]; }
  kind(x) { let k = this.seg[0]; for (const s of this.seg) if (s.a <= x) k = s; return k; }
  under(l, x) { for (const s of l) if (x >= s.a && x < s.b) return s; return null; }
  /** Une presse descend, reste un temps, remonte. */
  low(r, t) { if (!r.per) return r.y; const u = ((t / r.per + r.ph) % 1 + 1) % 1, k = u < .12 ? 1 - u / .12 : u < .5 ? 0 : u < .62 ? (u - .5) / .12 : 1; return lerp(r.y, r.hi, 1 - k * k * (3 - 2 * k)); }
  saw(s, t) { return s.y + Math.sin(t * 2.2 + s.ph) * .2; }
}
/** Le trait dessiné devient une patte : des points réguliers, reliés au corps par le plus proche. */
const shape = pts => {
  let m = 0; for (const p of pts) m = Math.max(m, Math.hypot(...p)); const k = m > MAX ? MAX / m : m < MIN ? MIN / Math.max(.05, m) : 1, l = pts.map(p => [p[0] * k, p[1] * k]); let near = l[0]; for (const p of l) if (Math.hypot(...p) < Math.hypot(...near)) near = p; const out = [l[0]]; for (let i = 1; i < l.length; i++) { let a = out.at(-1), d = Math.hypot(l[i][0] - a[0], l[i][1] - a[1]); while (d >= .3 && out.length < 90) { a = [a[0] + (l[i][0] - a[0]) * .3 / d, a[1] + (l[i][1] - a[1]) * .3 / d]; out.push(a); d = Math.hypot(l[i][0] - a[0], l[i][1] - a[1]); } } out.push(l.at(-1)); const far = Math.max(MIN, ...out.map(p => Math.hypot(...p)));
  return { pts: out, ink: out.length * .3, rod: near, far, spike: clamp(1.15 - out.filter(p => Math.hypot(...p) > far * .82).length / out.length * 1.6, 0, 1) };
};
const ring = (r, n = 22) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r]), stick = r => [[0, 0], [r, 0]], hook = r => [[0, 0], [r * .6, 0], [r, .25 * r], [r * .95, .6 * r]], whirl = r => Array.from({ length: 46 }, (_, i) => [Math.cos(i / 45 * 12.6) * r * (.4 + .6 * i / 45), Math.sin(i / 45 * 12.6) * r * (.4 + .6 * i / 45)]);

/** Le bloc : même physique pour tous. */
class Walker {
  constructor(K, x = 0) { this.K = K; this.t = 0; this.x = x; this.y = 3; this.vx = 0; this.vy = 0; this.a = 0; this.grow = 1; this.leg = shape(ring(1.45)); this.done = 0; this.ev = []; this.stuck = 0; this.touch = 0; this.far = x; this.free = 0; this.fell = {}; this.got = new Set(); this.turbo = 0; this.jump = -9; this.deck = null; this.wet = false; }
  draw(pts) { this.leg = shape(pts); this.grow = .15; this.free = this.t; this.far = this.x; this.ev.push('pattes'); }
  to_(t) { while (this.t < t - 1e-6) this.step(DT); }
  /** Le sol sous x, pour lui : les dalles tombées n'y sont plus, l'étage compte s'il est monté dessus. */
  h(x) { const K = this.K, i = clamp((x + 30) * RES | 0, 0, K.H.length - 1), k = K.S[i]; if (k === 1) { const s = K.under(K.slabs, x); if (s && !(this.t > (this.fell[s.i] ?? 1e9))) return s.y; } else if (k === 2) { const s = K.under(K.decks, x); if (s && this.above(s)) return s.y; } return K.H[i]; }
  above(s) { return this.deck?.s === s ? this.deck.up : this.leg.far > TALL; }
  roof(x) { const K = this.K; for (const r of K.roofs) if (x > r.a && x < r.b) return { a: r.a, b: r.b, y: K.low(r, this.t), r }; const s = K.under(K.decks, x); return s && !this.above(s) ? { a: s.a, b: s.b, y: s.u } : null; }
  step(dt) {
    this.t += dt; const K = this.K, L = this.leg, S = K.under(K.surf, this.x), mud = S?.k === 'boue', ice = S?.k === 'glace', belt = S?.k === 'tapis' ? S.v : 0; let w = this.done ? 2.4 : 6.6 / (.62 + .25 * L.far + .0021 * L.ink * L.far * L.far); if (!mud && !ice) w *= 1 - .27 * L.spike; if (mud) w *= 1 / (1.12 + .075 * L.ink); if (this.t < this.turbo) w *= 1.5; this.grow = Math.min(1, this.grow + dt * 4); this.a += w * dt; this.vy -= G * dt;
    const D = K.under(K.decks, this.x + B) ?? K.under(K.decks, this.x - B); if (!D) this.deck = null; else if (this.deck?.s !== D) this.deck = { s: D, up: this.y - B > D.y - .9 };
    // Dans l'eau : on flotte, et plus la patte brasse large, plus elle pousse
    const W = K.under(K.pools, this.x), sub = W ? clamp((W.y - this.y + B) / (2 * B), 0, 1) : 0; if (sub > 0) { if (!this.wet) { this.wet = true; this.ev.push('plouf'); } this.vy += G * 1.9 * sub * dt; this.vy *= 1 - 3.5 * dt * sub; this.vx += ((1 + 3.2 * L.far * clamp(L.ink / 26, .12, 1)) - this.vx) * Math.min(1, dt * 3); } else if (!W) this.wet = false;
    this.y += this.vy * dt; const R = this.world(); let up = 0, at = null; for (const p of R) { const d = this.h(this.x + p[0]) - (this.y + p[1]); if (d > 0 && d < CLIMB + .2 * (1 - this.grow) && d > up) { up = d; at = p; } }
    const low = Math.max(this.h(this.x - B * .8), this.h(this.x), this.h(this.x + B * .8)) - (this.y - B); let rub = false; if (low > up && low < .8) { up = low; at = null; rub = true; }
    if (up > 0) {
      this.y += up; if (this.vy < -9) this.ev.push('pose'); if (this.vy < -7 && !mud && !ice && this.t - this.jump > 1.2) this.vx *= .86; const pad = K.under(K.pads, this.x) ?? (at && K.under(K.pads, this.x + at[0])); this.vy = clamp(at ? w * at[0] * .55 : 0, 0, 3.2); this.touch = this.t; const grip = sub > .3 ? 4 : ice ? .5 + 15 * L.spike : mud ? 9 : 16, X = this.x + (at?.[0] ?? 0), d = K.under(K.slabs, X); if (at) this.vx += (w * -at[1] + belt - this.vx) * Math.min(1, dt * grip); else if (rub) this.vx += (belt - this.vx) * Math.min(1, dt * (ice ? .3 : mud ? 4 : 15));
      if (ice) this.vx -= clamp((K.h(this.x + .6) - K.h(this.x - .6)) / 1.2, -1, 1) * G * .5 * dt; if (d && this.fell[d.i] === undefined && this.t > 0) { this.fell[d.i] = this.t + d.d; this.ev.push('craque'); } if (pad && this.t - this.jump > .35 && !this.done) { this.jump = this.t; this.vy = pad.v; this.vx = Math.max(this.vx, pad.go); this.fly = pad.go; this.pad = pad; this.ev.push('saut'); }
    } else if (this.fly && this.t - this.jump < 1.1) { if (this.vy < pad0(this)) this.vx = Math.max(this.vx, this.fly * .8); } else this.fly = 0;
    this.vx = clamp(this.vx, -5, 21); let dx = this.vx * dt; const roof = this.roof(this.x + B) ?? this.roof(this.x - B);
    if (roof) { if (this.y + B > roof.y - .02) { if (this.x + B < roof.a + .4) { dx = Math.min(dx, 0); this.vx = Math.min(this.vx, 0); this.x = Math.min(this.x, roof.a - B); this.bump = this.t; } else { this.y = roof.y - B - .02; this.vy = Math.min(0, this.vy); if (roof.r?.per) { const k = (this.y - this.h(this.x) + .1) / L.far; if (k < this.grow) { if (L.far > 1.7) { const k = 1.36 / L.far; this.leg = shape(L.pts.map(p => [p[0] * k, p[1] * k])); this.cut = this.t; this.ev.push('presse'); } this.grow = Math.max(.35, Math.min(1, k)); } } this.a -= w * dt * .85; dx *= .15; this.bump = this.t; } } }
    if (this.grow > .5) for (const s of K.saws) { if (Math.abs(s.x - this.x) > 5) continue; const Y = K.saw(s, this.t); if (R.some(p => Math.hypot(this.x + p[0] - s.x, this.y + p[1] - Y) < s.r)) { const k = 1.36 / L.far; this.leg = shape(L.pts.map(p => [p[0] * k, p[1] * k])); this.grow = .7; this.vx *= .3; this.cut = this.t; this.ev.push('coupe'); break; } }
    for (let i = 0; i < K.bolts.length; i++) { const s = K.bolts[i]; if (Math.abs(s.x - this.x) > 5 || this.got.has(i)) continue; if (Math.hypot(s.x - this.x, s.y - this.y) < 1.7 || R.some(p => Math.hypot(this.x + p[0] - s.x, this.y + p[1] - s.y) < .85)) { this.got.add(i); this.turbo = this.t + 2.6; this.ev.push('eclair'); } }
    let push = 0; for (const p of R) { const X = this.x + p[0], Yp = this.y + p[1]; if (this.h(X) - Yp <= CLIMB) continue; for (let e = .1; e <= .7; e += .1) if (this.h(X - e) - Yp <= CLIMB) { push = Math.max(push, e); break; } } if (push && this.grow > .9) { this.x -= Math.min(push, 9 * dt); this.vx = Math.min(this.vx, .3); dx = 0; this.bump = this.t; }
    if (dx > 0) { let hit = this.h(this.x + B + dx) - (this.y - B) > .3; if (!hit) for (const p of R) { const X = this.x + p[0]; if (this.h(X + dx) - (this.y + p[1]) > CLIMB && this.h(X) <= this.y + p[1] + CLIMB) { hit = true; break; } } if (hit) { dx = 0; this.vx = Math.min(this.vx, .6); this.bump = this.t; } }
    this.x += dx; if (this.x > this.far + .8) { this.far = this.x; this.free = this.t; } this.stuck = this.t - this.free; if (!this.done && this.x >= K.end) { this.done = this.t; this.ev.push('fin'); } if (this.x > K.end + 34) this.x = K.end + 34;
  }
  /** Les deux pattes, à un demi-tour l'une de l'autre, tournées et à l'échelle. */
  world() { const c = Math.cos(-this.a) * this.grow, s = Math.sin(-this.a) * this.grow, o = []; for (const p of this.leg.pts) { const x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c; o.push([x, y], [-x, -y]); } return o; }
}
/** Lancé par un ressort, il ne file vers l'avant qu'une fois assez haut. */
const pad0 = m => m.pad.v > 18 ? 9 : 99;
/** Ce qui passe bien sur chaque terrain. */
const best = { plat: () => ring(2.9), marches: () => ring(2.9), descente: () => ring(2.6), mur: () => stick(3.5), tunnel: () => ring(1.55), trous: () => ring(2.8), bosses: () => ring(2.7), pente: () => ring(2.6), dents: () => ring(2.8), glace: () => stick(3), boue: () => stick(3.2), eau: () => whirl(3), tapis: () => ring(2.9), ressort: () => ring(2.6), gouffre: () => ring(2.6), dalles: () => ring(2.9), presse: () => ring(1.5), scies: () => ring(1.45), etage: () => stick(3.5) }, poor = () => [stick(1.6), hook(2.2), ring(1.5), stick(3.4)];
/** Ce qu'on lui souffle quand il reste coincé. */
const HINT = { tunnel: 'Trop hautes', presse: 'Trop hautes', etage: 'Longues dessus, courtes dessous', mur: 'Un long trait grimpe mieux', gouffre: 'Plus longues', dalles: 'Plus longues', trous: 'Plus longues', glace: 'Ça glisse, fais des pointes', boue: 'Ça colle, un seul trait', eau: 'Remplis la feuille, ça rame mieux' };
const f2 = v => Math.round(v * 100) / 100, pack = (m, t) => [Math.round(t), f2(m.x), f2(m.y), f2(m.a), m.done ? 1 : 0], thin = pts => { const n = Math.max(1, Math.ceil(pts.length / 28)); return pts.filter((_, i) => i % n === 0 || i === pts.length - 1).map(p => p.map(f2)); };
/** Un robot regarde le terrain qui vient, avec un temps de retard, et change de pattes. */
const brain = (m, level, r) => {
  let k = '', at = 0, wait = 0; const fit = k => k === 'etage' && (m.deck?.up || m.K.under(m.K.decks, m.x + 1)) ? m.deck?.up ? ring(2.9) : ring(1.5) : best[k]();
  return t => {
    const q = m.K.kind(m.x + 4 + level * 2).k, n = q === 'etage' && m.deck?.up ? 'plat' : q; if (n !== k && !wait) { wait = t + .2 + (1 - level) * (.5 + 3.4 * r()); at = n; } if (wait && t > wait) { wait = 0; k = at; const p = r() > .3 + level * .68 ? r.pick(poor()) : fit(k); const z = 1 + (r() - .5) * (1 - level) * .3; m.draw(p.map(q => [q[0] * z, q[1] * z])); return true; }
    if (m.stuck > 1.1 + (1 - level) * 1.8 && t > (m.fix ?? 0)) { m.fix = t + 1.6; const here = m.K.kind(m.x + 1.5).k; m.draw(m.roof(m.x + 3) || m.K.under(m.K.roofs, m.x + 3) ? ring(1.45) : r.pick([fit(here), best.mur(), best.marches()])); return true; } return false;
  };
};

/** Le fond : des tours, des collines, des sapins ou des nuages, selon la course. */
const scene = (c, k, x, y, vh, q) => {
  c.fillStyle = T.cell; c.globalAlpha = .5; const h = 2 + q * 4.5; if (k === 0) { rrect(c, x, y - h, 5.6, h + vh, .7); c.fill(); } else if (k === 1) { c.beginPath(); c.ellipse(x + 3, y + 2.5, 5 + q * 2, 3 + h * .8, 0, 0, 7); c.fill(); c.fillRect(x - 2, y + 2.5, 11, vh); } else if (k === 2) { c.fillRect(x, y + 1, 7.05, vh); for (let i = 0; i < 3; i++) { const w = 2.5 - i * .55, Y = y + 1.4 - i * (1 + q * .5); c.beginPath(); c.moveTo(x + 3.4 - w, Y); c.lineTo(x + 3.4, Y - 2.4 - q); c.lineTo(x + 3.4 + w, Y); c.fill(); } } else { const Y = y - h * .9; for (const [a, b, r] of [[0, 0, 1.1], [1.3, -.6, 1.5], [2.8, 0, 1.2]]) { c.beginPath(); c.arc(x + a + 1, Y + b, r, 0, 7); c.fill(); } } c.globalAlpha = 1;
};
/** Les panneaux, un signe par épreuve, dans un carré de deux de côté. */
const way = (...l) => c => { for (const p of l) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } };
const ICON = {
  marches: way([[-.65, .5], [-.65, .2], [-.2, .2], [-.2, -.15], [.25, -.15], [.25, -.5], [.65, -.5]]), mur: way([[-.65, .55], [0, .55], [0, -.55], [.65, -.55]]), ressort: way([[-.5, .55], [.5, .55]], [[-.3, .35], [.3, .15], [-.3, -.05]], [[0, -.2], [0, -.65]], [[-.25, -.42], [0, -.68], [.25, -.42]]), tunnel: way([[-.6, .55], [-.6, 0], [-.35, -.4], [0, -.55], [.35, -.4], [.6, 0], [.6, .55]]), presse: way([[-.55, -.1], [.55, -.1]], [[0, -.65], [0, -.15]], [[-.55, .55], [.55, .55]]), scies: c => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = i % 2 ? .42 : .66; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); },
  etage: way([[-.6, .5], [.6, .5]], [[-.3, -.1], [.6, -.1]], [[-.3, -.1], [-.3, -.1]], [[-.6, .15], [-.35, -.45], [0, -.6]]), glace: way([[0, -.62], [0, .62]], [[-.54, -.31], [.54, .31]], [[-.54, .31], [.54, -.31]]), boue: c => { c.beginPath(); c.moveTo(0, -.6); c.bezierCurveTo(.2, -.2, .48, 0, .48, .25); c.arc(0, .22, .48, 0, Math.PI); c.bezierCurveTo(-.48, 0, -.2, -.2, 0, -.6); c.fill(); }, eau: way([[-.65, -.2], [-.32, -.42], [0, -.2], [.32, -.42], [.65, -.2]], [[-.65, .3], [-.32, .08], [0, .3], [.32, .08], [.65, .3]]), tapis: way([[-.5, -.4], [-.1, 0], [-.5, .4]], [[.1, -.4], [.5, 0], [.1, .4]]), trous: way([[-.65, -.2], [-.25, -.2], [-.25, .45], [.25, .45], [.25, -.2], [.65, -.2]]), gouffre: way([[-.65, .4], [-.4, .4]], [[.4, .4], [.65, .4]], [[-.5, .1], [-.25, -.4], [.1, -.5], [.4, -.05]], [[.12, -.08], [.42, 0], [.52, -.3]]), dalles: way([[-.6, -.2], [-.2, -.2]], [[-.02, .1], [.3, .25]], [[.3, .55], [.62, .45]]), bosses: way([[-.65, .3], [-.45, -.2], [-.2, .3], [.1, -.35], [.35, .3], [.65, -.1]]), pente: way([[-.6, .5], [.6, .5], [.6, -.45], [-.6, .5]]), dents: way([[-.65, .4], [-.2, -.3], [-.2, .4], [.2, -.3], [.2, .4], [.62, -.3], [.62, .4]]),
};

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
    const g = this.g, m = this.me, n = performance.now(); for (const e of m.ev) { if (e === 'pattes') { g.sfx('pop', { vol: .7 }); g.buzz('click'); this.pop = n; } else if (e === 'pose') { g.sfx('place', { vol: .4, rate: .8 }); g.buzz('tick'); this.dust(m.x, m.h(m.x), 6); } else if (e === 'saut') { g.sfx('zap', { vol: .6 }); g.buzz('click'); this.boing = [m.pad, n]; } else if (e === 'plouf') { g.sfx('splash', { vol: .6 }); this.dust(m.x, m.y - B, 10); } else if (e === 'craque') { g.sfx('crash', { vol: .22, rate: 1.3 }); } else if (e === 'coupe' || e === 'presse') { g.sfx(e === 'coupe' ? 'slice' : 'boom', { vol: .8 }); g.buzz('fall'); g.fx.shake(11); this.dust(m.x + 1, m.y + 2, 12); this.g.cast({ l: thin(m.leg.pts) }); g.fx.text(g.W / 2, this.V.y + this.V.h * .2, e === 'coupe' ? 'Pattes coupées' : 'Pattes aplaties', { size: 26, color: COL[1] }); } else if (e === 'eclair') { g.sfx('steal', { vol: .5 }); chord(4, 3, .6); g.buzz('click'); } else if (e === 'fin') { g.sfx('win', { vol: .7 }); g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); } } m.ev.length = 0;
    if (Math.abs(m.x - (this.stp ?? 0)) > 2.6 && m.touch === m.t) { this.stp = m.x; g.sfx('tap', { vol: .12, rate: .7 + Math.random() * .2 }); this.dust(m.x - .5, m.h(m.x - .5), 2); } if (m.stuck > 1.6 && n - (this.told ?? 0) > 3500 && !m.done) { this.told = n; const k = this.K.kind(m.x + 1.5).k; g.fx.text(g.W / 2, this.V.y + this.V.h * .2, m.roof(m.x + 2.5) ? 'Trop hautes' : HINT[k] ?? 'Change de pattes', { size: 24 }); g.sfx('warn', { vol: .4 }); }
  }
  dust(x, y, n) { for (let i = 0; i < n && this.bits.length < 50; i++) this.bits.push({ x, y, vx: (Math.random() - .7) * 5, vy: Math.random() * 4, t: 0, s: .12 + Math.random() * .16 }); }
  draw(c, dt, t) {
    const g = this.g, m = this.me, now = performance.now(); if (this.rob && g.live() && this.rob(t)) g.cast?.({ l: thin(m.leg.pts) });
    if (t > 0 && g.live() && g.plays) { m.to_(t); this.events(); if (now - this.said > 80) { this.said = now; if (!m.done) g.score(Math.floor(clamp(m.x / this.K.end, 0, .999) * 1000)); g.cast(pack(m, g.now())); } }
    let w = m, id = g.id; if (!g.plays || m.done && t > m.done + 2) { const k = g.foes().filter(i => this.gh[i] && !this.gh[i].at(-1)[4]).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0], q = k !== undefined && this.ghost(k); if (q) { w = { x: q[1], y: q[2] }; id = k; } }
    const V = this.V, u = this.u, vw = V.w / u, vh = V.h / u; this.cx += (w.x - this.cx) * (Math.abs(w.x - this.cx) > 20 ? 1 : Math.min(1, dt * 9)); const H = x => w === m ? m.h(x) : this.K.h(x), gy = Math.max(H(w.x), H(w.x + 5) - 1, w.y - 5); this.cy += (gy - this.cy) * Math.min(1, dt * 3.2);
    c.save(); rrect(c, V.x, V.y, V.w, V.h, 16); c.clip(); c.fillStyle = T.panel; c.fillRect(V.x, V.y, V.w, V.h); c.translate(V.x + V.w * .36, V.y + V.h * .72); c.scale(u, u); this.world(c, vw, vh, dt, now); c.restore(); if (g.demo) return; this.line(c); this.pad(c, now, t);
  }
  world(c, vw, vh, dt, now) {
    const K = this.K, g = this.g, X = x => x - this.cx, Y = y => -(y - this.cy), x0 = this.cx - vw * .36 - 1, x1 = this.cx + vw * .64 + 1, base = vh * .3 + 1; c.lineJoin = 'round'; { const slow = this.cx * .55; for (let i = Math.floor((x0 - slow) / 7) - 1; i * 7 + slow < x1 + 7; i++) scene(c, K.scene, X(i * 7 + slow), base - vh * .34, vh, Math.abs(Math.sin(i * 12.9)) * 43 % 1); }
    const back = T.dark ? '#39404A' : '#C4CAD3', P = K.pts; let a = 0, b = P.length - 1; while (a < b - 1 && P[a + 1][0] < x0) a++; while (b > a + 1 && P[b - 1][0] > x1) b--; // le sol d'un seul tenant, coiffé morceau par morceau de sa couleur
    c.beginPath(); c.moveTo(X(P[a][0]), base + 9); for (let i = a; i <= b; i++) c.lineTo(X(P[i][0]), Y(P[i][1])); c.lineTo(X(P[b][0]), base + 9); c.closePath(); c.fillStyle = back; c.fill(); c.save(); c.clip(); c.lineWidth = 1;
    K.seg.forEach((s, i) => { const e = K.seg[i + 1]?.a ?? 1e4; if (e < x0 || s.a > x1) return; const L = P.filter(p => p[0] >= s.a - 1e-6 && p[0] <= e + 1e-6); if (!L.length || L[0][0] > s.a + .01) L.unshift([s.a, K.h(s.a + .06)]); if (L.at(-1)[0] < e - .01) L.push([Math.min(e, x1 + 9), K.h(Math.min(e, x1 + 9) - .06)]); c.beginPath(); L.forEach((p, j) => j ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.strokeStyle = COL[KIND[s.k]]; c.stroke(); }); c.restore();
    this.things(c, X, Y, x0, x1, base, now);
    { const e = X(K.end); if (e < vw && e > -vw) { const y = Y(K.h(K.end)); for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) { c.fillStyle = (i + j) % 2 ? T.ink : T.dark ? '#59606B' : '#FFFFFF'; c.fillRect(e + i * .5, y - 6 + j * .5, .5, .5); } } }
    for (const id of g.others) { const q = this.ghost(id); if (!q || q[1] < x0 - 4 || q[1] > x1 + 4) continue; const leg = this.legs[id]; if (!leg && now - (this.ask ?? 0) > 1500) { this.ask = now; g.to(id, { ask: 1 }); } this.guy(c, X(q[1]), Y(q[2]), q[3], leg ?? (this.std ??= shape(ring(1.45))), 1, id, .42, now); }
    if (g.plays) { const m = this.me; this.guy(c, X(m.x), Y(m.y), m.a, m.leg, m.grow * (1 + .12 * Math.sin(clamp((now - (this.pop ?? 0)) / 260, 0, 1) * Math.PI)), g.id, 1, now, m.stuck > .8); }
    this.over(c, X, Y, x0, x1, back, now);
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > .5) return false; c.globalAlpha = .5 * (1 - b.t * 2); dot(c, X(b.x), Y(b.y), b.s * (1 + b.t), T.sub); return true; }); c.globalAlpha = 1;
  }
  /** Ce qui se dessine derrière les coureurs : panneaux, sols spéciaux, dalles, ressorts, éclairs. */
  things(c, X, Y, x0, x1, base, now) {
    const K = this.K, m = this.me, t = this.g.t(), on = s => s.b > x0 && s.a < x1; for (const s of K.seg) { if (!ICON[s.k] || s.a < x0 - 3 || s.a > x1 + 3) continue; const x = X(s.a + .6), y = Y(K.H[clamp((s.a + .6 + 30) * RES | 0, 0, K.H.length - 1)]); box(c, x - .1, y - 3, .2, 3, .05, T.sub); box(c, x - 1, y - 4.7, 2, 2, .42, COL[KIND[s.k]]); c.save(); c.translate(x, y - 3.7); c.strokeStyle = c.fillStyle = KIND[s.k] === 3 || KIND[s.k] === 4 ? '#16181D' : '#fff'; c.lineWidth = .2; c.lineCap = c.lineJoin = 'round'; ICON[s.k](c); c.restore(); }
    for (const s of K.surf) { if (!on(s)) continue; const l = []; for (let x = Math.max(s.a, x0 - 1); x < Math.min(s.b, x1 + 1); x += .4) l.push([X(x), Y(K.h(x + .02))]); if (l.length < 2) continue; const path = dy => { c.beginPath(); l.forEach((p, i) => i ? c.lineTo(p[0], p[1] + dy) : c.moveTo(p[0], p[1] + dy)); }; c.lineCap = 'butt';
      if (s.k === 'boue') { path(.12); c.strokeStyle = '#7A5238'; c.lineWidth = .85; c.stroke(); for (let i = Math.ceil(s.a / 1.7); i * 1.7 < s.b - .5; i++) { const x = i * 1.7; if (x > x0 && x < x1) dot(c, X(x), Y(K.h(x)) + .05 + (i % 3) * .06, .3 + (i % 2) * .12, i % 2 ? '#8E6244' : '#6B4630'); } }
      else if (s.k === 'glace') { path(.16); c.strokeStyle = T.dark ? '#9CCBE0' : '#BFE3F2'; c.lineWidth = .75; c.stroke(); path(-.14); c.strokeStyle = '#FFFFFF'; c.lineWidth = .16; c.setLineDash([1.6, 1.1, .5, 1.9]); c.stroke(); c.setLineDash([]); }
      else { path(.22); c.strokeStyle = '#2B2F37'; c.lineWidth = .8; c.stroke(); path(.22); c.strokeStyle = COL[s.v > 0 ? 3 : 1]; c.lineWidth = .34; c.setLineDash([.55, .85]); c.lineDashOffset = -t * s.v; c.stroke(); c.setLineDash([]); } }
    for (const s of K.pads) { if (!on(s)) continue; const u = this.boing?.[0] === s ? clamp((now - this.boing[1]) / 380, 0, 1) : 1, h = .5 + Math.sin(u * 9) * (1 - u) * .7, w = s.b - s.a, x = X(s.a), y = Y(s.y); for (const d of [.25, .75]) line(c, T.sub, .16, ...Array.from({ length: 5 }, (_, i) => [x + w * d + (i % 2 ? .22 : -.22), y - h * i / 4])); box(c, x + .1, y - h - .3, w - .2, .42, .2, COL[1]); }
    for (const s of K.slabs) { if (!on(s)) continue; const f = m.fell[s.i], e = f === undefined ? 0 : t - f, y = Y(s.y) + (e > 0 ? e * e * 17 : 0); if (e > .8) continue; const j = f !== undefined && e < 0 ? Math.sin(now / 16) * .05 : 0; c.save(); c.translate(X((s.a + s.b) / 2) + j, y + .28); c.rotate(e > 0 ? e * (s.i % 2 ? .9 : -.9) : 0); box(c, -(s.b - s.a) / 2 + .07, -.28, s.b - s.a - .14, .62, .16, f === undefined ? COL[3] : COL[7]); c.restore(); if (e <= 0) line(c, T.sub, .1, [X((s.a + s.b) / 2), y + .6], [X((s.a + s.b) / 2), y + 2.7]); }
    K.bolts.forEach((s, i) => { if (s.x < x0 - 2 || s.x > x1 + 2 || m.got.has(i)) return; const x = X(s.x), y = Y(s.y + Math.sin(now / 400 + i) * .14); dot(c, x, y, .72, COL[3]); c.fillStyle = '#16181D'; c.beginPath(); for (const [a, b] of [[.12, -.5], [-.34, .1], [-.04, .1], [-.14, .5], [.34, -.12], [.04, -.12]]) c.lineTo(x + a, y + b); c.fill(); });
    for (const s of K.decks) { if (!on(s)) continue; const top = Y(s.y); for (let x = s.a + .4; x <= s.b; x += (s.b - s.a - .8) / 3) box(c, X(x) - .17, top + .2, .34, Math.max(.1, Y(K.h(x)) - top - .2), .1, T.sub); box(c, X(s.a), top, s.b - s.a, s.y - s.u, .17, COL[KIND.etage]); }
    c.lineWidth = 1;
  }
  /** Et devant eux : l'eau, les plafonds, les presses, les scies. */
  over(c, X, Y, x0, x1, back, now) {
    const K = this.K, t = this.g.t(), P = K.pts; for (const w of K.pools) { if (w.b < x0 || w.a > x1) continue; const top = Y(w.y), wave = x => top + Math.sin(x * 1.5 + now / 420) * .1; c.beginPath(); c.moveTo(X(w.a), Y(w.y)); for (let x = w.a; x <= w.b; x += .6) c.lineTo(X(x), wave(x)); for (let i = P.length - 1; i >= 0; i--) if (P[i][0] >= w.a && P[i][0] <= w.b) c.lineTo(X(P[i][0]), Math.max(top, Y(P[i][1]))); c.closePath(); c.globalAlpha = .5; c.fillStyle = COL[2]; c.fill(); c.globalAlpha = 1; c.beginPath(); for (let x = w.a + .5; x <= w.b - .7; x += .6) c.lineTo(X(x), wave(x)); c.strokeStyle = '#EAF4F8'; c.lineWidth = .14; c.stroke(); }
    for (const r of K.roofs) { if (r.b < x0 || r.a > x1) continue; const y = Y(K.low(r, t)), w = r.b - r.a, x = X(r.a); if (!r.per) { rrect(c, x, y - 40, w, 40, .6); c.fillStyle = back; c.fill(); box(c, x, y - .5, w, .5, .25, COL[KIND.tunnel]); continue; } box(c, x + w / 2 - .45, y - 40, .9, 39, .1, T.sub); box(c, x, y - 1.9, w, 1.9, .3, T.dark ? '#59606B' : '#3B414C'); c.save(); rrect(c, x, y - .62, w, .62, .2); c.clip(); c.fillStyle = COL[3]; c.fillRect(x, y - .7, w, .8); c.strokeStyle = '#16181D'; c.lineWidth = .34; c.lineCap = 'butt'; for (let i = -1; i < w / .8 + 1; i++) { c.beginPath(); c.moveTo(x + i * .8, y + .1); c.lineTo(x + i * .8 + .7, y - .7); c.stroke(); } c.restore(); }
    for (const s of K.saws) { if (s.x < x0 - 2 || s.x > x1 + 2) continue; const x = X(s.x), y = Y(K.saw(s, t)); box(c, x - .1, y - 40, .2, 40, .05, T.sub); c.save(); c.translate(x, y); c.rotate(now / 90); c.fillStyle = T.dark ? '#C9CED7' : '#868C96'; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, q = i % 2 ? s.r * .8 : s.r * 1.06; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); dot(c, 0, 0, s.r * .42, COL[1]); dot(c, 0, 0, s.r * .16, '#fff'); c.restore(); }
  }
  guy(c, x, y, a, leg, k, id, alpha, now, sad) {
    const col = COL[SLOT[id]], draw = (e, tone) => { c.save(); c.translate(x, y); c.rotate(a + e); c.scale(k, -k); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = tone; c.lineWidth = .3; c.beginPath(); c.moveTo(0, 0); c.lineTo(...leg.rod); c.stroke(); c.lineWidth = .52; c.beginPath(); trace(c, leg.pts); c.stroke(); c.restore(); };
    c.save(); c.globalAlpha = alpha; if (id === this.g.id && this.me.turbo > this.me.t) { const u = this.me.turbo - this.me.t; for (let i = 1; i < 4; i++) { c.globalAlpha = Math.min(.3, u * .4) / i; box(c, x - B - i * .7, y - B + i * .12, 1.4, 2 * B - i * .24, .3, COL[3]); } c.globalAlpha = alpha; } draw(Math.PI, T.dark ? '#8A93A0' : '#7B828D'); c.save(); c.translate(x, y); c.scale(1 / this.u, 1 / this.u); block(c, -B * this.u, -B * this.u, 2 * B * this.u, SLOT[id]); c.restore(); eyes(c, x + .3, y - .25, .3, sad ? 0 : .8, sad ? .8 : 0); draw(0, T.ink); dot(c, x, y, .26, col); dot(c, x, y, .12, '#fff'); c.restore();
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
  how: 'Change de dessin quand le terrain change, les panneaux préviennent. Un rond roule vite, un long trait grimpe et accroche sur la glace ou dans la boue, de petites pattes passent sous les plafonds et les scies, un gribouillis rame dans l\'eau. Chaque course tire ses épreuves au sort.',
  art: Q(7.5, 6, 9, 'R') + L('M12 10.500L18.500 18V21.500', 'K', 2.6) + L('M12 10.500L5.500 3V1.800', 'K', 2.6),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 15000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Doodle(g),
  bot(b) {
    const m = new Walker(new Track(b.seed), -b.ids.indexOf(b.id) * .5), think = brain(m, b.level, b.rng); let said = 0, over = false; return {
      on(f, d) { if (d?.ask) b.to(f, { l: thin(m.leg.pts) }); },
      tick(t) { if (t <= 0 || !b.live()) return; if (!over && think(t)) b.cast({ l: thin(m.leg.pts) }); m.to_(t); if (m.ev.some(e => e === 'coupe' || e === 'presse')) b.cast({ l: thin(m.leg.pts) }); if (m.ev.includes('fin')) { over = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } m.ev.length = 0; if (t - said > .09) { said = t; if (!over) b.score(Math.floor(clamp(m.x / m.K.end, 0, .999) * 1000)); b.cast(pack(m, b.now())); } },
    };
  },
};
pattes.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { const none = () => { }; v = new Doodle({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 21, plays: true, demo: true, W: 100, H: 100, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', sfx: none, note: none, buzz: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.V = { x: 0, y: 0, w: 100, h: 100 }; v.u = 6.2; v.me.x = 6; v.cx = 6; v.rob = brain(v.me, 1, rng(3)); v.me.t = 0; } was = t; v.draw(c, .033, t + .01); }]; })();
export { Walker, Track, brain, best };
