import { T, COL, SLOT, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { C, q as Q, o as O, l as L, p as P } from '../core/art.js';
import { k01, io, pop, slot, tip } from '../core/mini.js';
import { Quiz, paced, key, cell, panel, press, row, fit, inset, at, box, dot, line, now, since, born, inkOn } from '../core/kit.js';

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

/* ---------- Vrai ou faux ---------- */
const vraiQ = (r, i) => { const o = i < 5 ? r.int(2) : r.int(3), lo = 2 + Math.min(8, i >> 2); let a = o === 2 ? 2 + r.int(8) : lo + r.int(12 + i), b = o === 2 ? 3 + r.int(7) : 2 + r.int(9 + (i >> 1)); if (o === 1 && b > a) [a, b] = [b, a]; const v = o === 0 ? a + b : o === 1 ? a - b : a * b, ok = r() < .5; let w = v; if (!ok) { const d = r.pick(o === 2 ? [a, -a, b, 2, -2, 10] : [1, -1, 2, 10, -10]); w = v + d > 0 ? v + d : v + Math.abs(d); } return { s: `${a} ${OPS[o]} ${b}`, w, ok }; };
export const vrai = {
  id: 'vrai', name: 'Vrai ou faux', rule: 'Le compte est juste ? À droite. Il est faux ? À gauche.', secs: 45,
  how: 'Des opérations déjà faites, dont la moitié sont fausses. Lance la carte à droite quand le compte est juste, à gauche quand il est faux. Une erreur te bloque une seconde.',
  art: Q(2, 5, 9, 'R', 2) + Q(13, 10, 9, 'B', 2) + L('M4.500 7.500L8.500 11.500M8.500 7.500L4.500 11.500M15 15L17 17L20.300 12.800', '#fff', 1.8).replace('undefined', '#fff'),
  demo: [3.2, (c, t) => { const L = [['7 + 5', 12, 1], ['4 × 6', 26, -1]], i = t < 1.6 ? 0 : 1, u = t - i * 1.6, [s, w, d] = L[i], k = ease.io(k01(u, .8, 1.2)); box(c, 5, 40, 14, 26, 5, COL[1]); box(c, 81, 40, 14, 26, 5, COL[2]); c.save(); c.translate(50 + d * k * 46, 50); c.rotate(d * k * .3); c.globalAlpha = 1 - k * .8; const z = pop(u, 0); box(c, -28 * z, -32 * z, 56 * z, 64 * z, 8, T.panel); text(c, s, 0, -11, 17 * z, T.ink, { w: 800 }); text(c, '= ' + w, 0, 13, 17 * z, T.ink, { w: 800 }); c.restore(); }],
  client: g => new Vrai(g), bot: paced(1.2, 2.6, 1),
};
class Vrai extends Quiz {
  constructor(g) { super(g, vraiQ, { goal: 26, wait: 170 }); this.gone = []; }
  fresh() { this.p = null; this.dx = 0; }
  place() { const b = this.box, w = Math.min(b.w - 40, 420), h = Math.min(84, b.h * .26); this.but = row(2, b.x + (b.w - w) / 2, b.y + b.h - h - Math.max(12, b.h * .05), w, h, 14); const H = this.but[0].y - b.y - 24; this.card = { w: Math.min(b.w * .74, H * .95, 330), h: Math.min(H, 340), x: b.x + b.w / 2, y: b.y + 8 + H / 2 }; }
  down(p) { if (this.busy) return; const b = press(this.but, p); if (b) return this.go(this.but.indexOf(b) === 1); this.p = { id: p.id, x: p.x }; }
  move(p) { if (this.p?.id !== p.id || this.busy) return; this.dx = p.x - this.p.x; if (Math.abs(this.dx) > 95) this.go(this.dx > 0); }
  up(p) { if (this.p?.id !== p.id) return; if (Math.abs(this.dx) > 42 && !this.busy) this.go(this.dx > 0); else { this.p = null; this.dx = 0; } }
  cancel() { this.p = null; this.dx = 0; }
  key(e) { if (this.busy) return; if (e.key === 'ArrowRight') this.go(true); if (e.key === 'ArrowLeft') this.go(false); }
  go(y) { const d = y ? 1 : -1, ok = y === this.q.ok; this.p = null; if (ok) { this.gone.push({ q: this.q, d, t: now(), x: this.dx }); this.right(); this.g.sfx('swish', { vol: .5, rate: 1.3 }); } else { this.wrong(); this.dx = 0; } }
  one(c, q, x, y, a, rot, stain, k = 1) { const { w, h } = this.card; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); c.scale(k, k); box(c, -w / 2, -h / 2 + 5, w, h, 22, T.dark ? '#0C0E11' : '#C3C8CF'); box(c, -w / 2, -h / 2, w, h, 22, stain ?? T.panel); const ink = stain ? '#fff' : T.ink, s = Math.min(w * .22, h * .24); text(c, q.s, 0, -h * .13, s, ink, { w: 800, max: w - 24 }); text(c, '= ' + q.w, 0, h * .16, s, ink, { w: 800, max: w - 24 }); c.restore(); c.globalAlpha = 1; }
  paint(c, b, dt, n, k) {
    const { x, y } = this.card, bad = n < this.stop; if (!this.won) this.one(c, this.q, x + this.dx, y, 1, this.dx / 900, bad ? COL[1] : null, .86 + .14 * k); this.gone = this.gone.filter(e => n - e.t < 260); for (const e of this.gone) { const u = (n - e.t) / 260; this.one(c, e.q, x + e.x + e.d * ease.out(u) * this.g.W * .7, y, 1 - u, e.d * u * .5, COL[e.d > 0 ? 2 : 1]); }
    key(c, this.but[0], c => { line(c, '#fff', 6, [-11, -11], [11, 11]); line(c, '#fff', 6, [11, -11], [-11, 11]); }, { col: COL[1] }); key(c, this.but[1], c => line(c, '#fff', 6, [-13, 1], [-4, 10], [14, -10]), { col: COL[2] });
  }
}

