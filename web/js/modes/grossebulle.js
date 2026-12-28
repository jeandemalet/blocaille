// La grosse bulle : on gonfle son chewing-gum en restant appuyé, on lâche, et tout ce qu'il touche est gobé. Une bulle plus petite, un hérisson ou un cactus la font éclater à la figure.
import { clamp, lerp, ease, rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { Ring, pilot, reel, hero, craft, aim, dist, seat, turn, tint, TAU, T, COL, SLOT } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, edge, blocksOf, seatsOf } from './cogne.js';
import { fair, ear, Show, Fast } from './tumulte.js';
import { say, geste, pilote, bouton } from './outils5.js';

const r2 = v => Math.round(v * 100) / 100, SECS = 90, FIRST = .95, GROW = 1.55, LIM = 4.8, REST = .45, GLUE = 1.6, PIC = 90, WHITE = [.98, .98, .97], INK = [.1, .105, .13], GUM = rgb('#EE86AE');
const EV = { parade: ['La parade des canards', 3, 15], herissons: ['Invasion de hérissons', 1, 13], geante: ['Bulles géantes', 4, 13], pluie: ['Pluie de bonbons', 7, 11] };
/** Ce qui se gobe : bonbon, sucette, glace, et la grosse part dorée. */
const VAL = [1, 1, 2, 5], LANDS = [['#DDF0E6', '#22302C', '#BFE0D0', '#2C403A', 5], ['#F3E4EC', '#33282F', '#E5C8D6', '#43343D', 4], ['#E6E9F6', '#262A3A', '#C9D0EA', '#333A50', 6], ['#F5EBD6', '#352E22', '#E6D3AC', '#473D2C', 3]];
/** Une bouchée bien remplie rapporte en plus. */
const feast = n => n >= 20 ? 20 : n >= 15 ? 12 : n >= 10 ? 6 : n >= 6 ? 2 : 0;
/** La parade : une file de canards qui traverse le terrain en ondulant. Même chemin pour tous, tiré de la graine. */
const DUCKS = 14, march = (seed, R, i, u) => { const r = rng(mix(seed, 9720)), a = r() * TAU, w = r.range(1.5, 3.4) * (r() < .5 ? -1 : 1), s = u * 3.3 - i * 1.25 - R - 1, x = s, z = Math.sin(s * .36) * w; return [Math.cos(a) * x - Math.sin(a) * z, Math.sin(a) * x + Math.cos(a) * z]; };

class Candy extends Fast {
  constructor(seed, n) {
    const R = 11.8 + n * 1.25, seats = seatsOf(n, R * .62), blocks = blocksOf(seed, R, 2 + (n >> 1), seats, { min: 1.6, max: 2.6, mid: 2.4, pillar: .75, far: 3 }).slice(0, 4 + n).map(w => ({ ...w, y: .9 })), r = rng(mix(seed, 9721)), pics = [];
    for (let i = 0; i < 300 && pics.length < 3 + n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 1.5), x = Math.cos(a) * d, z = Math.sin(a) * d; if (seats.every(([X, Z]) => Math.hypot(X - x, Z - z) > 4.6) && blocks.every(w => Math.hypot(w.x - x, w.z - z) > w.s + 1.7) && pics.every(p => Math.hypot(p.x - x, p.z - z) > 5)) pics.push({ x, z, r: .42, pic: true, y: 1.4, c: r.int(3) }); }
    super({ R, v: 7.5, acc: 34, bump: .6, fix: true, moods: ['vite', 'glisse'], walls: [...blocks, ...pics] }); this.pics = pics; this.seed = seed;
  }
  get lim() { return this.now === 'geante' ? 7.4 : LIM; }
  pace(b) { return super.pace(b) * (b.id >= PIC ? .34 : b.glue > this.t ? .32 : b.bu ? Math.max(.42, .86 - b.bu * .085) : 1); }
  press() { }
  /** Le centre de la bulle : devant la bouche. */
  heart(b, q = b.bu) { return { x: b.x + Math.cos(b.dir) * (q * .92 + .35), z: b.z + Math.sin(b.dir) * (q * .92 + .35) }; }
  step(dt) {
    super.step(dt); for (const b of this.l) {
      if (b.id >= PIC) continue; b.bu ??= 0; if (b.glue > this.t) { b.bu = 0; continue; }
      if (b.f && (b.bu || b.cd <= 0)) { b.bu = b.bu ? b.bu + GROW * (this.now === 'geante' ? 1.5 : 1) * dt : FIRST; if (b.bu > this.lim) this.ev.push(['claque', b]); } else if (b.bu) { this.ev.push(['gobe', b, b.bu]); b.bu = 0; b.cd = REST; }
    }
  }
}
const FRESH = () => ({ bu: 0, glue: 0 });

