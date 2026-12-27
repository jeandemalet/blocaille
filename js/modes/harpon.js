import { chord } from '../core/audio.js';
import { l as L, q as Q, p as P } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, aim, dist, turn, tint, kinds, seat, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { rng, mix } from '../core/util.js';
import { ground, floor, SOFT } from '../core/sol.js';
import { blocksOf, seatsOf, drawWall, fence, stone, edge } from './cogne.js';
import { Fast, fair, ear, Show, pale } from './tumulte.js';

/* ---------- Le harpon ----------
 * Un seul bouton : le harpon part tout droit. Il ramène un joueur, un poisson, ou il te tire jusqu'au mur qu'il a touché.
 * Une pieuvre s'installe au milieu, des caisses tombent sur le quai, les poissons se changent en or. */
const EVENTS = { pieuvre: ['La pieuvre', 6, 18], banc: ['Banc de poissons dorés', 3, 13], caisses: ['Caisses à harponner', 7, 14], longs: ['Harpons géants', 1, 13] }, ARMS = 6.8, WARN = .85;
const V = 20, REACH = 8.6, BACK = 27, HAUL = 15, FLY = 19, r2 = v => Math.round(v * 100) / 100;
class Dock extends Fast {
  constructor(o) { super(o); this.F = o.F; this.box = new Map(); }
  /** Portée et vitesse du harpon. */
  get far() { return REACH * (this.now === 'longs' ? 1.55 : 1); } get quick() { return V * (this.now === 'longs' ? 1.3 : 1); }
  pace(b) { const h = b.hk; return super.pace(b) * (h ? h.p === 'back' && h.got === undefined ? .7 : .16 : 1); }
  drive(b, dt) { if (b.drag != null || b.fly) { b.vx = b.vz = 0; return; } super.drive(b, dt); }
  /** Rien ne barre le harpon : l'eau, elle, se survole. */
  lane(x, z, X, Z) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / .35); for (let i = 1; i < n; i++) if (this.solid(lerp(x, X, i / n), lerp(z, Z, i / n))) return false; return true; }
  solid(x, z) { return Math.hypot(x, z) > this.R - .1 || this.walls.some(w => !w.low && (w.r ? Math.hypot(x - w.x, z - w.z) < w.r + .08 : Math.abs(x - w.x) < w.w / 2 + .08 && Math.abs(z - w.z) < w.h / 2 + .08)); }
  /** Un poisson à l'instant t : il tourne dans son bassin. */
  fish(f, t) { const p = this.walls[f.p], a = f.a + t * f.w, r = p.r * (.52 + .16 * Math.sin(t * .9 + f.a * 3)); return { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, a: a + (f.w > 0 ? Math.PI / 2 : -Math.PI / 2) }; }
  /** Ce que vise un tireur, s'il est à peu près en face : [cap, cible]. */
  mark(b) {
    let best = null, top = .27; const t = this.clock(), see = (o, k, e0) => { const d = dist(b, o); if (d > this.far + .5 || d < .8) return; const a = aim(b, o, d / this.quick * .7), e = Math.abs(turn(b.dir, a)) + e0; if (e < top && this.lane(b.x, b.z, o.x, o.z)) { top = e; best = [a, k, o]; } };
    for (const o of this.l) if (o !== b && o.safe <= this.t && o.drag == null) see(o, 'b', 0); for (const f of this.F) if (t > f.back) see(this.fish(f, t + dist(b, this.walls[f.p]) / this.quick), 'f', .06); for (const o of this.box.values()) see(o, 'c', .03); if (this.octo) see(this.octo, 'o', -.02); return best;
  }
  press(b) { if (b.hk || b.drag != null || b.fly || !this.law && b.id !== this.mine) return; const m = this.mark(b); this.cast(b, m ? m[0] : b.dir); this.ev.push(['cast', b, [b.id, r2(b.x), r2(b.z), r2(b.dir)]]); }
  cast(b, a, x = b.x, z = b.z) { b.dir = a; b.hk = { p: 'out', x: x + Math.cos(a) * .6, z: z + Math.sin(a) * .6, a, d: .6, t: 0 }; b.cd = .3; }
  free(o) { o.drag = null; o.fly = o.ghost = false; }
  /** Lâche tout : le harpon rentre, la prise est libre. */
  let(b) { const h = b.hk; if (h?.p === 'haul') { const o = this.b.get(h.who); if (o) this.free(o); } if (h?.p === 'fly') this.free(b); b.hk = null; }
  grab(b, o) { this.let(o); o.drag = b.id; o.fly = o.ghost = true; b.hk = { p: 'haul', who: o.id, x: o.x, z: o.z, a: aim(b, o), t: 0 }; }
  step(dt) { super.step(dt); for (const b of this.l) if (b.hk) this.hook(b, dt); }
  hook(b, dt) {
    const h = b.hk, F = this.fast; h.t += dt; if (h.p === 'out') {
      const n = Math.max(1, Math.ceil(this.quick * F * dt / .22)), s = this.quick * F * dt / n; for (let i = 0; i < n && h.p === 'out'; i++) {
        h.x += Math.cos(h.a) * s; h.z += Math.sin(h.a) * s; h.d += s; if (this.solid(h.x, h.z)) { h.p = 'fly'; h.t = 0; b.fly = b.ghost = true; this.ev.push(['stick', b]); return; }
        if (this.law && this.bite(b, h)) return; if (h.d > this.far) h.p = 'back';
      }
    } else if (h.p === 'back') { const d = dist(h, b), s = BACK * F * dt; h.a = aim(b, h); if (d < .75 + s) { b.hk = null; b.cd = .28 / F; if (h.got !== undefined) this.ev.push(['home', b, h]); } else { h.x += (b.x - h.x) / d * s; h.z += (b.z - h.z) / d * s; } }
    else if (h.p === 'haul') { const o = this.b.get(h.who); if (!o?.on) { b.hk = null; return; } const d = dist(h, b), s = HAUL * F * dt; h.a = aim(b, h); if (d < b.r + o.r + .2 + s || h.t > 1.6) { if (this.law) { this.let(b); this.ev.push(['reel', b, o]); } return; } h.x += (b.x - h.x) / d * s; h.z += (b.z - h.z) / d * s; o.x = h.x; o.z = h.z; }
    else { const d = dist(h, b), s = FLY * F * dt; if (d < b.r + .3 + s || h.t > .8) { this.let(b); b.cd = .32 / F; this.ev.push(['foot', b]); return; } b.x += (h.x - b.x) / d * s; b.z += (h.z - b.z) / d * s; }
  }
  /** Chez l'hôte : ce que mord le harpon. */
  bite(b, h) {
    for (const o of this.l) if (o !== b && o.safe <= this.t && o.drag == null && Math.hypot(o.x - h.x, o.z - h.z) < o.r + .34) { if (o.bub > this.t) { h.p = 'back'; this.ev.push(['pop', b, o]); return true; } this.grab(b, o); this.ev.push(['bite', b, o]); return true; }
    for (const o of this.l) if (o !== b && o.hk?.p === 'out' && Math.hypot(o.hk.x - h.x, o.hk.z - h.z) < .75) { o.hk.p = h.p = 'back'; this.ev.push(['clash', b, o]); return true; }
    if (this.octo && Math.hypot(this.octo.x - h.x, this.octo.z - h.z) < 1.5) { h.p = 'back'; this.ev.push(['octo', b]); return true; }
    for (const [i, o] of this.box) if (Math.hypot(o.x - h.x, o.z - h.z) < 1) { this.box.delete(i); h.p = 'back'; h.crate = 1; this.ev.push(['crate', b, i, o]); return true; }
    const t = this.clock(); for (const f of this.F) { if (t < f.back) continue; const q = this.fish(f, t); if (Math.hypot(q.x - h.x, q.z - h.z) < .85) { f.back = t + (this.now === 'banc' ? 1.1 : 3.5 + this.dice() * 3); h.p = 'back'; h.got = f.gold ? 1 : 0; this.ev.push(['fish', b, f]); return true; } } return false;
  }
}
/** Le quai : des bassins, puis des murs autour. */
const dock = (seed, n, k, clock) => {
  const R = 10.6 + n * 1.2, r = rng(mix(seed, 5150)), seats = seatsOf(n, R * .66), ponds = [{ x: 0, z: 0, r: 2.5 + n * .14 }], m = 1 + (n > 2) + (n > 4); for (let i = 0; i < 60 && ponds.length <= m; i++) { const a = r() * TAU, q = 1.5 + r() * .7, d = lerp(ponds[0].r + q + 1.9, R - q - 2, r()), x = Math.cos(a) * d, z = Math.sin(a) * d; if (ponds.every(p => Math.hypot(p.x - x, p.z - z) > p.r + q + 1.8) && seats.every(s => Math.hypot(s[0] - x, s[1] - z) > q + 1.5)) ponds.push({ x, z, r: q }); }
  const F = []; ponds.forEach((p, i) => { p.low = true; p.c = 5; const c = i ? 1 + (p.r > 1.8) : 3; for (let j = 0; j < c; j++) F.push({ i: F.length, p: i, a: r() * TAU + j * TAU / c, w: (r() < .5 ? -1 : 1) * r.range(.5, .95), back: 0, gold: F.length === 1 }); });
  const walls = blocksOf(seed, R, 3 + n, [...seats, ...ponds.flatMap(p => [[p.x, p.z], ...Array.from({ length: 8 }, (_, i) => [p.x + Math.cos(i * TAU / 8) * p.r, p.z + Math.sin(i * TAU / 8) * p.r])])], { min: 1.3, max: 2.5, mid: 2.4, pillar: .6, far: 3 }); for (const w of walls) if (w.c === 5) w.c = 7;
  return Object.assign(new Dock({ R, lives: 5, moods: ['glisse', 'vite', 'nuit'], acc: 44 * k.fast, v: 6.6 * k.fast, bump: .4, walls: [...ponds, ...walls], sol: ground(seed, R, seats, SOFT, { mid: ponds[0].r + 1.2, walls: [...ponds, ...walls] }), F }), { fast: k.fast, clock, dice: rng(mix(seed, 5151)) });
};
const body = () => ({ r: .72, hk: null, drag: null, fly: false, ghost: false });
/** Range dans le monde ce que raconte l'hôte ; pour les joueurs comme pour les robots. */
const follow = (W, d, me) => {
  if (d.t) { const [id, x, z, a] = d.t, b = W.b.get(id); if (b && !(id === me && b.hk?.p === 'out')) W.cast(b, a, x, z); else if (b) b.hk.a = a; } if (d.c) { const b = W.b.get(d.c[0]), o = W.b.get(d.c[1]); if (b && o) W.grab(b, o); } if (d.k) for (const i of d.k) { const h = W.b.get(i)?.hk; if (h) h.p = 'back'; }
  if (d.f) { const [id, i, back, gold] = d.f, b = W.b.get(id), f = W.F[i]; if (b?.hk) { b.hk.p = 'back'; b.hk.got = f.gold ? 1 : 0; } f.back = back; f.gold = !!gold; } if (d.x !== undefined) { const b = W.b.get(d.x); if (b) { W.let(b); W.free(b); } }
  if (d.cs) for (const [i, x, z] of d.cs) W.box.set(i, { x, z }); if (d.cq) { const h = W.b.get(d.cq[0])?.hk; W.box.delete(d.cq[1]); if (h) { h.p = 'back'; h.crate = 1; } } if (d.cx) W.box.clear();
  if (d.oc !== undefined) W.octo = d.oc ? { x: 0, z: 0, hp: d.oc, max: d.oc } : null; if (d.oh) { const h = W.b.get(d.oh[1])?.hk; if (h) h.p = 'back'; if (W.octo) W.octo.hp = d.oh[0]; if (d.oh[0] < 1) W.octo = null; } if (d.bk !== undefined) { const h = W.b.get(d.bk)?.hk; if (h) h.p = 'back'; }
  if (d.ba !== undefined) for (const f of W.F) { f.gold = d.ba ? true : f.i === 1; if (d.ba) f.back = Math.min(f.back, W.clock()); }
};
const base = {
  id: 'harpon', name: 'Le harpon', arena: true, referee: true, trio: true, cat: 'arenes', how: 'Le harpon file tout droit et vise un peu à ta place. S\'il accroche quelqu\'un, il le ramène jusqu\'à toi : trois points, et le double si c\'est le meneur, qui porte la couronne. S\'il touche un mur, c\'est toi qu\'il tire, même au-dessus de l\'eau. Les poissons valent un point, le doré trois. Deux moments sont annoncés par partie : une pieuvre qui attrape ceux qui traînent près de l\'eau, un banc de poissons dorés, des caisses à harponner, ou des harpons géants. À la fin, tout compte double.',
  art: L('M3 21L15.500 8.500', 'G', 2.200) + P('M22 2L20.200 11.200L12.800 3.800Z', 'K') + L('M13 6.500L10 11.500M17.500 11L12.500 14', 'K', 2) + Q(1, 15.500, 7.500, 'R', 1.800),
  server(s, k) {
    const W = dock(s.seed, s.ids.length, k, () => s.t()); W.law = true; let no = 0, reach = 0;
    const F = fair(s, k, W, {
      ev: EVENTS, gifts: ['bulle', 'eclair', 'onde'], gap: 9, min: 6,
      start(e) {
        if (e === 'caisses') { const l = []; for (let i = 0; i < 5 + s.ids.length; i++) { const [x, z] = W.spot(s.rng, 1.1); if (!W.open(x, z, .7) || [...W.box.values()].some(o => Math.hypot(o.x - x, o.z - z) < 1.6)) continue; W.box.set(++no, { x, z, k: no % 3 }); l.push([no, r2(x), r2(z)]); } s.all({ cs: l }); }
        else if (e === 'pieuvre') { const hp = 5 + s.ids.length * 2; W.octo = { x: 0, z: 0, hp }; reach = s.t() + 1.6; s.all({ oc: hp }); }
        else if (e === 'banc') { s.all({ ba: 1 }); for (const f of W.F) { f.gold = true; f.back = Math.min(f.back, s.t()); } }
      },
      stop(e) { if (e === 'caisses') { W.box.clear(); s.all({ cx: 1 }); } if (e === 'pieuvre' && W.octo) { W.octo = null; s.all({ oc: 0 }); } if (e === 'banc') { s.all({ ba: 0 }); for (const f of W.F) f.gold = f.i === 1; } },
    });
    const J = F.judge({
      seat: (id, _, i) => seat(s.ids.length, i, W.R * .66), body, fresh: body, dead(i, by, b) { W.let(b); W.free(b); }, gone(i) { const b = W.b.get(i); if (b) { W.let(b); W.free(b); } },
      ev(e) {
        const [a, b, o] = e; if (a === 'cast') s.all({ t: o }); else if (a === 'bite') s.all({ c: [b.id, o.id] }); else if (a === 'clash') s.all({ k: [b.id, o.id] });
        else if (a === 'fish') { const p = F.pay(b.id, o.gold ? 3 : 1), g = W.now === 'banc' || !W.F.some(f => f !== o && f.gold) && s.rng() < .4; s.all({ f: [b.id, o.i, r2(o.back), g ? 1 : 0], pp: p }); o.gold = g; } else if (a === 'reel' && o.on) { s.all({ kp: [b.id, F.pay(b.id, 3, o.id)] }); b.cd = .3; J.kill(o.id, b.id, 'h'); }
        else if (a === 'pop') { F.save(o); s.all({ bk: b.id }); } else if (a === 'crate') { const q = e[3].k, p = F.pay(b.id, q ? 3 : 2); s.all({ cq: [b.id, o, p] }); if (!q) F.put(o % 2 ? 'bulle' : 'eclair', [b.x + Math.cos(b.dir) * 1.6, b.z + Math.sin(b.dir) * 1.6]); }
        else if (a === 'octo' && W.octo) { const hp = --W.octo.hp, p = F.pay(b.id, hp < 1 ? 7 : 2); s.all({ oh: [hp, b.id, p] }); reach = Math.max(reach, s.t() + .6); if (hp < 1) W.octo = null; }
      },
      /** La pieuvre lance un bras là où se tient le plus proche ; on a le temps de filer. */
      tick(t) { if (!W.octo || t < reach) return; const o = W.l.filter(b => b.safe < W.t && b.drag == null && !b.fly && Math.hypot(b.x, b.z) < ARMS).sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z))[0]; if (!o) { reach = t + .3; return; } reach = t + 2.1 / k.fast; const x = r2(o.x + o.vx * .25), z = r2(o.z + o.vz * .25); s.all({ te: [x, z] }); s.after(WARN, () => { if (!W.octo) return; for (const b of W.l) if (b.on && b.safe < W.t && !b.fly && Math.hypot(b.x - x, b.z - z) < 1.15 && !F.save(b)) J.kill(b.id, null, 'o'); }); },
    }); return J;
  },
  client: (g, k) => new Quay(g, k),
  bot(b, k) {
    const W = dock(b.seed, b.ids.length, k, () => b.t()), E = ear(W, EVENTS, b), arm = { t: -9 }; let was = 0, wait = 1 + b.rng(), goal = null, till = 0, side = b.rng() < .5 ? 1 : -1; const shots = []; return pilot(b, k, W, (me, l, t) => {
      W.t = t; const e = Math.min(.4, t - was); was = t; for (const o of [me, ...l]) if (o.hk) for (let q = e; q > 0 && o.hk; q -= .03) W.hook(o, .03); W.ev.length = 0; me.dir ??= 0; if (me.drag != null || me.fly || me.hk) return [null, 0];
      for (const s of shots) { if (t - s.t > .5 || s.id === b.id) continue; const X = me.x - s.x, Z = me.z - s.z, far = X * Math.cos(s.a) + Z * Math.sin(s.a), off = Z * Math.cos(s.a) - X * Math.sin(s.a); if (far < 0 || far > REACH || Math.abs(off) > 1.4) continue; s.dodge ??= b.rng() < .2 + b.level * .6; if (s.dodge) return [s.a + (off >= 0 ? 1 : -1) * Math.PI / 2, 0]; }
      if (t - arm.t < WARN && Math.hypot(me.x - arm.x, me.z - arm.z) < 2 && b.rng() < .35 + b.level * .6) return [Math.atan2(me.z - arm.z + me.z * .2, me.x - arm.x + me.x * .2), 0];
      if (t > wait) { const m = W.mark(me); if (m && !(m[1] === 'b' && m[2].born !== undefined && t - m[2].born < 1.7)) { wait = t + lerp(2.2, .8, b.level) * (.5 + b.rng()); if (b.rng() < .35 + b.level * .6) return [r2(m[0]), 1]; } }
      const foe = l.filter(o => o.drag == null).sort((x, y) => dist(me, x) - dist(me, y))[0], fish = W.F.filter(f => t > f.back).map(f => ({ ...W.fish(f, t + .3), f })).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (t > till) { till = t + 1.2 + b.rng() * 2; goal = b.rng() < .55 && foe ? 'foe' : fish ? 'fish' : 'foe'; if (b.rng() < .4) side = -side; }
      const gi = E.near(me, 5); if (gi && b.rng() < .8) return [aim(me, gi), 0]; if (W.octo && Math.hypot(me.x, me.z) < 5.4 && b.level > .4) return [Math.atan2(me.z, me.x) + side * .6, 0];
      const box = [...W.box.values()].sort((x, y) => dist(me, x) - dist(me, y))[0], to = W.octo && b.level > .3 ? W.octo : box && dist(me, box) < 9 ? { ...box, vx: 0, vz: 0 } : goal === 'fish' && fish ? fish : foe ?? fish; if (!to) return [null, 0]; const d = dist(me, to), a = aim(me, to, .25), see = W.lane(me.x, me.z, to.x, to.z); if (d < 7 && see) return [Math.abs(turn(me.dir, a)) > .22 ? a : d < 3.4 ? a + Math.PI * .8 : a + side * (Math.floor(t * 1.4) % 2 ? .9 : 0), 0]; return [a, 0];
    }, { on(d) { E.hear(d); follow(W, d, -1); if (d.te) { arm.x = d.te[0]; arm.z = d.te[1]; arm.t = b.t(); } if (d.b) { const o = W.b.get(d.b[0]); Object.assign(o, body()); } if (d.t) { shots.push({ id: d.t[0], x: d.t[1], z: d.t[2], a: d.t[3], t: b.t() }); if (shots.length > 6) shots.shift(); } } });
  },
};
export const harpon = kinds({ ...base, demo: reel(() => harpon[0], { span: 9.8, seed: 21, n: 4, secs: 9 }) }, ['Harponne les autres et ramène-les à toi. Un mur, et c\'est toi qui voles.', 'Cinq vies, et le quai rétrécit. Sans vie, sors un joueur pour lui prendre la sienne.', 'Tout va plus vite, une minute seulement.']); harpon[1].secs = 90;

