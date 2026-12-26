import { T, SLOT } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { Arena, Ghost, kinds, radius, seat, turn, TAU, PAL, tint } from './arena.js';

/* ---------- Serpents ----------
 * Chacun conduit le sien sans délai et juge lui-même s'il heurte un corps ; l'hôte tient la nourriture et les masses. */
const SPEED = 5.3, RUSH = 9.4, START = 12, size = m => .4 + Math.min(.55, m * .0042), long = m => 2.4 + m * .17, field = n => 18.5 + n * 3, SAFE = 1800;
/** Un corps est une file de points [x, z, distance parcourue] : la distance cumulée évite de tout remesurer à chaque image. */
const grow = (path, x, z) => { const n = path.at(-1); path.push([x, z, n ? n[2] + Math.hypot(x - n[0], z - n[1]) : 0]); };
/** Points le long d'un corps, tous les « gap », de la tête vers la queue. */
function nodes(path, len, gap) { const l = [], h = path.at(-1); if (!h) return l; l.push([h[0], h[1], 0]); let need = gap; for (let i = path.length - 2; i >= 0 && need <= len; i--) { const p = path[i + 1], q = path[i], d = p[2] - q[2]; if (d < 1e-5) continue; const far = h[2] - q[2]; if (far < need) continue; const a = Math.atan2(p[1] - q[1], p[0] - q[0]), near = h[2] - p[2]; for (; far >= need && need <= len; need += gap) { const k = (need - near) / d; l.push([lerp(p[0], q[0], k), lerp(p[1], q[1], k), a]); } } if (l[1]) l[0][2] = l[1][2]; return l; }
const trim = (path, len) => { const end = path.at(-1)[2] - len - 1; if (path.length < 40 || path[24][2] > end) return; let i = 24; while (path[i + 1][2] <= end) i++; path.splice(0, i); };
/** Avance d'un serpent, commune au joueur et au robot. */
function drive(s, want, rush, k, R, dt) { const r = size(s.m); if (want !== null) s.a += clamp(turn(s.a, want), -1, 1) * Math.min(Math.abs(turn(s.a, want)), dt * (5 - r * 1.6) * (rush ? .85 : 1) * k.fast); const v = (rush ? RUSH : SPEED) * k.fast * dt; s.x += Math.cos(s.a) * v; s.z += Math.sin(s.a) * v; const d = Math.hypot(s.x, s.z), m = R - r - .1; if (d > m) { s.x *= m / d; s.z *= m / d; } const n = s.path.at(-1); if (!n || Math.hypot(s.x - n[0], s.z - n[1]) > .14) grow(s.path, s.x, s.z); trim(s.path, long(s.m)); }

