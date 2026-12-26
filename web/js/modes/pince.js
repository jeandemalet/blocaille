import { chord } from '../core/audio.js';
import { l as L, o as O, p as P } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, turn, tint, seat, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb, tilt } from '../core/gl.js';
import { ease, rng, mix, sac } from '../core/util.js';
import { fence, stone } from './cogne.js';

/* ---------- La pince ----------
 * Une seule machine pour tous. On place sa pince, on la lâche, et on rapporte la prise dans son trou sans se faire bousculer. */
const DOWN = .44, UP = .4, HIGH = 3.3, HOLE = 1.15, STUN = 1.5, r2 = v => Math.round(v * 100) / 100, K = { fast: 1, one: false };
/** Les jouets : rayon, points, part du rayon où la prise tient, allure quand on le porte, fréquence. */
const TOY = [{ r: .5, v: 1, g: .8, w: .92, f: 9 }, { r: .6, v: 2, g: .72, w: .85, f: 7 }, { r: .72, v: 3, g: .6, w: .75, f: 5 }, { r: .98, v: 5, g: .44, w: .55, f: 2.2 }, { r: .46, v: 6, g: .74, w: .8, f: 0 }, { r: .56, v: -2, g: 1.1, w: 1, f: 2.6 }], BOMB = 5, GEM = 4;
class Machine extends World {
  constructor(o) { super(o); this.toys = new Map(); this.pit = new Map(); }
  pace(b) { if (b.st > 0 || b.c) return 0; const e = b.q && this.toys.get(b.q); return this.v * (b.push ?? 1) * (e ? TOY[e.k].w : 1); }
  press(b) { if (b.c || b.q || b.st > 0) return; b.c = 1; b.ct = 0; this.ev.push(['drop', b]); }
  step(dt) { super.step(dt); for (const b of this.l) { b.st = Math.max(0, (b.st ?? 0) - dt); if (!b.c) continue; b.ct += dt; if (b.c === 1 && b.ct >= DOWN) { b.c = 2; b.ct = 0; this.ev.push(['grab', b]); } else if (b.c === 2 && b.ct >= UP) { b.c = 0; b.cd = .1; } } }
  /** Les jouets au repos, du plus ancien au plus récent : chacun se pose sur ceux d'avant. */
  settle() { const l = []; for (const e of this.toys.values()) { if (e.who != null) continue; const r = TOY[e.k].r; let y = r; for (const o of l) { const q = (r + TOY[o.k].r) * .93, dx = o.x - e.x, dz = o.z - e.z, d = dx * dx + dz * dz; if (d < q * q) y = Math.max(y, o.y + Math.sqrt(q * q - d)); } e.y = y; l.push(e); } return l; }
  /** Le premier jouet que rencontre une pince qui descend là. */
  under(x, z) { let best = null, top = -1; for (const e of this.toys.values()) { if (e.who != null) continue; const r = TOY[e.k].r, d = Math.hypot(e.x - x, e.z - z); if (d > r + .12) continue; const y = e.y + Math.sqrt(Math.max(0, r * r - d * d)); if (y > top) { top = y; best = [e, d]; } } return best && [...best, top]; }
  holds(u) { return u[1] < TOY[u[0].k].r * TOY[u[0].k].g + .12; }
  /** Une place dans la machine, hors des trous. */
  fit(x, z, r) { for (let i = 0; i < 3; i++) { for (const [X, Z] of this.pit.values()) { const dx = x - X, dz = z - Z, d = Math.hypot(dx, dz) || .01, q = HOLE + r + .12; if (d < q) { x = X + dx / d * q; z = Z + dz / d * q; } } const d = Math.hypot(x, z), m = this.R - r - .1; if (d > m) { x *= m / d; z *= m / d; } } return [r2(x), r2(z)]; }
  put(id, x, z) { const e = this.toys.get(id); if (!e) return; this.toys.delete(id); Object.assign(e, { x, z, who: null }); this.toys.set(id, e); }
  /** Ce que raconte l'hôte ; pareil chez tous. */
  apply(d) {
    if (d.n) for (const [id, k, x, z] of d.n) this.toys.set(id, { id, k, x, z, y: 0, who: null }); if (d.g) { const b = this.b.get(d.g[0]), e = this.toys.get(d.g[1]); if (e && b) { b.q = e.id; e.who = b.id; } } if (d.u) this.put(...d.u);
    if (d.p) { const b = this.b.get(d.p[0]); if (b) b.q = 0; this.put(...d.p.slice(1)); } if (d.o) { const b = this.b.get(d.o[0]); if (b) b.q = 0; this.toys.delete(d.o[1]); } if (d.m) { const b = this.b.get(d.m[0]); if (b) b.st = STUN; this.toys.delete(d.m[1]); for (const q of d.m[2]) this.put(...q); } if (d.n || d.g || d.u || d.p || d.o || d.m) this.settle();
  }
}
/** Le chargement de la machine : ce qui abonde cette fois-ci. */
const LOADS = [{}, { 3: 2.6, 0: .7 }, { 1: 2.4, 0: .6 }, { 0: 2.2, 2: .6 }, { 5: 2.4, 3: 1.8 }, { 2: 2.6, 1: .6 }];
/** Les trous font le tour de la machine, serrés d'un côté ou bien répartis selon la partie. */
const machine = (ids, seed) => { const n = ids.length, W = new Machine({ R: 5.9 + n * .72, acc: 26, v: 6.4, bump: .8 }); W.fix = true; const r = rng(mix(seed, 4400)), a0 = r() * TAU, arc = n > 4 ? TAU : r.pick([TAU, TAU, TAU * .62]), order = r.shuffle([...ids]), D = (W.R - HOLE - .35) * (n < 5 ? r.pick([1, 1, .62]) : 1); order.forEach((id, i) => { const a = a0 + i / (arc < TAU ? Math.max(1, n - 1) : n) * arc; W.pit.set(id, [Math.cos(a) * D, Math.sin(a) * D]); }); return W; };
const body = () => ({ r: .8, q: 0, c: 0, ct: 0, st: 0, push: 1 }), more = b => [b.c, r2(b.ct), b.push];