/* ---------- Dans l'ordre ----------
 * Une seule grille pour tous : le prochain nombre est à celui qui le touche le premier. */
const OW = 5, ordreG = (seed, k) => { const r = rng(mix(seed, 870 + k)), l = Array.from({ length: OW * OW }, (_, i) => i + 1); return { n: r.shuffle(l), up: k % 2 === 0, x: k % 3 === 2 ? 2 : 1 }; }, nth = (G, i) => (G.up ? i + 1 : OW * OW - i);
export const ordre = {
  id: 'ordre', name: 'Dans l\'ordre', rule: 'Une grille pour tous. Touche les nombres dans l\'ordre, avant les autres.', secs: 80, referee: true,
  how: 'Vingt-cinq nombres mélangés, la même grille sur tous les écrans. Le suivant est à celui qui le trouve le premier : la case prend sa couleur. La grille d\'après va à rebours, puis de deux en deux.',
  art: Q(1.5, 1.5, 9.8, 'G', 2) + Q(12.7, 1.5, 9.8, 'R', 2) + Q(1.5, 12.7, 9.8, 'B', 2) + Q(12.7, 12.7, 9.8, 'G', 2) + big(17.6, 10, '1', '#fff', 9.5) + big(6.4, 21.2, '2', '#fff', 9.5),
  demo: [3.6, (c, t) => { const A = [4, 1, 7, 9, 3, 5, 2, 8, 6], k = Math.min(9, Math.floor(t / .36)); for (let i = 0; i < 9; i++) { const x = 11 + i % 3 * 26, y = 11 + (i / 3 | 0) * 26, on = A[i] <= k, col = [2, 1, 2, 2, 1, 1, 2, 1, 2][A[i] - 1]; slot(c, x, y, 26); num(c, x, y, 26, A[i], on ? COL[col] : T.cell, on ? '#fff' : T.ink, on ? pop(t, A[i] * .36, .2) : 1); } }],
  server(s) { let k = 0, i = 0, G = ordreG(s.seed, 0), wait = false; return { on(id, d) { if (wait || d.k !== k || G.n[d.i] !== nth(G, i)) return; i++; s.add(id, 1); s.all({ w: id, i: d.i, k }); if (i === OW * OW) { wait = true; s.after(.9, () => { k++; i = 0; wait = false; G = ordreG(s.seed, k); s.all({ g: k }); }); } } }; },
  client: g => new Ordre(g),
  bot(b) { let k = 0, i = 0, G = ordreG(b.seed, 0), at = 1; const plan = () => { at = Math.max(0, b.t()) + (.45 + (2.6 - b.level * 1.7) * (1 - i / 30)) * (.5 + b.rng() * 1.1); }; return { on(_, d) { if (d.g !== undefined) { k = d.g; i = 0; G = ordreG(b.seed, k); plan(); } else if (d.w !== undefined) { i++; plan(); } }, tick(t) { if (t < at || !b.live() || i >= OW * OW) return; at = t + 1; b.send({ i: G.n.indexOf(nth(G, i)), k }); } }; },
};
class Ordre {
  constructor(g) { this.g = g; this.set(0); }
  set(k) { this.k = k; this.i = 0; this.G = ordreG(this.g.seed, k); this.by = {}; this.t = now(); this.stop = 0; }
  layout() { const A = this.g.area, lie = !!this.g.bar; this.b = fit(lie ? { x: A.x + 110, y: A.y, w: A.w - 120, h: A.h } : { x: 12, y: A.y + 78, w: A.w - 24, h: A.h - 88 }, OW, OW, 92, .35); this.o = lie ? { x: this.b.x - 66, y: A.y + A.h / 2 } : { x: A.w / 2, y: this.b.y - 46 }; }
  on(f, d) { const g = this.g; if (d.g !== undefined) { this.set(d.g); g.sfx('swish'); return; } if (d.w === undefined || d.k !== this.k) return; this.by[d.i] = { id: d.w, t: now() }; this.i++; this.wt = now(); const q = this.b.q, x = this.b.x + (d.i % OW + .5) * q, y = this.b.y + ((d.i / OW | 0) + .5) * q; g.fx.burst(x, y, SLOT[d.w], 7, 210, q * .16); if (d.w === g.id) { this.run = (this.run ?? 0) + 1; g.note(Math.min(12, this.run)); g.buzz('click'); } else { this.run = 0; g.sfx('steal', { vol: .35 }); } }
  down(p) { const { x, y } = at(this.b, p), i = y * OW + x, g = this.g; if (x < 0 || y < 0 || x >= OW || y >= OW || this.by[i] || now() < this.stop) return; if (this.G.n[i] === nth(this.G, this.i)) g.send({ i, k: this.k }); else { this.stop = now() + 700; this.no = i; g.sfx('bad', { vol: .7 }); g.buzz('twice'); g.fx.shake(6); } }
  draw(c, dt, t) {
    const { b, G, g } = this, q = b.q, n = now(); panel(c, b); G.n.forEach((v, i) => { const x = b.x + i % OW * q, y = b.y + (i / OW | 0) * q, e = this.by[i], k = born(this.t + (i % OW + (i / OW | 0)) * 25), no = n < this.stop && this.no === i; cell(c, x, y, q, v * G.x, { col: no ? COL[1] : e ? COL[SLOT[e.id]] : T.cell, ink: no ? '#fff' : e ? inkOn(SLOT[e.id]) : T.ink, k: e ? .8 + .2 * born(e.t, 220) : k, size: .42 }); });
    if (this.i < OW * OW) { sign(c, this.o.x, this.o.y, String(nth(G, this.i) * G.x), 0, born(this.wt ?? this.t, 200), 64); const lie = !!g.bar, X = this.o.x + (lie ? 0 : 74), Y = this.o.y + (lie ? 60 : 0), d = G.up ? -1 : 1; line(c, T.sub, 4, [X, Y - 10 * d], [X, Y + 10 * d]); line(c, T.sub, 4, [X - 7, Y + 3 * d], [X, Y + 10 * d], [X + 7, Y + 3 * d]); }
  }
}

