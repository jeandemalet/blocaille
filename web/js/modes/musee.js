// Le musée, la nuit : un gardien et sa lampe, des voleurs déguisés en vase, en caisse ou en plante. On ne court que dans le noir.
import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, o as O } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, dist, turn, tint, TAU, T, COL, SLOT, text, clamp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, stone } from './cogne.js';
import { chip } from './tumulte.js';

const SECS = 108, V = 3.7, VG = 4.3, HALF = .56, FAR = 8, HIT = 2.1, GEMS = 3, HOLD = 3.4, KINDS = 8, WHITE = [1, 1, 1], INK = rgb('#16181D'), r2 = v => Math.round(v * 100) / 100, turns = n => n * (n < 3 ? 2 : 1);
/** Une nuit par garde, tirée au sort : ce qui change ce soir, dit pendant que le gardien attend. */
const NIGHTS = { lampe: ['Ce soir, une lampe énorme', 3], pile: ['Ce soir, la pile faiblit', 8], automates: ['Ce soir, deux objets marchent seuls', 7], diamant: ['Ce soir, un gros diamant', 5], pareil: ['Ce soir, tout se ressemble', 6] }, FAKE = 90, BIGV = 6, DIG = 1.5;
const evening = (W, seed, k) => { W.eve = sac(seed, Object.keys(NIGHTS), 5, 51)[k % 5]; W.half = W.eve === 'lampe' ? .95 : HALF; W.same = W.eve === 'pareil' ? rng(mix(seed, 7400 + k)).int(KINDS) : null; W.out = false; for (const i of [FAKE, FAKE + 1]) W.b.delete(i); return W.eve; };
/** La pile faiblit : la lampe s'éteint une seconde et demie sur cinq. */
const dark = (W, t, open) => { const u = W.eve === 'pile' && t > open ? (t - open) % 5 : 0; W.out = u > 3.4; return u > 2.9 && u <= 3.4 && u % .16 < .08; };
/** Ce qu'un objet montre ce soir. */
const lookOf = (W, k) => W.same === null || W.same === undefined ? k : W.same + 8 * (k >> 3);
/** La salle : des objets posés au sort. look : sa forme, puis sa couleur. */
const room = (seed, n) => {
  const R = 11 + n * .55, r = rng(mix(seed, 7300)), l = []; for (let i = 0; i < 900 && l.length < 24 + n * 3; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 1.1), x = Math.cos(a) * d, z = Math.sin(a) * d; if (d < 2.2 || l.some(o => Math.hypot(o.x - x, o.z - z) < (l.length % 3 ? 1.75 : 2.6))) continue; l.push({ x, z, r: .6, look: r.int(KINDS) + 8 * r.int(3), yaw: r() * TAU }); }
  return Object.assign(new World({ R, acc: 46, v: V, cool: 1, auto: false, fix: true, walls: l }), {
    things: l, pace(b) { return b.id === this.guard ? this.held ? 0 : VG : V; }, press(b) { const G = b.id === this.guard; if (G && this.held) return; b.cd = G ? .8 : 1.6; this.ev.push([G ? 'coup' : 'mue', b]); },
    // Un voleur immobile arrête le gardien comme le ferait un vrai vase.
    pair(a, b) { if (a.id !== this.guard) [a, b] = [b, a]; if (a.id !== this.guard) return; const x = a.x - b.x, z = a.z - b.z, d = Math.hypot(x, z) || .01, q = a.r + .6 - d; if (q > 0) { a.x += x / d * q; a.z += z / d * q; } },
  });
};
/** Ce que la lampe éclaire : devant, pas trop loin, et rien entre les deux. */
const beam = (W, G, o, m = 0) => { const d = dist(G, o); return !W.out && d < FAR + m && (d < 1.5 || Math.abs(turn(G.dir, Math.atan2(o.z - G.z, o.x - G.x))) < (W.half ?? HALF) + m * .16); };
const lit = (W, G, o) => beam(W, G, o) && W.things.every(w => { if (w.off || w === o) return true; const dx = o.x - G.x, dz = o.z - G.z, q = dx * dx + dz * dz || 1, k = ((w.x - G.x) * dx + (w.z - G.z) * dz) / q; return k <= 0 || k >= .94 || Math.hypot(w.x - G.x - dx * k, w.z - G.z - dz * k) > .42; });

