// Les pigeons : on picore des miettes, on vise les passants, et on vise surtout les autres pigeons.
import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, o as O, l as L, p as P } from '../core/art.js';
import { Ring, pilot, reel, craft, aim, dist, seat, tint, TAU, T, COL, text, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, edge } from './cogne.js';
import { Fast, fair, ear, Show } from './tumulte.js';

const r2 = v => Math.round(v * 100) / 100, FALL = .5, LEAD = .3, HIT = 1.05, FULL = 6, DIRTY = 7, SKY = 2.7, GUT = 5, WHITE = [.97, .97, .95], INK = [.1, .105, .13], SKIN = rgb('#E8B48C'), BEAK = rgb(COL[7]);
const EVENTS = { mariage: ['Le mariage', 4, 19], frites: ['Frites pour tous', 3, 9], statue: ['La statue du maire', 6, 13], classe: ['Sortie d\'école', 5, 17] };
/** Quatre endroits. Les abris protègent ceux qui passent dessous. */
const MAPS = ['place', 'plage', 'marche', 'parc'], placeOf = seed => sac(seed, MAPS, 1, 78)[0];
/** Qui passe : points et allure. Le monsieur en blanc vaut cinq. */
const WALK = [{ p: 1, v: 1.5 }, { p: 3, v: 3.6 }, { p: 5, v: 1.9 }];
/** Le monde d'en bas, le même partout puisqu'il vient de la graine. */
const town = (seed, n) => {
  const R = 13 + n * 1.15, r = rng(mix(seed, 9650)), map = placeOf(seed), roofs = [], NR = { place: 5, plage: 9, marche: 7, parc: 11 }[map];
  for (let i = 0; i < 200 && roofs.length < NR; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 2.5), x = Math.cos(a) * d, z = Math.sin(a) * d, q = map === 'parc' ? r.range(1.2, 1.7) : 1.5; if (d < 4 || roofs.some(e => Math.hypot(e.x - x, e.z - z) < e.r + q + 1.6)) continue; roofs.push({ x: r2(x), z: r2(z), r: q, c: [1, 2, 3, 5, 6, 7][i % 6] }); }
  const N = 11 + n * 3, folk = Array.from({ length: N }, (_, i) => { const kind = i === 0 ? 2 : i % 5 === 1 ? 1 : 0, l = [], v = WALK[kind].v * r.range(.85, 1.15); let sum = 0; for (let j = 0; j < 7; j++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 1.6); l.push([Math.cos(a) * d, Math.sin(a) * d]); } const legs = l.map((p, j) => { const q = l[(j + 1) % 7], d = Math.hypot(q[0] - p[0], q[1] - p[1]); sum += d; return d; }); return { i, kind, v, l, legs, sum, at: r() * sum, hue: r.int(5) }; });
  const way = r() * TAU; return { R, map, roofs, folk, way };
};
/** Où en est ce passant à l'instant t : [x, z, cap]. */
const walk = (w, t) => { let d = ((w.at + t * w.v) % w.sum + w.sum) % w.sum, j = 0; while (d > w.legs[j]) d -= w.legs[j++]; const p = w.l[j], q = w.l[(j + 1) % 7], u = d / (w.legs[j] || 1), x = lerp(p[0], q[0], u), z = lerp(p[1], q[1], u), m = Math.hypot(x, z) || 1, k = m < 1.8 ? 1.8 / m : 1; return [x * k, z * k, Math.atan2(q[1] - p[1], q[0] - p[0])]; }; // on contourne la statue
/** Le cortège et la classe : ils traversent la place en file. e : 'mariage' ou 'classe', t0 : leur départ. */
const FILE = { mariage: { n: 12, v: 2.5, gap: 1.35 }, classe: { n: 14, v: 2.9, gap: 1.15 } };
const queue = (M, e, j, u) => { const f = FILE[e], row = e === 'mariage' ? j < 2 ? 0 : 1 + (j >> 1) : j, side = e === 'mariage' ? (j % 2 ? .62 : -.62) : Math.sin(j * .55 + u * 2) * 1.1, d = -M.R - 1 + u * f.v - row * f.gap, c = Math.cos(M.way), s = Math.sin(M.way); return [c * d - s * side, s * d + c * side, M.way, Math.abs(d) < M.R + .5]; };
const priceOf = (e, j) => e === 'mariage' ? j === 0 ? 10 : j === 1 ? 6 : 2 : 2;

