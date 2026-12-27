import { T, COL, SLOT, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, draw } from '../core/util.js';
import { chord } from '../core/audio.js';
import { C, q as Q, o as O, l as L, p as P } from '../core/art.js';
import { k01, io, pop, slot, tip } from '../core/mini.js';
import { Quiz, paced, key, cell, panel, press, row, fit, inset, at, box, dot, line, now, since, born, inkOn } from '../core/kit.js';
import { shot, struck } from './coups.js';

const num = (c, x, y, q, v, col = T.cell, ink = T.ink, k = 1) => cell(c, x, y, q, v, { col, ink, k });
export const big = (x, y, s, c, z = 11) => `<text x="${x}" y="${y}" font-family="Lexend" font-weight="800" font-size="${z}" text-anchor="middle" fill="${C[c] ?? c}">${s}</text>`;
/** Pictogrammes des boutons : revenir, passer. */
export const back = (c, ink) => { c.strokeStyle = c.fillStyle = ink; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.arc(1, 1, 8, -2.2, 1.9); c.stroke(); c.beginPath(); c.moveTo(-10, -5); c.lineTo(-1.5, -11.5); c.lineTo(-.5, -1.5); c.fill(); };
export const skip = (c, ink) => { c.fillStyle = ink; for (const x of [-8, 2]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(x + 9, 0); c.lineTo(x, 8); c.fill(); } };
/** Grand panneau : le nombre à atteindre. */
export const sign = (c, x, y, s, t, k = 1, h = 62) => { const z = h * (.75 + .25 * k); c.font = `800 ${z * .62}px Lexend, sans-serif`; const w = Math.max(z * 1.5, c.measureText(s).width + z * .7); box(c, x - w / 2, y - z / 2, w, z, 14, T.ink); text(c, s, x, y + 2, z * .62, T.bg, { w: 800 }); };

/* ---------- Compte rond ----------
 * Trois ou quatre nombres, quatre signes, une cible. */
const OPS = ['+', '−', '×', '÷'], apply = (a, b, o) => o === 0 ? a + b : o === 1 ? Math.abs(a - b) || null : o === 2 ? a * b : a % b === 0 ? a / b : b % a === 0 ? b / a : null;
const compteQ = (r, i) => { const n = i < 3 ? 3 : 4; for (; ;) { const a = Array.from({ length: n }, () => r() < .06 && i > 3 ? 25 : 1 + r.int(10)); let l = [...a]; while (l && l.length > 1) { r.shuffle(l); const x = l.pop(), y = l.pop(), v = apply(x, y, r() < .15 ? 3 : r.int(3)); if (!v || v > 150) l = null; else l.push(v); } if (l && l[0] > 9 && l[0] < (i < 3 ? 40 : 100) && !a.includes(l[0]) && !a.some((x, m) => a.some((y, n) => n > m && [0, 1, 2, 3].some(o => apply(x, y, o) === l[0])))) return { a, w: l[0] }; } };
export const compte = {
  id: 'compte', name: 'Le compte', rule: 'Un nombre, un signe, un nombre : fabrique la cible.', secs: 90,
  how: 'Tout le monde reçoit les mêmes nombres et la même cible. Touche un nombre, un signe, puis un autre nombre : ils fusionnent. Continue jusqu\'à tomber juste. On peut revenir en arrière ou passer.',
  art: Q(1.5, 1.5, 9.5, 'B', 2) + Q(13, 1.5, 9.5, 'O', 2) + L('M12 14.500V21.500M8.500 18H15.500', 'K', 2.6),
  demo: [3.8, (c, t) => { sign(c, 50, 15, '24', t, 1, 24); const a = io(t, .9, 1.3), b = io(t, 2.1, 2.5), m = t > 1.3, f = t > 2.5; if (!f) { if (!m) { num(c, lerp(12, 44, a), 34, 27, 5, COL[2], '#fff'); num(c, 44, 34, 27, 3, COL[2], '#fff'); } else num(c, lerp(44, 30, b), lerp(34, 64, b), 27, 8, COL[7], '#fff', pop(t, 1.3)); num(c, 30, 64, 27, 3, COL[2], '#fff'); } else num(c, 27, 60, 34, 24, COL[1], '#fff', pop(t, 2.5)); text(c, m ? '×' : '+', 84, 72, 22, T.ink, { w: 800 }); }],
  client: g => new Compte(g), bot: paced(6, 13, 5.5, { miss: .1 }),
};
class Compte extends Quiz {
  constructor(g) { super(g, compteQ, { goal: 8, wait: 420 }); }
  fresh() { this.l = this.q.a.map((v, i) => ({ v, i, t: this.t + i * 50 })); this.sel = this.op = null; this.old = []; }
  place() {
    const b = this.box, lie = b.w > b.h * 1.2, n = this.q.a.length; if (lie) { const s = Math.min((b.w * .6 - 20) / n, b.h * .42, 110); this.pos = this.q.a.map((_, i) => ({ x: b.x + b.w * .38 + i * s, y: b.y + b.h * .08, w: s - 8, h: s - 8 })); this.ops = row(4, b.x + b.w * .38, b.y + b.h * .62, s * n - 8, Math.min(70, b.h * .26)); this.aim = { x: b.x + b.w * .18, y: b.y + b.h * .3, h: 84 }; this.but = row(2, b.x + b.w * .05, b.y + b.h * .62, b.w * .26, Math.min(56, b.h * .24)); return; }
    const s = Math.min((b.w - 40) / 2, (b.h - 250) / 2, 132), h = 84 + 2 * s + 64 + 66, y = b.y + Math.max(0, (b.h - h) * .4), x = b.x + b.w / 2 - s; this.aim = { x: b.x + b.w / 2, y: y + 36, h: 68 }; this.pos = this.q.a.map((_, i) => ({ x: n === 3 && i === 2 ? x + s / 2 + 4 : x + (i % 2) * s + 4, y: y + 84 + (i >> 1) * s, w: s - 8, h: s - 8 })); const w = Math.min(b.w - 32, 340); this.ops = row(4, b.x + (b.w - w) / 2, y + 88 + 2 * s, w, 60); this.but = row(2, b.x + (b.w - w) / 2, y + 160 + 2 * s, w, 50);
  }
  down(p) {
    if (this.busy) return; const g = this.g, o = press(this.ops, p); if (o) { const i = this.ops.indexOf(o); this.op = this.op === i ? null : i; g.sfx('tap'); g.buzz('tick'); return; }
    const u = press(this.but, p); if (u === this.but[0]) { const e = this.old.pop(); if (e) { this.l = e; this.sel = this.op = null; g.sfx('swish', { vol: .5 }); } return; } if (u) { this.wrong(2200); this.next(); return; }
    const i = this.l.findIndex(e => { const b = this.pos[e.i]; return p.x > b.x - 4 && p.x < b.x + b.w + 4 && p.y > b.y - 4 && p.y < b.y + b.h + 4; }); if (i < 0) return; const e = this.l[i]; g.buzz('tick');
    if (this.sel === null || this.op === null || this.sel === e) { this.sel = this.sel === e ? null : e; g.sfx('pick', { vol: .7 }); return; }
    const v = apply(this.sel.v, e.v, this.op); if (v === null || v > 9999) { g.sfx('bad', { vol: .7 }); this.op = null; g.fx.shake(5); return; }
    this.old.push(this.l); this.l = this.l.filter(x => x !== e && x !== this.sel); const m = { v, i: e.i, t: now(), hot: 1 }, b = this.pos[e.i]; this.l.push(m); this.sel = m; this.op = null; g.sfx('place'); g.buzz('click'); g.fx.burst(b.x + b.w / 2, b.y + b.h / 2, 7, 8, 200, 9); if (v === this.q.w) { m.ok = 1; chord(3, 4, .7); this.right(); }
  }
  paint(c, b, dt, n, k) {
    sign(c, this.aim.x, this.aim.y, String(this.q.w), 0, k, this.aim.h); for (const e of this.l) { const p = this.pos[e.i], z = born(e.t), on = this.sel === e; c.save(); c.translate(p.x + p.w / 2, p.y + p.h / 2); c.scale(z, z); key(c, { x: -p.w / 2, y: -p.h / 2, w: p.w, h: p.h }, String(e.v), { col: e.ok ? COL[1] : on ? T.ink : e.hot ? COL[7] : COL[2], ink: on && !e.ok ? T.bg : '#fff', size: p.h * .42, r: 16 }); c.restore(); }
    this.ops.forEach((o, i) => key(c, o, OPS[i], { col: this.op === i ? T.ink : T.panel, ink: this.op === i ? T.bg : T.ink, size: 32, off: this.sel === null })); key(c, this.but[0], back, { off: !this.old.length }); key(c, this.but[1], skip);
  }
}

