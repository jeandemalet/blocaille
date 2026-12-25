// Un stand par joueur, le même pour tous : on y fait des points, et les autres voient le sien en petit.
import { T, COL, SLOT, block, rrect, text } from './theme.js';
import { rng, mix, clamp, lerp } from './util.js';
import { box, dot } from './mini.js';

const DT = 1 / 120;
/** Une partie : t, score, ev (à montrer), step(dt), auto() pour les robots, look() pour les autres, recv(k) quand on nous envoie quelque chose. */
export class Play {
  constructor(seed, salt) { this.t = 0; this.score = 0; this.ev = []; this.r = rng(mix(seed, salt)); this.stun = 0; this.lv = .6; this.rb = rng(mix(seed, salt + 1)); this.combo = 0; }
  add(v, x, y) { const was = this.score; this.score = Math.max(0, this.score + v); this.ev.push(['gain', this.score - was, x, y]); }
  hurt(s) { this.stun = this.t + s; this.combo = 0; this.ev.push(['hurt', s]); }
  get out() { return this.t < this.stun; }
  look() { return []; }
}
/** En petit : des ronds de couleur, quatre nombres chacun. */
const peek = (c, m, x, y, s) => { const H = m?.[0] ?? 150, k = s / Math.max(100, H), w = 100 * k, h = H * k, X = x + (s - w) / 2, Y = y + (s - h) / 2; c.save(); rrect(c, X, Y, w, h, 4); c.fillStyle = T.cell; c.fill(); c.clip(); if (m) for (let i = 1; i < m.length; i += 4) { c.fillStyle = m[i + 3] ? COL[m[i + 3]] : T.sub; c.beginPath(); c.arc(X + m[i] * k, Y + m[i + 1] * k, Math.max(1, m[i + 2] * k), 0, 7); c.fill(); } c.restore(); };
export const stand = (m, Sim, View) => ({
  secs: 60, cat: 'adresse', mini: [1, 1], peek, ...m, client: g => new View(g, new Sim(g.seed)),
  bot(b) { const s = new Sim(b.seed); let said = 0; s.lv = b.level; s.rb = b.rng; s.robot = true; return { on(f, d) { if (d?.a) s.recv?.(d.a); }, tick(t) { while (s.t < t) { if (!s.out) s.auto(DT * 2); s.step(DT * 2); } for (const e of s.ev.splice(0)) if (e[0] === 'send') { const l = b.foes(); if (l.length) b.to(b.rng.pick(l), { a: e[1] }); } b.score(Math.floor(s.score)); if (t - said > .25) { said = t; b.snap(pack(s)); } } }; },
});
const pack = s => [s.H ?? 150, ...s.look().map(v => Math.round(v))];

