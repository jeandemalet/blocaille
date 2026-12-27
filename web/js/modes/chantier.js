// La même grille à trous pour tout le monde : une case juste prend la couleur de celui qui l'a remplie. La pyramide et le petit sudoku.
import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { C, q as Q } from '../core/art.js';
import { k01, pop } from '../core/mini.js';
import { key, cell, gem, press, fit, inRect, box, line, now, since, born, inkOn } from '../core/kit.js';
import { Rush } from './coups.js';

const LAST = 15, big = (x, y, s, c, z) => `<text x="${x}" y="${y}" font-family="Lexend" font-weight="800" font-size="${z}" text-anchor="middle" fill="${C[c] ?? c}">${s}</text>`;

/* ---------- Le chantier ----------
 * make(seed, k, n) rend la k-ième grille : { nx, ny, l: [{ x, y, v, hid, gold }], d: les touches, say, open(by), pay(i, id, by) }. */
const yard = (make, secs) => s => {
  let k = -1, G = null, by = null, left = 0, at = 0, shut = true; const ask = () => { k++; G = make(s.seed, k, s.ids.length); by = new Map(); left = G.l.filter(e => e.hid).length; at = s.t(); shut = false; s.all({ k }); };
  const put = (i, w, t) => { by.set(i, w); const e = w < 0 ? { p: 0, z: G.pay(i, w, by).z } : G.pay(i, w, by), p = e.p * (t > secs - LAST ? 2 : 1); if (p) s.add(w, p); at = t; s.all({ k, i, w, p, ...e.z?.length && { z: e.z } }); if (by.size === left || i === G.end) { shut = true; s.after(1.7, ask); } };
  return {
    // Personne ne trouve depuis un moment : une case se remplit toute seule
    tick(t) { if (k < 0) return ask(); if (!shut && t > at + 13) { const l = G.open(by); put(l.length ? s.rng.pick(l) : G.l.findIndex((e, i) => e.hid && !by.has(i)), -1, t); } },
    on(id, d) { if (shut || d.k !== k || !G.l[d.i]?.hid || by.has(d.i)) return; if (d.v === G.l[d.i].v) put(d.i, id, s.t()); else { if (s.score[id] > 0) s.add(id, -1); s.to(id, { no: d.i }); } },
  };
};
/** Le robot vise une case qu'on peut trouver, y pose son curseur, réfléchit, puis tape. Le meilleur choisit celle qui rapporte. */
const mason = (make, slow, fast) => b => {
  let k = -1, G = null, by = new Map(), i = -1, at = 1e9; const plan = (d = 0) => { const l = G.open(by); if (!l.length) { i = -1; at = Math.max(0, b.t()) + 1; return; } const w = l.map(j => { by.set(j, b.id); const p = G.pay(j, b.id, by).p; by.delete(j); return [p + b.rng() * lerp(9, 2, b.level), j]; }).sort((p, q) => q[0] - p[0]); i = w[0][1]; at = Math.max(0, b.t()) + d + lerp(slow, fast, b.level) * (.6 + b.rng() * .8) * (G.hard ?? 1); b.cast({ c: i, k }); };
  return {
    on(_, d) { if (d.no !== undefined) return plan(1); if (d.k === undefined || d.c !== undefined) return; if (d.i === undefined) { k = d.k; G = make(b.seed, k, b.ids.length); by = new Map(); plan(1.2 + b.rng()); } else if (d.k === k) { by.set(d.i, d.w); if (d.i === i) plan(.3 + b.rng() * .5); } },
    tick(t) { if (t < at || !b.live() || !G) return; if (i < 0) { if (by.size < G.l.length) plan(); return; } at = t + 1.5; b.send({ k, i, v: b.rng() < .1 * (1.3 - b.level) ? -1 : G.l[i].v }); },
  };
};
class Yard {
  constructor(g, make, secs) { this.g = g; this.make = make; this.k = -1; this.G = null; this.by = new Map(); this.cur = null; this.typed = ''; this.stop = 0; this.eye = {}; this.rush = new Rush(g, secs, LAST); this.run = 0; this.wave = []; }
  on(f, d) {
    const g = this.g; if (d.c !== undefined) { if (d.k === this.k) this.eye[f] = d.c; return; }
    if (d.no !== undefined) { const p = this.mid(d.no); g.gain(-1, p.x, p.y, { color: COL[1], size: 26 }); return; }
    if (d.i === undefined) { this.k = d.k; this.G = this.make(g.seed, d.k, g.ids.length); this.by = new Map(); this.cur = null; this.typed = ''; this.eye = {}; this.wave = []; this.t = now(); if (d.k) g.sfx('swish'); if (g.area) this.layout(); return; }
    if (d.k !== this.k) return; const me = d.w === g.id, p = this.mid(d.i), q = this.B.q; this.by.set(d.i, d.w); (this.at ??= {})[d.i] = now(); if (this.cur === d.i) { this.cur = null; this.typed = ''; if (!me && d.w >= 0) { g.sfx('steal', { vol: .5 }); g.fx.text(p.x, p.y - q * .5, g.name(d.w), { size: 16, color: g.color(d.w), dur: .8 }); } }
    if (d.w < 0) { g.sfx('tap', { vol: .5 }); return; } if (this.eye[d.w] === d.i) delete this.eye[d.w]; g.fx.burst(p.x, p.y, SLOT[d.w], me ? 10 : 5, 210, q * .15);
    if (me) { this.run++; g.note(Math.min(14, 2 + this.run)); g.sfx('place', { vol: .5 }); g.buzz(d.p > 4 ? 'heavy' : 'click'); g.gain(d.p, p.x, p.y - q * .3, { size: 20 + Math.min(24, d.p * 2) }); } else g.sfx('tap', { vol: .25, rate: .8 });
    for (const z of d.z ?? []) { this.wave.push({ z, w: d.w, t: now() }); if (me) chord(3, 5, .7); }
    if (me) { const n = this.G.after?.(d.i, this.by); if (n !== undefined && n >= 0) this.pick(n); }
  }
  mid(i) { const e = this.G.l[i], q = this.B.q; return { x: this.B.x + (e.x + .5) * q, y: this.B.y + (e.y + .5) * q }; }
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar; if (!this.G) return; const n = this.G.d.length, C = lie ? n > 6 ? 3 : 2 : n > 6 ? 5 : n, R = Math.ceil(n / C);
    if (lie) { const s = Math.min((A.h - 60) / R, A.w * .34 / C, 88), w = s * C, x = A.x + A.w - w - 8; this.pad = this.G.d.map((_, i) => ({ x: x + i % C * s, y: A.y + 52 + (A.h - 56 - R * s) / 2 + (i / C | 0) * s, w: s - 8, h: s - 8 })); this.o = { x: x + w / 2 - 4, y: A.y + 24, w: w + 10 }; this.B = fit({ x: A.x + 6, y: A.y + 24, w: x - A.x - 24, h: A.h - 30 }, this.G.nx, this.G.ny, 88); }
    else { const s = Math.min((A.w - 20) / C, 84, A.h * .29 / R), w = s * C, y = A.y + A.h - R * s - 6; this.pad = this.G.d.map((_, i) => ({ x: A.x + (A.w - w) / 2 + i % C * s + 4, y: y + (i / C | 0) * s, w: s - 8, h: s - 8 })); this.o = { x: A.x + A.w / 2, y: A.y + 22, w: A.w - 90 }; this.B = fit({ x: A.x + 14, y: A.y + 60, w: A.w - 28, h: y - A.y - 76 }, this.G.nx, this.G.ny, 88, .5); }
  }
  pick(i) { this.cur = i; this.typed = ''; this.g.cast({ c: i, k: this.k }); }
  down(p) {
    if (!this.G || now() < this.stop) return; const b = press(this.pad, p, 3); if (b) return this.type(this.G.d[this.pad.indexOf(b)]); const q = this.B.q, i = this.G.l.findIndex((e, i) => e.hid && !this.by.has(i) && inRect(p, { x: this.B.x + e.x * q, y: this.B.y + e.y * q, w: q, h: q })); if (i >= 0 && i !== this.cur) { this.pick(i); this.g.sfx('pick', { vol: .5 }); this.g.buzz('tick'); }
  }
  key(e) { if (e.key !== ' ' && this.G?.d.includes(+e.key) && now() >= this.stop) this.type(+e.key); }
  type(d) {
    const g = this.g, i = this.cur; if (i === null) { this.want = now(); g.sfx('tap', { rate: .7, vol: .5 }); return; } const s = String(this.G.l[i].v); this.typed += d; g.buzz('click');
    if (!s.startsWith(this.typed)) { this.typed = ''; this.run = 0; this.stop = now() + 1100; this.no = i; g.sfx('bad'); g.buzz('twice'); g.fx.shake(8); g.send({ k: this.k, i, v: -1 }); return; } if (s === this.typed) g.send({ k: this.k, i, v: +s }); else g.sfx('tap', { rate: 1.4 });
  }
  draw(c, dt, t) {
    const { g, G, B } = this; if (!G) return; const n = now(), q = B.q; this.rush.look(t);
    if (this.pilot && g.live() && n > (this.pn ?? 0)) { this.pn = n + 1700; if (this.cur === null) { const l = G.open(this.by); if (l.length) this.pick(l[l.length - 1]); } else for (const d of String(G.l[this.cur].v)) this.type(+d); }
    const s = G.say, m = s.indexOf(' ', s.length * .42), l = this.lie && m > 0 ? [s.slice(0, m), s.slice(m + 1)] : [s], z = Math.min(21, this.o.w / Math.max(...l.map(v => v.length)) * 1.75) * (.7 + .3 * born(this.t, 240)); l.forEach((v, i) => text(c, v, this.o.x, this.o.y + (i - (l.length - 1) / 2) * z * 1.25, z, T.ink, { w: 800 })); this.rush.draw(c, this.lie ? B.x + B.w + 4 : g.W - 26, this.lie ? B.y + B.h * .3 : this.o.y, 22); G.under?.(c, B);
    G.l.forEach((e, i) => {
      const x = B.x + e.x * q, y = B.y + e.y * q, w = this.by.get(i), free = e.hid && w === undefined, k = born(this.t + (e.x + e.y) * 22, 220); if (free) { const on = this.cur === i, bad = n < this.stop && this.no === i, ask = this.want && n - this.want < 260; if (e.gold) box(c, x + 1.5, y + 1.5, q - 3, q - 3, q * .17, COL[3]); else box(c, x + 1.5, y + 1.5, q - 3, q - 3, q * .17, bad ? COL[1] : on ? T.ink : ask ? T.sub : T.line); const m = on || e.gold ? q * .085 : q * .055; box(c, x + m, y + m, q - 2 * m, q - 2 * m, q * .13, on && e.gold ? T.ink : T.panel); if (on && e.gold) box(c, x + m * 1.6, y + m * 1.6, q - 3.2 * m, q - 3.2 * m, q * .1, T.panel); if (on) text(c, this.typed || '?', x + q / 2, y + q * .53, q * .48, this.typed ? T.ink : T.sub, { w: 700 }); if (e.dot) c.globalAlpha = 1; }
      else { const h = this.at?.[i], own = w >= 0, u = own || w === -1 ? .7 + .3 * born(h, 260) : k; cell(c, x, y, q, e.say ?? e.v, { col: own ? COL[SLOT[w]] : T.cell, ink: own ? inkOn(SLOT[w]) : T.ink, k: u, size: String(e.say ?? e.v).length > 2 ? .34 : .46 }); }
      G.mark?.(c, e, x, y, q, free);
    });
    G.over?.(c, B, this.by);
    // Une ligne finie : une vague de la couleur de celui qui l'a finie
    this.wave = this.wave.filter(e => { const u = (n - e.t) / 620; G.zones[e.z].forEach((i, j) => { const a = clamp(u * 2.4 - j * .2, 0, 1), s = Math.sin(a * Math.PI); if (s > 0) { const o = G.l[i]; c.globalAlpha = s * .75; box(c, B.x + o.x * q + 1.5, B.y + o.y * q + 1.5, q - 3, q - 3, q * .17, COL[SLOT[e.w]] ?? T.sub); c.globalAlpha = 1; } }); return u < 1; });
    // Où cherchent les autres
    const seen = {}; for (const id of g.others) { const i = this.eye[id]; if (i === undefined || this.by.has(i) || !G.l[i]) continue; const e = G.l[i], j = seen[i] = (seen[i] ?? -1) + 1, z = Math.max(9, q * .2); box(c, B.x + e.x * q + q - z * .75 - j * z * .9, B.y + e.y * q - z * .25, z, z, z * .28, COL[SLOT[id]]); }
    this.pad.forEach((o, i) => key(c, o, String(G.d[i]), { size: o.h * .46, off: this.cur === null })); if (n < this.stop) { const w = 150 * (this.stop - n) / 1100, y = this.pad[0].y - 12; box(c, this.pad[0].x + (this.pad.at(-1).x + this.pad.at(-1).w - this.pad[0].x) / 2 - w / 2, y, w, 5, 2.5, COL[1]); }
    if (g.live() && t < 8 && !this.run && this.cur === null) text(c, 'Touche une case vide, puis tape', this.lie ? B.x + B.w / 2 : g.W / 2, this.lie ? B.y + 14 : this.pad[0].y - 13, 15, T.sub, { w: 600, max: this.lie ? B.w * .4 : g.W - 30 });
  }
}