/* ---------- Serpentin ----------
 * Un chemin de cases voisines dont la somme fait la cible. Plus il est long, plus il rapporte. */
const SW = 6, SH = 7, near = (a, b) => a !== b && Math.abs(a % SW - b % SW) < 2 && Math.abs((a / SW | 0) - (b / SW | 0)) < 2;
class PathSim {
  constructor(seed) { this.r = rng(mix(seed, 850)); this.a = Array.from({ length: SW * SH }, () => this.pick()); this.score = 0; this.aim(); }
  pick() { return 1 + Math.min(this.r.int(9), this.r.int(11)); }
  walk(r, n) { const l = [r.int(SW * SH)]; while (l.length < n) { const o = []; for (let i = 0; i < SW * SH; i++) if (near(i, l.at(-1)) && !l.includes(i)) o.push(i); if (!o.length) break; l.push(r.pick(o)); } return l; }
  sum(l) { return l.reduce((a, i) => a + this.a[i], 0); }
  aim() { let w; do w = this.sum(this.walk(this.r, 4 + this.r.int(3))); while (w < 12 || w > 32 || w === this.want); this.want = w; }
  find(r, len) { let b = null; for (let i = 0; i < 260; i++) { const l = this.walk(r, len); let s = 0; for (let j = 0; j < l.length; j++) { s += this.a[l[j]]; if (s === this.want && j && (!b || j + 1 > b.length)) b = l.slice(0, j + 1); if (s >= this.want) break; } } return b; }
  take(l) { const n = l.length, v = n * (n - 1) / 2; this.score += v; const fall = new Array(SW * SH).fill(0); for (const i of l) this.a[i] = 0; for (let x = 0; x < SW; x++) { let y = SH - 1; for (let j = SH - 1; j >= 0; j--) if (this.a[j * SW + x]) { const v = this.a[j * SW + x]; this.a[j * SW + x] = 0; this.a[y * SW + x] = v; fall[y * SW + x] = y - j; y--; } const k = y + 1; for (; y >= 0; y--) { this.a[y * SW + x] = this.pick(); fall[y * SW + x] = k; } } this.aim(); return { v, fall }; }
  str() { return this.a.map(v => 1 + v % 7).join(''); }
}
export const serpentin = {
  id: 'serpentin', name: 'Serpentin', rule: 'Trace un chemin dont la somme fait la cible. Plus il est long, plus il rapporte.', secs: 80, mini: [SW, SH],
  how: 'Glisse le doigt de case en case, dans tous les sens, pour que la somme tombe pile sur la cible. Deux cases rapportent un point, cinq en rapportent dix. Les cases prises disparaissent, le reste tombe et la cible change.',
  art: Q(1.5, 1.5, 6.4, 'L') + Q(8.8, 1.5, 6.4, 'L') + Q(8.8, 8.800, 6.4, 'L') + Q(16.1, 8.8, 6.4, 'L') + Q(16.1, 16.1, 6.4, 'L') + L('M4.700 4.700H12V12H19.300V19', 'K', 2),
  demo: [3.4, (c, t) => { sign(c, 50, 13, '18', t, 1, 21); const A = [4, 2, 7, 1, 3, 6, 5, 8, 2], P = [1, 0, 3, 4, 7], k = Math.min(5, Math.floor(k01(t, .4, 2) * 5.6)), won = t > 2.2; for (let i = 0; i < 9; i++) { const j = P.indexOf(i), on = j >= 0 && j < k; num(c, 14 + i % 3 * 24, 27 + (i / 3 | 0) * 24, 24, A[i], on ? COL[won ? 2 : 5] : T.cell, on ? '#fff' : T.ink, on && won ? 1 - k01(t, 2.4, 2.7) : 1); } if (k > 1 && !won) line(c, '#ffffff99', 3, ...P.slice(0, k).map(i => [26 + i % 3 * 24, 39 + (i / 3 | 0) * 24])); if (k && !won) { const i = P[k - 1]; tip(c, 26 + i % 3 * 24, 39 + (i / 3 | 0) * 24); } }],
  client: g => new Path(g),
  bot(b) { const s = new PathSim(b.seed); let at = 3; return { tick(t) { if (t < at || !b.live()) return; at = t + 6.4 - b.level * 3.2 + b.rng() * 2; const l = s.find(b.rng, 4 + Math.round(b.level * 3)); if (l) { s.take(l); b.score(s.score); b.snap(s.str()); } } }; },
};
class Path {
  constructor(g) { this.g = g; this.s = new PathSim(g.seed); this.l = null; this.t = now(); this.wt = this.t; this.fall = null; g.snap(this.s.str()); }
  layout() { const A = this.g.area, lie = !!this.g.bar; if (lie) { this.G = fit({ x: A.x + 100, y: A.y, w: A.w - 110, h: A.h }, SW, SH); this.o = { x: this.G.x - 66, y: A.y + A.h / 2 }; } else { this.G = fit({ x: A.x + 14, y: A.y + 74, w: A.w - 28, h: A.h - 84 }, SW, SH, 74, .3); this.o = { x: A.w / 2, y: this.G.y - 44 }; } }
  hit(p, m) { const { x, y } = at(this.G, p), q = this.G.q; if (x < 0 || y < 0 || x >= SW || y >= SH) return -1; if (m && Math.hypot(p.x - this.G.x - (x + .5) * q, p.y - this.G.y - (y + .5) * q) > q * .44) return -1; return y * SW + x; }
  down(p) { const i = this.hit(p); if (i < 0 || this.l) return; this.l = [i]; this.id = p.id; this.g.sfx('tap', { vol: .5 }); this.g.buzz('tick'); }
  move(p) { if (!this.l || p.id !== this.id) return; const i = this.hit(p, true), l = this.l; if (i < 0 || i === l.at(-1)) return; if (i === l.at(-2)) { l.pop(); this.g.sfx('tap', { vol: .3, rate: .8 }); } else if (near(i, l.at(-1)) && !l.includes(i)) { l.push(i); const ok = this.s.sum(l) === this.s.want; this.g.note(l.length - 1, { vol: .45 }); this.g.buzz(ok ? 'click' : 'tick'); } }
  up(p) {
    if (!this.l || p.id !== this.id) return; const l = this.l, s = this.s, g = this.g, q = this.G.q; this.l = null; if (l.length < 2 || s.sum(l) !== s.want) { if (l.length > 1) g.sfx('tap', { rate: .7, vol: .6 }); return; }
    for (const i of l) g.fx.burst(this.G.x + (i % SW + .5) * q, this.G.y + ((i / SW | 0) + .5) * q, 1 + s.a[i] % 7, 6, 210, q * .2); const e = l.at(-1), r = s.take(l); this.fall = r.fall; this.t = this.wt = now(); g.score(s.score); g.gain(r.v, this.G.x + (e % SW + .5) * q, this.G.y + (e / SW | 0) * q, { size: 24 + l.length * 3 }); chord(l.length, l.length, .8); g.sfx('pop'); g.buzz('heavy'); g.snap(s.str());
  }
  cancel() { this.l = null; }
  draw(c, dt, t) {
    const { G, s, l } = this, q = G.q, n = l ? s.sum(l) : 0, ok = n === s.want, over = n > s.want, k = since(this.t, 300); panel(c, G); sign(c, this.o.x, this.o.y, String(s.want), 0, born(this.wt), 60);
    s.a.forEach((v, i) => { const x = i % SW, y = i / SW | 0, on = l?.includes(i), d = this.fall ? this.fall[i] * q * (1 - ease.out(k)) : 0; if (y * q - d < -q * .6) return; num(c, G.x + x * q, G.y + y * q - d, q, v, on ? (ok ? COL[2] : over ? COL[1] : T.ink) : T.cell, on ? (ok || over ? '#fff' : T.bg) : T.ink); });
    if (l) { const P = l.map(i => [G.x + (i % SW + .5) * q, G.y + ((i / SW | 0) + .5) * q]); c.globalAlpha = .35; if (P.length > 1) line(c, ok || over ? '#fff' : T.bg, q * .1, ...P); c.globalAlpha = 1; const [x, y] = P.at(-1), by = y - q * .95; box(c, x - 27, by - 19, 54, 38, 11, ok ? COL[2] : over ? COL[1] : T.ink); text(c, String(n), x, by + 1, 22, ok || over ? '#fff' : T.bg, { w: 800 }); }
  }
}

