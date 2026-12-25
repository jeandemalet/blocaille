// Dernier debout sur un même parcours : chacun fait tourner le sien, les autres courent à côté, en transparence.
import { T, SLOT, block, rrect } from './theme.js';
import { rng, mix, clamp, lerp } from './util.js';
import { Ghosts, fell, dot } from './kit.js';
import { eyes } from './mini.js';

export const DT = 1 / 120;
/** Vitesse qui grandit puis plafonne : at(t) la distance, v(t) la vitesse, when(s) l'instant. */
export const pace = (v0, a, vm) => { const E = (vm - v0) / a, S = v0 * E + a * E * E / 2; return { v: t => Math.min(vm, v0 + a * Math.max(0, t)), at: t => t <= 0 ? 0 : t < E ? v0 * t + a * t * t / 2 : S + vm * (t - E), when: s => s <= 0 ? 0 : s < S ? (Math.sqrt(v0 * v0 + 2 * a * s) - v0) / a : E + (s - S) / vm }; };

/** Une partie simulée. die() rend vrai si l'on meurt vraiment ; après une vie perdue, on est intouchable un instant. */
export class Run {
  constructor(seed, salt) { this.t = 0; this.dead = false; this.score = 0; this.ev = []; this.safe = -1; this.idle = 2.5; this.wob = 0; this.r = rng(mix(seed, salt)); }
  die() { return this.t >= this.safe && (this.dead = true); }
  /** idle : jusque-là, les jeux où l'on tombe tout de suite tiennent le joueur en l'air tant qu'il n'a pas touché l'écran. */
  back() { this.dead = false; this.safe = this.t + 1.7; this.idle = this.t + 1.5; this.reset?.(); }
}
export const LIVES = 3;
/** Sim : t, dead, score, ev, step(dt), auto() qui joue bien, state() à montrer aux autres. */
export const trial = (m, Sim, View) => ({ secs: 90, last: true, cat: 'adresse', ...m, client: g => new View(g, new Sim(g.seed, g.ids.length)), bot: b => robot(b, new Sim(b.seed, b.ids.length), m.calm ?? 1) });
/** Le robot joue comme il faut, sauf quand il a la tête ailleurs : de plus en plus souvent. */
const robot = (b, s, calm) => {
  let said = -1, off = 0, next = 3 + b.rng() * 6 * calm, n = LIVES; s.wob = b.rng(); return { tick(t) {
    while (s.t < t && !s.dead) { if (s.t > next) { off = s.t + .2 + b.rng() * .6; next = s.t + calm * lerp(4, 21, b.level) * (.35 + b.rng() * 1.3) / (1 + s.t / 26); } if (s.t > off) s.auto(); else s.drift?.(); s.step(DT * 2); if (s.dead && --n > 0) s.back(); } s.ev.length = 0; b.score(Math.floor(s.score));
    if (s.dead) return b.out(); if (t - said > .09) { said = t; b.cast([+s.t.toFixed(2), ...s.state().map(v => +v.toFixed(2)), s.t < s.safe ? 1 : 0]); }
  } };
};