class Flock extends Fast {
  constructor(M) { super({ R: M.R, v: 7.4, acc: 30, bump: .55, auto: true, fix: true, moods: ['vite', 'glisse'] }); this.M = M; }
  pace(b) { return super.pace(b) * (b.wet > this.t ? .5 : 1); }
  press(b) { b.cd = b.gut > this.t ? .13 : .42; this.ev.push(['drop', b]); }
}
const FRESH = () => ({ n: 3, k: 0, gut: 0, wet: 0, r: .75 });

export const pigeons = solo({
  id: 'pigeons', name: 'Les pigeons', secs: 90, rule: 'Picore des miettes, vole au-dessus des passants, et lâche tout.',
  how: 'Le rond au sol montre où ça tombe : un passant vaut un point, un enfant en trottinette trois, le monsieur en blanc cinq. Réussis plusieurs coups de suite et les points doublent, puis triplent ; un coup dans le vide remet à un. Lâche juste au-dessus d\'un autre pigeon : tu lui prends trois points et il vole mal un moment. Parasols, arbres et étals protègent ceux qui sont dessous, et un cornet de frites ne te laisse plus t\'arrêter. Deux moments sont annoncés : un mariage, une sortie d\'école, la statue du maire, ou des frites pour tous. À la fin, tout compte double.',
  art: O(11, 13, 6.5, 'G') + O(17, 7, 3.4, 'G') + P('M20 6L23.500 7.500L20 8.800Z', 'O') + O(17.800, 6.300, 1.1, 'W') + L('M5 13L1.500 17', 'G', 3) + O(10, 21.500, 1.700, 'W') + L('M9 19V20', 'O', 1.500), demo: reel(() => pigeons, { n: 4, secs: 8, seed: 5, span: 11, from: 5 }),
  server(s, k) {
    const n = s.ids.length, M = town(s.seed, n), W = new Flock(M), F = [], food = new Map(), dirt = new Map(), NF = 9 + n * 3; let fid = 0, no = 0, start = 0;
    const lay = () => { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1.4), e = [++fid, r2(Math.cos(a) * d), r2(Math.sin(a) * d), s.rng() < .09 ? 1 : 0]; food.set(e[0], { x: e[1], z: e[2], k: e[3] }); return e; };
    const pot = fair(s, k, W, { ev: EVENTS, gifts: ['bulle', 'eclair', 'onde'], gap: 11, min: 12, start(e) { start = s.t(); for (const q of [...dirt.keys()]) if (typeof q === 'string') dirt.delete(q); if (e === 'frites') for (const b of W.l) b.gut = W.t + 9; } });
    return pot.judge({
      seat: (_, i) => seat(n, i, W.R * .6), body: FRESH, fresh: b => ({ ...FRESH(), n: b.n ?? 3 }), more: b => [b.n, b.k, b.gut > W.t ? 1 : 0, b.wet > W.t ? 1 : 0],
      init() { s.all({ fo: Array.from({ length: NF }, lay) }); },
      ev(e) {
        if (e[0] !== 'drop') return; const b = e[1], free = b.gut > W.t; if (!free && b.n < 1) return; if (!free) b.n--;
        // Un pigeon juste dessous prend tout
        const o = W.l.filter(o => o !== b && o.id < 90 && o.safe < W.t && !(o.wet > W.t) && dist(o, b) < 1.65).sort((x, y) => dist(x, b) - dist(y, b))[0];
        if (o) { if (pot.save(o)) return; const p = Math.min(3, Math.max(0, s.score[o.id] ?? 0)); if (p) s.add(o.id, -p); const v = pot.pay(b.id, Math.max(1, p), o.id); o.wet = W.t + 2.4; o.safe = W.t + 4; o.k = 0; s.all({ pp: [b.id, o.id, v, p] }); return; }
        const x = b.x + b.vx * LEAD, z = b.z + b.vz * LEAD, at = s.t() + FALL; F.push({ w: b.id, x, z, at, free, big: pot.behind(b.id) ? 1.45 : 1 }); s.all({ dr: [++no, b.id, r2(x), r2(z), r2(at)] });
      },
      tick(t) {
        for (let i = F.length; i--;) {
          const f = F[i]; if (t < f.at) continue; F.splice(i, 1); const b = W.b.get(f.w), far = HIT * f.big; if (!b || !s.alive().includes(f.w)) continue; let q = null, top = far, pts = 0;
          if (M.roofs.some(e => Math.hypot(e.x - f.x, e.z - f.z) < e.r)) { if (!f.free) b.k = 0; s.all({ la: [f.w, r2(f.x), r2(f.z), 2, 0, 0] }); continue; }
          if (W.now === 'statue' && Math.hypot(f.x, f.z) < 1.9) { q = 'st'; pts = 3; } else {
            for (const w of M.folk) { if (dirt.get(w.i) > t) continue; const [x, z] = walk(w, t), d = Math.hypot(x - f.x, z - f.z); if (d < top) { top = d; q = w.i; pts = WALK[w.kind].p; } }
            if (FILE[W.now]) for (let j = 0; j < FILE[W.now].n; j++) { const key = 'q' + j; if (dirt.has(key)) continue; const [x, z] = queue(M, W.now, j, t - start), d = Math.hypot(x - f.x, z - f.z); if (d < top) { top = d; q = key; pts = priceOf(W.now, j); } }
          }
          if (q === null) { if (!f.free) b.k = 0; s.all({ la: [f.w, r2(f.x), r2(f.z), 0, 0, 0] }); continue; } if (q !== 'st') dirt.set(q, typeof q === 'string' ? 1e9 : t + DIRTY); b.k = Math.min(3, b.k + 1); s.all({ la: [f.w, r2(f.x), r2(f.z), 1, pot.pay(f.w, pts * b.k), b.k, q] });
        }
        const eat = [], neu = []; for (const b of W.l) { if (b.n >= FULL && b.gut > W.t) continue; for (const [i, e] of food) if (Math.hypot(e.x - b.x, e.z - b.z) < 1.05) { if (e.k) b.gut = W.t + GUT; else if (b.n >= FULL) continue; else b.n++; food.delete(i); eat.push(i, b.id); s.after(1.2 + s.rng() * 1.5, () => s.all({ fo: [lay()] })); } } if (eat.length) s.all({ ea: eat });
      },
    });
  },
  client: (g, k) => new Roost(g, k),
  bot(b, k) {
    const M = town(b.seed, b.ids.length), W = new Flock(M), E = ear(W, EVENTS, b), food = new Map(), dirt = new Map(); let start = 0, hold = 0, goal = null, till = 0;
    return pilot(b, k, W, (me, l, t) => {
      const free = me.gu, X = me.x + me.vx * LEAD, Z = me.z + me.vz * LEAD, near = l.filter(o => !o.wt && dist(o, me) < 1.4)[0]; if (near && (me.n > 0 || free) && t > hold && b.rng() < .1 + b.level * .45) { hold = t + .8; return [aim(me, near), 1]; }
      const list = []; if (W.now === 'statue') list.push([0, 0, 3]); if (FILE[W.now]) for (let j = 0; j < FILE[W.now].n; j++) if (!dirt.has('q' + j)) { const e = queue(M, W.now, j, t - start + FALL); if (e[3]) list.push([e[0], e[1], priceOf(W.now, j)]); } for (const w of M.folk) if (!(dirt.get(w.i) > t)) { const [x, z] = walk(w, t + FALL); if (!M.roofs.some(e => Math.hypot(e.x - x, e.z - z) < e.r)) list.push([x, z, WALK[w.kind].p]); }
      const under = list.some(e => Math.hypot(e[0] - X, e[1] - Z) < HIT * lerp(1.3, .92, b.level)), fire = (free && b.rng() < .8) || under && me.n > 0 && t > hold && b.rng() < .35 + b.level * .6; if (fire && !free) hold = t + .3;
      const gift = E.near(me, 6); if (gift) return [aim(me, gift), fire ? 1 : 0]; if (me.n < (goal === 'eat' ? 5 : 2) && !free) { goal = 'eat'; let best = null, top = 1e9; for (const e of food.values()) { const d = Math.hypot(e.x - me.x, e.z - me.z) - e.k * 6; if (d < top) { top = d; best = e; } } if (best) return [aim(me, best), fire ? 1 : 0]; }
      if (t > till || goal === 'eat' || !goal) { till = t + .5; let top = -1e9; goal = null; for (const e of list) { const d = Math.hypot(e[0] - X, e[1] - Z), v = e[2] * 1.3 - d * (.45 + b.level * .25) + b.rng() * (2.4 - b.level * 2.2); if (v > top) { top = v; goal = e; } } } return goal && goal !== 'eat' ? [Math.atan2(goal[1] - Z, goal[0] - X), fire ? 1 : 0] : [me.dir + .4, 0];
    }, { more(o, [n, , gu, wt]) { o.n = n; o.gu = gu; o.wt = wt; }, on(d) { E.hear(d); if (d.en?.[1]) { start = E.plan[d.en[0]][1]; for (const q of [...dirt.keys()]) if (typeof q === 'string') dirt.delete(q); } if (d.fo) for (const [i, x, z, q] of d.fo) food.set(i, { x, z, k: q }); if (d.ea) for (let i = 0; i < d.ea.length; i += 2) food.delete(d.ea[i]); if (d.la?.[6] !== undefined && d.la[6] !== 'st') dirt.set(d.la[6], b.t() + DIRTY); } });
  },
});