/* ---------- Le bon signe ---------- */
const val = (n, o) => { const l = [n[0]]; o.forEach((s, i) => { const b = n[i + 1]; if (s > 1) { const a = l.pop(); l.push(s === 2 ? a * b : a / b); } else l.push(s ? -b : b); }); return l.reduce((a, b) => a + b, 0); };
const flat = (n, o) => o.reduce((a, s, i) => s === 0 ? a + n[i + 1] : s === 1 ? a - n[i + 1] : s === 2 ? a * n[i + 1] : a / n[i + 1], n[0]);
const signeQ = (r, i) => { const m = i < 7 ? 1 : 2; for (; ;) { const o = Array.from({ length: m }, () => r.int(4)), n = Array.from({ length: m + 1 }, () => 1 + r.int(9)); if (o[0] === 3) n[0] *= n[1]; const v = val(n, o); if (v !== flat(n, o) || v !== Math.round(v) || v < 0 || v > 90) continue; let k = 0; for (let a = 0; a < 4 ** m; a++) if (val(n, [a % 4, a >> 2].slice(0, m)) === v) k++; if (k === 1) return { n, o, v }; } };
export const signe = {
  id: 'signe', name: 'Le bon signe', rule: 'Il manque un signe : lequel ?', secs: 60,
  how: 'Une opération dont les signes ont disparu. Plus, moins, fois ou divisé : touche le bon. Après quelques-unes, il en manque deux. Une erreur coûte une seconde.',
  art: big(5, 16, '6', 'K', 13) + Q(9, 7, 7, 'R', 2) + big(20, 16, '3', 'K', 13),
  demo: [3, (c, t) => { const a = t > 1.5; text(c, '6', 11, 38, 24, T.ink, { w: 800 }); text(c, '3', 53, 38, 24, T.ink, { w: 800 }); text(c, '= 18', 80, 38, 17, T.ink, { w: 800 }); box(c, 21, 27, 22, 22, 5, a ? COL[2] : T.cell); if (a) text(c, '×', 32, 38, 18, '#fff', { w: 800 }); OPS.forEach((o, i) => { box(c, 9 + i * 21, 66, 19, 19, 5, a && i === 2 ? COL[2] : T.panel); text(c, o, 18.5 + i * 21, 76, 14, a && i === 2 ? '#fff' : T.ink, { w: 800 }); }); if (t > .6 && t < 1.9) tip(c, 60.5, 79, k01(t, 1.2, 1.45)); }],
  client: g => new Signe(g), bot: paced(1.6, 4.2, 1.7),
};
class Signe extends Quiz {
  constructor(g) { super(g, signeQ, { goal: 22, wait: 300 }); }
  fresh() { this.a = []; }
  place() { const b = this.box, w = Math.min(b.w - 28, 440), h = clamp((w - 24) / 4, 60, Math.min(100, b.h * .36)); this.but = row(4, b.x + (b.w - w) / 2, b.y + b.h - h - Math.max(14, (b.h - h) * .12), w, h); }
  down(p) { if (this.busy) return; const b = press(this.but, p); if (b) this.put(this.but.indexOf(b)); }
  key(e) { const i = '+-*/'.indexOf(e.key); if (i >= 0 && !this.busy) this.put(i); }
  put(i) { const k = this.a.length; if (this.q.o[k] !== i) { this.bad = [k, i]; this.wrong(); return; } this.a.push(i); this.at = now(); if (this.a.length === this.q.o.length) this.right(); else { this.g.sfx('place', { vol: .6 }); this.g.buzz('click'); } }
  paint(c, b, dt, n, k) {
    const { q } = this, m = q.o.length, cx = b.x + b.w / 2, cy = (b.y + this.but[0].y) / 2, s = Math.min(b.w / (m * 2 + 4.2), 84, b.h * .3), w = s * (m * 2 + 3), stuck = n < this.stop; let x = cx - w / 2 + s / 2; c.globalAlpha = k; const Y = cy + (1 - k) * 30;
    q.n.forEach((v, i) => { text(c, String(v), x, Y, s * .78, T.ink, { w: 800, max: s }); x += s; if (i < m) { const done = i < this.a.length, bad = stuck && this.bad[0] === i, now = i === this.a.length; box(c, x - s * .42, Y - s * .42, s * .84, s * .84, s * .18, done ? COL[2] : bad ? COL[1] : T.cell); if (now && !bad) { c.strokeStyle = T.sub; c.lineWidth = 2.5; rrect(c, x - s * .42, Y - s * .42, s * .84, s * .84, s * .18); c.stroke(); } if (done || bad) text(c, OPS[done ? this.a[i] : this.bad[1]], x, Y + 1, s * .6, '#fff', { w: 800 }); x += s; } });
    text(c, '=', x, Y, s * .7, T.sub, { w: 800 }); text(c, String(q.v), x + s, Y, s * .78, this.won ? COL[2] : T.ink, { w: 800, max: s * 1.1 }); c.globalAlpha = 1; this.but.forEach((o, i) => key(c, o, OPS[i], { col: COL[[2, 1, 3, 5][i]], ink: inkOn([2, 1, 3, 5][i]), size: o.h * .5 }));
  }
}

