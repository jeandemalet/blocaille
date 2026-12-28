import { T, COL, SLOT, rrect, text } from '../core/theme.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { Swipe } from '../core/stage.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q, p, l } from '../core/art.js';
import { box, k01, io, dot } from '../core/mini.js';
import { PAL, fine } from './arena.js';
import { aide } from './aide.js';

/* ---------- Surf ----------
 * Trois voies, des trains, des barrières. Tout le monde court sur la même voie, au même instant, de plus en plus vite.
 * Le score, c'est le temps tenu et les pièces ; la manche s'arrête quand plus personne ne peut dépasser le premier. */
const V0 = 12, A = .26, B = .0034;
/** Distance courue à l'instant t, vitesse, et instant où l'on passe à une distance. L'allure monte de plus en plus raide : 23 à trente secondes, 40 à une minute, 77 à 1 min 45. */
export const run = t => V0 * t + (t > 0 ? A * t * t / 2 + B * t * t * t / 3 : 0);
export const speed = t => { const u = Math.max(0, t); return V0 + A * u + B * u * u; };
export const when = s => { let t = s / V0; if (s > 0) for (let i = 0; i < 24; i++) t -= (run(t) - s) / speed(t); return t; };
/** Secondes entre deux obstacles : une au départ, moins d'une demie passé 1 min 30. C'est là que tout le monde finit par tomber. */
export const beat = t => { const k = clamp(t / 105, 0, 1); return 1.02 - .62 * k * Math.sqrt(k); };
const LW = 2.2, TOP = 2.7, RAMP = 6, COIN = 3, GIFTS = ['aimant', 'fusee', 'double', 'planche'], LAST = { aimant: 8, fusee: 5.5, double: 9, planche: 14 };

/** La voie : obstacles et pièces, écrits au fur et à mesure. Même graine, même voie. */
export class Track {
  constructor(seed) { this.r = rng(mix(seed, 330)); this.o = []; this.c = []; this.s = 34; this.gift = 230; this.n = 0; }
  until(s) { while (this.s < s) this.more(); }
  coins(l, s, n, y = 0, arc = 0) { for (let i = 0; i < n; i++) this.c.push({ i: this.c.length, l, s: s + i * 2.1, y: y + (arc ? arc * Math.sin((i + .5) / n * Math.PI) : 0) }); }
  more() {
    const r = this.r, T0 = when(this.s), v = speed(T0), bt = beat(T0), gap = v * bt * r.range(.86, 1.1), s = this.s, k = r(), add = o => { const e = { i: this.o.length, ...o }; this.o.push(e); return e; }; this.n++;
    if (this.n < 3 || k < .4) { // une rangée de barrières, à passer par-dessus ou par-dessous
      const n = this.n < 3 ? 1 + r.int(2) : 2 + r.int(2), L = r.shuffle([0, 1, 2]); let seen = null; for (let i = 0; i < n; i++) { const k = r() < .55 ? 'bas' : 'haut'; add({ k, l: L[i], a: s, b: s }); seen ??= { l: L[i], k }; }
      if (r() < .75) seen.k === 'bas' && r() < .6 ? this.coins(seen.l, s - 5.2, 6, 0, 1.9) : this.coins(n < 3 ? L[2] : seen.l, s - 5, 5); this.s += gap;
    } else { // des trains sur une ou deux voies, à l'arrêt ou qui arrivent
      const two = r() < .35 + Math.min(.4, this.n * .012), L = r.shuffle([0, 1, 2]), len = v * Math.max(.6, bt) * r.range(1, 1.7), moving = this.n > 5 && r() < .45, open = L[2]; let end = s;
      for (let i = 0; i < (two ? 2 : 1); i++) { const go = moving && (i || !two || r() < .5), a = s + (i ? r.range(0, v * bt * .25) : 0), ramp = !go && r() < .5, m = go ? r.range(.5, .9) : 0, R = go ? len * .8 : len; add({ k: 'train', l: L[i], a, b: a + R, ramp, m, c: r.int(5), len: go ? R * (1 + m) : R }); end = Math.max(end, a + R); if (ramp) this.coins(L[i], a + 1, Math.min(9, Math.floor(R / 2.1) - 1), TOP); }
      if (len > v * bt * 1.1 && r() < .55) { const o = add({ k: r() < .5 ? 'bas' : 'haut', l: open, a: s + len * .5, b: s + len * .5 }); if (o.k === 'bas') this.coins(open, o.a - 5.2, 6, 0, 1.9); } else this.coins(open, s + 1, Math.min(8, Math.floor(len / 2.1)));
      if (!two && r() < .5) add({ k: r() < .5 ? 'bas' : 'haut', l: L[1], a: s + len * .35, b: s + len * .35 }); this.s = end + gap * .85;
    }
    if (s > this.gift) { const g = r.pick(GIFTS), l = r.int(3), at = this.s - gap * .45; this.gift = s + speed(when(s)) * r.range(9, 13); this.o.push({ i: this.o.length, k: 'cadeau', g, l, a: at, b: at }); }
  }
  /** Couloir des pièces du ciel, qu'on ne voit qu'en fusée ; -1 : rien. */
  sky(n) { return n % 9 < 7 ? [1, 2, 0, 2, 1, 0][Math.floor(n / 9) % 6] : -1; }
}

