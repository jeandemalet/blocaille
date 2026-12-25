import { onColor } from '../core/theme.js';
import { chord } from '../core/audio.js';
import { p as P, o as O, q as Q } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, aim, dist, seat, turn, tint, TAU, T, COL, clamp, text } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, blocksOf, seatsOf, drawWall, fence, stone } from './cogne.js';

/* ---------- Cache-cache ----------
 * Un chat avec une lampe, les autres derrière les murs. Ce que la lampe n'éclaire pas, le chat ne le voit pas. */
const SECS = 108, TURNS = { 2: 4, 3: 3, 4: 4, 5: 5, 6: 3 }, BLIND = 3, CAGE = 1.55, WIDE = .66, FAR = 8.6, NEAR = 2, GOLD = rgb(COL[3]), WHITE = [1, 1, 1], INK = [.09, .095, .115], spanOf = n => SECS / (TURNS[n] ?? 3), catsOf = n => n > 4 ? 2 : 1;
const yard = (seed, n) => { const R = 12.5 + n * .9, l = blocksOf(seed, R, 13 + n * 2, seatsOf(n, R * .72), { min: 1.5, max: 4.8, mid: 3.3, pillar: .14, far: 1.5 }); for (const w of l) w.y = 1.25 + (w.y - .8) * .6; return Object.assign(new World({ R, acc: 38, v: 7.4, bump: .3, dash: 9, cool: 2.8, walls: [...l, { x: 0, z: 0, r: CAGE, cage: true }] }), { pace(b) { return b.blind || b.cage ? 0 : this.v * (b.cat ? 1.13 : 1); }, press(b) { if (!b.blind && !b.cage) World.prototype.press.call(this, b); } }); };
/** Ce que le chat voit : un cercle à ses pieds, et le faisceau de sa lampe, tant qu'aucun mur ne s'interpose. */
export const sees = (W, c, b) => { const d = dist(c, b); return !c.blind && d < FAR + b.r && (d < NEAR + b.r || Math.abs(turn(c.dir, aim(c, b))) < WIDE + b.r * .5 / d) && W.clear(c.x, c.z, b.x, b.z, -.12); };
const mark = (o, f) => { o.cat = !!(f & 1); o.cage = !!(f & 2); o.blind = !!(f & 4); o.fly = o.ghost = o.cage; };
export const cache = solo({
  id: 'cache', name: 'Cache-cache', secs: SECS, rule: 'Le chat ne voit que ce que sa lampe éclaire. Cache-toi derrière les murs.',
  how: 'Chacun est le chat à son tour, et il compte d\'abord jusqu\'à trois. Attraper quelqu\'un lui rapporte quatre points et envoie l\'autre en cage. Caché, tu gagnes un point toutes les trois secondes, deux par étoile et quatre si tu tiens jusqu\'au bout. Touche la cage pour libérer tout le monde. Quand tu cours, tu laisses des traces.',
  art: P('M6 9L22 1.500V16.500Z', 'Y') + Q(1.5, 6, 6.5, 'R', 1.2) + Q(13, 12, 9, 'G', 1.4) + O(17.5, 9.8, 2.6, 'B') + O(16.6, 9.4, .7, 'K') + O(18.4, 9.4, .7, 'K'),
  demo: reel(() => cache, { n: 4, secs: 9, span: 10.5, seed: 9, from: 3.4 }),
  server(s, k) {
    const n = s.ids.length, W = yard(s.seed, n), order = s.rng.shuffle([...s.ids]), N = TURNS[n] ?? 3, SPAN = spanOf(n), G = new Map(); let round = -1, from = 0, pay = 0, over = 0, no = 0, star = 0, done = false;
    const free = () => W.l.filter(b => !b.cat && !b.cage), jail = (b, by) => { b.cage = b.fly = b.ghost = true; b.a = null; const i = W.l.filter(o => o.cage).length; b.x = Math.cos(i * 2.1) * .62; b.z = Math.sin(i * 2.1) * .62; b.vx = b.vz = 0; s.add(by.id, 4); s.all({ k: b.id, by: by.id }); };
    const start = () => {
      round++; const c = catsOf(n), l = s.alive(), z = Array.from({ length: c }, (_, i) => order[(round * c + i) % n]).map((i, j) => l.includes(i) ? i : l[j % l.length]); for (const i of z) { const b = W.b.get(i); if (b) { b.cat = b.blind = true; b.dir = Math.PI / 2; } } G.clear(); star = W.t + 2; s.all({ n: round, z0: z });
    }, close = () => { const l = free().map(b => b.id); for (const i of l) s.add(i, 4); s.all({ ok: l }); };
    const J = judge(s, k, W, {
      seat(id, i) { const c = catsOf(n), l = Array.from({ length: c }, (_, j) => order[((round + 1) * c + j) % n]), j = l.indexOf(id); return j >= 0 ? [(j - (c - 1) / 2) * 2.4, CAGE + 1.1] : seat(n, i, W.R * .72); }, fresh: () => ({ cat: false, cage: false, blind: false, fly: false, ghost: false, res: 0, pin: 0 }), more: b => [(b.cat ? 1 : 0) + (b.cage ? 2 : 0) + (b.blind ? 4 : 0)],
      init: start, gone() { },
      tick(t, dt) {
        if (done) return; const e = t - from; if (e > BLIND) for (const b of W.l) if (b.blind) { b.blind = false; s.all({ go: b.id }); } const cats = W.l.filter(b => b.cat), out = free();
        for (const c of cats) if (!c.blind) for (const b of out) if (!b.cage && b.safe < W.t && dist(b, c) < b.r + c.r + .16) jail(b, c);
        const held = W.l.filter(b => b.cage); for (const b of out) { if (b.cage || !held.length || Math.hypot(b.x, b.z) > CAGE + b.r + .5) { b.pin = 0; continue; } b.pin += dt; if (b.pin < .35) continue; for (const o of held) { o.cage = o.fly = o.ghost = false; o.safe = W.t + 2; const a = s.rng() * TAU; o.x = Math.cos(a) * (CAGE + 1); o.z = Math.sin(a) * (CAGE + 1); } s.add(b.id, 2 * held.length); s.all({ f: held.map(o => o.id), by: b.id }); break; }
        if (e > BLIND) { pay += dt; if (pay > 3) { pay -= 3; for (const b of free()) s.add(b.id, 1); } } if (W.t > star && G.size < 2 + (n >> 1)) { star = W.t + 3; const [x, z] = W.spot(s.rng, 1.2); G.set(++no, { x, z }); s.all({ g: [no, +x.toFixed(2), +z.toFixed(2)] }); } for (const b of free()) for (const [i, o] of G) if (dist(b, o) < b.r + .55) { G.delete(i); s.add(b.id, 2); s.all({ p: i, w: b.id }); }
        if (!free().length) over ||= t + 1.2; if (e < SPAN && !(over && t > over)) return; close(); over = 0; if (round >= N - 1) { done = true; s.end(1.6); return; } for (const i of s.alive()) J.birth(i, true); from = t; pay = 0; start();
      },
    }); return J;
  },
  client: (g, k) => new Hide(g, k),
  bot(b) {
    const W = yard(b.seed, b.ids.length), G = new Map(); let wait = 0, goal = null, till = 0, last = null, brave = 0; return pilot(b, {}, W, (me, l, t) => {
      if (me.cage || me.blind) return [null, false]; const go = d => { const f = d && t > wait && b.rng() < .15 + b.level * .5; if (f) wait = t + 3; return f; };
      if (me.cat) {
        const v = l.filter(o => !o.cat && !o.cage && sees(W, me, o)).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (v) { last = { x: v.x + v.vx * .4, z: v.z + v.vz * .4 }; till = t + 2.5; const d = dist(me, v); return [aim(me, v, clamp(d * .06, 0, .4) * b.level), go(d < 3.8)]; } if (last && (dist(me, last) < 1 || t > till)) last = null; if (last) return [aim(me, last), false];
        const noise = l.find(o => !o.cat && !o.cage && Math.hypot(o.vx, o.vz) > 4 && dist(o, me) < 5 + b.level * 3); if (noise && b.rng() < .12 + b.level * .2) { goal = { x: noise.x + (b.rng() - .5) * 4, z: noise.z + (b.rng() - .5) * 4 }; till = t + 3; } if (!goal || dist(me, goal) < 1.4 || t > till) { const [x, z] = W.spot(b.rng, 1.3); goal = { x, z }; till = t + 4.5; } return [aim(me, goal), false];
      }
      const cats = l.filter(o => o.cat), near = cats.sort((x, y) => dist(me, x) - dist(me, y))[0]; if (!near) return [null, false]; const d = dist(me, near), lit = cats.some(c => sees(W, c, me) || c.blind && d < 5);
      if (lit && d < 7 || d < 3.4) { goal = null; let a = me.dir, top = -1e9; for (let i = 0; i < 14; i++) { const q = i / 14 * TAU + b.rng() * .3, x = me.x + Math.cos(q) * 3, z = me.z + Math.sin(q) * 3; if (!W.clear(me.x, me.z, x, z, me.r * .8)) continue; let v = -Math.max(0, Math.hypot(x, z) - W.R + 2.4) * 2 + Math.cos(q - me.dir) * .5 + b.rng() * (1 - b.level) * 4; for (const c of cats) { v += Math.min(9, Math.hypot(c.x - x, c.z - z)); if (!W.clear(c.x, c.z, x, z, 0)) v += 3.5; } if (v > top) { top = v; a = q; } } return [a, go(d < 3)]; }
      const held = l.some(o => o.cage); if (held && t > brave) { const far = Math.min(...cats.map(c => Math.hypot(c.x, c.z))); if (far > 5.5 && b.rng() < b.level * .12) { goal = { x: 0, z: 0, stay: 1.9 }; till = t + 5; } brave = t + .3; } if (goal && (t > till || dist(me, goal) < (goal.stay ?? .6))) goal = goal.hide && t < till ? goal : null; if (goal) return [dist(me, goal) < .6 ? null : aim(me, goal), false];
      let best = null, top = -1e9; for (const o of G.values()) { const v = 6 - dist(me, o) + Math.min(8, dist(near, o)) * .6; if (v > 3 && v > top) { top = v; best = { ...o }; } } if (!best || b.rng() < .35) for (let i = 0; i < 12; i++) { const [x, z] = i < 6 ? W.spot(b.rng, .9) : [me.x + (b.rng() - .5) * 7, me.z + (b.rng() - .5) * 7]; if (Math.hypot(x, z) > W.R - 1) continue; const v = (W.clear(near.x, near.z, x, z, 0) ? 0 : 8) + Math.min(9, Math.hypot(near.x - x, near.z - z)) - Math.hypot(me.x - x, me.z - z) * .5; if (v > top) { top = v; best = { x, z, hide: true }; } } goal = best; till = t + (best?.hide ? 2 + b.rng() * 2.5 : 4); return [goal ? aim(me, goal) : null, false];
    }, { more(o, [f]) { mark(o, f); }, on(d) { if (d.g) G.set(d.g[0], { x: d.g[1], z: d.g[2] }); if (d.p) G.delete(d.p); if (d.n !== undefined) { G.clear(); goal = last = null; } } });
  },
});
class Hide extends Ring {
  constructor(g, k) { super(g, k, yard(g.seed, g.ids.length), true); this.G = new Map(); this.steps = []; this.from = 0; this.freed = -9; this.SPAN = spanOf(g.ids.length); }
  body() { return { cat: false, cage: false, blind: false, near: 0 }; } born(b) { mark(b, 0); b.lit = 0; } more(b, [f]) { mark(b, f); }
  hear(d, now) {
    const { g, W } = this, say = (s, y, o) => this.demo || g.fx.text(g.W / 2, g.area.y + g.area.h * y, s, o);
    if (d.n !== undefined) { this.from = Math.max(0, g.t()); this.G.clear(); this.steps = []; for (const i of d.z0) { const b = W.b.get(i); if (b) { mark(b, 5); b.dir = Math.PI / 2; } } this.cam = null; const me = d.z0.includes(g.id); if (!this.demo) setTimeout(() => { if (g.over) return; say(me ? 'Tu es le chat' : d.z0.map(i => g.name(i)).join(' et ') + (d.z0.length > 1 ? ' sont les chats' : ' est le chat'), .24, { size: 28, dur: 2, color: me ? COL[1] : undefined }); g.sfx(me ? 'warn' : 'join', { vol: .7 }); g.buzz(me ? 'twice' : 'click'); }, d.n ? 200 : 0); }
    if (d.go !== undefined) { g.sfx('go', { vol: .7 }); g.buzz('click'); if (d.go === g.id) say('Cherche !', .3, { size: 32 }); }
    if (d.k !== undefined) { const b = W.b.get(d.k); if (b) { this.boom(b.x, .7, b.z, this.col(d.k), 16, 6, .3); mark(b, 2); } if (d.k === g.id) { g.sfx('lose', { vol: .6 }); g.buzz('fall'); g.fx.shake(14); say('En cage', .3, { size: 34, color: COL[1] }); } else if (d.by === g.id) { chord(3, 6, .9); g.buzz('heavy'); g.fx.shake(6); g.gain(4, g.W / 2, g.area.y + g.area.h * .34, { size: 44 }); } else g.sfx('hit', { vol: .5 }); }
    if (d.f) { this.freed = now; for (const i of d.f) { const b = W.b.get(i); if (b) { mark(b, 0); b.safe = W.t + 2; } } g.sfx('splash', { vol: .6, rate: 1.3 }); if (d.by === g.id) { g.gain(2 * d.f.length, g.W / 2, g.area.y + g.area.h * .34, { size: 40 }); g.buzz('heavy'); chord(2, 5, .8); } else if (d.f.includes(g.id)) { say('Libre !', .3, { size: 36 }); g.buzz('heavy'); chord(2, 5, .8); } }
    if (d.g) this.G.set(d.g[0], { x: d.g[1], z: d.g[2], t: now }); if (d.p) { const o = this.G.get(d.p); this.G.delete(d.p); if (o) this.boom(o.x, .7, o.z, GOLD, 8, 4, .2); if (d.w === g.id) { g.gain(2, g.W / 2, g.area.y + g.area.h * .36, { size: 30 }); g.note(9, { vol: .7 }); g.buzz('click'); } }
    if (d.ok?.includes(g.id)) { chord(3, 6, .9); g.buzz('heavy'); g.gain(4, g.W / 2, g.area.y + g.area.h * .4, { size: 44 }); }
  }
  /** Le faisceau, posé au sol en lames fines, chacune arrêtée par le premier mur. */
  beam(b, warm) {
    const { sc, W } = this, N = 34, reach = a => { const dx = Math.cos(a), dz = Math.sin(a); let m = FAR; const r = Math.hypot(b.x, b.z), q = b.x * dx + b.z * dz; m = Math.min(m, -q + Math.sqrt(Math.max(0, q * q - r * r + W.R * W.R))); for (const w of W.walls) { const x = b.x - w.x, z = b.z - w.z; if (w.r) { const p = x * dx + z * dz, h = p * p - x * x - z * z + w.r * w.r; if (h > 0 && -p - Math.sqrt(h) > 0) m = Math.min(m, -p - Math.sqrt(h)); continue; } const u = (Math.abs(dx) < 1e-6 ? [-1e9, 1e9] : [(-w.w / 2 - x) / dx, (w.w / 2 - x) / dx].sort((p, o) => p - o)), v = (Math.abs(dz) < 1e-6 ? [-1e9, 1e9] : [(-w.h / 2 - z) / dz, (w.h / 2 - z) / dz].sort((p, o) => p - o)), A = Math.max(u[0], v[0]), B = Math.min(u[1], v[1]); if (A > 0 && A < B) m = Math.min(m, A); } return m; };
    sc.put('cyl', b.x, .004, b.z, NEAR * 2, .012, NEAR * 2, warm, { b: 0, pat: 4 }); for (let i = 0; i < N; i++) { const a = b.dir - WIDE + (i + .5) / N * WIDE * 2, L = reach(a); for (let j = 0; j < 3; j++) { const p = L * j / 3, q = L * (j + 1) / 3, m = (p + q) / 2; if (q < NEAR * .8) continue; sc.put('box', b.x + Math.cos(a) * m, .004, b.z + Math.sin(a) * m, q - p + .02, .012, q * WIDE * 2 / N * 1.12, warm, { b: 0, pat: 4, yaw: -a }); } }
  }
  /** Le chat : deux oreilles, une queue, une lampe. */
  cat(b, run, t) { const c = this.col(b.id), s = 1.4, put = craft(this.sc, b.x, Math.abs(Math.sin(t * 13)) * .2 * Math.min(1, run) * s, b.z, b.dir, s), o = { a: this.dim(b) }; hero(this.sc, b.x, 0, b.z, b.dir, c, { s, run, t, dim: this.dim(b), squash: b.hot > 0 ? 1 : 0 }); for (const d of [-.3, .3]) put('cone', .05, .94, d, .34, .46, .34, tint(c, -.2), { b: 0, ...o }); for (let i = 0; i < 4; i++) put('box', -.56 - i * .15, .24 + i * i * .07, Math.sin(t * 5 + i * .8) * .07 * i, .24, .2, .2, tint(c, i > 2 ? .5 : -.2), { b: .06, ...o }); if (b.blind) put('box', .34, .5, 0, .5, .3, 1.1, INK, { b: .06, ...o }); else { put('cyl', .62, .28, .46, .2, .2, .2, INK, { b: .03, ...o }); put('box', .78, .26, .46, .34, .24, .26, GOLD, { b: .05, pat: 5, ...o }); } }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), D = T.dark, me = this.me; this.shoot(w.x, w.z, 13.4, dt); sc.ground.a = rgb(D ? '#1D2027' : '#C3C9D4'); sc.ground.b = rgb(D ? '#242830' : '#B7BECB'); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); const cats = W.l.filter(b => b.cat), hunt = !this.demo && me?.cat, warm = rgb(D ? '#7F7148' : '#FFF0BE');
    for (const e of W.walls) if (!e.cage && this.seen(e.x, e.z, 4)) drawWall(sc, e); for (const b of cats) if (!b.blind && this.seen(b.x, b.z, FAR)) this.beam(b, warm);
    // La cage, au milieu : ses barreaux s'écartent quand on libère quelqu'un
    if (this.seen(0, 0, 3)) { const u = clamp(1 - (now - this.freed) / 700, 0, 1), up = Math.sin(u * Math.PI) * 1.8, bar = D ? stone() : rgb('#6F7887'); sc.put('cyl', 0, 0, 0, CAGE * 2, .16, CAGE * 2, stone(), { b: .05 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; sc.put('cyl', Math.cos(a) * (CAGE - .12), .1 + up, Math.sin(a) * (CAGE - .12), .15, 1.5, .15, bar, { b: .02 }); } for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU; sc.put('box', Math.cos(a) * (CAGE - .12), 1.56 + up, Math.sin(a) * (CAGE - .12), .16, .14, .82, tint(bar, .2), { b: .03, yaw: -a }); } }
    for (const [i, o] of this.G) { if (!this.seen(o.x, o.z)) continue; const k = clamp((now - o.t) / 300, 0, 1), y = .3 + Math.sin(now / 260 + i) * .1; for (let j = 0; j < 2; j++) sc.put('box', o.x, y, o.z, .56 * k, .56 * k, .56 * k, j ? tint(GOLD, .2) : GOLD, { b: .08, yaw: now / 500 + j * Math.PI / 4 }); }
    // Des pas dans la poussière : ils trahissent ceux qui courent
    for (const b of W.l) if (!b.cat && !b.cage && Math.hypot(b.vx, b.vz) > 3.5 && now - (b.step ?? 0) > 170) { b.step = now; b.side = -(b.side ?? 1); this.steps.push({ x: b.x - Math.sin(b.dir) * .26 * b.side, z: b.z + Math.cos(b.dir) * .26 * b.side, a: b.dir, t: now }); } this.steps = this.steps.filter(e => now - e.t < 2600); for (const e of this.steps) { const k = 1 - (now - e.t) / 2600; if (this.seen(e.x, e.z)) sc.put('box', e.x, .012, e.z, .42 * k, .02, .22 * k, D ? [.55, .58, .64] : [.42, .45, .52], { b: 0, yaw: -e.a, pat: 4 }); }
    for (const b of W.l) {
      const run = Math.hypot(b.vx, b.vz) / 7; if (b.cat) { if (this.seen(b.x, b.z, 2)) { this.cat(b, run, W.t + b.id); this.name(b.id, b.x, 2.6, b.z); } continue; } const lit = b.cage || cats.some(o => sees(W, o, b)); if (lit && !b.cage) { if (hunt && !(b.lit > now - 250)) { g.sfx('tick', { vol: .5, rate: 1.4 }); g.buzz('tick'); } b.lit = now; } if (hunt && !(b.lit > now - 160) && !b.cage) continue; if (!this.seen(b.x, b.z, 2)) continue;
      hero(sc, b.x, b.cage ? .14 : 0, b.z, b.cage ? now / 900 + b.id : b.dir, this.col(b.id), { s: b.cage ? .95 : 1.3, run, t: W.t + b.id * .7, dim: this.dim(b), squash: b.hot > 0 ? 1 : 0 }); if (!b.cage) this.name(b.id, b.x, 2.2, b.z); if (lit && !b.cage) for (const a of [0, 1]) sc.put('box', b.x, 2.5 + a * .26, b.z, .16, a ? .5 : .16, .16, rgb(COL[1]), { b: .04, pat: 5 });
    }
    this.falls(dt, () => { }); this.shards(dt); const dots = W.l.filter(b => !hunt || b.cat || b.cage || b.lit > now - 200).map(b => [b.id, b.x, b.z, b.cat ? 6 : 4]); this.end(c, dots, (x, y, r) => { const q = r / this.R0; c.fillStyle = T.sub; for (const e of W.walls) if (e.w) c.fillRect(x + (e.x - e.w / 2) * q, y + (e.z - e.h / 2) * q, e.w * q, e.h * q); }); if (this.demo || !me) return;
    const A = g.area, x = g.W / 2, y = A.y + (g.land ? 8 : 14), n = W.l.filter(b => !b.cat && !b.cage).length, e = t - this.from; c.fillStyle = g.color(g.id); c.beginPath(); c.roundRect(x - 48, y, 96, 28, 14); c.fill(); text(c, n ? `${n} caché${n > 1 ? 's' : ''}` : 'Tous pris', x, y + 14.5, 15, onColor(g.id), { w: 800 }); c.fillStyle = T.line; c.beginPath(); c.roundRect(x - 48, y + 33, 96, 4, 2); c.fill(); c.fillStyle = T.ink; c.beginPath(); c.roundRect(x - 48, y + 33, Math.max(4, 96 * clamp(1 - e / this.SPAN, 0, 1)), 4, 2); c.fill();
    if (me.blind && e < BLIND + .2) { const k = Math.ceil(BLIND - e), u = 1 - (BLIND - e) % 1; c.fillStyle = T.bg; c.globalAlpha = .9; c.fillRect(-20, A.y - 20, g.W + 40, g.H); c.globalAlpha = 1; if (k > 0 && t > 0) text(c, String(k), x, A.y + A.h * .5, 150 * (1.15 - u * .15), g.color(g.id), { w: 800 }); text(c, 'Ils se cachent', x, A.y + A.h * .5 + 110, 22, T.ink, { w: 700 }); }
  }
}