export const pince = {
  id: 'pince', name: 'La pince', cat: 'arenes', secs: 90, arena: true, referee: true, trio: true, rule: 'Place ta pince, lâche-la, puis rapporte le jouet dans ton trou.',
  how: 'Tous dans la même machine. Le bouton fait tomber la pince : si elle est bien centrée, elle tient ; trop au bord, le jouet glisse. Balle un point, canard deux, cube trois, gros ours cinq, diamant six. Rapporte ta prise dans le trou de ta couleur. Un bon coup de coude fait lâcher prise aux autres. La bombe coûte deux points et assomme ta pince. Les trous et les jouets changent à chaque partie.',
  art: L('M12 1V6', 'K', 2.200) + P('M8 5.500H16V8.500H8Z', 'R') + L('M9 8.500L5 12.500L8 17M15 8.500L19 12.500L16 17', 'K', 2.200) + O(12, 18.500, 4, 'Y'),
  server(s) {
    const W = machine(s.ids, s.seed), n = s.ids.length, want = 24 + n * 9, load = sac(s.seed, LOADS, 1)[0], bag = TOY.flatMap((e, k) => Array(Math.round(e.f * 2 * (load[k] ?? 1))).fill(k)); let id = 0, next = 0, gem = 9; const tell = d => { s.all(d); W.apply(d); };
    const some = (m, k) => { const l = []; for (let i = 0; i < m; i++) { const kind = k ?? s.rng.pick(bag), a = s.rng() * TAU, d = (W.R - 1) * Math.sqrt(s.rng()) * (.55 + s.rng() * .45), [x, z] = W.fit(Math.cos(a) * d, Math.sin(a) * d, TOY[kind].r); l.push([++id, kind, x, z]); } tell({ n: l }); };
    const loose = b => { const q = b.q; if (!q) return; const e = W.toys.get(q); b.q = 0; if (e) tell({ p: [b.id, q, ...W.fit(b.x, b.z, TOY[e.k].r)] }); };
    return judge(s, K, W, {
      seat: (i, j) => seat(n, j, W.R * .5), body, more, init() { some(want); some(1, GEM); }, gone(i) { const b = W.b.get(i); if (b) loose(b); }, hit(a, b, v) { if (v < 4.5) return; for (const e of [a, b]) if (e.q && W.t - (e.hurt ?? -9) > .7) { e.hurt = W.t; loose(e); } },
      ev(e) {
        if (e[0] !== 'grab') return; const b = e[1], u = W.under(b.x, b.z); if (!u) return; const [t, d] = u, r = TOY[t.k].r;
        if (t.k === BOMB) { const l = []; for (const o of W.toys.values()) { if (o === t || o.who != null) continue; const dx = o.x - t.x, dz = o.z - t.z, q = Math.hypot(dx, dz) || .01; if (q < 2.6) { const f = 2.6 - q * .7; l.push([o.id, ...W.fit(o.x + dx / q * f, o.z + dz / q * f, TOY[o.k].r)]); } } s.add(b.id, TOY[BOMB].v); tell({ m: [b.id, t.id, l] }); return; }
        if (W.holds(u)) tell({ g: [b.id, t.id] }); else { const a = d > .05 ? Math.atan2(t.z - b.z, t.x - b.x) : s.rng() * TAU; tell({ u: [t.id, ...W.fit(t.x + Math.cos(a) * r * .8, t.z + Math.sin(a) * r * .8, r)] }); }
      },
      tick(t) { for (const b of W.l) if (b.q && !b.c) { const [x, z] = W.pit.get(b.id); if (Math.hypot(b.x - x, b.z - z) < HOLE * .9) { const e = W.toys.get(b.q); s.add(b.id, TOY[e.k].v); tell({ o: [b.id, e.id] }); } } if (t > next && W.toys.size < want) { next = t + .7; some(1); } if (t > gem) { gem = t + 9; if (![...W.toys.values()].some(e => e.k === GEM)) some(1, GEM); } },
    });
  },
  client: g => new Cabin(g),
  bot(b) {
    const W = machine(b.ids, b.seed); let goal = null, till = 0, rest = 0, side = 1; const [hx, hz] = W.pit.get(b.id), home = { x: hx, z: hz }; return pilot(b, K, W, (me, l, t) => {
      W.t = t; const go = (to, k = 0) => { const d = dist(me, to), a = aim(me, to, k), v = Math.hypot(me.vx, me.vz); return [d, d < .12 + v * v / 52 ? null : a]; };
      if (me.c || t < rest) return [null, 0]; if (me.q) { let [, a] = go(home); const foe = l.find(o => dist(me, o) < 2.6 && a !== null && Math.abs(turn(a, aim(me, o))) < .8); if (foe) { if (b.rng() < .05) side = -side; a += side * .9; } return [a, 0]; }
      const rich = l.filter(o => o.q && dist(me, o) < 3.4).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (rich && b.level > .3 && (Math.floor(t / 3) + b.id) % 3 === 0) return [aim(me, rich, .18), 0];
      if (!goal || t > till || !W.toys.has(goal.id) || goal.who != null) { let best = null, top = -9; for (const e of W.toys.values()) { if (e.who != null || e.k === BOMB) continue; const u = W.under(e.x, e.z); if (u?.[0] !== e) continue; const q = TOY[e.k].v / (3 + dist(me, e) + dist(e, home)) * (.6 + b.rng() * .8) * (l.some(o => dist(o, e) < 1.2) ? .4 : 1); if (q > top) { top = q; best = e; } } goal = best; till = t + 3.5; if (!goal) return [null, 0]; const m = (1 - b.level) * .7; goal.ax = goal.x + (b.rng() - .5) * m; goal.az = goal.z + (b.rng() - .5) * m; }
      const [d, a] = go({ x: goal.ax ?? goal.x, z: goal.az ?? goal.z }); if (d < .3 && Math.hypot(me.vx, me.vz) < .8) { goal = null; rest = t + .25 + b.rng() * (1 - b.level); return [null, 1]; } return [a, 0];
    }, { raw: true, pace: .05, more: (o, m) => { [o.c, o.ct] = m; }, on: d => { if (d.b) Object.assign(W.b.get(d.b[0]), body()); W.apply(d); } });
  },
};
pince.demo = reel(() => pince, { span: 9.4, seed: 5, n: 4, secs: 9 });