export class Stand {
  constructor(g, s) { this.g = g; this.s = s; this.H = s.H ?? 150; this.init?.(); }
  layout() { const A = this.g.area, u = this.u = Math.min((A.w - 14) / 100, A.h / this.H); this.F = { x: A.x + (A.w - 100 * u) / 2, y: A.y + (A.h - this.H * u) / 2, w: 100 * u, h: this.H * u }; }
  /** Du doigt au stand, et retour. */
  pt(p) { return [(p.x - this.F.x) / this.u, (p.y - this.F.y) / this.u]; }
  px(x, y) { return { x: this.F.x + x * this.u, y: this.F.y + y * this.u }; }
  on(f, d) { if (!d?.a) return; const g = this.g; this.s.recv?.(d.a); g.sfx('warn', { vol: .6 }); g.buzz('twice'); const p = g.foeAt(f), q = this.px(50, 20); g.fx.fly(p.x, p.y, q.x, q.y, SLOT[f], 3, 18); }
  down(p) { if (!this.s.out) this.s.down?.(...this.pt(p), p.id); } move(p) { this.s.move?.(...this.pt(p), p.id); } up(p) { this.s.up?.(...this.pt(p), p.id); } cancel() { this.s.up?.(50, 50, -1, true); }
  key(e) { if (e.key === ' ') { this.s.down?.(50, 75, 0); this.s.up?.(50, 75, 0); } }
  draw(c, dt, t) {
    const { g, s, F, u } = this; if (g.live()) while (s.t < t) { if (this.pilot && !s.out) s.auto(DT); s.step(DT); }
    for (const e of s.ev.splice(0)) this.feel(e); g.score(Math.floor(s.score)); const n = performance.now(); if (n - (this.said ?? 0) > 180) { this.said = n; g.snap(pack(s)); }
    c.save(); rrect(c, F.x, F.y, F.w, F.h, 16); c.clip(); c.fillStyle = T.panel; c.fillRect(F.x, F.y, F.w, F.h); c.translate(F.x, F.y); c.scale(u, u); this.world(c, s, Math.max(0, t), dt); if (s.out) { c.globalAlpha = .5 * clamp((s.stun - s.t) * 3, 0, 1); c.fillStyle = T.bg; c.fillRect(0, 0, 100, this.H); c.globalAlpha = 1; } c.restore(); this.after?.(c, t);
  }
  feel(e) {
    const g = this.g, [k, a, x, y] = e; if (k === 'gain') { if (a > 0 && x !== undefined) { const p = this.px(x, y); g.gain(a, p.x, p.y, { size: 20 + Math.min(20, a * 2.5) }); } else if (a < 0) { const p = this.px(x ?? 50, y ?? 50); g.gain(a, p.x, p.y, { size: 28, color: COL[1] }); } }
    else if (k === 'hurt') { g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(13); } else if (k === 'send') { const id = g.foe(); if (id !== null) { g.to(id, { a }); const p = this.px(50, 40), q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, SLOT[g.id], 4, 20); g.sfx('swish'); } }
    else if (k === 'sfx') { g.sfx(a, x ?? {}); if (y) g.buzz(y); } else if (k === 'note') { g.note(Math.min(16, a), { vol: x ?? .7 }); g.buzz('tick'); } else if (k === 'burst') { const p = this.px(x, y); g.fx.burst(p.x, p.y, a || SLOT[g.id], e[4] ?? 10, e[5] ?? 260, e[6] ?? 9); } else if (k === 'ring') { const p = this.px(x, y); g.fx.ring(p.x, p.y, e[4] ?? 60, a); } else if (k === 'say') { const p = this.px(x ?? 50, y ?? 40); g.fx.text(p.x, p.y, a, { size: 24, color: e[4] ? COL[e[4]] : undefined }); } else if (k === 'shake') g.fx.shake(a); else this.ev?.(e);
  }
  bl(c, x, y, s, col, k, a) { const u = this.u; c.save(); c.scale(1 / u, 1 / u); block(c, x * u, y * u, s * u, col, k, a); c.restore(); }
}
/** Vignette : un robot joue, vu à partir de la hauteur top, sur 100 / zoom de large. */
export const booth = (Sim, View, { seed = 5, from = 1, secs = 6, top = 0, zoom = 1, left = 0 } = {}) => {
  let v = null, was = 1e9; const make = () => { const s = new Sim(seed); s.lv = .95; s.robot = true; v = Object.create(View.prototype); Object.assign(v, { s, H: s.H ?? 150, u: zoom, F: { x: 0, y: 0, w: 100, h: 100 }, demo: true, g: { id: 1, ids: [1], seed, live: () => false, t: () => s.t } }); v.init?.(); };
  return [secs, (c, t) => { if (t < was) make(); was = t; const s = v.s; while (s.t < from + t) { if (!s.out) s.auto(DT * 2); s.step(DT * 2); } s.ev.length = 0; c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); c.scale(zoom, zoom); c.translate(-left, -top); v.world(c, s, s.t, .016); c.restore(); }];
};
export { rng, mix, clamp, lerp, T, COL, SLOT, text, box, dot, rrect };