export const grossebulle = solo({
  id: 'grossebulle', name: 'La grosse bulle', secs: SECS, rule: 'Reste appuyé pour gonfler ta bulle, lâche pour gober tout ce qu\'elle touche.',
  how: 'Ta bulle grossit devant toi tant que tu tiens le bouton, et tu avances moins vite. Quand tu lâches, elle avale les bonbons, et même les joueurs : cinq points chacun. À partir de six choses d\'un coup, la bouchée rapporte en plus. Quand deux bulles se touchent, la plus grosse éclate : une petite bulle suffit à crever celle d\'un gourmand, et rapporte trois points. Hérissons et cactus la crèvent aussi, et trop gonflée, elle claque toute seule. Deux moments par partie : la parade des canards, des hérissons partout, des bulles géantes, ou une pluie de bonbons. La fin compte double.',
  art: O(14.500, 9.500, 8.200, 'P') + O(17.300, 6.300, 1.800, 'W') + Q(1.500, 12, 10, 'B', 2.500) + O(6.500, 16, 1.300, 'W') + O(9.500, 16, 1.300, 'W'), demo: reel(() => grossebulle, { n: 4, secs: 9, seed: 29, span: 12.5, from: 7 }),
  server(s, k) {
    const n = s.ids.length, W = new Candy(s.seed, n), items = new Map(), N = 60 + n * 30, piles = [], ducks = new Set(); let no = 0, think = 0, move = 5, t0 = 0;
    const heap = i => { const [x, z] = W.spot(s.rng, 1.4, W.R - 2.5); piles[i] = { x, z, r: 2.6 + s.rng() * 1.9 }; }; for (let i = 0; i < 4 + n; i++) heap(i);
    /** Trois bonbons sur quatre tombent en tas, les autres au hasard. */
    const lay = kind => { let x = 0, z = 0; for (let i = 0; i < 24; i++) { const p = s.rng() < .74 ? s.rng.pick(piles) : null, a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (p ? p.r : W.R - 1); x = (p?.x ?? 0) + Math.cos(a) * d; z = (p?.z ?? 0) + Math.sin(a) * d; if (Math.hypot(x, z) < W.R - .7 && W.open(x, z, .35)) break; } const u = s.rng(), e = [++no, kind ?? (u < .02 ? 3 : u < .18 ? 2 : u < .5 ? 1 : 0), r2(x), r2(z)]; items.set(e[0], { k: e[1], x: e[2], z: e[3] }); return e; };
    const pic = i => { const [x, z] = W.spot(s.rng, 1); const b = W.add(PIC + i, x, z, { r: .55, m: 9, a: s.rng() * TAU }); s.all({ he: [b.id, r2(x), r2(z)] }); }, base = 2 + (n >> 1);
    const pop = (b, by, why) => { if (!b.bu) return; const q = b.bu, h = W.heart(b); b.bu = 0; if (F.save(b)) { b.cd = REST; s.all({ pc: [b.id, null, 0, r2(q), 1] }); return; } b.glue = W.t + GLUE; b.cd = GLUE; s.all({ pc: [b.id, by, by === null ? 0 : F.pay(by, 3, b.id), r2(q), why] }); };
    const F = fair(s, k, W, {
      ev: EV, gifts: ['bulle', 'eclair', 'onde'], first: 8, gap: 10, min: 12,
      start(e) { t0 = s.t(); if (e === 'herissons') for (let i = 0; i < 4; i++) pic(base + i); if (e === 'parade') { for (let i = 0; i < DUCKS; i++) ducks.add(i); } if (e === 'pluie') for (let i = 0; i < 6; i++) s.after(i * 1.4, () => s.all({ it: Array.from({ length: 5 + n * 2 }, () => lay(s.rng() < .08 ? 3 : undefined)), sky: 1 })); s.all({ t0: r2(t0) }); },
      stop(e) { if (e === 'herissons') { const l = [0, 1, 2, 3].map(i => PIC + base + i); for (const i of l) W.b.delete(i); s.all({ hx: l }); } if (e === 'parade') ducks.clear(); },
    });
    return F.judge({
      seat: (_, i) => seat(n, i, W.R * .62), body: FRESH, fresh: FRESH, more: b => b.id >= PIC ? [] : [r2(b.bu), b.glue > W.t ? 1 : 0],
      init() { s.all({ it: Array.from({ length: N }, () => lay()) }); for (let i = 0; i < base; i++) pic(i); },
      ev(e) {
        const [q, b, r] = e; if (q === 'claque') { pop(b, null, 2); return; } if (q !== 'gobe') return; const h = W.heart(b, r), got = [], who = []; let v = 0, m = 0;
        for (const [i, e] of items) if (Math.hypot(e.x - h.x, e.z - h.z) < r + .25) { items.delete(i); got.push(i); v += VAL[e.k]; m++; s.after(1 + s.rng() * 2.4, () => { if (items.size < N) s.all({ it: [lay()] }); }); }
        const dk = []; if (W.now === 'parade') for (const i of [...ducks]) { const [x, z] = march(s.seed, W.R, i, s.t() - t0); if (Math.hypot(x - h.x, z - h.z) < r + .3) { ducks.delete(i); dk.push(i); v += 3; m++; } }
        for (const o of W.l) if (o !== b && o.id < PIC && !(o.safe > W.t) && !(o.glue > W.t) && Math.hypot(o.x - h.x, o.z - h.z) < r + .15) { if (F.save(o)) continue; o.glue = W.t + GLUE; o.bu = 0; o.cd = GLUE; who.push([o.id, F.pay(b.id, 5, o.id)]); }
        v += feast(m); s.all({ go: [b.id, r2(h.x), r2(h.z), r2(r), F.pay(b.id, v), m], g: got, ...(dk.length && { dk }), ...(who.length && { w: who }) });
      },
      tick(t) {
        const l = W.l.filter(b => b.id < PIC), hog = W.l.filter(b => b.id >= PIC);
        for (const b of l) if (b.bu) { const h = W.heart(b); if (W.pics.some(p => Math.hypot(p.x - h.x, p.z - h.z) < b.bu + p.r) || hog.some(p => Math.hypot(p.x - h.x, p.z - h.z) < b.bu + .35)) pop(b, null, 0); }
        // Deux bulles se touchent : la plus grosse éclate, et l'autre marque
        for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (!a.bu || !b.bu) continue; const p = W.heart(a), q = W.heart(b); if (Math.hypot(p.x - q.x, p.z - q.z) > a.bu + b.bu) continue; if (Math.abs(a.bu - b.bu) < .12) { pop(a, null, 3); pop(b, null, 3); } else a.bu > b.bu ? pop(a, b.id, 1) : pop(b, a.id, 1); }
        if (t > move) { move = t + 3; heap(s.rng.int(piles.length)); } if (t > think) { think = t + .4; for (const p of hog) { if (s.rng() < .3) p.a += (s.rng() - .5) * 2; if (Math.hypot(p.x, p.z) > W.R - 2 || !W.clear(p.x, p.z, p.x + Math.cos(p.a) * 1.6, p.z + Math.sin(p.a) * 1.6, .5)) p.a = Math.atan2(-p.z, -p.x) + (s.rng() - .5) * 2; } }
      },
    });
  },
  client: (g, k) => new Gum(g, k),
  bot(b, k) {
    const W = new Candy(b.seed, b.ids.length), E = ear(W, EV, b), items = new Map(), Lv = b.level, r = b.rng; let goal = null, till = 0, stop = 0, puff = 0, t0 = 0;
    const count = (x, z, R) => { let n = 0, X = 0, Z = 0; for (const e of items.values()) { const d = Math.hypot(e.x - x, e.z - z); if (d < R) { const v = VAL[e.k]; n += v; X += e.x * v; Z += e.z * v; } } return [n, n ? X / n : x, n ? Z / n : z]; };
    return pilot(b, k, W, (me, l, t) => {
      W.t = t; if (me.gl) return [me.dir, false]; const foes = l.filter(o => o.id < PIC), hogs = [...W.pics, ...l.filter(o => o.id >= PIC)], bu = me.bu ?? 0, danger = R => { const h = W.heart(me, R); return hogs.some(p => Math.hypot(p.x - h.x, p.z - h.z) < R + .7); };
      // Une grosse bulle tout près : une petite suffit à la crever
      const fat = foes.filter(o => (o.bu ?? 0) > (bu || 1) + .3).map(o => ({ o, h: W.heart(o) })).sort((p, q) => dist(p.h, me) - p.o.bu - dist(q.h, me) + q.o.bu)[0]; if (fat) { const d = dist(fat.h, me) - fat.o.bu; if (bu && d < bu * 1.9 + .6 && r() < .2 + Lv * .7) return [aim(me, fat.h), bu < fat.o.bu - .2]; if (!bu && d < 1.7 && r() < .12 + Lv * .7) return [aim(me, fat.h), true]; if (!bu && d < 3 + Lv * 3 && r() < Lv * .7) return [aim(me, fat.h), false]; }
      if (bu) { const big = Math.min(W.lim - .25 - (1 - Lv) * .3, stop), slim = foes.some(o => !o.gl && dist(o, W.heart(me)) < bu + 1.5 && dist(o, W.heart(me)) > bu - .1), full = foes.some(o => !o.gl && dist(o, W.heart(me)) < bu - .1), [, X, Z] = count(...Object.values(W.heart(me, bu + 1.2)), bu + 1); const go = bu > big || full || r() < .2 + Lv * .8 && danger(bu + .35) || slim && r() < Lv * .5; return [aim(me, { x: X, z: Z }), !go]; }
      const near = foes.filter(o => !o.gl && dist(o, me) < 2.6)[0]; if (near && t > puff && r() < .1 + Lv * .35) { stop = 1.9; puff = t + 1.4; return [aim(me, near, .2), true]; } const gift = E.near(me, 4); if (gift) return [aim(me, gift), false];
      if (W.now === 'parade') { let best = null, top = 14; for (let i = 0; i < DUCKS; i += 3) { const [x, z] = march(b.seed, W.R, i, t - t0 + .6), d = Math.hypot(x - me.x, z - me.z); if (Math.hypot(x, z) < W.R && d < top) { top = d; best = { x, z }; } } if (best && Lv > .3) { if (top < 4 && t > puff) { stop = 2.4 + r() * 1.6; puff = t + .6; return [aim(me, best), true]; } return [aim(me, best), false]; } }
      if (!goal || t > till) { till = t + 1.5; let top = -1e9; goal = null; const pool = [...items.values()]; for (let i = 0; i < 6 + Lv * 14 && pool.length; i++) { const e = pool[Math.floor(r() * pool.length)], [v, X, Z] = count(e.x, e.z, 3.4), q = v - Math.hypot(X - me.x, Z - me.z) * .75 - (hogs.some(p => Math.hypot(p.x - X, p.z - Z) < 3) ? 9 * Lv : 0) + r() * 6 * (1 - Lv); if (q > top) { top = q; goal = { x: X, z: Z }; } } }
      if (goal) { const d = dist(goal, me); if (d < 3.6 && t > puff) { const a = aim(me, goal); if (Math.abs(turn(me.dir, a)) < .7) { stop = clamp(1.8 + r() * 1.4 + Lv * 1.5, 1.6, W.lim); puff = t + .5 + (1 - Lv) * .9; goal = null; return [a, true]; } } return [d < 1 ? me.dir + 2.4 : aim(me, goal), false]; } return [me.dir + .4, false];
    }, { more(o, [bu, gl]) { if (bu === undefined) return; o.bu = bu; o.gl = gl; }, on(d) { E.hear(d); if (d.it) for (const [i, q, x, z] of d.it) items.set(i, { k: q, x, z }); if (d.g) for (const i of d.g) items.delete(i); if (d.he) W.add(...d.he); if (d.hx) for (const i of d.hx) W.b.delete(i); if (d.t0 !== undefined) t0 = d.t0; } });
  },
});

