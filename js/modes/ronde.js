import { chord } from '../core/audio.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, turn, tint, TAU, T, COL, SLOT, text, clamp } from '../core/ring.js';
import { rrect, block } from '../core/theme.js';
import { rgb } from '../core/gl.js';
import { solo, blocksOf, seatsOf, drawWall, fence, stone, edge } from './cogne.js';

// La ronde : chacun poursuit quelqu'un et fuit quelqu'un d'autre, puis tout s'inverse.
const TURN = 10, FAST = 2.6, GOLD = rgb('#E4AF33'), RED = rgb(COL[1]), DOWN = [1, 0, 0, 0];
/** Qui je poursuis, qui me poursuit. Le sens s'inverse toutes les dix secondes ; à deux, on échange les rôles. */
export function roles(ids, id, t) {
  const n = ids.length, i = ids.indexOf(id), k = Math.max(0, Math.floor(t / TURN)); if (n < 2 || i < 0) return { prey: null, wolf: null }; if (n === 2) return k % 2 === i ? { prey: ids[1 - i], wolf: null } : { prey: null, wolf: ids[1 - i] };
  const d = k % 2 ? n - 1 : 1; return { prey: ids[(i + d) % n], wolf: ids[(i + n - d) % n] };
}
/** Celui qui est tout près de sa proie court un peu plus vite, sinon personne n'attrape personne. */
const park = (seed, n) => { const R = 11.5 + n * 1.25; return Object.assign(new World({ R, acc: 40, v: 7.7, bump: .5, dash: 7.5, cool: 2.2, walls: blocksOf(seed + 9, R, 10 + n * 2, seatsOf(n, R * .62), { min: 1.5, max: 3.4, mid: 1.6, pillar: .45, far: 2.6 }) }), { pace(b) { return this.v * (b.fast > this.t ? 1.38 : 1) * (b.hunt ? 1.11 : 1); } }); };
const scent = (W, ids, t) => { for (const b of W.l) { const { prey } = roles(ids, b.id, t), o = prey === null ? null : W.b.get(prey); b.hunt = !!o?.on && dist(b, o) < 6; } };
export const ronde = solo({
  id: 'ronde', name: 'Ronde', secs: 60, rule: 'Attrape celui que tu poursuis, fuis celui qui te suit. Puis tout s\'inverse.',
  how: 'Ta proie porte une flèche dorée, celui qui te chasse est couvert de pointes. Touche l\'une, évite l\'autre. Toutes les dix secondes, la ronde s\'inverse. Les éclairs au sol font courir plus vite, le bouton te fait bondir.',
  demo: reel(() => ronde, { span: 9.5, seed: 8 }),
  server(s, k) {
    const W = park(s.seed, s.ids.length); let gifts = [], next = 3, id = 0; const say = () => s.all({ g: gifts });
    const J = judge(s, k, W, {
      hit(a, b) { const l = s.alive(), t = s.t(); for (const [p, q] of [[a, b], [b, a]]) if (p.on && q.on && roles(l, p.id, t).prey === q.id && W.t > q.safe && W.t > p.safe - .8) { s.add(p.id, 3); if (s.score[q.id] > 0) s.add(q.id, -1); J.kill(q.id, p.id); return; } },
      tick(t) {
        scent(W, s.alive(), t); if (t > next && gifts.length < Math.min(5, s.ids.length + 1)) { next = t + 2.4; const [x, z] = W.spot(s.rng, 1.2); gifts.push([++id, +x.toFixed(2), +z.toFixed(2)]); say(); }
        for (const b of W.l) { const i = gifts.findIndex(([, x, z]) => Math.hypot(b.x - x, b.z - z) < b.r + .55); if (i >= 0) { gifts.splice(i, 1); b.fast = W.t + FAST; if (s.ids.length < 2) s.add(b.id, 1); s.all({ z: b.id }); say(); } }
      },
    }); return J;
  },
  client: (g, k) => new Chase(g, k),
  bot(b, k) {
    let gifts = [], wait = 1; const W = park(b.seed, b.ids.length); return pilot(b, k, W, (me, l, t) => {
      const ids = [b.id, ...b.foes()].sort((x, y) => b.ids.indexOf(x) - b.ids.indexOf(y)), { prey, wolf } = roles(ids, b.id, t), P = prey === null ? null : W.b.get(prey), V = wolf === null ? null : W.b.get(wolf); let x = 0, z = 0; const dp = P?.on ? dist(me, P) : 99, dv = V?.on ? dist(me, V) : 99;
      if (dp < 90) { const a = aim(me, P, clamp(dp * .06, 0, .4)); x += Math.cos(a); z += Math.sin(a); }
      if (dv < 6.5) { const a = aim(V, me), f = (6.5 - dv) / 6.5 * (dp < 2.4 ? 1 : 3) * (.5 + b.level * .6), side = turn(a, Math.atan2(-me.z, -me.x)), e = Math.hypot(me.x, me.z) > W.R - 3 ? a + Math.sign(side || 1) * 1.15 : a; x += Math.cos(e) * f; z += Math.sin(e) * f; }
      let near = 7, G = null; for (const [, X, Z] of gifts) { const d = Math.hypot(X - me.x, Z - me.z); if (d < near) { near = d; G = [X, Z]; } } if (G && dp > 3 && dv > 3) { const f = (7 - near) / 7 * 1.5; x += (G[0] - me.x) / near * f; z += (G[1] - me.z) / near * f; }
      if (!x && !z) { const w = W.spot(b.rng, 1.4); x = w[0] - me.x; z = w[1] - me.z; } const a = Math.atan2(z, x), go2 = t > wait && (dp < 3.4 || dv < 2.6) && b.rng() < .25 + b.level * .5; if (go2) wait = t + 2.4; return [a, go2];
    }, { on(d) { if (d.g) gifts = d.g; } });
  },
});
const chip = id => c => { c.fillStyle = '#fff'; rrect(c, -10, -10, 20, 20, 6); c.fill(); c.fillStyle = COL[SLOT[id]]; rrect(c, -8, -8, 16, 16, 4); c.fill(); };
class Chase extends Ring {
  constructor(g, k) { super(g, k, park(g.seed, g.ids.length), true); this.G = new Map(); this.k0 = 0; }
  get ids() { return this.g.ids.filter(i => !this.g.outs.includes(i)); }
  hear(d, now) {
    const g = this.g; if (d.g) { const was = this.G; this.G = new Map(d.g.map(([i, x, z]) => [i, was.get(i) ?? { x, z, t: now }])); if ([...this.G.keys()].some(i => !was.has(i))) g.sfx('pop', { rate: 1.3, vol: .25 }); }
    if (d.z !== undefined) { const b = this.W.b.get(d.z); if (b) { b.fast = this.W.t + FAST; this.boom(b.x, .5, b.z, GOLD, 6, 4, .18); } if (d.z === g.id) { g.sfx('done', { rate: 1.3, vol: .7 }); g.buzz('heavy'); } }
  }
  fell(b, d) { this.boom(b.x, .5, b.z, this.col(b.id), 18, 7, .34); if (d.by === this.g.id) { chord(4, 4, .9); this.g.gain(3, this.g.W / 2, this.g.area.y + this.g.area.h * .3, { size: 40 }); } }
  draw(c, dt, t) {
    const { sc, W, g } = this, now = performance.now(), T0 = Math.max(0, t), me = g.id, { prey, wolf } = roles(this.ids, me, T0); scent(W, this.ids, T0); this.run(dt, t); const w = this.view; this.shoot(w.x, w.z, 12.6, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); for (const e of W.walls) if (this.seen(e.x, e.z, 2)) drawWall(sc, e);
    if (g.live() && !this.demo) { const k = Math.floor(T0 / TURN); if (k !== this.k0) { this.k0 = k; g.sfx('warn'); g.buzz('heavy'); g.fx.text(g.W / 2, g.area.y + Math.max(g.area.h * .3, 104), g.ids.length === 2 ? prey !== null ? 'Attrape' : 'Fuis' : 'Demi-tour', { size: 42, dur: 1.2 }); } }
    for (const p of this.G.values()) { const s = Math.min(1, (now - p.t) / 220), y = .45 + Math.sin(now / 260 + p.x) * .1, a = now / 700; for (const [f, h, m] of [[.13, .34, 1], [-.13, 0, 1]]) sc.put('box', p.x + Math.cos(a) * f * s, y + h * s, p.z + Math.sin(a) * f * s, .34 * s, .52 * s, .2 * s, GOLD, { b: .05, yaw: -a, pat: 5 }); sc.put('box', p.x, y + .27 * s, p.z, .66 * s, .18 * s, .2 * s, GOLD, { b: .05, yaw: -a, pat: 5 }); }
    for (const b of W.l) {
      const v = Math.hypot(b.vx, b.vz), o = { s: 1.35, run: v / 7, t: W.t + b.id, dim: this.dim(b), squash: b.hot > 0 ? 1 : 0 }; hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), o); this.name(b.id, b.x, 2.1, b.z);
      if (b.fast > W.t) for (let i = 1; i < 4; i++) sc.put('box', b.x - Math.cos(b.dir) * i * .62, .25, b.z - Math.sin(b.dir) * i * .62, .8 - i * .18, .8 - i * .2, .8 - i * .18, GOLD, { yaw: -b.dir, b: .08, a: .5 });
      if (b.id === wolf) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + now / 420, r = 1.22; sc.put('cone', b.x + Math.cos(a) * r, .02, b.z + Math.sin(a) * r, .42, .62, .42, RED, { b: 0 }); }
      if (b.id === prey) { const y = 3.5 + Math.sin(now / 130) * .16; sc.put('cone', b.x, y, b.z, .95, .8, .95, GOLD, { b: 0, q: DOWN, pat: 5 }); sc.put('cyl', b.x, y - .02, b.z, .4, .5, .4, GOLD, { b: .05, pat: 5 }); }
    }
    this.falls(dt, (b, y) => hero(sc, b.x, y, b.z, b.dir, this.col(b.id), { s: 1.35 })); this.shards(dt); this.end(c); if (this.demo) return;
    if (prey !== null && W.b.get(prey)?.on) edge(this, c, W.b.get(prey), COL[3], chip(prey)); if (wolf !== null && W.b.get(wolf)?.on) edge(this, c, W.b.get(wolf), COL[1], chip(wolf));
    this.chips(c, prey, wolf, T0);
  }
  /** Qui prendre, qui fuir, en deux étiquettes ; elles clignotent juste avant le demi-tour. */
  chips(c, prey, wolf, t) {
    const g = this.g, A = g.area, soon = g.live() && TURN - t % TURN < 2 && t < 60 - TURN && t * 5 % 1 < .5, l = [prey !== null && ['Attrape', prey], wolf !== null && ['Fuis', wolf]].filter(Boolean); if (!l.length) return; const w = Math.min(170, (A.w - 24 - (l.length - 1) * 8) / l.length), x0 = A.x + (A.w - l.length * w - (l.length - 1) * 8) / 2, y = A.y + (g.land ? 14 : 26);
    l.forEach(([s, id], i) => { const x = x0 + i * (w + 8); c.fillStyle = soon ? COL[3] : T.panel; rrect(c, x, y, w, 34, 10); c.fill(); block(c, x + 6, y + 6, 22, SLOT[id]); text(c, `${s} ${g.name(id)}`, x + 36, y + 18, 15, soon ? '#16181D' : T.ink, { w: 700, al: 'left', max: w - 44 }); });
  }
}
