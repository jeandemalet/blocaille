import { T, COL, SLOT, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { Arena, Ghost, kinds, radius, seat, TAU, PAL, tint, tilt, rgb } from './arena.js';

/* ---------- Trou noir ----------
 * Chaque joueur est un trou qui avale la ville, du plot au gratte-ciel. La ville naît de la graine ; l'hôte dit qui a eu quoi. */
const field = n => 40 + n * 6, SAFE = 1800, FALL = 620, PITCH = .98;
export const wide = m => Math.min(8, .8 + .08 * Math.sqrt(m));
const pace = r => 4.9 + r * .55;
/** Le plus gros avale l'autre : 5 % de points d'avance suffisent, et au dernier debout, passé une minute, un seul point. */
const beats = (a, b, k, t) => a.m > (k.one && t > 60 ? b.m : b.m * 1.05 + 1);
/** Le trou avalé, c'est celui dont le centre passe sous l'autre. */
const under = (a, b, ra) => Math.hypot(a.x - b.x, a.z - b.z) < ra * .95;
/** Un peu d'élan quand une proie est tout près : sinon, à tailles voisines, on se court après sans fin. */
const rush = (a, l, k, t) => l.some(b => beats(a, b, k, t) && Math.hypot(a.x - b.x, a.z - b.z) < wide(a.m) + wide(b.m) + 4) ? 1.18 : 1;
/** need : rayon de trou nécessaire. v : points. */
const KIND = {
  plot: { need: .24, v: 1 }, caisse: { need: .34, v: 1 }, parasol: { need: .78, v: 3 }, fontaine: { need: 1.5, v: 14 }, reservoir: { need: 2, v: 28 }, borne: { need: .26, v: 1 }, poubelle: { need: .3, v: 1 }, buisson: { need: .5, v: 2 }, lampe: { need: .55, v: 2 }, banc: { need: .7, v: 2 }, arbre: { need: .82, v: 3 }, sapin: { need: .9, v: 4 },
  auto: { need: 1.06, v: 6 }, camion: { need: 1.3, v: 9 }, kiosque: { need: 1.35, v: 9 }, maison: { need: 1.75, v: 18 }, immeuble: { need: 2.35, v: 40 }, tour: { need: 3, v: 75 },
};
const TALL = { maison: 1, reservoir: 2.4, immeuble: 3, tour: 5.5 }, HUES = [1, 2, 3, 4, 5, 6, 7], FOUR = [[-1, -1], [1, 1], [-1, 1], [1, -1]];
export function city(seed, R) {
  const r = rng(mix(seed, 4100)), l = [], m = Math.ceil(R / 8), add = (k, x, z, a = 0) => { if (Math.hypot(x, z) < R - KIND[k].need - .9) l.push({ i: l.length, k, x, z, a, c: r.pick(HUES), h: r(), ...KIND[k] }); };
  for (let i = -m; i < m; i++) for (let j = -m; j < m; j++) {
    const X = i * 8 + 4, Z = j * 8 + 4, q = r(), A = r.int(4) * Math.PI / 2, at = (u, v) => [X + Math.cos(A) * u - Math.sin(A) * v, Z + Math.sin(A) * u + Math.cos(A) * v];
    if (q < .2) { add('tour', X, Z); for (const [u, v] of FOUR) add(r.pick(['buisson', 'borne', 'poubelle']), X + u * 2.3, Z + v * 2.3); }
    else if (q < .44) { add('immeuble', ...at(-.9, -.8), A); add('arbre', ...at(1.9, 1.8)); add('banc', ...at(1.9, -.4), A + Math.PI / 2); add('buisson', ...at(-.8, 2.1)); add('buisson', ...at(-1.8, 2.1)); add('plot', ...at(1.9, -2)); }
    else if (q < .74) for (const [u, v] of FOUR) { if (r() < .74) add('maison', X + u * 1.4, Z + v * 1.4, r.int(4) * Math.PI / 2); else { add('sapin', X + u * 1.4, Z + v * 1.4); add('buisson', X + u * 1.4 + .8, Z + v * 1.4 + .5); } }
    else if (q < .9) { if (r() < .5) add('fontaine', X, Z); else add('reservoir', X, Z); for (let n = 0; n < 3; n++) add('parasol', ...at((n - 1) * 1.7, 2.1)); for (let n = 0; n < 7; n++) { const b = r() * TAU, d = r.range(1.7, 2.6); add(r() < .6 ? 'arbre' : 'sapin', X + Math.cos(b) * d, Z + Math.sin(b) * d); } for (let n = 0; n < 4; n++) add(r() < .5 ? 'buisson' : 'banc', X + r.range(-2.2, 2.2), Z + r.range(-2.2, 2.2), r() * TAU); }
    else { for (let n = 0; n < 6; n++) add('auto', ...at((n % 3 - 1) * 1.6, n < 3 ? -1.4 : 1.4), A + Math.PI / 2); add('kiosque', X, Z, A); for (const u of [-1, 1]) add('parasol', ...at(u * 1.7, 0)); }
    // La rue : lampadaires au coin, voitures garées, plots en ligne
    add('lampe', X - 2.55, Z - 2.55); add('lampe', X + 2.55, Z + 2.55, Math.PI);
    for (const e of [0, 1]) { const f = r.range(-2, 2), on = r(), x = e ? X + f : X - 3.45, z = e ? Z - 3.45 : Z + f, a = e ? 0 : Math.PI / 2; if (on < .42) add('auto', x, z, a); else if (on < .52) add('camion', x, z, a); else if (on < .8) for (let n = -1; n < 2; n++) add('plot', e ? x + n * .7 : x, e ? z : z + n * .7); else add('poubelle', x, z); }
    // Les trottoirs : de quoi manger dès le départ, en petits tas
    for (let n = 0; n < 5; n++) { const e = r.int(4) * Math.PI / 2, f = r.range(-1.9, 1.9), x = X + Math.cos(e) * 2.62 - Math.sin(e) * f, z = Z + Math.sin(e) * 2.62 + Math.cos(e) * f, k = r.pick(['caisse', 'caisse', 'plot', 'borne', 'buisson']); add(k, x, z, r() * TAU); if (k !== 'buisson') { add(k, x - Math.sin(e) * .55, z + Math.cos(e) * .55, r() * TAU); if (r() < .5) add(k, x + Math.sin(e) * .55, z - Math.cos(e) * .55, r() * TAU); } }
  }
  // Rangée par pâtés : on ne regarde que ce qui est tout près, jamais la ville entière
  const C = new Map(); for (const o of l) { const x = Math.round(o.x / 8) * 8, z = Math.round(o.z / 8) * 8, q = x * 1000 + z; if (!C.has(q)) C.set(q, { x, z, l: [] }); C.get(q).l.push(o); } l.cells = [...C.values()];
  return l;
}
/** Les objets des pâtés à moins de r d'un point. */
function* around(L, x, z, r) { for (const c of L.cells) if (Math.abs(c.x - x) < r + 4.1 && Math.abs(c.z - z) < r + 4.1) yield* c.l; }
const fits = (o, r, x, z) => o.need <= r && Math.hypot(o.x - x, o.z - z) < r - o.need * .3;

const base = {
  id: 'trou', name: 'Trou noir', arena: true, referee: true,
  server(s, k) {
    const R0 = field(s.ids.length), L = city(s.seed, R0), gone = new Map(), S = {}, spot = s.rng.shuffle([...s.ids]); let grow = 0, edge = 0; for (const i of s.ids) S[i] = { on: false, m: 0, x: 0, z: 0, safe: 0 };
    const birth = (id, first) => {
      let [x, z] = seat(s.ids.length, spot.indexOf(id), R0 * .62); x = Math.round(x / 8) * 8; z = Math.round(z / 8) * 8;
      if (!first) { let top = -1; for (let i = 0; i < 24; i++) { const b = s.rng() * TAU, d = Math.sqrt(s.rng()) * (radius(k, R0, s.t()) - 2), X = Math.cos(b) * d, Z = Math.sin(b) * d, q = Math.min(99, ...s.ids.filter(o => S[o].on).map(o => Math.hypot(S[o].x - X, S[o].z - Z) - wide(S[o].m))); if (q > top) { top = q; x = X; z = Z; } } }
      Object.assign(S[id], { on: true, x, z, safe: (first ? s.at : s.now()) + SAFE }); s.all({ b: [id, +x.toFixed(2), +z.toFixed(2), S[id].m], t: first ? s.at : s.now() });
    };
    const die = (id, by) => {
      const o = S[id]; if (!o.on) return; o.on = false; const at = s.now() + 2300; if (by === null) s.all({ x: id, by, at });
      else { const v = Math.max(12, Math.round(o.m * .4)); S[by].m += v; s.set(by, S[by].m); if (!k.one) { o.m = Math.round(o.m * .6); s.set(id, o.m); } s.all({ x: id, by, v, at, m: S[by].m }); }
      if (k.one) s.out(id); else s.after(2.3, () => s.alive().includes(id) && birth(id));
    };
    return {
      init() { for (const i of s.ids) birth(i, true); }, lost: id => S[id].on && die(id, null),
      on(id, d) {
        const o = S[id]; if (!o.on) { if (d.e) s.to(id, { u: d.e.filter(i => !gone.has(i)) }); return; } if (d.p) { o.x = d.p[1]; o.z = d.p[2]; s.all({ p: d.p, w: id }); }
        if (d.e) { const l = []; for (const i of d.e) { const e = L[i]; if (!e || gone.has(i) || e.need > wide(o.m) + .05) continue; gone.set(i, s.t()); l.push(i); o.m += e.v; } s.set(id, o.m); s.all({ e: l, w: id, m: o.m }); }
      },
      tick(t) {
        const R = radius(k, R0, t), now = s.now(), l = s.ids.filter(i => S[i].on); if (k.one && t > edge) { edge = t + .25; for (const o of L) if (!gone.has(o.i) && Math.hypot(o.x, o.z) > R) gone.set(o.i, t); }
        for (const a of l) for (const b of l) { const A = S[a], B = S[b]; if (a !== b && A.on && B.on && now > B.safe && beats(A, B, k, t) && under(A, B, wide(A.m))) die(b, a); }
        if (t > grow) { // la ville repousse sans cesse, à l'écart des trous : le petit matériel d'abord, les tours un peu après
          grow = t + .4; const u = []; for (const [i, at] of gone) { const o = L[i]; if (t - at > 5 + o.v * .05 && Math.hypot(o.x, o.z) < R - 1 && l.every(i => Math.hypot(S[i].x - o.x, S[i].z - o.z) > wide(S[i].m) + 2.5)) { u.push(i); if (u.length > 40) break; } }
          if (u.length) { for (const i of u) gone.delete(i); s.all({ u }); }
        }
      },
    };
  },
  client: (g, k) => new Holes(g, k),
  bot(b, k) {
    const R0 = field(b.ids.length), L = city(b.seed, R0), gone = new Set(), O = {}; for (const i of b.ids) O[i] = { on: false, m: 0, x: 0, z: 0 }; const me = O[b.id]; let old = 0, think = 0, said = 0, to = null, wait = 0;
    return {
      on(_, d) {
        if (d.e) { for (const i of d.e) gone.add(i); O[d.w].m = d.m; } if (d.u) for (const i of d.u) gone.delete(i); if (d.p && d.w !== b.id) { O[d.w].x = d.p[1]; O[d.w].z = d.p[2]; }
        if (d.b) { const [i, x, z, m] = d.b; Object.assign(O[i], { on: true, x, z, m }); if (i === b.id) { to = null; wait = d.t; } } if (d.x !== undefined) { O[d.x].on = false; if (d.m) O[d.by].m = d.m; }
      },
      tick(t) {
        const now = b.now(), dt = Math.min(.1, old ? (now - old) / 1000 : 0); old = now; if (!b.live() || !me.on || now < wait) return; const R = radius(k, R0, t), r = wide(me.m), foe = b.ids.filter(i => i !== b.id && O[i].on).map(i => O[i]);
        if (now > think) {
          think = now + 170 + (1 - b.level) * 320; let top = 0; to = null; for (const o of around(L, me.x, me.z, 13)) { if (gone.has(o.i) || o.need > r || Math.hypot(o.x, o.z) > R - .6) continue; const d = Math.hypot(o.x - me.x, o.z - me.z), v = o.v ** .8 / (d + 1) ** 1.25 * (1 + b.rng() * (1.1 - b.level)); if (v > top) { top = v; to = [o.x, o.z]; } }
          for (const f of foe) { const q = wide(f.m), d = Math.hypot(f.x - me.x, f.z - me.z); if (beats(me, f, k, t) && d < r + 3 + b.level * 6 && b.level > .4) to = [f.x, f.z]; if (beats(f, me, k, t) && d < q + 3.2) { to = [me.x * 1.75 - f.x, me.z * 1.75 - f.z]; break; } }
        }
        if (to) { const dx = to[0] - me.x, dz = to[1] - me.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, pace(r) * k.fast * rush(me, foe, k, t) * (.72 + b.level * .28) * dt); me.x += dx / d * v; me.z += dz / d * v; } const q = Math.hypot(me.x, me.z), m = R - .4; if (q > m) { me.x *= m / q; me.z *= m / q; }
        if (now - said > 75) { said = now; b.send({ p: [Math.round(now), +me.x.toFixed(2), +me.z.toFixed(2), 0] }); const e = []; for (const o of around(L, me.x, me.z, r)) if (!gone.has(o.i) && fits(o, r, me.x, me.z)) { e.push(o.i); gone.add(o.i); } if (e.length) b.send({ e }); }
      },
    };
  },
};
export const trou = kinds(base, ['Tu es un trou : avale la ville pour grandir, puis avale les trous plus petits que toi.', 'Une seule vie, et la ville s\'effondre par les bords. Le dernier trou gagne.', 'Tout va plus vite, une minute pour avaler le plus possible.']);