class Gum extends Ring {
  constructor(g, k) { super(g, k, new Candy(g.seed, g.ids.length), true); this.S = new Show(this, EV, k); this.items = new Map(); this.eaten = []; this.gobs = []; this.ducks = new Set(); this.t0 = 0; this.land = sac(g.seed, LANDS, 1, 84)[0]; this.th.hint = ''; }
  body(id) { return id >= PIC ? { r: .55, m: 9 } : FRESH(); }
  born(b) { this.S.born(b); Object.assign(b, FRESH()); }
  more(b, [bu, gl]) { if (bu === undefined) return; const me = b.id === this.g.id; b.gl = gl; if (gl) { b.bu = 0; if (!(b.glue > this.W.t)) b.glue = this.W.t + .15; } else if (bu && b.bu && !me) b.bu = lerp(b.bu, bu, .4); else if (!me) b.bu = bu; else if (bu && b.bu) b.bu = lerp(b.bu, bu, .15); }
  echo() { return [{ it: [...this.items].map(([i, e]) => [i, e.k, e.x, e.z]) }, ...this.W.l.filter(b => b.id >= PIC).map(b => ({ he: [b.id, b.x, b.z] }))]; }
  ev(e) { const { g } = this, [k, b, r] = e, me = b.id === g.id; if (k === 'gobe') { b.shot = { t: performance.now(), r }; g.sfx('pop', { vol: me ? .8 : .15, rate: 1.5 - r * .15 }); if (me) { g.buzz('click'); this.did = true; } } else if (k === 'claque') b.bu = this.W.lim; }
  hear(d, now) {
    const { g, W } = this, H = g.area.y + g.area.h * .34; this.S.hear(d, now); if (d.t0 !== undefined) { this.t0 = d.t0; if (W.now === 'parade') for (let i = 0; i < DUCKS; i++) this.ducks.add(i); }
    if (d.it) for (const [i, k, x, z] of d.it) this.items.set(i, { k, x, z, t: now + (d.sky ? Math.random() * 300 : 0), sky: d.sky }); if (d.he) W.add(d.he[0], d.he[1], d.he[2], { r: .55, m: 9 }); if (d.hx) for (const i of d.hx) { const b = W.b.get(i); if (b) this.boom(b.x, .4, b.z, [.5, .4, .32], 8, 4, .2); W.b.delete(i); }
    if (d.go) {
      const [id, x, z, r, v, m] = d.go, b = W.b.get(id), me = id === g.id; this.gobs.push({ x, z, r, id, t: now }); for (const i of d.g) { const e = this.items.get(i); this.items.delete(i); if (e && b) this.eaten.push({ ...e, id, cx: x, cz: z, t: now + Math.random() * 90 }); } for (const i of d.dk ?? []) { this.ducks.delete(i); const [X, Z] = march(g.seed, W.R, i, g.t() - this.t0); this.eaten.push({ k: 9, x: X, z: Z, id, cx: x, cz: z, t: now + i * 12 }); }
      if (me) { if (v) { const p = this.sc.vp ? this.sc.spot(x, 1.6, z) : { x: g.W / 2, y: H }; g.gain(v, p.x, clamp(p.y, H * .6, g.H - 120), { size: clamp(22 + v * 1.3, 24, 60) }); chord(1, clamp(1 + (m >> 1), 1, 8), .8); if (m > 5) { g.buzz('heavy'); this.S.pop(m > 14 ? `Énorme : ${m} d'un coup` : `${m} d'un coup`, COL[4], 20 + Math.min(7, m >> 1)); if (m > 9) g.fx.shake(8); } } else g.sfx('tap', { vol: .5, rate: .7 }); }
      for (const [o, p] of d.w ?? []) { const e = W.b.get(o); if (e) { e.glue = W.t + GLUE; e.bu = 0; } if (o === g.id) { g.sfx('crash', { vol: .7, rate: .8 }); g.buzz('fall'); g.fx.shake(12); this.S.pop(`${g.name(id)} t'englue`, g.color(id), 24); } else if (me) { g.gain(p, g.W / 2, H, { size: 44 }); chord(4, 6, .9); this.S.pop(`${g.name(o)} est englué`, g.color(o), 24); } }
    }
    if (d.pc) { const [id, by, v, r, why] = d.pc, b = W.b.get(id), me = id === g.id; if (b) { const h = W.heart(b, r); b.bu = 0; if (why !== 1 || by !== null) b.glue = W.t + GLUE; this.gobs.push({ x: h.x, z: h.z, r, id, t: now, bad: true }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; this.boom(h.x + Math.cos(a) * r * .8, .7, h.z + Math.sin(a) * r * .8, GUM, 1, 5, .34); } } g.sfx('boom', { vol: me || by === g.id ? .7 : .25, rate: 1.7 }); if (me) { g.buzz('fall'); g.fx.shake(11); this.S.pop(by !== null ? `${g.name(by)} te la crève` : why === 2 ? 'Trop gonflée' : why === 3 ? 'Les deux éclatent' : why === 1 ? 'Sauvé par la bulle' : 'Ça pique', by !== null ? g.color(by) : COL[1], 25); } else if (by === g.id) { g.gain(v, g.W / 2, H, { size: 42 }); chord(3, 5, .9); g.buzz('heavy'); this.S.pop(`Crevée ! ${g.name(id)} en a partout`, g.color(id), 22); } }
  }
  sweet(k, x, y, z, s, i) {
    const { sc } = this, c = k === 9 ? null : rgb(COL[[1, 5, 3, 7, 6, 2][i % 6]]); if (k === 9) { const Y = rgb(COL[3]), a = i; const put = craft(sc, x, y, z, a, s); put('ball', 0, 0, 0, 1, .66, .8, Y, { b: 0 }); put('ball', .3, .44, 0, .56, .56, .56, Y, { b: 0 }); put('box', .62, .6, 0, .26, .1, .3, rgb(COL[7]), { b: .03 }); for (const e of [-1, 1]) put('ball', .5, .74, e * .17, .1, .13, .1, INK, { b: 0 }); return; }
    if (k === 0) { const put = craft(sc, x, y, z, i * 2.4, s); put('ball', 0, 0, 0, .46, .4, .46, c, { b: 0 }); for (const e of [-1, 1]) put('box', 0, .1, e * .32, .2, .2, .2, tint(c, .35), { b: .05 }); }
    else if (k === 1) { const put = craft(sc, x, y, z, i * 2.4, s); put('box', 0, 0, 0, .52, .24, .4, c, { b: .1 }); put('box', 0, .16, 0, .54, .1, .16, WHITE, { b: .03 }); }
    else if (k === 2) { sc.put('cyl', x, y, z, .1 * s, .7 * s, .1 * s, WHITE, { b: .02 }); sc.put('ball', x, y + .46 * s, z, .74 * s, .74 * s, .74 * s, c, { b: 0 }); sc.put('ball', x + .1 * s, y + .76 * s, z + .16 * s, .34 * s, .34 * s, .34 * s, tint(c, .5), { b: 0 }); }
    else { const u = performance.now() / 500 + i; sc.put('cyl', x, y + .1, z, 1.05 * s, .4 * s, 1.05 * s, rgb('#F2C230'), { b: .12, pat: 5 }); sc.put('cyl', x, y + .1 + .4 * s, z, .7 * s, .12 * s, .7 * s, WHITE, { b: .04 }); sc.put('ball', x + Math.cos(u) * .1, y + .62 * s, z, .34 * s, .34 * s, .34 * s, rgb(COL[1]), { b: 0 }); }
  }
  hog(b, now) { const { sc } = this, t = now / 1000, c = rgb('#6B5242'), put = craft(sc, b.x, 0, b.z, Math.atan2(b.vz, b.vx), 1.3); put('ball', .34, .05, 0, .66, .5, .56, rgb('#D9B48F'), { b: 0 }); put('ball', .68, .2, 0, .16, .16, .16, INK, { b: 0 }); for (const e of [-1, 1]) put('ball', .5, .36, e * .16, .1, .12, .1, INK, { b: 0 }); put('ball', -.08, .02, 0, 1, .8, .9, c, { b: 0 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .1 + (i % 3) * .17; put('cone', -.12 + Math.cos(a) * q, .62 - q * .5, Math.sin(a) * q * 1.1, .17, .36 + Math.sin(t * 5 + i) * .03, .17, i % 2 ? tint(c, -.3) : tint(c, .25), { b: 0 }); } }
  /** Le chewing-gum : un cercle net au sol, dessous la coupole en trame, et deux reflets. */
  gum(x, z, r, col, warn, now) { const { sc } = this, c = tint(col, T.dark ? .1 : .28), n = Math.max(12, Math.round(r * 9)), w = warn ? 1 + Math.sin(now / 22) * .035 : 1, q = r * w; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; sc.put('box', x + Math.cos(a) * q, .02, z + Math.sin(a) * q, .16, .16, TAU * q / n * 1.02, warn && now % 160 < 80 ? WHITE : col, { yaw: -a, b: .05, pat: 5 }); } const h = Math.min(q * 1.5, 1.4 + q * .75); sc.put('ball', x, .02 - h * .12, z, q * 1.96, h, q * 1.96, c, { b: 0, a: .5, pat: 5 }); sc.put('ball', x - q * .36, h * .66, z - q * .2, q * .3, q * .2, q * .3, WHITE, { b: 0, pat: 5 }); sc.put('ball', x - q * .1, h * .8, z - q * .3, q * .12, q * .1, q * .12, WHITE, { b: 0, pat: 5 }); }
  draw(c, dt, t) {
    const { sc, W, g, land } = this, now = performance.now(), D = T.dark ? 1 : 0; if (this.pilot) pilote(this, grossebulle); this.run(dt, t); const w = this.view, mine = w.bu ?? 0; this.shoot(w.x + Math.cos(w.dir) * mine * .4, w.z + Math.sin(w.dir) * mine * .4, 13 + mine * 1.05, dt); sc.ground.a = rgb(land[D]); sc.ground.b = rgb(land[2 + D]); const base = tint(rgb(COL[land[4]]), D ? -.2 : .12); fence(sc, this.R, (a, i) => [i % 2 ? base : WHITE, .55]);
    for (const e of W.walls) { if (!this.seen(e.x, e.z, 3)) continue; if (e.pic) { const G = rgb(D ? '#6E9023' : '#8DB52B'), d = tint(G, -.25); sc.put('cyl', e.x, 0, e.z, 1.25, .1, 1.25, tint(rgb('#C08A55'), D ? -.25 : 0), { b: .04 }); sc.put('cyl', e.x, .05, e.z, .72, 1.5, .72, G, { b: .3 }); for (const q of [-1, 1]) { sc.put('box', e.x + q * .5, .62 + q * .12, e.z, .5, .26, .28, G, { b: .1 }); sc.put('box', e.x + q * .68, .66 + q * .12, e.z, .28, .6, .28, G, { b: .1 }); } for (let i = 0; i < 6; i++) { const a = i * 1.9 + .5; sc.put('cone', e.x + Math.cos(a) * .36, .3 + i * .19, e.z + Math.sin(a) * .36, .1, .2, .1, WHITE, { b: 0 }); } sc.put('ball', e.x, 1.5, e.z, .34, .24, .34, rgb(COL[[4, 1, 3][e.c]]), { b: 0 }); } else if (e.r) { const q = tint(rgb(COL[e.c]), D ? -.15 : .1); sc.put('cyl', e.x, 0, e.z, e.r * 2, .9, e.r * 2, q, { b: .12 }); sc.put('cyl', e.x, .3, e.z, e.r * 2.04, .24, e.r * 2.04, WHITE, { b: .03 }); sc.put('ball', e.x, .5, e.z, e.r * 1.7, .8, e.r * 1.7, tint(q, .3), { b: 0 }); } else { const q = tint(rgb(COL[e.c]), D ? -.15 : .1); sc.put('box', e.x, 0, e.z, e.w, .8, e.h, q, { b: .2 }); sc.put('box', e.x, .74, e.z, e.w * .7, .14, e.h * .7, WHITE, { b: .06 }); } }
    this.S.floor(sc); for (const [i, e] of this.items) { const u = (now - e.t) / 280; if (u < 0 || !this.seen(e.x, e.z, .5)) continue; const q = Math.min(1, u); this.sweet(e.k, e.x, e.sky ? (1 - q) * 6 : Math.sin(q * Math.PI) * .6, e.z, (e.sky ? 1 : q) * 1.2, i); }
    if (W.now === 'parade' && this.ducks.size) for (const i of this.ducks) { const u = t - this.t0, [x, z] = march(g.seed, W.R, i, u), [X, Z] = march(g.seed, W.R, i, u + .1); if (Math.hypot(x, z) < W.R + 2 && this.seen(x, z, 1)) this.sweet(9, x, Math.abs(Math.sin(now / 110 + i)) * .16, z, 1.15, Math.atan2(Z - z, X - x)); }
    this.eaten = this.eaten.filter(e => { const b = W.b.get(e.id), u = (now - e.t) / 300; if (!b || u >= 1) return false; if (u < 0) { this.sweet(e.k, e.x, .1, e.z, 1.2, 1); return true; } const q = u * u; this.sweet(e.k, lerp(e.x, b.x, q), Math.sin(u * Math.PI) * 1.4 + q * .6, lerp(e.z, b.z, q), 1.2 * (1 - q * .6), 3 + e.k); return true; });
    if (this.eaten.length > 70) this.eaten.splice(0, this.eaten.length - 70); this.gobs = this.gobs.slice(-6).filter(e => { const u = (now - e.t) / 260; if (u >= 1) return false; const n = 22, q = e.bad ? e.r * (1 + u * .5) : e.r * (1 - u * u), col = e.bad ? GUM : this.col(e.id); for (let i = 0; i < n; i++) { const a = i / n * TAU; sc.put('box', e.x + Math.cos(a) * q, .1 + (e.bad ? u * .8 : 0), e.z + Math.sin(a) * q, .2, .3 * (1 - u) + .05, TAU * q / n * .8, col, { yaw: -a, b: .05, pat: 5 }); } return true; });
    for (const b of W.l) { if (!this.seen(b.x, b.z, 5)) continue; if (b.id >= PIC) { this.hog(b, now); continue; } const col = this.col(b.id), dim = this.dim(b), stuck = b.glue > W.t, y = 0; this.S.worn(sc, b, 2.6); hero(sc, b.x, y, b.z, stuck ? b.dir + Math.sin(now / 70) * .25 : b.dir, col, { s: 1.16, run: Math.hypot(b.vx, b.vz) / 7, t: W.t + b.id, dim, squash: stuck ? .7 : b.bu ? -.12 - Math.min(.2, b.bu * .03) : 0 }); if (b.bu) { const h = W.heart(b), put = craft(sc, b.x, 0, b.z, b.dir, 1.16); put('ball', .58, .22, 0, .3, .26, .34, GUM, { b: 0 }); this.gum(h.x, h.z, b.bu, col, b.bu > W.lim - .9, now); } if (stuck) { const put = craft(sc, b.x, 0, b.z, b.dir, 1.16); put('ball', .34, .22, .05, .72, .62, 1.12, GUM, { b: 0 }); put('ball', .2, .62, -.3, .5, .4, .5, tint(GUM, .2), { b: 0 }); for (let i = 0; i < 3; i++) put('box', -.3 + i * .3, 0, .4 - i * .4, .16, .06, .5, GUM, { b: .02 }); } this.name(b.id, b.x, 2.05, b.z); }
    this.shards(dt); this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; c.fillStyle = T.sub; for (const e of W.pics) { c.beginPath(); c.arc(x + e.x * q, y + e.z * q, 1.6, 0, 7); c.fill(); } if (W.now === 'parade') { c.fillStyle = COL[3]; for (const i of this.ducks) { const [X, Z] = march(g.seed, W.R, i, t - this.t0); if (Math.hypot(X, Z) < W.R) { c.beginPath(); c.arc(x + X * q, y + Z * q, 2, 0, 7); c.fill(); } } } this.S.dots(c, x, y, r); }); if (this.demo) return; this.S.top(c, t); const me = this.me; bouton(c, this, c => { c.beginPath(); c.arc(-3, 3, 12, 0, 7); c.fill(); c.fillStyle = c.fillStyle === '#16181d' && this.th.fast ? '#E4AF33' : T.panel; c.beginPath(); c.arc(-7, -2, 3, 0, 7); c.fill(); c.fillStyle = this.th.fast ? '#16181D' : T.ink; c.beginPath(); c.arc(12, -11, 5, 0, 7); c.fill(); }, me && me.cd <= 0 && !(me.glue > W.t) ? 1 : 0);
    if (!me?.on || !g.live()) return; if (mine > W.lim - .9 && now - (this.rang ?? 0) > 170) { this.rang = now; g.sfx('tick', { vol: .5, rate: 1.4 }); g.buzz('tick'); }
    // Ce que ma bulle avalerait si je lâchais maintenant
    if (mine) { const h = W.heart(me); let v = 0; for (const e of this.items.values()) if (Math.hypot(e.x - h.x, e.z - h.z) < mine + .25) v++; if (W.now === 'parade') for (const i of this.ducks) { const [X, Z] = march(g.seed, W.R, i, t - this.t0); if (Math.hypot(X - h.x, Z - h.z) < mine + .3) v++; } if (v) { const p = sc.spot(h.x, Math.min(mine * 1.3, 2.4), h.z); say(c, String(v), p.x, p.y, 22 + Math.min(16, v)); } }
    if (!this.moved && this.th.a !== null) this.moved = true; if (!this.moved) geste(c, g, 'Glisse ton pouce pour bouger', t); else if (!this.did) geste(c, g, mine ? 'Lâche pour gober' : 'Reste appuyé sur le rond pour gonfler', t);
  }
}
