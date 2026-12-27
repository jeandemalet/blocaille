// Les aspirateurs : tout ce qui traîne y passe, et les autres joueurs aussi. Celui qu'on avale ressort comme un boulet.
import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, aim, dist, seat, turn, tint, TAU, T, COL, text, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, edge, blocksOf, seatsOf } from './cogne.js';
import { Fast, fair, ear, Show } from './tumulte.js';

const r2 = v => Math.round(v * 100) / 100, BAG = 20, WIDE = .62, KEEP = 2.2, SHOT = .6, CAT = 90, COST = 3, WHITE = [.97, .97, .95], INK = [.1, .105, .13], STEEL = [.6, .63, .69];
const EVENTS = { coussin: ['Un coussin explose', 4, 13], turbo: ['Puissance maximum', 1, 11], chat: ['Le chat s\'échappe', 7, 17], canards: ['Pluie de canards', 3, 12] };
/** Quatre pièces : le sol, la plinthe, et ce qui traîne. */
const ROOMS = [{ id: 'salon', a: ['#F0E2D0', '#3A322B'], b: ['#DCC5A8', '#463C32'], c: 7 }, { id: 'cuisine', a: ['#F4F6F8', '#262B32'], b: ['#C9DCE4', '#33424B'], c: 5 }, { id: 'chambre', a: ['#ECE6F4', '#2E2938'], b: ['#D2C5E4', '#3D364B'], c: 6 }, { id: 'garage', a: ['#E4E7EB', '#23262C'], b: ['#C3C9D2', '#31353D'], c: 1 }], roomOf = seed => sac(seed, ROOMS, 1, 79)[0];
/** Ce qui traîne : points, et temps pour l'avaler. 0 et 1 petits, 2 gros, 3 plume, 4 canard. */
const JUNK = [{ p: 1, d: .26 }, { p: 1, d: .26 }, { p: 3, d: .5 }, { p: 1, d: .3 }, { p: 3, d: .34 }];

class House extends Fast {
  constructor(seed, n) { const R = 11.5 + n * 1.2; super({ R, v: 7.2, acc: 34, bump: .4, fix: true, moods: ['vite', 'glisse'], walls: blocksOf(seed, R, 5 + n, seatsOf(n, R * .62), { min: 1.8, max: 3.6, mid: 2.2, pillar: .4, far: 3 }).map(w => ({ ...w, y: .8 })) }); }
  pace(b) { return super.pace(b) * (b.id === CAT ? 1 : b.daze > this.t ? .25 : 1 - (b.bag ?? 0) * .011); }
  press(b) { if (b.id !== CAT && !(b.daze > this.t)) { b.cd = .5; this.ev.push(['blow', b]); } }
  reach(b) { return (3.5 + (b.bag ?? 0) * .085) * (this.now === 'turbo' ? 1.6 : 1); }
  /** Est-ce que a aspire ce point ? */
  sucks(a, o, far = this.reach(a), wide = WIDE) { return !(a.daze > this.t) && dist(a, o) < far && Math.abs(turn(a.look ?? a.dir, aim(a, o))) < wide; }
  step(dt) {
    for (const b of this.l) { if (b.sh > this.t) b.free = .5; else if (b.free) b.free = 0; } super.step(dt); const l = this.l;
    for (const b of l) { b.look ??= b.dir; if (b.a !== null) { const d = turn(b.look, b.a), m = 5.2 * dt; b.look += clamp(d, -m, m); } }
    // Le souffle qui tire : plus on est près, plus il est fort
    for (const a of l) if (a.id !== CAT) for (const b of l) if (a !== b && !(b.sh > this.t) && b.safe < this.t && this.sucks(a, b)) { const d = dist(a, b) || .1, q = (this.now === 'turbo' ? 30 : 21) * (1.25 - d / this.reach(a)) * dt; b.vx += (a.x - b.x) / d * q; b.vz += (a.z - b.z) / d * q; }
  }
}
const FRESH = () => ({ bag: 0, hold: null, daze: 0, sh: 0, r: .72 });

