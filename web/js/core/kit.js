// Ce que partagent les petits jeux : boutons, pistes, questions à son rythme ou au plus vite, fantômes, éliminations.
import { INK, T, COL, SLOT, face, text, shade, fontOf, numTile, board } from './theme.js';
import { rng, mix, clamp, lerp, ease, inRect } from './util.js';
import { box, dot, line } from './mini.js';
export { box, dot, line, inRect };

export const now = () => performance.now();
/** Avance d'une animation commencée à l'instant a, durant d millisecondes. */
export const since = (a, d) => clamp((performance.now() - (a ?? -1e6)) / d, 0, 1);
export const born = (a, d = 260) => ease.back(since(a, d));
/** Une grille de nx sur ny cases, au milieu d'un rectangle. */
export const fit = (A, nx, ny, max = 72, up = .5) => { const q = Math.min(A.w / nx, A.h / ny, max); return { q, x: A.x + (A.w - q * nx) / 2, y: A.y + (A.h - q * ny) * up, w: q * nx, h: q * ny }; };
export const row = (n, x, y, w, h, gap = 8) => Array.from({ length: n }, (_, i) => ({ x: x + i * (w + gap) / n, y, w: (w + gap) / n - gap, h }));
export const inset = (A, x, y = x) => ({ x: A.x + x, y: A.y + y, w: A.w - 2 * x, h: A.h - 2 * y });
export const at = (g, p) => { const x = Math.floor((p.x - g.x) / g.q), y = Math.floor((p.y - g.y) / g.q); return { x, y }; };

/** Touche en relief, qui s'enfonce. label : un texte, ou une fonction qui dessine autour de (0, 0). */
export function key(c, b, label, { col = T.panel, ink = T.ink, size = Math.min(b.h * .46, b.w * .42), off = false, r = 14 } = {}) {
  const d = 5 * since(b.t, 140), a = c.globalAlpha, y0 = b.y + 5 - d, h = b.h - 5 + d; c.globalAlpha = off ? a * .4 : a; box(c, b.x, y0, b.w, h, r, INK); box(c, b.x + 2.5, y0 + 2.5, b.w - 5, h - 5, r - 2.5, shade(col, col === T.panel && !T.dark ? -.18 : -.32)); box(c, b.x + 2.5, y0 + 2.5, b.w - 5, b.h - 10, r - 2.5, shade(col, .45)); box(c, b.x + 2.5, y0 + 4.5, b.w - 5, b.h - 12, r - 3, col);
  const x = b.x + b.w / 2, y = y0 + b.h / 2 - 2.5; if (typeof label === 'function') { c.save(); c.translate(x, y); label(c, ink); c.restore(); } else text(c, label, x, y, size * 1.08, ink, { w: 800, max: b.w - 12 }); c.globalAlpha = a;
}
/** Case avec un chiffre ou un signe ; en couleur, elle prend du relief. */
export const cell = (c, x, y, q, label, { col = T.cell, ink = T.ink, k = 1, size = .5, h = q } = {}) => { if (k <= .02) return; const w = (q - 3) * k, H = (h - 3) * k, X = x + (q - w) / 2, Y = y + (h - H) / 2, r = Math.min(q, h) * .2; if (col === T.cell || col[0] !== '#') box(c, X, Y, w, H, r, col); else { box(c, X - .5, Y - .5, w + 1, H + 1, r, INK); box(c, X + 1.5, Y + 1.5, w - 3, H - 3, r - 1.5, shade(col, -.3)); box(c, X + 1.5, Y + 1.5, w - 3, H - 3 - H * .09, r - 1.5, col); } if (label !== '' && label !== undefined) text(c, String(label), x + q / 2, y + h * .5, Math.min(q, h) * size * k, ink, { w: 700 }); };
/** Chiffre blanc sur un bloc brillant. col : numéro de couleur. */
export const gem = (c, x, y, q, v, col, { k = 1, ink = '#fff', size = .58 } = {}) => numTile(c, x + .5, y + .5, q - 1, col, v, k, ink, size);
export const panel = (c, G, m = 7) => board(c, G.x - m, G.y - m, G.w + 2 * m, G.h + 2 * m, 13);
/** Le premier bouton sous le doigt, enfoncé. */
export const press = (l, p, m = 5) => { const b = l.find(b => inRect(p, b, m)); if (b) b.t = performance.now(); return b; };