const INKY = rgb(COL[6]), WOOD = rgb('#B9854F'), STEEL = [.62, .65, .72], ROPE = [.86, .74, .52], FISH = rgb('#DE7B34'), GOLD = rgb('#F2C230');
class Quay extends Ring {
  constructor(g, k) { super(g, k, dock(g.seed, g.ids.length, k, () => g.t()), true); this.W.mine = g.id; this.S = new Show(this, EVENTS, k); this.tent = []; }
  dim(b) { return super.dim(b) * (b.rev ? .72 : 1); }
  body() { return body(); } born(b) { this.S.born(b); Object.assign(b, body()); }
  hear(d, now) {
    this.S.hear(d, now);
    const { g, W } = this, mid = [g.W / 2, g.area.y + g.area.h * .34]; follow(W, d, g.id);
    if (d.cs) for (const [i] of d.cs) W.box.get(i).t0 = now; if (d.cq) { const [by, , p] = d.cq, b = W.b.get(by); if (b?.hk) this.boom(b.hk.x, .7, b.hk.z, WOOD, 7, 5, .22); if (by === g.id) { g.sfx('place'); g.buzz('click'); g.gain(p, ...mid, { size: 32 }); } }
    if (d.oc) { this.octoT = now; for (let i = 0; i < 26; i++) this.boom(0, .4, 0, rgb(COL[5]), 1, 9, .3); g.sfx('splash', { vol: .9, rate: .6 }); } if (d.te) this.tent.push({ x: d.te[0], z: d.te[1], t: now });
    if (d.oh) { const [hp, by, p] = d.oh; this.ouch = now; this.boom(0, 1.4, 0, INKY, hp < 1 ? 40 : 10, hp < 1 ? 11 : 6, .3); g.sfx(hp < 1 ? 'boom' : 'hit', { vol: by === g.id ? .9 : .35, rate: 1.2 }); if (hp < 1) { this.tent.length = 0; g.fx.shake(10); } if (by === g.id) { g.buzz('heavy'); g.gain(p, ...mid, { size: 30 + p * 2 }); if (hp < 1) chord(3, 6, .9); } }
    if (d.kp && d.kp[0] === g.id && d.kp[1]) { chord(1, 5, .9); g.gain(d.kp[1], ...mid, { size: 44 }); } if (d.t && d.t[0] !== g.id) g.sfx('swish', { vol: .3, rate: 1.4 });
    if (d.c) { const [by, who] = d.c, o = W.b.get(who); if (o) this.boom(o.x, .8, o.z, this.col(who), 8, 5, .22); if (by === g.id) { g.sfx('zap', { vol: .7 }); g.buzz('heavy'); } else if (who === g.id) { g.sfx('warn', { vol: .7 }); g.buzz('fall'); g.fx.shake(8); } else g.sfx('hit', { vol: .3 }); }
    if (d.k) { const h = W.b.get(d.k[0])?.hk; if (h) this.boom(h.x, .7, h.z, [1, .93, .6], 12, 6, .18); g.sfx('hit', { vol: .6, rate: 1.7 }); if (d.k.includes(g.id)) g.buzz('heavy'); }
    if (d.f) { const [id, i] = d.f, f = W.F[i], h = W.b.get(id)?.hk, q = W.fish(f, g.t()); this.boom(q.x, .2, q.z, rgb(COL[5]), 12, 5, .2); if (id === g.id) { const v = d.pp; g.sfx('splash', { vol: .6, rate: 1.2 }); g.note(v > 2 ? 12 : 7); g.buzz('click'); if (v) g.gain(v, ...mid, { size: v > 2 ? 40 : 28 }); } else g.sfx('splash', { vol: .15 }); }
    if (d.x !== undefined && d.why === 'o') { const b = this.gone.at(-1); this.boom(b.x, .5, b.z, rgb(COL[5]), 16, 6, .24); g.sfx('splash', { vol: d.x === g.id ? 1 : .4 }); }
  }
  ev(e) { const { g } = this, b = e[1], me = b.id === g.id; if (e[0] === 'cast' && me) { g.sfx('swish', { vol: .8, rate: 1.1 }); g.buzz('click'); } else if (e[0] === 'stick') { g.sfx('place', { vol: me ? .8 : .25 }); if (me) g.buzz('heavy'); if (b.hk) this.boom(b.hk.x, .7, b.hk.z, [.9, .86, .75], 6, 4, .16); } else if (e[0] === 'foot' && me) g.sfx('tap', { vol: .5 }); }
  /** Un bassin : une margelle, l'eau, deux reflets qui dérivent. */
  pond(p, t) {
    const { sc } = this, W1 = rgb(T.dark ? '#24566B' : '#4B9AB3'), n = Math.round(p.r * 7); sc.put('cyl', p.x, .004, p.z, p.r * 2, .03, p.r * 2, tint(W1, -.12), { b: 0 }); sc.put('cyl', p.x, .02, p.z, p.r * 1.72, .03, p.r * 1.72, W1, { b: 0 }); for (let i = 0; i < n; i++) { const a = i * TAU / n; sc.put('box', p.x + Math.cos(a) * (p.r + .12), 0, p.z + Math.sin(a) * (p.r + .12), .42, .2, TAU * p.r / n * .92, i % 2 ? stone() : tint(stone(), .22), { yaw: -a, b: .07 }); }
    for (let i = 0; i < 3; i++) { const u = (t * .16 + i / 3) % 1, a = i * 2.1 + p.x; sc.put('box', p.x + Math.cos(a) * p.r * .5, .055, p.z + (u - .5) * p.r * 1.1, .5, .01, .08, tint(W1, .45), { b: 0, a: Math.sin(u * Math.PI) * .8 }); }
  }
  carp(x, y, z, a, gold, t) { const col = gold ? GOLD : FISH, put = craft(this.sc, x, y, z, a, gold ? 1.25 : 1.05), w = Math.sin(t * 9) * .35; put('ball', .06, 0, 0, .86, .36, .5, col, { b: 0, pat: gold ? 5 : 0 }); for (const s of [-1, 1]) { put('box', -.5, .1, w * .3 + s * .13, .36, .1, .15, tint(col, -.15), { b: .04, yaw: -a + w + s * .6 }); put('ball', .3, .2, s * .12, .11, .1, .11, [.09, .095, .115], { b: 0 }); } put('box', 0, .3, 0, .3, .1, .08, tint(col, -.15), { b: .03 }); }
  box(o, y, a, s = 1) { const { sc } = this; sc.put('box', o.x, y, o.z, 1.1 * s, .95 * s, 1.1 * s, WOOD, { b: .08, yaw: a }); sc.put('box', o.x, y + .36 * s, o.z, 1.16 * s, .2 * s, 1.16 * s, tint(WOOD, -.25), { b: .04, yaw: a }); sc.put('box', o.x, y + .9 * s, o.z, .34 * s, .12 * s, .34 * s, STEEL, { b: .04, yaw: a }); }
  /** La pieuvre : une grosse tête, deux yeux, des bras qui ondulent ; un bras de plus quand elle attaque. */
  octopus(now) {
    const { sc, W } = this, o = W.octo, u = clamp((now - (this.octoT ?? 0)) / 500, 0, 1), hit = now - (this.ouch ?? 0) < 110, c = hit ? [1, 1, 1] : INKY, y = lerp(-2.4, 0, 1 - (1 - u) ** 3) + Math.sin(now / 420) * .1, w = this.view, a = Math.atan2(w.z, w.x), sick = clamp((now - (this.ouch ?? 0)) / 260, 0, 1); sc.put('ball', 0, y + .1, 0, 2.7 * (2 - sick), 2.7 * sick + .2, 2.7 * (2 - sick), c, { b: 0 }); const put = craft(sc, 0, y, 0, a, 1); for (const e of [-.42, .42]) { put('ball', 1, 1.15, e, .5, .74, .62, [1, 1, 1], { b: 0 }); put('ball', 1.22, 1.3, e * .92, .26, .4, .32, [.09, .095, .115], { b: 0 }); } put('box', 1.26, .72, 0, .16, .16, .5, tint(INKY, -.5), { b: .06 });
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + .2; for (let j = 0; j < 5; j++) { const d = 1.1 + j * .38, v = q + Math.sin(now / 330 + i + j * .7) * .16, s = .62 - j * .09; sc.put('ball', Math.cos(v) * d, y + .05 + Math.sin(now / 260 + i * 2 + j) * .16, Math.sin(v) * d, s, s, s, j % 2 ? tint(INKY, .2) : c, { b: 0 }); } }
    this.tent = this.tent.filter(e => now - e.t < WARN * 1000 + 420); for (const e of this.tent) { const T1 = (now - e.t) / 1000, k = T1 < WARN ? 0 : Math.sin(clamp((T1 - WARN) / .4, 0, 1) * Math.PI), D = Math.hypot(e.x, e.z), q = Math.atan2(e.z, e.x), r = rgb(COL[1]), s = 2.3 * (1 + (1 - clamp(T1 / WARN, 0, 1)) * .7); if (T1 < WARN) { for (let i = 0; i < 14; i++) { const v = i / 14 * TAU + now / 500; sc.put('box', e.x + Math.cos(v) * s / 2, .05, e.z + Math.sin(v) * s / 2, .13, .05, .4, r, { yaw: -v, b: 0, pat: 5 }); } sc.put('cyl', e.x, .03, e.z, 2.3 * clamp(T1 / WARN, 0, 1), .03, 2.3 * clamp(T1 / WARN, 0, 1), INKY, { b: 0, pat: 4, a: .5 }); } if (k > 0) for (let j = 0; j < 14; j++) { const f = j / 13 * k, z = .85 - j * .035; sc.put('ball', Math.cos(q) * D * f, Math.sin(f * Math.PI) * 1.9 + .05, Math.sin(q) * D * f, z, z, z, j % 2 ? tint(INKY, .2) : INKY, { b: 0 }); } }
  }
  /** La corde et sa pointe. */
  spear(b, col) {
    const h = b.hk, { sc } = this, a = aim(b, h), y = .62, x0 = b.x + Math.cos(a) * .55, z0 = b.z + Math.sin(a) * .55, d = Math.hypot(h.x - x0, h.z - z0); if (d > .2) { const n = Math.max(1, Math.round(d / .8)); for (let i = 0; i < n; i++) { const u = (i + .5) / n; sc.put('box', lerp(x0, h.x, u), y + (h.p === 'back' ? -Math.sin(u * Math.PI) * .3 : 0), lerp(z0, h.z, u), d / n * 1.03, .09, .09, i % 2 ? ROPE : tint(ROPE, -.18), { yaw: -a, b: 0 }); } }
    const f = h.p === 'back' || h.p === 'haul' ? aim(b, h) : h.a, put = craft(sc, h.x, y - .05, h.z, f, 1); put('box', -.1, 0, 0, .9, .16, .16, STEEL, { b: .03 }); for (const s of [-1, 1]) put('box', .16, .01, s * .17, .5, .14, .13, STEEL, { b: .03, yaw: -(f - s * .75) }); put('box', -.42, -.02, 0, .22, .22, .22, col, { b: .05 });
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), my = this.me; this.shoot(w.x, w.z, 13.8, dt); fence(sc, this.R, (a, i) => [i % 4 < 2 ? rgb(T.dark ? '#7A5A38' : '#B98250') : rgb(T.dark ? '#64492D' : '#A06F42')]); for (const e of W.walls) if (this.seen(e.x, e.z, e.low ? e.r + 1 : 3)) e.low ? this.pond(e, t) : e.k || drawWall(sc, e); floor(sc, W, (x, z, r) => this.seen(x, z, r)); this.S.floor(sc); if (W.octo) this.octopus(now); else this.tent.length = 0;
    for (const [i, o] of W.box) if (this.seen(o.x, o.z, 1)) { const y = Math.max(0, 9 * (1 - (now - (o.t0 ?? 0)) / 400)); if (y) sc.put('box', o.x, .02, o.z, 1.1, .02, 1.1, T.dark ? [.06, .07, .08] : [.76, .78, .82], { b: 0, pat: 4 }); this.box(o, y, i * 1.3); }
    for (const f of W.F) { if (t < f.back) continue; const q = W.fish(f, t), u = clamp((t - f.back) / .4, 0, 1), y = lerp(-.3, .02, u); this.carp(q.x, y + (f.gold ? .04 : 0), q.z, q.a, f.gold, t + f.i); }
    if (my?.on && !my.hk && my.drag == null && !my.fly && !this.demo && t > 0) { const m = W.mark(my), a = m ? m[0] : my.dir, col = this.col(g.id); let far = W.far; if (m) far = dist(my, m[2]) - 1; else for (let d = 1; d < W.far; d += .3) if (W.solid(my.x + Math.cos(a) * d, my.z + Math.sin(a) * d)) { far = d; break; } for (let d = 1.3; d < far; d += .75) sc.put('cyl', my.x + Math.cos(a) * d, .07, my.z + Math.sin(a) * d, .22, .04, .22, col, { b: .01, a: my.cd > 0 ? .4 : 1 }); if (m) { const s = ({ f: 1.4, c: 1.7, o: 3.6 }[m[1]] ?? 2) + Math.sin(now / 90) * .12; for (let i = 0; i < 12; i++) { const e = i * TAU / 12 + now / 700; sc.put('box', m[2].x + Math.cos(e) * s * .55, .08, m[2].z + Math.sin(e) * s * .55, .14, .05, .34, col, { yaw: -e, b: .01 }); } } }
    for (const b of W.l) {
      const col = pale(b, this.col(b.id)), dim = this.dim(b), h = b.hk, held = b.drag != null, run = held || b.fly ? 0 : Math.min(1, Math.hypot(b.vx, b.vz) / 7), y = held ? .32 + Math.sin(W.t * 40) * .06 : b.fly ? .4 : 0, a = held ? aim(b, W.b.get(b.drag) ?? b) : h ? h.a : b.dir; hero(sc, b.x, y, b.z, a, col, { s: 1, run, t: W.t + b.id, dim, squash: h?.p === 'haul' ? .25 : b.cd > .15 && !h ? .15 : 0 }); if (!held) craft(sc, b.x, y, b.z, a, 1)('box', .5, .5, .46, .7, .22, .22, STEEL, { b: .05, a: dim }); if (!h && !held && b.cd <= 0) craft(sc, b.x, y, b.z, a, 1)('box', .98, .53, .46, .34, .14, .14, tint(STEEL, .3), { b: .03, a: dim });
      if (h) { this.spear(b, col); if (h.crate) this.box(h, .4, h.a, .8); if (h.got !== undefined) this.carp(h.x, .5, h.z, h.a, h.got === 1, W.t * 3); } this.S.worn(sc, b, 2.3); this.name(b.id, b.x, 1.7 + y, b.z);
    }
    this.gone = this.gone.filter(b => now - b.t < 520); for (const b of this.gone) { const u = (now - b.t) / 520; hero(sc, b.x, Math.sin(u * Math.PI) * 2.2, b.z, b.dir + u * 11, pale(b, this.col(b.id)), { s: 1 - u * u * .8 }); }
    this.shards(dt); this.th.icon = 'hook'; this.end(c, undefined, (x, y, r) => { c.fillStyle = COL[5]; for (const p of W.walls) if (p.low) { c.beginPath(); c.arc(x + p.x * r / this.R0, y + p.z * r / this.R0, p.r * r / this.R0, 0, 7); c.fill(); } this.S.dots(c, x, y, r); c.fillStyle = COL[7]; for (const o of W.box.values()) c.fillRect(x + o.x * r / this.R0 - 2.5, y + o.z * r / this.R0 - 2.5, 5, 5); if (W.octo) { c.fillStyle = COL[6]; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } }); if (this.demo) return; this.S.top(c, t); if (W.octo && my?.on && g.live()) edge(this, c, W.octo, COL[6], c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -2, 7, 0, 7); c.fill(); c.fillRect(-6, 1, 3, 7); c.fillRect(-1.5, 1, 3, 7); c.fillRect(3, 1, 3, 7); });
    if (W.octo) { const o = W.octo, p = sc.spot(0, 0, 3.4); if (p.y > g.area.y + 6 && p.y < g.H - 20) { c.fillStyle = T.dark ? '#00000066' : '#FFFFFFAA'; c.fillRect(p.x - 41, p.y - 1, 82, 8.5); c.fillStyle = COL[6]; c.fillRect(p.x - 40, p.y, 80 * o.hp / o.max, 6.5); } }
  }
}