const ART = P('M8 2H16V5H14.500V7.500Q20.500 9.500 20.500 15.500Q20.500 22 12 22Q3.500 22 3.500 15.500Q3.500 9.500 9.500 7.500V5H8Z', 'R') + O(9.300, 14, 2.4, 'W') + O(14.700, 14, 2.4, 'W') + O(10.100, 14.300, 1.200, 'K') + O(15.500, 14.300, 1.200, 'K');
export const musee = solo({
  id: 'musee', name: 'Le musée', secs: SECS, min: 2, rule: 'Déguisé en objet, vole les joyaux dans le noir. Dans la lumière, ne bouge plus.', art: ART, demo: reel(() => musee, { n: 3, span: 10, seed: 4, from: 4 }),
  how: 'Chacun son tour garde le musée avec une lampe. Les autres ont l\'air d\'un vase, d\'une caisse ou d\'une plante, et rien ne les distingue tant qu\'ils ne bougent pas. Un joyau vaut deux points. Le bouton du voleur copie l\'objet le plus proche. Celui du gardien frappe : quatre points pour un voleur, un de moins pour un objet cassé. Chaque garde a sa nuit : une lampe énorme, une pile qui faiblit, deux objets qui marchent tout seuls, un gros diamant à six points qu\'il faut le temps de décrocher, ou une salle où tout se ressemble.',
  server(s, k) {
    const W = room(s.seed, s.ids.length), T1 = SECS / turns(s.ids.length), order = s.rng.shuffle([...s.ids]), gems = []; let n = -1, next = 0, open = 0, stun = 0;
    const put = i => { if (i === GEMS && W.eve !== 'diamant') return; let p = null, top = -1; for (let c = 0; c < 8; c++) { const [x, z] = W.spot(s.rng, 1.35), q = Math.min(9, ...gems.filter(Boolean).map(e => Math.hypot(e.x - x, e.z - z)), ...W.l.map(b => Math.hypot(b.x - x, b.z - z) * 1.4)); if (q > top) { top = q; p = { x, z }; } } gems[i] = p; s.all({ j: [i, r2(p.x), r2(p.z)] }); }; const fakes = [];
    const J = judge(s, k, W, {
      body: () => ({ r: .5 }), fresh: () => ({ look: lookOf(W, s.rng.pick(W.things).look), dig: 0 }), born: b => ({ h: b.look }), spot: id => id === W.guard ? [0, 0] : W.spot(s.rng, 1.2), dead(id, by) { if (by !== null) s.add(by, 4); }, init() { for (let i = 0; i < GEMS; i++) put(i); },
      ev(e) {
        const b = e[1]; if (e[0] === 'mue') { const o = [...W.things].filter(w => !w.off).sort((x, y) => dist(x, b) - dist(y, b))[0]; b.look = lookOf(W, o.look); s.all({ v: [b.id, b.look] }); return; } if (e[0] !== 'coup') return;
        let o = null, q = HIT; const see = f => { const d = dist(b, f); if (d < q && Math.abs(turn(b.dir, Math.atan2(f.z - b.z, f.x - b.x))) < 1) { q = d; o = f; } }; for (const w of W.things) if (!w.off) see(w); for (const f of W.l) if (f !== b && f.safe < W.t) see(f);
        if (!o) s.all({ c: b.id }); else if (o.id >= FAKE) { o.on = false; stun = s.t() + 1.3; s.add(b.id, -1); s.all({ c: b.id, z: 1 }); s.all({ x: o.id, by: b.id, at: 0, left: 0 }); } else if (o.id === undefined) { o.off = true; stun = s.t() + 1.3; s.add(b.id, -1); s.all({ c: b.id, f: W.things.indexOf(o) }); } else { s.all({ c: b.id, k: o.id }); J.kill(o.id, b.id); }
      },
      tick(t, dt) {
        if (t >= next) { let id, c = 0; do id = order[++n % order.length]; while (!s.alive().includes(id) && ++c < 9); next = (n + 1) * T1; open = t + HOLD; stun = 0; W.guard = id; evening(W, s.seed, n); fakes.length = 0; gems[GEMS] = null; for (const w of W.things) w.off = false; s.all({ r: id, e: r2(next), o: r2(open) }); for (const i of s.alive()) J.birth(i); if (W.eve === 'diamant') put(GEMS); if (W.eve === 'automates') for (const i of [FAKE, FAKE + 1]) { const [x, z] = W.spot(s.rng, 1.2), o = W.add(i, x, z, { r: .5, look: lookOf(W, s.rng.pick(W.things).look), next: 0 }); fakes.push(o); s.all({ b: [i, r2(x), r2(z), 0], h: o.look }); } }
        dark(W, t, open); for (const o of fakes) if (o.on && t > o.next) { o.next = t + .7 + s.rng() * 1.6; o.a = s.rng() < .38 ? null : Math.hypot(o.x, o.z) > W.R - 2.5 ? Math.atan2(-o.z, -o.x) + s.rng() - .5 : s.rng() * TAU; } W.held = t < open || t < stun; const G = W.b.get(W.guard); if (W.held && G) G.vx = G.vz = 0;
        for (const b of W.l) if (b.id !== W.guard && b.id < FAKE) gems.forEach((e, i) => { const big = i === GEMS; if (!e || Math.hypot(e.x - b.x, e.z - b.z) >= 1) { if (big) b.dig = 0; return; } if (big && (b.dig += dt) < DIG) return; gems[i] = null; s.add(b.id, big ? BIGV : 2); s.all({ g: [i, b.id] }); if (!big) s.after(2.4, () => put(i)); });
      },
    }); return J;
  },
  client: (g, k) => new Museum(g, k),
  bot(b) {
    const W = room(b.seed, b.ids.length), gems = [], slow = .06 + (1 - b.level) * .5; let open = 0, goal = null, till = 0, see = null, fear = 0, still = 0, prey = null, strike = 0, last = 0, turnNo = -1; return pilot(b, {}, W, (me, l, t) => {
      dark(W, t, open);
      const G = W.b.get(W.guard); if (!G) return [null, false];
      if (me === G) {
        if (t < open) return [null, false]; const seen = l.filter(o => Math.hypot(o.vx, o.vz) > .7 && lit(W, me, o)).sort((x, y) => dist(x, me) - dist(y, me))[0]; if (seen && (prey || b.rng() < .25 + b.level * .5)) prey = { x: seen.x, z: seen.z, t };
        if (prey && t - prey.t > 3.5) prey = null; const q = prey ?? goal, d = q ? dist(q, me) : 0; if (prey && d < 1.75 && t > strike) { const a = Math.atan2(prey.z - me.z, prey.x - me.x); if (Math.abs(turn(me.dir, a)) < .8) { strike = t + 1; const f = W.l.some(o => o !== me && dist(o, prey) < .9) || b.rng() > b.level * .8; prey = null; return [a, f]; } return [a, false]; }
        if (!q || d < 1.2 || t > till) { till = t + 5; const e = b.rng() < .7 && b.rng.pick(gems.filter(Boolean)); if (e) goal = { x: e.x + (b.rng() - .5) * 3, z: e.z + (b.rng() - .5) * 3 }; else { const [x, z] = W.spot(b.rng, 1.2); goal = { x, z }; } return [last = me.dir + (b.rng() - .5) * 3, false]; } return [Math.atan2(q.z - me.z, q.x - me.x), false];
      }
      const hold = t < open, d = dist(me, G), watch = !hold && (lit(W, G, me) || beam(W, G, me, 2.5) && b.rng() < b.level); if (watch) { fear ||= t; if (t - fear > slow) { if (!still) still = t; const spotted = d < 2.6 && Math.abs(turn(G.dir, Math.atan2(me.z - G.z, me.x - G.x))) < .3 && Math.hypot(G.vx, G.vz) > 1; if (spotted && b.rng() < .16) return [Math.atan2(me.z - G.z, me.x - G.x), false]; if (t - still < 4 || d < 5) return [null, false]; } } else if (t - fear > .35) { fear = 0; still = 0; }
      const e = gems.filter(Boolean).sort((x, y) => dist(x, me) - dist(y, me) - (hold ? 0 : (dist(x, G) - dist(y, G)) * .7))[0]; if (e === gems[GEMS] && e && dist(me, e) < .7) return [null, false]; if (!e) return [null, false]; return [Math.atan2(e.z - me.z, e.x - me.x), dist(me, e) > 3 && b.rng() < .004];
    }, { on(d) { if (d.x >= FAKE) W.b.delete(d.x); if (d.r !== undefined) { evening(W, b.seed, ++turnNo); gems[GEMS] = null; W.guard = d.r; open = d.o; for (const w of W.things) w.off = false; prey = goal = null; fear = still = 0; } if (d.j) gems[d.j[0]] = { x: d.j[1], z: d.j[2] }; if (d.g) gems[d.g[0]] = null; if (d.f !== undefined) W.things[d.f].off = true; } });
  },
});
const HUES = [['#C5402D', '#E4AF33', '#6A5196'], ['#4B9AB3', '#7FA8B8', '#5E6E8C'], ['#B98A55', '#8C5B3E', '#A9B0BB'], ['#D5D9E0', '#B9BFC9', '#D2BC8E'], ['#D5D9E0', '#C9A27E', '#8E96A4'], ['#DE7B34', '#2C54A6', '#E39590'], ['#2C54A6', '#C5402D', '#4B9AB3'], ['#8C5B3E', '#7A4A5E', '#5A6170']].map(l => l.map(rgb)), WOOD = rgb('#7D5A40'), CLAY = rgb('#C9764E');
/** Un objet du musée. up : il sautille ; q : un peu écrasé. */
const thing = (sc, look, x, z, a, { up = 0, col = null, dim = 1 } = {}) => {
  const k = look % 8, h = col ?? HUES[k][look >> 3], put = craft(sc, x, up, z, a, 1), o = { a: dim }, p = (m, f, y, d, w, H, D, c, e) => put(m, f, y, d, w, H, D, c, { ...o, ...e });
  if (k === 0) { p('cyl', 0, 0, 0, .6, .12, .6, tint(h, -.3), { b: .03 }); p('ball', 0, .56, 0, 1.06, 1.06, 1.06, h, { b: 0 }); p('cyl', 0, .98, 0, .46, .3, .46, h, { b: .03 }); p('cyl', 0, 1.24, 0, .68, .1, .68, tint(h, .35), { b: .03 }); }
  else if (k === 1) { p('cyl', 0, 0, 0, .74, .5, .74, CLAY, { b: .05 }); p('cyl', 0, .46, 0, .86, .12, .86, tint(CLAY, .2), { b: .03 }); p('ball', 0, .95, 0, .9, .95, .9, h, { b: 0 }); for (let i = 0; i < 4; i++) p('ball', Math.cos(i * 1.57 + .4) * .33, .82 + i % 2 * .22, Math.sin(i * 1.57 + .4) * .33, .56, .6, .56, tint(h, i % 2 ? .18 : -.12), { b: 0 }); }
  else if (k === 2) { p('box', 0, 0, 0, 1.02, .98, 1.02, h, { b: .06 }); for (const y of [.1, .74]) p('box', 0, y, 0, 1.08, .16, 1.08, tint(h, -.22), { b: .04 }); p('box', 0, .95, 0, .8, .08, .22, tint(h, .25), { b: .02 }); }
  else if (k === 3) { p('box', 0, 0, 0, .92, .5, .92, stone(), { b: .06 }); p('cyl', 0, .5, 0, .7, .3, .5, h, { b: .1 }); p('cyl', 0, .74, 0, .28, .2, .28, h, { b: .03 }); p('ball', 0, 1.14, 0, .56, .64, .56, h, { b: 0 }); p('box', .26, 1.06, 0, .14, .16, .12, h, { b: .03 }); }
  else if (k === 4) { p('box', 0, 0, 0, 1, .16, 1, tint(h, -.14), { b: .04 }); p('cyl', 0, .16, 0, .7, 1.05, .7, h, { b: .03 }); p('box', 0, 1.2, 0, .96, .16, .96, tint(h, .2), { b: .04 }); }
  else if (k === 5) { for (let i = 0; i < 3; i++) p('box', Math.cos(i * TAU / 3) * .32, 0, Math.sin(i * TAU / 3) * .32, .15, .72, .15, WOOD, { b: .03 }); p('cyl', 0, .68, 0, 1.04, .22, 1.04, h, { b: .08 }); }
  else if (k === 6) { p('cyl', 0, 0, 0, .74, .12, .74, WOOD, { b: .03 }); p('cyl', 0, .1, 0, .16, .3, .16, WOOD, { b: 0 }); p('ball', 0, .82, 0, .98, .98, .98, h, { b: 0 }); p('cyl', 0, .78, 0, 1.12, .07, 1.12, rgb(COL[3]), { b: .02 }); }
  else { p('cyl', 0, 0, 0, .86, 1.1, .86, h, { b: .1 }); for (const y of [.2, .8]) p('cyl', 0, y, 0, .93, .12, .93, tint(h, -.35), { b: .02 }); p('cyl', 0, 1.06, 0, .7, .06, .7, tint(h, .25), { b: .02 }); }
};
/** Les pieds et les yeux qu'un voleur ne montre qu'en courant. */
const legs = (sc, x, z, a, t, up, col) => { const put = craft(sc, x, 0, z, a, 1); for (const d of [-.24, .24]) { put('box', Math.sin(t * 15 + (d > 0 ? 0 : Math.PI)) * .24, 0, d, .36, .18, .26, tint(col, -.2), { b: .05 }); put('ball', .5, .62 + up, d * .8, .3, .36, .28, WHITE, { b: 0 }); put('ball', .62, .7 + up, d * .78, .14, .2, .15, INK, { b: 0 }); } };