/** Où en est chacun : un bloc par joueur, sur sa piste. En largeur, la colonne de gauche le dit déjà. */
export class Lanes {
  constructor(g, goal = 20) { this.g = g; this.goal = goal; this.run = {}; }
  layout() { const A = this.g.area, n = this.g.ids.length; if (this.g.bar) { this.h = 0; return { x: 0, y: A.y, w: A.w, h: A.h }; } this.h = clamp(136 / n, 22, 34); this.y = A.y + 2; const y = this.y + n * this.h + 12; return { x: 0, y, w: A.w, h: A.y + A.h - y }; }
  draw(c, dt) {
    if (!this.h) return; const g = this.g, h = this.h, best = Math.max(...g.ids.map(i => g.scores[i] ?? 0)), len = Math.max(this.goal, best * 1.12), x0 = 16, w = g.W - 32, z = h - 5; g.ids.forEach((id, i) => {
      const y = this.y + i * h, v = this.run[id] = lerp(this.run[id] ?? 0, clamp((g.scores[id] ?? 0) / len, 0, 1), Math.min(1, dt * 10)), X = x0 + v * (w - z); box(c, x0 - 2, y + h / 2 - 5, w + 4, 10, 5, INK); box(c, x0, y + h / 2 - 3, w, 6, 3, T.cell); box(c, x0, y + h / 2 - 3, X - x0 + z / 2, 6, 3, COL[SLOT[id]]); face(c, id, X, y + 1, z + 3); if (g.t() < 3) text(c, id === g.id ? 'Toi' : g.name(id), X + z + 8, y + h / 2 + 1, 13, T.sub, { al: 'left' });
    });
  }
}

/** Questions à la suite, les mêmes pour tous, chacun à son rythme. make(r, i) fait la i-ième question. */
export class Quiz {
  constructor(g, make, { goal = 20, wait = 260, stun = 1000 } = {}) { this.g = g; this.make = i => make(rng(mix(g.seed, 9000 + i)), i); this.lanes = new Lanes(g, goal); this.wait = wait; this.stun = stun; this.i = -1; this.n = 0; this.combo = 0; this.stop = 0; this.next(); }
  next() { this.i++; this.q = this.make(this.i); this.t = performance.now(); this.won = 0; this.fresh?.(); if (this.box) this.place?.(); }
  layout() { this.box = this.lanes.layout(); this.place?.(); }
  get busy() { return !!this.won || performance.now() < this.stop; }
  right(x = this.g.W / 2, y = this.box.y + 30, v = 1) { const g = this.g; if (this.won) return; this.won = performance.now(); this.n += v; this.combo++; g.score(this.n); g.note(Math.min(this.combo, 14), { vol: .85 }); g.sfx('place', { vol: .5 }); g.buzz('heavy'); if (v > 1) g.gain(v, x, y, { size: 32 }); }
  wrong(ms = this.stun) { const g = this.g; this.stop = this.cold = performance.now() + ms; this.long = ms; this.combo = 0; g.sfx('bad'); g.buzz('twice'); g.fx.shake(10); }
  draw(c, dt, t) {
    this.lanes.draw(c, dt); const n = performance.now(); if (this.won && n - this.won > this.wait && this.g.live()) this.next(); this.paint(c, this.box, dt, n, ease.out(clamp((n - this.t) / 220, 0, 1)), t);
    if (n < this.stop) { const k = (this.stop - n) / this.long, w = Math.min(220, this.g.W * .5) * k; box(c, this.g.W / 2 - w / 2, this.box.y + this.box.h - 8, w, 6, 3, COL[1]); }
  }
}
/** Robot d'un jeu à questions : tant de secondes par réponse, du plus lent au plus vif. */
export const paced = (first, slow, fast, { miss = .16, stun = 1, v = 1 } = {}) => b => { let n = 0, i = 0, at = first * (.8 + b.rng() * .4); return { tick(t) { if (t < at || !b.live()) return; at = t + lerp(slow, fast, b.level) * (.7 + b.rng() * .6); if (b.rng() < miss * (1.4 - b.level)) { at += stun; return; } n += typeof v === 'function' ? v(i, b) : v; i++; b.score(n); } }; };