const base = {
  id: 'serpents', name: 'Serpents', arena: true, referee: true,
  server(s, k) {
    const R0 = field(s.ids.length), food = new Map(), S = {}, spot = s.rng.shuffle([...s.ids]), want = Math.round(R0 * R0 * .38); let fid = 1, sent = 0, dirty = false, fresh = [];
    for (const i of s.ids) S[i] = { on: false, m: START, path: [], rush: false, lost: 0 };
    const R = () => radius(k, R0, s.t()), put = (x, z, v, c) => { const f = [fid++, +x.toFixed(2), +z.toFixed(2), v, c]; food.set(f[0], f); fresh.push(f); }, wild = () => { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (R() - .8); put(Math.cos(a) * d, Math.sin(a) * d, s.rng() < .12 ? 3 : 1, 1 + s.rng.int(7)); };
    const birth = (id, first) => {
      let [x, z, a] = seat(s.ids.length, spot.indexOf(id), R0 * .62); if (!first) { let top = -1; for (let i = 0; i < 24; i++) { const b = s.rng() * TAU, d = Math.sqrt(s.rng()) * R() * .8, X = Math.cos(b) * d, Z = Math.sin(b) * d; let q = 99; for (const o of s.ids) if (S[o].on) for (let j = 0; j < S[o].path.length; j += 4) q = Math.min(q, Math.hypot(S[o].path[j][0] - X, S[o].path[j][1] - Z)); if (q > top) { top = q; x = X; z = Z; } } a = Math.atan2(-z, -x); }
      Object.assign(S[id], { on: true, m: START, path: [[x, z, 0]], rush: false }); s.all({ b: [id, +x.toFixed(2), +z.toFixed(2), +a.toFixed(2)], t: first ? s.at : s.now() });
    };
    const die = (id, by) => {
      const o = S[id]; if (!o.on) return; o.on = false; const l = nodes(o.path, long(o.m), Math.max(.55, long(o.m) / 42)), v = Math.max(1, Math.round(o.m * .8 / l.length)); for (const [x, z] of l) put(x + (s.rng() - .5) * .5, z + (s.rng() - .5) * .5, v, SLOT[id]); if (by !== id && S[by]) s.add(by, 10);
      s.all({ x: id, by, at: s.now() + 2300 }); flush(); if (k.one) s.out(id); else s.after(2.3, () => s.alive().includes(id) && birth(id));
    };
    const flush = () => { if (fresh.length) { s.all({ f: fresh }); fresh = []; } };
    return {
      init() { for (let i = 0; i < want; i++) wild(); flush(); for (const i of s.ids) birth(i, true); }, lost: id => S[id].on && die(id, id),
      on(id, d) {
        const o = S[id]; if (d.p) { if (!o.on) return; const [t, x, z, a, r] = d.p; grow(o.path, x, z); trim(o.path, long(o.m)); o.rush = !!r; s.all({ p: d.p, w: id }); return; }
        if (d.e && o.on) { const l = []; for (const f of d.e) { const e = food.get(f); if (!e) continue; food.delete(f); l.push(f); o.m += e[3]; s.add(id, e[3]); } if (l.length) { s.all({ e: l, w: id, m: o.m }); } }
        if (d.d !== undefined) die(id, d.d);
      },
      tick(t) {
        const now = s.now(); if (food.size < want * (k.one ? (R() / R0) ** 2 * .8 + .1 : 1)) wild(); for (const i of s.ids) { const o = S[i]; if (o.on && o.rush && o.m > 9 && k.fast === 1 && now > o.lost + 230) { o.lost = now; o.m--; dirty = true; const q = nodes(o.path, long(o.m), long(o.m) * .96).at(-1); put(q[0], q[1], 1, SLOT[i]); } }
        if (now - sent > 180) { sent = now; flush(); if (dirty) { dirty = false; s.all({ ms: s.ids.map(i => [i, S[i].m]) }); } }
      },
    };
  },
  client: (g, k) => new Snakes(g, k),
  bot(b, k) {
    const food = new Map(), O = {}, R0 = field(b.ids.length); for (const i of b.ids) O[i] = { on: false, m: START, path: [] }; const me = O[b.id]; let old = 0, think = 0, said = 0, want = 0, rush = false, safe = 0, wait = 0;
    return {
      on(_, d) {
        if (d.f) for (const f of d.f) food.set(f[0], f); if (d.e) { for (const f of d.e) food.delete(f); O[d.w].m = d.m; } if (d.ms) for (const [i, m] of d.ms) O[i].m = m; if (d.p && d.w !== b.id) { const o = O[d.w]; grow(o.path, d.p[1], d.p[2]); trim(o.path, long(o.m)); o.a = d.p[3]; }
        if (d.b) { const [i, x, z, a] = d.b; Object.assign(O[i], { on: true, m: START, path: [[x, z, 0]], x, z, a }); if (i === b.id) { want = a; safe = d.t + SAFE; wait = d.t; } } if (d.x !== undefined) O[d.x].on = false;
      },
      tick(t) {
        const now = b.now(), dt = Math.min(.1, old ? (now - old) / 1000 : 0); old = now; if (!b.live() || !me.on || now < wait) return; const R = radius(k, R0, t), r = size(me.m), foe = b.ids.filter(i => i !== b.id && O[i].on);
        if (now > think) {
          think = now + 100 + (1 - b.level) * 130; let T0 = null, top = 0; for (const f of food.values()) { const d = Math.hypot(f[1] - me.x, f[2] - me.z), v = f[3] / (d + 1.2) * (Math.hypot(f[1], f[2]) > R - 1.4 ? .2 : 1) * (Math.abs(turn(me.a, Math.atan2(f[2] - me.z, f[1] - me.x))) > 2 && d < 2.4 ? .3 : 1); if (v > top) { top = v; T0 = f; } }
          const goal = T0 ? Math.atan2(T0[2] - me.z, T0[1] - me.x) : Math.atan2(-me.z, -me.x), walls = []; for (const i of foe) { const o = O[i], q = size(o.m) + r, h = o.path.at(-1); for (let j = o.path.length - 1; j >= 0; j -= 2) if (Math.hypot(o.path[j][0] - me.x, o.path[j][1] - me.z) < 7) walls.push([o.path[j][0], o.path[j][1], q]); if (h && o.a !== undefined) for (let j = 1; j < 4; j++) walls.push([h[0] + Math.cos(o.a) * j * .7, h[1] + Math.sin(o.a) * j * .7, q * .8]); }
          let best = -1e9; for (let j = -5; j <= 5; j++) { const a = me.a + j * .42, ca = Math.cos(a), sa = Math.sin(a); let free = 5.2; for (let u = .5; u < 5.2; u += .55) { const X = me.x + ca * u, Z = me.z + sa * u; if (Math.hypot(X, Z) > R - r - .2 || walls.some(w => (w[0] - X) ** 2 + (w[1] - Z) ** 2 < (w[2] + .22) ** 2)) { free = u; break; } } const v = Math.min(free, 1.6 + b.level * 3.4) * 2.4 - Math.abs(turn(a, goal)) * 1.5 - Math.abs(j) * .06 + b.rng() * (1 - b.level) * 1.5; if (v > best) { best = v; want = a; } } rush = b.level > .4 && me.m > 24 && top > 1.4 && b.rng() < .5;
        }
        drive(me, want, rush, k, R, dt); if (now - said > 75) { said = now; b.send({ p: [Math.round(now), +me.x.toFixed(2), +me.z.toFixed(2), +me.a.toFixed(2), rush ? 1 : 0] }); }
        const e = []; for (const f of food.values()) if (Math.hypot(f[1] - me.x, f[2] - me.z) < r + .5) { e.push(f[0]); food.delete(f[0]); } if (e.length) b.send({ e });
        if (now > safe) for (const i of foe) { const q = (size(O[i].m) + r) * .8, l = O[i].path; for (let j = l.length - 1; j >= 0; j--) if (Math.hypot(l[j][0] - me.x, l[j][1] - me.z) < q) { me.on = false; b.send({ d: i }); return; } }
      },
    };
  },
};
export const serpents = kinds(base, ['Mange, grandis, et fais buter les autres contre ton corps.', 'Une seule vie, et l\'arène rétrécit. Le dernier debout gagne.', 'Tout va plus vite, et l\'accélération ne coûte rien.']);

