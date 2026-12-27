// Rodéo : on saute sur le dos des bêtes et des autres, on tient, et on bondit avant la ruade. Du dos à dos, sans toucher le sol.
import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, p as P } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, aim, dist, seat, turn, tint, TAU, T, COL, text, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, blocksOf, seatsOf, fence } from './cogne.js';
import { soon } from './surprises.js';

const SECS = 90, LAST = 15, NPC = 100, BULL = 199, AIR = .62, LEAP = 10.4, CATCH = 1.3, WIND = .6, PAY = .8, RUSH = 9, STAY = 24, r2 = v => Math.round(v * 100) / 100, WHITE = [1, 1, 1], INK = [.12, .125, .15], GOLD = rgb(COL[3]);
/** Les bêtes : vitesse, hauteur du dos, secondes avant la ruade, points. */
const BEAST = [{ v: 4, back: 1.32, rest: [4.5, 7], pts: 1 }, { v: 6.6, back: 1.62, rest: [3.2, 5.4], pts: 2 }, { v: 4.8, back: 1.26, rest: [3.4, 6], pts: 1 }, { v: 7.6, back: 1.7, rest: [2.2, 3.6], pts: 4 }];
/** Les troupeaux de la partie : parts de moutons, de chevaux, de cochons. */
const HERDS = [[4, 2, 2], [1, 5, 1], [2, 1, 5], [6, 2, 0], [3, 3, 3], [0, 4, 4]], EVENTS = { taureau: ['Le taureau doré arrive', 3], cavalcade: ['La cavalcade', 5] };
const ptsOf = b => b.id < 90 ? 2 : BEAST[b.kind ?? 0].pts;

class Ranch extends World {
  constructor(seed, n) {
    const R = 13.6 + n * 1.25, r = rng(mix(seed, 9520)); super({ R, v: 6.9, acc: 42, bump: .5, walls: blocksOf(seed, R, 4 + n, seatsOf(n, R * .62), { min: 1.6, max: 4, mid: 2, far: 3 }).map(w => ({ ...w, y: .7 })) });
    const part = sac(seed, HERDS, 1, 71)[0], sum = part[0] + part[1] + part[2]; this.herd = Array.from({ length: 6 + Math.round(n * 1.5) }, (_, i) => { let q = (i * 1.618 + r()) % 1 * sum, k = 0; while (k < 2 && q >= part[k]) q -= part[k++]; return k; }); const e = sac(seed, Object.keys(EVENTS), 2, 72); this.plan = [[e[0], r.range(16, 22)], [e[1], r.range(46, 54)]]; this.way = r() < .5 ? -1 : 1;
  }
  over(b) { for (const o of this.b.values()) if (o.on && o.up === b.id) return o; return null; }
  under(b) { return b.up >= 0 ? this.b.get(b.up) : null; }
  base(b) { for (let i = 0; i < 8 && b.up >= 0; i++) b = this.b.get(b.up) ?? { ...b, up: -1 }; return b; }
  top(b) { for (let i = 0, o; i < 8 && (o = this.over(b)); i++) b = o; return b; }
  depth(b) { let n = 0; while (n < 8 && b?.up >= 0) { n++; b = this.b.get(b.up); } return n; }
  /** Hauteur des pieds. */
  feetOf(b) { if (b.up < 0) return 0; const o = this.b.get(b.up); return o ? this.feetOf(o) + (o.id < 90 ? .84 : BEAST[o.kind ?? 0].back) : 0; }
  pace(b) { if (b.daze > this.t) return 0; const rid = this.over(b); if (b.id >= NPC) return BEAST[b.kind ?? 0].v * (this.rush ? 1.5 : rid ? 1.25 : .55) * (b.buck > this.t ? .25 : 1); return this.v * (rid ? .9 : 1); }
  /** Le bouton : sauter, quitter sa monture, ou ruer si quelqu'un est sur son dos. */
  press(b) {
    if (b.id >= NPC || b.daze > this.t || b.leap > this.t) return; if (b.up >= 0) { b.last = b.up; b.from = this.feetOf(b); b.up = -1; this.off(b); this.ev.push(['leap', b]); } else if (this.over(b)) { if (b.buck > this.t) return; b.buck = this.t + WIND * .75; b.cd = 3; this.ev.push(['wind', b]); return; } else { b.last = -1; b.from = 0; this.off(b); this.ev.push(['leap', b]); }
  }
  off(b, a = b.a ?? b.dir, v = LEAP, d = AIR) { b.leap = this.t + d; b.air = d; b.cd = .3; b.vx = Math.cos(a) * v; b.vz = Math.sin(a) * v; if (v > 5) b.dir = a; }
  step(dt) {
    const out = this.l.filter(b => b.up >= 0 || b.leap > this.t); for (const b of out) b.on = false; super.step(dt); for (const b of out) b.on = true;
    for (const b of out) { if (b.up < 0) { if (b.a !== null && b.id < 90 && !(b.daze > this.t)) { b.vx += Math.cos(b.a) * 13 * dt; b.vz += Math.sin(b.a) * 13 * dt; } b.x += b.vx * dt; b.z += b.vz * dt; const d = Math.hypot(b.x, b.z), m = this.R - b.r; if (d > m) { b.x *= m / d; b.z *= m / d; } } if (b.f && !b.was && b.cd <= 0) this.press(b); b.was = b.f; b.cd -= dt; }
    for (const b of out) if (b.up >= 0) { const m = this.base(b); b.x = m.x; b.z = m.z; b.vx = m.vx; b.vz = m.vz; if (b.a !== null) b.dir += turn(b.dir, b.a) * Math.min(1, dt * 12); }
  }
}
const FRESH = () => ({ up: -1, leap: 0, daze: 0, buck: 0, chain: 0, last: -1, r: .62, m: 1 });