/** Vue : une fenêtre arrondie de 100 unités de haut. world(c, t, w) peint le parcours, hero(c, état, id, a, t, u) un joueur. */
export class Trial {
  constructor(g, s) { this.g = g; this.s = s; this.gh = new Ghosts(g); this.wide = 0; g.lives = { n: LIVES, max: LIVES }; }
  on(f, d) { this.gh.on(f, d); }
  lost(id) { fell(this.g, id); }
  layout() { const A = this.g.area, m = 10; let w = A.w - 2 * m, x = A.x + m; if (this.wide) { const k = Math.min(w, A.h * this.wide / 100); x += (w - k) / 2; w = k; } this.F = { x, y: A.y, w, h: this.wide ? Math.min(A.h, w * 100 / this.wide) : A.h }; this.F.y += (A.h - this.F.h) / 2; this.u = this.F.h / 100; this.w = this.F.w / this.u; }
  /** Avance ma partie jusqu'à l'instant présent. */
  run(t) {
    const g = this.g, s = this.s; if (!g.live() || s.dead) return; while (s.t < t && !s.dead) { if (this.pilot) s.auto(); s.step(DT); } for (const e of s.ev.splice(0)) this.ev(e); g.score(Math.floor(s.score)); this.gh.tell([s.t, ...s.state(), s.t < s.safe ? 1 : 0], s.dead);
    if (s.dead) { const p = this.spot(s.state(), s.t); if (--g.lives.n > 0) { s.back(); this.runs = -1; g.sfx('hit'); g.buzz('fall'); g.fx.shake(14); g.fx.burst(p.x, p.y, SLOT[g.id], 14, 300, 10); return; } g.sfx('crash'); g.fx.burst(p.x, p.y, SLOT[g.id], 26, 380, 13); g.fx.ring(p.x, p.y, 120, SLOT[g.id]); g.out(); }
  }
  /** Où je suis, à l'écran. */
  spot(st, t) { const [x, y] = this.place(st, t, t); return { x: this.F.x + x * this.u, y: this.F.y + y * this.u }; }
  ev(e) { const g = this.g; if (e === 'tap') { g.sfx('tap', { rate: 1.3, vol: .7 }); g.buzz('tick'); } else if (e === 'pass') { this.runs = (this.runs ?? -1) + 1; g.note(this.runs % 12, { vol: .6 }); } else if (e === 'jump') { g.sfx('swish', { rate: 1.4, vol: .4 }); g.buzz('tick'); } else if (e === 'land') g.sfx('place', { vol: .3 }); }
  down(p) { if (!this.s.dead) this.s.tap?.(p.x < this.g.W / 2 ? -1 : 1, p); } key(e) { if (e.key === ' ' || e.key === 'ArrowUp') this.s.tap?.(1); }
  draw(c, dt, t) {
    this.run(t); const g = this.g, s = this.s, n = s.dead || !g.plays ? Math.max(0, t) : Math.max(0, s.t), { F, u } = this; c.save(); rrect(c, F.x, F.y, F.w, F.h, 16); c.clip(); c.fillStyle = T.panel; c.fillRect(F.x, F.y, F.w, F.h); c.translate(F.x, F.y); c.scale(u, u);
    this.world(c, n, this.w, dt); this.gh.each((id, a) => this.hero(c, a.slice(1), id, a.at(-1) > .5 && n % .24 < .12 ? .2 : .5, n, a[0])); if (g.plays && !s.dead) { if (s.t < s.safe && s.t % .2 < .1) c.globalAlpha = .35; this.hero(c, s.state(), g.id, 1, n, s.t); c.globalAlpha = 1; } this.front?.(c, n, this.w, dt); c.restore(); this.after?.(c, t);
  }
  bl(c, x, y, s, col, k, a) { const u = this.u; c.save(); c.scale(1 / u, 1 / u); block(c, x * u, y * u, s * u, col, k, a); c.restore(); }
}
/** Un joueur : son bloc, deux yeux, de face si look vaut 2. (x, y) au centre. */
export function guy(v, c, x, y, s, id, a = 1, rot = 0, look = 1) {
  c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); v.bl(c, -s / 2, -s / 2, s, SLOT[id]); if (look === 2) eyes(c, 0, -.1 * s, s * .17, 0, .3); else if (look) for (const k of [-.02, .26]) { dot(c, (k * look) * s, -.1 * s, s * .13, '#fff'); dot(c, (k * look + .04 * look) * s, -.09 * s, s * .065, '#16181D'); } c.restore();
}
/** Vignette tirée du vrai jeu : un robot joue, la vignette suit le bloc de près. */
export const film = (Sim, View, { seed = 7, from = 2, secs = 4, zoom = 1.7, wide = 0, at = .5 } = {}) => {
  let v = null, st; const make = () => { const s = new Sim(seed, 3); st = []; while (s.t < from + secs + .2) { s.auto(); s.step(DT); s.dead = false; st.push([s.t, s.state(), s.top]); } v = Object.create(View.prototype); Object.assign(v, { s: new Sim(seed, 3), g: { id: 1, ids: [1], seed }, w: wide || 100 / zoom, u: 1, demo: true }); v.init?.(); };
  return [secs, (c, t) => { if (!v) make(); const n = from + t, k = Math.min(st.length - 1, Math.round(n / DT)), e = st[k]; if (e[2] !== undefined) { let m = 0; for (let i = 0; i < 60; i++) m += st[Math.max(0, k - i)][2] / 60; v.eye = m - 46; } const [x, y] = v.place(e[1], n, n), z = 100 / (wide || 100 / zoom), top = clamp(y - at * 100 / z, 0, 100 - 100 / z); v.u = z; c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); c.scale(z, z); c.translate(0, -top); v.world(c, n, v.w, 0); v.hero(c, e[1], 1, 1, n, n); c.restore(); }];
};