/* ---------- Dans l'ordre ----------
 * Une seule grille pour tous : le prochain nombre est à celui qui le touche le premier. La règle change à chaque grille. */
const KINDS = { up: 'En montant', down: 'À rebours', step: '', low: 'Le plus petit qui reste', high: 'Le plus grand qui reste', sum: 'Fais le calcul', dance: 'Ils changent de place', messy: 'Tout de travers' };
/** La grille n° k. seq[j] est la case du j-ième nombre à trouver, v[j] sa valeur, gold ceux qui valent trois. */
const ordreG = (seed, k) => {
  const r = rng(mix(seed, 870 + k)), pool = rng(mix(seed, 869)).shuffle(['down', 'step', 'low', 'sum', 'dance', 'high', 'messy']), kind = k ? pool[(k - 1) % pool.length] : 'up', w = k === 0 || kind === 'low' || kind === 'high' || kind === 'sum' ? 4 : r() < .5 ? 4 : 5, n = w * w, x = kind === 'step' ? r.pick([2, 3, 5, 10]) : 1;
  let v = Array.from({ length: n }, (_, i) => (i + 1) * x); if (kind === 'low' || kind === 'high') { const l = r.shuffle(Array.from({ length: 99 }, (_, i) => i + 1)).slice(0, n); v = l.sort((a, b) => a - b); } if (kind === 'down' || kind === 'high') v.reverse(); const ask = v.map(z => { if (kind !== 'sum') return String(z); const a = z > 1 ? 1 + r.int(z - 1) : 1; return z > 1 ? `${a} + ${z - a}` : '3 \u2212 2'; });
  return { k, kind, w, n, x, v, ask, seq: r.shuffle([...Array(n).keys()]), gold: new Set(r.shuffle([...Array(n).keys()].slice(3)).slice(0, 3)), mix: v.map(() => [r(), r()]), tilt: v.map(() => [r() * 2 - 1, r()]), say: kind === 'step' ? `De ${x} en ${x}` : KINDS[kind] };
};
/** Le i-ième nombre vient d'être trouvé : dans la grille qui danse, deux de ceux qui restent échangent leur place. */
const danced = (G, i) => { const m = G.n - i - 1; if (G.kind !== 'dance' || m < 2) return; const [a, b] = G.mix[i], p = i + 1 + Math.floor(a * m), q = i + 1 + (p - i - 1 + 1 + Math.floor(b * (m - 1))) % m; [G.seq[p], G.seq[q]] = [G.seq[q], G.seq[p]]; };
export const ordre = {
  id: 'ordre', name: 'Dans l\'ordre', rule: 'Une grille pour tous. Touche les nombres dans l\'ordre, avant les autres.', secs: 80, referee: true, trio: true,
  how: 'La même grille sur tous les écrans. Le nombre demandé est à celui qui le trouve le premier : la case prend sa couleur. Les cases bordées de jaune valent trois, alors repère-les d\'avance. À chaque grille la règle change : à rebours, de cinq en cinq, le plus petit qui reste, un petit calcul, des nombres qui changent de place ou tout de travers.',
  art: Q(1.5, 1.5, 9.8, 'G', 2) + Q(12.7, 1.5, 9.8, 'R', 2) + Q(1.5, 12.7, 9.8, 'B', 2) + Q(12.7, 12.7, 9.8, 'G', 2) + big(17.6, 10, '1', '#fff', 9.5) + big(6.4, 21.2, '2', '#fff', 9.5),
  demo: [3.6, (c, t) => { const A = [4, 1, 7, 9, 3, 5, 2, 8, 6], k = Math.min(9, Math.floor(t / .36)); for (let i = 0; i < 9; i++) { const x = 11 + i % 3 * 26, y = 11 + (i / 3 | 0) * 26, on = A[i] <= k, col = [2, 1, 2, 2, 1, 1, 2, 1, 2][A[i] - 1]; slot(c, x, y, 26); num(c, x, y, 26, A[i], on ? COL[col] : T.cell, on ? '#fff' : T.ink, on ? pop(t, A[i] * .36, .2) : 1); } }],
  server(s) { let k = 0, i = 0, G = ordreG(s.seed, 0), wait = false; return { on(id, d) { if (wait || d.k !== k || G.seq[i] !== d.i) return; const v = G.gold.has(i) ? 3 : 1; s.add(id, v); s.all({ w: id, i: d.i, k, j: i, v }); danced(G, i); i++; if (i === G.n) { wait = true; s.after(1.3, () => { k++; i = 0; wait = false; G = ordreG(s.seed, k); s.all({ g: k }); }); } } }; },
  client: g => new Ordre(g),
  bot(b) { let i = 0, G = ordreG(b.seed, 0), at = 1; const plan = () => { const hard = { low: 1.25, high: 1.25, sum: 1.3, dance: 1.25, messy: 1.2 }[G.kind] ?? 1; at = Math.max(0, b.t()) + (.45 + (2.6 - b.level * 1.7) * (1 - i / G.n * .8) * (G.w - 1) / 4) * hard * (.5 + b.rng() * 1.1); }; return { on(_, d) { if (d.g !== undefined) { i = 0; G = ordreG(b.seed, d.g); plan(); at += .5; } else if (d.w !== undefined) { danced(G, i); i++; plan(); } }, tick(t) { if (t < at || !b.live() || i >= G.n) return; at = t + 1; b.send({ i: G.seq[i], k: G.k }); } }; },
};
class Ordre {
  constructor(g) { this.g = g; this.stop = 0; this.run = 0; this.set(0); }
  set(k) { this.i = 0; this.G = ordreG(this.g.seed, k); this.by = []; this.at = this.G.seq.map(c => ({ x: c % this.G.w, y: c / this.G.w | 0 })); this.t = this.wt = now(); this.stop = 0; if (this.g.area) this.layout(); }
  layout() { const A = this.g.area, lie = this.lie = !!this.g.bar, w = this.G.w, n = w === 4 ? 104 : 92; this.b = fit(lie ? { x: A.x + 176, y: A.y + 6, w: A.w - 186, h: A.h - 12 } : { x: 12, y: A.y + 98, w: A.w - 24, h: A.h - 108 }, w, w, n, .35); this.o = lie ? { x: A.x + 12 + (this.b.x - A.x - 24) / 2, y: A.y + A.h * .42 } : { x: A.w / 2, y: this.b.y - 58 }; }
  mid(cell) { const { b, G } = this, q = b.q; return { x: b.x + (cell % G.w + .5) * q, y: b.y + ((cell / G.w | 0) + .5) * q }; }
  on(f, d) {
    const g = this.g; if (d.g !== undefined) { this.set(d.g); g.sfx('swish'); return; } if (d.w === undefined || d.k !== this.G.k || d.j !== this.i) return; const p = this.mid(d.i), q = this.b.q, gold = d.v > 1; this.by[d.j] = { id: d.w, t: now() }; danced(this.G, this.i); this.i++; this.wt = now(); g.fx.burst(p.x, p.y, SLOT[d.w], gold ? 16 : 7, 210, q * .16); if (gold) g.gain(d.v, p.x, p.y - q * .3, { size: 32, color: g.color(d.w) });
    if (d.w === g.id) { this.run++; g.note(Math.min(12, this.run)); g.buzz(gold ? 'heavy' : 'click'); if (gold) chord(5, 3, .7); } else { this.run = 0; g.sfx('steal', { vol: gold ? .6 : .35 }); } if (this.G.kind === 'dance') g.sfx('swish', { vol: .25, rate: 1.4 }); if (this.i === this.G.n) { const m = {}; for (const e of this.by) m[e.id] = (m[e.id] ?? 0) + 1; const top = +Object.keys(m).sort((a, c) => m[c] - m[a])[0]; g.fx.text(this.b.x + this.b.w / 2, this.b.y + this.b.h / 2, top === g.id ? 'La grille est à toi' : `À ${g.name(top)}`, { size: 30, dur: 1.2, color: g.color(top) }); }
  }
  down(p) { const { x, y } = at(this.b, p), G = this.G; if (x < 0 || y < 0 || x >= G.w || y >= G.w) return; this.tap(y * G.w + x); }
  tap(i) { const g = this.g, G = this.G, j = G.seq.indexOf(i); if (this.by[j] || now() < this.stop) return; if (j === this.i) g.send({ i, k: G.k }); else { this.stop = now() + 700; this.no = j; g.sfx('bad', { vol: .7 }); g.buzz('twice'); g.fx.shake(6); } }
  draw(c, dt, t) {
    const { b, G, g } = this, q = b.q, n = now(); if (this.pilot && g.live() && this.i < G.n && n > (this.pn ?? 0)) { this.pn = n + 1100; this.tap(G.seq[this.i]); } panel(c, b); const e = Math.min(1, dt * 11);
    G.v.forEach((v, j) => { const m = G.seq[j], P = this.at[j], X = m % G.w, Y = m / G.w | 0, far = Math.abs(P.x - X) + Math.abs(P.y - Y) > .02; P.x = far ? lerp(P.x, X, e) : X; P.y = far ? lerp(P.y, Y, e) : Y; const x = b.x + P.x * q, y = b.y + P.y * q, by = this.by[j], no = n < this.stop && this.no === j, gold = G.gold.has(j), k = by ? .8 + .2 * born(by.t, 220) : born(this.t + (X + Y) * 25), ink = no ? '#fff' : by ? inkOn(SLOT[by.id]) : T.ink, [tilt, z] = G.kind === 'messy' ? G.tilt[j] : [0, .5]; cell(c, x, y, q, '', { col: no ? COL[1] : by ? COL[SLOT[by.id]] : gold ? COL[3] : T.cell, k }); if (gold && !by && !no) { const m = q * .1; box(c, x + m, y + m, q - 2 * m, q - 2 * m, q * .1, T.panel); } c.save(); c.translate(x + q / 2, y + q * .53); c.rotate(tilt * 2.2); text(c, String(v), 0, 0, q * (G.kind === 'messy' ? lerp(.26, .6, z) : .42) * k, ink, { w: 700 }); c.restore(); });
    if (this.i < G.n) { const hunt = G.kind === 'low' || G.kind === 'high', o = this.o, gold = G.gold.has(this.i), k = born(this.wt, 200); if (hunt) { const l = G.say.split(' qui '); sign(c, o.x, o.y - 8, l[0], 0, born(this.t, 200), this.lie ? 40 : 52); text(c, 'qui reste', o.x, o.y + (this.lie ? 26 : 34), 15, T.sub, { w: 600 }); } else { sign(c, o.x, o.y - 8, G.ask[this.i], 0, k, G.kind === 'sum' ? 52 : 60); text(c, G.say, o.x, o.y + 36, 15, T.sub, { w: 600, max: this.lie ? 160 : g.W - 30 }); } if (gold && !hunt) text(c, 'vaut 3', o.x + (this.lie ? 0 : 96), o.y + (this.lie ? 58 : -8), 16, T.dark ? COL[3] : '#A97814', { w: 800 }); }
  }
}