const ORANGE = rgb('#DE7B34'), RED = rgb('#C5402D'), STEEL = rgb('#8D95A2'), DARK = rgb('#2B2F37'), GREEN = rgb('#86AA5F'), SAGE = rgb('#9DB86E'), PINE = rgb('#72A06A'), WOOD = rgb('#9A6B47'), GLASS = rgb('#5D7C93'), LAMP = rgb('#F6DE9A'), WATER = rgb('#7FB9CC');
class Holes extends Arena {
  constructor(g, k) { super(g, k, field(g.ids.length)); this.L = city(g.seed, this.R0); for (const o of this.L) o.t = o.back = 0; this.S = Object.fromEntries(g.ids.map(i => [i, { on: false, m: 0, r: 0, gh: new Ghost(), x: 0, z: 0, safe: 0, vx: 0, vz: 0 }])); this.sc.ground.mode = 1; this.run = 0; this.next = 1.2; }
  /** Ce que la caméra voit du sol, en perspective : la ville est trop grande pour être dessinée en entier. */
  seen(x, z, m = 0) { const p = this.g.W / this.g.H, d = Math.max(this.span / p, this.span) / .753, dz = z - this.cam.z, e = (d - dz * Math.cos(PITCH)) * .3765; return Math.abs(x - this.cam.x) < e * p + m + 1 && Math.abs(dz) * Math.sin(PITCH) < e + m + 3; }
  /** Près d'un autre trou, un mot dit qui avale qui. */
  warn(c, me, t) {
    for (const id of this.g.foes()) {
      const o = this.S[id]; if (!o.on || Math.hypot(o.x - me.x, o.z - me.z) > me.r + o.r + 7) continue; const eat = beats(me, o, this.k, t), flee = beats(o, me, this.k, t); if (!eat && !flee) continue;
      const p = this.sc.spot(o.x, 0, o.z), s = eat ? 'Avale-le' : 'Fuis', w = eat ? 74 : 46; c.fillStyle = eat ? COL[3] : COL[1]; rrect(c, p.x - w / 2, p.y - 13, w, 26, 8); c.fill(); text(c, s, p.x, p.y + 1, 14, eat ? '#16181D' : '#fff', { w: 800 });
    }
  }
  sink(o, id) { if (!o.t) { o.t = performance.now(); o.by = id; } }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.p && d.w !== g.id) { const [t, x, z, a] = d.p; this.S[d.w].gh.add(t, x, z, a); }
    if (d.e) { const o = this.S[d.w]; for (const i of d.e) this.sink(this.L[i], d.w); o.m = d.m; } if (d.u) for (const i of d.u) { this.L[i].t = 0; this.L[i].back = now; }
    if (d.b) { const [i, x, z, m] = d.b, o = this.S[i]; Object.assign(o, { on: true, x, z, m, r: 0, vx: 0, vz: 0, safe: d.t + SAFE }); o.gh.jump(d.t, x, z, 0); if (i === g.id) { this.by = null; this.cam = null; } }
    if (d.x !== undefined) {
      const o = this.S[d.x], f = this.S[d.by]; if (this.sc.vp) { const p = this.sc.spot(o.x, 0, o.z); if (p.y > g.area.y) g.fx.ring(p.x, p.y, 130, SLOT[d.x]); } o.on = false; if (f) { f.m = d.m; this.boom(o.x, .3, o.z, this.col(d.x), 30, 7, .4); }
      if (d.x === g.id) { this.by = d.by; this.wait = d.at; g.sfx('crash'); g.buzz('fall'); g.fx.shake(18); }
      else if (d.by === g.id) { chord(3, 7, .9); g.sfx('boom', { vol: .6 }); g.buzz('heavy'); g.fx.shake(14); g.gain(d.v, g.W / 2, g.area.y + g.area.h * .34, { size: 44 }); } else g.sfx('hit', { vol: .5 });
    }
  }
  /** Ce que mon trou avale à cet instant : la chute part tout de suite, l'hôte compte. */
  eat(me, r, now) {
    const g = this.g, l = []; let sum = 0, big = 0; for (const o of around(this.L, me.x, me.z, r)) if (!o.t && now > o.back + 350 && fits(o, r, me.x, me.z)) { l.push(o.i); this.sink(o, g.id); sum += o.v; big = Math.max(big, o.v); }
    if (!l.length) return; g.send({ e: l }); this.run = now - (this.ate ?? 0) < 800 ? Math.min(12, this.run + 1) : 0; this.ate = now; g.note(this.run, { vol: .55 }); g.buzz(big > 8 ? 'heavy' : 'tick'); big > 15 ? g.sfx('boom', { vol: .5, rate: 1.2 }) : g.sfx('pop', { vol: .45, rate: clamp(1.3 - big * .06, .7, 1.3) }); if (big > 15) g.fx.shake(6 + big / 8);
    if (!this.sc.vp) return; const w = this.sc.spot(me.x, .2, me.z); if (sum > 1) g.gain(sum, w.x, w.y - 40, { size: clamp(17 + sum * .5, 18, 44) }); if (wide(me.m + sum) > this.next) { this.next = wide(me.m + sum) + .3; g.fx.ring(w.x, w.y, 40 + r * 34, SLOT[g.id]); chord(2, 3, .6); }
  }
  draw(c, dt, t) {
    const g = this.g, me = this.S[g.id], now = performance.now(), gn = g.now(), k = this.k; this.R = radius(k, this.R0, t);
    for (const id of g.ids) { const o = this.S[id]; o.r = lerp(o.r, o.on ? wide(o.m) : 0, Math.min(1, dt * 9)); if (id === g.id || !o.on) continue; const p = o.gh.read(gn); if (p) { o.x = p[1]; o.z = p[2]; } }
    if (me?.on && g.live()) {
      const r = wide(me.m), v = this.th.on && this.th.a !== null ? pace(r) * k.fast * rush(me, g.foes().map(i => this.S[i]).filter(o => o.on), k, t) : 0, e = Math.min(1, dt * 13); me.vx = lerp(me.vx, v ? Math.cos(this.th.a) * v : 0, e); me.vz = lerp(me.vz, v ? Math.sin(this.th.a) * v : 0, e); me.x += me.vx * dt; me.z += me.vz * dt; const q = Math.hypot(me.x, me.z), m = this.R - .4; if (q > m) { me.x *= m / q; me.z *= m / q; }
      this.tell(() => g.send({ p: [Math.round(gn), +me.x.toFixed(2), +me.z.toFixed(2), 0] })); this.eat(me, r, now);
    }
    const w = me && !g.outs.includes(g.id) ? me : g.ids.map(i => this.S[i]).find(o => o.on) ?? this.S[g.ids[0]]; this.shoot(w.x, w.z, 9.5 + (w.r || .8) * 3.7, dt, PITCH); const s = this.sc, G = s.ground; G.a = rgb(T.dark ? '#343A44' : '#E3E6EA'); G.b = rgb(T.dark ? '#22262D' : '#A3AAB6');
    const order = g.ids.filter(i => this.S[i].r > .06).sort((a, b) => this.S[b].r - this.S[a].r); G.holes = order.map(id => { const o = this.S[id]; return { x: o.x, z: o.z, r: o.r, w: .09 + o.r * .045, c: gn < o.safe && now / 120 % 2 < 1 ? [1, 1, 1] : this.col(id) }; });
    const dots = []; for (const id of order) { const o = this.S[id], h = 2.4 + o.r * 1.6; s.put('tube', o.x, -h, o.z, o.r * 2 + .02, h, o.r * 2 + .02, this.col(id), { b: 0, pat: 3 }); if (!o.on) continue; dots.push([id, o.x, o.z, 2.6 + o.r * 1.5]); this.name(id, o.x, .2, o.z - o.r - .9); }
    for (const cell of this.L.cells) { const on = this.seen(cell.x, cell.z, 6), edge = k.one && Math.hypot(cell.x, cell.z) > this.R - 6; if (on || edge) for (const o of cell.l) {
      if (!o.t && edge && Math.hypot(o.x, o.z) > this.R) { o.t = on ? now : now - FALL; o.by = null; } if (!on) continue; const u = o.t ? (now - o.t) / FALL : 0; if (u >= 1 || !this.seen(o.x, o.z, 2)) continue; let { x, z } = o, y = 0, q = null, n = 1;
      if (o.t) { const f = this.S[o.by], e = Math.min(1, u * 1.7) * .55; if (f) { x = lerp(x, f.x, e); z = lerp(z, f.z, e); } y = -u * u * (5 + o.need * 5); const dx = f ? f.x - o.x : o.x, dz = f ? f.z - o.z : o.z; q = tilt(dz, -dx, Math.min(1.25, u * 2.1), -o.a); if (u > .7) n = 1 - (u - .7) * 1.2; }
      else if (now < o.back + 420) y = (1 - ease.out((now - o.back) / 420)) * 7; this.thing(o, x, y, z, q ?? [0, Math.sin(-o.a / 2), 0, Math.cos(-o.a / 2)], n, !o.t && o.v > 15 && z > w.z && z - w.z < o.need + w.r + TALL[o.k] && Math.abs(x - w.x) < o.need * .8 + w.r ? .5 : 1);
    } }
    this.shards(dt); this.finish(c); if (me?.on && g.live()) this.warn(c, me, t); this.map(c, dots); this.th.draw(c); if (me && !me.on && !k.one) this.back(c, this.by, this.wait);
  }
  /** Un objet de la ville : quelques formes autour de sa base. a : en trame quand il cache mon trou. */
  thing(o, x, y, z, q, n, a) {
    const s = this.sc, put = (m, X, Y, Z, w, h, d, c, b = .06, pat = 0) => { X *= n; Y *= n; Z *= n; const tx = 2 * (q[1] * Z - q[2] * Y), ty = 2 * (q[2] * X - q[0] * Z), tz = 2 * (q[0] * Y - q[1] * X); s.put(m, x + X + q[3] * tx + q[1] * tz - q[2] * ty, y + Y + q[3] * ty + q[2] * tx - q[0] * tz, z + Z + q[3] * tz + q[0] * ty - q[1] * tx, w * n, h * n, d * n, c, { b, pat, q, a }); };
    const P = PAL[o.c], G = o.c % 2 ? GREEN : SAGE;
    switch (o.k) {
      case 'plot': put('box', 0, 0, 0, .34, .06, .34, ORANGE, .02); put('cone', 0, .05, 0, .24, .44, .24, ORANGE, .01, 2); break;
      case 'caisse': put('box', 0, 0, 0, .46, .42, .46, WOOD, .03); put('box', 0, .4, 0, .36, .05, .36, tint(WOOD, .3), .01); break;
      case 'parasol': put('cyl', 0, 0, 0, .07, 1.15, .07, DARK, .01); put('cone', 0, .95, 0, 1.35, .42, 1.35, P, 0, 2); put('cyl', 0, 0, 0, .62, .34, .62, tint(P, .6), .04); break;
      case 'fontaine': put('cyl', 0, 0, 0, 2.3, .4, 2.3, STEEL, .06); put('cyl', 0, .3, 0, 1.96, .13, 1.96, WATER, .01); put('cyl', 0, .3, 0, .34, .7, .34, STEEL, .04); put('cyl', 0, .96, 0, 1.05, .14, 1.05, STEEL, .05); put('ball', 0, 1.02, 0, .5, .46, .5, WATER, 0); break;
      case 'reservoir': for (const [a, b] of FOUR) put('cyl', a * .72, 0, b * .72, .16, 2.1, .16, DARK, .02); put('cyl', 0, 2, 0, 2.5, 1.35, 2.5, P, .1); put('cyl', 0, 2.5, 0, 2.54, .3, 2.54, tint(P, .55), .02); put('cone', 0, 3.33, 0, 2.6, .8, 2.6, tint(P, -.2), 0); break;
      case 'borne': put('cyl', 0, 0, 0, .24, .5, .24, RED, .04); put('ball', 0, .4, 0, .24, .24, .24, RED, 0); break;
      case 'poubelle': put('cyl', 0, 0, 0, .34, .5, .34, STEEL, .03); put('cyl', 0, .48, 0, .4, .08, .4, DARK, .02); break;
      case 'buisson': put('ball', 0, -.06, 0, .72, .62, .72, G, 0); put('ball', .26, -.05, .1, .46, .42, .46, tint(G, .12), 0); break;
      case 'lampe': put('cyl', 0, 0, 0, .1, 1.9, .1, DARK, .01); put('box', .2, 1.82, 0, .56, .1, .16, DARK, .03); put('ball', .4, 1.68, 0, .2, .18, .2, LAMP, 0); break;
      case 'banc': put('box', 0, .22, 0, 1, .1, .38, WOOD, .03); put('box', 0, .36, -.19, 1, .3, .07, WOOD, .02); put('box', -.38, 0, 0, .08, .24, .32, DARK, .01); put('box', .38, 0, 0, .08, .24, .32, DARK, .01); break;
      case 'arbre': { const h = .9 + o.h * .4; put('cyl', 0, 0, 0, .17, h * .7, .17, WOOD, .02); put('ball', 0, h * .42, 0, 1.06, 1.05, 1.06, G, 0); put('ball', .22, h * .8, .1, .64, .64, .64, tint(G, .14), 0); break; }
      case 'sapin': put('cyl', 0, 0, 0, .18, .35, .18, WOOD, .02); put('cone', 0, .26, 0, 1.16, .9, 1.16, PINE, .02); put('cone', 0, .72, 0, .9, .8, .9, PINE, .02); put('cone', 0, 1.14, 0, .62, .72, .62, tint(PINE, .1), .02); break;
      case 'auto': put('box', 0, .14, 0, 1.66, .36, .82, P, .11); put('box', -.08, .46, 0, .88, .3, .7, GLASS, .09); put('box', -.08, .68, 0, .74, .09, .62, P, .04); for (const [a, b] of FOUR) put('ball', a * .5, .02, b * .4, .34, .34, .16, DARK, 0); put('box', .8, .3, -.26, .06, .1, .16, LAMP, .02); put('box', .8, .3, .26, .06, .1, .16, LAMP, .02); break;
      case 'camion': put('box', -.3, .22, 0, 1.6, .98, .96, tint(P, .55), .06); put('box', .84, .22, 0, .56, .72, .9, P, .1); put('box', 1.06, .56, 0, .14, .28, .74, GLASS, .04); for (const [a, b] of FOUR) put('ball', a * .71, .02, b * .46, .4, .4, .18, DARK, 0); break;
      case 'kiosque': put('box', 0, 0, 0, 1.3, .9, 1.1, tint(P, .5), .05); put('box', 0, .88, 0, 1.62, .16, 1.42, P, .05); put('box', 0, .4, .5, .9, .36, .14, DARK, .02); break;
      case 'maison': { const h = 1.05 + o.h * .5; put('box', 0, 0, 0, 1.9, h, 1.8, tint(P, .72), .05); put('roof', 0, h - .02, 0, 2.3, .95, 2.2, P, 0); put('box', 0, 0, .9, .42, .72, .08, tint(P, -.3), .02); for (const a of [-.6, .6]) put('box', a, .42, .9, .34, .34, .06, GLASS, .02); put('box', .5, h + .3, -.3, .26, .6, .26, tint(P, .5), .03); break; }
      case 'immeuble': { const h = 3 + o.h * 1.9; put('box', 0, 0, 0, 2.9, h, 2.9, tint(P, .12), .07, 1); put('box', 0, h, 0, 3.05, .16, 3.05, tint(P, .5), .05); put('box', .6, h + .1, .5, .8, .5, .8, STEEL, .05); put('cyl', -.7, h + .1, -.6, .6, .62, .6, tint(P, .3), .04); break; }
      case 'tour': { const h = 5.6 + o.h * 2.8; put('box', 0, 0, 0, 3.9, .8, 3.9, tint(P, .5), .06); put('box', 0, .8, 0, 3.4, h * .62, 3.4, tint(P, .12), .08, 1); put('box', 0, .8 + h * .62, 0, 2.5, h * .38, 2.5, tint(P, .24), .08, 1); put('box', 0, .8 + h, 0, 2.65, .16, 2.65, tint(P, .55), .05); put('cyl', 0, .9 + h, 0, .12, 1.2, .12, DARK, .01); put('ball', 0, 2 + h, 0, .26, .26, .26, RED, 0); break; }
    }
  }
}