/** Un coureur : mêmes règles pour les doigts et pour les robots. */
export class Runner {
  constructor(track) { Object.assign(this, { track, t: 0, s: 0, l: 1, x: 1, y: 0, v: 0, roll: 0, was: 1, coins: 0, pts: 0, safe: 0, trip: -9, dead: false, air: false, on: {}, from: 0, cf: 0, ev: [], got: new Set() }); }
  has(k) { return (this.on[k] ?? 0) > this.t; }
  go(d) { if (this.dead) return; const l = clamp(this.l + d, 0, 2); if (l !== this.l) { this.was = this.l; this.l = l; this.ev.push('va'); } }
  jump() { if (this.dead || this.has('fusee')) return; if (!this.air) { const D = lerp(.72, .42, clamp((speed(this.t) - V0) / 45, 0, 1)), H = 2; this.g = 8 * H / D / D; this.v = 4 * H / D; this.air = true; this.roll = 0; this.ev.push('saut'); } else this.want = this.t + .16; }
  duck() { if (this.dead || this.has('fusee')) return; if (this.air) this.v = -26; this.roll = this.t + .56; this.ev.push('roule'); }
  to(t) { while (this.t < t - 1e-6 && !this.dead) this.step(Math.min(t - this.t, 1 / 60)); }
  floor(o, s) { return o.ramp && s < o.a ? TOP * clamp((s - o.a + RAMP) / RAMP, 0, 1) : TOP; }
  step(dt) {
    const K = this.track, old = this.s; this.t += dt; this.s = run(this.t); const s = this.s; K.until(s + 160);
    const go = dt / .13; this.x = Math.abs(this.l - this.x) <= go ? this.l : this.x + Math.sign(this.l - this.x) * go; const near = Math.round(this.x), fly = this.has('fusee');
    while (K.o[this.from] && K.o[this.from].b < s - 60) this.from++; let ground = 0;
    for (let i = this.from; i < K.o.length; i++) {
      const o = K.o[i]; if (o.a - RAMP > s) { if (o.a > s + 60) break; continue; } if (o.l !== near) continue;
      if (o.k === 'cadeau') { if (old < o.a && s >= o.a && !this.got.has(o) && (this.y < 3.2 || fly)) { this.got.add(o); this.on[o.g] = this.t + LAST[o.g]; this.ev.push(o.g); } continue; }
      if (fly) continue;
      if (o.k === 'train') { if (s < o.a - (o.ramp ? RAMP : 0) || s > o.b) continue; const h = this.floor(o, s); if (this.y >= h - .62) ground = Math.max(ground, h); else if (this.t > this.safe) { if (this.x !== this.l && this.was !== near && s - o.a > .8) this.bump(); else this.hit(); } continue; }
      if (old < o.a && s >= o.a && this.t > this.safe) { if (o.k === 'bas' ? this.y < .78 : this.y < 2.35 && !(this.roll > this.t && this.y < .4)) this.hit(); }
    }
    if (fly) { this.y += (6.4 - this.y) * Math.min(1, dt * 7); this.air = true; this.v = 0; this.g = 24; }
    else if (this.air || this.y > ground + .02) { this.air = true; this.v -= (this.g ?? 30) * dt; this.y += this.v * dt; if (this.y <= ground) { this.y = ground; this.air = false; this.v = 0; this.ev.push('pose'); if (this.want > this.t) { this.want = 0; this.jump(); } } }
    else this.y = ground;
    // Pièces, celles du sol puis celles du ciel
    while (K.c[this.cf] && K.c[this.cf].s < s - 6) this.cf++; const mag = this.has('aimant'), val = this.has('double') ? 2 : 1;
    for (let i = this.cf; i < K.c.length; i++) { const c = K.c[i]; if (c.s > s + 40) break; if (c.s > s + 3 || this.got.has(c)) continue; if (mag ? !fly && c.s < s + 2.4 : c.s <= s + .5 && c.s > s - .9 && Math.abs(c.l - this.x) < .55 && Math.abs(c.y - this.y) < 1.25) { this.got.add(c); this.coins += val; this.ev.push(c); } }
    if (fly && this.y > 4) { const n = Math.floor(s / 2.3); if (n !== this.sk) { this.sk = n; const c = K.sky(n); if (c === Math.round(this.x) || (mag && c >= 0)) { this.coins += val; this.ev.push('ciel'); } } }
    this.pts = Math.floor(this.t * 10) + this.coins * COIN;
  }
  /** Frottement contre le flanc d'un train : on est renvoyé. Deux fois de suite, c'est fini. */
  bump() { if (this.t - this.trip < 4) return this.hit(); this.trip = this.t; const l = this.was; this.was = Math.round(this.x); this.l = l; this.safe = this.t + .22; this.ev.push('frotte'); }
  hit() { if (this.t < this.safe || this.dead) return; if (this.has('planche')) { this.on.planche = 0; this.safe = this.t + 1.3; this.ev.push('pare'); return; } this.dead = true; this.ev.push('mort'); }
}