export const aspirateurs = solo({
  id: 'aspirateurs', name: 'Aspirateurs', secs: 90, rule: 'Aspire tout ce qui traîne, et avale les autres par derrière.',
  how: 'Ton aspirateur tire tout seul ce qui est devant lui : un point les petites choses, trois les grosses. Prends un joueur de dos ou de côté et tu l\'avales, cinq points ; le bouton le recrache comme un boulet, cinq de plus s\'il touche quelqu\'un, et trois pour lui. Sans personne dedans, le bouton souffle : trois objets perdus, mais celui d\'en face se retrouve de dos. Avalé, appuie vite pour sortir plus tôt. Deux moments sont annoncés : un coussin qui explose, la puissance maximum, une pluie de canards, ou le chat, qui vaut dix. Avaler le meneur compte double, et tout le reste aussi à la fin.',
  art: Q(9.500, 5, 12, 'O', 4) + O(18, 18.500, 2.700, 'K') + O(11.500, 18.500, 2, 'K') + L('M10 9C5 5 3 10 4 17.500', 'K', 2.300) + L('M1.500 20H7', 'O', 3.200) + O(16.800, 9.200, 1.300, 'W'), demo: reel(() => aspirateurs, { n: 4, secs: 8, seed: 21, span: 10.5, from: 5 }),
  server(s, k) {
    const n = s.ids.length, W = new House(s.seed, n), junk = new Map(), N = 14 + n * 5; let no = 0, think = 0;
    const lay = (kind, at) => { const [x, z] = at ?? (() => { for (let i = 0; i < 20; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1), x = Math.cos(a) * d, z = Math.sin(a) * d; if (W.open(x, z, .4)) return [x, z]; } return [0, 0]; })(), e = [++no, kind ?? (s.rng() < .16 ? 2 : s.rng.int(2)), r2(x), r2(z)]; junk.set(e[0], { k: e[1], x: e[2], z: e[3], x2: kind !== undefined }); return e; };
    const near = (x, z, r) => { for (let i = 0; i < 12; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * r, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (Math.hypot(X, Z) < W.R - .6 && W.open(X, Z, .3)) return [X, Z]; } return [x, z]; };
    /** Recracher : le joueur part droit devant. */
    const spit = (a, wild) => { const b = W.b.get(a.hold); a.hold = null; a.cd = .5; if (!b) return; const q = wild ? s.rng() * TAU : a.look ?? a.dir, x = a.x + Math.cos(q) * .9, z = a.z + Math.sin(q) * .9; Object.assign(b, { on: true, in: null, x, z, vx: Math.cos(q) * 21, vz: Math.sin(q) * 21, dir: q, look: q, sh: W.t + SHOT, shBy: a.id, hit: false, safe: W.t + (b.id === CAT ? 2 : 2.2) }); s.all({ sp: [a.id, b.id, r2(x), r2(z), r2(q)] }); };
    const gulp = (a, b) => { if (b.hold !== null && b.hold !== undefined) spit(b, true); const cat = b.id === CAT, half = cat ? 0 : b.bag >> 1; b.on = false; b.in = a.id; b.out = W.t + (cat ? .9 : KEEP); b.bag = (b.bag ?? 0) - half; a.bag = Math.min(BAG, a.bag + half); a.hold = b.id; a.cd = .25; s.all({ sw: [a.id, b.id, pot.pay(a.id, cat ? 10 : 5, cat ? null : b.id), Math.round(s.now() + (b.out - W.t) * 1000)] }); };
    const pot = fair(s, k, W, {
      ev: EVENTS, gifts: ['bulle', 'eclair', 'onde'], gap: 11, min: 15,
      start(e) { if (e === 'coussin') { const [x, z] = W.spot(s.rng, 2, W.R * .5); s.all({ it: Array.from({ length: 30 + n * 5 }, () => lay(3, near(x, z, 6))), bo: [r2(x), r2(z)] }); } if (e === 'canards') { for (let i = 0; i < 4; i++) s.after(i * 1.8, () => s.all({ it: Array.from({ length: 2 + n }, () => lay(4)) })); } if (e === 'chat') { const [x, z] = W.spot(s.rng, 1.5); W.add(CAT, x, z, { r: .6, m: .6, a: 0, bag: 0 }); s.all({ ca: [r2(x), r2(z)] }); } },
      stop(e) { if (e === 'chat') { const c = W.b.get(CAT); if (c?.in !== null && c?.in !== undefined) { const a = W.b.get(c.in); if (a) a.hold = null; } W.b.delete(CAT); s.all({ ca: 0 }); } },
    });
    return pot.judge({
      seat: (_, i) => seat(n, i, W.R * .62), body: FRESH, fresh: b => ({ ...FRESH(), look: b.dir }), more: b => b.id === CAT ? [] : [r2(b.look ?? b.dir), b.bag, b.daze > W.t ? 1 : 0],
      init() { s.all({ it: Array.from({ length: N }, () => lay()) }); },
      gone(id) { const b = W.b.get(id); if (b?.hold !== null && b?.hold !== undefined) spit(b, true); if (b?.in !== null && b?.in !== undefined) { const a = W.b.get(b.in); if (a) a.hold = null; b.in = null; } },
      hit(a, b) { for (const [p, o] of [[a, b], [b, a]]) { if (!(p.sh > W.t) || p.hit || p.shBy === o.id || o.id === CAT) continue; p.hit = true; const S = p.shBy; if (pot.save(o)) return; o.daze = W.t + 1.3; const lose = Math.min(4, o.bag); o.bag -= lose; if (lose) s.all({ it: Array.from({ length: lose }, () => lay(1, near(o.x, o.z, 2.6))) }); s.all({ kn: [S, p.id, o.id, pot.pay(S, 5, o.id), p.id === CAT ? 0 : pot.pay(p.id, 3)] }); } },
      ev(e) {
        if (e[0] !== 'blow') return; const b = e[1]; if (b.hold !== null) { spit(b); return; } if (b.bag < COST) return; b.bag -= COST; b.cd = 1.5; const q = b.look, l = [];
        for (const o of W.l) { if (o === b || !W.sucks(b, o, W.reach(b) + 1, .85)) continue; const a = aim(b, o); o.vx += Math.cos(a) * 13; o.vz += Math.sin(a) * 13; if (o.id !== CAT) { o.look = a; o.dir = a; o.daze = W.t + .45; o.by = b.id; o.byT = W.t; } l.push([o.id, r2(a)]); }
        s.all({ bl: [b.id, r2(q), l], it: Array.from({ length: COST }, (_, i) => { const a = q + (i - 1) * .5, x = b.x + Math.cos(a) * 4.4, z = b.z + Math.sin(a) * 4.4; return lay(1, near(...(Math.hypot(x, z) < W.R - 1 ? [x, z] : [b.x, b.z]), 1)); }) });
      },
      tick(t, dt) {
        const l = W.l, got = [];
        for (const a of l) {
          if (a.id === CAT) continue; if (a.hold !== null) { const o = W.b.get(a.hold); if (!o || W.t > o.out) spit(a); continue; } if (a.daze > W.t || a.sh > W.t) continue;
          if (a.bag > 0 && W.t > (a.dec ?? 0)) { a.dec = W.t + 2.4 - a.bag * .07; a.bag--; } if (!(a.eat > W.t)) { let best = null, top = W.reach(a); for (const [i, e] of junk) { const d = dist(a, e); if (d < top && (d < 1.1 || W.sucks(a, e)) && W.clear(a.x, a.z, e.x, e.z, .02)) { top = d; best = i; } } if (best) { const e = junk.get(best), J = JUNK[e.k]; junk.delete(best); a.eat = W.t + (e.k === 3 ? .05 : .11); a.bag = Math.min(BAG, a.bag + (e.k === 2 ? 2 : e.k === 3 ? 0 : 1)); got.push(best, a.id, pot.pay(a.id, J.p)); if (!e.x2) s.after(2 + s.rng() * 2.5, () => s.all({ it: [lay()] })); } }
          // De dos ou de côté, à portée du tuyau : avalé
          for (const b of l) { if (b === a || !b.on || b.safe > W.t || b.sh > W.t || dist(a, b) > a.r + b.r + .55 || Math.abs(turn(a.look, aim(a, b))) > .75) continue; if (b.id === CAT) { b.stuck = (b.stuck ?? 0) + dt; if (b.stuck < .35) continue; b.stuck = 0; } else if (Math.abs(turn(b.look, aim(b, a))) < 1.05 && !(b.daze > W.t)) continue; if (b.id !== CAT && pot.save(b)) continue; gulp(a, b); break; }
        }
        for (const b of W.b.values()) if (b.in !== null && b.in !== undefined) { const a = W.b.get(b.in); if (a) { b.x = a.x; b.z = a.z; } if (b.f && !b.was) b.out -= .22; b.was = b.f; }
        if (got.length) s.all({ go: got }); const c = W.b.get(CAT); if (c?.on && t > think) { think = t + .16; const o = l.filter(b => b.id !== CAT).sort((x, y) => dist(x, c) - dist(y, c))[0]; let q = o && dist(o, c) < 6 ? aim(o, c) : c.a + (s.rng() - .5) * 1.4; if (Math.hypot(c.x, c.z) > W.R - 2.6) q += turn(q, Math.atan2(-c.z, -c.x)) * .7; if (!W.clear(c.x, c.z, c.x + Math.cos(q) * 2, c.z + Math.sin(q) * 2, .5)) q += 1.1; c.a = q; }
      },
    });
  },
  client: (g, k) => new Living(g, k),
  bot(b, k) {
    const W = new House(b.seed, b.ids.length), E = ear(W, EVENTS, b), junk = new Map(); let hold = null, wait = 0, flip = 0, goal = null, till = 0;
    return pilot(b, k, W, (me, l, t) => {
      const look = me.lk ?? me.dir, foes = l.filter(o => o.id < 90 && !(o.sf > t)), face = o => Math.abs(turn(look, aim(me, o))); W.t = Math.max(W.t, t);
      if (hold !== null) { const o = foes.filter(o => dist(o, me) < 11).sort((x, y) => face(x) - face(y))[0]; if (!o) return [look, t > wait ? 1 : 0]; const a = aim(me, o, dist(me, o) / 21); return [a, t > wait && Math.abs(turn(look, a)) < lerp(.5, .13, b.level) ? 1 : 0]; }
      const o = foes.sort((x, y) => dist(x, me) - dist(y, me))[0], d = o ? dist(o, me) : 99, back = o && Math.abs(turn(o.lk ?? o.dir, aim(o, me)));
      if (o && d < 5 && t > wait && (me.bag ?? 0) >= COST && face(o) < .7 && back < 1.2 && b.rng() < .15 + b.level * .6) { wait = t + 1.7; return [aim(me, o), 1]; }
      if (o && d < 3 + b.level * 3 && (back > 1 || o.dz)) return [aim(me, o, .2), 0]; if (o && d < 4 && back < .7 && face(o) > 1.2 && b.rng() < .4 + b.level * .6) return [t % 6 < 3 ? aim(me, o) : aim(o, me), 0];
      const cat = l.find(o => o.id === CAT); if (cat && dist(cat, me) < 9) return [aim(me, cat, .25), 0]; const gift = E.near(me, 5); if (gift) return [aim(me, gift), 0];
      if (!goal || !junk.has(goal) || t > till) { let top = -1e9; goal = null; till = t + 1.2; for (const [i, e] of junk) { const v = JUNK[e.k].p * 1.5 - dist(e, me) * (.8 + b.level * .5) - Math.abs(turn(look, aim(me, e))) * .8 + b.rng() * (2 - b.level * 1.5); if (v > top) { top = v; goal = i; } } } const e = junk.get(goal); if (e) return [aim(me, e), 0]; if (t > flip) flip = t + 2; return [look + .3, 0];
    }, { more(o, [lk, bag, dz]) { o.lk = lk; o.bag = bag; o.dz = dz; o.daze = 0; }, on(d) { E.hear(d); if (d.it) for (const [i, q, x, z] of d.it) junk.set(i, { k: q, x, z }); if (d.go) for (let i = 0; i < d.go.length; i += 3) junk.delete(d.go[i]); if (d.sw) { const o = W.b.get(d.sw[1]); if (o) o.on = false; if (d.sw[0] === b.id) { hold = d.sw[1]; wait = b.t() + .3 + (1 - b.level) * .5; } } if (d.sp) { const o = W.b.get(d.sp[1]); if (o) { o.on = true; o.sf = b.t() + 2.2; o.x = d.sp[2]; o.z = d.sp[3]; } if (d.sp[0] === b.id) { hold = null; wait = b.t() + .6; } } if (d.ca) W.add(CAT, ...d.ca); else if (d.ca === 0) { W.b.delete(CAT); if (hold === CAT) hold = null; } } });
  },
});

