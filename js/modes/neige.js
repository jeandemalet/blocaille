import { chord } from '../core/audio.js';
import { o as O, p as P, l as L } from '../core/art.js';
import { World, Ring, pilot, reel, hero, craft, aim, dist, kinds, turn, tint, TAU, T, COL, SLOT, clamp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { ground, floor, SNOW } from '../core/sol.js';
import { rng, mix } from '../core/util.js';
import { seatsOf } from './cogne.js';
import { fair, ear, Show, pale } from './tumulte.js';

/* ---------- Boule de neige ----------
 * On pousse sa boule, elle grossit en roulant. Elle bouscule ce qu'elle touche, et l'éclair la lance. Le plateau n'a pas de bord. */
const BIG = 1.55, LOW = .34, r2 = v => Math.round(v * 100) / 100;
/** Les moments. L'avalanche traverse trois fois le plateau par des couloirs annoncés ; le bonhomme vise surtout le premier. */
const EVENTS = { avalanche: ['Avalanche', 5, 12], geantes: ['Boules géantes', 2, 11], vent: ['Coup de vent', 8, 12], bonhomme: ['Le bonhomme se fâche', 7, 15] }, MAN = 90, HUGE = 2.1, LEAD = 1.35;
/** Le vent à l'instant t : il tourne toutes les quatre secondes. */
const gust = (seed, t) => { const r = rng(mix(seed, 9650)), a = r() * TAU + Math.floor(t / 4) * (r() < .5 ? 2.2 : -2.2), v = 2.5 * clamp((t % 4) * 2, .2, 1); return [Math.cos(a) * v, Math.sin(a) * v, a]; };
/** Un couloir d'avalanche : son entrée, sa longueur. */
const lane = (W, a, off) => { const h = Math.sqrt(Math.max(0, W.R * W.R - off * off)); return [-Math.sin(a) * off - Math.cos(a) * h * .97, Math.cos(a) * off - Math.sin(a) * h * .97, h * 1.94]; };
class Snow extends World {
  constructor(n, k, seed) { const R = 8.2 + n * 1.05; super({ R, sol: ground(seed, R, seatsOf(n, R * .62), SNOW), moods: ['vite', 'nuit'], fall: true, acc: 17 * k.fast, v: 7.2 * k.fast, bump: .7 }); this.B = new Map(); this.G = new Map(); this.k = k.fast; this.bid = 0; }
  pace(b) { return this.v * (1 - .16 * b.q) * (b.zip > this.t ? 1.35 : 1); }
  /** Centre de la boule qu'on pousse. */
  tip(b) { const d = b.r + b.q * .86; return { x: b.x + Math.cos(b.dir) * d, z: b.z + Math.sin(b.dir) * d }; }
  step(dt) {
    super.step(dt); for (const b of this.l) { const v = Math.hypot(b.vx, b.vz); if (b.a !== null) b.q = Math.min(this.now === 'geantes' ? HUGE : BIG, b.q + v * dt * (this.now === 'geantes' ? .15 : .052) * this.k * Math.max(.3, 1.25 - b.q * .5)); if (this.wind && b.id !== MAN) { b.x += this.wind[0] * dt; b.z += this.wind[1] * dt; } b.roll = (b.roll ?? 0) + v * dt / Math.max(.3, b.q); }
    for (const [i, o] of this.B) { if (this.wind) { o.vx += this.wind[0] * dt * 2; o.vz += this.wind[1] * dt * 2; } o.x += o.vx * dt; o.z += o.vz * dt; o.t += dt; o.roll += 16 * dt / o.r; if (o.y || Math.hypot(o.x, o.z) > this.R + .4 || this.pads.some(p => p.k === 'trou' && Math.hypot(o.x - p.x, o.z - p.z) < p.r)) o.y = (o.y ?? 0) - (o.fy = (o.fy ?? 0) + 24 * dt) * dt; if (o.t > 3) this.B.delete(i); } if (this.law) this.rule();
  }
  press(b) { if (!this.law || b.q < LOW) return; const p = this.tip(b), v = 14.5 * this.k, o = { id: ++this.bid, by: b.id, x: p.x, z: p.z, vx: Math.cos(b.dir) * v, vz: Math.sin(b.dir) * v, r: b.q, t: 0, roll: 0 }; b.q = 0; b.cd = .35; b.vx -= Math.cos(b.dir) * 2; b.vz -= Math.sin(b.dir) * 2; this.B.set(o.id, o); this.ev.push(['throw', o]); }
  shove(b, a, p, by, r) { if (b.id === MAN) { if (by < MAN) this.ev.push(['man', b, by, r]); return; } if (r && this.guard?.(b)) return; b.vx += Math.cos(a) * p; b.vz += Math.sin(a) * p; const v = Math.hypot(b.vx, b.vz); if (v > 23) { b.vx *= 23 / v; b.vz *= 23 / v; } if (by < MAN) { b.by = by; b.byT = this.t; } this.ev.push(['shove', b, by, r, p]); }
  /** Chez l'hôte seulement : ce que touchent les boules. */
  rule() {
    const l = this.l; for (const a of l) { if (a.q < .22) continue; const p = this.tip(a); for (const b of l) { if (b === a || b.safe > this.t) continue; if (b.q > .22) { const q = this.tip(b); if (a.id < b.id && Math.hypot(p.x - q.x, p.z - q.z) < a.q + b.q) { const m = Math.min(a.q, b.q), big = a.q >= b.q ? a : b, low = big === a ? b : a; big.q = Math.max(0, big.q - m * .7); low.q = 0; this.shove(low, big.dir, 4 + big.q * 5, big.id, m); this.shove(big, big.dir + Math.PI, 3, low.id, 0); break; } } if (a.q > .22 && Math.hypot(p.x - b.x, p.z - b.z) < a.q + b.r * .9) { this.shove(b, a.dir + turn(a.dir, Math.atan2(b.z - p.z, b.x - p.x)) * .5, 6 + a.q * 7.5, a.id, a.q); a.q *= .35; } } }
    for (const [i, o] of this.B) {
      if (o.y < -.1) continue; for (const b of l) { if (b.id === o.by && o.t < .4 || o.had?.has(b.id) || b.id === MAN && o.by === MAN) continue; if (b.q > .22 && b.id !== o.by) { const p = this.tip(b); if (Math.hypot(p.x - o.x, p.z - o.z) < o.r + b.q) { const left = o.r - b.q; b.q = Math.max(0, b.q - o.r); this.ev.push(['crumb', o, b]); if (left < .3) { this.B.delete(i); break; } o.r = left; this.ev.push(['less', o]); continue; } } if (b.safe > this.t || Math.hypot(b.x - o.x, b.z - o.z) > o.r + b.r * .85) continue; this.shove(b, Math.atan2(o.vz, o.vx), 7 + o.r * 10, o.by, o.r); if (o.by === MAN && o.r > 1.2) { (o.had ??= new Set()).add(b.id); continue; } this.B.delete(i); this.ev.push(['burst', o]); break; }
      for (const [j, e] of this.B) if (j > i && Math.hypot(e.x - o.x, e.z - o.z) < e.r + o.r) { this.B.delete(i); this.B.delete(j); this.ev.push(['burst', o], ['burst', e]); break; }
    }
  }
}
const base = {
  id: 'neige', name: 'Boule de neige', arena: true, referee: true, cat: 'arenes',
  how: 'Ta boule grossit tant que tu avances. Pousse les autres avec, ou lance-la avec l\'éclair : plus elle est grosse, plus elle envoie loin. Deux boules qui se rencontrent se cassent, la plus grosse gagne. Toucher rapporte un point, faire tomber trois, le double s\'il est premier. Le flocon donne tout de suite une boule géante. Le terrain change à chaque partie, et deux moments tombent en route : une avalanche par des couloirs annoncés, un coup de vent, des boules géantes, ou un bonhomme de neige qui bombarde. Les quinze dernières secondes comptent double. Au dernier debout, sans vie tu reviens tout pâle, et sortir un vivant te rend une vie.',
  art: O(15, 11, 8, 'L') + '<circle cx="12.6" cy="8.4" r="2.2" fill="#fff"/>' + P('M1.500 13H7.500V21.500H1.500Z', 'R') + L('M10 21.500H22.500', 'K', 2.2),
  server(s, k) {
    const W = new Snow(s.ids.length, k, s.seed); W.law = true; let next = 9, gid = 0, man = null, falls = []; const r = rng(mix(s.seed, 9651));
    const hurl = (x, z, a, v, q, by = MAN) => { const o = { id: ++W.bid, by, x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, r: q, t: 0, roll: 0 }; W.B.set(o.id, o); s.all({ o: [o.id, by, r2(x), r2(z), r2(o.vx), r2(o.vz), r2(q)] }); };
    const leave = () => { if (!man) return; man = null; W.b.delete(MAN); s.all({ x: MAN, by: null, at: 0, left: 0 }); };
    const pot = fair(s, k, W, { ev: EVENTS, gifts: ['onde', 'bulle', 'eclair'], first: 8, gap: 10, push: 13, start(e) { if (e === 'avalanche') falls = [.2, 3.6, 7].map(d => s.t() + d); if (e === 'bonhomme') { const [x, z] = W.open(0, 0, 2) ? [0, 0] : W.spot(s.rng, 2, W.R * .4); man = W.add(MAN, x, z, { q: 0, r: 1.15, m: 60, hp: 5 }); man.next = W.t + 1.4; s.all({ b: [MAN, r2(x), r2(z), 0] }); } }, stop(e) { if (e === 'bonhomme') leave(); } }); W.guard = b => pot.save(b);
    let waves = []; const J = pot.judge({
      body: () => ({ q: 0, r: .72 }), fresh: () => ({ q: 0, r: .72 }), more: b => b.id === MAN ? [b.hp, r2(b.dir)] : [r2(b.q)], dead(i, by) { if (by !== null && by !== undefined && by !== i) { const v = pot.pay(by, 3, i); if (v) s.all({ v: [by, v] }); } },
      ev(e) { const [a, b, by, r, p] = e; if (a === 'man') { if (!man) return; man.hp -= r > .9 ? 2 : 1; if (man.hp > 0) { s.all({ mh: man.hp }); return; } s.all({ v: [by, pot.pay(by, 5)], mk: 1 }); leave(); } else if (a === 'throw') s.all({ o: [b.id, b.by, r2(b.x), r2(b.z), r2(b.vx), r2(b.vz), r2(b.r)] }); else if (a === 'shove') { if (r && by < MAN) pot.pay(by, 1, b.id); s.all({ h: [b.id, by, r2(b.vx), r2(b.vz), r2(r), r2(p)] }); } else if (a === 'burst') s.all({ u: b.id }); else if (a === 'crumb') s.all({ c: [b.id, by.id] }); else if (a === 'less') s.all({ l: [b.id, r2(b.r)] }); },
      tick(t) {
        W.wind = W.now === 'vent' ? gust(s.seed, t) : null;
        if (falls.length && t > falls[0]) { falls.shift(); const a = r2(r() * TAU), l = [-.62, 0, .62].map(q => r2((q + r.range(-.14, .14)) * W.R)); if (r() < .5) l.splice(r.int(3), 1); waves.push([t + LEAD, a, l]); s.all({ av: [r2(t), a, l] }); }
        for (const w of waves.splice(0)) if (t < w[0]) waves.push(w); else for (const off of w[2]) { const [x, z] = lane(W, w[1], off); hurl(x, z, w[1], 12.5, 1.5); }
        if (man && W.t > man.next) { man.next = W.t + 1.05 / k.fast; const l = W.l.filter(b => b !== man && !(b.safe > W.t)), top = pot.king(), o = l.find(b => b.id === top && r() < .55) ?? l[r.int(l.length || 1)]; if (o) { const d = dist(man, o), a = aim(man, o, d / 13 * .8) + (r() - .5) * .16; man.dir = a; hurl(man.x + Math.cos(a) * 1.7, man.z + Math.sin(a) * 1.7, a, 13, .72); } }
        if (t > next && W.G.size < 1 + (s.ids.length > 3)) { next = t + 8 / k.fast; const [x, z] = W.spot(s.rng, 2.2); W.G.set(++gid, { x, z }); s.all({ g: [gid, r2(x), r2(z)] }); } for (const [i, g] of W.G) { if (Math.hypot(g.x, g.z) > W.R - .4) { W.G.delete(i); s.all({ e: i }); continue; } for (const b of W.l) if (b !== man && Math.hypot(b.x - g.x, b.z - g.z) < b.r + .7) { W.G.delete(i); b.q = BIG; s.all({ e: i, w: b.id }); break; } }
      },
    }); return J;
  },
  client: (g, k) => new Yeti(g, k),
  bot(b, k) {
    const G = new Map(), W = new Snow(b.ids.length, k, b.seed); let wait = 0, way = b.rng() < .5 ? 1 : -1, want = .5, av = null; const E = ear(W, EVENTS, b); return pilot(b, k, W, (me, l, t) => {
      const d = Math.hypot(me.x, me.z), out = Math.atan2(me.z, me.x), wind = W.now === 'vent' ? gust(b.seed, t) : [0, 0]; if (av && t < av[0] + LEAD + 1.6) { const s = -Math.sin(av[1]) * me.x + Math.cos(av[1]) * me.z, near = av[2].find(o => Math.abs(o - s) < 2.5); if (near !== undefined && b.rng() < .5 + b.level * .5 && d < W.R - 1.6) return [av[1] + (s >= near ? Math.PI / 2 : -Math.PI / 2), 0]; } if (d > W.R - 2 - Math.max(0, wind[0] * Math.cos(out) + wind[1] * Math.sin(out)) * .6 - Math.max(0, me.vx * Math.cos(out) + me.vz * Math.sin(out)) * .3) return [out + Math.PI + way * .35, 0];
      for (const g of G.values()) if (Math.hypot(g.x - me.x, g.z - me.z) < 6 + b.level * 5) return [Math.atan2(g.z - me.z, g.x - me.x), 0];
      const e = E.near(me, 5 + b.level * 3); if (e) return [aim(me, e), 0];
      let best = null, top = -1e9; for (const o of l) { const v = 9 - dist(me, o) + Math.hypot(o.x, o.z) * .8 - (o.q ?? 0) * 2; if (v > top) { top = v; best = o; } }
      if (best && me.q > want) { const q = dist(me, best), a = aim(me, best, q / 15 * b.level), far = 3 + me.q * 2 + b.level * 3; if (q < far && Math.abs(turn(me.dir, a)) < .16 + (1 - b.level) * .3 && t > wait) { wait = t + .7 + b.rng(); want = .45 + b.rng() * .7; return [a, 1]; } return [a, 0]; }
      if (best && dist(me, best) < 3.4 && (best.q ?? 0) > me.q) return [aim(best, me) + way * .7, 0]; if (b.rng() < .03) way = -way; return [out + way * (1.45 + (d - W.R * .55) * .16), 0];
    }, { more(o, [q]) { o.q = q; o.r = .72; }, on(d) { E.hear(d); if (d.av) av = d.av; if (d.x === MAN) W.b.delete(MAN); if (d.g) G.set(d.g[0], { x: d.g[1], z: d.g[2] }); if (d.e) G.delete(d.e); } });
  },
};
export const neige = kinds({ ...base, demo: reel(() => neige[0], { span: 8.4, seed: 9, n: 4 }) }, ['Fais grossir ta boule, puis envoie les autres dans le vide.', 'Trois vies, et le plateau rétrécit. Le dernier debout gagne.', 'Tout glisse et grossit plus vite, une minute seulement.']);

const ICE = rgb('#D3E6F2'), PURE = [1, 1, 1];
class Yeti extends Ring {
  constructor(g, k) { super(g, k, new Snow(g.ids.length, k, g.seed), true); this.puff = 0; this.S = new Show(this, EVENTS, k); this.S.push = 13; this.av = []; }
  body(id) { return id === MAN ? { q: 0, r: 1.15, m: 60, hp: 5 } : { q: 0, r: .72 }; } born(b) { this.S.born(b); if (b.id === MAN) return; b.q = 0; b.r = .72; } more(b, [q, dir]) { if (b.id === MAN) { b.hp = q; b.dir += turn(b.dir, dir) * .4; return; } b.q = b.id === this.g.id && Math.abs(q - b.q) < .25 ? b.q + (q - b.q) * .2 : q; }
  flakes(x, z, r, y = .5) { for (let i = 0; i < 5 + r * 9; i++) this.boom(x, y, z, i % 3 ? ICE : PURE, 1, 3 + r * 3.5, .16 + r * .1); }
  hear(d, now) {
    const { g, W } = this; this.S.hear(d, now); if (d.x === MAN) W.b.delete(MAN); if (d.b?.[0] === MAN) { const b = W.b.get(MAN); b.safe = 0; this.flakes(b.x, b.z, 1.6); g.sfx('drop', { vol: .8, rate: .6 }); }
    if (d.av) { this.av.push(d.av); g.sfx('warn', { vol: .7, rate: .8 }); g.buzz('click'); }
    if (d.v?.[0] === g.id && d.v[1]) { chord(3, 6, .9); g.gain(d.v[1], g.W / 2, g.area.y + g.area.h * .34, { size: 46 }); }
    if (d.mh || d.mk) { const b = W.b.get(MAN) ?? this.gone.find(e => e.id === MAN); if (b) { b.ouch = now; this.flakes(b.x, b.z, d.mk ? 2 : .8, 1); g.sfx(d.mk ? 'boom' : 'hit', { vol: .7, rate: d.mk ? .8 : 1 }); if (d.mk) g.fx.shake(8); } }
    if (d.o) { const [id, by, x, z, vx, vz, r] = d.o; W.B.set(id, { id, by, x, z, vx, vz, r, t: 0, roll: 0 }); const b = W.b.get(by); if (b) b.q = 0; g.sfx('swish', { vol: by === g.id ? .8 : by === MAN ? .15 : .3, rate: 1.25 - r * .35 }); if (by === g.id) g.buzz('click'); }
    if (d.h) { const [id, by, vx, vz, r, p] = d.h, b = W.b.get(id); if (b) { b.vx = vx; b.vz = vz; if (r) this.flakes(b.x, b.z, r); } if (r) { const me = id === g.id; g.sfx(p > 11 ? 'boom' : 'hit', { vol: me ? .8 : by === g.id ? .6 : .3, rate: 1.15 - r * .2 }); if (me) { g.buzz('fall'); g.fx.shake(6 + p * .8); } else if (by === g.id) g.buzz('heavy'); } }
    if (d.u) { const o = W.B.get(d.u); W.B.delete(d.u); if (o) this.flakes(o.x, o.z, o.r); } if (d.c) { const o = W.B.get(d.c[0]), b = W.b.get(d.c[1]); if (o) { this.flakes(o.x, o.z, o.r); W.B.delete(o.id); g.sfx('hit', { vol: .3, rate: 1.4 }); } if (b && o) b.q = Math.max(0, b.q - o.r); this.half = o; } if (d.l && this.half?.id === d.l[0]) { this.half.r = d.l[1]; W.B.set(d.l[0], this.half); }
    if (d.g) { W.G.set(d.g[0], { x: d.g[1], z: d.g[2], t: now }); g.sfx('note', { vol: .25, rate: 1.5 }); } if (d.e) { W.G.delete(d.e); const b = W.b.get(d.w); if (b) { b.q = BIG; this.flakes(b.x, b.z, 1); if (d.w === g.id) { chord(2, 5, .8); g.buzz('heavy'); } else g.sfx('done', { vol: .3 }); } }
  }
  fell(b, d) { if (d.by === this.g.id) { if (this.k.one) chord(3, 6, .9); } }
  /** Le bonhomme : trois boules, un chapeau, une carotte, des sourcils fâchés. Il rapetisse à chaque coup. */
  man(b, y = 0) {
    const { sc } = this, now = performance.now(), s = .82 + b.hp * .07, o = { b: 0 }, hit = now - (b.ouch ?? -999) < 130, ice = hit ? rgb(COL[1]) : T.dark ? tint(ICE, -.08) : ICE, w = Math.sin(now / 260) * .05, put = craft(sc, b.x, y, b.z, b.dir, s); put('ball', 0, 0, 0, 2.5, 1.9, 2.5, ice, o); put('ball', w, 1.35, 0, 1.8, 1.5, 1.8, tint(ice, .2), o); put('ball', w * 2, 2.45, 0, 1.3, 1.2, 1.3, ice, o); put('cyl', w * 2, 3.42, 0, 1.45, .14, 1.45, [.13, .14, .17], { b: .04 }); put('cyl', w * 2, 3.5, 0, .95, .8, .95, [.13, .14, .17], { b: .06 }); put('cyl', w * 2, 3.56, 0, .98, .16, .98, rgb(COL[1]), { b: .02 });
    put('box', .85 + w * 2, 2.88, 0, .7, .2, .2, rgb(COL[7]), { b: .07 }); for (const d of [-1, 1]) { put('ball', .56 + w * 2, 3.02, d * .27, .2, .26, .2, [.09, .09, .11], o); put('box', .6 + w * 2, 3.3, d * .28, .14, .1, .34, [.09, .09, .11], { b: .02, yaw: -b.dir + d * .5 }); put('box', .2, 1.9 + Math.sin(now / 130 + d) * .12, d * 1.25, .16, .16, 1.2, rgb('#7A4E2C'), { b: .05 }); } for (const h of [1.55, 1.95]) put('ball', .86, h, 0, .18, .18, .18, [.13, .14, .17], o);
  }
  /** Une boule qui roule : quelques bosses montrent le mouvement. */
  ball(x, y, z, r, dir, roll, a = 1) {
    if (r < .1) return; const { sc } = this, s = 2 * r, ice = T.dark ? tint(ICE, -.08) : ICE; sc.put('ball', x, y, z, s, s, s, ice, { b: 0, a }); const f = [Math.cos(dir), Math.sin(dir)];
    for (let i = 0; i < 6; i++) { const u = roll + i * 2.1, side = Math.sin(i * 2.7) * .75, k = Math.sqrt(1 - side * side) * r * .93, F = Math.sin(u) * k, Y = Math.cos(u) * k, S = side * r * .93, q = r * (.34 + (i % 3) * .07); sc.put('ball', x + f[0] * F - f[1] * S, y + r + Y - q / 2, z + f[1] * F + f[0] * S, q, q, q, i % 2 ? PURE : tint(ice, -.07), { b: 0, a }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W } = this, now = performance.now(); this.shoot(w.x, w.z, 11 + (w.q ?? 0) * 1.3, dt); const n = Math.round(this.R * 3.4); floor(sc, W, (x, z, r) => this.seen(x, z, r)); this.S.floor(sc); W.wind = W.now === 'vent' ? gust(this.g.seed, t) : null;
    this.av = this.av.filter(e => t < e[0] + LEAD + 1.2); for (const [t0, a, l] of this.av) for (const off of l) { const [x, z, L] = lane(W, a, off), u = clamp((t - t0) / .3, 0, 1) * clamp((t0 + LEAD + 1.2 - t) / .4, 0, 1); for (let i = 0; i < L / 1.7; i++) { const q = ((i + (t - t0) * 2.4) * 1.7) % L, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; if (this.seen(X, Z, 1)) for (const e of [-1, 1]) sc.put('box', X - Math.sin(a) * e * .55, .03, Z + Math.cos(a) * e * .55, 1.5 * u, .05, .34, rgb(COL[1]), { b: 0, yaw: -a + e * .7 }); } }
    if (W.wind) { const [, , a] = W.wind; for (let i = 0; i < 34; i++) { const q = ((t * (.75 + i % 4 * .12) + i * .381) % 1 - .5) * 26, e = ((i * 5.17) % 22) - 11, X = w.x + Math.cos(a) * q - Math.sin(a) * e, Z = w.z + Math.sin(a) * q + Math.cos(a) * e; if (Math.hypot(X, Z) < W.R) sc.put('box', X, .5 + i % 3 * .6, Z, 1.7, .06, .09, i % 2 ? PURE : rgb(COL[5]), { b: 0, yaw: -a }); } }
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, k = 1 + (i * 7 % 5) * .13; sc.put('box', Math.cos(a) * (this.R - .3), 0, Math.sin(a) * (this.R - .3), .8 * k, .1 + (i * 3 % 4) * .035, TAU * this.R / n * .97, i % 2 ? ICE : tint(ICE, .4), { yaw: -a, b: .05 }); }
    for (const g of W.G.values()) { const q = Math.min(1, (now - g.t) / 260), y = .5 + Math.sin(now / 340) * .12, a = now / 700; for (let i = 0; i < 3; i++) sc.put('box', g.x, y * q + .32, g.z, 1.35 * q, .2 * q, .2 * q, rgb(COL[5]), { yaw: a + i * TAU / 6, b: .05, pat: 5 }); sc.put('ball', g.x, y * q + .22, g.z, .42 * q, .42 * q, .42 * q, PURE, { b: 0 }); sc.put('cyl', g.x, .01, g.z, 1.5 * q, .05, 1.5 * q, tint(rgb(COL[5]), .3), { b: .02 }); }
    for (const b of W.l) { if (b.id === MAN) { this.man(b); continue; } this.S.worn(sc, b, 2.2); const run = Math.min(1, Math.hypot(b.vx, b.vz) / 7); hero(sc, b.x, 0, b.z, b.dir, pale(b, this.col(b.id)), { s: .95, run, t: W.t + b.id, dim: this.dim(b) }); if (b.q > .08) { const p = W.tip(b); this.ball(p.x, 0, p.z, b.q, b.dir, b.roll ?? 0, this.dim(b)); } this.name(b.id, b.x, 1.65, b.z); }
    for (const o of W.B.values()) { this.ball(o.x, o.y ?? 0, o.z, o.r, Math.atan2(o.vz, o.vx), o.roll); if (!o.y) { sc.put('cyl', o.x, .02, o.z, o.r * 1.9, .03, o.r * 1.9, this.col(o.by), { b: .01 }); if (Math.random() < .6) this.boom(o.x - o.vx * .04, .2, o.z - o.vz * .04, ICE, 1, 1.5, .14); } }
    this.falls(dt, (b, y) => { if (b.id === MAN) return b.hp > 1 ? this.man(b, y) : null; hero(sc, b.x, y, b.z, b.dir + y, this.col(b.id), { s: .95 }); }); this.shards(dt); const m = this.me; if (m) m.cd = m.q < LOW ? 1 : 0; this.end(c, this.dots(), (x, y, r) => { this.S.dots(c, x, y, r); const e = W.b.get(MAN), q = r / this.R0; if (e?.on) { c.fillStyle = COL[7]; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, 6, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, 3.5, 0, 7); c.fill(); } }); this.S.top(c, t);
  }
}