export const rodeo = solo({
  id: 'rodeo', name: 'Rodéo', secs: SECS, rule: 'Saute sur le dos des bêtes ou des autres, et tiens le plus longtemps possible.',
  how: 'Le bouton fait sauter : sur un dos, tu marques tant que tu tiens, deux fois plus sur un cheval ou un joueur que sur un mouton. Avant de ruer, la monture tremble et rougit : saute à temps, ou tu voles. Bondis d\'un dos à un autre sans toucher le sol, et tes points doublent, puis triplent. Si quelqu\'un monte sur toi, le même bouton rue : trois points par joueur envoyé en l\'air. Le dos du meneur, celui qui porte la couronne, vaut double. Guette le taureau doré, la cavalcade, et les quinze dernières secondes, qui comptent double.',
  art: Q(3, 11, 15, 'O', 2) + Q(16.500, 8.500, 5.500, 'O', 1.6) + L('M6 19V22.500M15 19V22.500', 'O', 2.4) + Q(6.500, 3.500, 7, 'B', 1.8) + P('M8.200 5.500H9.600V8H8.200ZM11 5.500H12.400V8H11Z', 'W'), demo: reel(() => rodeo, { n: 4, secs: 9, seed: 2, span: 13, from: 3 }),
  server(s, k) {
    const n = s.ids.length, W = new Ranch(s.seed, n), two = () => s.t() > SECS - LAST ? 2 : 1, top = () => { const l = [...s.ids].sort((a, b) => s.score[b] - s.score[a]); return s.score[l[0]] > 30 && s.score[l[0]] > s.score[l[1]] ? l[0] : null; }; let pay = 0, think = 0, rush = 0; const herd = W.herd.map((k, i) => [NPC + i, k]), wait = b => W.t + s.rng.range(...BEAST[b.kind].rest);
    const beast = (id, kind, x, z) => { W.add(id, x, z, { ...FRESH(), kind, r: kind === 0 || kind === 2 ? .92 : 1.05, m: 2.4, a: s.rng() * TAU, way: 0 }); s.all({ nz: [[id, kind, r2(x), r2(z)]] }); };
    /** Ceux du dessus volent. */
    const toss = (b, hop) => { const l = []; let o = W.over(b); while (o && l.length < 8) { l.push(o); o = W.over(o); } if (!l.length) return; for (const o of l) { const a = s.rng() * TAU; o.from = W.feetOf(o); o.last = b.id; o.out = true; o.chain = 0; } for (const o of l) { o.up = -1; o.daze = W.t + 1.25; W.off(o, s.rng() * TAU, 8.5, .6); } if (b.id < 90 && !hop) s.add(b.id, 3 * l.length * two()); s.all({ th: l.map(o => [o.id, r2(o.vx), r2(o.vz), r2(o.from)]), o: b.id, p: b.id < 90 && !hop ? 3 * l.length * two() : 0 }); };
    const J = judge(s, k, W, {
      seat: (_, j, i) => seat(n, i, W.R * .62), body: FRESH, fresh: FRESH, more: b => b.id >= NPC ? [] : [b.up, b.chain, b.leap > W.t ? r2(b.leap - W.t) : 0, b.daze > W.t ? 1 : 0],
      gone(id) { const b = W.b.get(id); if (b) { toss(b, true); b.up = -1; } },
      init() { for (const [id, k] of herd) { const [x, z] = W.spot(s.rng, 2); beast(id, k, x, z); } },
      ev(e) { const b = e[1]; if (e[0] === 'leap') { b.out = false; const o = W.over(b); if (o) toss(b, true); } if (e[0] === 'wind') s.all({ wd: b.id, d: WIND * .75 }); },
      tick(t) {
        const l = W.l;
        // Attraper un dos au vol : dès la moitié du saut, et jamais celui qu'on vient de quitter
        for (const b of l) { if (b.id >= NPC) continue; if (b.leap > W.t && !b.out && b.leap - W.t < (b.air ?? AIR) - .2) { let o = null, q = CATCH; for (const e of l) { if (e === b || e.leap > W.t || W.base(e) === b) continue; const f = W.base(e); if (f.id === b.last || e.id === b.last) continue; const d = dist(f, b); if (d < q) { q = d; o = f; } } if (o) { const m = W.top(o); if (W.depth(m) < 4) { b.up = m.id; b.leap = 0; b.chain = Math.min(3, b.chain + 1); if (o.id >= NPC && !(o.buck > 0) || o.id >= NPC && W.depth(b) === 1) o.buck = 0, o.next = wait(o) - (b.chain > 2 ? .5 : 0); s.all({ m: [b.id, m.id, b.chain] }); } } } else if (b.up < 0 && b.leap <= W.t) { b.chain = 0; b.out = false; } }
        for (const b of l) { if (b.id >= NPC && !W.rush && b.next && W.over(b)) { if (!b.buck && W.t > b.next) { b.buck = W.t + WIND; s.all({ wd: b.id, d: WIND }); } } if (b.buck && W.t >= b.buck) { b.buck = 0; b.next = wait(b.id >= NPC ? b : { kind: 0 }); toss(b); } }
        if (t > pay) { pay = t + PAY; const l1 = [], K = top(); for (const b of l) if (b.up >= 0 && b.id < 90) { const p = Math.max(ptsOf(W.base(b)), b.up === K ? 4 : 0) * (1 + .5 * (W.depth(b) - 1)) * b.chain * two() | 0; s.add(b.id, p); l1.push([b.id, p]); } if (l1.length) s.all({ py: l1 }); }
        // Le taureau doré, la cavalcade
        for (const e of W.plan) if (t > e[1] && !e[2]) { e[2] = true; if (e[0] === 'taureau') { const [x, z] = W.spot(s.rng, 2); beast(BULL, 3, x, z); s.after(STAY, () => { const b = W.b.get(BULL); toss(b, true); b.on = false; s.all({ bye: 1 }); }); } else { rush = t + RUSH; W.rush = true; s.all({ ru: 1 }); } } if (W.rush && t > rush) { W.rush = false; s.all({ ru: 0 }); for (const b of l) if (b.id >= NPC) b.next = wait(b); }
        if (t > think) { think = t + .22; for (const b of l) { if (b.id < NPC) continue; const d = Math.hypot(b.x, b.z), rid = W.over(b); if (W.rush) { const a = Math.atan2(b.z, b.x); b.a = a + W.way * (Math.PI / 2 + clamp((d - W.R * .66) * .3, -.9, .9)); continue; } b.way = (b.way ?? 0) * .9 + (s.rng() - .5) * (rid ? 1.3 : .6); let a = b.a + b.way * .5; const near = l.filter(o => o.id < 90 && o.up < 0 && dist(o, b) < 4).sort((x, y) => dist(x, b) - dist(y, b))[0]; if (near && !rid && b.kind !== 0) a += turn(a, aim(near, b)) * .35; if (d > W.R - 3.6) a += turn(a, Math.atan2(-b.z, -b.x)) * .6; if (!W.clear(b.x, b.z, b.x + Math.cos(a) * 2.4, b.z + Math.sin(a) * 2.4, .7)) a += b.id % 2 ? .9 : -.9; b.a = a; } }
      },
    }); return J;
  },
  client: (g, k) => new Corral(g, k),
  bot(b, k) {
    const W = new Ranch(b.seed, b.ids.length); let hold = 0, hop = 0, since = 0, was = -1, seen = 0; return pilot(b, k, W, (me, l, t) => {
      if (hold) { hold = 0; return [me.a0 ?? null, 0]; } const go = a => { hold = 1; hop = t + .5; me.a0 = a; return [a, 1]; }; if (me.up !== was) { was = me.up; since = t; seen = 0; } if (me.dz) return [null, 0];
      const reach = l.filter(o => (o.up ?? -1) < 0 && !(o.lp > 0) && o.id !== me.up && o.id !== W.base(me).id), best = (max, min) => { let q = 1e9, B = null; for (const o of reach) { const d = Math.hypot(o.x + o.vx * .5 - me.x, o.z + o.vz * .5 - me.z); if (d > max || d < min) continue; const c = d - ptsOf(o) * 1.4; if (c < q) { q = c; B = o; } } return B; };
      if ((me.up ?? -1) >= 0) { const m = W.base(me), warn = m.wt > t || (W.under(me)?.wt ?? 0) > t; if (warn && !seen) seen = t + lerp(.5, .1, b.level) + b.rng() * .25; const o = best(6.6, 0) ?? best(30, 0); if (warn && t >= seen || !warn && o && t - since > 2.6 - b.level && dist(o, me) < 6 && b.rng() < b.level * .3) return go(o ? aim(me, o, .5) : b.rng() * TAU); return [o ? aim(me, o, .5) : null, 0]; }
      if (l.some(o => o.up === me.id)) return t > hop && b.rng() < .25 + b.level * .5 ? go(Math.atan2(-me.z, -me.x)) : [me.dir + .6, 0];
      const o = best(99, 0); if (!o) return [null, 0]; const X = o.x + o.vx * .5, Z = o.z + o.vz * .5, d = Math.hypot(X - me.x, Z - me.z); return d > 3 && d < 6.6 && t > hop && b.rng() < .35 + b.level * .5 ? go(aim(me, o, .5)) : [d < 3 ? aim(o, me) : aim(me, o, .3), 0];
    }, { more(o, [up = -1, chain, lp, dz]) { o.up = up; o.chain = chain; o.lp = lp; o.dz = dz; }, on(d) { if (d.nz) for (const [id, kind, x, z] of d.nz) Object.assign(W.b.get(id) ?? W.add(id, x, z), { kind, up: -1, on: true }); if (d.wd !== undefined) { const o = W.b.get(d.wd); if (o) o.wt = b.t() + d.d; } if (d.bye) { const o = W.b.get(BULL); if (o) o.on = false; } } });
  },
});

