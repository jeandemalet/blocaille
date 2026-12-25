import { rng, mix } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, o as O, q as Q } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, dist, turn, tint, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, drawWall, fence, stone } from './cogne.js';

/* ---------- Incognito ----------
 * Une foule de passants tous pareils, et parmi eux les joueurs. Il faut marcher comme eux, faire sonner les cloches, et repérer les autres. */
const V = 3.3, HIT = 2.1, COAT = rgb('#8E96A4'), HAT = rgb('#3B414C'), HATS = ['#3B414C', '#8C5B3E', '#D2BC8E', '#5E6E8C', '#7A4A5E'].map(rgb), NIGHT = rgb('#767F8E'), WHITE = [1, 1, 1], BELLS = 5, r2 = v => Math.round(v * 100) / 100, crowd = n => 26 + n * 2;
const place = (seed, n) => {
  const R = 11.5 + n * .55, r = rng(mix(seed, 6100)), bells = Array.from({ length: BELLS }, (_, i) => { const a = i / BELLS * TAU + r.range(-.2, .2), d = i ? R * r.range(.56, .72) : R * .1; return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: .72 }; });
  return Object.assign(new World({ R, acc: 60, v: V, cool: 1.1, auto: false, walls: bells }), { bells, press(b) { if (b.stop > this.t) return; b.cd = this.cool; this.ev.push(['coup', b]); } });
};
/** La marche d'un passant : des bouts droits et des pauses, tirés de la graine. Aucun message n'est nécessaire. */
class Folk {
  constructor(W, seed, i, secs) {
    const r = rng(mix(seed, 9000 + i * 7)), pt = () => { for (;;) { const a = r() * TAU, d = Math.sqrt(r()) * (W.R - 1.2), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!W.bells.some(b => Math.hypot(b.x - x, b.z - z) < 1.9)) return [x, z]; } }, ok = (x, z, X, Z) => { const dx = X - x, dz = Z - z, q = dx * dx + dz * dz || 1; return W.bells.every(b => { const k = clamp(((b.x - x) * dx + (b.z - z) * dz) / q, 0, 1); return Math.hypot(b.x - x - dx * k, b.z - z - dz * k) > 1.5; }); };
    let [x, z] = pt(), t = -4 + r() * 2, a = r() * TAU; this.l = [[t, x, z, a, 0]]; while (t < secs + 8) { if (r() < .42) { t += r.range(.4, 2.3); this.l.push([t, x, z, a, 0]); }
      let X, Z, n = 0; do { if (r() < .34) { const b = r.pick(W.bells), u = r() * TAU; X = b.x + Math.cos(u) * 1.62; Z = b.z + Math.sin(u) * 1.62; } else { const u = a + r.range(-2, 2), d = r.range(2, 8); X = x + Math.cos(u) * d; Z = z + Math.sin(u) * d; } if (++n > 30) [X, Z] = pt(); } while (n < 34 && (Math.hypot(X, Z) > W.R - .8 || !ok(x, z, X, Z))); if (n >= 34) { t += .6; this.l.push([t, x, z, a, 0]); continue; } const d = Math.hypot(X - x, Z - z); if (d < .5) continue; a = Math.atan2(Z - z, X - x); this.l.push([t, x, z, a, 1]); t += d / V; x = X; z = Z; this.l.push([t, x, z, a, 0]); }
    this.k = 0; this.dir = this.l[0][3]; this.dead = 0; this.at(0);
  }
  at(t) { const l = this.l; if (l[this.k][0] > t) this.k = 0; while (this.k < l.length - 2 && l[this.k + 1][0] <= t) this.k++; const a = l[this.k], b = l[this.k + 1], u = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1); this.x = lerp(a[1], b[1], a[4] ? u : 0); this.z = lerp(a[2], b[2], a[4] ? u : 0); this.go = a[4]; this.to = a[3]; }
}
export const incognito = solo({
  id: 'incognito', name: 'Incognito', secs: 90, rule: 'Personne ne sait qui tu es. Fais sonner les cloches, démasque les autres.',
  how: 'Tout le monde se ressemble, et seul un petit rond te montre qui tu es. Marche comme les passants. Touche les cloches : chacune vaut un point, mais jamais deux fois de suite la même. Le couteau frappe celui qui est devant toi : un joueur vaut quatre points, un passant t\'en coûte un et te démasque un moment.',
  art: P('M8 2.500H16L17 8H7Z', 'K') + P('M3 8H21V10.500H3Z', 'K') + Q(6.500, 10.500, 11, 'G', 2) + O(9.800, 14.500, 1.5, 'K') + O(14.200, 14.500, 1.5, 'K') + P('M4 24Q4 19.500 12 19.500Q20 19.500 20 24Z', 'R'),
  demo: reel(() => incognito, { n: 3, span: 9, seed: 12 }),
  server(s, k) {
    const W = place(s.seed, s.ids.length), F = Array.from({ length: crowd(s.ids.length) }, (_, i) => new Folk(W, s.seed, i, s.secs ?? 90)); let first = 0;
    const J = judge(s, k, W, {
      seat: (_, i) => { const a = (i + s.rng() * .6) / s.ids.length * TAU, d = W.R * (.35 + s.rng() * .5), x = Math.cos(a) * d, z = Math.sin(a) * d; return W.bells.some(b => Math.hypot(b.x - x, b.z - z) < 1.8) ? W.spot(s.rng, 1.8) : [x, z]; }, body: () => ({ r: .55, ghost: true }), fresh: () => ({ last: -1, stop: 0, hat: s.rng.int(HATS.length) }), born: b => ({ h: b.hat }), dead(id, by) { if (by !== null) s.add(by, 4); },
      ev(e) {
        if (e[0] !== 'coup') return; const b = e[1]; let o = null, q = HIT; const see = f => { const d = dist(b, f); if (d < q && (d < .7 || Math.abs(turn(b.dir, Math.atan2(f.z - b.z, f.x - b.x))) < 1.1)) { q = d; o = f; } }; for (const f of F) if (!f.dead) see(f); for (const f of W.l) if (f !== b && f.safe < W.t) see(f);
        if (!o) { s.all({ c: b.id }); return; } if (o instanceof Folk) { o.dead = 1; b.stop = W.t + 1.5; b.a = null; s.add(b.id, -1); s.all({ c: b.id, f: F.indexOf(o), x0: r2(o.x), z0: r2(o.z) }); } else { s.all({ c: b.id, k: o.id }); J.kill(o.id, b.id); }
      },
      tick(t) { for (const f of F) if (!f.dead) f.at(t); for (const b of W.l) { if (b.stop > W.t) { b.vx = b.vz = 0; b.a = null; } W.bells.forEach((e, i) => { if (i !== b.last && Math.hypot(e.x - b.x, e.z - b.z) < e.r + b.r + .22) { b.last = i; s.add(b.id, 1); s.all({ g: i }); s.to(b.id, { m: i }); } }); } },
    }); return J;
  },
  client: (g, k) => new Crowd(g, k),
  bot(b) {
    const W = place(b.seed, b.ids.length); let goal = null, rest = 0, last = -1, till = 0, wait = 5 + b.rng() * 6, turnTo = 0; return pilot(b, {}, W, (me, l, t) => {
      if (t < rest) return [null, false]; const near = l.find(o => dist(o, me) < 2 && Math.abs(turn(me.dir, Math.atan2(o.z - me.z, o.x - me.x))) < 1); if (near && t > wait) { if (b.rng() < .05 + b.level * .3) { wait = t + 3; return [Math.atan2(near.z - me.z, near.x - me.x), true]; } wait = t + .6; }
      if (!goal || dist(me, goal) < .35 || t > till) { if (goal?.bell !== undefined && dist(me, goal) < 1) last = goal.bell; if (goal && b.rng() < .4) rest = t + .3 + b.rng() * 1.8; till = t + 6; if (b.rng() < .35 + b.level * .4) { const i = b.rng.pick([0, 1, 2, 3, 4].filter(i => i !== last)), e = W.bells[i], u = Math.atan2(me.z - e.z, me.x - e.x) + (b.rng() - .5); goal = { x: e.x + Math.cos(u) * 1.35, z: e.z + Math.sin(u) * 1.35, bell: i }; } else { const [x, z] = W.spot(b.rng, 1.4); goal = { x, z }; } return [null, false]; } return [Math.atan2(goal.z - me.z, goal.x - me.x), false];
    }, { raw: true, pace: .16 });
  },
});
class Crowd extends Ring {
  constructor(g, k) { super(g, k, place(g.seed, g.ids.length), true); this.F = Array.from({ length: crowd(g.ids.length) }, (_, i) => new Folk(this.W, g.seed, i, g.mode?.secs ?? 90)); this.th.icon = 'knife'; this.ring = this.W.bells.map(() => 0); this.last = -1; this.seenAs = new Map(); this.fallen = []; }
  body() { return { r: .55, ghost: true }; } born(b, d) { b.hat = d.h ?? 0; if (b.id === this.g.id) this.mine = -1; this.seenAs.delete(b.id); }
  hear(d, now) {
    const { g, W } = this; if (d.g !== undefined) { this.ring[d.g] = now; g.sfx('done', { vol: .35, rate: .9 + d.g * .12 }); } if (d.m !== undefined) { this.mine = d.m; g.buzz('click'); g.gain(1, g.W / 2, g.area.y + g.area.h * .34, { size: 30 }); }
    if (d.c !== undefined) { const b = W.b.get(d.c), me = d.c === g.id; if (b) b.cut = now; g.sfx('slice', { vol: me ? .7 : .4 }); if (d.f !== undefined) { const f = this.F[d.f]; f.dead = now; this.fallen.push({ x: d.x0, z: d.z0, a: f.dir, t: now, col: COAT }); this.boom(d.x0, .7, d.z0, COAT, 10, 5, .24); this.seenAs.set(d.c, now + 2600); if (me) { g.gain(-1, g.W / 2, g.area.y + g.area.h * .34, { size: 34, color: COL[1] }); g.fx.text(g.W / 2, g.area.y + g.area.h * .24, 'Un passant…', { size: 24 }); g.sfx('bad'); g.buzz('twice'); } } else if (me && d.k === undefined) g.buzz('tick'); }
  }
  fell(b, d) { this.fallen.push({ x: b.x, z: b.z, a: b.dir, t: performance.now(), col: this.col(b.id), id: b.id }); this.boom(b.x, .7, b.z, this.col(b.id), 22, 7, .36); if (d.by !== null) { this.seenAs.set(d.by, performance.now() + 900); if (d.by === this.g.id) { chord(3, 6, .9); this.g.gain(4, this.g.W / 2, this.g.area.y + this.g.area.h * .34, { size: 42 }); } } if (!this.demo) this.g.fx.text(this.g.W / 2, this.g.area.y + 40, this.g.name(b.id) + ' démasqué', { size: 22, dur: 1.4 }); }
  /** Un passant, ou un joueur qui en a l'air. */
  one(x, z, a, go, id, { col = COAT, cut = 0, t = 0, hat = 0 } = {}) { const sc = this.sc; hero(sc, x, 0, z, a, col, { s: 1.12, run: go ? .55 : 0, t: t + id * .37 }); const up = go ? Math.abs(Math.sin((t + id * .37) * 13)) * .2 * .55 * 1.12 : 0, put = craft(sc, x, up, z, a, 1.12); const h = T.dark && HATS[hat] === HATS[0] ? NIGHT : HATS[hat]; put('cyl', 0, .95, 0, 1.24, .1, 1.24, h, { b: .03 }); put('cyl', 0, 1.02, 0, .82, .42, .82, h, { b: .07 }); put('cyl', 0, 1.06, 0, .86, .12, .86, col === COAT ? tint(h, hat === 2 || h === NIGHT ? -.45 : .35) : tint(col, .4), { b: .02 }); if (cut > 0) { const u = 1 - cut; put('box', .85 + Math.sin(u * Math.PI) * .4, .42, .34 - u * .7, .9, .1, .2, WHITE, { b: .03 }); put('box', .42 + Math.sin(u * Math.PI) * .4, .4, .34 - u * .7, .22, .16, .26, HAT, { b: .04 }); } }
  draw(c, dt, t) {
    this.run(dt, t); const { sc, W, g } = this, now = performance.now(), D = T.dark, w = this.view; this.shoot(w.x * .8, w.z * .8, 12.2, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); const mt = Math.max(0, t);
    W.bells.forEach((e, i) => { const u = clamp(1 - (now - this.ring[i]) / 900, 0, 1), sw = Math.sin((now - this.ring[i]) / 60) * u * .5, ok = this.mine !== i, post = D ? NIGHT : HAT, col = ok ? rgb(COL[3]) : rgb(D ? '#5A6170' : '#A9B0BB'); sc.put('cyl', e.x, 0, e.z, 1.6, .22, 1.6, rgb(D ? '#5A6170' : '#C9CED7'), { b: .06 }); for (const d of [-.56, .56]) sc.put('box', e.x + d, .2, e.z, .16, 1.75, .16, post, { b: .04 }); sc.put('box', e.x, 1.9, e.z, 1.44, .16, .2, post, { b: .05 }); const q = [0, 0, Math.sin(sw / 2), Math.cos(sw / 2)], X = e.x + Math.sin(sw) * .55, Y = 1.3 + (1 - Math.cos(sw)) * .5; sc.put('cyl', X, Y - .42, e.z, .86, .2, .86, col, { b: .06, q }); sc.put('cone', X, Y - .34, e.z, .8, 1, .8, col, { b: 0, q }); sc.put('ball', X, Y - .6, e.z, .24, .24, .24, HAT, { b: 0 }); if (u > 0) sc.put('halo', e.x, .05, e.z, 2 + (1 - u) * 4, .01, 2 + (1 - u) * 4, rgb(COL[3]), { pat: 6, a: u * .8 }); });
    this.F.forEach((f, i) => { if (f.dead) return; f.at(mt); f.dir += turn(f.dir, f.to) * Math.min(1, dt * 14); if (this.seen(f.x, f.z, 2)) this.one(f.x, f.z, f.dir, f.go, i, { t: mt, hat: i * 7 % HATS.length }); });
    for (const b of W.l) { const me = b.id === g.id, hint = me && (t < 3.2 || now - (b.birth ?? 0) < 2200), out = (this.seenAs.get(b.id) ?? 0) > now; if (me) sc.put('cyl', b.x, .01, b.z, 1.95 + (hint ? Math.sin(t * 8) * .15 : 0), .05, 1.95 + (hint ? Math.sin(t * 8) * .15 : 0), this.col(b.id), { b: .02 }); this.one(b.x, b.z, b.dir, Math.hypot(b.vx, b.vz) > .8, b.id * 3 + 1, { col: out || hint ? this.col(b.id) : COAT, cut: clamp(1 - (now - (b.cut ?? 0)) / 260, 0, 1), t: mt, hat: b.hat ?? 0 }); if (out || hint || this.demo) this.name(b.id, b.x, 2.4, b.z); }
    this.fallen = this.fallen.filter(e => { const u = (now - e.t) / 1000; if (u > 1.6) return false; const k = Math.min(1, u * 4), y = Math.sin(k * Math.PI) * .4 - Math.max(0, u - 1.1) * 2; sc.put('box', e.x - Math.cos(e.a) * k * .5, y + .1, e.z - Math.sin(e.a) * k * .5, 1.05, .5 + (1 - k) * .5, 1.1, e.col, { b: .16, yaw: -e.a }); sc.put('cyl', e.x + Math.cos(e.a) * k * 1.1, Math.max(0, y) + Math.sin(k * Math.PI) * 1.2, e.z + Math.sin(e.a) * k * 1.1, 1.2, .1, 1.2, HAT, { b: .03 }); sc.put('cyl', e.x + Math.cos(e.a) * k * 1.1, Math.max(0, y) + .08 + Math.sin(k * Math.PI) * 1.2, e.z + Math.sin(e.a) * k * 1.1, .8, .4, .8, HAT, { b: .06 }); return true; });
    this.gone.length = 0; this.shards(dt); this.end(c, this.me?.on ? [[g.id, this.me.x, this.me.z, 4]] : [], (x, y, r) => { const q = r / this.R0; W.bells.forEach((e, i) => { c.fillStyle = this.mine !== i ? COL[3] : T.sub; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, 3.6, 0, 7); c.fill(); }); });
  }
}