/* ---------- Pyramide ----------
 * Une seule pyramide. Chaque brique vaut la somme des deux du dessous, ou leur écart, ou seulement ses unités. Plus elle est haute, plus elle rapporte. */
const PSECS = 95, PK = { somme: 'La somme des deux du dessous', unites: 'La somme, juste les unités', ecart: 'L\'écart des deux du dessous' };
const pyraG = (seed, k, n) => {
  const r = rng(mix(seed, 4300 + k)), kind = k ? rng(mix(seed, 4299)).shuffle(['unites', 'ecart', 'somme', 'unites', 'ecart'])[(k - 1) % 5] : 'somme', N = kind === 'somme' ? n < 3 ? 5 : 6 : kind === 'ecart' ? 6 : clamp(5 + (n >> 1), 6, 7), hi = kind === 'somme' ? N === 5 ? 9 : 5 : kind === 'ecart' ? 20 : 10, f = (a, b) => kind === 'ecart' ? Math.abs(a - b) : kind === 'unites' ? (a + b) % 10 : a + b;
  let R; for (let i = 0; i < 40; i++) { R = [Array.from({ length: N }, () => (kind === 'somme' ? 1 : 0) + r.int(hi))]; while (R.at(-1).length > 1) { const u = R.at(-1); R.push(u.slice(1).map((v, j) => f(u[j], v))); } if (kind !== 'ecart' || R.flat().filter(v => !v).length < N) break; }
  const l = [], ix = (a, b) => a < 0 || b < 0 || a + b >= N ? -1 : l.findIndex(e => e.a === a && e.b === b); R.forEach((row, b) => row.forEach((v, a) => l.push({ x: a + b / 2, y: N - 1 - b, v, a, b, hid: true }))); const id = {}; l.forEach((e, i) => { id[e.a + ' ' + e.b] = i; }); const at = (a, b) => id[a + ' ' + b];
  /** Trois briques qui se tiennent : celle du haut et ses deux appuis. */
  const tri = l.flatMap((e, i) => e.b ? [[i, at(e.a, e.b - 1), at(e.a + 1, e.b - 1)]] : []), next = has => { const o = new Set(); for (const p of tri) { const u = p.filter(i => !has(i)); if (u.length === 1 && (kind !== 'ecart' || u[0] === p[0])) o.add(u[0]); } return [...o]; };
  const known = new Set(), solve = () => { const s = new Set(known); for (let g = 0; g < 40; g++) { const o = next(i => s.has(i)); if (!o.length) break; o.forEach(i => s.add(i)); } return s.size === l.length; }; if (kind === 'ecart') l.forEach((e, i) => { if (!e.b) known.add(i); }); const all = r.shuffle([...l.keys()].slice(0, -1));
  for (const i of all) { if (solve()) break; known.add(i); } for (const i of all) if (known.has(i) && (kind !== 'ecart' || l[i].b)) { known.delete(i); if (!solve()) known.add(i); } let more = 0; for (const i of all) { if (more > 3 || next(i => known.has(i)).length >= Math.min(5, n + 1)) break; if (l[i].b < N - 2 && !known.has(i)) { known.add(i); more++; } }
  l.forEach((e, i) => { e.hid = !known.has(i); }); const top = l.filter(e => e.hid && e.b < N - 1); for (const e of r.shuffle(top).slice(0, 2)) e.gold = true;
  return {
    nx: N, ny: N, l, d: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0], say: PK[kind], kind, hard: kind === 'somme' ? 1.15 : .85, zones: [], end: l.length - 1, open: by => next(i => known.has(i) || by.has(i)),
    /** À gauche de chaque rangée, ce qu'elle rapporte. */
    under(c, B) { for (let b = 1; b < N; b++) text(c, '+' + (b === N - 1 ? 2 * N : b + 1), B.x + b * B.q / 2 - 15, B.y + (N - .5 - b) * B.q, 14, T.sub, { w: 700 }); },
    // La brique du dessus s'ouvre toute seule quand on peut la trouver
    after(i, by) { const e = l[i], o = new Set(next(j => known.has(j) || by.has(j))); return [at(e.a, e.b + 1), at(e.a - 1, e.b + 1)].filter(j => o.has(j)).sort((p, q) => (l[q].gold ? 1 : 0) - (l[p].gold ? 1 : 0))[0] ?? -1; },
    pay(i, w, by) { const e = l[i], own = e.b ? [at(e.a, e.b - 1), at(e.a + 1, e.b - 1)].filter(j => by.get(j) === w).length : 0; return { p: Math.max(2, e.b + 1) * (e.gold || e.b === N - 1 ? 2 : 1) + own }; },
    /** Le drapeau du sommet. */
    over(c, B, by) { const q = B.q, x = B.x + N / 2 * q, y = B.y, w = by.get(l.length - 1), col = w >= 0 ? COL[SLOT[w]] : COL[3], a = Math.sin(now() / 260) * q * .03; line(c, T.sub, q * .055, [x, y + 1], [x, y - q * .52]); c.fillStyle = col; c.beginPath(); c.moveTo(x, y - q * .52); c.quadraticCurveTo(x + q * .2, y - q * .56 + a, x + q * .42, y - q * .37 + a); c.lineTo(x, y - q * .2); c.fill(); },
  };
};
export const pyramide = {
  id: 'pyramide', name: 'Pyramide', cat: 'calcul', rule: 'Une pyramide pour tous. Trouve une brique avant les autres, elle est à toi.', secs: PSECS, referee: true, trio: true,
  how: 'Chaque brique vaut la somme des deux qui la portent. Touche une brique vide et tape son nombre : le premier qui trouve la prend. Plus elle est haute, plus elle rapporte, une brique bordée de jaune compte double, et chaque brique à toi juste dessous donne un point de plus. Celui qui trouve le sommet plante son drapeau et termine la pyramide, briques vides comprises. Les petits carrés montrent où cherchent les autres. La suivante change de règle : l\'écart entre les deux, ou seulement le chiffre des unités. Se tromper coûte un point, et la fin compte double.',
  art: Q(8.2, 1.5, 7.2, 'O') + Q(4.4, 9, 7.2, 'B') + Q(12.2, 9, 7.2, 'R') + Q(.6, 16.5, 7.2, 'G') + Q(8.4, 16.5, 7.2, 'G') + Q(16.2, 16.5, 7.2, 'G'),
  demo: [4.4, (c, t) => { const l = [[0, 2, 3], [1, 2, 4], [2, 2, 2], [.5, 1, 7, .9, 2], [1.5, 1, 6, 1.7, 1], [1, 0, 13, 2.9, 2]]; l.forEach(([x, y, v, a, w]) => { const X = 8 + x * 28, Y = 8 + y * 28; if (a === undefined) return cell(c, X, Y, 28, v); if (t < a) { const e = y ? w : t > 2.4 ? 2 : t > 1.9 ? 1 : 0; box(c, X + 1.5, Y + 1.5, 25, 25, 5, y ? T.line : COL[3]); box(c, X + 4, Y + 4, 20, 20, 3.5, T.panel); if (e && t > a - .7) box(c, X + 21, Y - 1, 7, 7, 2, COL[e]); if (y === 0 && t > 1.9) box(c, X + 14, Y - 1, 7, 7, 2, COL[1]); } else gem(c, X, Y, 28, v, w, pop(t, a, .2)); }); if (t > 2.9) text(c, '+7', 86, 20, 13 * pop(t, 2.95), COL[2], { w: 800 }); }],
  server: yard(pyraG, PSECS), client: g => new Yard(g, pyraG, PSECS), bot: mason(pyraG, 5.6, 2.1),
};

