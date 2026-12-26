import { onColor } from '../core/theme.js';
import { chord } from '../core/audio.js';
import { p as P, o as O, l as L } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, aim, dist, seat, tint, TAU, T, COL, clamp, text } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, blocksOf, seatsOf, drawWall, fence, stone } from './cogne.js';
import { ground, floor, SOFT } from '../core/sol.js';
/* ---------- Contagion ----------
 * Un malade, des passants, et tout le monde y passe. Des manches courtes, et jamais le même premier malade. */
const SPAN = 24, SECS = 96, SICK = rgb('#A6CE39'), CLOTH = rgb('#9AA1AD'), NPC = 100, folkOf = n => 13 - n;
const town = (seed, n) => { const R = 12.5 + n * .8, walls = blocksOf(seed, R, 9 + n, [], { min: 1.5, max: 3.6, mid: 1.6, pillar: .35, far: 2.4 }); return Object.assign(new World({ R, acc: 36, v: 7.6, bump: .35, dash: 8.5, cool: 2.4, walls, sol: ground(seed, R, [], SOFT, { walls }) }), { pace(b) { return this.v * (b.id >= NPC ? b.ill ? .66 : .52 : b.ill ? 1.07 : 1); }, press(b) { if (b.id < NPC) World.prototype.press.call(this, b); } }); };
/** Loin des malades, sans se coincer contre un mur. */
const flee = (W, me, sick, r, cut = 0) => { let best = me.dir, top = -1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + r() * .4, x = me.x + Math.cos(a) * 3.4, z = me.z + Math.sin(a) * 3.4; if (!W.clear(me.x, me.z, x, z, me.r * .8)) continue; let v = -Math.max(0, Math.hypot(x, z) - W.R + 3) * 2.2 + r() * cut + Math.cos(a - me.dir) * .5; for (const s of sick) { const d = Math.hypot(s.x - x, s.z - z); v -= 34 / (d * d + 1); } if (v > top) { top = v; best = a; } } return best; };
export const contagion = solo({
  id: 'contagion', name: 'Contagion', secs: SECS, trio: true, rule: 'Un malade touche, et tu l\'es aussi. Reste sain le plus longtemps possible.',
  how: 'Des manches de vingt-quatre secondes au plus. Au départ, un seul malade, et ce n\'est jamais le même. Sain, tu gagnes un point toutes les deux secondes, et cinq si tu l\'es encore à la fin. Malade, chaque joueur touché vaut quatre points, chaque passant un. Les passants malades te poursuivent aussi.',
  art: O(12, 12, 6.6, 'L') + [0, 60, 120, 180, 240, 300].map(a => { const x = Math.cos(a * Math.PI / 180), y = Math.sin(a * Math.PI / 180); return L(`M${(12 + x * 6).toFixed(2)} ${(12 + y * 6).toFixed(2)}L${(12 + x * 9).toFixed(2)} ${(12 + y * 9).toFixed(2)}`, 'L', 1.8) + O(+(12 + x * 9.4).toFixed(2), +(12 + y * 9.4).toFixed(2), 1.7, 'R'); }).join('') + O(9.8, 10.8, 1.5, 'K') + O(14.2, 13.4, 1.2, 'K'),
  demo: reel(() => contagion, { n: 4, span: 10, seed: 9 }),
  server(s, k) {
    const n = s.ids.length, W = town(s.seed, n), folk = Array.from({ length: folkOf(n) }, (_, i) => NPC + i), order = s.rng.shuffle([...s.ids]); let round = -1, pay = 0, over = 0, from = 0, calm = 0, gone = 0;
    const J = judge(s, k, W, {
      seat(id, i) { if (i < 0) return W.spot(s.rng, 1.5); return seat(n, i, W.R * .7); }, body: id => ({ r: id >= NPC ? .62 : .8, m: id >= NPC ? .5 : 1 }), fresh: b => ({ ill: false, goal: null, at: 0 }), more: b => [b.ill ? 1 : 0],
      init() { for (const i of folk) J.birth(i, true); start(); },
      hit(a, b) { for (const [x, y] of [[a, b], [b, a]]) if (x.ill && !y.ill && W.t > calm && y.on) { y.ill = true; const pts = y.id >= NPC ? 1 : 4; if (x.id < NPC) s.add(x.id, pts); s.all({ z: y.id, by: x.id }); } },
      tick(t, dt) {
        if (!W.l.some(b => b.id < NPC && !b.ill)) gone ||= t + 1.3; if ((t - from >= SPAN || gone && t > gone) && t < SECS - 6) { close(); for (const i of [...s.alive(), ...folk]) J.birth(i, i >= NPC); start(); from = t; gone = 0; } if (t > SECS - .15 && !over) { over = 1; close(); }
        pay += dt; if (pay > 2) { pay -= 2; for (const b of W.l) if (b.id < NPC && !b.ill) s.add(b.id, 1); }
        // Un premier malade qui ne touche personne : un passant tombe malade à son tour
        if (t - from > 6 && !gone && W.l.filter(b => b.ill).length <= (n > 4 ? 2 : 1)) { const l = W.l.filter(b => b.id >= NPC && !b.ill); if (l.length) { const b = s.rng.pick(l); b.ill = true; s.all({ z: b.id, by: -1 }); } }
        // Les passants flânent ; malades, ils courent après les autres
        const sick = W.l.filter(b => b.ill), ok = W.l.filter(b => !b.ill); for (const b of W.l) { if (b.id < NPC) continue; if (t < b.at) continue; b.at = t + .16 + s.rng() * .12; if (b.ill) { let o = null, q = 1e9; for (const e of ok) { const d = dist(b, e) * (e.id < NPC ? .8 : 1); if (d < q) { q = d; o = e; } } b.a = o ? way(b, aim(b, o, .2)) : null; } else { const near = sick.filter(e => dist(e, b) < 5); if (near.length) { b.a = flee(W, b, near, s.rng, 2); continue; } if (!b.goal || dist(b, b.goal) < 1 || t > b.till) { const [x, z] = W.spot(s.rng, 1.5); b.goal = { x, z }; b.till = t + 5 + s.rng() * 4; b.rest = s.rng() < .4 ? t + 1 + s.rng() * 2 : 0; } b.a = t < b.rest ? null : way(b, aim(b, b.goal)); } }
      },
    }); 
    const way = (b, a) => { for (const e of [0, .5, -.5, 1, -1, 1.6, -1.6]) if (W.clear(b.x, b.z, b.x + Math.cos(a + e) * 1.8, b.z + Math.sin(a + e) * 1.8, .5)) return a + e; return a; };
    const start = () => { round++; calm = W.t + 1.6; const l = s.alive(), z = Array.from({ length: n > 4 ? 2 : 1 }, (_, i) => order[(round * (n > 4 ? 2 : 1) + i) % n]).map(i => l.includes(i) ? i : l[0]); for (const i of z) { const b = W.b.get(i); if (b) b.ill = true; } s.all({ n: round, z0: z }); }, close = () => { const l = W.l.filter(b => b.id < NPC && !b.ill).map(b => b.id); for (const i of l) s.add(i, 5); s.all({ ok: l }); };
    return J;
  },
  client: (g, k) => new Plague(g, k),
  bot(b) {
    const W = town(b.seed, b.ids.length); let wait = 0, prey = null, keep = 0; return pilot(b, {}, W, (me, l, t) => {
      const sick = l.filter(o => o.ill), ok = l.filter(o => !o.ill); if (me.ill) { if (t > keep || !W.b.get(prey)?.on || W.b.get(prey).ill) { keep = t + 2; prey = ok.sort((x, y) => dist(me, x) * (x.id < NPC ? .55 : 1) - dist(me, y) * (y.id < NPC ? .55 : 1))[0]?.id ?? null; } const o = W.b.get(prey); if (!o) return null; const d = dist(me, o), go = d < 3.6 && t > wait && b.rng() < .2 + b.level * .5; if (go) wait = t + 2.5; return [aim(me, o, clamp(d * .07, 0, .4) * b.level), go]; }
      const near = sick.filter(o => dist(o, me) < 5.5 + b.level * 3); if (!near.length) return [flee(W, me, sick, b.rng, 2.5), false]; const d = Math.min(...near.map(o => dist(o, me))), go = d < 2.6 && t > wait && b.rng() < b.level * .7; if (go) wait = t + 2.5; return [flee(W, me, near, b.rng, (1 - b.level) * 5), go];
    }, { more(o, [z]) { o.ill = !!z; } });
  },
});
class Plague extends Ring {
  constructor(g, k) { super(g, k, town(g.seed, g.ids.length), true); this.goo = []; this.from = 0; }
  body(id) { return { r: id >= NPC ? .62 : .8, m: id >= NPC ? .5 : 1, ill: false }; } born(b) { b.ill = false; b.turned = 0; }
  more(b, [z]) { b.ill = !!z; }
  hear(d, now) {
    const { g, W } = this; if (d.z !== undefined) { const b = W.b.get(d.z); if (!b) return; b.ill = true; b.turned = now; this.boom(b.x, .8, b.z, SICK, 14, 6, .3); const me = d.z === g.id; if (me) { g.sfx('steal'); g.buzz('fall'); g.fx.shake(14); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Malade !', { size: 34, color: '#8DB52B' }); } else if (d.by === g.id) { const n = d.z >= NPC ? 1 : 4; g.gain(n, g.W / 2, g.area.y + g.area.h * .34, { size: n > 1 ? 42 : 26 }); g.sfx('splash', { vol: .7 }); g.buzz(n > 1 ? 'heavy' : 'click'); } else g.sfx('splash', { vol: d.z < NPC ? .5 : .2, rate: 1.2 }); }
    if (d.n !== undefined) { this.from = Math.max(0, g.t()); this.cam = null; for (const i of d.z0) { const b = W.b.get(i); if (b) { b.ill = true; b.turned = now; } } const me = d.z0.includes(g.id), y = g.area.y + g.area.h * .28; if (!this.demo) setTimeout(() => { if (g.over) return; g.fx.text(g.W / 2, y, me ? 'Tu es malade' : g.name(d.z0[0]) + (d.z0.length > 1 ? ' et ' + g.name(d.z0[1]) + ' sont malades' : ' est malade'), { size: 27, dur: 1.8, color: me ? '#8DB52B' : undefined }); g.sfx(me ? 'warn' : 'join', { vol: .7 }); if (me) g.buzz('twice'); }, d.n ? 250 : 0); }
    if (d.ok && d.ok.includes(g.id)) { chord(3, 6, .9); g.buzz('heavy'); g.gain(5, g.W / 2, g.area.y + g.area.h * .4, { size: 44 }); }
  }
  /** Un corps : la couleur du joueur, ou la blouse grise d'un passant ; malade, il a les bras tendus et bave du vert. */
  one(b, now, dt) {
    const { sc, W } = this, npc = b.id >= NPC, s = npc ? 1.02 : 1.35, col = npc ? CLOTH : this.col(b.id), run = Math.hypot(b.vx, b.vz) / (npc ? 5 : 7), u = b.ill ? clamp((now - (b.turned || 0)) / 300, 0, 1) : 0, body = b.ill ? npc ? tint(SICK, -.12) : col : npc ? tint(col, .2) : col, pop = u > 0 && u < 1 ? 1 + Math.sin(u * Math.PI) * .25 : 1; hero(sc, b.x, 0, b.z, b.dir, body, { s: s * pop, run, t: W.t + b.id * .7, dim: npc ? 1 : this.dim(b), squash: b.hot > 0 ? 1 : 0 }); if (!b.ill) return;
    const put = craft(sc, b.x, 0, b.z, b.dir, s * pop), q = Math.sin((W.t + b.id) * 9) * .06; for (const d of [-.36, .36]) put('box', .66, .42 + q * Math.sign(d), d, .56, .2, .2, SICK, { b: .07 }); put('box', -.02, .93, 0, .94, .16, .94, SICK, { b: .07 }); for (const [f, d, h] of [[.3, .3, .24], [-.2, -.34, .3], [.1, -.4, .18]]) put('ball', f, .98 - h * .5, d * 1.15, .2, h + .1, .2, SICK, { b: 0 });
    if (now - (b.puff ?? 0) > 170) { b.puff = now + Math.random() * 90; this.goo.push({ x: b.x + (Math.random() - .5) * .7, y: 1 * s, z: b.z + (Math.random() - .5) * .7, t: 0, s: .12 + Math.random() * .16 }); }
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(); this.shoot(w.x, w.z, 12.8, dt); fence(sc, this.R, (a, i) => [i % 2 ? stone() : tint(stone(), .25)]); floor(sc, W, (x, z, r) => this.seen(x, z, r)); for (const e of W.walls) if (!e.k && this.seen(e.x, e.z, 3)) drawWall(sc, e);
    for (const b of W.l) { if (!this.seen(b.x, b.z, 2)) continue; this.one(b, now, dt); if (b.id < NPC) this.name(b.id, b.x, 2.1, b.z); }
    this.goo = this.goo.filter(e => { e.t += dt; if (e.t > .8) return false; const k = 1 - e.t / .8; sc.put('ball', e.x, e.y + e.t * 1.4, e.z, e.s * (.6 + e.t), e.s * (.6 + e.t), e.s * (.6 + e.t), SICK, { b: 0, a: k * .8 }); return true; }); if (this.goo.length > 90) this.goo.splice(0, 30);
    this.falls(dt, (b, y) => hero(sc, b.x, y, b.z, b.dir, b.id >= NPC ? CLOTH : this.col(b.id), { s: 1.2 })); this.shards(dt); this.end(c, this.dots(), (x, y, r) => { const q = r / this.R0; for (const b of W.l) { if (!b.ill) continue; c.fillStyle = '#8DB52B'; c.beginPath(); c.arc(x + b.x * q, y + b.z * q, b.id < NPC ? 6 : 2.6, 0, 7); c.fill(); } }); if (this.demo) return;
    // Combien sont encore sains, et ce qu'il reste de la manche
    const A = g.area, x = g.W / 2, y = A.y + (g.land ? 8 : 14), ok = W.l.filter(b => !b.ill).length, me = this.me; if (!me) return; c.fillStyle = me.ill ? '#8DB52B' : g.color(g.id); c.beginPath(); c.roundRect(x - 40, y, 80, 28, 14); c.fill(); text(c, ok ? `${ok} sain${ok > 1 ? 's' : ''}` : 'Tous', x, y + 14.5, 15, me.ill ? '#16181D' : onColor(g.id), { w: 800 }); c.fillStyle = T.line; c.beginPath(); c.roundRect(x - 40, y + 33, 80, 4, 2); c.fill(); c.fillStyle = T.ink; c.beginPath(); c.roundRect(x - 40, y + 33, Math.max(4, 80 * clamp(1 - (t - this.from) / SPAN, 0, 1)), 4, 2); c.fill();
  }
}