class Corral extends Ring {
  constructor(g, k) { super(g, k, new Ranch(g.seed, g.ids.length), true); this.th.icon = 'jump'; this.dust = 0; }
  body() { return FRESH(); } born(b) { Object.assign(b, FRESH()); }
  more(b, [up, chain, lp, dz]) { const me = b.id === this.g.id; if (!me || up >= 0 || b.up >= 0 && performance.now() - (b.got ?? 0) > 260) { if (!(me && b.up < 0 && b.leap > this.W.t)) b.up = up; } b.chain = chain; if (!me && lp && b.leap <= this.W.t && up < 0) { b.leap = this.W.t + lp; b.air = Math.max(lp, .5); b.from = b.y ?? 0; } if (dz) b.daze = Math.max(b.daze, this.W.t + .12); }
  hear(d, now) {
    const { g, W } = this;
    if (d.nz) for (const [id, kind, x, z] of d.nz) { W.add(id, x, z, { ...FRESH(), kind, r: kind === 0 || kind === 2 ? .92 : 1.05, m: 2.4, born: kind === 3 ? now : 0 }); if (kind === 3) { g.sfx('boom', { vol: .5, rate: .7 }); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Taureau doré', { size: 32, color: COL[3] }); } }
    if (d.bye) { const b = W.b.get(BULL); if (b) { b.on = false; this.boom(b.x, 1, b.z, GOLD, 20, 8, .34); } } if (d.ru !== undefined) { W.rush = !!d.ru; if (d.ru) { g.sfx('boom', { vol: .6, rate: .6 }); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Cavalcade', { size: 32, color: COL[5] }); } }
    if (d.m) { const [i, up, n] = d.m, b = W.b.get(i), o = W.b.get(up); if (b && o) { b.up = up; b.leap = 0; b.chain = n; b.got = now; b.pop = now; this.boom(o.x, .4, o.z, rgb(T.dark ? '#59616E' : '#CDD2D9'), 5, 4, .2); if (i === g.id) { g.sfx('pop', { rate: .8 + n * .12, vol: .9 }); if (n > 1) chord(2, 2 + n, .7); g.buzz('heavy'); g.fx.shake(4); if (n > 1) g.fx.text(g.W / 2, g.area.y + g.area.h * .24, 'x' + n, { size: 28 + n * 8, color: COL[SLOTOF(n)], dur: .8 }); } else if (up === g.id) { g.sfx('hit', { vol: .7 }); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .24, 'Sur ton dos', { size: 26, color: g.color(i), dur: .9 }); } } }
    if (d.wd !== undefined) { const b = W.b.get(d.wd); if (b) { b.buck = W.t + d.d; b.wind = d.d; const m = this.me; if (m?.up >= 0 && W.base(m) === b) { g.sfx('warn', { vol: .9, rate: 1.3 }); g.buzz('twice'); } } }
    if (d.th) { const o = W.b.get(d.o); for (const [i, vx, vz, y] of d.th) { const b = W.b.get(i); if (!b) continue; b.up = -1; b.last = d.o; b.from = y; b.leap = W.t + .6; b.air = .6; b.vx = vx; b.vz = vz; b.daze = W.t + 1.25; b.chain = 0; b.got = now; this.boom(b.x, y + .4, b.z, this.col(i), 10, 7, .28); if (i === g.id) { g.sfx('crash'); g.buzz('fall'); g.fx.shake(15); } } if (o) { o.buck = 0; o.kick = now; } if (d.p && d.o === g.id) { g.gain(d.p, g.W / 2, g.area.y + g.area.h * .34, { size: 40 }); chord(3, 5, .8); } else if (!d.th.some(e => e[0] === g.id)) g.sfx('hit', { vol: .3 }); }
    if (d.py) for (const [i, p] of d.py) if (i === g.id && this.me && this.sc.vp) { const m = this.me, q = this.sc.spot(m.x, (m.y ?? 1) + 1.5, m.z); g.gain(p, q.x + 26, q.y, { size: 20 + Math.min(20, p * 1.6) }); g.sfx('tick', { rate: 1 + (m.chain ?? 1) * .15, vol: .5 }); }
  }
  ev(e) { const { g } = this, b = e[1], me = b.id === g.id; if (e[0] === 'leap') { b.got = performance.now(); g.sfx('swish', { vol: me ? .8 : .15, rate: 1.3 }); if (me) g.buzz('click'); if (b.last >= 0) { const o = this.W.over(b); if (o) o.up = -1; } } if (e[0] === 'wind' && me) { b.wind = WIND * .75; g.sfx('warn', { vol: .5 }); } }
  /** Une bête, faite de blocs. */
  beast(b, now) {
    const { sc, W } = this, k = b.kind, t = W.t + b.id, run = clamp(Math.hypot(b.vx, b.vz) / 5, 0, 1), sick = b.buck > W.t, red = sick && now % 160 < 90, u = clamp((now - (b.kick ?? -999)) / 380, 0, 1), rear = Math.sin(u * Math.PI) * .9 + (sick ? Math.abs(Math.sin(now / 38)) * .16 : 0), a = b.dir + (sick ? Math.sin(now / 24) * .14 : 0), s = Math.min(1, (now - (b.born ?? 0)) / 300) * [1.3, 1.22, 1.3, 1.4][k], put = craft(sc, b.x, rear * .35 + Math.abs(Math.sin(t * 9)) * .1 * run, b.z, a, s), C = c => red ? rgb(COL[1]) : c, leg = (x, z, h, c) => { const g = Math.sin(t * 13 + (x > 0 ? 0 : 2) + (z > 0 ? 0 : 3)) * .22 * run; put('box', x + g, 0, z, .2, h, .2, c, { b: .05 }); };
    if (k === 0) { const wool = C(rgb('#F2F0EC')), dark = rgb('#3A3F49'); for (const x of [-.36, .36]) for (const z of [-.26, .26]) leg(x, z, .4, dark); put('box', 0, .3, 0, 1.3, .74, .98, wool, { b: .3 }); put('box', .1, .86, 0, .8, .22, .66, wool, { b: .1 }); put('box', .74, .52, 0, .46, .5, .46, dark, { b: .12 }); put('box', .7, .92, 0, .36, .2, .46, wool, { b: .09 }); for (const z of [-.32, .32]) put('box', .66, .72, z, .16, .12, .26, dark, { b: .04 }); for (const z of [-.13, .13]) put('ball', .96, .78, z, .1, .14, .13, WHITE, { b: 0 }); return; }
    if (k === 2) { const pink = C(rgb('#E8A3AE')), deep = red ? pink : rgb('#D58593'); for (const x of [-.36, .36]) for (const z of [-.26, .26]) leg(x, z, .34, deep); put('box', 0, .22, 0, 1.36, .78, .94, pink, { b: .28 }); put('box', .72, .4, 0, .44, .56, .62, pink, { b: .16 }); put('cyl', .98, .48, 0, .2, .3, .34, deep, { b: .05 }); for (const z of [-.24, .24]) { put('box', .66, .9, z, .1, .24, .22, deep, { b: .04 }); put('ball', .94, .8, z * .7, .09, .13, .12, INK, { b: 0 }); } put('box', -.74, .66, 0, .2, .12, .12, deep, { b: .05 }); return; }
    const gold = k === 3, coat = C(gold ? GOLD : rgb(['#9A6A42', '#C98B4A', '#6E5140', '#D9C3A0'][b.id % 4])), dark = gold ? rgb('#8A5F12') : tint(rgb('#6E5140'), -.3); for (const x of [-.52, .52]) for (const z of [-.24, .24]) leg(x, z, .7, tint(coat, -.18)); put('box', 0, .62, 0, 1.6, .74, .8, coat, { b: .22 });
    if (gold) { put('box', .5, .72, 0, .8, .82, .96, coat, { b: .22 }); put('box', 1.08, .78, 0, .56, .58, .58, coat, { b: .14 }); put('box', 1.38, .8, 0, .16, .3, .44, dark, { b: .05 }); for (const z of [-1, 1]) { put('box', 1.06, 1.26, z * .42, .16, .16, .44, WHITE, { b: .05 }); put('box', 1.14, 1.34, z * .62, .15, .4, .15, WHITE, { b: .05 }); put('ball', 1.34, 1.16, z * .18, .1, .15, .14, INK, { b: 0 }); } put('box', -.9, .7, 0, .12, .6, .12, dark, { b: .04 }); }
    else { put('box', .84, .96, 0, .42, .86, .42, coat, { b: .12 }); put('box', 1.14, 1.42, 0, .74, .38, .4, coat, { b: .12 }); put('box', .66, 1.1, 0, .16, .84, .2, dark, { b: .05 }); for (const z of [-.13, .13]) put('box', .92, 1.76, z, .12, .22, .1, coat, { b: .03 }); for (const z of [-.2, .2]) put('ball', 1.16, 1.62, z, .13, .14, .08, INK, { b: 0 }); put('box', -.92, .56, 0, .18, .78, .2, dark, { b: .06 }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), D = T.dark; this.shoot(w.x, w.z, 13, dt); const wood = rgb(D ? '#7A5A3C' : '#C49A6C');
    fence(sc, this.R, (a, i) => [i % 3 ? wood : tint(wood, -.2), i % 3 ? .34 : .9]); for (const e of W.walls) if (this.seen(e.x, e.z, 3)) { const hay = rgb(D ? '#B08A3A' : '#E6C468'); if (e.r) { sc.put('cyl', e.x, 0, e.z, e.r * 2, .7, e.r * 2, hay, { b: .12 }); sc.put('cyl', e.x, .69, e.z, e.r * 1.2, .05, e.r * 1.2, tint(hay, -.18), { b: .02 }); } else { sc.put('box', e.x, 0, e.z, e.w, .7, e.h, hay, { b: .14 }); const L = e.w > e.h; for (const d of [-.28, .28]) sc.put('box', e.x + (L ? e.w * d : 0), .01, e.z + (L ? 0 : e.h * d), L ? .14 : e.w + .04, .72, L ? e.h + .04 : .14, tint(hay, -.22), { b: .03 }); } }
    this.dust += dt; if (this.dust > .09) { this.dust = 0; for (const b of W.l) if (b.id >= NPC && (W.rush || W.over(b)) && this.seen(b.x, b.z)) this.boom(b.x - Math.cos(b.dir) * .8, .1, b.z - Math.sin(b.dir) * .8, rgb(D ? '#4A505C' : '#D9DCE2'), 1, 2, .26); }
    for (const b of W.l) {
      const fly = b.leap > W.t; if (fly) { const u = clamp(1 - (b.leap - W.t) / (b.air ?? AIR), 0, 1); b.y = lerp(b.from ?? 0, 0, u) + 4 * (b.daze > W.t ? 1.7 : 1.25) * u * (1 - u) + .001; } else b.y = lerp(b.y ?? 0, W.feetOf(b), Math.min(1, dt * 18)); if (!this.seen(b.x, b.z, 3)) continue; if (b.id >= NPC) { this.beast(b, now); if (b.id === BULL) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + now / 500; sc.put('box', b.x + Math.cos(a) * 1.7, .02, b.z + Math.sin(a) * 1.7, .3, .05, .12, GOLD, { yaw: -a, b: 0, pat: 4 }); } continue; }
      const out = b.daze > W.t, bs = b.up >= 0 ? W.base(b) : null, shaky = bs?.buck > W.t || b.buck > W.t, y = b.y + (b.up >= 0 ? Math.abs(Math.sin(W.t * 9 + (bs?.id ?? 0))) * .12 + (shaky ? Math.random() * .12 : 0) : 0), sq = clamp(1 - (now - (b.pop ?? -999)) / 220, 0, 1); const col = b.buck > W.t && now % 160 < 90 ? tint(this.col(b.id), .5) : this.col(b.id); hero(sc, b.x, y, b.z, out && fly ? b.dir + now / 70 : out ? b.dir + Math.sin(now / 60) * .4 : b.dir, col, { s: b.size = lerp(b.size ?? 1, b.up >= 0 ? .84 : 1, Math.min(1, dt * 12)), run: b.up >= 0 || fly ? 0 : Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim: this.dim(b), squash: out && !fly ? 1 : sq });
      if (fly) sc.put('cyl', b.x, .015, b.z, .9, .02, .9, rgb(D ? '#14171C' : '#C3C9D2'), { b: 0, pat: 4 }); if (b.chain > 1) for (let i = 0; i < b.chain; i++) { const a = i / b.chain * TAU + now / 260; sc.put('box', b.x + Math.cos(a) * .95, y + .5, b.z + Math.sin(a) * .95, .2, .2, .2, rgb(COL[SLOTOF(b.chain)]), { yaw: a, b: .05, pat: 5 }); } if (out && !fly) for (let i = 0; i < 3; i++) { const a = now / 220 + i * TAU / 3; sc.put('box', b.x + Math.cos(a) * .6, y + 1.3, b.z + Math.sin(a) * .6, .2, .2, .2, GOLD, { yaw: a, b: .05, pat: 5 }); }
      this.name(b.id, b.x, y + 1.75 + (W.over(b) ? -.9 : 0), b.z);
    }
    // Là où retombera mon saut
    const m = this.me; if (m?.on && !this.demo && !(m.leap > W.t) && !(m.daze > W.t) && !W.over(m) && t > 0) { const a = m.a ?? m.dir, o = [...W.l].filter(e => e !== m && e.up < 0 && !(e.leap > W.t) && W.base(m) !== e).find(e => { const X = e.x + e.vx * .45 - m.x, Z = e.z + e.vz * .45 - m.z, d = Math.hypot(X, Z); return d > 2.4 && d < 7 && Math.abs(turn(a, Math.atan2(Z, X))) < 1.1 / d + .05; }); const r = this.col(m.id); for (let i = 2; i < 10; i++) { const d = i * .7, u = d / 6.6; sc.put('ball', m.x + Math.cos(a) * d, .1 + 4 * 1.25 * u * (1 - u) + (m.y ?? 0) * (1 - u), m.z + Math.sin(a) * d, .14, .14, .14, r, { b: 0, a: .7, pat: 5 }); } if (o) for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + now / 400; sc.put('box', o.x + Math.cos(q) * 1.35, .02, o.z + Math.sin(q) * 1.35, .12, .05, .42, r, { yaw: -q, b: 0, pat: 5 }); } }
    this.shards(dt); this.end(c, this.dots(), (x, y, r) => { const b = W.b.get(BULL), q = r / this.R0; c.fillStyle = T.sub; for (const o of W.l) if (o.id >= NPC && o.id !== BULL) { c.beginPath(); c.arc(x + o.x * q, y + o.z * q, 2, 0, 7); c.fill(); } if (b?.on) { c.fillStyle = COL[3]; c.beginPath(); c.arc(x + b.x * q, y + b.z * q, 6, 0, 7); c.fill(); } }); if (this.demo) return;
    if (m?.on) { const bs = m.up >= 0 ? W.base(m) : W.over(m) ? m : null; if (bs?.buck > W.t && m.up >= 0) { const b = this.th.button(), p = sc.spot(m.x, (m.y ?? 0) + 2.6, m.z), k = 1 + Math.sin(now / 40) * .1; c.strokeStyle = COL[1]; c.lineWidth = 6; c.beginPath(); c.arc(b.x, b.y, b.r + 9 * k, 0, 7); c.stroke(); c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = T.bg; c.font = `800 ${34 * k}px Lexend, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('Saute', p.x, p.y); c.fillStyle = COL[1]; c.fillText('Saute', p.x, p.y); } else if (W.over(m) && m.up < 0 && m.cd <= 0) text(c, 'Appuie pour ruer', g.W / 2, g.area.y + g.area.h * .8, 18, T.ink, { w: 700 }); }
    const y = g.area.y + 10; for (const [e, at] of W.plan) soon(c, g, EVENTS[e][0], at - t, y, EVENTS[e][1]); soon(c, g, 'Points doubles', SECS - LAST - t, y); if (!this.dbl && t > SECS - LAST && g.live()) { this.dbl = true; g.sfx('warn'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Points doubles', { size: 32, color: COL[3], dur: 1.2 }); }
  }
}
/** La couleur d'une chaîne : elle chauffe. */
const SLOTOF = n => [2, 2, 5, 7][clamp(n, 0, 3)];