/** Distance libre devant soi sur une voie, avant le prochain train à éviter. */
const clear = (r, l, far) => { let d = far; const on = l === r.l ? 0 : speed(r.t) * .22 + 1; for (let i = r.from; i < r.track.o.length; i++) { const o = r.track.o[i]; if (o.a > r.s + far) break; if (o.l !== l || o.k !== 'train' || o.b < r.s) continue; if (o.ramp && (o.a - RAMP > r.s + on || r.y >= r.floor(o, r.s + on) - .5)) continue; if (r.y >= TOP - .7 && o.a - r.s < 14) continue; d = Math.min(d, Math.max(0, o.a - (o.ramp && l !== r.l ? RAMP : 0) - r.s)); } return d; };

/** La manche est jouée : plus personne debout, ou un seul, déjà devant tous les autres. */
export const settled = s => { const a = s.alive(), v = i => s.score[i] ?? 0; return !a.length || (s.ids.length > 1 && a.length === 1 && s.ids.every(i => i === a[0] || v(i) < v(a[0]))); };
export const surf = {
  id: 'surf', name: 'Surf', rule: 'Glisse : change de voie, saute, roule. Le temps tenu et les pièces font le score.', secs: 135, wide: true,
  how: 'Tout le monde court sur la même voie, de plus en plus vite. Glisse à gauche ou à droite pour changer de voie. Un muret rayé rouge se saute, un portique bleu se passe en roulant. Aimant, fusée, pièces doubles, et une planche qui pare un choc. Le premier à tomber est éliminé, mais les pièces comptent aussi.',
  art: p('M9 1.500H15L23 22.500H1Z', 'G') + l('M12 4V6.500M12 10.500V14M12 18V21', 'K', 1.8) + q(2.2, 8.5, 7, 'B', 1.4) + q(3.7, 10, 4, 'Y', .7) + q(14.6, 13, 7.6, 'R', 1.4),
  demo: [3.6, (c, t) => {
    c.save(); rrect(c, 2, 2, 96, 96, 12); c.clip(); box(c, 0, 0, 100, 100, 0, T.bg); const X = (l, z) => 50 + (l - 1) * 29 * z, Y = z => 22 + z * 74; c.fillStyle = T.cell; c.beginPath(); c.moveTo(45, 22); c.lineTo(55, 22); c.lineTo(102, 104); c.lineTo(-2, 104); c.fill();
    for (let i = 0; i < 7; i++) { const z = ((i / 7 + t * .9) % 1) ** 2; box(c, 50 - 46 * z - 5, Y(z), 92 * z + 10, .6 + 2.4 * z, 1, T.line); }
    const L = [[0, .2, 2], [2, .52, 1], [1, .85, 5]].map(e => [...e, ((t / 1.8 + e[1]) % 1) ** 2.2]).sort((a, b) => a[3] - b[3]); for (const [l, , col, z] of L) { const s = 27 * z + 2; box(c, X(l, z) - s / 2, Y(z) - s * 1.2, s, s * 1.2, 3 * z + .5, COL[col]); box(c, X(l, z) - s * .34, Y(z) - s * 1.05, s * .68, s * .44, 2 * z, '#23262D'); }
    const lane = 1 + io(t, .35, .6) - 2 * io(t, 1.2, 1.55) + io(t, 2.5, 2.8), x = X(lane, .8), j = Math.sin(k01(t, 1.75, 2.35) * Math.PI) * 20, a = Math.sin(t * 16) * 3; c.globalAlpha = .2; dot(c, x, 85, 8, T.ink); c.globalAlpha = 1; box(c, x - 5.5, 78 - j, 4.500, 7 + a, 2, T.ink); box(c, x + 1, 78 - j, 4.500, 7 - a, 2, T.ink); box(c, x - 7, 64 - j, 14, 16, 4, COL[3]); dot(c, x, 59 - j, 6.5, '#E2B48C'); box(c, x - 7, 51 - j, 14, 6, 3, COL[3]); c.restore();
  }],
  server: s => ({ lost() { if (settled(s)) s.end(1.6); }, tick() { if (s.alive().length < 2 && settled(s)) s.end(1.4); } }),
  client: g => new Surf(g),
  bot(b) {
    const r = new Runner(new Track(b.seed)), done = new Set(), skill = 25 + b.level * 27 + b.rng() * 5; let said = 0, wait = 0;
    const tell = t => { b.score(r.pts); b.cast([+t.toFixed(2), +r.x.toFixed(2), +r.y.toFixed(2), r.roll > r.t ? 1 : 0, (r.has('planche') ? 1 : 0) + (r.has('fusee') ? 2 : 0)]); };
    return { tick(t) {
      if (!b.live()) return; const v = speed(t); r.to(t); r.ev.length = 0; if (r.dead) { tell(t); b.out(); return; }
      if (t > wait) { // choisir sa voie, puis sauter ou rouler
        const far = v * 1.5, D = [0, 1, 2].map(l => clear(r, l, far)), cur = r.l; let best = cur; if (D[cur] < v * .85) { for (const l of [0, 1, 2]) if (D[l] > D[best] + 1) best = l; } else if (b.rng() < .02) { const c = r.track.c.slice(r.cf).find(c => c.s > r.s + 6 && c.s < r.s + v); if (c && Math.abs(c.l - cur) === 1 && D[c.l] >= far * .8) best = c.l; }
        if (best !== cur && r.x === cur) { const d = Math.sign(best - cur); const low = r.track.o.slice(r.from).some(o => o.l === cur + d && (o.k === 'bas' || o.k === 'haut') && o.a > r.s - 1 && o.a < r.s + v * .42); if (D[cur] < v * .3 || D[cur + d] > v * .3 && !low) { r.go(d); wait = t + .16; } }
      }
      for (let i = r.from; i < r.track.o.length; i++) { const o = r.track.o[i]; if (o.a > r.s + v * .6) break; if (o.l !== r.l || o.a < r.s || done.has(o)) continue; const d = (o.a - r.s) / v, miss = () => t > 9 && b.rng() < .004 + .5 * clamp((v - 13) / skill, 0, 1) ** 3.2; if (o.k === 'bas' && d < .24) { done.add(o); if (!miss()) r.jump(); } else if (o.k === 'haut' && d < .22) { done.add(o); if (!miss()) r.duck(); } }
      if (t - said > .09) { said = t; tell(t); }
    } };
  },
};