/* ---------- La monnaie ----------
 * Des clients font la queue. On paie avec les pièces de sa bourse, jamais les mêmes, et plus on en donne, plus ça rapporte. */
const COINS = [200, 100, 50, 20, 10, 5], euro = v => (v / 100).toFixed(2).replace('.', ',') + ' €', GIVE = [0, 1, 2, 4, 6, 9, 12, 15, 18, 21, 24];
export const coin = (c, x, y, r, v) => { const G = '#D9A93A', S = '#B9BEC6', K = '#B8693F'; dot(c, x, y + r * .09, r, v === 5 ? '#8C4C2B' : v === 200 ? '#8D939C' : '#A97F22'); dot(c, x, y, r, v === 200 ? S : v === 5 ? K : G); if (v >= 100) dot(c, x, y, r * .7, v === 200 ? G : S); text(c, v >= 100 ? v / 100 + '€' : String(v), x, y + r * .05, r * .82, '#2B2416', { w: 800 }); };
/** Toutes les façons de faire l'appoint : combien de pièces chacune demande. */
const ways = (l, w) => { const o = new Map(); for (let m = 1; m < 1 << l.length; m++) { let s = 0, n = 0; for (let i = 0; i < l.length; i++) if (m >> i & 1) { s += l[i]; n++; } if (s === w && !o.has(n)) o.set(n, m); } return o; };
/** Un client : son prix, son caractère, et la bourse qu'on a sous la main. Il y a toujours une façon courte et une longue. */
const monnaieQ = (r, i) => {
  const n = i < 2 ? 6 : i < 6 ? 8 : 9, kinds = i < 2 ? COINS.slice(1, 5) : i < 5 ? COINS.slice(0, 5) : COINS, k = r(), mood = i < 2 ? 0 : k < .2 ? 1 : k < .38 ? 2 : 0, look = [2, 7, 5, 6, 4][r.int(5)]; let best = null;
  for (let t = 0; t < 60; t++) { const l = Array.from({ length: n }, () => r.pick(kinds)), o = r.shuffle([...l.keys()]).slice(0, 3 + r.int(i < 2 ? 2 : 4)), w = o.reduce((a, j) => a + l[j], 0); if (w < 40 || w > 720) continue; const W = ways(l, w), a = Math.min(...W.keys()), b = Math.max(...W.keys()), q = { l, w, W, a, b, mood, look, spot: l.map(() => [r(), r()]), wait: mood === 1 ? 7 : 12 }; if (a > 1 && b - a >= (i < 2 ? 1 : 2)) return q; if (a > 1 && !best) best = q; } return best ?? { l: [50, 20, 20, 10, 10, 10], w: 50, W: ways([50, 20, 20, 10, 10, 10], 50), a: 1, b: 4, mood: 0, look: 2, spot: [[.2, .2], [.5, .3], [.8, .2], [.2, .7], [.5, .8], [.8, .7]], wait: 12 };
};
/** Le pourboire : cinq pour un client pressé servi à temps, quatre pour un généreux, un sinon. */
const tipOf = (q, s) => s > q.wait ? 0 : [1, 5, 4][q.mood];
export const monnaie = {
  id: 'monnaie', name: 'La monnaie', rule: 'Fais l\'appoint avec les pièces de ta bourse. Plus tu en donnes, plus tu gagnes.', secs: 75,
  how: 'Chaque client annonce son prix, et ta bourse change à chaque fois. Touche une pièce pour la poser, retouche-la pour la reprendre. L\'appoint avec deux pièces rapporte deux points, avec cinq il en rapporte neuf. Servi avant que sa jauge soit vide, le client laisse un pourboire : gros s\'il est pressé, en rouge, ou généreux, en jaune. À partir de cinq pièces, tu jettes des boutons de chemise dans la bourse d\'un autre : il doit les pousser du doigt.',
  art: O(8.5, 10, 7, 'Y') + O(8.5, 10, 4, 'G') + O(17, 16.500, 5.5, 'O'),
  demo: [4.2, (c, t) => { box(c, 26, 5, 62, 21, 7, T.ink); text(c, '0,70 €', 57, 16.5, 13, T.bg, { w: 800 }); face(c, 4, 6, 19, 5, 1 - t / 9); const V = [[50, 14, 72], [20, 38, 70], [20, 62, 74], [10, 86, 70], [20, 26, 90], [10, 74, 92]], P = [1, 2, 4, 3]; box(c, 8, 32, 84, 24, 7, t > 3.2 ? COL[2] : T.panel); V.forEach(([v, x, y], i) => { const j = P.indexOf(i), k = j < 0 ? 0 : io(t, .5 + j * .6, .8 + j * .6); coin(c, lerp(x, 22 + j * 18.5, k), lerp(y, 44, k), 9.4, v); }); if (t > 3.2) text(c, '+6', 52, 70, 22 * pop(t, 3.2), T.ink, { w: 800 }); const j = Math.floor((t - .3) / .6); if (t > .3 && j < 4) { const v = V[P[j]]; tip(c, v[1], v[2], k01(t, .3 + j * .6, .5 + j * .6)); } }],
  client: g => new Monnaie(g),
  bot(b) {
    let i = 0, n = 0, bad = 0, q = null, from = 0, at = 0, k = 0; const plan = t => { q = monnaieQ(draw(b.seed, 9000, i), i); const o = [...q.W.keys()].sort((a, c) => a - c); k = o[Math.min(o.length - 1, Math.floor(b.rng() * (1 + b.level * 1.6) * o.length * .7))]; from = t; at = t + (lerp(3.6, 1.5, b.level) + k * lerp(1.1, .52, b.level)) * (.75 + b.rng() * .6) + bad * .5; bad = 0; };
    return { on(_, d) { if (d?.a) bad += d.a; }, tick(t) { if (!q) { if (t > .3) plan(t); return; } if (t < at || !b.live()) return; if (b.rng() < .14 * (1.3 - b.level)) { at = t + 1.6; return; } n += GIVE[k] + tipOf(q, t - from); b.score(n); if (k > 4) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 2 }); } i++; plan(t + .35); } };
  },
};
/** Un client : un bloc avec des yeux, dont l'humeur se lit. */
const face = (c, x, y, s, col, k, open = 1) => { box(c, x, y + s * .06, s, s, s * .24, shade(COL[col], -.25)); box(c, x, y, s, s, s * .24, COL[col]); const ink = inkOn(col), e = s * .1; for (const d of [-1, 1]) { box(c, x + s / 2 + d * s * .19 - e, y + s * .36 - e * open, 2 * e, 2 * e * open, e * open, ink); if (k < .34) line(c, ink, s * .05, [x + s / 2 + d * s * .3, y + s * .17], [x + s / 2 + d * s * .1, y + s * .25]); } c.strokeStyle = ink; c.lineWidth = s * .06; c.lineCap = 'round'; c.beginPath(); if (k > .34) c.arc(x + s / 2, y + s * .56, s * .17, .35, Math.PI - .35); else c.arc(x + s / 2, y + s * .84, s * .17, Math.PI + .45, -.45); c.stroke(); };
const button = (c, x, y, r, col, a) => { c.save(); c.translate(x, y); c.rotate(a); dot(c, 0, r * .1, r, shade(COL[col], -.3)); dot(c, 0, 0, r, COL[col]); dot(c, 0, 0, r * .72, shade(COL[col], -.12)); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) dot(c, u * r * .24, v * r * .24, r * .13, T.panel); c.restore(); };
class Monnaie extends Quiz {
  constructor(g) { super(g, monnaieQ, { goal: 70, wait: 480 }); this.junk = []; this.ids = 0; }
  fresh() { this.inT = this.q.l.map(() => 0); this.outT = this.q.l.map(() => 0); this.order = []; this.from = Math.max(0, this.g.t()); this.gone = 0; }
  get sum() { return this.order.reduce((a, i) => a + this.q.l[i], 0); }
  place() {
    const b = this.box, lie = b.w > b.h * 1.15, H = lie ? { x: b.x + b.w * .47, y: b.y + 4, w: b.w * .53 - 14, h: b.h - 12 } : { x: b.x + 14, y: b.y + 196, w: b.w - 28, h: b.h - 206 }, n = this.q.l.length; this.heap = H; this.R = Math.min(Math.sqrt(H.w * H.h / n / 4.7), 50, H.h / 4.4);
    const x = lie ? b.x + 12 : b.x + 16, w = lie ? b.w * .47 - 34 : b.w - 32; this.top = { x, y: b.y + 6, w, h: 62 }; this.tray = { x, y: b.y + 84, w, h: lie ? Math.min(150, b.h - 96) : 98 };
    // Le tas : chaque pièce pousse un peu ses voisines
    const R = this.R, P = this.q.spot.map(([u, v]) => ({ x: lerp(H.x + R, H.x + H.w - R, u), y: lerp(H.y + R, H.y + H.h - R, v) })); for (let k = 0; k < 90; k++) for (let i = 0; i < n; i++) { for (let j = i + 1; j < n; j++) { const dx = P[j].x - P[i].x || .1, dy = P[j].y - P[i].y || .1, d = Math.hypot(dx, dy), q = R * 2.12 - d; if (q > 0) { P[i].x -= dx / d * q / 2; P[i].y -= dy / d * q / 2; P[j].x += dx / d * q / 2; P[j].y += dy / d * q / 2; } } P[i].x = clamp(P[i].x, H.x + R, H.x + H.w - R); P[i].y = clamp(P[i].y, H.y + R, H.y + H.h - R); } this.pos = P;
  }
  spotOf(k) { const P = this.tray, n = Math.max(5, this.order.length), r = Math.min(this.R * .8, P.h * .32, (P.w - 20) / n / 2.08), w = r * 2.08; return { x: P.x + 10 + r + k * w, y: P.y + P.h * .37, r }; }
  /** Des boutons tombent sur les pièces qu'on n'a pas encore posées. */
  on(f, d) { if (!d?.a) return; const g = this.g, H = this.heap; struck(g, f, { x: H.x + H.w / 2, y: H.y + H.h * .3 }, 'Des boutons !'); const l = [...this.pos.keys()].filter(i => !this.order.includes(i)); for (let k = 0; k < d.a && this.junk.length < 5; k++) { const i = l.length ? l.splice(Math.random() * l.length | 0, 1)[0] : 0, p = this.pos[i]; this.junk.push({ u: (p.x + (Math.random() - .5) * this.R * .5 - H.x) / H.w, v: (p.y + (Math.random() - .5) * this.R * .5 - H.y) / H.h, a: Math.random() * 3, col: [1, 6, 5][Math.random() * 3 | 0], t: now() + k * 90 }); } }
  spotJ(e) { const H = this.heap; return { x: H.x + clamp(e.u, 0, 1) * H.w, y: H.y + clamp(e.v, 0, 1) * H.h }; }
  down(p) {
    if (this.busy) return; const g = this.g, n = now(); for (let k = this.junk.length - 1; k >= 0; k--) { const e = this.junk[k], s = this.spotJ(e); if (Math.hypot(s.x - p.x, s.y - p.y) < this.R * 1.1) { this.junk.splice(k, 1); (this.fling ??= []).push({ ...e, ...s, vx: (s.x - g.W / 2) * 3 + (Math.random() - .5) * 200, t: n }); g.sfx('tick', { rate: 1.3 }); g.buzz('tick'); return; } }
    for (let k = this.order.length - 1; k >= 0; k--) { const e = this.spotOf(k), i = this.order[k]; if (Math.hypot(e.x - p.x, e.y - p.y) < e.r * 1.1) { this.order.splice(k, 1); this.outT[i] = n; g.sfx('pick', { vol: .6 }); g.buzz('tick'); this.see(); return; } }
    const i = this.pos.findIndex((e, i) => !this.order.includes(i) && Math.hypot(e.x - p.x, e.y - p.y) < this.R * 1.12); if (i >= 0) this.lay(i);
  }
  lay(i) { const g = this.g; this.inT[i] = now(); this.order.push(i); g.note(this.order.length + 1, { vol: .6 }); g.sfx('tap', { rate: 1.5, vol: .5 }); g.buzz('click'); this.see(); if (this.sum > this.q.w) g.sfx('bad', { vol: .4 }); }
  see() { if (this.sum !== this.q.w) return; const g = this.g, k = this.order.length, P = this.tray, x = P.x + P.w / 2, v = GIVE[k], more = tipOf(this.q, g.t() - this.from); chord(3 + k, Math.min(k + 1, 6), .7); this.right(x, P.y + P.h * .3, v + more); if (more > 1) { g.fx.burst(this.top.x + 31, this.top.y + 31, 3, 16, 260, 9); g.fx.text(P.x + P.w * .8, P.y + 4, 'pourboire', { size: 17, dur: 1 }); } if (k > 4) shot(g, { x, y: P.y + P.h / 2 }, { a: 2 }); }
  paint(c, b, dt, n, k, t) {
    const g = this.g, q = this.q, s = this.sum, over = s > q.w, P = this.tray, U = this.top, left = clamp(1 - (Math.max(0, t) - this.from) / q.wait, 0, 1), hop = this.won ? Math.abs(Math.sin((n - this.won) / 80)) * 7 : left < .34 && g.live() ? Math.sin(n / 45) * 1.4 : 0; if (!this.won && g.live() && t - this.from > q.wait * 2.2) { g.sfx('leave', { vol: .5 }); this.combo = 0; this.next(); return; }
    if (this.pilot && g.live() && !this.won && n > (this.pn ?? 0)) { this.pn = n + 420; const m = [...q.W.entries()].sort((a, b) => b[0] - a[0])[0][1], i = q.l.findIndex((_, j) => m >> j & 1 && !this.order.includes(j)); if (this.junk.length) this.down(this.spotJ(this.junk.at(-1))); else if (i >= 0) this.lay(i); }
    // Le client, sa patience, son prix
    const F = 56, X = U.x + (1 - k) * -40, col = q.mood === 1 ? 1 : q.mood === 2 ? 3 : q.look; face(c, X, U.y + 2 - hop, F, col, this.won ? 1 : left, n % 3100 < 130 ? .15 : 1); box(c, U.x + F + 14, U.y, U.w - F - 14, 46, 14, T.ink); text(c, euro(q.w), U.x + F + 14 + (U.w - F - 14) / 2, U.y + 24, 30 * (.8 + .2 * k), T.bg, { w: 800 }); box(c, U.x + F + 14, U.y + 52, U.w - F - 14, 7, 3.5, T.cell); if (left > .01) box(c, U.x + F + 14, U.y + 52, (U.w - F - 14) * left, 7, 3.5, left < .34 ? COL[1] : q.mood === 2 ? COL[3] : T.sub);
    // Le plateau et la bourse
    box(c, P.x, P.y, P.w, P.h, 16, this.won ? COL[2] : T.panel); const y = P.y + P.h - 15; text(c, euro(s), P.x + P.w - 12, y, 17, this.won ? '#fff' : over ? COL[1] : T.sub, { w: 700, al: 'right' }); if (this.order.length) text(c, this.order.length > 1 ? `${this.order.length} pièces, ${GIVE[this.order.length]} points` : 'une pièce', P.x + 12, y, 14, this.won ? '#fff' : T.sub, { w: 600, al: 'left' });
    this.pos.forEach((p, i) => { const j = this.order.indexOf(i), z = born(this.t + i * 28, 240); dot(c, p.x, p.y, this.R * .5, T.cell); if (j >= 0) { const e = this.spotOf(j), u = ease.out(since(this.inT[i], 190)); coin(c, lerp(p.x, e.x, u), lerp(p.y, e.y, u) - Math.sin(u * Math.PI) * 18, lerp(this.R, e.r, u), q.l[i]); } else { const u = 1 - ease.out(since(this.outT[i] || -1e6, 170)), e = this.spotOf(0); coin(c, lerp(p.x, e.x, u), lerp(p.y, e.y, u), this.R * z * [1, .96, .94, .9, .84, .84][COINS.indexOf(q.l[i])], q.l[i]); } });
    for (const e of this.junk) { const s = this.spotJ(e), u = ease.back(clamp((n - e.t) / 260, 0, 1)); if (n > e.t) button(c, s.x, s.y - (1 - Math.min(1, u)) * 120, this.R * 1.05, e.col, e.a); } this.fling = this.fling?.filter(e => { const u = (n - e.t) / 1000; button(c, e.x + e.vx * u, e.y - 260 * u + 900 * u * u, this.R * 1.05, e.col, e.a + u * 9); return u < .8; });
    if (g.live() && t < 7 && this.i < 2 && !this.order.length) text(c, 'Plus tu donnes de pièces, plus tu gagnes', P.x + P.w / 2, P.y + P.h * .42, 15, T.sub, { w: 600, max: P.w - 20 });
  }
}