/* ---------- Petit sudoku ----------
 * Une seule grille de six. Une case rapporte un point, mais celui qui finit une ligne, une colonne ou un cadre en prend trois de plus. */
const SSECS = 120, N6 = 6, SK = { cadres: 'De un à six, partout', bizarre: 'Les cadres sont tordus', pairs: 'Les cases rondes sont paires', calculs: 'Lis les petits calculs' };
const LINES = [...Array.from({ length: 6 }, (_, y) => Array.from({ length: 6 }, (_, x) => y * 6 + x)), ...Array.from({ length: 6 }, (_, x) => Array.from({ length: 6 }, (_, y) => y * 6 + x))], beside = i => [i % 6 ? i - 1 : -1, i % 6 < 5 ? i + 1 : -1, i - 6, i + 6].filter(j => j >= 0 && j < 36);
/** Des cadres tordus : on part des cadres droits et on échange des cases du bord, tant que chaque cadre reste d'un seul tenant. */
const bend = (r, z) => { const one = k => { const l = z.flatMap((v, i) => v === k ? [i] : []), s = new Set([l[0]]), o = [l[0]]; while (o.length) for (const j of beside(o.pop())) if (z[j] === k && !s.has(j)) { s.add(j); o.push(j); } return s.size === 6; }; for (let t = 0, n = 0; t < 500 && n < 16; t++) { const a = r.int(36), b = r.int(36), A = z[a], B = z[b]; if (A === B || !beside(a).some(j => z[j] === B) || !beside(b).some(j => z[j] === A)) continue; z[a] = B; z[b] = A; if (one(A) && one(B)) n++; else { z[a] = A; z[b] = B; } } return z; };
/** Une grille pleine, au hasard. */
const fill6 = (r, P) => { const a = Array(36).fill(0); let step = 0; const go = () => { if (++step > 6000) return false; let b = -1, o = null; for (let i = 0; i < 36; i++) if (!a[i]) { const s = new Set(P[i].map(j => a[j])), l = [1, 2, 3, 4, 5, 6].filter(v => !s.has(v)); if (!o || l.length < o.length) { b = i; o = l; } } if (b < 0) return true; for (const v of r.shuffle(o)) { a[b] = v; if (go()) return true; } a[b] = 0; return false; }; return go() ? a : null; };
const sudoG = (seed, k, n) => {
  const r = rng(mix(seed, 4100 + k)), kind = k ? rng(mix(seed, 4099)).shuffle(['bizarre', 'pairs', 'calculs'])[(k - 1) % 3] : 'cadres', wide = r() < .5, flat = Array.from({ length: 36 }, (_, i) => wide ? (i / 12 | 0) * 2 + (i % 6 / 3 | 0) : (i / 18 | 0) * 3 + (i % 6 >> 1)); let zone, zones, P, a = null;
  for (let t = 0; t < 14 && !a; t++) { zone = kind === 'bizarre' && t < 12 ? bend(r, [...flat]) : [...flat]; zones = [...LINES, ...Array.from({ length: 6 }, (_, z) => zone.flatMap((v, i) => v === z ? [i] : []))]; P = zone.map((_, i) => [...new Set(zones.filter(z => z.includes(i)).flat())].filter(j => j !== i)); a = fill6(r, P); }
  const even = i => kind === 'pairs' && a[i] % 2 === 0, can = (has, i) => { const s = new Set(); for (const j of P[i]) if (has(j)) s.add(a[j]); return [1, 2, 3, 4, 5, 6].filter(v => !s.has(v) && (kind !== 'pairs' || (v % 2 === 0) === even(i))); };
  /** Les cases qu'on peut trouver tout de suite : un seul chiffre possible, ou une seule place dans sa zone. */
  const next = has => { const c = Array.from({ length: 36 }, (_, i) => has(i) ? null : can(has, i)), o = new Set(); c.forEach((l, i) => { if (l?.length === 1) o.add(i); }); for (const z of zones) for (let v = 1; v < 7; v++) { let f = -1, m = 0; for (const i of z) if (c[i]?.includes(v)) { f = i; m++; } if (m === 1) o.add(f); } return [...o]; };
  const hid = new Set(), solve = () => { const s = new Set([...Array(36).keys()].filter(i => !hid.has(i))); for (let g = 0; g < 36; g++) { const o = next(i => s.has(i)); if (!o.length) break; o.forEach(i => s.add(i)); } return s.size === 36; }, want = 17 + n + Math.min(3, k) + (kind === 'pairs' ? 3 : 0); for (const i of r.shuffle([...Array(36).keys()])) { if (hid.size >= want) break; hid.add(i); if (!solve()) hid.delete(i); }
  const best = r.pick(zones.map((z, j) => [j, z.filter(i => hid.has(i)).length]).filter(e => e[1] > 2).map(e => e[0])) ?? 0, sum = v => { const b = 1 + r.int(3); return r() < .5 && v > b ? `${v - b}+${b}` : `${v + b}\u2212${b}`; };
  const l = a.map((v, i) => ({ x: i % 6, y: i / 6 | 0, v, hid: hid.has(i), dot: even(i), ...kind === 'calculs' && !hid.has(i) && r() < .6 && { say: sum(v) } })), rim = (c, B, z, w, col) => { const q = B.q, s = new Set(z); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (const i of z) { const x = B.x + i % 6 * q, y = B.y + (i / 6 | 0) * q; if (!s.has(i - 6)) { c.moveTo(x, y); c.lineTo(x + q, y); } if (!s.has(i + 6)) { c.moveTo(x, y + q); c.lineTo(x + q, y + q); } if (i % 6 === 0 || !s.has(i - 1)) { c.moveTo(x, y); c.lineTo(x, y + q); } if (i % 6 === 5 || !s.has(i + 1)) { c.moveTo(x + q, y); c.lineTo(x + q, y + q); } } c.stroke(); };
  const full = (z, by) => z.every(i => !hid.has(i) || by.has(i));
  return {
    nx: 6, ny: 6, l, d: [1, 2, 3, 4, 5, 6], say: SK[kind], kind, zones, hard: kind === 'bizarre' ? 1.2 : 1, open: by => next(i => !hid.has(i) || by.has(i)),
    pay(i, w, by) { const z = zones.flatMap((s, j) => s.includes(i) && full(s, by) ? [j] : []); return { p: 1 + z.reduce((s, j) => s + (j === best ? 8 : 3), 0), z }; },
    mark(c, e, x, y, q, free) { if (e.dot) { c.strokeStyle = free ? T.sub : 'rgba(127,127,127,.55)'; c.lineWidth = Math.max(1.6, q * .045); c.beginPath(); c.arc(x + q / 2, y + q / 2, q * .36, 0, 7); c.stroke(); } },
    over(c, B, by) { for (let z = 12; z < 18; z++) rim(c, B, zones[z], Math.max(2.4, B.q * .06), T.dark ? T.sub : T.ink); if (!full(zones[best], by)) { rim(c, B, zones[best], Math.max(5, B.q * .13), COL[3]); const i = zones[best][0], v = '+8', s = Math.max(20, B.q * .4), x = B.x + (i % 6) * B.q, y = B.y + (i / 6 | 0) * B.q; box(c, x - s * .55, y - s * .42, s * 1.25, s * .84, s * .26, COL[3]); text(c, v, x + s * .08, y + 1, s * .56, '#16181D', { w: 800 }); } },
  };
};
export const sudoku = {
  id: 'sudoku', name: 'Petit sudoku', cat: 'calcul', rule: 'Une grille pour tous : chaque chiffre une fois par ligne, colonne et cadre.', secs: SSECS, referee: true, trio: true,
  how: 'Tout le monde remplit la même grille de un à six. Touche une case vide, puis un chiffre : le premier qui a bon la prend, pour un point. Celui qui pose le dernier chiffre d\'une ligne, d\'une colonne ou d\'un cadre gagne trois points de plus, huit pour la zone bordée de jaune : ne prépare pas la dernière case du voisin. Les petits carrés montrent où cherchent les autres. Chaque grille change : cadres tordus, cases rondes pour les chiffres pairs, petits calculs. Se tromper coûte un point, et la fin compte double.',
  art: Q(1.5, 1.5, 9.8, 'B', 2) + Q(12.7, 1.5, 9.8, 'G', 2) + Q(1.5, 12.7, 9.8, 'G', 2) + Q(12.7, 12.7, 9.8, 'Y', 2) + big(6.4, 9.6, '1', '#fff', 8.5) + big(17.6, 20.8, '4', 'K', 8.5),
  demo: [4.4, (c, t) => { const A = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1], X = { 2: [.7, 1], 8: [1.3, 2], 7: [1.9, 1], 0: [2.7, 2] }; for (let i = 0; i < 16; i++) { const x = 5 + i % 4 * 22 + (i % 4 > 1 ? 2 : 0), y = 5 + (i / 4 | 0) * 22 + (i > 7 ? 2 : 0), a = X[i]; if (!a) cell(c, x, y, 22, A[i]); else if (t < a[0]) { box(c, x + 1.5, y + 1.5, 19, 19, 4, T.line); box(c, x + 3.5, y + 3.5, 15, 15, 3, T.panel); if (t > a[0] - .5) box(c, x + 15, y - 1, 7, 7, 2, COL[a[1]]); } else gem(c, x, y, 22, A[i], a[1], pop(t, a[0], .2)); } if (t > 2.8) { for (let i = 0; i < 4; i++) { const u = k01(t, 2.8 + i * .08, 3.3 + i * .08); c.globalAlpha = Math.sin(u * Math.PI) * .8; box(c, 6.5 + i * 22 + (i > 1 ? 2 : 0), 6.5, 19, 19, 4, COL[2]); c.globalAlpha = 1; } text(c, '+4', 50, 44, 22 * pop(t, 3), T.ink, { w: 800 }); } }],
  server: yard(sudoG, SSECS), client: g => new Yard(g, sudoG, SSECS), bot: mason(sudoG, 8, 2.8),
};
export { pyraG, sudoG };
