import { T, SLOT, text } from './theme.js';
import { rng, clamp, lerp, ease } from './util.js';
import { Quiz, paced, key, press } from './kit.js';
import { tip } from './mini.js';

const quiet = { sfx() { }, note() { }, buzz() { }, fx: { burst() { }, ring() { }, shake() { }, text() { }, fly() { } } };

/** Casse-tête à son rythme : les mêmes grilles pour tous, un point par grille finie.
 * make(r, i) rend la question ; start(q) son état ; size(q, lie) sa taille en cases ; play(c, q, s, v) la dessine, dix unités par case ;
 * down, move, up(v, x, y) en cases, swipe(v, d) ; done(v) ; solve(q) les gestes qui la résolvent, chacun une liste de points. */
export const casse = G => ({
  id: G.id, name: G.name, rule: G.rule, how: G.how, art: G.art, cat: G.cat ?? 'tete', secs: G.secs ?? 90, trio: G.trio,
  demo: film(G), client: g => new Casse(g, G), bot: paced(G.first ?? G.slow * .8, G.slow, G.fast, { miss: G.miss ?? .1, stun: 2 }), puzzle: G,
});

/** L'horloge des animations, commune au jeu et à la vignette. */
const clock = {
  /** Où en est une animation partie à ts, de 0 à 1. */
  k(ts, d = .16) { return clamp((this.T - (ts ?? -9)) / d, 0, 1); },
  pop(ts, d = .22) { return ease.back(this.k(ts, d)); },
};
class Casse extends Quiz {
  constructor(g, G) { super(g, G.make, { goal: G.goal ?? 8, wait: 720, stun: 1100 }); this.G = G; this.col = SLOT[g.id] ?? 1; this.fresh(); }
  get T() { return performance.now() / 1000; }
  fresh() { if (!this.G) return; this.s = this.G.start(this.q); this.held = false; }
  place() {
    const b = this.box, lie = this.lie = b.w > b.h * 1.15, z = 50, one = !this.G.redo; let R;
    if (lie) { const x = b.x + b.w - z - 10, y = b.y + b.h / 2; this.pads = [one ? null : { x, y: y - z - 8, w: z, h: z }, { x, y: one ? y - z / 2 : y + 8, w: z, h: z }]; R = { x: b.x + 10, y: b.y + 44, w: b.w - z - 32, h: b.h - 54 }; }
    else { const y = b.y + b.h - z - 8, x = b.x + b.w / 2; this.pads = [one ? null : { x: x - z - 9, y, w: z, h: z }, { x: one ? x - z / 2 : x + 9, y, w: z, h: z }]; R = { x: b.x + 16, y: b.y + 42, w: b.w - 32, h: b.h - 42 - z - 24 }; }
    const [w, h] = this.G.size(this.q, lie), u = Math.min(R.w / w, R.h / h, this.G.max ?? 84) / 10; this.S = { x: R.x + (R.w - w * u * 10) / 2, y: R.y + (R.h - h * u * 10) / 2, u, w, h };
  }
  spot(p) { return [(p.x - this.S.x) / this.S.u / 10, (p.y - this.S.y) / this.S.u / 10]; }
  /** Un point de la grille, à l'écran. */
  pix(x, y) { return { x: this.S.x + x * this.S.u * 10, y: this.S.y + y * this.S.u * 10 }; }
  down(p) {
    if (this.busy || !this.S) return; const g = this.g, [redo, pass] = this.pads;
    if (redo && press([redo], p, 6)) { this.fresh(); g.sfx('swish', { vol: .5 }); g.buzz('click'); return; }
    if (press([pass], p, 6)) { g.sfx('pass'); g.buzz('click'); this.combo = 0; this.next(); this.long = 2500; this.stop = this.cold = performance.now() + 2500; return; }
    this.held = true; const [x, y] = this.spot(p); this.from = p; this.gone = false; this.G.down?.(this, x, y); this.check();
  }
  move(p) { if (!this.held || this.busy) return; const [x, y] = this.spot(p), G = this.G; G.move?.(this, x, y); if (G.swipe && !this.gone) { const X = p.x - this.from.x, Y = p.y - this.from.y; if (Math.hypot(X, Y) > 20) { this.gone = true; G.swipe(this, Math.abs(X) > Math.abs(Y) ? X > 0 ? 1 : 3 : Y > 0 ? 2 : 0); } } this.check(); }
  up(p) { if (!this.held) return; this.held = false; if (this.busy) return; const [x, y] = p ? this.spot(p) : [-9, -9]; this.G.up?.(this, x, y); this.check(); }
  cancel() { this.up(); }
  key(e) { const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key), G = this.G; if (d < 0 || this.busy) return; if (G.swipe) G.swipe(this, d); else G.arrow?.(this, d); this.check(); }
  check() { if (this.won || !this.G.done(this)) return; this.held = false; this.wonAt = this.T; const p = this.pix(this.S.w / 2, this.S.h / 2); this.g.fx.burst(p.x, p.y, this.col, 16, 300, 12); this.right(p.x, p.y); }
  /** Le geste était mauvais : on attend un peu. */
  oops(ms) { this.held = false; this.wrong(ms); }
  paint(c, b, dt, n, k) {
    const { G, S } = this, w = this.won ? Math.min(1, (n - this.won) / 720) : 0; text(c, typeof G.title === 'function' ? G.title(this.q, this.s) : G.title, S.x + S.w * S.u * 5, b.y + 19, 22, T.ink, { w: 800, max: b.w - (this.lie ? 90 : 20) });
    c.save(); const e = ease.out(k), out = w > .72 ? (w - .72) / .28 : 0, z = (.94 + .06 * e) * (1 + Math.sin(Math.min(1, w * 3.2) * Math.PI) * .035); c.globalAlpha = Math.max(0, Math.min(e, 1 - out)); c.translate(S.x + S.w * S.u * 5, S.y + S.h * S.u * 5); c.scale(S.u * z, S.u * z); c.translate(-S.w * 5, -S.h * 5); G.play(c, this.q, this.s, this); c.restore();
    this.pads.forEach((o, i) => o && key(c, o, i ? skip : again));
  }
}
Object.assign(Casse.prototype, clock);
const again = c => { c.strokeStyle = c.fillStyle = T.ink; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 9.5, -.9, 4.1); c.stroke(); c.beginPath(); c.moveTo(1.5, -12.5); c.lineTo(11.5, -10.5); c.lineTo(5, -2.5); c.closePath(); c.fill(); };
const skip = c => { c.fillStyle = T.ink; for (const x of [-10, 0]) { c.beginPath(); c.moveTo(x, -8.5); c.lineTo(x + 9.5, 0); c.lineTo(x, 8.5); c.closePath(); c.fill(); } c.fillRect(9.5, -8.5, 3, 17); };