const DUCK = rgb('#F2C230'), BEAK = rgb('#DE7B34'), BEAR = rgb('#A06F42'), ICE = rgb('#4B9AB3'), DARK = [.12, .13, .16], STEEL = [.62, .65, .72], HUES = [1, 2, 5, 4, 6].map(i => rgb(COL[i]));
class Cabin extends Ring {
  constructor(g) { super(g, K, machine(g.ids, g.seed), true); this.fallen = []; }
  body() { return body(); } born(b) { Object.assign(b, body()); } more(b, m) { if (b.id !== this.g.id) [b.c, b.ct, b.push] = m; }
  /** Comme les autres arènes, mais le pouce donne aussi l'allure. */
  input() {
    const g = this.g, b = this.me, th = this.th, a = th.on && th.a !== null ? th.a : null, f = th.fast ? 1 : 0; if (!b) return; const k = th.o ? clamp(Math.ceil(Math.hypot(th.o.X - th.o.x, th.o.Y - th.o.y) / 46 * 4) / 4, .25, 1) : 1; b.a = a; b.f = f; b.push = k; const n = performance.now(), s = (a === null ? 'x' : (a * 14 | 0) + ':' + k) + '|' + f; if (s === this.last || n - this.say < 45 && s.endsWith('|' + this.last.split('|')[1])) return; this.last = s; this.say = n; g.send({ i: [a === null ? null : r2(a), f, k] });
  }
  hear(d, now) {
    const { g, W } = this, mid = [g.W / 2, g.area.y + g.area.h * .3], old = d.o ? W.toys.get(d.o[1]) : d.m ? W.toys.get(d.m[1]) : null; if (d.g) { const b = W.b.get(d.g[0]); if (b) b.low = this.low(b); } W.apply(d);
    if (d.g) { if (d.g[0] === g.id) { g.sfx('pick', { vol: .9 }); g.note(3 + TOY[W.toys.get(d.g[1])?.k ?? 0].v); g.buzz('heavy'); } } if (d.u && this.me && Math.hypot(this.me.x - d.u[1], this.me.z - d.u[2]) < 2.4 && this.me.c) { g.sfx('slice', { vol: .5, rate: .7 }); g.buzz('click'); this.slip = now; }
    if (d.p) { const b = W.b.get(d.p[0]), e = W.toys.get(d.p[1]); if (e && b) { e.Y = this.tall(b) - 1; e.vy = 0; } if (d.p[0] === g.id) { g.sfx('lose', { vol: .6 }); g.buzz('fall'); g.fx.shake(9); } else g.sfx('drop', { vol: .4 }); }
    if (d.o && old) { const v = TOY[old.k].v, [x, z] = W.pit.get(d.o[0]), b = W.b.get(d.o[0]); this.fallen.push({ e: old, x, z, y: b ? this.tall(b) - 1 : 2, t: now }); if (d.o[0] === g.id) { chord(clamp(v >> 1, 0, 3), 3 + v, .8); g.gain(v, ...mid, { size: 28 + v * 3 }); g.buzz('heavy'); } else g.sfx('drop', { vol: .25 }); for (let i = 0; i < 8; i++) this.boom(x, .6, z, this.col(d.o[0]), 1, 5, .2); }
    if (d.m && old) { this.boom(old.x, old.y, old.z, DARK, 12, 8, .3); this.boom(old.x, old.y, old.z, rgb(COL[7]), 16, 9, .34); g.sfx('boom', { vol: d.m[0] === g.id ? 1 : .5 }); if (d.m[0] === g.id) { g.fx.shake(20); g.buzz('fall'); g.fx.text(...mid, '\u22122', COL[1], 40); } }
  }
  ev(e) { const g = this.g; if (e[0] === 'drop') { g.sfx('swish', { vol: e[1].id === g.id ? .7 : .2, rate: .7 }); if (e[1].id === g.id) g.buzz('click'); } }
  /** Où s'arrête une pince qui descend, et sa hauteur du moment. */
  low(b) { return (this.W.under(b.x, b.z)?.[2] ?? 0) + .62; }
  tall(b) { if (b.c === 1) { b.low = this.low(b); return lerp(HIGH, b.low, ease.io(clamp(b.ct / DOWN, 0, 1))); } if (b.c === 2) return lerp(b.low ?? 1, HIGH, ease.io(clamp(b.ct / UP, 0, 1))); return HIGH; }
  toy(e, x, y, z, s = 1, turnBy = 0, lit = 0) {
    const { sc } = this, r = TOY[e.k].r * s, a = e.id * 2.4 + turnBy, X = Math.cos(a), Z = Math.sin(a), up = c => lit ? tint(c, lit * .3) : c, at = (m, f, h, d, w, H, D, c, o) => sc.put(m, x + (X * f - Z * d) * r, y - r + h * r, z + (Z * f + X * d) * r, w * r, H * r, D * r, up(c), { yaw: -a, b: 0, ...o });
    if (e.k === 0) { const c = HUES[e.id % 5]; at('ball', 0, 0, 0, 2, 2, 2, c); at('cyl', 0, .86, 0, 2.03, .28, 2.03, [.96, .96, .96]); }
    else if (e.k === 1) { at('ball', -.15, 0, 0, 2, 1.35, 1.6, DUCK); at('ball', .42, .85, 0, 1.12, 1.12, 1.12, DUCK); at('box', .98, 1.15, 0, .5, .2, .5, BEAK, { b: .06 }); for (const d of [-1, 1]) at('ball', .8, 1.42, d * .3, .17, .2, .17, DARK); at('ball', -1, .72, 0, .6, .6, .6, DUCK); }
    else if (e.k === 2) hero(sc, x, y - r, z, a, up(HUES[(e.id * 3 + 1) % 5]), { s: r * 1.75 });
    else if (e.k === 3) { at('ball', 0, 0, 0, 1.7, 1.5, 1.7, BEAR); at('ball', .1, 1, 0, 1.3, 1.2, 1.3, BEAR); at('ball', .62, 1.2, 0, .55, .5, .62, tint(BEAR, .45)); at('ball', .86, 1.42, 0, .2, .18, .24, DARK); for (const d of [-1, 1]) { at('ball', 0, 1.85, d * .48, .42, .46, .42, BEAR); at('ball', .56, 1.72, d * .27, .15, .18, .15, DARK); at('ball', .62, 0, d * .55, .66, .56, .56, tint(BEAR, .3)); } }
    else if (e.k === 4) { at('cone', 0, 1.15, 0, 2, .75, 2, tint(ICE, .5), { pat: 5 }); sc.put('cone', x, y + r * .18, z, 2 * r, 1.25 * r, 2 * r, up(tint(ICE, .25)), { b: 0, q: tilt(1, 0, Math.PI, a), pat: 5 }); }
    else { at('ball', 0, 0, 0, 1.9, 1.9, 1.9, DARK); at('cyl', 0, 1.78, 0, .55, .3, .55, STEEL); at('box', .1, 2, 0, .13, .4, .13, [.86, .74, .52]); const k = .28 + Math.sin(performance.now() / 60 + e.id) * .08; at('ball', .1, 2.3, 0, k, k, k, rgb(COL[7]), { pat: 5 }); }
  }
  claw(b, y, col, grip) {
    const { sc } = this, { x, z } = b, sw = b.st > 0 ? Math.sin(b.st * 14) * .3 : 0; sc.put('box', x, y + .5, z, .1, HIGH + 2.7 - y, .1, tint(STEEL, -.35), { b: 0 }); sc.put('box', x, HIGH + 3.2, z, 1, .3, .7, tint(STEEL, -.2), { b: .08 }); sc.put('cyl', x, y, z, .98, .52, .98, col, { b: .12 }); sc.put('cyl', x, y + .5, z, .56, .16, .56, tint(col, .35), { b: .04 }); sc.put('ball', x, y - .14, z, .5, .4, .5, STEEL, { b: 0 });
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5 + sw, ca = Math.cos(a), sa = Math.sin(a), t1 = lerp(1.75, 2.25, grip), t2 = lerp(2.95, 3.75, grip), l1 = .62, X = x + ca * Math.sin(t1) * l1, Y = y + .08 + Math.cos(t1) * l1, Z = z + sa * Math.sin(t1) * l1; sc.put('box', x, y + .08, z, .17, l1 + .06, .17, STEEL, { b: .03, q: tilt(sa, -ca, t1) }); sc.put('box', X, Y, Z, .15, .66, .15, tint(STEEL, .2), { b: .03, q: tilt(sa, -ca, t2) }); }
    if (b.st > 0) for (let i = 0; i < 3; i++) { const a = performance.now() / 240 + i * TAU / 3; sc.put('bead', x + Math.cos(a) * .8, y + 1, z + Math.sin(a) * .8, .22, .22, .22, rgb(COL[3]), { b: 0 }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), my = this.me; this.shoot(w.x * .86, w.z * .86 - .3, 13.2, dt, 1.06); const red = rgb(COL[1]), pale = tint(stone(), .5); fence(sc, this.R, (a, i) => [i % 4 < 2 ? red : pale, .8]);
    for (const [id, [x, z]] of W.pit) { const col = this.col(id), mine = id === g.id, s = mine && my?.q ? 1 + Math.sin(now / 130) * .05 : 1; if (g.outs.includes(id)) continue; sc.put('cyl', x, 0, z, HOLE * 2.3 * s, .14, HOLE * 2.3 * s, col, { b: .05 }); sc.put('cyl', x, .1, z, HOLE * 1.86, .06, HOLE * 1.86, tint(col, T.dark ? -.75 : -.62), { b: 0 }); if (mine && my?.q && !this.demo) { const y = 1.4 + Math.sin(now / 170) * .25; sc.put('cone', x, y + .7, z, .8, .8, .8, col, { b: 0, q: tilt(1, 0, Math.PI) }); } }
    const u = my?.on && !my.q && my.c !== 2 ? W.under(my.x, my.z) : null, ok = u && W.holds(u) && !this.demo; for (const e of W.toys.values()) { if (e.who != null) continue; e.Y ??= this.demo || t < .5 ? e.y : 9; if (e.Y > e.y) { e.vy = (e.vy ?? 0) - 26 * dt; e.Y = Math.max(e.y, e.Y + e.vy * dt); if (e.Y === e.y) e.vy = 0; } else e.Y = Math.min(e.y, e.Y + dt * 7); e.X = lerp(e.X ?? e.x, e.x, Math.min(1, dt * 12)); e.Z = lerp(e.Z ?? e.z, e.z, Math.min(1, dt * 12)); this.toy(e, e.X, e.Y, e.Z, 1, 0, ok && u[0] === e ? 1 : 0); }
    if (my?.on && !my.q && !this.demo && t > 0 && !(my.st > 0)) { const y = u ? u[2] + .06 : .04, col = u && u[0].k === BOMB ? DARK : this.col(g.id), R = ok ? TOY[u[0].k].r * 1.05 : .5, cx = ok ? u[0].x : my.x, cz = ok ? u[0].z : my.z, yy = ok ? u[0].y : y; for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + (ok ? now / 500 : 0); sc.put('box', cx + Math.cos(a) * R, yy, cz + Math.sin(a) * R, .12, .1, .26, col, { yaw: -a, b: .01 }); } for (let h = y + .35; h < HIGH - .9; h += .42) sc.put('box', my.x, h, my.z, .1, .16, .1, col, { b: 0 }); }
    for (const b of W.l) { const y = this.tall(b), e = b.q ? W.toys.get(b.q) : null, grip = e ? 1 - TOY[e.k].r * .55 : b.c === 2 ? 1 : b.c === 1 ? clamp((b.ct - DOWN * .82) / (DOWN * .18), 0, .6) : 0; if (this.seen(b.x, b.z, 3)) { if (e) { e.X = b.x; e.Z = b.z; e.Y = y - .5 - TOY[e.k].r; this.toy(e, b.x + Math.sin(now / 160) * .05, e.Y, b.z, 1, Math.sin(now / 300) * .2); } this.claw(b, y, this.col(b.id), grip); } this.name(b.id, b.x, y + 1.3, b.z); }
    this.fallen = this.fallen.filter(f => now - f.t < 420); for (const f of this.fallen) { const k = (now - f.t) / 420; this.toy(f.e, f.x, lerp(f.y, -.4, k * k), f.z, 1 - k * .5); }
    this.shards(dt); this.th.icon = 'claw'; this.end(c, undefined, (x, y, r) => { for (const [id, [X, Z]] of W.pit) { c.globalAlpha = .45; c.fillStyle = g.color(id); c.beginPath(); c.arc(x + X * r / this.R0, y + Z * r / this.R0, 5.5, 0, 7); c.fill(); c.globalAlpha = 1; } });
  }
}