/* ---------- La monnaie ---------- */
const COINS = [200, 100, 50, 20, 10, 5], euro = v => (v / 100).toFixed(2).replace('.', ',') + ' €';
export const coin = (c, x, y, r, v) => { const G = '#D9A93A', S = '#B9BEC6', K = '#B8693F'; dot(c, x, y + r * .09, r, v === 5 ? '#8C4C2B' : v === 200 ? '#8D939C' : '#A97F22'); dot(c, x, y, r, v === 200 ? S : v === 5 ? K : G); if (v >= 100) dot(c, x, y, r * .7, v === 200 ? G : S); text(c, v >= 100 ? v / 100 + '€' : String(v), x, y + r * .05, r * .82, '#2B2416', { w: 800 }); };
const monnaieQ = (r, i) => { const s = i < 3 ? 50 : i < 8 ? 10 : 5; return { w: s * (2 + r.int((i < 3 ? 500 : 780) / s - 2)) + (i < 3 ? 50 : 0) }; };
export const monnaie = {
  id: 'monnaie', name: 'La monnaie', rule: 'Fais l\'appoint, au centime près.', secs: 60,
  how: 'Un prix s\'affiche, tu paies avec des pièces. Touche-les pour les poser, touche le plateau pour en reprendre une. L\'appoint exact fait venir le client suivant.',
  art: O(8.5, 10, 7, 'Y') + O(8.5, 10, 4, 'G') + O(17, 16.500, 5.5, 'O'),
  demo: [3.6, (c, t) => { box(c, 18, 6, 64, 22, 7, T.ink); text(c, '2,70 €', 50, 18, 14, T.bg, { w: 800 }); const V = [200, 50, 20]; box(c, 8, 34, 84, 26, 7, T.panel); V.forEach((v, i) => { const k = io(t, .5 + i * .7, .85 + i * .7), X = 26 + i * 24, x = 20 + i * 30; coin(c, x, 80, 11, v); if (k > 0) coin(c, lerp(x, X, k), lerp(80, 47, k), 11, v); }); if (t > 2.5) { c.globalAlpha = k01(t, 2.5, 2.7); line(c, COL[2], 5, [40, 46], [48, 54], [64, 36]); c.globalAlpha = 1; } }],
  client: g => new Monnaie(g), bot: paced(3, 7, 2.8, { miss: .08 }),
};
class Monnaie extends Quiz {
  constructor(g) { super(g, monnaieQ, { goal: 14, wait: 380 }); }
  fresh() { this.l = []; }
  get sum() { return this.l.reduce((a, e) => a + e.v, 0); }
  place() { const b = this.box, lie = b.w > b.h * 1.15; if (lie) { const w = b.w * .46; this.aim = { x: b.x + w / 2 + 8, y: b.y + 40 }; this.tray = { x: b.x + 14, y: b.y + 84, w: w - 12, h: b.h - 96 }; this.R = Math.min((b.w - w - 40) / 6.6, (b.h - 20) / 4.8, 58); this.pos = COINS.map((_, i) => ({ x: b.x + w + (b.w - w) / 6 * (1 + 2 * (i % 3)), y: b.y + b.h * (i < 3 ? .28 : .74) })); return; } const R = this.R = Math.min((b.w - 40) / 6.8, b.h * .11, 60), y = b.y + b.h - R * 4.7 - 6; this.aim = { x: b.x + b.w / 2, y: b.y + 36 }; this.tray = { x: b.x + 16, y: b.y + 76, w: b.w - 32, h: y - b.y - 88 }; this.pos = COINS.map((_, i) => ({ x: b.x + b.w * (1 + 2 * (i % 3)) / 6, y: y + R * (i < 3 ? 1.15 : 3.45) })); }
  spotOf(i) { const T = this.tray, r = Math.min(this.R * .72, T.h * .24), n = Math.max(1, Math.floor((T.w - 12) / (r * 2.15))); const y = i / n | 0; return { x: T.x + 8 + r + i % n * r * 2.15, y: T.y + 10 + r + y * Math.min(r * 2.1, (T.h - 2 * r - 16) / Math.max(1, Math.floor((this.l.length - 1) / n))), r }; }
  down(p) {
    if (this.busy) return; const g = this.g, i = this.pos.findIndex(e => Math.hypot(e.x - p.x, e.y - p.y) < this.R * 1.12); if (i >= 0) { if (this.l.length > 23) return; const e = { v: COINS[i], t: now(), from: this.pos[i] }; this.pos[i].t = now(); this.l.push(e); const s = this.sum; g.note(6 - i, { vol: .6 }); g.sfx('tap', { rate: 1.5, vol: .5 }); g.buzz('click'); if (s === this.q.w) { chord(4, 3, .6); this.right(); } else if (s > this.q.w) { g.sfx('bad', { vol: .4 }); } return; }
    for (let j = this.l.length - 1; j >= 0; j--) { const e = this.spotOf(j); if (Math.hypot(e.x - p.x, e.y - p.y) < e.r * 1.1) { this.l.splice(j, 1); g.sfx('pick', { vol: .6 }); g.buzz('tick'); if (this.sum === this.q.w) this.right(); return; } }
  }
  paint(c, b, dt, n, k) { const s = this.sum, over = s > this.q.w, P = this.tray; sign(c, this.aim.x, this.aim.y, euro(this.q.w), 0, k, 58); box(c, P.x, P.y, P.w, P.h, 16, this.won ? COL[2] : T.panel); text(c, euro(s), P.x + P.w - 12, P.y + P.h - 15, 17, this.won ? '#fff' : over ? COL[1] : T.sub, { w: 700, al: 'right' }); this.l.forEach((e, i) => { const q = this.spotOf(i), u = ease.out(since(e.t, 190)); coin(c, lerp(e.from.x, q.x, u), lerp(e.from.y, q.y, u), lerp(this.R, q.r, u), e.v); }); this.pos.forEach((e, i) => coin(c, e.x, e.y + 4 * (1 - since(e.t, 140)), this.R * (i > 3 ? .84 : i > 1 ? .95 : 1), COINS[i])); }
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