const skin = rgb('#E2B48C'), dark = rgb('#23262D'), white = [.95, .95, .95];
/** Un personnage en blocs, vu de dos. f : foulée ; roll : en boule. */
export function guy(sc, x, y, z, col, f, { roll = 0, air = false, lean = 0, board = null, jet = false, a = 1, turn = 0 } = {}) {
  const o = { b: .07, a }, cap = tint(col, -.22), Q = ang => tilt(1, 0, ang, turn); if (board) { sc.put('box', x, y, z, .95, .12, 1.9, board, { b: .06, a }); y += .14; }
  if (roll) { const r = -f * 1.7; sc.put('box', x, y + .08, z, .74, .74, .74, col, { ...o, q: Q(r) }); sc.put('box', x, y + .26 + Math.cos(r) * .3, z + Math.sin(r) * .3, .46, .4, .46, cap, { ...o, q: Q(r) }); return; }
  const w = Math.sin(f), up = air ? .1 : Math.abs(Math.cos(f)) * .07, L = air ? [.9, -.5] : [w * .85, -w * .85], H = .62, hip = y + H + up;
  if (jet) for (const e of [-.17, .17]) { sc.put('cyl', x + e, hip + .12, z + .36, .24, .62, .24, rgb('#868C96'), { b: .05, a }); const k = .35 + Math.random() * .35; sc.put('cone', x + e, hip + .1 - k, z + .36, .2, k, .2, PAL[3], { pat: 4, q: tilt(1, 0, Math.PI) }); }
  for (const e of [0, 1]) { const s = e ? .16 : -.16, g = L[e]; sc.put('box', x + s, hip - H * (Math.cos(g) + 1) / 2 - .02, z - Math.sin(g) * H * .5, .22, H, .24, dark, { ...o, q: Q(g) }); sc.put('box', x + s, hip - H * Math.cos(g) - .06, z - Math.sin(g) * H - .06, .24, .15, .36, white, o); }
  sc.put('box', x + lean * .05, hip - .04, z - .03, .6, .68, .36, col, { ...o, q: Q(-.12) }); const sh = hip + .56; for (const e of [0, 1]) { const s = (e ? .38 : -.38) + lean * .05, g = air ? 2.5 : -L[e] * .9; sc.put('box', x + s, sh - .5 * (Math.cos(g) + 1) / 2, z - Math.sin(g) * .26, .17, .52, .19, tint(col, .12), { ...o, q: Q(g) }); }
  sc.put('box', x + lean * .09, hip + .66, z - .04, .44, .4, .42, skin, o); sc.put('box', x + lean * .09, hip + .9, z - .04, .5, .2, .48, cap, o); sc.put('box', x + lean * .09, hip + .9, z + .2, .34, .07, .26, cap, { ...o, b: .03 });
}
/** Une pièce debout qui tourne sur elle-même. */
export const coin = a => { const s = Math.SQRT1_2, Y = Math.sin(a / 2), W = Math.cos(a / 2); return [s * W, s * Y, -s * Y, s * W]; };
const HUES = [1, 2, 3, 5, 7], TINT = { aimant: 1, fusee: 7, double: 3, planche: 5 }, SAY = { aimant: 'Aimant', fusee: 'Fusée', double: 'Pièces doubles', planche: 'Planche' };

