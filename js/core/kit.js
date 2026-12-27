// Ce que partagent les petits jeux : boutons, pistes, questions à son rythme ou au plus vite, fantômes, éliminations.
import { T, COL, SLOT, block, text, shade } from './theme.js';
import { rng, clamp, lerp, ease, inRect, draw } from './util.js';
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
export function key(c, b, label, { col = T.panel, ink = T.ink, size = Math.min(b.h * .46, b.w * .42), off = false, r = 12 } = {}) {
  const d = 5 * since(b.t, 140), a = c.globalAlpha; c.globalAlpha = off ? a * .35 : a; box(c, b.x, b.y + 5, b.w, b.h - 5, r, T.dark && col === T.panel ? '#0C0E11' : shade(col, -.22)); box(c, b.x, b.y + 5 - d, b.w, b.h - 5, r, col);
  const x = b.x + b.w / 2, y = b.y + (b.h - 5) / 2 + 5 - d; if (typeof label === 'function') { c.save(); c.translate(x, y); label(c, ink); c.restore(); } else text(c, label, x, y + size * .06, size, ink, { w: 800, max: b.w - 10 }); c.globalAlpha = a;
}
/** Case plate avec un chiffre ou un signe. */
export const cell = (c, x, y, q, label, { col = T.cell, ink = T.ink, k = 1, size = .5, h = q } = {}) => { if (k <= .02) return; box(c, x + (q - (q - 3) * k) / 2, y + (h - (h - 3) * k) / 2, (q - 3) * k, (h - 3) * k, Math.min(q, h) * .17, col); if (label !== '' && label !== undefined) text(c, String(label), x + q / 2, y + h * .53, Math.min(q, h) * size * k, ink, { w: 700 }); };
export const panel = (c, G, m = 7) => box(c, G.x - m, G.y - m, G.w + 2 * m, G.h + 2 * m, 13, T.panel);
export const inkOn = col => col === 3 || col === 4 ? '#16181D' : '#fff';
/** Case de couleur avec son nombre. */
export const gem = (c, x, y, q, v, col, k = 1, size = .46) => cell(c, x, y, q, v, { col: COL[col], ink: inkOn(col), k, size });
/** Le premier bouton sous le doigt, enfoncé. */
export const press = (l, p, m = 5) => { const b = l.find(b => inRect(p, b, m)); if (b) b.t = performance.now(); return b; };

/** Où en est chacun : un bloc par joueur, sur sa piste. En largeur, la colonne de gauche le dit déjà. */
export class Lanes {
  constructor(g, goal = 20) { this.g = g; this.goal = goal; this.run = {}; }
  layout() { const A = this.g.area, n = this.g.ids.length; if (this.g.bar) { this.h = 0; return { x: 0, y: A.y, w: A.w, h: A.h }; } this.h = clamp(118 / n, 20, 30); this.y = A.y + 2; const y = this.y + n * this.h + 12; return { x: 0, y, w: A.w, h: A.y + A.h - y }; }
  draw(c, dt) {
    if (!this.h) return; const g = this.g, h = this.h, best = Math.max(...g.ids.map(i => g.scores[i] ?? 0)), len = Math.max(this.goal, best * 1.12), x0 = 16, w = g.W - 32, z = h - 5; g.ids.forEach((id, i) => {
      const y = this.y + i * h, v = this.run[id] = lerp(this.run[id] ?? 0, clamp((g.scores[id] ?? 0) / len, 0, 1), Math.min(1, dt * 10)), X = x0 + v * (w - z); box(c, x0, y + h / 2 - 2.5, w, 5, 2.5, T.cell); box(c, x0, y + h / 2 - 2.5, X - x0 + z / 2, 5, 2.5, COL[SLOT[id]]); block(c, X, y + 2.5, z, SLOT[id]); if (g.t() < 3) text(c, id === g.id ? 'Toi' : g.name(id), X + z + 8, y + h / 2 + 1, 13, T.sub, { al: 'left' });
    });
  }
}