/** Une question pour tous : le premier qui trouve marque, et la suivante arrive. */
export const buzzer = (make, good, { gap = 1, max = 20, pts = () => 1, seed = 8000 } = {}) => s => {
  let k = -1, q = null, open = false, until = 0; const ask = () => { q = make(rng(mix(s.seed, seed + ++k)), k); open = true; until = s.t() + max; s.all({ k }); };
  return { tick(t) { if (k < 0) ask(); else if (open && t > until) { open = false; s.all({ e: k }); s.after(gap + .8, ask); } }, on(id, d) { if (!open || d.k !== k || !good(q, d.a)) return; open = false; const v = pts(q, d.a, until - max, s.t()); s.add(id, v); s.all({ w: id, e: k, a: d.a, v }); s.after(gap, ask); } };
};
export class Buzz {
  constructor(g, make, good, { stun = 1500, seed = 8000 } = {}) { this.g = g; this.make = k => make(rng(mix(g.seed, seed + k)), k); this.good = good; this.stun = stun; this.k = -1; this.q = null; this.stop = 0; this.end = null; }
  on(f, d) {
    const g = this.g; if (d.e !== undefined) { this.end = { by: d.w ?? null, a: d.a, t: performance.now() }; if (d.w === undefined) g.sfx('pass', { vol: .6 }); else { const p = this.spot?.(d.a) ?? { x: g.W / 2, y: g.area.y + 60 }, mine = d.w === g.id; g.fx.ring(p.x, p.y, 90, SLOT[d.w]); g.fx.text(p.x, p.y - 26, mine ? '+' + d.v : g.name(d.w), { size: mine ? 40 : 26, color: g.color(d.w) }); if (mine) { g.note(4); g.note(7, { when: .07 }); g.buzz('heavy'); } else g.sfx('steal', { vol: .5 }); } return; }
    if (d.k !== undefined && d.a === undefined) { this.k = d.k; this.q = this.make(d.k); this.t = performance.now(); this.end = null; this.sent = false; this.stop = 0; g.sfx('swish', { vol: .4 }); this.fresh?.(); if (g.area) this.place?.(); }
  }
  layout() { this.box = this.g.area; this.place?.(); }
  get busy() { return !this.q || this.end || this.sent || performance.now() < this.stop; }
  /** Réponse : juste, elle part ; fausse, on attend. */
  say(a) { const g = this.g; if (this.busy) return; if (this.good(this.q, a)) { this.sent = true; g.send({ k: this.k, a }); g.sfx('place', { vol: .6 }); g.buzz('click'); } else { this.stop = performance.now() + this.stun; g.sfx('bad'); g.buzz('twice'); g.fx.shake(9); } }
  draw(c, dt, t) { if (!this.q) return; const n = performance.now(); this.paint(c, this.box, dt, n, ease.out(clamp((n - this.t) / 240, 0, 1)), t); if (n < this.stop) { const w = Math.min(220, this.g.W * .5) * (this.stop - n) / this.stun; box(c, this.g.W / 2 - w / 2, this.box.y + this.box.h - 8, w, 6, 3, COL[1]); } }
}
/** Robot d'une question commune. solve(q) donne la réponse ; slow et fast, le temps qu'il lui faut. */
export const buzzBot = (make, solve, slow, fast, { seed = 8000, hard } = {}) => b => { let k = -1, a = null, when = 1e9; return { on(_, d) { if (d.e !== undefined) { when = 1e9; return; } if (d.k === undefined) return; k = d.k; const q = make(rng(mix(b.seed, seed + k)), k); a = solve(q, b.rng); when = Math.max(0, b.t()) + lerp(slow, fast, b.level) * (hard?.(q) ?? 1) * (.55 + b.rng() * .9); }, tick(t) { if (t > when && b.live()) { when = 1e9; b.send({ k, a }); } } }; };

/** Les autres sur le même parcours : états datés [t, …], relus un peu en retard, valeurs interpolées. */
export class Ghosts {
  constructor(g) { this.g = g; this.l = {}; this.said = 0; }
  on(f, d) { if (!Array.isArray(d)) return false; const l = this.l[f] ??= []; l.push(d); if (l.length > 24) l.shift(); return true; }
  at(id, t = this.g.t() - .14) { const l = this.l[id]; if (!l?.length) return null; for (let i = l.length - 1; i > 0; i--) if (l[i - 1][0] <= t) { const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1.35); return a.map((v, j) => lerp(v, b[j], k)); } return l[0]; }
  /** Envoie mon état, au plus douze fois par seconde. */
  tell(a, force) { const n = performance.now(); if (!force && n - this.said < 80) return; this.said = n; this.g.cast(a.map(v => +v.toFixed(3))); }
  /** Les autres encore en jeu qui ont donné signe de vie. */
  each(f) { for (const id of this.g.others) if (!this.g.outs.includes(id)) { const s = this.at(id); if (s) f(id, s); } }
}
/** Étiquette d'un joueur, posée sur un point. */
export const tag = (c, s, x, y, col, size = 13) => { c.font = fontOf(700, size); const w = c.measureText(s).width + 14; box(c, x - w / 2, y - size * .85, w, size * 1.7, size * .5, COL[col]); text(c, s, x, y + .5, size, '#fff', { w: 700 }); };
/** Consigne des premières secondes. */
export const hint = (c, g, s, t, y) => { if (t < 3.2 && g.live()) { const a = c.globalAlpha; c.globalAlpha = clamp((3.2 - t) * 2, 0, 1); text(c, s, g.W / 2, y, 17, T.sub, { w: 600, max: g.W - 24 }); c.globalAlpha = a; } };
/** Annonce d'une élimination. */
export const fell = (g, id) => g.fx.text(g.W / 2, g.area.y + 54, `${g.name(id)} est à terre`, { size: 23, dur: 1.3, color: g.color(id) });