class Surf {
  constructor(g) { this.g = g; this.k = new Track(g.seed); this.me = new Runner(this.k); this.sc = new Scene(); this.sc.ground.mode = 3; this.sw = new Swipe(d => this.turn(d), 20); this.gh = {}; this.said = 0;  this.cx = 0; this.cy = 0; this.bits = []; this.tone = 0; this.toneT = 0; }
  close() { this.sc.close(); }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up(p) { this.sw.up(p); } cancel() { this.sw.up(); } key(e) { this.sw.key(e); if (e.key === ' ') this.turn(0); }
  turn(d) { const m = this.me; if (d === 1) m.go(1); else if (d === 3) m.go(-1); else if (d === 0) m.jump(); else m.duck(); }
  on(f, d) { if (Array.isArray(d)) { const G = this.gh[f] ??= { l: [] }; G.l.push(d); if (G.l.length > 20) G.l.shift(); } }
  lost(id) { const G = this.gh[id]; if (G) G.dead = true; this.g.fx.text(this.g.W / 2, this.g.area.y + 60, this.g.name(id) + ' est à terre', { size: 24, dur: 1.3 }); }
  tell(t, now) { const m = this.me, n = performance.now(); if (!now && n - this.said < 80) return; this.said = n; this.g.score(m.pts); this.g.cast([+t.toFixed(2), +m.x.toFixed(2), +m.y.toFixed(2), m.roll > m.t ? 1 : 0, (m.has('planche') ? 1 : 0) + (m.has('fusee') ? 2 : 0)]); }
  events() {
    const g = this.g, m = this.me; for (const e of m.ev) {
      if (typeof e === 'object' || e === 'ciel') { const n = performance.now(); this.tone = n - this.toneT < 420 ? Math.min(this.tone + 1, 14) : 0; this.toneT = n; g.note(this.tone + 3, { vol: .42 }); if (e.s) this.bits.push({ x: (e.l - 1) * LW, y: e.y + .8, z: 0, l: 0 }); continue; }
      if (e === 'saut') { g.sfx('swish', { vol: .5, rate: 1.3 }); g.buzz('tick'); } else if (e === 'roule') g.sfx('swish', { vol: .5, rate: .9 }); else if (e === 'va') { g.sfx('swish', { vol: .28, rate: 1.7 }); g.buzz('tick'); } else if (e === 'pose') g.sfx('drop', { vol: .25, rate: 1.4 });
      else if (e === 'frotte') { g.sfx('hit'); g.buzz('heavy'); g.fx.shake(12); } else if (e === 'pare') { g.sfx('boom', { vol: .6 }); g.buzz('heavy'); g.fx.shake(14); g.fx.text(g.W / 2, g.H * .5, 'Sauvé', { size: 34 }); }
      else if (e === 'mort') { g.sfx('crash'); g.fx.shake(22); this.fell = performance.now(); this.at = m.t; this.tell(m.t, true); g.out(); } else if (LAST[e]) { g.sfx('done'); g.buzz('click'); g.fx.text(g.W / 2, g.H * .42, SAY[e], { size: 32 }); }
    } m.ev.length = 0;
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me, sc = this.sc, { W, H } = g; fine.feel(dt); // image allégée si le téléphone peine
    if (t > 0 && g.live()) { m.to(t); this.events(); this.tell(t); } const now = Math.max(0, t), foe = m.dead || !g.plays ? g.foes().find(i => this.gh[i]?.l.length) : undefined, tt = foe !== undefined ? now - .15 : m.dead ? this.end ??= now : now, s = run(tt), v = speed(tt);
    let tx = m.x, ty = m.y; let fly = m.has('fusee') && !m.dead; if (foe !== undefined) { const p = this.past(foe, tt); tx = p[1]; ty = p[2]; fly = !!(p[4] & 2); } // tombé : on suit un autre
    this.cx = lerp(this.cx, (tx - 1) * LW * .72, Math.min(1, dt * 9)); this.cy = lerp(this.cy, ty * .55, Math.min(1, dt * 5)); const tall = W / H < 1;
    sc.view(this.cx, 1.35 + this.cy, tall ? -3.4 : -2.6, tall ? 9.6 : 8.2, .36, W, H, tall ? 1.12 : .86); sc.far = 118; sc.span = 24; sc.at = [0, 0, -14]; sc.bend = [.0026, Math.sin(s / 170) * .0022 + Math.sin(s / 67) * .0009, -4]; sc.clear(); this.world(s, tt, m);
    const f = tt * (4.4 + v * .34) * 1.5; if (g.plays && !m.dead) guy(sc, (m.x - 1) * LW, m.y, 0, PAL[SLOT[g.id]], f, { roll: m.roll > m.t && !m.air, air: m.air && !m.has('fusee'), lean: (m.l - m.x) * 3, board: m.has('planche') ? PAL[5] : null, jet: m.has('fusee'), a: m.safe > m.t && (t * 12 | 0) % 2 ? .5 : 1 });
    else if (this.fell) { const u = (performance.now() - this.fell) / 1000; if (u < 1) guy(sc, (m.x - 1) * LW, m.y + Math.max(0, u * 5 - u * u * 9), u * v * .8, PAL[SLOT[g.id]], u * 9, { roll: 1 }); }
    // Les autres courent en transparence juste à côté, jamais devant la caméra : cachés sur ma voie, dans le ciel, et dès que je vole.
    const tags = []; g.others.forEach((id, i) => {
      const G = this.gh[id]; if (!G?.l.length || G.dead) return; const own = id === foe, p = this.past(id, own ? tt : now - .13 - i * .055), x = (p[1] - 1) * LW, z = own ? 0 : .5 + i * .45; if (!own && (fly || p[4] & 2 || Math.abs(p[1] - tx) < .7)) return;
      guy(sc, x, p[2], z, own ? PAL[SLOT[id]] : tint(PAL[SLOT[id]], T.dark ? -.25 : .3), f + i, { roll: p[3] && p[2] < .3, air: p[2] % TOP > .2 && !(p[4] & 2), board: p[4] & 1 ? PAL[5] : null, jet: !!(p[4] & 2), a: own ? 1 : .5 }); if (own || t < 3.5) tags.push([id, x, p[2] + 2.3, z]);
    });
    if (!sc.render(c, fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 });
    const A = g.area, y = A.y - (g.land ? 8 : 12), e = g.land ? 18 : 34, gr = c.createLinearGradient(0, y, 0, y + e); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, e);
    if (t > 0) for (const [id, x, h, z] of tags) { const q = sc.spot(x, h, z); c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), q.x, q.y); text(c, g.name(id), q.x, q.y, 13, g.color(id), { w: 700 }); }
    if (!m.dead) Object.keys(LAST).filter(k => m.has(k)).forEach((k, i) => { const x = g.sl + 16, y = A.y + A.h - 40 - i * 46; c.fillStyle = T.panel; rrect(c, x, y, 122, 38, 10); c.fill(); gift(c, k, x + 19, y + 19, 12); c.fillStyle = T.cell; rrect(c, x + 40, y + 16, 72, 6, 3); c.fill(); c.fillStyle = COL[TINT[k]]; rrect(c, x + 40, y + 16, 72 * clamp((m.on[k] - m.t) / LAST[k], 0, 1), 6, 3); c.fill(); });
    if (g.plays) { const x = W - g.sr - 16, y = A.y + 20; c.fillStyle = COL[3]; c.beginPath(); c.arc(x - 9, y, 9, 0, 7); c.fill(); text(c, String(m.coins), x - 25, y + 1, 19, T.ink, { w: 800, al: 'right' }); }
    if (t > .2 && t < 3 && g.plays) aide(c, 'Glisse pour bouger', W / 2, A.y + A.h * .88);
  }
  past(id, t) { const l = this.gh[id].l; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.4); return [t, lerp(a[1], b[1], k), Math.max(0, lerp(a[2], b[2], k)), a[3], b[4]]; } return l[0]; }
  world(s, t, m) {
    const sc = this.sc, D = T.dark, floor = rgb(D ? '#2B2F37' : '#C3C8D0'), bed = rgb(D ? '#3E4450' : '#A9B0BB'), rail = rgb(D ? '#7C828D' : '#7A818D'), wood = rgb(D ? '#454B57' : '#9AA1AD'), side = rgb(D ? '#22252C' : '#DADDE2'), post = rgb(D ? '#5A6170' : '#59606D'), far = 112, put = (...a) => sc.put(...a);
    for (let z = -7 - s % 7 + 7; z < far; z += 7) { // sol, traverses, rails, murets, immeubles
      const n = Math.round((s + z) / 7), Z = -z; put('box', 0, -.5, Z, 7.3, .5, 7.02, floor, { b: 0 }); for (const e of [-9.2, 9.2]) put('box', e, -.52, Z, 11.2, .5, 7.02, side, { b: 0 });
      for (const l of [-1, 0, 1]) { for (const e of [-.62, .62]) put('box', l * LW + e, .03, Z, .11, .11, 7.02, rail, { b: 0 }); if (z < 70) for (let j = 0; j < 4; j++) put('box', l * LW, -.02, Z + 2.6 - j * 1.75, 1.72, .07, .42, wood, { b: 0 }); }
      const r = (n * 7919) % 97; for (const e of [-1, 1]) {
        put('box', e * 3.95, 0, Z, .34, .75 + (r % 3) * .06, 7.02, bed, { b: .04 }); const q = (n * 31 + (e > 0 ? 17 : 0)) % 23, col = PAL[HUES[q % 5]];
        if (n % 2 === (e > 0 ? 1 : 0)) { const h = 3 + q % 7 * 1.15; put('box', e * (8.4 + q % 3 * .8), 0, Z, 5.2, h, 5.4, q % 4 ? tint(col, D ? -.3 : .28) : rgb(D ? '#3A404B' : '#EEF0F2'), { b: .1, pat: 1 }); if (q % 3 === 0) put('box', e * 8.4, h, Z, 1.4, .8, 1.4, bed); }
        else { put('cyl', e * 5.6, 0, Z, .24, 1.2, .24, rgb('#7A5A44')); put(q % 2 ? 'ball' : 'cone', e * 5.6, .9, Z, 1.7, q % 2 ? 1.7 : 2.4, 1.7, rgb(D ? '#4E7F8C' : '#7DB3C1')); }
      }
      if (n % 9 === 0) { for (const e of [-1, 1]) put('box', e * 3.95, 0, Z, .4, 6.6, .4, post); put('box', 0, 6.4, Z, 8.4, .5, .5, post); put('box', 0, 5.2, Z + .1, 2.6, 1.1, .16, PAL[HUES[n % 5]]); }
    }
    this.k.until(s + 170); let from = 0; while (this.k.o[from] && this.k.o[from].b < s - 60) from++;
    for (let i = from; i < this.k.o.length; i++) {
      const o = this.k.o[i], z = o.a - s, x = (o.l - 1) * LW; if (z > far + 40) break; if (o.k !== 'train' && (z < -9 || z > far)) continue;
      if (o.k === 'bas') { // un muret plein, posé par terre : rien ne passe dessous
        put('box', x, 0, -z, 2.12, .2, .84, dark, { b: .04 }); put('box', x, .12, -z, 2.04, .7, .5, PAL[1], { b: .07 }); for (const e of [-.68, 0, .68]) put('box', x + e, .16, -z + .03, .34, .6, .5, white, { b: .03 });
      } else if (o.k === 'haut') { // un portique : la moitié basse est grande ouverte, une flèche montre par où passer
        for (const e of [-1, 1]) put('box', x + e, 0, -z, .14, 2.9, .24, dark); put('box', x, 1.3, -z, 2.04, 1.5, .26, PAL[2], { b: .08 }); put('box', x, 1.2, -z + .02, 2.08, .16, .3, PAL[3], { b: .03 });
        put('box', x, 1.6, -z + .06, .2, .98, .24, white, { b: .03 }); for (const e of [-1, 1]) put('box', x, 1.52, -z + .06, .2, .6, .24, white, { b: .03, q: tilt(0, 1, e * .85) });
      }
      else if (o.k === 'cadeau') { if (m.got.has(o)) continue; const a = t * 3, y = .75 + Math.sin(t * 4) * .12, col = PAL[TINT[o.g]]; put('box', x, y, -z, .95, .95, .95, col, { b: .16, yaw: a }); put('halo', x, y + .5, -z, 3.2, 1, 3.2, tint(col, .2), { pat: 6, a: .5 }); put('box', x, y + .38, -z, 1.02, .2, 1.02, white, { b: .04, yaw: a }); }
      else { // les trains qui arrivent roulent vers nous
        const adv = o.m ? o.m * Math.max(-60, z) : 0, Z = -(z + adv), L = o.len; if (-Z > far + 10 || Z - L > 14) continue; const col = PAL[HUES[o.c]], cars = Math.max(1, Math.round(L / 9)), q = L / cars;
        for (let j = 0; j < cars; j++) { const zz = Z - q * (j + .5); if (-zz > far + 8 || zz > 16) continue; put('box', x, .22, zz, 1.98, TOP - .22, q - .22, col, { b: .16 }); put('box', x, 0, zz, 1.88, .4, q - .3, dark, { b: .05 }); put('box', x, 1.35, zz, 2.02, .72, q - 1.3, dark, { b: .04 }); for (let w = 0; w < 3; w++) put('box', x, 1.42, zz + (w - 1) * q * .29, 2.05, .58, q * .2, rgb(D ? '#C9D6DD' : '#E8F1F4'), { b: .03 }); put('box', x, TOP - .02, zz, 1.3, .06, q - 1, tint(col, -.2), { b: .02 }); }
        put('box', x, 1.3, Z + .02, 1.55, .85, .12, o.m ? rgb('#FFF3C4') : dark, { b: .05, pat: o.m ? 4 : 0 }); for (const e of [-.68, .68]) put('box', x + e, .55, Z + .04, .3, .22, .1, o.m ? [1, .95, .7] : rgb('#868C96'), { b: .05, pat: o.m ? 4 : 0 }); if (o.m) put('halo', x, .7, Z + .4, 4.4, 1, 4.4, [1, .92, .6], { pat: 6, a: .35 });
        if (o.ramp) { const a = Math.atan2(TOP, RAMP); for (let j = 1; j < 6; j++) put('box', x, 0, Z + RAMP * (1 - (j + .5) / 6), 1.64, TOP * j / 6, RAMP / 6 + .02, dark, { b: .02 }); put('box', x, TOP / 2 - .22, Z + RAMP / 2, 1.8, .22, Math.hypot(TOP, RAMP), PAL[3], { b: .05, q: tilt(1, 0, a) }); for (const e of [.25, .5, .75]) put('box', x, TOP * e - .06, Z + RAMP * (1 - e), 1.5, .1, .5, white, { b: .02, q: tilt(1, 0, a) }); }
      }
    }
    const spin = t * 4, gold = PAL[3], mag = m.has('aimant') && !m.dead; for (let i = m.cf; i < this.k.c.length; i++) { const o = this.k.c[i], z = o.s - s; if (z > 130) break; if (z > 95 || m.got.has(o) || z < -4) continue; const pull = mag && z < 7 ? clamp((7 - z) / 5, 0, 1) ** 2 : 0; put('cyl', lerp((o.l - 1) * LW, (m.x - 1) * LW, pull), lerp(o.y + .55, m.y + .7, pull), -z, .62, .14, .62, gold, { b: .04, q: coin(spin + o.s * .3) }); }
    if (m.has('fusee') && !m.dead) for (let n = Math.ceil(s / 2.3); n < (s + 80) / 2.3; n++) { const l = this.k.sky(n); if (l >= 0) put('cyl', (l - 1) * LW, 6.9, -(n * 2.3 - s), .62, .14, .62, gold, { b: .04, q: coin(spin + n * .5) }); }
    this.bits = this.bits.filter(b => (b.l += .05) < 1); for (const b of this.bits) for (let j = 0; j < 4; j++) { const z = .16 * (1 - b.l); put('box', b.x + Math.cos(j * 1.57 + .8) * b.l * .9, b.y + b.l * .6, b.z + Math.sin(j * 1.57 + .8) * b.l * .5, z, z, z, gold, { pat: 4 }); }
  }
}
function gift(c, k, x, y, r) {
  c.fillStyle = COL[TINT[k]]; rrect(c, x - r, y - r, 2 * r, 2 * r, r * .4); c.fill(); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = r * .28; c.lineCap = 'butt'; c.beginPath();
  if (k === 'aimant') { c.moveTo(x - r * .5, y - r * .6); c.lineTo(x - r * .5, y); c.arc(x, y, r * .5, Math.PI, 0, true); c.lineTo(x + r * .5, y - r * .6); c.stroke(); } else if (k === 'fusee') { c.moveTo(x, y - r * .7); c.lineTo(x + r * .45, y + r * .35); c.lineTo(x - r * .45, y + r * .35); c.fill(); } else if (k === 'planche') { c.save(); c.translate(x, y); c.rotate(-.5); rrect(c, -r * .7, -r * .2, r * 1.4, r * .4, r * .2); c.fill(); c.restore(); } else text(c, '×2', x, y + 1, r * 1.05, '#16181D', { w: 800 });
}
