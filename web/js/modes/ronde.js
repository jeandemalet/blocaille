import { chord } from '../core/audio.js';
import { rng, mix } from '../core/util.js';
import { World, Ring, judge, pilot, reel, hero, aim, dist, turn, tint, TAU, T, COL, SLOT, text, clamp } from '../core/ring.js';
import { rrect, block } from '../core/theme.js';
import { rgb } from '../core/gl.js';
import { ground, floor, SOFT } from '../core/sol.js';
import { solo, blocksOf, seatsOf, drawWall, fence, stone, edge } from './cogne.js';
import { gift, bubble, blast, wave, soon, tone } from './surprises.js';

// La ronde : chacun poursuit quelqu'un et fuit quelqu'un d'autre, puis tout change, à des moments tirés au sort.
const SECS = 60, FAST = 2.6, GOLD = rgb('#E4AF33'), RED = rgb(COL[1]), DOWN = [1, 0, 0, 0], GIFTS = ['eclair', 'bulle', 'onde'], NONE = { prey: null, wolf: null };
/** Le programme de la partie : quand ça change, et la règle du moment. tour : une autre proie ; or : prises doubles ; meute : tous sur le meneur. */
const plan = (seed, n) => { const r = rng(mix(seed, 5300)), l = [{ at: 0, k: 'tour', u: r() }], bag = r.shuffle(n > 2 ? ['meute', 'tour', 'or', 'meute', 'tour', 'tour'] : ['or', 'tour', 'tour', 'or', 'tour', 'tour']); let t = r.range(7, 11); while (t < SECS - 14.5) { l.push({ at: Math.round(t * 10) / 10, k: bag.pop() ?? 'tour', u: r() }); t += r.range(6, 10.5); } l.push({ at: SECS - 10, k: 'or', u: r() }); return l; };
const phase = (P, t) => { let k = 0; while (P[k + 1] && t >= P[k + 1].at) k++; return k; };
/** Qui je poursuis, qui me poursuit. Dans la meute, tout le monde poursuit le meneur. */
function roles(P, ids, id, t, king = null) {
  const n = ids.length, i = ids.indexOf(id), k = phase(P, t); if (n < 2 || i < 0) return NONE; if (P[k].k === 'meute' && ids.includes(king)) return id === king ? { prey: null, wolf: null, all: true } : { prey: king, wolf: null };
  if (n === 2) return k % 2 === i ? { prey: ids[1 - i], wolf: null } : { prey: null, wolf: ids[1 - i] }; const L = []; for (let d = 1; d < n; d++) if (d * 2 !== n) L.push(d); let d = L[Math.floor(P[0].u * L.length)]; for (let j = 1; j <= k; j++) { const l = L.filter(e => e !== d); d = l[Math.floor(P[j].u * l.length)]; } return { prey: ids[(i + d) % n], wolf: ids[(i + n - d) % n] };
}
/** Celui qui est tout près de sa proie court un peu plus vite, sinon personne n'attrape personne. Le meneur chassé par tous aussi. */
const park = (seed, n) => { const R = 11.5 + n * 1.25, home = seatsOf(n, R * .62), walls = blocksOf(seed + 9, R, 10 + n * 2, home, { min: 1.5, max: 3.4, mid: 1.6, pillar: .45, far: 2.6 }); return Object.assign(new World({ R, acc: 40, v: 7.7, bump: .5, dash: 7.5, cool: 2.2, walls, sol: ground(seed + 5, R, home, SOFT, { walls }) }), { P: plan(seed, n), king: null, pace(b) { return this.v * (b.fast > this.t ? 1.38 : 1) * (b.id === this.king ? 1.13 : b.hunt ? 1.11 : 1); } }); };
const scent = (W, ids, t) => { for (const b of W.l) { const { prey } = roles(W.P, ids, b.id, t, W.king), o = prey === null ? null : W.b.get(prey); b.hunt = !!o?.on && dist(b, o) < 6; } };
export const ronde = solo({
  id: 'ronde', name: 'Ronde', secs: SECS, rule: 'Attrape celui que tu poursuis, fuis celui qui te suit. Puis tout change.',
  how: 'Ta proie porte une flèche dorée, celui qui te chasse est couvert de pointes. Les proies changent toutes les six à dix secondes, et c\'est annoncé juste avant. Une prise vaut trois points, six quand les prises sont doubles. Quand la meute est lancée, tous chassent le meneur : cinq points pour qui l\'attrape, trois pour lui s\'il tient. L\'éclair fait courir, la bulle te sauve une fois, l\'onde repousse tout le monde.',
  demo: reel(() => ronde, { span: 9.5, seed: 8 }),
  server(s, k) {
    const W = park(s.seed, s.ids.length), P = W.P; let gifts = [], next = 3, id = 0, at = 0; const say = () => s.all({ g: gifts }), crown = i => { W.king = i; s.all({ m: i }); };
    const J = judge(s, k, W, {
      fresh: () => ({ shield: false, fast: 0 }), gone(i) { if (W.king === i) crown(null); },
      hit(a, b) {
        const l = s.alive(), t = s.t(); for (const [p, q] of [[a, b], [b, a]]) {
          if (!p.on || !q.on || roles(P, l, p.id, t, W.king).prey !== q.id || W.t <= q.safe || W.t <= p.safe - .8) continue; if (q.shield) { q.shield = false; q.safe = W.t + 1; blast(W, q, 3, 12); s.all({ h: q.id }); return; }
          const king = q.id === W.king, v = king ? 5 : P[at].k === 'or' ? 6 : 3; s.add(p.id, v); s.add(q.id, -Math.min(king ? 3 : 1, Math.max(0, s.score[q.id]))); if (king) crown(null); J.kill(q.id, p.id, v); return;
        }
      },
      tick(t) {
        const now = phase(P, t); if (now !== at) { if (W.king !== null) { s.add(W.king, 3); s.all({ ok: W.king }); crown(null); } at = now; if (P[at].k === 'meute') { const l = W.l.map(b => b.id); if (l.length > 2) crown(l.reduce((a, i) => s.score[i] > s.score[a] ? i : a)); } }
        scent(W, s.alive(), t); if (t > next && gifts.length < Math.min(5, s.ids.length + 1)) { next = t + 2.4; const [x, z] = W.spot(s.rng, 1.2); gifts.push([++id, +x.toFixed(2), +z.toFixed(2), s.rng.int(3)]); say(); }
        for (const b of W.l) { const i = gifts.findIndex(([, x, z]) => Math.hypot(b.x - x, b.z - z) < b.r + .55); if (i < 0) continue; const [[, , , q]] = gifts.splice(i, 1); if (q === 0) b.fast = W.t + FAST; else if (q === 1) b.shield = true; else blast(W, b); if (s.ids.length < 2) s.add(b.id, 1); s.all({ z: b.id, q }); say(); }
      },
    }); return J;
  },
  client: (g, k) => new Chase(g, k),
  bot(b, k) {
    let gifts = [], wait = 1; const W = park(b.seed, b.ids.length); return pilot(b, k, W, (me, l, t) => {
      const ids = [b.id, ...b.foes()].sort((x, y) => b.ids.indexOf(x) - b.ids.indexOf(y)), { prey, wolf, all } = roles(W.P, ids, b.id, t, W.king), P = prey === null ? null : W.b.get(prey), V = all ? l.reduce((a, o) => !a || dist(o, me) < dist(a, me) ? o : a, null) : wolf === null ? null : W.b.get(wolf); let x = 0, z = 0; const dp = P?.on ? dist(me, P) : 99, dv = V?.on ? dist(me, V) : 99;
      if (dp < 90) { const a = aim(me, P, clamp(dp * .06, 0, .4)); x += Math.cos(a); z += Math.sin(a); }
      if (dv < 6.5) { const a = aim(V, me), f = (6.5 - dv) / 6.5 * (dp < 2.4 ? 1 : 3) * (.5 + b.level * .6), side = turn(a, Math.atan2(-me.z, -me.x)), e = Math.hypot(me.x, me.z) > W.R - 3 ? a + Math.sign(side || 1) * 1.15 : a; x += Math.cos(e) * f; z += Math.sin(e) * f; }
      let near = 7, G = null; for (const [, X, Z] of gifts) { const d = Math.hypot(X - me.x, Z - me.z); if (d < near) { near = d; G = [X, Z]; } } if (G && dp > 3 && dv > 3) { const f = (7 - near) / 7 * 1.5; x += (G[0] - me.x) / near * f; z += (G[1] - me.z) / near * f; }
      if (!x && !z) { const w = W.spot(b.rng, 1.4); x = w[0] - me.x; z = w[1] - me.z; } const a = Math.atan2(z, x), go2 = t > wait && (dp < 3.4 || dv < 2.6) && b.rng() < .25 + b.level * .5; if (go2) wait = t + 2.4; return [a, go2];
    }, { on(d) { if (d.g) gifts = d.g; if (d.m !== undefined) W.king = d.m; } });
  },
});
const chip = id => c => { c.fillStyle = '#fff'; rrect(c, -10, -10, 20, 20, 6); c.fill(); c.fillStyle = COL[SLOT[id]]; rrect(c, -8, -8, 16, 16, 4); c.fill(); };
class Chase extends Ring {
  constructor(g, k) { super(g, k, park(g.seed, g.ids.length), true); this.G = new Map(); this.k0 = 0; this.O = []; }
  born(b) { b.shield = false; b.fast = 0; }
  get ids() { return this.g.ids.filter(i => !this.g.outs.includes(i)); }
  hear(d, now) {
    const g = this.g; if (d.g) { const was = this.G; this.G = new Map(d.g.map(([i, x, z, q]) => [i, was.get(i) ?? { x, z, q, t: now }])); if ([...this.G.keys()].some(i => !was.has(i))) g.sfx('pop', { rate: 1.3, vol: .25 }); }
    if (d.z !== undefined) { const b = this.W.b.get(d.z), c = tone(GIFTS[d.q]); if (b) { if (d.q === 0) b.fast = this.W.t + FAST; else if (d.q === 1) b.shield = true; else { this.O.push([b.x, b.z, now, 6, c]); blast(this.W, b); } this.boom(b.x, .5, b.z, c, 6, 4, .18); } if (d.z === g.id) { g.sfx(d.q === 2 ? 'boom' : 'done', { rate: 1.3, vol: .7 }); g.buzz('heavy'); } else if (d.q === 2) g.sfx('swish', { vol: .4 }); }
    if (d.h !== undefined) { const b = this.W.b.get(d.h); if (b) { b.shield = false; b.safe = this.W.t + 1; this.O.push([b.x, b.z, now, 3, tone('bulle')]); this.boom(b.x, .8, b.z, tone('bulle'), 12, 6, .22); } g.sfx('pop', { vol: d.h === g.id ? .9 : .4 }); if (d.h === g.id) g.buzz('heavy'); }
    if (d.m !== undefined) { this.W.king = d.m; if (d.m !== null && !this.demo) { const me = d.m === g.id; g.sfx('warn'); g.buzz('heavy'); g.fx.text(g.W / 2, this.ty, me ? 'Fuis-les tous' : `Tous sur ${g.name(d.m)}`, { size: me ? 42 : 34, dur: 1.4, color: me ? COL[1] : undefined }); } } if (d.ok === g.id) { chord(4, 5, .8); g.gain(3, g.W / 2, this.ty, { size: 40 }); }
  }
  get ty() { const A = this.g.area; return A.y + Math.max(A.h * .3, 128); }
  fell(b, d) { this.boom(b.x, .5, b.z, this.col(b.id), 18, 7, .34); if (d.by === this.g.id) { chord(4, 4, .9); this.g.gain(d.why ?? 3, this.g.W / 2, this.ty, { size: d.why > 3 ? 52 : 40 }); } }
  draw(c, dt, t) {
    const { sc, W, g } = this, now = performance.now(), T0 = Math.max(0, t), me = g.id, { prey, wolf, all } = roles(W.P, this.ids, me, T0, W.king), K = phase(W.P, T0); scent(W, this.ids, T0); this.run(dt, t); const w = this.view; this.shoot(w.x, w.z, 12.6, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); floor(sc, W, (x, z, r) => this.seen(x, z, r)); for (const e of W.walls) if (!e.k && this.seen(e.x, e.z, 2)) drawWall(sc, e);
    if (g.live() && !this.demo && K !== this.k0) { this.k0 = K; if (W.P[K].k !== 'meute') { g.sfx('warn'); g.buzz('heavy'); g.fx.text(g.W / 2, this.ty, W.P[K].k === 'or' ? 'Prises doubles' : g.ids.length === 2 ? prey !== null ? 'Attrape' : 'Fuis' : 'Nouvelle proie', { size: 38, dur: 1.3, color: W.P[K].k === 'or' ? COL[3] : undefined }); } }
    for (const p of this.G.values()) if (this.seen(p.x, p.z, 1)) gift(sc, GIFTS[p.q], p.x, p.z, p.t); this.O = this.O.filter(([x, z, t0, R, col]) => wave(sc, x, z, t0, R, col));
    for (const b of W.l) {
      const v = Math.hypot(b.vx, b.vz), o = { s: 1.35, run: v / 7, t: W.t + b.id, dim: this.dim(b), squash: b.hot > 0 ? 1 : 0 }; hero(sc, b.x, 0, b.z, b.dir, this.col(b.id), o); this.name(b.id, b.x, 2.1, b.z);
      if (b.fast > W.t) for (let i = 1; i < 4; i++) sc.put('box', b.x - Math.cos(b.dir) * i * .62, .25, b.z - Math.sin(b.dir) * i * .62, .8 - i * .18, .8 - i * .2, .8 - i * .18, GOLD, { yaw: -b.dir, b: .08, a: .5 });
      if (b.shield) bubble(sc, b, tone('bulle'));
      if (all ? b.id !== me : b.id === wolf) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + now / 420, r = 1.22; sc.put('cone', b.x + Math.cos(a) * r, .02, b.z + Math.sin(a) * r, .42, .62, .42, RED, { b: 0 }); }
      if (b.id === prey) { const y = 3.5 + Math.sin(now / 130) * .16; sc.put('cone', b.x, y, b.z, .95, .8, .95, GOLD, { b: 0, q: DOWN, pat: 5 }); sc.put('cyl', b.x, y - .02, b.z, .4, .5, .4, GOLD, { b: .05, pat: 5 }); }
    }
    this.falls(dt, (b, y) => hero(sc, b.x, y, b.z, b.dir, this.col(b.id), { s: 1.35 })); this.shards(dt); this.end(c); if (this.demo) return;
    if (prey !== null && W.b.get(prey)?.on) edge(this, c, W.b.get(prey), COL[3], chip(prey)); for (const o of all ? W.l : [W.b.get(wolf)]) if (o?.on && o.id !== me) edge(this, c, o, COL[1], chip(o.id));
    this.chips(c, prey, wolf, all, W.P[K].k === 'or'); const n = W.P[K + 1]; if (n) soon(c, g, n.k === 'meute' ? 'Tous sur le meneur' : n.k === 'or' ? 'Prises doubles' : g.ids.length === 2 ? 'On échange' : 'Nouvelle proie', n.at - T0, g.area.y + (g.land ? 54 : 68), n.k === 'meute' ? 1 : 3);
  }
  /** Qui prendre, qui fuir, en deux étiquettes ; dorées quand les prises comptent double. */
  chips(c, prey, wolf, all, gold) {
    const g = this.g, A = g.area, l = [prey !== null && ['Attrape', prey], wolf !== null && ['Fuis', wolf]].filter(Boolean), x1 = gold ? '×2 ' : ''; if (!l.length && !all) return; const y = A.y + (g.land ? 14 : 26); if (all) { const w = 190, x = A.x + (A.w - w) / 2; c.fillStyle = COL[1]; rrect(c, x, y, w, 34, 10); c.fill(); text(c, 'Fuis tout le monde', x + w / 2, y + 18, 15, '#fff', { w: 700 }); return; }
    const w = Math.min(176, (A.w - 24 - (l.length - 1) * 8) / l.length), x0 = A.x + (A.w - l.length * w - (l.length - 1) * 8) / 2;
    l.forEach(([s, id], i) => { const x = x0 + i * (w + 8), on = gold && id === prey; c.fillStyle = on ? COL[3] : T.panel; rrect(c, x, y, w, 34, 10); c.fill(); block(c, x + 6, y + 6, 22, SLOT[id]); text(c, `${on ? x1 : ''}${s} ${g.name(id)}`, x + 36, y + 18, 15, on ? '#16181D' : T.ink, { w: 700, al: 'left', max: w - 44 }); });
  }
}