/** Les gestes d'une solution, datés. */
export const gestures = (G, q) => {
  const ev = []; let t = .5; for (const l of G.solve(q)) { if (typeof l === 'number') { ev.push([t, 'swipe', l]); t += .45; continue; } ev.push([t, 'down', ...l[0]]); for (let i = 1; i < l.length; i++) { const n = Math.max(1, Math.round(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) * 2)); for (let j = 1; j <= n; j++) { t += .055; ev.push([t, 'move', lerp(l[i - 1][0], l[i][0], j / n), lerp(l[i - 1][1], l[i][1], j / n)]); } } t += .04; ev.push([t, 'up', ...l.at(-1)]); t += .3; } return [ev, t];
};
/** Une grille rejouée jusqu'à l'instant t. */
export const replay = (G, q, ev, t) => { const v = Object.assign(Object.create(clock), { G, g: quiet, q, s: G.start(q), T: -5, col: 2, held: false, demo: true, oops() { } }); let at = null, last = 0; for (const [e, a, x, y] of ev) { if (e > t) { if (at && a !== 'swipe') { const k = clamp((t - last) / (e - last || 1), 0, 1); at = [lerp(at[0], x, k), lerp(at[1], y, k)]; } break; } v.T = e; if (a === 'swipe') G.swipe(v, x); else { v.held = a !== 'up'; G[a]?.(v, x, y); at = [x, y]; } last = e; } v.T = t; if (G.done(v)) v.won = 1; return [v, at]; };
/** La vignette : une vraie grille, résolue au doigt. */
function film(G) {
  const D = 4.4; let q, ev, P; return [D, (c, t) => {
    if (!q) { q = G.make(rng(G.seed ?? 7), G.level ?? 0); let L; [ev, L] = gestures(G, q); const k = Math.min(1, 3.4 / L); ev.forEach(e => { e[0] = .4 + (e[0] - .4) * k; }); P = .4 + (L - .4) * k + 1.1; }
    const [v, at] = replay(G, q, ev, t * P / D), [w, h] = G.size(q, false), u = Math.min(94 / w, 94 / h) / 10, X = 50 - w * u * 5, Y = 50 - h * u * 5; c.save(); c.translate(X, Y); c.scale(u, u); G.play(c, q, v.s, v); c.restore(); if (at && !v.won) tip(c, X + at[0] * u * 10, Y + at[1] * u * 10, v.held ? .5 : 0);
  }];
}