const COAT = ['#5B6B86', '#8A6A55', '#4F7F86', '#7B6A92', '#6B7280'];
class Roost extends Ring {
  constructor(g, k) { const M = town(g.seed, g.ids.length); super(g, k, new Flock(M), true); this.M = M; this.S = new Show(this, EVENTS, k); this.th.icon = 'bomb'; this.food = new Map(); this.dirt = new Map(); this.rain = []; this.marks = []; this.start = 0; }
  body() { return FRESH(); } born(b) { this.S.born(b); b.k = 0; b.gut = b.wet = 0; }
  more(b, [n, k, gu, wt]) { b.n = n; b.k = k; b.gut = gu ? this.W.t + .3 : 0; b.wet = wt ? this.W.t + .3 : 0; }
  moment(k, on) { if (on) { this.start = this.S.plan.find(e => e[0] === k)[1]; for (const q of [...this.dirt.keys()]) if (typeof q === 'string') this.dirt.delete(q); if (k === 'mariage') { this.g.sfx('cloche5', { vol: .6 }); setTimeout(() => this.g.live() && this.g.sfx('cloche4', { vol: .6 }), 320); } } }
  onView(x, z) { return !!this.sc.vp && this.seen(x, z); }
  hear(d, now) {
    const { g, W } = this, H = g.area.y + g.area.h * .34; this.S.hear(d, now); if (d.fo) for (const [i, x, z, k] of d.fo) this.food.set(i, { x, z, k, t: now });
    if (d.ea) for (let i = 0; i < d.ea.length; i += 2) { const e = this.food.get(d.ea[i]); this.food.delete(d.ea[i]); if (d.ea[i + 1] !== g.id || !e) continue; if (e.k) { chord(2, 5, .8); g.buzz('heavy'); this.S.pop('Trop de frites', COL[3], 28); } else { g.sfx('tick', { vol: .5, rate: 1.4 }); g.buzz('tick'); } }
    if (d.dr) { const [, id, x, z, at] = d.dr, b = W.b.get(id); this.rain.push({ id, x, z, at, x0: b?.x ?? x, z0: b?.z ?? z }); if (b) b.poo = now; g.sfx('pop', { vol: id === g.id ? .55 : .12, rate: 1.5 + Math.random() * .3 }); if (id === g.id) g.buzz('tick'); }
    if (d.la) {
      const [id, x, z, how, p, k, q] = d.la, mine = id === g.id; this.marks.push({ x, z, id, y: how === 2 ? 1.75 : 0, s: .8 + Math.random() * .5, t: now, a: Math.random() * TAU }); if (this.marks.length > 48) this.marks.shift(); if (this.onView(x, z)) this.boom(x, .3, z, WHITE, how ? 9 : 5, 4, .17); if (q !== undefined && q !== 'st') this.dirt.set(q, { id, till: typeof q === 'string' ? 1e9 : g.t() + DIRTY, t: now });
      if (how === 1) { if (mine) { const e = this.sc.vp ? this.sc.spot(x, 1.6, z) : { x: g.W / 2, y: H }; g.gain(p, e.x, e.y, { size: 22 + Math.min(26, p * 2) }); g.sfx('splash', { vol: .7, rate: 1.5 }); chord(k, 2 + k, .7); g.buzz(p > 4 ? 'heavy' : 'click'); if (k > 1) g.fx.text(g.W / 2 + (g.land ? 120 : 0), g.area.y + g.area.h * .22, 'x' + k, { size: 22 + k * 7, color: COL[k > 2 ? 7 : 5], dur: .6 }); } else if (this.onView(x, z)) g.sfx('splash', { vol: .15, rate: 1.6 }); } else if (mine) g.sfx('splash', { vol: .3, rate: 1.1 });
    }
    if (d.pp) { const [a, b, v, p] = d.pp, o = W.b.get(b); if (o) { o.wet = W.t + 2.4; o.hitAt = now; this.boom(o.x, SKY, o.z, WHITE, 16, 6, .24); } if (a === g.id) { g.gain(v, g.W / 2, H, { size: 42 }); g.sfx('steal'); g.buzz('heavy'); chord(3, 6, .8); this.S.pop(`En plein sur ${g.name(b)}`, g.color(b), 22); } else if (b === g.id) { g.sfx('splash', { vol: 1, rate: .8 }); g.buzz('fall'); g.fx.shake(12); this.S.pop(p ? `${g.name(a)} t'a eu, ${p} point${p > 1 ? 's' : ''}` : `${g.name(a)} t'a eu`, g.color(a), 24); } else g.sfx('splash', { vol: .2 }); }
  }
  ev(e) { if (e[0] === 'drop' && e[1].id === this.g.id && !(e[1].gut > this.W.t) && e[1].n < 1) { this.g.sfx('tap', { vol: .4, rate: .7 }); this.dry = performance.now(); } }
  /** Un pigeon : un ballon à plumes, la tête qui pointe, les ailes qui battent. */
  bird(b, now) {
    const { sc } = this, col = this.col(b.id), a = this.dim(b), o = { b: 0, a }, wet = b.wet > this.W.t, sick = b.gut > this.W.t, v = Math.hypot(b.vx, b.vz), beat = Math.sin(now / (sick ? 34 : wet ? 150 : 62) + b.id * 2), wob = wet ? Math.sin(now / 90) * .5 : 0, y = SKY + Math.sin(now / 240 + b.id) * .12 - (wet ? .5 : 0) + (sick ? Math.random() * .08 : 0), s = 1.2 + clamp((b.n ?? 3) / FULL, 0, 1) * .28, put = craft(sc, b.x, y, b.z, b.dir + wob, s), head = .1 + Math.abs(Math.sin(now / 120 + b.id)) * .12 * Math.min(1, v / 4);
    put('ball', 0, 0, 0, 1.15, .8, .84, col, o); put('ball', .1, -.06, 0, .8, .62, .7, tint(col, .3), o); put('box', -.68, .28, 0, .56, .1, .5, tint(col, -.2), { b: .04, a }); put('box', -.88, .3, 0, .22, .08, .66, tint(col, -.34), { b: .03, a });
    put('ball', .4 + head * .6, .26, 0, .56, .44, .56, tint(col, .5), o); put('ball', .52 + head, .42, 0, .54, .54, .5, tint(col, .12), o); put('cone', .84 + head, .56, 0, .22, .16, .2, BEAK, { b: .02, a }); for (const e of [-1, 1]) { put('ball', .64 + head, .66, e * .19, .24, .27, .18, WHITE, o); put('ball', .73 + head, .73, e * .22, .11, .14, .11, INK, o); }
    for (const e of [-1, 1]) { put('box', -.02, .38 + beat * .16, e * .58, .66, .12, .56, tint(col, -.12), { b: .06, a }); put('box', -.1, .38 + beat * .42, e * 1.02, .5, .1, .5, tint(col, -.24), { b: .05, a }); put('box', -.16, .38 + beat * .62, e * 1.36, .32, .08, .28, WHITE, { b: .04, a }); } if (wet) { put('ball', .5 + head, .78, 0, .6, .24, .56, WHITE, o); put('ball', -.1, .62, .1, .7, .22, .6, WHITE, o); }
  }
  /** Un passant. kind : 0 ordinaire, 1 trottinette, 2 en blanc, 'mariee', 'marie', 'invite', 'eleve'. */
  person(x, z, a, kind, hue, t, dirt, now, seed) {
    const { sc } = this, mad = dirt ? clamp((now - dirt.t) / 700, 0, 1) : 1, hop = dirt ? Math.abs(Math.sin(now / 90)) * .3 * (1.4 - mad) : 0, small = kind === 1 || kind === 'eleve', s = small ? .86 : 1.1, roll = kind === 1, st = Math.sin(t * (small ? 13 : 9) + seed) * (roll ? 0 : .16), put = craft(sc, x, hop + (roll ? .18 : 0), z, a + (dirt && mad < 1 ? now / 60 : 0), s), body = kind === 2 ? WHITE : kind === 'mariee' ? WHITE : kind === 'marie' ? INK : kind === 'eleve' ? rgb(COL[2]) : kind === 'invite' ? tint(rgb(COL[[4, 5, 6, 7, 3][hue]]), .15) : kind === 1 ? rgb(COL[7]) : rgb(COAT[hue]), legs = kind === 2 ? WHITE : INK;
    if (roll) { sc.put('box', x, .1, z, 1.1, .08, .3, rgb(COL[8]), { yaw: -a, b: .03 }); put('box', .5, -.04, 0, .08, .86, .08, rgb(COL[8]), { b: .02 }); put('box', .5, .76, 0, .08, .08, .56, INK, { b: .02 }); }
    if (kind === 'mariee') { put('cone', 0, 0, 0, 1.25, 1.3, 1.25, WHITE, { b: .04 }); put('box', -.42, .5, 0, .1, .8, .6, tint(WHITE, -.06), { b: .03 }); } else { for (const e of [-.15, .15]) put('box', e > 0 ? st : -st, 0, e, .2, .34, .2, legs, { b: .04 }); put('box', 0, .28, 0, .42, .62, .6, body, { b: .12 }); }
    const up = dirt && mad < 1; for (const e of [-1, 1]) put('box', up ? 0 : e * st, up ? .8 : .42, e * .4, .17, .42, .17, tint(body, -.12), { b: .05 }); put('ball', 0, .86, 0, .5, .52, .5, dirt ? tint(rgb(COL[1]), .25) : SKIN, { b: 0 });
    if (kind === 2 || kind === 'marie') { put('cyl', 0, 1.24, 0, .72, .08, .72, kind === 2 ? tint(WHITE, -.08) : INK, { b: .02 }); put('cyl', 0, 1.3, 0, .44, .26, .44, kind === 2 ? WHITE : INK, { b: .05 }); } else if (kind === 'eleve') { put('cyl', .06, 1.22, 0, .56, .14, .5, rgb(COL[3]), { b: .04 }); } else if (kind === 1) put('ball', 0, 1.1, 0, .56, .4, .56, rgb(COL[5]), { b: 0 }); else if (kind === 'mariee') { put('ball', -.12, 1.02, 0, .56, .5, .6, WHITE, { b: 0 }); put('ball', .42, .62, 0, .34, .3, .4, rgb(COL[4]), { b: 0 }); } else put('ball', -.07, 1.02, 0, .5, .44, .52, rgb(['#3B2C24', '#8A5A2E', '#C9A24B', '#5A5F6B', '#7A3B2A'][(hue + seed) % 5]), { b: 0 });
    if (dirt) { const c = tint(this.col(dirt.id), .5); put('ball', .02, 1.18, .02, .56, .3, .56, WHITE, { b: 0 }); put('ball', .2, 1.22, .1, .26, .22, .26, c, { b: 0 }); put('box', .24, .7, .1, .1, .34, .16, WHITE, { b: .04 }); }
  }
  scene(t, now) {
    const { sc, M, R } = this, D = T.dark, G = sc.ground, map = M.map; [G.a, G.b] = { place: D ? ['#262A31', '#39404B'] : ['#F1F2F4', '#CBD1D9'], plage: D ? ['#4A4334', '#554D3B'] : ['#F3E3BF', '#E8D3A4'], marche: D ? ['#33302E', '#443F3B'] : ['#EFE7DF', '#D5C8BB'], parc: D ? ['#2F3A20', '#39472A'] : ['#D5E3A9', '#C5D692'] }[map].map(rgb); const rail = rgb({ place: COL[8], plage: COL[5], marche: COL[7], parc: '#8DB52B' }[map]); fence(sc, R, (a, i) => [i % 2 ? rail : tint(rail, .3), .5]);
    const milk = D ? [.62, .64, .67] : WHITE; for (const m of this.marks) { if (!this.seen(m.x, m.z)) continue; const c = tint(this.col(m.id), D ? .1 : .55), s = m.s; sc.put('cyl', m.x, m.y + .015, m.z, s, .035, s, milk, { b: 0, pat: 4 }); sc.put('cyl', m.x + Math.cos(m.a) * s * .5, m.y + .012, m.z + Math.sin(m.a) * s * .5, s * .5, .03, s * .5, milk, { b: 0, pat: 4 }); sc.put('cyl', m.x, m.y + .03, m.z, s * .5, .04, s * .5, c, { b: 0, pat: 4 }); }
    for (const e of M.roofs) {
      if (!this.seen(e.x, e.z, 3)) continue; const c = rgb(COL[e.c]);
      if (map === 'plage') { sc.put('box', e.x + .5, 0, e.z + .7, 1.7, .07, .9, tint(c, .4), { b: .02 }); sc.put('cyl', e.x, 0, e.z, .12, 1.7, .12, WHITE, { b: .02 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; sc.put('box', e.x + Math.cos(a) * e.r * .5, 1.55, e.z + Math.sin(a) * e.r * .5, e.r, .14, e.r * .74, i % 2 ? WHITE : c, { yaw: -a, b: .04 }); } sc.put('cyl', e.x, 1.66, e.z, e.r * .8, .12, e.r * .8, c, { b: .04 }); }
      else if (map === 'marche') { sc.put('box', e.x, 0, e.z, 2.2, .8, 1.5, rgb('#A67B50'), { b: .06 }); for (const q of [-1, 1]) for (const z of [-.8, .8]) sc.put('box', e.x + q * 1.2, 0, e.z + z, .1, 1.6, .1, rgb('#A67B50'), { b: .02 }); for (let i = 0; i < 5; i++) sc.put('box', e.x + (i - 2) * .56, 1.58, e.z, .56, .14, 2.4, i % 2 ? WHITE : c, { b: .02 }); }
      else { const leaf = rgb(map === 'parc' ? ['#8DB52B', '#A9C94F', '#E07B35'][e.c % 3] : '#8DB52B'); sc.put('cyl', e.x, 0, e.z, .4, 1.1, .4, rgb('#8A5F3C'), { b: .05 }); sc.put('ball', e.x, .8, e.z, e.r * 2, e.r * 1.25, e.r * 2, D ? tint(leaf, -.25) : leaf, { b: 0 }); sc.put('ball', e.x + e.r * .3, 1.15, e.z - e.r * .2, e.r * 1.2, e.r * .9, e.r * 1.2, D ? tint(leaf, -.1) : tint(leaf, .18), { b: 0 }); }
    }
    // La statue du maire, au milieu : en pierre, puis dorée quand elle rapporte
    const on = this.W.now === 'statue', st = on ? rgb(COL[3]) : rgb(D ? '#5A6270' : '#B6BCC6'), hit = clamp(1 - (now - (this.stone ?? -999)) / 160, 0, 1); sc.put('cyl', 0, 0, 0, 2.7, .3, 2.7, tint(st, -.2), { b: .05 }); sc.put('box', 0, .3, 0, 1.3, .7, 1.3, tint(st, -.1), { b: .08 }); sc.put('box', 0, 1, 0, .8, .8 + hit * .1, .6, st, { b: .14 }); sc.put('ball', 0, 1.72, 0, .66, .66, .66, st, { b: 0 }); sc.put('cyl', 0, 2.22, 0, .84, .08, .84, st, { b: .02 }); sc.put('cyl', 0, 2.28, 0, .5, .26, .5, st, { b: .05 }); sc.put('box', .62, 1.3, 0, .7, .2, .2, st, { b: .06, yaw: -.5 }); if (on) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + now / 700; sc.put('box', Math.cos(a) * 2, .03, Math.sin(a) * 2, .16, .06, .5, st, { yaw: -a, b: 0, pat: 5 }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g, M } = this, now = performance.now(), T0 = Math.max(0, t); this.shoot(w.x, w.z, 13.6, dt, 1.12); this.scene(t, now); this.S.floor(sc);
    for (const [q, e] of this.dirt) if (T0 > e.till) this.dirt.delete(q);
    for (const e of this.food.values()) { if (!this.seen(e.x, e.z)) continue; const u = clamp((now - e.t) / 260, 0, 1); if (e.k) { const y = .1 + Math.abs(Math.sin(now / 260 + e.x)) * .2; sc.put('cone', e.x, y, e.z, .1, .1, .1, WHITE, {}); sc.put('box', e.x, y, e.z, .62 * u, .56 * u, .5 * u, rgb(COL[1]), { b: .06, yaw: now / 900 }); for (let i = 0; i < 6; i++) sc.put('box', e.x + ((i % 3) - 1) * .17, y + .4, e.z + (i > 2 ? .1 : -.1), .12, (.4 + (i % 2) * .16) * u, .12, rgb(COL[3]), { b: .02 }); sc.put('cyl', e.x, .01, e.z, 1.7, .03, 1.7, rgb(COL[3]), { b: 0, a: .4 }); } else { const B = rgb(T.dark ? '#E2B25E' : '#C98A2E'); sc.put('box', e.x, 0, e.z, .34 * u, .2 * u, .28 * u, B, { b: .05, yaw: e.x }); sc.put('box', e.x + .24, 0, e.z + .14, .2 * u, .14 * u, .2 * u, tint(B, .25), { b: .04, yaw: e.z }); } }
    for (const p of M.folk) { const [x, z, a] = walk(p, T0); if (!this.seen(x, z, 1)) continue; const e = this.dirt.get(p.i); this.person(x, z, a, p.kind, p.hue, T0, e, now, p.i); if (p.kind && !e) { const col = rgb(COL[p.kind === 2 ? 3 : 5]); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + now / 600; sc.put('box', x + Math.cos(q) * .85, .02, z + Math.sin(q) * .85, .1, .04, .34, col, { yaw: -q, b: 0, pat: 5 }); } } }
    if (FILE[W.now]) for (let j = 0; j < FILE[W.now].n; j++) { const [x, z, a, on] = queue(M, W.now, j, T0 - this.start); if (on && this.seen(x, z, 1)) this.person(x, z, a, W.now === 'classe' ? 'eleve' : j === 0 ? 'mariee' : j === 1 ? 'marie' : 'invite', j % 5, T0, this.dirt.get('q' + j), now, j); }
    this.rain = this.rain.filter(e => T0 < e.at + .02 && e.at - T0 < 1); for (const e of this.rain) { const u = clamp(1 - (e.at - T0) / FALL, 0, 1), y = SKY * (1 - u * u); sc.put('ball', lerp(e.x0, e.x, u), y, lerp(e.z0, e.z, u), .34, .5, .34, WHITE, { b: 0 }); sc.put('ball', lerp(e.x0, e.x, u), y + .3, lerp(e.z0, e.z, u), .2, .4, .2, tint(this.col(e.id), .4), { b: 0 }); }
    const me = this.me; for (const b of W.l) { if (!this.seen(b.x, b.z, 3)) continue; this.bird(b, now); if (b.bub > W.t || b.zip > W.t) this.S.worn({ put: (m, x, y, z, ...r) => sc.put(m, x, y + SKY - .2, z, ...r) }, b); this.name(b.id, b.x, SKY + 1.7, b.z); }
    if (me?.on && !this.demo && t > 0) { const x = me.x + me.vx * LEAD, z = me.z + me.vz * LEAD, can = me.n > 0 || me.gut > W.t, col = can ? this.col(me.id) : rgb(COL[8]); for (let i = 0; i < 14; i++) { const q = i / 14 * TAU + now / 700; sc.put('box', x + Math.cos(q) * HIT, .04, z + Math.sin(q) * HIT, .1, .05, .3, col, { yaw: -q, b: 0, pat: 5 }); } sc.put('ball', x, .03, z, .2, .1, .2, col, { b: 0, pat: 5 }); }
    this.shards(dt); this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; this.S.dots(c, x, y, r); c.fillStyle = T.sub; c.globalAlpha = .6; for (const e of M.roofs) { c.beginPath(); c.arc(x + e.x * q, y + e.z * q, e.r * q, 0, 7); c.fill(); } c.globalAlpha = 1; const [X, Z] = walk(M.folk[0], T0); c.fillStyle = T.ink; c.fillRect(x + X * q - 2, y + Z * q - 2, 4, 4); if (FILE[W.now]) { c.fillStyle = COL[4]; for (let j = 0; j < FILE[W.now].n; j += 2) { const e = queue(M, W.now, j, T0 - this.start); if (e[3]) { c.beginPath(); c.arc(x + e[0] * q, y + e[1] * q, 2.4, 0, 7); c.fill(); } } } }); if (this.demo) return; this.S.top(c, t);
    if (me?.on && g.live() && FILE[W.now]) { const e = queue(M, W.now, 0, T0 - this.start); if (e[3]) edge(this, c, { x: e[0], z: e[1] }, COL[4], c => { c.fillStyle = '#16181D'; c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-10, -1, -5, -8, 0, -3); c.bezierCurveTo(5, -8, 10, -1, 0, 6); c.fill(); }); }
    // Ma réserve, au-dessus du bouton
    if (me && g.plays !== false) { const b = this.th.button(), free = me.gut > W.t, low = !free && me.n < 1, x0 = b.x - (FULL - 1) * 5.5, y = b.y - b.r - 16; for (let i = 0; i < FULL; i++) { c.fillStyle = free ? COL[3] : i < me.n ? T.ink : T.line; c.beginPath(); c.arc(x0 + i * 11, y, 4, 0, 7); c.fill(); } if (low && g.live()) { c.lineJoin = 'round'; c.strokeStyle = T.bg; c.lineWidth = 6; c.font = '700 18px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const Y = g.area.y + g.area.h * .8, s = 'Va picorer des miettes'; c.strokeText(s, g.W / 2, Y); text(c, s, g.W / 2, Y, 18, now - (this.dry ?? -999) < 300 ? COL[1] : T.ink, { w: 700, max: g.W - 40 }); } }
  }
}
