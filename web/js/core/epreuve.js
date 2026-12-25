// Les tests : une question dessinée, des réponses dessinées, chacun à son rythme. Une erreur montre la bonne réponse, puis on passe à la suite.
import { T, COL, text } from './theme.js';
import { rng, clamp, ease } from './util.js';
import { Quiz, paced, key, press, box, dot } from './kit.js';
import { k01, tip } from './mini.js';

/** make(r, i) rend { k: la bonne réponse, … } ; n(q) combien de réponses ; lab(c, q, i, s, o) en dessine une autour de (0, 0) ;
 * play(c, q, t, v) dessine la question dans size(q, lie) unités ; v.ok : elle est résolue. alone : pas de question, que des réponses. */
export const epreuve = G => ({
  id: G.id, name: G.name, rule: G.rule, how: G.how, art: G.art, cat: 'tests', apt: G.apt, par: G.par, secs: G.secs ?? 75, trio: G.trio, demo: G.demo ?? film(G), test: G,
  client: g => new Epreuve(g, G), bot: paced(G.slow * .7, G.slow, G.fast, { miss: G.miss ?? .2, stun: 2 }),
});
const count = (G, q) => typeof G.n === 'function' ? G.n(q) : G.n ?? 4;
class Epreuve extends Quiz {
  constructor(g, G) { super(g, (r, i) => G.make(r, i, g.seed), { goal: G.goal ?? 14, wait: G.why ? 900 : 520, stun: 1900 }); this.G = G; }
  place() {
    const { G, q } = this, b = this.box; if (!G) return; const lie = b.w > b.h * 1.15, n = count(G, q), C = G.cols?.(n, lie) ?? (n > 4 ? 3 : 2), N = Math.ceil(n / C), gap = 11, top = 46; let R = { x: b.x + 14, y: b.y + top, w: b.w - 28, h: b.h - top - 12 }, X, Y, w, h; this.lie = lie;
    if (G.alone && G.flat) { const c = lie ? 2 : 1, r = Math.ceil(n / c), w = Math.min((R.w + gap) / c - gap, 380), h = Math.min((R.h + gap) / r - gap, 74); X = R.x + (R.w - c * (w + gap) + gap) / 2; Y = R.y + (R.h - r * (h + gap) + gap) * .4; this.but = Array.from({ length: n }, (_, i) => ({ x: X + i % c * (w + gap) + (lie && i === n - 1 && n % 2 ? (w + gap) / 2 : 0), y: Y + (i / c | 0) * (h + gap), w, h })); this.S = null; return; }
    if (G.alone) { const s = Math.min((R.w + gap) / (lie ? Math.ceil(n / 2) : C) - gap, (R.h + gap) / (lie ? 2 : N) - gap, 190), c = lie ? Math.ceil(n / 2) : C, r = Math.ceil(n / c); w = h = s; X = R.x + (R.w - c * (w + gap) + gap) / 2; Y = R.y + (R.h - r * (h + gap) + gap) * .42; this.but = Array.from({ length: n }, (_, i) => ({ x: X + i % c * (w + gap), y: Y + (i / c | 0) * (h + gap), w, h })); this.S = null; return; }
    if (lie) { const W = Math.min(R.w * (G.wide ?? .46), 440); w = (W + gap) / C - gap; h = Math.min((R.h + gap) / N - gap, G.flat ? 84 : w * 1.05, 150); X = R.x + R.w - W; Y = R.y + (R.h - N * (h + gap) + gap) / 2; R = { ...R, w: R.w - W - 20 }; }
    else { const W = Math.min(R.w, 460); w = (W + gap) / C - gap; h = G.flat ? clamp(R.h * .13, 52, 76) : Math.min(w * .94, R.h * (N > 1 ? .21 : .26), 150); X = R.x + (R.w - W) / 2; Y = R.y + R.h - N * (h + gap) + gap; R = { ...R, h: R.h - N * (h + gap) - 6 }; }
    this.but = Array.from({ length: n }, (_, i) => ({ x: X + i % C * (w + gap), y: Y + (i / C | 0) * (h + gap), w, h })); const [sw, sh] = G.size(q, lie), u = Math.min(R.w / sw, R.h / sh, 5.6); this.S = { x: R.x + (R.w - sw * u) / 2, y: R.y + (R.h - sh * u) / 2, u };
  }
  get age() { return (performance.now() - this.t) / 1000; }
  get busy() { return !!this.won || !!this.miss; }
  down(p) { if (this.busy || !this.but) return; const b = press(this.but, p); if (b) this.pick(this.but.indexOf(b)); }
  key(e) { const i = +e.key - 1; if (!this.busy && this.but?.[i]) { this.but[i].t = performance.now(); this.pick(i); } }
  pick(i) { const b = this.but[i]; if (i === this.q.k) { this.right(b.x + b.w / 2, b.y); this.g.fx.ring(b.x + b.w / 2, b.y + b.h / 2, b.h * .8, 2); } else { this.miss = { i, t: performance.now() }; this.wrong(this.stun); } }
  draw(c, dt, t) { if (this.miss && performance.now() > this.stop && this.g.live()) { this.miss = null; this.next(); } super.draw(c, dt, t); }
  paint(c, b, dt, n) {
    const { G, q, S } = this, t = this.age, ok = !!this.won || !!this.miss; text(c, ok && G.why ? G.why(q) : G.title(q), this.g.W / 2, b.y + 22, 23, T.ink, { w: 800, max: this.g.W - 28 }); if (S) { c.save(); c.translate(S.x, S.y); c.scale(S.u, S.u); G.play(c, q, t, { ok, at: ok ? (n - (this.won || this.miss.t)) / 1000 : 0 }); c.restore(); }
    this.but.forEach((o, i) => { const k = ease.back(clamp((t - i * .035) / .22, 0, 1)); if (k <= 0) return; const good = ok && i === q.k, bad = this.miss?.i === i; c.save(); c.translate(o.x + o.w / 2, o.y + o.h / 2); c.scale(k, k); c.globalAlpha = ok && !good && !bad ? .45 : 1; key(c, { x: -o.w / 2, y: -o.h / 2, w: o.w, h: o.h, t: o.t }, c => { G.lab(c, q, i, Math.min(o.w, o.h), o); }); c.globalAlpha = 1; if (good || bad) mark(c, o, good); c.restore(); });
  }
}
/** Le cadre d'une réponse jugée : bleu et coché, ou rouge et barré. */
function mark(c, o, good) { const x = -o.w / 2, y = -o.h / 2; c.strokeStyle = COL[good ? 2 : 1]; c.lineWidth = 4; c.beginPath(); c.roundRect(x + 2, y + 2, o.w - 4, o.h - 9, 11); c.stroke(); const X = -x - 9, Y = y + 9, r = 12; dot(c, X, Y, r, COL[good ? 2 : 1]); c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (good) { c.moveTo(X - 5, Y); c.lineTo(X - 1.5, Y + 4); c.lineTo(X + 5, Y - 4); } else { c.moveTo(X - 4, Y - 4); c.lineTo(X + 4, Y + 4); c.moveTo(X + 4, Y - 4); c.lineTo(X - 4, Y + 4); } c.stroke(); }
/** La vignette : une vraie question, puis le doigt sur la bonne réponse. */
export function film(G) {
  const D = 4.2; let q; return [D, (c, t) => {
    q ??= G.make(rng(G.seed ?? 5), G.level ?? 0, G.seed ?? 5); const n = count(G, q), C = G.alone ? G.flat ? 1 : 3 : G.cols?.(n, false) ?? (n > 4 ? 3 : 2), N = Math.ceil(n / C), ok = t > 2.6, gap = 3; let w, h, y;
    if (G.alone) { w = h = Math.min(96 / C - gap, 92 / N - gap); if (G.flat) w = 72; y = 50 - (N * (h + gap) - gap) / 2; } else { h = G.flat ? 14 : N > 1 ? 21 : 26; w = Math.min(94 / C - gap, G.flat ? 46 : h * 1.5); y = 98 - N * (h + gap) + gap; const [sw, sh] = G.size(q, false), H = y - 5, u = Math.min(94 / sw, H / sh); c.save(); c.translate(50 - sw * u / 2, 3 + (H - sh * u) / 2); c.scale(u, u); G.play(c, q, t, { ok, at: t - 2.6, film: true }); c.restore(); }
    const X = 50 - (C * (w + gap) - gap) / 2, at = i => [X + i % C * (w + gap), y + (i / C | 0) * (h + gap)]; for (let i = 0; i < n; i++) { const [x, Y] = at(i), k = ease.back(k01(t, .1 + i * .05, .4 + i * .05)); if (k <= 0) continue; c.save(); c.translate(x + w / 2, Y + h / 2); c.scale(k, k); if (ok && i !== q.k) c.globalAlpha = .4; box(c, -w / 2, -h / 2, w, h, 4, T.cell); G.lab(c, q, i, Math.min(w, h), { w, h }); c.globalAlpha = 1; if (ok && i === q.k) { c.strokeStyle = COL[2]; c.lineWidth = 1.8; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 4); c.stroke(); } c.restore(); }
    if (t > 1.6 && t < 3) { const [x, Y] = at(q.k); tip(c, x + w / 2, Y + h / 2, k01(t, 2.3, 2.6)); }
  }];
}

