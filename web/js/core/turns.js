// Coups d'œil : la même question à tous, chacun répond de son côté, puis toutes les réponses sont montrées côte à côte.
import { T, COL, SLOT, block, text } from './theme.js';
import { rng, clamp, lerp, ease, inRect, draw } from './util.js';
import { box, key } from './kit.js';

const SALT = 7000, SHOW = 4.2;
/** Un bloc net, même quand on dessine à l'échelle : (x, y) son coin, dans le repère courant. */
export const bk = (c, x, y, s, col, k, a) => { const m = c.getTransform(), u = Math.hypot(m.a, m.b) / 2 || 1; c.save(); c.scale(1 / u, 1 / u); block(c, x * u, y * u, s * u, col, k, a); c.restore(); };
/** Erreur au hasard, petite le plus souvent, de l'ordre de 1. */
export const slip = r => (r() + r() + r() - 1.5) * 1.35;
const pts = (G, q, a) => { try { const v = a === undefined || a === null ? 0 : G.mark(q, a); return Number.isFinite(v) ? Math.round(clamp(v, 0, 100)) : 0; } catch { return 0; } };

/**
 * G décrit le jeu, tout se dessine dans un carré de 100 sur 100 :
 * make(r, k) la question ; mark(q, a) de 0 à 100 ; title(q), truth(q) ; start(q) réponse de départ ;
 * play(c, q, a, t, v) pendant qu'on cherche ; plate(c, q, a, k, col) la réponse montrée, k va de 0 à 1 ;
 * down, move, up (v, x, y) changent v.a ou appellent v.say(a) ; ok : il faut valider ; guess(q, e, r) la réponse d'un robot, e son erreur ; think(q, a) son temps.
 */
export const turns = G => ({
  secs: 0, referee: true, rounds: true, id: G.id, name: G.name, rule: G.rule, how: G.how, art: G.art, demo: G.demo, cat: G.cat ?? 'oeil', client: g => new Turns(g, G),
  server(s) {
    const n = G.n ?? 5; let k = -1, q, got = {}, open = false, until = 0;
    const ask = () => { if (++k >= n) return s.end(.5); q = G.make(draw(s.seed, SALT, k), k); got = {}; open = true; until = s.t() + (G.time ?? 12) + (G.wait?.(q) ?? 0) + .8; s.all({ k }); };
    const show = () => { open = false; const p = {}, two = k === n - 1 ? 2 : 1; for (const i of s.ids) { p[i] = pts(G, q, got[i]) * two; s.add(i, p[i]); } s.all({ k, r: got, p }); s.after(G.show ?? SHOW, ask); };
    return { tick(t) { if (k < 0) ask(); else if (open && (t > until || s.alive().every(i => got[i] !== undefined))) show(); }, on(id, d) { if (open && d.k === k && d.a !== undefined && got[id] === undefined) { got[id] = d.a; s.all({ k, h: id }); } } };
  },
  bot(b) {
    let k = -1, a, when = 1e9; const err = lerp(2.3, .7, b.level);
    return { on(f, d) { if (f !== -1 || d.k === undefined || d.h !== undefined || d.r) return; k = d.k; const q = G.make(draw(b.seed, SALT, k), k); a = G.guess(q, err * slip(b.rng), b.rng, err); when = Math.max(0, b.t()) + (G.think?.(q, a, b.rng) ?? 2 + b.rng() * 4); }, tick(t) { if (t > when) { when = 1e9; b.send({ k, a }); } } };
  },
});