const GLOW = { b: 0, pat: 5 };
class Snakes extends Arena {
  constructor(g, k) { super(g, k, field(g.ids.length), true); this.S = Object.fromEntries(g.ids.map(i => [i, { on: false, m: START, M: START, path: [], gh: new Ghost(), x: 0, z: 0, a: 0, safe: 0 }])); this.food = new Map(); this.fly = []; this.t = 0; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.f) for (const [id, x, z, v, c] of d.f) this.food.set(id, { id, x, z, v, c, t: now + Math.random() * 180, r: Math.random() * TAU });
    if (d.p && d.w !== g.id) { const o = this.S[d.w], [t, x, z, a, r] = d.p; o.gh.add(t, x, z, a); o.rush = r; }
    if (d.e) { for (const f of d.e) { const e = this.food.get(f); if (!e) continue; this.food.delete(f); this.fly.push({ ...e, w: d.w, s: now }); } this.S[d.w].m = d.m; } if (d.ms) for (const [i, m] of d.ms) this.S[i].m = m;
    if (d.b) { const [i, x, z, a] = d.b, o = this.S[i]; Object.assign(o, { on: true, m: START, M: START, path: [], x, z, a, safe: d.t + SAFE, born: now, rush: 0 }); for (let j = 24; j >= 0; j--) grow(o.path, x - Math.cos(a) * j * .15, z - Math.sin(a) * j * .15); o.gh.jump(d.t, x, z, a); if (i === g.id) { this.th.a = a; this.by = null; this.cam &&= null; } }
    if (d.x !== undefined) {
      const o = this.S[d.x]; if (this.cam) { const p = this.sc.spot(o.x, .5, o.z); if (p.y > g.area.y) { g.fx.ring(p.x, p.y, 90, SLOT[d.x]); g.fx.burst(p.x, p.y, SLOT[d.x], 26, 380, 12); } } for (const [x, , z] of nodes(o.path, long(o.m), .9).map(n => [n[0], 0, n[1]])) this.boom(x, .3, z, this.col(d.x), 3, 4, .3); o.on = false;
      if (d.x === g.id) { this.by = d.by; this.wait = d.at; g.sfx('crash'); g.buzz('fall'); g.fx.shake(18); } else if (d.by === g.id) { chord(3, 5, .9); g.buzz('heavy'); g.gain(10, g.W / 2, g.area.y + g.area.h * .34, { size: 42 }); } else g.sfx('hit', { vol: .5 });
    }
  }
  draw(c, dt, t) {
    const g = this.g, me = this.S[g.id], now = performance.now(), gn = g.now(), k = this.k; this.R = radius(k, this.R0, t);
    for (const id of g.ids) { const o = this.S[id]; o.M = lerp(o.M, o.m, Math.min(1, dt * 6)); if (id === g.id || !o.on) continue; const p = o.gh.read(gn); if (!p) continue; o.x = p[1]; o.z = p[2]; o.a = p[3]; const n = o.path.at(-1); if (Math.hypot(o.x - n[0], o.z - n[1]) > .12) grow(o.path, o.x, o.z); trim(o.path, long(o.m)); }
    if (me?.on && g.live()) {
      const rush = this.th.fast && (me.m > 9 || k.fast > 1); if (rush && !this.was) { g.sfx('swish', { vol: .5, rate: 1.4 }); g.buzz('click'); } this.was = rush; me.rush = rush; drive(me, this.th.a, rush, k, this.R, dt); this.tell(() => g.send({ p: [Math.round(gn), +me.x.toFixed(2), +me.z.toFixed(2), +me.a.toFixed(2), rush ? 1 : 0] }));
      const r = size(me.m), e = []; for (const f of this.food.values()) if (Math.hypot(f.x - me.x, f.z - me.z) < r + .62) { e.push(f.id); this.food.delete(f.id); this.fly.push({ ...f, w: g.id, s: now }); this.run = now - (this.ate ?? 0) < 700 ? Math.min(14, (this.run ?? 0) + 1) : 0; this.ate = now; g.sfx('pop', { rate: .9 + this.run * .05, vol: f.v > 1 ? .8 : .5 }); g.buzz('tick'); } if (e.length) g.send({ e });
      if (gn > me.safe) for (const id of g.others) { const o = this.S[id]; if (!o.on || gn < o.safe) continue; const q = (size(o.M) + r) * .8; if (nodes(o.path, long(o.M), .4).some(n => Math.hypot(n[0] - me.x, n[1] - me.z) < q)) { me.on = false; g.send({ d: id }); break; } }
    }
    const eye = me ?? this.S[g.ids[0]], w = g.outs.includes(g.id) || !me ? g.ids.map(i => this.S[i]).find(o => o.on) ?? eye : eye; this.shoot(w.x, w.z, 10.5 + size(w.M) * 5, dt); const s = this.sc; s.ground.mode = 0;
    for (const f of this.food.values()) { if (!this.seen(f.x, f.z)) continue; const q = ease.back(clamp((now - f.t) / 300, 0, 1)); if (q <= 0) continue; const w = Math.sin(now / 260 + f.r * 3), z = (f.v > 1 ? .46 + Math.min(.3, f.v * .045) : .35) * q * (1 + w * .07); s.put('halo', f.x, .025, f.z, z * 5.4, 0, z * 5.4, PAL[f.c], { b: 0, pat: 6, a: (T.dark ? .5 : .62) * (1 + w * .22) }); s.put('bead', f.x, .1 + Math.sin(now / 320 + f.r) * .05, f.z, z, z, z, PAL[f.c], GLOW); }
    this.fly = this.fly.filter(f => { const u = (now - f.s) / 130, o = this.S[f.w]; if (u >= 1) return false; const z = .3 * (1 - u * .6); s.put('bead', lerp(f.x, o.x, u), .2 + u * .4, lerp(f.z, o.z, u), z, z, z, PAL[f.c], GLOW); return true; });
    const dots = [], order = g.ids.filter(i => this.S[i].on); for (const id of order) {
      const o = this.S[id], r = size(o.M), col = this.col(id), l = nodes(o.path, long(o.M), r * 1.12), born = clamp((now - o.born) / 450, 0, 1), safe = gn < o.safe && now / 120 % 2 < 1; dots.push([id, o.x, o.z, id === g.id ? 5 : 4]);
      for (let i = l.length - 1; i > 0; i--) { const [x, z, a] = l[i]; if (!this.seen(x, z)) continue; const u = i / l.length, q = 2 * r * (u > .7 ? 1 - (u - .7) * 1.9 : 1) * ease.back(clamp(born * 2 - u, 0, 1)); if (q <= 0) continue; let h = i % 4 === 2 ? tint(col, .32) : i % 2 ? tint(col, -.1) : col; if (o.rush) h = tint(h, .5 * Math.max(0, Math.sin(i * .55 + now / 60))); if (safe) h = tint(h, .45); if (o.rush && i % 3 === 0) s.put('halo', x, .03, z, q * 3.4, 0, q * 3.4, col, { b: 0, pat: 6, a: .5 }); s.put('box', x, .04, z, q * 1.02, q * .84, q, h, { b: q * .27, yaw: -a }); }
      const H = 2.25 * r * ease.back(born), ca = Math.cos(o.a), sa = Math.sin(o.a), y = .05; s.put('box', o.x, y, o.z, H * 1.1, H * .92, H, safe ? tint(col, .45) : col, { b: H * .29, yaw: -o.a }); for (const e of [-1, 1]) { const ex = o.x + ca * H * .36 - sa * e * H * .27, ez = o.z + sa * H * .36 + ca * e * H * .27; s.put('ball', ex, y + H * .62, ez, H * .36, H * .36, H * .36, [1, 1, 1], { b: 0 }); s.put('ball', ex + ca * H * .1, y + H * .7, ez + sa * H * .1, H * .22, H * .24, H * .22, [.07, .08, .1], { b: 0 }); }
      this.name(id, o.x, H + .9, o.z);
    }
    this.shards(dt); this.finish(c); this.map(c, dots); this.th.draw(c, me?.on && (me.m > 9 || k.fast > 1)); if (me && !me.on && !k.one) this.back(c, this.by, this.wait);
  }
}