/* ---------- Figures ---------- */
const poly = l => c => { c.beginPath(); for (const [x, y] of l) c.lineTo(x, y); c.closePath(); }, ngon = (n, a = -Math.PI / 2, r = 1) => Array.from({ length: n }, (_, i) => [Math.cos(a + i / n * 6.2832) * r, Math.sin(a + i / n * 6.2832) * r]);
/** Neuf formes de rayon 1 : carré, rond, triangle, pentagone, étoile, losange, croix, hexagone, flèche. */
export const FORMS = [
  c => { c.beginPath(); c.roundRect(-.8, -.8, 1.6, 1.6, .12); }, c => { c.beginPath(); c.arc(0, 0, .92, 0, 7); }, poly([[0, -.95], [.98, .78], [-.98, .78]]), poly(ngon(5)), poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .46 : 1.06; return [Math.cos(a) * r, Math.sin(a) * r]; })),
  poly([[0, -1.05], [.78, 0], [0, 1.05], [-.78, 0]]), poly([[-.32, -.95], [.32, -.95], [.32, -.32], [.95, -.32], [.95, .32], [.32, .32], [.32, .95], [-.32, .95], [-.32, .32], [-.95, .32], [-.95, -.32], [-.32, -.32]]), poly(ngon(6, 0)), poly([[0, -1], [.85, .05], [.32, .05], [.32, .95], [-.32, .95], [-.32, .05], [-.85, .05]]),
];
/** Une figure : k forme, col couleur, f 0 pleine, 1 en contour, 2 rayée ; a angle. */
export function fig(c, { k, col, f = 0, a = 0 }, x, y, r) {
  const h = typeof col === 'number' ? COL[col] : col; c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(r, r); c.lineJoin = 'round'; FORMS[k](c); c.fillStyle = c.strokeStyle = h; if (!f) c.fill(); else { if (f === 2) { c.save(); c.clip(); c.lineWidth = .17; for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * .4 - 1.2, 1.2); c.lineTo(i * .4 + 1.2, -1.2); c.stroke(); } c.restore(); FORMS[k](c); } c.lineWidth = .2; c.stroke(); } c.restore();
}
