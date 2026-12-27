import { rng, mix } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, aim, dist, tint, TAU, T, COL, SLOT, text, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { gift, bubble, tone as giftTone } from './surprises.js';

/* ---------- Ponts ----------
 * Des paliers en escalier. Chacun ramasse les briques de sa couleur et bâtit son pont, marche par marche.
 * L'avancée se lit sur u = -z : palier, pont, palier, pont… jusqu'à la couronne. À chaque partie, d'autres ponts, d'autres marches grises déjà posées. */
const D = 11.5, N = 13, SD = .74, LONG = N * SD, STAGE = D + LONG, RISE = 3.5, GAPS = 5, LW = 1.8, EACH = 13, TOP = GAPS * STAGE, Y0 = 1 /* au-dessus de zéro : le moteur assombrit ce qui touche le sol */;
const ONE = { fast: 1, one: false }, half = n => 5 + n * 1.05, r2 = v => Math.round(v * 100) / 100, UP = -Math.PI / 2, GREY = rgb('#9AA1AD'), FREE = 99, GIFTS = ['aimant', 'eclair', 'bulle'], HEY = 1.3, ROLL = 1.7;
/** Les paliers de la partie : où partent les ponts, quelles marches sont déjà là, quels blocs gênent le passage. */
const plan = (seed, n) => { const r = rng(mix(seed, 6950)), X = half(n), c = n < 3 ? 2 : n < 5 ? 3 : 4; return Array.from({ length: GAPS }, (_, k) => {
  const m = clamp(c + r.pick([-1, 0, 0, 1]), 2, Math.floor(2 * X / 2.7)), gap = 2 * X / m, x = Array.from({ length: m }, (_, i) => (i - (m - 1) / 2) * gap + r.range(-.5, .5) * (gap - LW - .8)), gift = r.int(m), pre = x.map((_, i) => { const l = r.shuffle([...Array(N).keys()]).slice(0, i === gift ? 4 + r.int(3) : r.int(3)); return l; }), blocks = [];
  for (let i = 0, q = r.int(4); i < 30 && blocks.length < q; i++) { const e = { x: r.range(-X + 1.6, X - 1.6), z: -(k * STAGE + r.range(4, D - 2.6)), r: r.range(.65, 1.05), c: 1 + r.int(7) }; if (blocks.every(o => Math.hypot(o.x - e.x, o.z - e.z) > o.r + e.r + 1.7)) blocks.push(e); } return { x, pre, blocks };
}); };
const stageOf = u => clamp(Math.floor(u / STAGE), 0, GAPS), high = u => { const k = stageOf(u), w = u - k * STAGE; return Y0 + (k + clamp((w - D) / LONG, 0, 1)) * RISE; };
/** Marches gravies en tout : ce qui fait le score. */
const climbed = u => { const k = stageOf(u), w = u - k * STAGE; return k * N + (k < GAPS ? clamp(Math.floor((w - D) / SD + .6), 0, N) : 0); };