export class Turns {
  constructor(g, G) { this.g = g; this.G = G; this.k = -1; this.q = null; this.phase = ''; this.hop = {}; }
  get age() { return (performance.now() - this.t) / 1000; }
  get max() { return (this.G.time ?? 12) + (this.G.wait?.(this.q) ?? 0); }
  on(f, d) {
    const g = this.g, n = performance.now(); if (f !== -1 || d.k === undefined) return;
    if (d.h !== undefined) { if (d.k === this.k) { this.hop[d.h] = n; if (d.h !== g.id) g.sfx('pick', { vol: .35 }); } return; }
    if (d.r) { this.phase = 'show'; this.r = d.r; this.p = d.p; this.ts = n; this.rang = 0; this.rank = [...g.ids].sort((a, b) => d.p[b] - d.p[a]); g.sfx('swish'); if (g.area) this.layout(); return; }
    this.k = d.k; this.q = this.G.make(draw(g.seed, SALT, d.k), d.k); this.t = n; this.phase = 'play'; this.hop = {}; this.st = {}; this.a = this.G.start?.(this.q); this.two = d.k + 1 === (this.G.n ?? 5) ? 2 : 1; g.side = this.two > 1 ? 'Compte double' : `${d.k + 1} sur ${this.G.n ?? 5}`; g.sfx('swish', { vol: .4 }); if (g.area) this.layout();
  }
  layout() {
    const A = this.g.area, lie = A.w > A.h * 1.15, top = 46; let R = { x: A.x + 14, y: A.y + top + 14, w: A.w - 28, h: A.h - top - 14 - 34 }; this.R = { ...R, h: R.h + 34 }; this.okB = null;
    if (this.G.ok) { if (lie) { const w = 128; this.okB = { x: R.x + R.w - w, y: R.y + R.h / 2 - 38, w, h: 76 }; R.w -= w + 14; } else { this.okB = { x: A.x + A.w / 2 - 105, y: R.y + R.h - 64, w: 210, h: 62 }; R.h -= 78; } }
    const s = Math.min(R.w, R.h, 620); this.S = { x: R.x + (R.w - s) / 2, y: R.y + (R.h - s) / 2, u: s / 100 }; this.top = { x: A.x, y: A.y, w: A.w, h: top };
  }
  unit(p) { return [(p.x - this.S.x) / this.S.u, (p.y - this.S.y) / this.S.u]; }
  /** Ma réponse part ; elle ne change plus. */
  say(a) { if (this.phase !== 'play') return; this.a = a; this.phase = 'wait'; this.f = null; this.g.send({ k: this.k, a }); this.g.sfx('place'); this.g.buzz('heavy'); }
  down(p) { if (this.phase !== 'play') return; if (this.okB && inRect(p, this.okB, 6)) { this.okB.t = performance.now(); this.say(this.a); return; } if (this.f != null) return; this.f = p.id; this.G.down?.(this, ...this.unit(p), p); }
  move(p) { if (this.phase === 'play' && this.f === p.id) this.G.move?.(this, ...this.unit(p), p); }
  up(p) { if (this.f !== p.id) return; this.f = null; if (this.phase === 'play') this.G.up?.(this, ...this.unit(p), p); }
  cancel() { this.f = null; }
  key(e) { if (this.phase === 'play' && e.key === 'Enter' && this.okB) this.say(this.a); }
  draw(c, dt, t) {
    if (!this.q) return; const { g, G, q, S, top } = this, n = performance.now(), show = this.phase === 'show', age = this.age, head = show ? G.truth(q) : G.title(q, age);
    text(c, head, top.x + top.w / 2, top.y + 24, 27, T.ink, { w: 800, max: top.w - 28 });
    if (show) return this.reveal(c, n);
    const left = clamp(1 - age / this.max, 0, 1), w = 150; box(c, top.x + top.w / 2 - w / 2, top.y + 46, w, 5, 2.5, T.cell); if (left > .02) box(c, top.x + top.w / 2 - w / 2, top.y + 46, w * left, 5, 2.5, left < .25 ? COL[1] : T.ink);
    if (this.phase === 'play' && age > this.max - .1 && g.live()) { const a = G.late ? G.late(this) : G.ok ? this.a : undefined; if (a !== undefined) this.say(a); }
    if (this.phase === 'play') G.tick?.(this, age); c.save(); c.translate(S.x, S.y); c.scale(S.u, S.u); if (this.phase === 'wait' && !G.vivid) c.globalAlpha = .55; G.play(c, q, this.a, age, this); c.restore();
    if (this.okB) key(c, this.okB, 'Valider', { off: this.phase !== 'play', size: 23, col: COL[2], ink: '#fff' });
    const z = 20, gap = 9, X = top.x + top.w / 2 - (g.ids.length * (z + gap) - gap) / 2, Y = g.area.y + g.area.h - z - 2; g.ids.forEach((id, i) => { const h = this.hop[id], k = h ? 1 + .35 * Math.sin(Math.min(1, (n - h) / 260) * Math.PI) : .72; block(c, X + i * (z + gap), Y, z, SLOT[id], k, h ? 1 : .35); });
  }
  /** Toutes les réponses, de la meilleure à la moins bonne. */
  reveal(c, n) {
    const { g, G, q, R } = this, l = this.rank, N = l.length, a = (n - this.ts) / 1000, foot = 40; let cols = 1, s = 0; for (let k = 1; k <= N; k++) { const z = Math.min((R.w - 12 * (k - 1)) / k, (R.h - 12 * (Math.ceil(N / k) - 1)) / Math.ceil(N / k) - foot, 300); if (z > s + .5) { s = z; cols = k; } }
    const rows = Math.ceil(N / cols), H = rows * (s + foot + 12) - 12, y0 = R.y + Math.max(0, (R.h - H) / 2), top = this.p[l[0]], m = clamp(s * .15, 15, 24);
    l.forEach((id, i) => {
      const r = i / cols | 0, inRow = r === rows - 1 ? N - r * cols : cols, x = R.x + (R.w - inRow * (s + 12) + 12) / 2 + i % cols * (s + 12), y = y0 + r * (s + foot + 12), k = ease.back(clamp((a - i * .06) / .3, 0, 1)), go = clamp((a - .35 - i * .06) / .9, 0, 1), end = a > 1.35 + i * .06, win = end && top > 0 && this.p[id] === top, v = Math.round(this.p[id] * clamp((a - .5 - i * .06) / .85, 0, 1)); if (k <= 0) return;
      c.save(); c.translate(x + s / 2, y + s / 2); c.scale(k, k); c.translate(-s / 2, -s / 2); if (win) box(c, -4, -4, s + 8, s + 8, 15, COL[SLOT[id]]); box(c, 0, 0, s, s, 12, T.panel); c.save(); c.beginPath(); c.roundRect(0, 0, s, s, 12); c.clip(); c.scale(s / 100, s / 100); const A = this.r[id]; if (A === undefined) text(c, 'Rien', 50, 51, 15, T.sub, { w: 600 }); else G.plate(c, q, A, ease.io(go), SLOT[id]); c.restore(); c.restore();
      const Y = y + s + foot / 2 + 2; block(c, x + 2, Y - m / 2, m, SLOT[id]); text(c, id === g.id ? 'Toi' : g.name(id), x + m + 9, Y + 1, m * .72, T.sub, { al: 'left', w: 600, max: s - m - 9 - m * 2.1 }); text(c, String(v), x + s - 2, Y + 1, m * (win ? 1.32 : 1.15), T.ink, { al: 'right', w: 800 });
      if (id === g.id && end && !this.rang) { this.rang = 1; const p = this.p[id] / this.two; if (p) { g.note(Math.round(p / 100 * 12)); if (win && N > 1) { g.note(Math.round(p / 100 * 12) + 2, { when: .09 }); g.buzz('heavy'); g.fx.burst(x + s / 2, y + s / 2, SLOT[id], 18, 320, 10); } else g.buzz('click'); } else g.sfx('bad', { vol: .6 }); }
    });
  }
}
/** Vignette : la question se joue (path rend la réponse à l'instant t), puis la réponse est montrée. */
export const glance = (G, q, path, T1, T2 = 1.9) => [T1 + T2, (c, t) => { const v = { demo: true, st: {}, a: path(T1 - .01), f: 1 }; if (t < T1) G.play(c, q, path(t), t, v); else G.plate(c, q, path(T1 - .01), ease.io(clamp((t - T1 - .15) / .8, 0, 1)), 2); }];