class Museum extends Ring {
  constructor(g, k) { super(g, k, room(g.seed, g.ids.length), true); this.W.held = true; this.gems = []; this.turnNo = -1; evening(this.W, g.seed, 0); this.dawn = 0; this.stun = 0; this.shift = 0; this.cuts = 0; this.marks = []; this.away = []; }
  body() { return { r: .5 }; } born(b, d) { b.look = d.h ?? 0; }
  get view() { const G = this.W.b.get(this.W.guard); return this.demo && G ? G : super.view; }
  get boss() { return this.W.guard === this.g.id; }
  hear(d, now) {
    const { g, W } = this, mid = g.area.x + g.area.w / 2, y = g.area.y + g.area.h * .3; if (d.v) { const b = W.b.get(d.v[0]); if (b) { b.look = d.v[1]; b.pop = now; if (b.id === g.id) { g.sfx('pop', { vol: .6 }); g.buzz('tick'); } } }
    if (d.j) this.gems[d.j[0]] = { x: d.j[1], z: d.j[2], t: now }; if (d.g) { const e = this.gems[d.g[0]]; this.gems[d.g[0]] = null; if (e) { this.marks.push({ ...e, t: now }); g.sfx('done', { vol: d.g[1] === g.id ? .8 : .4 }); if (d.g[1] === g.id) { const big = d.g[0] === GEMS; g.gain(big ? BIGV : 2, mid, y, { size: big ? 50 : 32 }); g.buzz(big ? 'heavy' : 'click'); if (big) chord(4, 7, 1); } else if (d.g[0] === GEMS) g.fx.text(mid, y + 40, g.name(d.g[1]) + ' a le diamant', { size: 22, color: COL[5] }); } }
    if (d.r !== undefined) { evening(W, g.seed, ++this.turnNo); this.gems[GEMS] = null; W.guard = d.r; this.dawn = d.o; this.shift = d.e; this.stun = 0; for (const w of W.things) w.off = false; this.th.off(); this.th.icon = this.boss ? 'knife' : 'loop'; g.sfx('go', { vol: .6 }); g.buzz(this.boss ? 'heavy' : 'click'); }
    if (d.c !== undefined) { const b = W.b.get(d.c); if (b) b.cut = now; if (d.z) { this.stun = g.t() + 1.3; if (this.boss) { g.gain(-1, mid, y, { size: 34, color: COL[1] }); g.buzz('twice'); } } g.sfx('swish', { vol: d.c === g.id ? .7 : .35 }); if (d.f !== undefined) { const w = W.things[d.f]; w.off = true; this.stun = g.t() + 1.3; this.boom(w.x, .6, w.z, HUES[w.look % 8][w.look >> 3], 20, 6, .34); g.sfx('crash', { vol: .7 }); if (this.boss) { g.gain(-1, mid, y, { size: 34, color: COL[1] }); g.buzz('twice'); } } }
  }
  fell(b, d) { if (b.id >= FAKE) { this.W.b.delete(b.id); this.boom(b.x, .6, b.z, HUES[b.look % 8][b.look >> 3], 20, 6, .34); if (!this.demo) this.g.fx.text(this.g.area.x + this.g.area.w / 2, this.g.area.y + 40, 'Un automate', { size: 22, dur: 1.4 }); return; } this.boom(b.x, .7, b.z, this.col(b.id), 24, 7, .36); if (d.by === this.g.id) { chord(3, 6, .9); this.g.gain(4, this.g.area.x + this.g.area.w / 2, this.g.area.y + this.g.area.h * .3, { size: 42 }); } if (!this.demo && d.by !== null) this.g.fx.text(this.g.area.x + this.g.area.w / 2, this.g.area.y + 40, this.g.name(b.id) + ' est pris', { size: 22, dur: 1.4 }); }
  /** Le noir, percé par la lampe ; chaque objet y fait son ombre. */
  night(c) {
    const { W, sc, g } = this, G = W.b.get(W.guard), boss = this.boss && !this.demo, t = Math.max(0, g.t()), blind = boss && t < this.dawn; if (!G) return; const shape = (far, half) => {
      const l = [], solid = [...W.things.filter(w => !w.off), ...W.l.filter(b => b !== G)].filter(w => dist(w, G) < far + 1), ray = a => { let d = far; const x = Math.cos(a), z = Math.sin(a); for (const w of solid) { const u = w.x - G.x, v = w.z - G.z, k = u * x + v * z; if (k <= 0) continue; const m = Math.abs(u * z - v * x); if (m < .46) d = Math.min(d, k + 1.05); } return d; }; const near = 1.7, at = (a, d) => { const p = sc.spot(G.x + Math.cos(a) * d, 0, G.z + Math.sin(a) * d); l.push([p.x, p.y]); };
      if (G.on && t >= this.dawn - .1 && !W.out && !this.blink) for (let i = 0; i <= 64; i++) { const a = G.dir - half + i / 64 * half * 2; at(a, Math.max(near, ray(a))); } for (let i = 0; i <= 28; i++) at(G.dir + half + i / 28 * (TAU - half * 2), near); return l;
    };
    const W1 = g.W + 60, H1 = g.H + 60, layer = (l, al) => { c.fillStyle = `rgba(13,15,22,${al})`; c.beginPath(); c.rect(-30, -30, W1, H1); if (l) { l.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); } c.fill('evenodd'); }; if (this.demo) { layer(shape(FAR, HALF), .5); return; } if (blind) return layer(null, .97); const D = boss ? T.dark ? .86 : .84 : T.dark ? .56 : .46; const half = W.half ?? HALF; layer(shape(FAR + .9, half + .07), D * .6); layer(shape(FAR, half), D * .62);
  }
  finish(c) { if (this.demo) { super.finish(c); this.night(c); return; } const l = this.tag; this.tag = []; super.finish(c); const A = this.g.area; c.save(); c.beginPath(); c.rect(-30, A.y - 2, this.g.W + 60, this.g.H - A.y + 40); c.clip(); this.night(c); c.restore(); this.tag = l; this.signs(c); }
  /** Au-dessus du noir : les noms permis, les joyaux, les alertes. */
  signs(c) {
    const { g, sc, W } = this, now = performance.now(), A = g.area, boss = this.boss, t = Math.max(0, g.t()), mid = A.x + A.w / 2; if (!boss || t >= this.dawn) for (const [id, x, y, z] of this.tag) { const p = sc.spot(x, y, z), s = id === g.id ? 'Toi' : g.name(id); if (p.y < A.y || p.y > g.H) continue; c.font = '700 14px Lexend, sans-serif'; const w = c.measureText(s).width + 16; c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.roundRect(p.x - w / 2, p.y - 12, w, 23, 7); c.fill(); text(c, s, p.x, p.y + .5, 14, SLOT[id] === 3 || SLOT[id] === 4 ? '#16181D' : '#fff', { w: 700 }); }
    if (!boss || t >= this.dawn) for (const [i, e] of this.gems.entries()) if (e) { const big = i === GEMS, p = sc.spot(e.x, .75 + Math.sin(now / 300 + e.x) * .1, e.z), s = big ? 19 : 9; if (p.y < A.y + 12) continue; if (big && this.me?.on && !boss) { const m = this.me, u = clamp(((m.dig ?? 0)) / DIG, 0, 1); if (u > 0) { c.strokeStyle = '#ffffff55'; c.lineWidth = 6; c.beginPath(); c.arc(p.x, p.y, 30, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, 30, -Math.PI / 2, -Math.PI / 2 + u * TAU); c.stroke(); } } c.fillStyle = big ? '#7FD0EA' : COL[3]; c.beginPath(); c.moveTo(p.x, p.y - s); c.lineTo(p.x + s * .8, p.y); c.lineTo(p.x, p.y + s); c.lineTo(p.x - s * .8, p.y); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(p.x, p.y - s); c.lineTo(p.x, p.y + s); c.lineTo(p.x - s * .8, p.y); c.fill(); }
    this.marks = this.marks.filter(e => now - e.t < 1500); for (const e of this.marks) { const u = (now - e.t) / 1500, p = sc.spot(e.x, .3, e.z), x = clamp(p.x, A.x + 26, A.x + A.w - 26), y = clamp(p.y, A.y + 40, A.y + A.h - 26), out = x !== p.x || y !== p.y; c.globalAlpha = 1 - u; c.strokeStyle = c.fillStyle = COL[3]; c.lineWidth = 4; if (out) { const a = Math.atan2(p.y - y, p.x - x); c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -12); c.lineTo(-8, 12); c.fill(); c.restore(); } else { c.beginPath(); c.arc(x, y, 12 + u * 46, 0, 7); c.stroke(); } c.globalAlpha = 1; }
    const G = W.b.get(W.guard); if (!G) return; if (t < this.dawn) { const n = Math.ceil(this.dawn - t); if (boss) { text(c, 'Tu gardes le musée', mid, A.y + A.h * .4, 30, '#fff', { w: 800, max: A.w - 30 }); text(c, String(n), mid, A.y + A.h * .4 + 62, 64, '#fff', { w: 800 }); } else if (g.plays) { const s = `${g.name(W.guard)} arrive dans ${n}`; c.font = '700 20px Lexend, sans-serif'; const w = Math.min(A.w - 24, c.measureText(s).width + 36); c.fillStyle = T.ink; c.beginPath(); c.roundRect(mid - w / 2, A.y + 14, w, 42, 14); c.fill(); text(c, s, mid, A.y + 36, 20, T.bg, { w: 700, max: w - 24 }); } const e = NIGHTS[W.eve]; if (e) chip(c, g, e[0], clamp((this.dawn - t) / HOLD, 0, 1), boss ? A.y + A.h * .4 + 108 : A.y + 64, e[1]); }
    else if (this.shift - t < 5 && g.live()) text(c, String(Math.ceil(this.shift - t)), mid, A.y + 32, 30, '#fff', { w: 800 });
  }
  draw(c, dt, t) {
    const { sc, W, g } = this, now = performance.now(), mt = Math.max(0, t); W.held = mt < this.dawn || mt < this.stun; this.blink = dark(W, mt, this.dawn); { const m = this.me, e = this.gems[GEMS]; if (m) m.dig = e && m.on && !this.boss && Math.hypot(e.x - m.x, e.z - m.z) < 1 ? (m.dig ?? 0) + dt : 0; } if (this.pilot && this.me?.on) this.auto(now, mt); this.run(dt, t); const w = this.view; this.shoot(w.x * .86, w.z * .86, 12.6, dt); if (T.dark) { sc.ground.a = rgb('#565E6E'); sc.ground.b = rgb('#666F80'); } fence(sc, this.R, (a, i) => [i % 2 ? rgb('#8A5A44') : rgb('#A26F52'), i % 8 === 0 ? 1.5 : .8]);
    for (const e of W.things) if (!e.off && this.seen(e.x, e.z, 1.5)) thing(sc, lookOf(W, e.look), e.x, e.z, e.yaw);
    for (const b of W.l) {
      const me = b.id === g.id, v = Math.hypot(b.vx, b.vz), go = v > .8, hint = me && now - (b.birth ?? 0) < 2600, k = clamp(1 - (now - (b.cut ?? 0)) / 260, 0, 1); if (me) sc.put('cyl', b.x, .01, b.z, 1.75 + (hint ? Math.sin(t * 8) * .16 : 0), .05, 1.75 + (hint ? Math.sin(t * 8) * .16 : 0), this.col(b.id), { b: .02 });
      if (b.id === W.guard) { const C = this.col(b.id); hero(sc, b.x, 0, b.z, b.dir, C, { s: 1.12, run: v / 5, t: mt, dim: this.dim(b) }); const up = Math.abs(Math.sin(mt * 13)) * .2 * Math.min(1, v / 5), put = craft(sc, b.x, up, b.z, b.dir, 1.12); put('cyl', 0, .95, 0, 1.1, .26, 1.1, INK, { b: .06 }); put('box', .55, .95, 0, .5, .07, .8, INK, { b: .03 }); put('cyl', .52, 1.02, 0, .2, .14, .2, rgb(COL[3]), { b: .02 }); put('box', .62 + k * .5, .4, .56 - k * .5, .62, .18, .18, rgb('#5A6170'), { b: .04 }); put('box', .98 + k * .5, .37, .56 - k * .5, .16, .26, .26, rgb(COL[3]), { b: .03 }); if (!me || hint) this.name(b.id, b.x, 2.5, b.z); continue; }
      if (!this.demo && !this.seen(b.x, b.z, 1.5)) continue; const up = go ? Math.abs(Math.sin(mt * 15)) * .24 : 0, u = Math.max(0, 1 - (now - (b.pop ?? 0)) / 240); thing(sc, b.look, b.x, b.z, b.dir, { up: up + u * .3 }); if (go) legs(sc, b.x, b.z, b.dir, mt, up, this.demo || me ? this.col(b.id) : rgb('#4A515D')); if (hint) this.name(b.id, b.x, 2.2, b.z);
    }
    for (const [i, e] of this.gems.entries()) if (e) { const big = i === GEMS, u = Math.min(1, (now - e.t) / 300) * (big ? 1.7 : 1); sc.put('cyl', e.x, 0, e.z, .9 * u, .14, .9 * u, rgb(COL[big ? 5 : 3]), { b: .04 }); if (this.demo) sc.put('ball', e.x, .6, e.z, .5, .6, .5, rgb(COL[3]), { b: 0 }); }
    this.gone.length = 0; this.shards(dt); const G = W.b.get(W.guard), dots = []; if (this.me?.on) dots.push([g.id, this.me.x, this.me.z, 4]); if (G?.on && !this.boss) dots.push([G.id, G.x, G.z, 5]);
    this.end(c, dots, (x, y, r) => { const q = r / this.R0; for (const [i, e] of this.gems.entries()) if (e) { c.fillStyle = COL[i === GEMS ? 5 : 3]; c.beginPath(); c.arc(x + e.x * q, y + e.z * q, i === GEMS ? 5.5 : 3.4, 0, 7); c.fill(); } });
  }
  /** Joue seul, pour les photos. */
  auto(now, t) { const m = this.me, G = this.W.b.get(this.W.guard); if (!G) return; const e = this.gems.filter(Boolean).sort((a, b) => dist(a, m) - dist(b, m))[0]; this.th.keyed = this.boss || !lit(this.W, G, m) || t < this.dawn; if (e) this.th.a = Math.atan2(e.z - m.z, e.x - m.x); }
}