class Climb extends World {
  constructor(n, seed) { super({ R: 1e4, fix: true, acc: 48, v: 7, bump: .75 }); this.X = half(n); this.P = plan(seed, n); this.walls = this.P.flatMap(p => p.blocks); this.own = this.P.map(p => p.pre.map(l => { const a = new Int8Array(N).fill(-1); for (const j of l) a[j] = FREE; return a; })); }
  lanes(k) { return this.P[Math.min(k, GAPS - 1)].x.length; }
  lane(k, i) { return this.P[k].x[i]; }
  near(k, x) { let i = 0; for (let j = 1; j < this.lanes(k); j++) if (Math.abs(this.lane(k, j) - x) < Math.abs(this.lane(k, i) - x)) i = j; return i; }
  pace(b) { return b.daze > this.t ? 0 : this.v * (b.fast > this.t ? 1.34 : 1); }
  step(dt) { for (const b of this.l) b.pu = -b.z; super.step(dt); for (const b of this.l) this.hold(b); }
  /** Reste sur un palier ou sur un pont ; une marche qui n'est pas à soi coûte une brique, sinon elle barre la route. */
  hold(b) {
    let u = -b.z; const edge = v => { u = v; b.z = -u; b.vz = 0; };
    if (b.lane < 0) {
      const k = b.lv = clamp(b.lv, 0, GAPS), lo = k * STAGE, hi = lo + (k === GAPS ? 5 : D), i = k < GAPS ? this.near(k, b.x) : 0, ok = k < GAPS && Math.abs(b.x - this.lane(k, i)) < LW / 2 - .12, i0 = k ? this.near(k - 1, b.x) : 0, ok0 = k && Math.abs(b.x - this.lane(k - 1, i0)) < LW / 2 - .12; b.x = clamp(b.x, -this.X + b.r, this.X - b.r);
      if (u > hi - (k === GAPS ? b.r : 0)) { if (k < GAPS && ok) b.lane = i; else edge(hi - (k === GAPS ? b.r : 0)); } else if (u < lo + (k ? 0 : b.r)) { if (ok0) { b.lane = i0; b.lv = k - 1; } else edge(lo + (k ? 0 : b.r)); }
      if (b.lane < 0) return;
    }
    const k = b.lv, base = k * STAGE + D, x = this.lane(k, b.lane); b.x = clamp(b.x, x - LW / 2 + .42, x + LW / 2 - .42); if (u <= base) { b.lane = -1; return; } if (u >= base + LONG) { b.lane = -1; b.lv = k + 1; this.ev.push(['up', b]); return; }
    const j = Math.floor((u + .22 - base) / SD); if (u > b.pu && j < N && this.own[k][b.lane][j] !== b.id && this.own[k][b.lane][j] !== FREE && !this.pay(b, k, b.lane, j)) edge(Math.min(u, base + j * SD - .23));
  }
  /** Sur un téléphone, on avance tant qu'il reste une brique ; c'est l'hôte qui pose la marche. */
  pay(b) { return b.id !== this.me || b.n > 0; }
}
/** Emplacements des briques : par palier et par joueur, les mêmes partout. */
function lay(seed, ids, W) {
  const { X, P: S } = W;
  const r = rng(mix(seed, 6900)), l = []; for (let k = 0; k < GAPS; k++) {
    const nx = Math.max(6, Math.floor((X * 2 - 1.4) / 1.35)), nz = Math.ceil(ids.length * EACH * 1.3 / nx), P = []; for (let i = 0; i < nx * nz; i++) { const e = [-X + .9 + (i % nx + .5) * (2 * X - 1.8) / nx + r.range(-.18, .18), k * STAGE + 1.5 + ((i / nx | 0) + .5) * (D - 3.2) / nz + r.range(-.15, .15)]; if (S[k].blocks.every(o => Math.hypot(o.x - e[0], o.z + e[1]) > o.r + .45)) P.push(e); }
    for (let i = P.length - 1; i > 0; i--) { const j = r.int(i + 1);[P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < EACH; i++) for (const id of ids) { if (!P.length) break; const [x, u] = P.pop(); l.push({ i: l.length, k, id, x, z: -u, on: false, t: 0, a: r() * TAU }); }
  } return l;
}

const base = {
  id: 'ponts', name: 'Ponts', arena: true, referee: true, cat: 'arenes', trio: true, secs: 120, rule: 'Ramasse les briques de ta couleur, bâtis ton pont, et arrive en haut le premier.',
  how: 'Chaque marche coûte une brique, les grises sont gratuites : choisis bien ton pont, ils changent à chaque partie. Marcher sur la marche d\'un autre la repeint à ta couleur, pour une brique aussi. Bouscule quelqu\'un qui en porte moins que toi : il lâche tout, et les briques grises sont à qui les prend. Des boules dévalent les ponts, d\'abord chez ceux de devant : les bords rougissent juste avant. L\'aimant attire tes briques, l\'éclair fait courir, la bulle encaisse un coup.',
  art: Q(1.500, 17, 5, 'R', 1) + Q(7, 12.500, 5, 'R', 1) + Q(12.500, 8, 5, 'R', 1) + L('M20.500 21V9.500', 'K', 2) + Q(18, 2, 5, 'Y', 1.4), demo: reel(() => ponts, { n: 3, secs: 9, seed: 5 }),
  server(s, k) {
    const W = new Climb(s.ids.length, s.seed), S = lay(s.seed, s.ids, W), loose = new Map(), best = {}, gifts = new Map(), rolls = []; let li = 1, won = false, gn = 0, gt = 5, rt = 14;
    /** Des briques tombent autour de quelqu'un, sur son palier. */
    const spill = (l, n) => { const out = [], u0 = l.lane < 0 ? -l.z : l.lv * STAGE + D - 1; for (let i = 0; i < n; i++) { const e = [li++, r2(clamp(l.x + s.rng.range(-1.7, 1.7), -W.X + .5, W.X - .5)), r2(-clamp(u0 + s.rng.range(-1.7, 1.7), l.lv * STAGE + .5, l.lv * STAGE + (l.lv === GAPS ? 4 : D - .5)))]; loose.set(e[0], e); out.push(e); } return out; }, saved = l => { if (!l.shield) return false; l.shield = false; l.calm = W.t + 1; s.all({ sv: l.id }); return true; };
    W.pay = (b, k, i, j) => { if (b.n < 1) return false; b.n--; W.own[k][i][j] = b.id; s.all({ o: [k, i, j, b.id], n: b.n }); return true; };
    const show = (id, k) => { const l = S.filter(e => e.k === k && e.id === id && !e.on); for (const e of l) e.on = true; s.all({ r: l.map(e => e.i) }); };
    const J = judge(s, k, W, {
      seat: (id, i) => [(i - (s.ids.length - 1) / 2) * 2 * W.X / (s.ids.length + 1), -1.1], body: () => ({ n: 0, lane: -1, lv: 0, r: .6, daze: 0, calm: 0, seen: 0, fast: 0, pull: 0, shield: false }), more: b => [b.n, b.lane, b.lv, b.daze > W.t ? 1 : 0],
      init() { for (const id of s.ids) { best[id] = 0; W.b.get(id).dir = UP; show(id, 0); } },
      hit(a, b, v) {
        if (won || v < 3 || a.n === b.n || a.lane >= 0 !== b.lane >= 0) return; const [w, l] = a.n > b.n ? [a, b] : [b, a]; if (l.calm > W.t || w.daze > W.t || saved(l)) return; l.daze = W.t + 1; l.calm = W.t + 3; const d = dist(w, l) || 1; l.vx += (l.x - w.x) / d * 7; l.vz += (l.z - w.z) / d * 7;
        const n = Math.min(12, l.n); l.n = 0; const out = spill(l, n); s.all({ k: [l.id, w.id], d: out });
      },
      ev(e) { if (e[0] !== 'up') return; const b = e[1]; if (b.lv > b.seen) { b.seen = b.lv; if (b.lv < GAPS) { show(b.id, b.lv); s.all({ up: b.id, lv: b.lv }); } else if (!won) { won = true; s.all({ win: b.id }); s.set(b.id, TOP / STAGE * N + 10); s.end(2.4); } } },
      tick(t) {
        if (won) return; const l = W.l, last = [...l].sort((a, b) => b.z - a.z)[0], first = [...l].sort((a, b) => a.z - b.z)[0];
        // Un bonus, le plus souvent sur le palier de celui qui traîne
        if (t > gt && gifts.size < 1 + l.length / 2 && last) { gt = t + 5.5; const lv = Math.min(GAPS - 1, s.rng() < .6 ? last.lv : s.rng.pick(l).lv); for (let i = 0; i < 12; i++) { const x = s.rng.range(-W.X + 1, W.X - 1), z = -(lv * STAGE + s.rng.range(2.5, D - 2)); if (!W.open(x, z, .9)) continue; const e = [++gn, r2(x), r2(z), s.rng.int(3)]; gifts.set(gn, e); s.all({ gf: e }); break; } }
        for (const b of l) if (b.lane < 0) for (const e of gifts.values()) if (Math.hypot(e[1] - b.x, e[2] - b.z) < 1.05) { gifts.delete(e[0]); if (e[3] === 0) b.pull = t + 6; else if (e[3] === 1) b.fast = W.t + 4; else b.shield = true; s.all({ gu: e[0], w: b.id, q: e[3] }); }
        // Une boule dévale un pont : celui du meneur plus souvent que les autres
        if (t > rt && first) { rt = t + Math.max(3.4, 7.5 - t * .04); const k = Math.min(GAPS - 1, s.rng() < .7 ? first.lv : s.rng.pick(l).lv), on = l.filter(b => b.lv === k && b.lane >= 0), i = on.length && s.rng() < .75 ? s.rng.pick(on).lane : s.rng.int(W.lanes(k)); rolls.push({ k, i, t: W.t + HEY }); s.all({ bl: [k, i] }); }
        for (const e of [...rolls]) { const u = (W.t - e.t) / ROLL; if (u > 1) { rolls.splice(rolls.indexOf(e), 1); continue; } if (u < 0) continue; const at = e.k * STAGE + D + LONG * (1 - u); for (const b of l) { if (b.lane !== e.i || b.lv !== e.k || b.calm > W.t || Math.abs(-b.z - at) > .8 || saved(b)) continue; const n = Math.ceil(b.n / 2); b.n -= n; b.daze = W.t + .9; b.calm = W.t + 2.2; b.z += 1.7; s.all({ hb: b.id, n: b.n, d: spill(b, Math.min(12, n)) }); } }
        for (const b of W.l) {
          if (b.daze > W.t) continue; const got = [], g = []; if (b.lane < 0) { for (const e of S) if (e.on && e.id === b.id && e.k === b.lv && Math.hypot(e.x - b.x, e.z - b.z) < (b.pull > t ? 3.4 : .95)) { e.on = false; got.push(e.i); b.n++; s.after(3.4 + s.rng() * 2, () => { if (!e.on && !won) { e.on = true; s.all({ r: [e.i] }); } }); } for (const e of loose.values()) if (Math.hypot(e[1] - b.x, e[2] - b.z) < .95) { loose.delete(e[0]); g.push(e[0]); b.n++; } }
          if (got.length || g.length) s.all({ g: got, l: g, w: b.id, n: b.n }); const h = climbed(-b.z); if (h > best[b.id]) s.set(b.id, best[b.id] = h);
        }
      },
    }); return J;
  },
  client: (g, k) => new Bridges(g, k),
  bot(b, k) {
    const W = new Climb(b.ids.length, b.seed), S = lay(b.seed, b.ids, W), loose = new Map(), gifts = new Map(); let roll = null, go = false, want = 0, plan = 0;
    return pilot(b, k, W, (me, l, t) => {
      const u = -me.z, lv = me.lv ?? 0, n = me.n ?? 0; if (lv >= GAPS) return [UP, 0]; const left = i => W.own[lv][i].reduce((a, o) => a + (o !== me.id && o !== FREE), 0);
      if (me.lane >= 0) { if (n < 1) { const j = Math.floor((u + .3 - lv * STAGE - D) / SD); if (W.own[lv][me.lane].slice(Math.max(0, j)).some(o => o !== me.id && o !== FREE)) go = false; } if (roll && roll[0] === lv && roll[1] === me.lane && t < roll[2] && b.rng() < b.level) return [-UP, 0]; return [go ? UP : -UP, 0]; }
      if (t > plan) { plan = t + 1.2; let top = 1e9; for (let i = 0; i < W.lanes(lv); i++) { const c = left(i) * 1.1 + Math.abs(W.lane(lv, i) - me.x) * .35 + (roll && roll[0] === lv && roll[1] === i && t < roll[2] ? 6 : 0) + b.rng() * 3 * (1 - b.level); if (c < top) { top = c; W.pick = i; } } want = Math.min(left(W.pick), 4 + Math.round(b.level * 9)); }
      if (W.pick >= W.lanes(lv)) W.pick = 0; if (n >= want) go = true; else if (!n) go = false;
      if (go) { const x = W.lane(lv, W.pick), e = lv * STAGE + D; return [Math.abs(me.x - x) > .4 ? Math.atan2(-(Math.min(e - .5, u + Math.max(0, 5 - Math.abs(me.x - x)))) - me.z, x - me.x) : UP, 0]; }
      if (b.level > .45) for (const o of l) if ((o.n ?? 0) > 2 && o.n < n && o.lv === lv && o.lane < 0 && dist(me, o) < 2.5 + b.level * 1.5) return [aim(me, o, .15), 0];
      for (const e of gifts.values()) if (Math.hypot(e[1] - me.x, e[2] - me.z) < 5) return [aim(me, { x: e[1], z: e[2] }), 0];
      let to = null, best = 1e9; for (const e of S) if (e.on && e.id === me.id && e.k === lv) { const d = dist(me, e); if (d < best) { best = d; to = e; } } for (const e of loose.values()) { const d = Math.hypot(e[1] - me.x, e[2] - me.z); if (d < best * 1.2 && Math.abs(-e[2] - lv * STAGE - D / 2) < D / 2) { best = d; to = { x: e[1], z: e[2] }; } } return to ? [aim(me, to), 0] : [n ? UP : null, 0];
    }, { more(o, [n, lane, lv]) { o.n = n; o.lane = lane; o.lv = lv; }, on(d) { if (d.bl) roll = [...d.bl, b.t() + HEY + ROLL]; if (d.gf) gifts.set(d.gf[0], d.gf); if (d.gu) gifts.delete(d.gu); if (d.o) W.own[d.o[0]][d.o[1]][d.o[2]] = d.o[3]; if (d.r) for (const i of d.r) S[i].on = true; if (d.g) for (const i of d.g) S[i].on = false; if (d.l) for (const i of d.l) loose.delete(i); if (d.d) for (const e of d.d) loose.set(e[0], e); } });
  },
};
export const ponts = { ...base, server: s => base.server(s, ONE), client: g => base.client(g, ONE), bot: b => base.bot(b, ONE) };

class Bridges extends Ring {
  constructor(g, k) { super(g, k, new Climb(g.ids.length, g.seed), false); this.W.me = g.id; this.S = lay(g.seed, g.ids, this.W); this.gifts = new Map(); this.rolls = []; this.loose = new Map(); this.fly = []; this.lift = 0; this.when = Array.from({ length: GAPS }, () => Array.from({ length: 6 }, () => new Float64Array(N))); this.sc.deep = .1; }
  body() { return { n: 0, lane: -1, lv: 0, r: .6, daze: 0, h: 0, fast: 0, pull: 0, shield: false }; } born(b) { Object.assign(b, { dir: UP, lane: -1, lv: 0 }); }
  more(b, [n, lane, lv, z]) { b.n = n; if (b.id !== this.g.id || Math.abs(lv - b.lv) > 1) { b.lane = lane; b.lv = lv; } if (z) b.daze = Math.max(b.daze, this.W.t + .12); }
  seen(x, z, m = 0) { return Math.abs(z - this.cam.z) < this.span * 1.75 + m; }
  hear(d, now) {
    const { g, W } = this, mine = d.w === g.id;
    if (d.gf) { const [i, x, z, q] = d.gf; this.gifts.set(i, { x, z, q, t: now }); g.sfx('pop', { rate: 1.3, vol: .25 }); }
    if (d.gu) { const o = this.gifts.get(d.gu), b = W.b.get(d.w); this.gifts.delete(d.gu); if (b && o) { this.boom(o.x, high(-o.z) + .5, o.z, giftTone(GIFTS[d.q]), 9, 5, .22); if (d.q === 0) b.pull = W.t + 6; else if (d.q === 1) b.fast = W.t + 4; else b.shield = true; } if (mine) { g.sfx('done', { rate: 1.3, vol: .7 }); g.buzz('heavy'); } }
    if (d.sv !== undefined) { const b = W.b.get(d.sv); if (b) { b.shield = false; this.boom(b.x, high(-b.z) + .7, b.z, giftTone('bulle'), 12, 6, .24); } g.sfx('pop', { vol: d.sv === g.id ? .9 : .3 }); }
    if (d.bl) { this.rolls.push({ k: d.bl[0], i: d.bl[1], t: W.t + HEY }); const m = this.me; if (m?.lv === d.bl[0]) { g.sfx('warn', { vol: m.lane === d.bl[1] ? .8 : .3 }); if (m.lane === d.bl[1]) g.buzz('twice'); } }
    if (d.hb !== undefined) { const b = W.b.get(d.hb); for (const e of d.d) this.loose.set(e[0], [...e, now]); if (b) { b.n = d.n; b.daze = W.t + .9; this.boom(b.x, high(-b.z) + .6, b.z, this.col(d.hb), 14, 6, .28); } g.sfx('crash', { vol: d.hb === g.id ? 1 : .3 }); if (d.hb === g.id) { g.buzz('fall'); g.fx.shake(14); } return; }
    if (d.o) { const [k, i, j, id] = d.o; W.own[k][i][j] = id; this.when[k][i][j] = now; const b = W.b.get(id); if (b) b.n = d.n; if (id === g.id) { g.note(j, { vol: .6 }); g.buzz('click'); } }
    if (d.r) for (const i of d.r) { this.S[i].on = true; this.S[i].t = now + Math.random() * 200; }
    if (d.g) { for (const i of d.g) { const e = this.S[i]; e.on = false; this.fly.push({ x: e.x, z: e.z, w: d.w, c: this.col(e.id), s: now }); } for (const i of d.l) { const e = this.loose.get(i); this.loose.delete(i); if (e) this.fly.push({ x: e[1], z: e[2], w: d.w, c: GREY, s: now }); } const b = W.b.get(d.w); if (b) b.n = d.n; if (mine) { this.run_ = now - (this.ate ?? 0) < 900 ? Math.min(14, this.run_ + 1) : 0; this.ate = now; g.sfx('pop', { rate: .95 + this.run_ * .05, vol: .6 }); g.buzz('tick'); } }
    if (d.k) { const [l, w] = d.k, b = W.b.get(l); for (const e of d.d) this.loose.set(e[0], [...e, now]); if (b) { b.n = 0; b.daze = W.t + 1; this.boom(b.x, high(-b.z) + .6, b.z, this.col(l), 12, 6, .28); } if (l === g.id) { g.sfx('crash'); g.buzz('fall'); g.fx.shake(15); } else if (w === g.id) { chord(2, 4, .7); g.buzz('heavy'); } else g.sfx('hit', { vol: .35 }); }
    if (d.up !== undefined) { if (d.up === g.id) { chord(3, 5, .8); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + g.area.h * .28, d.lv === GAPS - 1 ? 'Dernier pont' : 'Un étage de plus', { size: 28 }); } else g.sfx('join', { vol: .35 }); }
    if (d.win !== undefined) { this.won = d.win; g.sfx(d.win === g.id ? 'win' : 'lose'); g.buzz('heavy'); const b = W.b.get(d.win); if (b) for (const c of [1, 3, 5]) this.boom(b.x, Y0 + GAPS * RISE + 1.5, b.z, rgb(COL[c]), 16, 8, .3); }
  }
  feel(e) { if (e[0] === 'up') return; super.feel(e); }
  /** Les briques portées dans le dos, qui penchent quand on court. */
  stack(b, y, col, k) { const put = craft(this.sc, b.x, y, b.z, b.dir, 1), n = Math.min(b.n, 34); for (let i = 0; i < n; i++) put('box', -.78 - i * i * .0016 * k, .16 + i * .2, 0, .38, .185, .72, i % 2 ? tint(col, .12) : col, { b: .04 }); }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), dark = T.dark, X = W.X, view = high(-w.z); this.lift = lerp(this.lift, view, Math.min(1, dt * 5)); this.shoot(w.x * .72, w.z - 1.6, 12.6, dt); sc.clear(); sc.ground.mode = 3; sc.view(this.cam.x, this.lift, this.cam.z, this.span / Math.min(1, g.W / g.H) / .753, .84, g.W, g.H);
    const top = rgb(dark ? '#2B3038' : '#F4F5F7'), rim = rgb(dark ? '#434A56' : '#CDD2D9'), post = rgb(dark ? '#3A404B' : '#AEB5C0'), tone = [4, 5, 3, 6, 7, 2];
    for (let k = 0; k <= GAPS; k++) {
      const d = k === GAPS ? 5 : D, z = -(k * STAGE + d / 2), y = Y0 + k * RISE; if (this.seen(0, z, d)) { sc.put('box', 0, y - .9, z, X * 2 + .5, .86, d + .3, rim, { b: .12 }); sc.put('box', 0, y - .5, z, X * 2, .5, d - .16, top, { b: .06 }); for (const s of [-1, 1]) { sc.put('box', s * (X + .1), y, z, .34, .42, d + .3, tint(rgb(COL[tone[k]]), dark ? -.15 : .2), { b: .1 }); sc.put('cyl', s * (X - 1), y - 7, z, 1.1, 6.4, 1.1, post, { b: .05 }); } for (let i = 1; i < 5; i++) sc.put('box', 0, y - .012, z - d / 2 + i * d / 5, X * 2 - .6, .02, .06, rim, { b: 0 }); }
      if (k === GAPS) { const a = now / 900, yy = y + .9 + Math.sin(now / 380) * .12, gold = rgb(COL[3]); if (this.won === undefined) { sc.put('cyl', 0, y, z - .6, 2.2, .5, 2.2, rim, { b: .1 }); sc.put('cyl', 0, yy, z - .6, 1.3, .42, 1.3, gold, { b: .06 }); for (let i = 0; i < 6; i++) { const q = a + i * TAU / 6; sc.put('cone', Math.cos(q) * .52, yy + .38, z - .6 + Math.sin(q) * .52, .42, .62, .42, gold, { b: 0 }); sc.put('ball', Math.cos(q) * .52, yy + .92, z - .6 + Math.sin(q) * .52, .2, .2, .2, rgb(COL[1]), { b: 0 }); } } break; }
      if (!this.seen(0, -(k * STAGE + D + LONG / 2), LONG)) continue;
      for (const e of W.P[k].blocks) { const u = tint(rgb(COL[e.c]), dark ? -.12 : .12); sc.put('cyl', e.x, y, e.z, e.r * 2, .95, e.r * 2, u, { b: .1 }); sc.put('cyl', e.x, y + .93, e.z, e.r * 1.5, .1, e.r * 1.5, tint(u, .3), { b: .05 }); }
      for (const e of this.rolls) { if (e.k !== k) continue; const u = (W.t - e.t) / ROLL, x = W.lane(k, e.i), at = k * STAGE + D + LONG * (1 - u); if (u < 0 || u > 1) continue; const f = high(at); sc.put('ball', x, f + .02, -at, 1.55, 1.55, 1.55, rgb('#4A505B'), { b: 0 }); for (let q = 0; q < 3; q++) { const a = u * 16 + q * TAU / 3; sc.put('ball', x + (q - 1) * .3, f + .62 + Math.sin(a) * .6, -at + Math.cos(a) * .6, .42, .42, .42, rgb('#8D95A2'), { b: 0 }); } }
      for (let i = 0; i < W.lanes(k); i++) for (let j = 0; j < N; j++) { const hot = this.rolls.some(e => e.k === k && e.i === i && W.t < e.t + ROLL * (1 - j / N)) && now % 300 < 190, id = W.own[k][i][j], x = W.lane(k, i), z = -(k * STAGE + D + (j + .5) * SD), y1 = y + RISE * (j + 1) / N; for (const s of [-1, 1]) sc.put('box', x + s * (LW / 2 + .06), y1 - .34, z, .13, .3, SD * 1.04, hot ? rgb(COL[1]) : rim, { b: 0, pat: hot ? 5 : 0 }); if (id < 0) continue; const u = clamp((now - this.when[k][i][j]) / 170, 0, 1); sc.put('box', x, y1 - .3 - (1 - u) * .5, z, LW * (.6 + .4 * u), .3, SD * .94, id === FREE ? tint(GREY, j % 2 ? .28 : .16) : j % 2 ? tint(this.col(id), .1) : this.col(id), { b: .05 }); }
    } this.rolls = this.rolls.filter(e => W.t < e.t + ROLL); for (const o of this.gifts.values()) if (this.seen(o.x, o.z, 1)) gift(sc, GIFTS[o.q], o.x, o.z, o.t, high(-o.z));
    for (const e of this.S) if (e.on && this.seen(e.x, e.z)) { const q = clamp((now - e.t) / 220, 0, 1); if (q > 0) sc.put('box', e.x, Y0 + e.k * RISE + (1 - q) * .8, e.z, .7 * q, .26 * q, .44 * q, e.id === g.id || !g.plays ? this.col(e.id) : tint(this.col(e.id), dark ? -.35 : .5), { yaw: e.a, b: .05 }); }
    for (const e of this.loose.values()) if (this.seen(e[1], e[2])) { const q = clamp((now - e[3]) / 300, 0, 1); sc.put('box', e[1], Y0 + stageOf(-e[2]) * RISE + Math.sin(q * Math.PI) * 1.3, e[2], .7, .26, .44, GREY, { yaw: e[0], b: .05 }); }
    this.fly = this.fly.filter(f => { const u = (now - f.s) / 170, b = W.b.get(f.w); if (u >= 1 || !b) return false; const y = high(-b.z); sc.put('box', lerp(f.x, b.x, u), lerp(y, y + .5 + b.n * .16, u) + Math.sin(u * 3) * .5, lerp(f.z, b.z, u), .6, .22, .4, f.c, { yaw: u * 4, b: .04 }); return true; });
    for (const b of W.l) { b.h = lerp(b.h ?? 0, high(-b.z), Math.min(1, dt * 24)); const col = this.col(b.id), run = Math.min(1, Math.hypot(b.vx, b.vz) / 6), out = b.daze > W.t; hero(sc, b.x, b.h, b.z, out ? b.dir + Math.sin(now / 60) * .5 : b.dir, col, { s: 1.05, run: out ? 0 : run, t: W.t + b.id, squash: out ? 1 : 0 }); this.stack(b, b.h, col, run); if (b.shield) bubble(sc, b, giftTone('bulle'), 2, b.h - .3); if (b.pull > W.t) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + now / 300, q = 3.2 - (now / 260 + i * .37) % 1 * 2; sc.put('box', b.x + Math.cos(a) * q, b.h + .05, b.z + Math.sin(a) * q, .3, .1, .1, giftTone('aimant'), { yaw: -a, b: .02, pat: 5 }); } if (b.fast > W.t) for (let i = 1; i < 4; i++) sc.put('box', b.x - Math.cos(b.dir) * i * .5, b.h + .2, b.z - Math.sin(b.dir) * i * .5, .6 - i * .12, .6 - i * .14, .6 - i * .12, giftTone('eclair'), { yaw: -b.dir, b: .06, a: .5 }); this.name(b.id, b.x, b.h + 1.7 + Math.min(b.n, 34) * .2, b.z); }
    this.shards(dt); this.end(c, this.dots()); if (this.demo) return;
    const m = this.me; if (m?.on && t > 0) { const p = sc.spot(m.x, m.h + 1.75, m.z); if (m.n) { c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = T.bg; c.font = '800 22px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(String(m.n), p.x + 34, p.y + 12); text(c, String(m.n), p.x + 34, p.y + 12, 22, COL[SLOT[g.id]], { w: 800 }); } if (m.lane >= 0 && !m.n && m.vz > -.6 && t < 60) text(c, 'Plus de briques', g.W / 2, g.area.y + g.area.h * .8, 18, T.ink, { w: 700 }); }
    if (this.won !== undefined) text(c, this.won === g.id ? 'En haut le premier' : g.name(this.won) + ' est en haut', g.W / 2, g.area.y + g.area.h * .4, 30, COL[SLOT[this.won]], { w: 800, max: g.W - 30 });
  }
  /** À la place de la carte : l'échelle, du départ à la couronne. */
  map(c, dots) {
    const A = this.g.area, h = Math.min(170, A.h * .4), x = this.g.W - this.g.sr - 22, y = A.y + A.h - 14; c.lineCap = 'round'; c.strokeStyle = T.panel; c.lineWidth = 16; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); for (let k = 0; k <= GAPS; k++) { c.fillStyle = k === GAPS ? COL[3] : T.line; c.fillRect(x - 6, y - h * k / GAPS - 1.5, 12, 3); }
    for (const [id, , Z] of dots) { const v = y - h * clamp(-Z / TOP, 0, 1), me = id === this.g.id; c.fillStyle = T.bg; c.beginPath(); c.arc(x, v, me ? 8 : 6, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(x, v, me ? 6.5 : 4.5, 0, 7); c.fill(); }
  }
}