/** Questions à la suite, les mêmes pour tous, chacun à son rythme. make(r, i) fait la i-ième question. */
export class Quiz {
  constructor(g, make, { goal = 20, wait = 260, stun = 1000 } = {}) { this.g = g; this.make = i => make(draw(g.seed, 9000, i), i); this.lanes = new Lanes(g, goal); this.wait = wait; this.stun = stun; this.i = -1; this.n = 0; this.combo = 0; this.stop = 0; this.next(); }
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
/** Une question, des réponses à toucher. make rend { o: réponses, k: la bonne }. ask() dessine la question, lab(i) une réponse. */
export class Choice extends Quiz {
  place() {
    const b = this.box, n = this.q.o.length, lie = b.w > b.h * 1.15, R = Math.ceil(n / 2), g = 12; let X, Y, w, h;
    if (lie) { w = Math.min(b.w * .46, 420); X = b.x + b.w - w - 14; h = Math.min((b.h - 24) / R - g, 130); Y = b.y + (b.h - R * (h + g) + g) / 2; this.A = { x: b.x + 8, y: b.y, w: X - b.x - 20, h: b.h }; }
    else { w = Math.min(b.w - 32, 460); X = b.x + (b.w - w) / 2; h = clamp(b.h * (this.tall ?? .17), 58, this.tall ? 170 : 96); Y = b.y + b.h - R * (h + g) - 6; this.A = { x: b.x + 14, y: b.y, w: b.w - 28, h: Y - b.y - 12 }; }
    this.but = Array.from({ length: n }, (_, i) => ({ x: X + i % 2 * (w + g) / 2, y: Y + (i >> 1) * (h + g), w: (w - g) / 2, h }));
  }
  down(p) { if (this.busy || this.shut) return; const b = press(this.but, p); if (b) this.pick(this.but.indexOf(b)); }
  key(e) { const i = +e.key - 1; if (i >= 0 && i < this.but.length && !this.busy && !this.shut) this.pick(i); }
  pick(i) { if (i === this.q.k) this.right(); else { this.no = i; this.wrong(); this.fail?.(); } }
  lab(i) { return String(this.q.o[i]); }
  paint(c, b, dt, n, k, t) { this.ask(c, this.A, k, dt, n); this.but.forEach((o, i) => key(c, o, this.lab(i), { ...(this.won && i === this.q.k ? { col: COL[2], ink: '#fff' } : n < this.stop && this.no === i ? { col: COL[1], ink: '#fff' } : {}), size: Math.min(o.h * .5, 40), off: !!this.shut })); }
}
/** Des cases à remplir au clavier, l'une après l'autre. make rend { nx, ny, l: [{ x, y, v, hid }], d: chiffres, v: points }. */
export class Fill extends Quiz {
  /** Cases remplies, pour l'aperçu des autres. */
  tell() { const l = this.q.l; this.g.snap([this.i, ...[...this.fillT.keys()].map(e => l.indexOf(e))]); }
  fresh() { this.typed = ''; this.fillT = new Map(); this.cur = this.q.l.find(e => e.hid) ?? null; if (this.i) this.tell(); }
  place() {
    const b = this.box, n = this.q.d.length, lie = b.w > b.h * 1.15, C = lie ? Math.min(n, n > 6 ? 3 : 2) : n > 6 ? 5 : n, R = Math.ceil(n / C); let s;
    if (lie) { s = Math.min((b.h - 16) / R, b.w * .36 / C, 92); const w = s * C, x = b.x + b.w - w - 10; this.pad = this.q.d.map((_, i) => ({ x: x + i % C * s, y: b.y + (b.h - R * s) / 2 + (i / C | 0) * s, w: s - 8, h: s - 8 })); this.G = fit({ x: b.x + 6, y: b.y + 4, w: x - b.x - 24, h: b.h - 8 }, this.q.nx, this.q.ny, 84); }
    else { s = Math.min((b.w - 20) / C, 82, b.h * .3 / R); const w = s * C, y = b.y + b.h - R * s - 8; this.pad = this.q.d.map((_, i) => ({ x: b.x + (b.w - w) / 2 + i % C * s + 4, y: y + (i / C | 0) * s, w: s - 8, h: s - 8 })); this.G = fit({ x: b.x + 16, y: b.y + 8, w: b.w - 32, h: y - b.y - 26 }, this.q.nx, this.q.ny, 84, .4); }
  }
  spot(e) { return { x: this.G.x + e.x * this.G.q, y: this.G.y + e.y * this.G.q }; }
  down(p) { if (this.busy) return; const b = press(this.pad, p, 3); if (b) return this.type(this.q.d[this.pad.indexOf(b)]); const e = this.q.l.find(e => { const s = this.spot(e); return e.hid && !this.fillT.has(e) && inRect(p, { ...s, w: this.G.q, h: this.G.q }); }); if (e && e !== this.cur) { this.cur = e; this.typed = ''; this.g.sfx('pick', { vol: .5 }); this.g.buzz('tick'); } }
  key(e) { if (!this.busy && this.q.d.includes(+e.key) && e.key !== ' ') this.type(+e.key); }
  type(d) {
    const g = this.g, e = this.cur; if (!e) return; this.typed += d; const s = String(e.v); g.buzz('click'); if (!s.startsWith(this.typed)) { this.typed = ''; this.wrong(700); return; } if (s !== this.typed) { g.sfx('tap', { rate: 1.4 }); return; }
    this.fillT.set(e, performance.now()); this.tell(); this.typed = ''; this.cur = this.q.l.find(x => x.hid && !this.fillT.has(x)) ?? null; const p = this.spot(e), q = this.G.q; if (this.cur) { g.note(this.fillT.size, { vol: .7 }); g.sfx('place', { vol: .4 }); } else this.right(p.x + q / 2, p.y, this.q.v ?? 1);
  }
  paint(c, b, dt, n, k) {
    this.under?.(c); const q = this.G.q; for (const e of this.q.l) { const { x, y } = this.spot(e), f = this.fillT.get(e), on = this.cur === e, z = q * (e.z ?? 1); if (e.hid && f === undefined) { box(c, x + 2, y + 2, z - 4, z - 4, z * .2, on ? T.ink : T.line); box(c, x + 4.5, y + 4.5, z - 9, z - 9, z * .15, T.panel); if (on) text(c, this.typed || '?', x + z / 2, y + z * .49, z * .5, this.typed ? T.ink : T.sub, { w: 700 }); } else cell(c, x, y, z, e.v, { col: f !== undefined ? COL[2] : T.cell, ink: f !== undefined ? '#fff' : T.ink, k: f !== undefined ? .75 + .25 * born(f, 240) : k, size: e.v > 99 ? .36 : .46 }); }
    this.pad.forEach((o, i) => key(c, o, String(this.q.d[i]), { size: o.h * .46 }));
  }
}
/** L'aperçu d'un jeu à cases : celles qui sont données, celles que l'autre a remplies, jamais leurs chiffres. */
export const filled = make => {
  const bank = new Map(), ask = (seed, i) => { const k = seed + ' ' + i; if (!bank.has(k)) { if (bank.size > 40) bank.clear(); bank.set(k, make(draw(seed, 9000, i), i)); } return bank.get(k); };
  return {
    mini: [1, 1], show: (b, i, f) => { const l = ask(b.seed, i).l, h = l.map((e, j) => e.hid ? j : -1).filter(j => j >= 0); return [i, ...h.slice(0, Math.floor(f * h.length))]; },
    peek(c, m, x, y, s, g, id) { const { l, nx, ny } = ask(g.seed, m?.[0] ?? 0), q = s / Math.max(nx, ny), on = new Set(m?.slice(1)); l.forEach((e, j) => box(c, x + (s - nx * q) / 2 + e.x * q + q * .06, y + (s - ny * q) / 2 + e.y * q + q * .06, q * .88, q * .88, q * .18, on.has(j) ? COL[SLOT[id]] : e.hid ? T.cell : T.sub)); },
  };
};
/** Robot d'un jeu à questions : tant de secondes par réponse, du plus lent au plus vif. show(b, i, f) rend sa grille i, avancée de 0 à 1, pour l'aperçu. */
export const paced = (first, slow, fast, { miss = .16, stun = 1, v = 1, show } = {}) => b => { let n = 0, i = 0, at = first * (.8 + b.rng() * .4), from = 0, said = 0, was = ''; return { tick(t) { if (show && b.live() && t > said) { said = t + .3; const m = JSON.stringify(show(b, i, clamp((t - from) / (at - from), 0, 1))); if (m !== was) { was = m; b.snap(JSON.parse(m)); } } if (t < at || !b.live()) return; from = t; at = t + lerp(slow, fast, b.level) * (.7 + b.rng() * .6); if (b.rng() < miss * (1.4 - b.level)) { at += stun; return; } n += typeof v === 'function' ? v(i, b) : v; i++; b.score(n); } }; };

/** Une question pour tous : le premier qui trouve marque, et la suivante arrive. */
/** Une question sur trois environ réserve une surprise, jamais deux de suite, et les treize dernières secondes comptent double.
 * or : elle vaut plus ; vol : deux points pris au premier ; der : le dernier marque triple. */
const surprise = s => {
  const r = rng((s.seed ^ 0x2b7d) >>> 0); let bag = [], wait = 3; return () => {
    if (s.t() > s.secs - 13) return { x: 'fin' }; if (--wait > 0) return {}; wait = 2 + r.int(3); if (s.ids.length < 2) return { x: 'or' }; if (!bag.length) bag = r.shuffle(['or', 'vol', 'der', 'or', 'vol', 'der']);
    const x = bag.pop(), l = s.alive(), v = l.map(i => s.score[i] ?? 0), lo = Math.min(...v), hi = Math.max(...v); return x === 'vol' && hi > 1 ? { x } : x === 'der' && hi - lo > 1 ? { x, l: l.filter((_, i) => v[i] === lo) } : { x: 'or' };
  };
};
export const buzzer = (make, good, { gap = 1, max = 20, pts, seed = 8000, plain = false } = {}) => s => {
  const extra = plain ? () => ({}) : surprise(s), rich = id => s.alive().filter(i => i !== id).sort((a, b) => (s.score[b] ?? 0) - (s.score[a] ?? 0))[0]; let k = -1, q = null, open = false, until = 0, e = {}; const ask = () => { q = make(draw(s.seed, seed, ++k), k); open = true; until = s.t() + max; e = extra(); s.all({ k, ...e }); };
  return { tick(t) { if (k < 0) ask(); else if (open && t > until) { open = false; s.all({ e: k }); s.after(gap + .8, ask); } }, on(id, d) { if (!open || d.k !== k || !good(q, d.a)) return; open = false; let v = pts?.(q, d.a, until - max, s.t()) ?? 1, h; if (e.x === 'or') v *= pts ? 2 : 3; else if (e.x === 'fin') v *= 2; else if (e.x === 'der' && e.l.includes(id)) v *= 3; else if (e.x === 'vol') { h = rich(id); const n = Math.min(2, Math.max(0, s.score[h] ?? 0)); if (n) { s.add(h, -n); v += n; } else h = undefined; } s.add(id, v); s.all({ w: id, e: k, a: d.a, v, ...(h === undefined ? {} : { h }) }); s.after(gap, ask); } };
};
export class Buzz {
  constructor(g, make, good, { stun = 1500, seed = 8000 } = {}) { this.g = g; this.make = k => make(draw(g.seed, seed, k), k); this.good = good; this.stun = stun; this.k = -1; this.q = null; this.stop = 0; this.end = null; }
  on(f, d) {
    const g = this.g; if (d.e !== undefined) { this.end = { by: d.w ?? null, a: d.a, t: performance.now() }; if (d.w === undefined) g.sfx('pass', { vol: .6 }); else { const p = this.spot?.(d.a) ?? { x: g.W / 2, y: g.area.y + 60 }, mine = d.w === g.id; g.fx.ring(p.x, p.y, 90, SLOT[d.w]); g.fx.text(p.x, p.y - 26, mine ? '+' + d.v : g.name(d.w), { size: mine ? 40 : 26, color: g.color(d.w) }); if (mine) { g.note(4); g.note(7, { when: .07 }); g.buzz('heavy'); } else g.sfx('steal', { vol: .5 }); if (d.h === g.id) { g.fx.text(g.W / 2, g.area.y + 96, 'Volé !', { size: 34, color: COL[1] }); g.buzz('twice'); } } return; }
    if (d.k !== undefined && d.a === undefined) { this.k = d.k; this.q = this.make(d.k); this.t = performance.now(); this.end = null; this.sent = false; this.stop = 0; this.extra = d.x ?? null; this.low = d.l; g.sfx('swish', { vol: .4 }); if (d.x && d.x !== 'fin') g.sfx('flag', { vol: .5 }); this.fresh?.(); if (g.area) this.place?.(); }
  }
  layout() { this.box = this.g.area; this.place?.(); }
  get busy() { return !this.q || this.end || this.sent || performance.now() < this.stop; }
  /** Réponse : juste, elle part ; fausse, on attend. */
  say(a) { const g = this.g; if (this.busy) return; if (this.good(this.q, a)) { this.sent = true; g.send({ k: this.k, a }); g.sfx('place', { vol: .6 }); g.buzz('click'); } else { this.stop = performance.now() + this.stun; g.sfx('bad'); g.buzz('twice'); g.fx.shake(9); } }
  /** La surprise de cette question, sous le titre. */
  ribbon(c, n) {
    const { g, extra: x } = this, u = ease.back(clamp((n - this.t - 90) / 260, 0, 1)); if (u <= 0) return; const [s, bg, ink] = x === 'or' ? [this.worth > 2 ? 'Dorée : trois points' : 'Dorée : compte double', COL[3], '#16181D'] : x === 'vol' ? ['Vol : deux points pris au premier', COL[1], '#fff'] : x === 'der' ? [this.low.includes(g.id) ? 'Triple pour toi' : 'Triple pour le dernier', COL[5], '#fff'] : ['Fin : tout compte double', T.ink, T.bg];
    c.font = '700 15px Lexend, sans-serif'; const w = c.measureText(s).width + 26; c.save(); c.translate(g.W / 2, this.box.y + 57); c.scale(u, u); box(c, -w / 2, -14, w, 28, 14, bg); text(c, s, 0, 1, 15, ink, { w: 700 }); c.restore();
  }
  draw(c, dt, t) { if (!this.q) return; const n = performance.now(); this.paint(c, this.box, dt, n, ease.out(clamp((n - this.t) / 240, 0, 1)), t); if (this.extra) this.ribbon(c, n); if (n < this.stop) { const w = Math.min(220, this.g.W * .5) * (this.stop - n) / this.stun; box(c, this.g.W / 2 - w / 2, this.box.y + this.box.h - 8, w, 6, 3, COL[1]); } }
}
/** Robot d'une question commune. solve(q) donne la réponse ; slow et fast, le temps qu'il lui faut. */
export const buzzBot = (make, solve, slow, fast, { seed = 8000, hard, hold } = {}) => b => { let k = -1, a = null, when = 1e9; return { on(_, d) { if (d.e !== undefined) { when = 1e9; return; } if (d.k === undefined) return; k = d.k; const q = make(draw(b.seed, seed, k), k); a = solve(q, b.rng); when = Math.max(0, b.t()) + (hold?.(q) ?? 0) + lerp(slow, fast, b.level) * (hard?.(q) ?? 1) * (.55 + b.rng() * .9); }, tick(t) { if (t > when && b.live()) { when = 1e9; b.send({ k, a }); } } }; };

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
export const tag = (c, s, x, y, col, size = 13) => { c.font = `700 ${size}px Lexend, sans-serif`; const w = c.measureText(s).width + 14; box(c, x - w / 2, y - size * .85, w, size * 1.7, size * .5, COL[col]); text(c, s, x, y + .5, size, inkOn(col), { w: 700 }); };
/** Consigne des premières secondes. */
export const hint = (c, g, s, t, y) => { if (t < 3.2 && g.live()) { const a = c.globalAlpha; c.globalAlpha = clamp((3.2 - t) * 2, 0, 1); text(c, s, g.W / 2, y, 17, T.sub, { w: 600, max: g.W - 24 }); c.globalAlpha = a; } };
/** Annonce d'une élimination. */
export const fell = (g, id) => g.fx.text(g.W / 2, g.area.y + 54, `${g.name(id)} est à terre`, { size: 23, dur: 1.3, color: g.color(id) });