/* ---------- Ratures ---------- */
const raturesQ = (r, i) => { const n = i < 3 ? 3 : i < 7 ? 4 : 5; for (; ;) { const a = Array.from({ length: n * n }, () => 1 + r.int(9)), m = a.map(() => r() < .6), S = (k, f) => a.reduce((s, v, j) => s + (f(j) === k && m[j] ? v : 0), 0), R = [], K = []; for (let j = 0; j < n; j++) { R.push(S(j, j => j / n | 0)); K.push(S(j, j => j % n)); } if (R.every(v => v) && K.every(v => v) && m.some(v => !v)) return { n, a, m, R, K, v: n === 3 ? 2 : n === 4 ? 4 : 6 }; } };
/** Ce que les autres voient : les cases barrées, en miroir pour qu'on ne copie pas. */
const barred = (n, f) => { let s = ''; for (let i = 0; i < n * n; i++) s += f((i / n | 0) * n + n - 1 - i % n) ? 1 : 0; return s; }, ratSee = (b, i, f) => { const q = raturesQ(rng(mix(b.seed, 9000 + i)), i), l = q.m.map((v, j) => v ? -1 : j).filter(j => j >= 0), on = new Set(l.slice(0, Math.floor(f * l.length))); return barred(q.n, j => on.has(j)); };
export const ratures = {
  mini: [], cells: true, id: 'ratures', name: 'Ratures', rule: 'Barre des nombres : chaque ligne et chaque colonne doit faire son total.', secs: 120,
  how: 'Autour de la grille, le total de chaque ligne et de chaque colonne. Touche les nombres en trop pour les barrer. Quand tous les totaux sont bons, une grille plus grande arrive.',
  art: Q(1.5, 1.5, 9.8, 'L', 2) + Q(12.7, 1.5, 9.8, 'G', 2) + Q(1.5, 12.7, 9.8, 'G', 2) + Q(12.7, 12.7, 9.8, 'L', 2) + L('M14 10L21 3M3 21L10 14', 'K', 2.2),
  demo: [3.6, (c, t) => { const A = [4, 7, 2, 5, 1, 6, 3, 8, 9], X = [1, 5, 6], R = [6, 6, 17], K = [9, 16, 11]; const k = X.filter((_, i) => t > .7 + i * .7).length; for (let i = 0; i < 9; i++) { const x = 6 + i % 3 * 22, y = 26 + (i / 3 | 0) * 22, j = X.indexOf(i), off = j >= 0 && j < k; num(c, x, y, 22, A[i], off ? T.bg : T.cell, off ? T.sub : T.ink); if (off) line(c, COL[1], 2.4, [x + 5, y + 17], [x + 17, y + 5]); } R.forEach((v, i) => text(c, v, 83, 37 + i * 22, 12, i < [0, 1, 2, 3][k] ? COL[2] : T.sub, { w: 800 })); K.forEach((v, i) => text(c, v, 17 + i * 22, 15, 12, k === 3 ? COL[2] : T.sub, { w: 800 })); if (k < 3) { const i = X[k]; tip(c, 17 + i % 3 * 22, 37 + (i / 3 | 0) * 22, k01(t, .5 + k * .7, .7 + k * .7)); } }],
  client: g => new Ratures(g), bot: paced(9, 19, 8.5, { miss: .05, show: ratSee, v: i => i < 3 ? 2 : i < 7 ? 4 : 6 }),
};
class Ratures extends Quiz {
  constructor(g) { super(g, raturesQ, { goal: 24, wait: 600 }); }
  fresh() { this.x = this.q.a.map(() => 0); this.tick(); if (this.i) this.g.snap(barred(this.q.n, () => 0)); }
  tick() { const { n, a, R, K } = this.q, S = f => Array.from({ length: n }, (_, k) => a.reduce((s, v, j) => s + (f(j) === k && !this.x[j] ? v : 0), 0)); this.r = S(j => j / n | 0).map((v, i) => v === R[i]); this.k = S(j => j % n).map((v, i) => v === K[i]); }
  place() { const n = this.q.n; this.G = fit(inset(this.box, 12, 4), n + 1, n + 1, 86, .4); this.G.x += 0; this.pass = { x: this.G.x + 4, y: this.G.y + 4, w: this.G.q - 10, h: this.G.q - 8 }; }
  down(p) { if (this.busy) return; const g = this.g, n = this.q.n; if (press([this.pass], p, 0)) { this.wrong(2500); this.next(); return; } const { x, y } = at(this.G, p); if (x < 1 || y < 1 || x > n || y > n) return; const i = (y - 1) * n + x - 1; this.x[i] = this.x[i] ? 0 : now(); g.snap(barred(n, j => this.x[j])); const was = this.r.concat(this.k).filter(v => v).length; this.tick(); const is = this.r.concat(this.k).filter(v => v).length; g.sfx(this.x[i] ? 'slice' : 'pick', { vol: .5 }); g.buzz('click'); if (is > was) g.note(is, { vol: .5 }); if (is === 2 * n) { chord(3, 5, .7); this.right(this.G.x + this.G.w / 2, this.G.y + this.G.h / 2, this.q.v); } }
  paint(c, b, dt, m, k) { const { G, q } = this, z = G.q, n = q.n; panel(c, { x: G.x + z, y: G.y + z, w: n * z, h: n * z }, 5); for (let j = 0; j < n; j++) for (const e of [0, 1]) { const ok = (e ? this.r : this.k)[j], x = G.x + (e ? 0 : j + 1) * z, y = G.y + (e ? j + 1 : 0) * z; if (ok) box(c, x + z * .12, y + z * .2, z * .76, z * .6, z * .16, COL[2]); text(c, String((e ? q.R : q.K)[j]), x + z / 2, y + z * .52, z * .38, ok ? '#fff' : T.ink, { w: 800 }); } key(c, this.pass, skip, { r: 10 }); q.a.forEach((v, i) => { const x = G.x + (1 + i % n) * z, y = G.y + (1 + (i / n | 0)) * z, off = this.x[i]; num(c, x, y, z, v, this.won ? COL[2] : off ? T.panel : T.cell, this.won ? '#fff' : off ? T.sub : T.ink, k); if (off) { const u = ease.out(since(off, 150)), a = z * .22, d = z * .56 * u; line(c, COL[1], z * .07, [x + a, y + z - a], [x + a + d, y + z - a - d]); } }); }
}