class Living extends Ring {
  constructor(g, k) { super(g, k, new House(g.seed, g.ids.length), true); this.room = roomOf(g.seed); this.S = new Show(this, EVENTS, k); this.th.icon = 'throw'; this.junk = new Map(); this.trip = []; this.puffs = []; }
  body(id) { return id === CAT ? { r: .6, m: .6 } : FRESH(); } born(b) { this.S.born(b); Object.assign(b, FRESH(), { look: b.dir }); }
  more(b, [look, bag, dz]) { if (look === undefined) return; b.look = b.look === undefined ? look : b.look + turn(b.look, look) * (b.id === this.g.id ? .2 : .5); b.bag = bag; b.daze = dz ? this.W.t + .2 : 0; }
  hear(d, now) {
    const { g, W } = this, H = g.area.y + g.area.h * .34; this.S.hear(d, now);
    if (d.it) for (const [i, k, x, z] of d.it) this.junk.set(i, { k, x, z, t: now }); if (d.bo) { this.boom(d.bo[0], .8, d.bo[1], WHITE, 40, 9, .3); g.sfx('boom', { vol: .6, rate: 1.4 }); }
    if (d.go) for (let i = 0; i < d.go.length; i += 3) { const [j, id, p] = d.go.slice(i, i + 3), e = this.junk.get(j); this.junk.delete(j); if (e) this.trip.push({ ...e, id, p, t: now, d: JUNK[e.k].d * 1000 }); }
    if (d.ca) { const b = W.add(CAT, ...d.ca, { r: .6, m: .6 }); this.boom(b.x, .5, b.z, WHITE, 12, 5, .24); g.sfx('join', { vol: .6, rate: 1.6 }); } else if (d.ca === 0) { const c = W.b.get(CAT); if (c) { for (const b of W.b.values()) if (b.hold === CAT) b.hold = null; W.b.delete(CAT); } }
    if (d.sw) { const [i, j, p, at] = d.sw, a = W.b.get(i), b = W.b.get(j); if (a && b) { b.on = false; b.in = i; b.gulp = now; a.hold = j; a.gulped = now; b.at = at; } if (j === g.id) { g.sfx('crash', { vol: .7, rate: .8 }); g.buzz('fall'); g.fx.shake(14); } else if (i === g.id) { g.gain(p, g.W / 2, H, { size: 42 }); chord(3, 6, .9); g.sfx('swish', { rate: .6 }); g.buzz('heavy'); this.S.pop(j === CAT ? 'Le chat est dedans' : `${g.name(j)} est dedans`, j === CAT ? COL[7] : g.color(j), 24); } else g.sfx('swish', { vol: .3, rate: .7 }); }
    if (d.sp) { const [i, j, x, z, q] = d.sp, a = W.b.get(i), b = W.b.get(j); if (a) { a.hold = null; a.puff = now; } if (b) { Object.assign(b, { on: true, in: null, x, z, vx: Math.cos(q) * 21, vz: Math.sin(q) * 21, dir: q, look: q, sh: W.t + SHOT, shBy: i, safe: W.t + 2.2 }); this.boom(x, .6, z, WHITE, 12, 7, .22); } g.sfx('boom', { vol: i === g.id || j === g.id ? .7 : .25, rate: 1.5 }); if (i === g.id) g.buzz('heavy'); if (j === g.id) { g.buzz('fall'); g.fx.shake(10); } }
    if (d.bl) { const [i, q, l] = d.bl, a = W.b.get(i); if (a) { this.puffs.push({ x: a.x, z: a.z, a: q, t: now, r: W.reach(a) + 1 }); a.puff = now; a.cd = Math.max(a.cd, 1.4); } for (const [j, a] of l) { const o = W.b.get(j); if (!o) continue; o.look = o.dir = a; if (j === g.id) { o.vx += Math.cos(a) * 13; o.vz += Math.sin(a) * 13; o.daze = W.t + .45; g.buzz('heavy'); g.fx.shake(8); this.S.pop('Retourné', g.color(i), 26); } } g.sfx('swish', { vol: i === g.id ? .9 : .3, rate: .7 }); if (i === g.id) g.buzz('click'); }
    if (d.kn) { const [i, j, o, p, q] = d.kn, b = W.b.get(o); if (b) { b.daze = W.t + 1.3; this.boom(b.x, .8, b.z, this.col(o), 16, 7, .3); } g.sfx('hit', { vol: .7 }); if (i === g.id) { g.gain(p, g.W / 2, H, { size: 46 }); chord(4, 7, .9); g.buzz('heavy'); this.S.pop('En plein dedans', g.color(o), 26); } if (j === g.id && q) g.gain(q, g.W / 2, H, { size: 38 }); if (o === g.id) { g.fx.shake(14); g.buzz('fall'); this.S.pop(j === CAT ? 'Le chat en pleine figure' : `${g.name(j)} en pleine figure`, g.color(i), 24); } }
  }
  ev(e) { if (e[0] === 'blow' && e[1].id === this.g.id && e[1].hold == null && (e[1].bag ?? 0) < COST) { this.g.sfx('tap', { vol: .5, rate: .7 }); this.dry = performance.now(); } }
  /** Ce qui traîne, selon la pièce. */
  bit(k, x, y, z, s, a) {
    const { sc } = this, R = this.room.id, put = craft(sc, x, y, z, a, s * 1.55), C = i => rgb(COL[i]);
    if (k === 4) { const Y = C(3); put('ball', 0, 0, 0, .74, .5, .6, Y, { b: 0 }); put('ball', .22, .32, 0, .42, .42, .42, Y, { b: 0 }); put('box', .46, .44, 0, .2, .09, .22, C(7), { b: .03 }); put('box', -.36, .26, 0, .2, .2, .3, Y, { b: .05 }); for (const e of [-1, 1]) put('ball', .36, .52, e * .13, .08, .1, .08, INK, { b: 0 }); return; }
    if (k === 3) { put('box', 0, .02, 0, .52, .05, .16, WHITE, { b: .02 }); put('box', -.2, .02, 0, .3, .06, .06, STEEL, { b: .01 }); return; }
    if (R === 'cuisine') { if (k === 0) put('ball', 0, 0, 0, .36, .36, .36, rgb('#8DB52B'), { b: 0 }); else if (k === 1) { put('cone', .1, .06, 0, .3, .3, .5, C(7), { b: .02 }); put('box', -.2, .1, 0, .24, .1, .14, rgb('#8DB52B'), { b: .03 }); } else { put('cyl', 0, 0, 0, .74, .62, .74, C(1), { b: .05 }); put('cyl', 0, .18, 0, .76, .26, .76, WHITE, { b: .02 }); put('cyl', 0, .6, 0, .66, .05, .66, STEEL, { b: .02 }); } return; }
    if (R === 'chambre') { if (k === 0) { put('box', 0, 0, 0, .42, .24, .3, C(2), { b: .04 }); for (const e of [-.1, .1]) put('cyl', e, .24, 0, .14, .08, .14, tint(C(2), .2), { b: .01 }); } else if (k === 1) { put('box', 0, 0, 0, .56, .16, .24, C(4), { b: .07 }); put('box', .2, 0, .14, .2, .16, .36, C(4), { b: .07 }); put('box', -.24, .01, 0, .1, .17, .26, WHITE, { b: .03 }); } else { const B = rgb('#B98355'); put('ball', 0, 0, 0, .66, .6, .6, B, { b: 0 }); put('ball', .06, .46, 0, .52, .5, .52, B, { b: 0 }); for (const e of [-1, 1]) { put('ball', 0, .84, e * .2, .2, .2, .2, B, { b: 0 }); put('ball', .28, .68, e * .11, .08, .1, .08, INK, { b: 0 }); put('ball', .3, 0, e * .24, .3, .24, .24, tint(B, .2), { b: 0 }); } } return; }
    if (R === 'garage') { if (k === 0) { put('hex', 0, 0, 0, .4, .14, .4, STEEL, { b: .03 }); put('cyl', 0, .13, 0, .18, .05, .18, INK, { b: 0 }); } else if (k === 1) { put('box', 0, 0, 0, .56, .12, .12, STEEL, { b: .03 }); put('hex', .28, 0, 0, .24, .16, .24, STEEL, { b: .02 }); } else { put('cyl', 0, 0, 0, .9, .34, .9, INK, { b: .12 }); put('cyl', 0, .3, 0, .42, .08, .42, STEEL, { b: .03 }); } return; }
    if (k === 0) { put('ball', 0, 0, 0, .4, .22, .34, rgb('#E2B25E'), { b: 0 }); put('ball', .2, 0, .14, .2, .14, .18, rgb('#C98A2E'), { b: 0 }); } else if (k === 1) { put('box', 0, 0, 0, .56, .16, .24, C(5), { b: .07 }); put('box', .2, 0, .14, .2, .16, .36, C(5), { b: .07 }); put('box', -.24, .01, 0, .1, .17, .26, WHITE, { b: .03 }); } else { put('box', 0, 0, 0, .84, .18, .6, C(1), { b: .05 }); put('box', .02, .04, 0, .84, .1, .54, WHITE, { b: .02 }); put('box', 0, .17, 0, .84, .06, .6, C(1), { b: .02 }); }
  }
  cat(b, now) { const { sc } = this, t = now / 1000, v = Math.min(1, Math.hypot(b.vx, b.vz) / 5), c = rgb('#E08A3C'), d = tint(c, -.25), put = craft(sc, b.x, Math.abs(Math.sin(t * 11)) * .22 * v, b.z, b.dir, 1.15); for (const x of [-.34, .34]) for (const z of [-.18, .18]) put('box', x + Math.sin(t * 22 + (x > 0 ? 0 : 2.4)) * .22 * v, 0, z, .14, .34, .14, c, { b: .04 }); put('box', 0, .26, 0, 1, .42, .5, c, { b: .16 }); for (const x of [-.24, 0, .24]) put('box', x, .3, 0, .09, .4, .52, d, { b: .03 }); put('ball', .6, .46, 0, .58, .54, .58, c, { b: 0 }); for (const e of [-1, 1]) { put('cone', .56, .9, e * .18, .2, .26, .2, d, { b: 0 }); put('ball', .82, .74, e * .13, .14, .18, .13, rgb('#8DB52B'), { b: 0 }); put('ball', .88, .77, e * .13, .06, .13, .06, INK, { b: 0 }); } put('ball', .88, .62, 0, .1, .08, .1, rgb(COL[4]), { b: 0 }); for (let i = 0; i < 4; i++) put('ball', -.55 - i * .13, .5 + i * .2, Math.sin(t * 9 + i * .7) * .12, .2, .24, .2, i > 2 ? d : c, { b: 0 }); }
  /** Un joueur et sa machine : le suceur devant, le tuyau, et le sac qui gonfle derrière. */
  sweeper(b, now) {
    const { sc, W } = this, col = this.col(b.id), a = b.look ?? b.dir, dim = this.dim(b), o = { a: dim }, inn = b.hold != null ? W.b.get(b.hold) : null, on = !(b.daze > W.t) && !(b.sh > W.t) && !inn, shake = inn ? Math.sin(now / 28) * .06 : 0, full = b.fat = lerp(b.fat ?? 0, (b.bag ?? 0) / BAG + (inn ? .75 : 0), .12), puff = clamp(1 - (now - (b.puff ?? -999)) / 200, 0, 1), put = craft(sc, b.x, 0, b.z, a, 1), S = .72 + full * .85, dz = b.daze > W.t;
    if (b.sh > W.t) { const q = now / 60; hero(sc, b.x, .35 + Math.sin(clamp((b.sh - W.t) / SHOT, 0, 1) * Math.PI) * .7, b.z, q, col, { s: 1.15, dim }); for (let i = 1; i < 4; i++) sc.put('ball', b.x - b.vx * i * .025, .6, b.z - b.vz * i * .025, .7 - i * .16, .7 - i * .16, .7 - i * .16, WHITE, { b: 0, a: .5 }); return; }
    put('box', 1.24 - puff * .2, .02, 0, .42, .24, 1.3, tint(col, -.3), { b: .08, ...o }); put('box', 1.42 - puff * .2, .02, 0, .1, .1, 1.1, INK, { b: .02, ...o }); for (let i = 0; i < 4; i++) put('ball', .98 - i * .13, .16 + i * .16, 0, .24, .24, .24, STEEL, { b: 0, ...o });
    put('ball', -.62 - S * .3, .08 + shake, shake, S * 1.15, S * 1.05, S * 1.1, tint(col, .42), { b: 0, a: inn ? .5 : dim }); put('cyl', -.6, .3, 0, .5, .3, .5, INK, { b: .04, ...o }); for (const e of [-1, 1]) put('cyl', -.5, 0, e * .5, .3, .22, .16, INK, { b: .03, ...o });
    if (inn) { const c = inn.id === CAT ? rgb('#E08A3C') : this.col(inn.id), w = now / 110; put('ball', -.75 - S * .3 + Math.cos(w) * .22, .3 + Math.abs(Math.sin(w * 1.3)) * .4, Math.sin(w) * .4, .85, .85, .85, c, { b: 0 }); for (const e of [-1, 1]) { put('ball', -.75 - S * .3, S * .9 + .1 + shake * 2, e * .22, .3, .34, .3, WHITE, { b: 0 }); put('ball', -.72 - S * .3, S * .9 + .28 + shake * 2, e * .22, .14, .15, .14, INK, { b: 0 }); } }
    hero(sc, b.x, 0, b.z, dz ? a + Math.sin(now / 60) * .4 : a, col, { s: 1.06, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim, squash: dz ? 1 : 0 }); if (dz) for (let i = 0; i < 3; i++) { const q = now / 220 + i * TAU / 3; sc.put('box', b.x + Math.cos(q) * .6, 1.35, b.z + Math.sin(q) * .6, .18, .18, .18, rgb(COL[3]), { yaw: q, b: .05, pat: 5 }); }
    if (on && this.g.t() > 0) { const far = W.reach(b), mine = b.id === this.g.id, m = mine ? 20 : 10, c = tint(col, T.dark ? .35 : .15); for (let i = 0; i < m; i++) { const u = 1 - ((now / 520 + i * .273) % 1), q = a + ((i * .618) % 1 - .5) * 2 * WIDE * .95, d = 1.35 + u * (far - 1.35), z = 1 - (1 - u) * .75; sc.put('box', b.x + Math.cos(a) * 1.35 * (1 - u) + Math.cos(q) * d * u, .1 + (i % 3) * .1, b.z + Math.sin(a) * 1.35 * (1 - u) + Math.sin(q) * d * u, .7 * z, .06, .12, c, { yaw: -q, b: 0, pat: 5, a: .35 + (1 - u) * .5 }); } }
  }
  sofa(w) { const { sc } = this, c = tint(rgb(COL[w.c]), T.dark ? -.15 : .1); if (w.r) { sc.put('cyl', w.x, 0, w.z, w.r * 2, .7, w.r * 2, c, { b: .16 }); sc.put('cyl', w.x, .68, w.z, w.r * 1.5, .12, w.r * 1.5, tint(c, .25), { b: .05 }); return; } const L = w.w > w.h, u = L ? w.w : w.h, v = L ? w.h : w.w, at = (x, y, z, X, Y, Z, q, b = .1) => sc.put('box', w.x + (L ? x : z), y, w.z + (L ? z : x), L ? X : Z, Y, L ? Z : X, q, { b }); at(0, 0, 0, u, .5, v, c); at(0, .3, -v / 2 + .2, u, .85, .4, tint(c, -.1), .14); for (const e of [-1, 1]) { at(e * (u / 2 - .18), .3, 0, .36, .5, v, tint(c, -.1), .12); at(e * u * .19, .46, .12, u * .34, .2, v - .55, tint(c, .22), .08); } }
  draw(c, dt, t) {
    const { sc, W, g, room } = this, now = performance.now(), D = T.dark ? 1 : 0; for (const b of W.b.values()) if (b.in !== null && b.in !== undefined) { const a = W.b.get(b.in); if (a) { b.x = a.x; b.z = a.z; } }
    this.run(dt, t); const w = this.view, boss = w.in != null ? W.b.get(w.in) : null; this.shoot(w.x, w.z, 12.6, dt); sc.ground.a = rgb(room.a[D]); sc.ground.b = rgb(room.b[D]); const base = tint(rgb(COL[room.c]), D ? -.2 : .15); fence(sc, this.R, (a, i) => [i % 6 ? base : tint(base, -.2), .8]); sc.put('cyl', 0, 0, 0, 7, .025, 7, tint(rgb(COL[room.c]), D ? -.55 : .62), { b: 0, pat: 4 }); sc.put('cyl', 0, .01, 0, 5.4, .025, 5.4, tint(rgb(COL[room.c]), D ? -.4 : .78), { b: 0, pat: 4 });
    for (const e of W.walls) if (this.seen(e.x, e.z, 3)) this.sofa(e); this.S.floor(sc);
    for (const [i, e] of this.junk) { if (!this.seen(e.x, e.z)) continue; const u = clamp((now - e.t) / 260, 0, 1), drop = e.k === 4 || e.k === 3 ? (1 - u) * 5 : Math.sin(u * Math.PI) * .7; let sx = 0; for (const b of W.l) if (b.id < 90 && W.sucks(b, e, W.reach(b) + .8)) { sx = Math.sin(now / 24 + i) * .05; break; } this.bit(e.k, e.x + sx, drop, e.z, e.k === 3 ? 1 : u, i * 2.4); }
    this.trip = this.trip.filter(e => { const b = W.b.get(e.id), u = (now - e.t) / e.d; if (!b) return false; if (u >= 1) { if (e.id === g.id) { g.sfx(e.p > 2 ? 'pop' : 'tick', { vol: .5, rate: .9 + Math.min(1, (b.bag ?? 0) / BAG) * .8 }); g.buzz('tick'); if (e.p > 2) { const p = sc.spot(b.x, 1.8, b.z); g.gain(e.p, p.x, p.y, { size: 26 }); } } return false; } const a = b.look ?? b.dir, X = b.x + Math.cos(a) * 1.3, Z = b.z + Math.sin(a) * 1.3, q = u * u; this.bit(e.k, lerp(e.x, X, q), Math.sin(u * Math.PI) * .4, lerp(e.z, Z, q), 1 - q * .7, u * 9); return true; });
    for (const b of W.l) { if (!this.seen(b.x, b.z, 3)) continue; if (b.id === CAT) { this.cat(b, now); continue; } this.S.worn(sc, b, 2.8); this.sweeper(b, now); this.name(b.id, b.x, 2.1, b.z); } if (boss) this.name(w.id, boss.x, 2.9, boss.z);
    this.puffs = this.puffs.filter(e => now - e.t < 420); for (const e of this.puffs) { const u = (now - e.t) / 420; for (let i = 0; i < 15; i++) { const a = e.a + ((i * .618) % 1 - .5) * 1.7, d = 1.2 + (e.r - 1.2) * (1 - (1 - u) ** 2) * (.6 + (i % 4) * .13), s = .3 + u * .5; sc.put('ball', e.x + Math.cos(a) * d, .3 + (i % 3) * .2, e.z + Math.sin(a) * d, s, s, s, WHITE, { b: 0, a: 1 - u }); } }
    this.shards(dt); const cat = W.b.get(CAT), me = this.me; if (me) me.cd = me.hold != null ? 0 : me.cd; this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; this.S.dots(c, x, y, r); if (cat?.on) { c.fillStyle = COL[7]; c.beginPath(); c.arc(x + cat.x * q, y + cat.z * q, 5, 0, 7); c.fill(); } }); if (this.demo) return; this.S.top(c, t);
    if (cat?.on && me?.on && g.live()) edge(this, c, cat, COL[7], c => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-7, 7); c.lineTo(-7, -8); c.lineTo(-3, -3); c.lineTo(3, -3); c.lineTo(7, -8); c.lineTo(7, 7); c.fill(); });
    const say = (s, y, col, z = 18) => { c.lineJoin = 'round'; c.strokeStyle = T.bg; c.lineWidth = 7; c.font = `800 ${z}px Lexend, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(s, g.W / 2, y); text(c, s, g.W / 2, y, z, col, { w: 800 }); }, Y = g.area.y + g.area.h;
    if (g.plays !== false && g.live() && me) { if (boss) say('Appuie vite pour sortir', Y - g.area.h * .2, now % 300 < 150 ? COL[1] : T.ink, 20); else if (me.hold != null) say('Vise et tire', Y - g.area.h * .2, T.ink, 20); const b = this.th.button(), f = clamp((me.bag ?? 0) / BAG, 0, 1), y = b.y - b.r - 14, L = 62; c.fillStyle = T.line; c.beginPath(); c.roundRect(b.x - L / 2, y, L, 7, 3.5); c.fill(); if (f > 0) { c.fillStyle = now - (this.dry ?? -999) < 300 ? COL[1] : f >= 1 ? COL[7] : g.color(g.id); c.beginPath(); c.roundRect(b.x - L / 2, y, Math.max(7, L * f), 7, 3.5); c.fill(); } }
  }
}
