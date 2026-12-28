// L'express : les téléphones posés côte à côte forment une seule voie ferrée. Le train passe d'un écran au suivant,
// et chacun tourne ses rails avant qu'il arrive. La sortie rouge rapporte plus, et prend le voisin de court.
import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { p as P, l as L, o as O } from '../core/art.js';
import { box, dot, line } from '../core/mini.js';
import { aide } from './aide.js';

const LONG = 88, GAP = .62, WAIT = 14, TAU = Math.PI * 2, [DROIT, COURBE, CROIX] = [0, 1, 2];
/** Les caps : est, sud, ouest, nord. */
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const SAY = { vapeur: 'Pleine vapeur', rouille: 'Des rails rouillés', nuit: 'Il fait nuit', or: 'Le train d\'or' };
/** Trois moments sur quatre, et la fin compte double. */
const plan = seed => sac(seed, Object.keys(SAY), 3, 87).map((k, i) => ({ k, at: 16 + i * 20, to: 32 + i * 20 }));
const FIN = LONG - 24, speed = (t, m) => lerp(1.45, 2.5, clamp(t / LONG, 0, 1)) * (m === 'vapeur' ? 1.35 : 1), prep = t => lerp(8, 4.6, clamp(t / LONG, 0, 1));

/** Par où l'on ressort d'un rail quand on y entre avec le cap h ; -1 si rien n'y mène. */
const through = (k, r, h) => { const a = (h + 2) % 4; if (k === CROIX) return h; if (k === DROIT) return r % 2 === h % 2 ? h : -1; return a === r % 4 ? (r + 1) % 4 : a === (r + 1) % 4 ? r % 4 : -1; };
const need = (h, d) => { if (h === d) return h % 2; const a = (h + 2) % 4; return (a + 1) % 4 === d ? a : d; };
function walk(r, C, R, e, x, lo, hi) {
  let X = 0, Y = e, h = 0; const seen = new Set([Y * C]), l = []; for (;;) {
    if (X === C - 1 && Y === x && l.length + 1 >= lo) { l.push([Y * C + X, h, 0]); return l; } if (l.length >= hi) return null; const o = []; for (let d = 0; d < 4; d++) { const a = X + DX[d], b = Y + DY[d]; if (a >= 0 && b >= 0 && a < C && b < R && !seen.has(b * C + a)) o.push(d); } if (!o.length) return null;
    const d = r.pick(o); l.push([Y * C + X, h, d]); X += DX[d]; Y += DY[d]; h = d; seen.add(Y * C + X);
  }
}
/** Un aiguillage à résoudre : e les entrées possibles, x les deux sorties. Un chemin existe toujours, de chaque entrée et vers chaque sortie. */
export function board(seed, C, R, e, x, rust) {
  const r = rng(seed), row = k => Math.floor((k + .5) / 3 * R), lo = C + 1, hi = Math.min(14, Math.floor(C * R * .62)); let k, m, g, b;
  for (let n = 0; n < 400; n++) { k = Array(C * R).fill(-1); const lay = (a, z) => { for (let i = 0; i < 160; i++) { const w = walk(r, C, R, row(a), row(z), lo, hi); if (w && w.every(([q, h, d]) => k[q] < 0 || k[q] === (h === d ? DROIT : COURBE))) { for (const [q, h, d] of w) k[q] = h === d ? DROIT : COURBE; return w; } } return null; }; m = lay(e[0], x[0]); g = m && lay(e[0], x[1]); b = g && (e.length > 1 ? lay(e[1], x[0]) : []); if (b) break; }
  const cells = k.map(q => ({ k: q < 0 ? r() < .14 ? CROIX : r() < .4 ? DROIT : COURBE : q, r: r.int(4), a: 0 })), on = l => new Set((l ?? []).map(q => q[0])), G = on(g), B = on(b); if (rust && m) for (const [q, h, d] of r.shuffle(m.filter(q => !G.has(q[0]) && !B.has(q[0]))).slice(0, 3)) Object.assign(cells[q], { r: need(h, d), rust: true });
  const free = r.shuffle(cells.map((_, i) => i)), gold = [...r.shuffle([...on(m)]).slice(0, 1), ...r.shuffle([...G]).slice(0, 1), ...free.slice(0, 2)]; for (const q of new Set(gold)) cells[q].coin = true; for (const q of cells) q.a = q.r; return { C, R, cells, row, way: m };
}

/** Un rail dans une case de côté 1, centrée. hot : la voie est branchée. */
function track(c, k, hot) {
  const bed = hot ?? T.cell, tie = T.dark ? '#6A7280' : '#A9B0BC', rail = T.dark ? '#D5DAE2' : '#3A3F49'; const lane = f => { if (k === COURBE) f(0); else { f(1); if (k === CROIX) f(2); } };
  lane(m => { if (!m) { const arc = (r, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(.5, .5, r, Math.PI, Math.PI * 1.5); c.stroke(); }; c.lineCap = 'butt'; arc(.5, .46, bed); for (let i = 0; i < 4; i++) { const a = Math.PI + (i + .5) / 4 * Math.PI / 2; line(c, tie, .07, [.5 + Math.cos(a) * .33, .5 + Math.sin(a) * .33], [.5 + Math.cos(a) * .67, .5 + Math.sin(a) * .67]); } c.lineCap = 'butt'; arc(.39, .05, rail); arc(.61, .05, rail); return; } c.save(); if (m === 2) c.rotate(Math.PI / 2); c.fillStyle = bed; c.fillRect(-.5, -.23, 1, .46); for (let i = 0; i < 4; i++) { const x = -.375 + i * .25; line(c, tie, .07, [x, -.17], [x, .17]); } c.fillStyle = rail; c.fillRect(-.5, -.135, 1, .05); c.fillRect(-.5, .085, 1, .05); c.restore(); });
}
/** La courbe est dessinée du sud vers l'est : on la tourne selon ses deux côtés. */
const turned = (k, a) => k === COURBE ? a * Math.PI / 2 : a * Math.PI / 2;
/** La locomotive (i = 0) ou un wagon, cap vers la droite, dans une case de côté 1. */
function car(c, i, gold, t) {
  const body = gold ? COL[3] : i ? COL[[7, 5, 4, 6, 1, 2][(i - 1) % 6]] : T.dark ? '#EDEFF3' : '#16181D'; c.fillStyle = 'rgba(0,0,0,.18)'; rrect(c, -.29, -.15, .58, .36, .08); c.fill(); if (i) { c.fillStyle = body; rrect(c, -.27, -.17, .54, .34, .07); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; rrect(c, -.2, -.1, .4, .2, .04); c.fill(); return; }
  c.fillStyle = body; rrect(c, -.28, -.18, .3, .36, .06); c.fill(); rrect(c, -.1, -.13, .43, .26, .12); c.fill(); c.fillStyle = COL[1]; rrect(c, -.24, -.12, .2, .24, .04); c.fill(); dot(c, .17, 0, .065, gold ? '#fff' : COL[3]); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(.31, -.14); c.lineTo(.42, 0); c.lineTo(.31, .14); c.closePath(); c.fill();
}

export const express = {
  id: 'express', name: 'L\'express', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true,
  rule: 'Téléphones côte à côte : tourne tes rails avant que le train passe chez toi.',
  how: 'Posez les téléphones en ligne, dans l\'ordre affiché : le train sort d\'un écran et entre dans le suivant. Touche un rail pour le faire tourner, et relie la flèche d\'arrivée à une sortie. Le train qui passe rapporte trois points, un par wagon et deux par pièce ; il gagne un wagon à chaque écran, et prend le tunnel si le voisin est déjà occupé. La sortie rouge ajoute trois points et fait entrer le train là où ton voisin ne l\'attendait pas. Un déraillement coûte quatre points. Trois surprises par partie, et la fin compte double.',
  art: P('M4 6H12V4.500H18V14H4Z', 'R') + P('M13.500 6.500H16.500V9.500H13.500Z', 'W') + P('M5.500 3H8.500V6H5.500Z', 'K') + O(7, 16, 2.4, 'K') + O(14.800, 16, 2.4, 'K') + L('M1.500 20.500H22.500', 'B', 2.2),
  demo: [6, (c, t) => {
    const u = t / 6 * 9.4 - 1, S = 22, cell = [[0, 0, 0], [1, 0, 0], [2, 0, 1], [2, 1, 0]]; for (const x of [2, 51.5]) box(c, x, 12, 46.5, 70, 6, T.panel); const pts = [[4, 32], [26, 32], [36, 32], [44, 40], [44, 50], [52, 58], [62, 58], [74, 58], [84, 50], [84, 40], [92, 32], [104, 32]], at = s => { const i = clamp(Math.floor(s), 0, pts.length - 2), f = s - i, a = pts[i], b = pts[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), Math.atan2(b[1] - a[1], b[0] - a[0])]; };
    const way = [[-2, 32], [30, 32], [40, 40], [40, 50], [50, 58], [70, 58], [80, 50], [80, 40], [90, 32], [102, 32]]; for (const [w, col] of [[9, T.cell], [5, T.dark ? '#D5DAE2' : '#3A3F49'], [3, T.cell]]) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); way.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); } const on = s => { let d = 0, D = s * 15 - 6; for (let i = 1; i < way.length; i++) { const [a, b] = way[i - 1], [x, y] = way[i], l = Math.hypot(x - a, y - b); if (D <= d + l || i === way.length - 1) { const f = (D - d) / l; return [lerp(a, x, f), lerp(b, y, f), Math.atan2(y - b, x - a)]; } d += l; } };
    const spin = clamp((t - .5) / .25, 0, 1); c.save(); c.translate(68, 32); c.rotate(spin * Math.PI / 2); c.scale(17, 17); track(c, COURBE); c.restore(); for (let i = 2; i >= 0; i--) { const [x, y, a] = on(u - i * .78); c.save(); c.translate(x, y); c.rotate(a); c.scale(19, 19); car(c, i, false, t); c.restore(); } c.fillStyle = T.bg; c.fillRect(48.5, 10, 3, 74); block(c, 20, 86, 10, 2); block(c, 70, 86, 10, 1); }],
  server(s) {
    const M = plan(s.seed), tr = [], B = {}, occ = {}, ok = new Set(), P0 = s.now(); let t0 = 0, over = false; const ring = [...s.ids], live = () => ring.filter(i => s.alive().includes(i)), step = (id, d) => { const l = live(), j = l.indexOf(id); if (j >= 0) return l[(j + d + l.length) % l.length]; let k = ring.indexOf(id); for (let i = 0; i < ring.length; i++) { k = (k + d + ring.length) % ring.length; if (l.includes(ring[k])) return ring[k]; } return id; };
    const T_ = () => (s.now() - t0) / 1000, mom = (t = T_()) => M.find(m => t >= m.at && t < m.to)?.k, x2 = () => T_() >= FIN ? 2 : 1;
    const fresh = (id, e) => { const k = (B[id]?.k ?? -1) + 1, r = rng(mix(s.seed, 9800 + ring.indexOf(id) * 64 + k)); B[id] = { k, x: r.shuffle([0, 1, 2]).slice(0, 2), at: s.now(), e }; return B[id]; }, tell = id => { const b = B[id]; b.e ??= [...B[step(id, -1)].x]; s.all({ b: id, k: b.k, e: b.e, x: b.x, r: mom() === 'rouille' ? 1 : 0 }); };
    /** Le voisin est pris : le train file par le tunnel chez celui qui attend depuis le plus longtemps. */
    const enter = (j, id, g) => { const o = tr[j]; if (occ[id] !== undefined && occ[id] !== j) { const l = live().filter(i => occ[i] === undefined && i !== o.id).sort((a, b) => B[a].at - B[b].at); if (l.length) { id = l[0]; g = B[id].e[0]; } } Object.assign(o, { id, g, busy: false }); if (occ[id] !== undefined && occ[id] !== j) { o.wait = true; return; } o.wait = false; occ[id] = j; const t = T_(), at = Math.round(Math.max(s.now() + (B[id].e.length > 1 && g !== B[id].e[0] ? 2800 : 500), B[id].at + prep(t) * 1000)); o.at = at; o.busy = true; o.gold = mom() === 'or'; o.v = Math.round(speed(t, mom()) * 100) / 100; s.all({ go: j, id, at, g, w: o.w, v: o.v, o: o.gold ? 1 : 0 }); };
    const clear = id => { if (over || !live().includes(id)) return; delete occ[id]; const q = tr.findIndex(o => o.wait && o.id === id); fresh(id, q >= 0 ? [tr[q].g] : undefined); tell(id); if (q >= 0) enter(q, id, tr[q].g); };
    const pass = (j, id, g) => { tr[j].busy = false; enter(j, step(id, 1), g); };
    const start = () => { t0 = s.now(); s.all({ t0 }); for (const id of live()) fresh(id); for (const id of live()) tell(id); const l = live(), n = l.length, m = n < 3 ? 1 : n < 5 ? 2 : 3; for (let j = 0; j < m; j++) { tr.push({ w: 2 }); const id = l[Math.floor(j * n / m)]; enter(j, id, B[id].e[0]); } };
    const crash = (j, id, fine) => { const o = tr[j]; o.busy = false; o.w = 1; if (fine) s.add(id, -Math.min(s.score[id] ?? 0, 4 * x2())); s.all({ x: id, j }); s.after(1.6, () => clear(id)); s.after(1.2, () => { if (!over) enter(j, step(id, 1), B[id].x[0]); }); };
    return {
      on(id, d) {
        if (d.ok) return void ok.add(id); const o = tr[d.j]; if (over || !o || !o.busy || o.id !== id || s.now() < o.at) return; if (d.x) return crash(d.j, id, true); if (![0, 1].includes(d.p)) return;
        const c = clamp(d.c | 0, 0, 4), pts = (3 + o.w + c * 2 + (d.p ? 3 : 0)) * x2() * (o.gold ? 2 : 1); s.add(id, pts); const w = o.w; o.w = Math.min(6, w + 1); s.all({ p: id, j: d.j, n: pts, red: d.p }); s.after((w + 1) * GAP / o.v + .15, () => clear(id)); pass(d.j, id, B[id].x[d.p]);
      },
      lost(id) { for (const [j, o] of tr.entries()) if (o.id === id) { o.busy = o.wait = false; o.w = 1; s.after(.6, () => !over && enter(j, step(id, 1), 1)); } delete occ[id]; },
      tick() { if (over) return; if (!t0) { if (s.t() > .3 && live().every(i => ok.has(i)) || s.t() > WAIT) start(); return; } if (T_() > LONG || live().length < 2 && s.ids.length > 1) { over = true; s.all({ end: 1 }); return s.end(1.2); } for (const [j, o] of tr.entries()) if (o.busy && s.now() > o.at + 45000 / o.v) crash(j, o.id, false); },
    };
  },
  client: g => new Rails(g),
  bot(b) {
    let said = false, job = null; const L = b.level; return {
      on(_, d) { if (d.go !== undefined && d.id === b.id) { const n = 5 + Math.floor(b.rng() * 6), fail = b.rng() < lerp(.3, .05, L) * (d.v > 2.4 ? 1.5 : 1); job = { j: d.go, at: d.at + (fail ? 1 + b.rng() * 4 : n) / d.v * 1000, x: fail, c: b.rng() < lerp(.25, .8, L) ? 1 + (b.rng() < L * .5) : 0, p: b.rng() < lerp(.15, .5, L) ? 1 : 0 }; } if (d.end) job = null; },
      tick(t) { if (!said) { said = true; b.send({ ok: 1 }); } if (job && b.now() > job.at) { const { j, x, c, p } = job; job = null; b.send(x ? { j, x: 1 } : { j, p, c }); } },
    };
  },
};

class Rails {
  constructor(g) { this.g = g; this.M = plan(g.seed); this.where = {}; this.t0 = 0; this.puffs = []; this.big = null; }
  get grid() { const A = this.g.area, land = A.w > A.h * 1.05; return land ? [6, 3] : [4, 6]; }
  get F() { const A = this.g.area, [C, R] = this.grid, top = 54, S = Math.min((A.w - 44) / C, (A.h - top - 10) / R, 128); return { S, C, R, x: A.x + (A.w - S * C) / 2, y: A.y + top + (A.h - top - 6 - S * R) / 2 }; }
  time() { return this.t0 ? (this.g.now() - this.t0) / 1000 : -1; }
  mom() { const t = this.time(); return this.M.find(m => t >= m.at && t < m.to); }
  layout() { if (this.spec && this.B && (this.B.C !== this.grid[0])) { this.build(); if (this.tr && !this.tr.out) Object.assign(this.tr, { l: [], u: 1 }); } }
  build() { const s = this.spec, [C, R] = this.grid; this.B = board(mix(this.g.seed, 9870 + this.g.ids.indexOf(this.g.id) * 64 + s.k), C, R, s.e, s.x, s.r); this.born = performance.now(); this.route(); }
  /** La voie branchée depuis l'entrée. */
  route() { const { C, R, cells, row } = this.B, l = new Set(); let X = 0, Y = row(this.e), h = 0, out = -1; for (let i = 0; i < 40; i++) { if (X >= C) { out = this.spec.x.findIndex(k => row(k) === Y); break; } if (X < 0 || Y < 0 || Y >= R) break; const q = cells[Y * C + X], d = through(q.k, q.r, h); if (d < 0) break; l.add(Y * C + X); h = d; X += DX[d]; Y += DY[d]; } this.lit = l; const was = this.exit; this.exit = out; return out >= 0 && was !== out; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, n = performance.now();
    if (d.t0) { this.t0 = d.t0; g.sfx('go'); this.where = {}; }
    if (d.b !== undefined && d.b === g.id) { this.spec = d; this.e = d.e[0]; this.exit = -1; this.build(); this.tr = null; }
    if (d.go !== undefined) { this.where[d.go] = { id: d.id, at: d.at, w: d.w, o: d.o, v: d.v }; if (d.id === g.id && this.B) { if (d.g !== this.e) { this.e = d.g; this.route(); this.big = ['Par l\'autre entrée', n, 1]; g.sfx('warn'); g.buzz('twice'); } this.tr = { j: d.go, at: d.at, w: d.w, v: d.v, o: d.o, l: [], u: 1, c: 0 }; } }
    if (d.x !== undefined) { this.where[d.j] = { id: d.x, x: n }; if (d.x !== g.id) g.sfx('boom', { vol: .3 }); }
    if (d.p !== undefined && d.p === g.id) { const F = this.F; g.gain?.(d.n, F.x + F.S * F.C - 30, F.y + F.S * F.R / 2, { size: 34 }); if (d.n >= 14) chord(4, 5, .8); }
    if (d.end) { this.over = true; g.sfx('done'); }
  }
  down(p) {
    const g = this.g; if (!this.t0) { if (g.t() > -.2 && !this.ok) { this.ok = true; g.send({ ok: 1 }); g.sfx('place'); g.buzz('click'); } return; } if (!g.live() || !g.plays || !this.B || this.over) return; const F = this.F, X = Math.floor((p.x - F.x) / F.S), Y = Math.floor((p.y - F.y) / F.S); if (X < 0 || Y < 0 || X >= F.C || Y >= F.R) return; this.used = true; this.spin(Y * F.C + X);
  }
  spin(i) { const g = this.g, q = this.B.cells[i]; if (q.rust || this.under(i)) { q.no = performance.now(); g.sfx('bad', { vol: .4 }); return; } q.r = (q.r + 1) % 4; q.t = performance.now(); g.sfx('tap', { rate: .9 + q.r * .06 }); g.buzz('tick'); if (this.route()) { g.sfx('done', { vol: .6 }); g.buzz('click'); } }
  /** Une case où roule encore le train. */
  under(i) { const o = this.tr; if (!o?.l.length) return false; const D = o.l.length - 1 + o.u; return o.l.some(([q], j) => q === i && j + 1 > D - o.w * GAP - .3); }
  up() { } move() { } cancel() { }
  pos(o, D) { const F = this.F, S = F.S, row = this.B.row, i = Math.floor(D), n = o.l.length; if (i < 0) return [F.x + D * S, F.y + (row(this.e) + .5) * S, 0]; if (i >= n) { const [q] = o.l[n - 1] ?? [0]; return [F.x + (F.C + D - n) * S, F.y + (Math.floor(q / F.C) + .5) * S, 0]; } const [q, h, d] = o.l[i], f = D - i, X = F.x + (q % F.C + .5) * S, Y = F.y + (Math.floor(q / F.C) + .5) * S; if (h === d) return [X + DX[h] * (f - .5) * S, Y + DY[h] * (f - .5) * S, h * Math.PI / 2]; const a = f * Math.PI / 2, cx = X + (DX[d] - DX[h]) * S / 2, cy = Y + (DY[d] - DY[h]) * S / 2; return [cx + (-DX[d] * Math.cos(a) + DX[h] * Math.sin(a)) * S / 2, cy + (-DY[d] * Math.cos(a) + DY[h] * Math.sin(a)) * S / 2, Math.atan2(DY[d] * Math.sin(a) + DY[h] * Math.cos(a), DX[d] * Math.sin(a) + DX[h] * Math.cos(a))]; }
  run(dt) {
    const o = this.tr, g = this.g, F = this.F; if (!o || o.x || this.over || g.now() < o.at) return; if (!o.l.length && !o.in) { o.in = true; g.sfx('flag', { vol: .8 }); g.buzz('heavy'); } o.u += o.v * dt; o.ch = (o.ch ?? 0) + o.v * dt; if (o.ch > .5) { o.ch = 0; g.sfx('tick', { vol: .35, rate: .7 }); const [x, y] = this.pos(o, o.l.length - 1 + o.u); if (o.l.length) this.puffs.push({ x, y, t: performance.now() }); } if (o.u < 1 || o.out) return;
    const last = o.l.at(-1), { C, R, cells, row } = this.B, h = last ? last[2] : 0, X = last ? last[0] % C + DX[h] : 0, Y = last ? Math.floor(last[0] / C) + DY[h] : row(this.e), fail = () => { o.x = performance.now(); o.u = 1; if (g.plays) g.send({ j: o.j, x: 1 }); g.sfx('boom'); g.buzz('fall'); g.fx.shake(13); const [x, y] = this.pos(o, Math.max(0, o.l.length - .01)); g.fx.burst(x, y, 7, 20, 340, 9); };
    if (X >= C) { const k = this.spec.x.findIndex(q => row(q) === Y); if (k < 0) return fail(); o.out = true; if (g.plays) g.send({ j: o.j, p: k, c: o.c }); g.sfx(k ? 'steal' : 'pass', { vol: .8 }); g.buzz('click'); return; } if (X < 0 || Y < 0 || Y >= R) return fail(); const q = cells[Y * C + X], d = through(q.k, q.r, h); if (d < 0) return fail(); o.l.push([Y * C + X, h, d]); o.u -= 1; if (q.coin) { q.coin = false; o.c++; g.sfx('pick', { rate: 1 + o.c * .12 }); g.buzz('tick'); const [x, y] = [F.x + (X + .5) * F.S, F.y + (Y + .5) * F.S]; g.fx.burst(x, y, 3, 8, 220, 6); }
  }
  /** Celui qui joue tout seul, pour les photos et les contrôles. */
  auto() { const n = performance.now(); if (!this.t0) return this.down({ x: 0, y: 0 }); if (!this.B?.way || n < (this.pn ?? 0) || this.exit >= 0) return; this.pn = n + 210; const bad = this.B.way.find(([q, h, d]) => through(this.B.cells[q].k, this.B.cells[q].r, h) !== d && !this.under(q)); if (bad) this.spin(bad[0]); }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(); if (this.pilot && g.live()) this.auto(); if (!this.t0) return this.lineup(c, A, t); this.run(Math.min(.05, dt)); const T1 = this.time(), m = this.mom(); g.side = T1 >= FIN ? 'Compte double' : ''; this.strip(c, A, now); if (!this.B) return;
    const F = this.F, S = F.S, B = this.B, o = this.tr, night = m?.k === 'nuit', my = SLOT[g.id], hot = T.dark ? '#4A5568' : '#C9D3E6';
    c.save(); rrect(c, F.x - 20, F.y - 4, S * F.C + 40, S * F.R + 8, 16); c.fillStyle = T.panel; c.fill(); c.clip();
    const end = [...this.lit].at(-1) ?? -1, near = i => !night || this.lit.has(i) || Math.abs(i % F.C - end % F.C) + Math.abs(Math.floor(i / F.C) - Math.floor(end / F.C)) < 2 || now - (B.cells[i].t ?? 0) < 1500 || i % F.C === 0 && Math.floor(i / F.C) === B.row(this.e);
    B.cells.forEach((q, i) => { const X = i % F.C, Y = Math.floor(i / F.C), z = ease.back(clamp((now - this.born - (X + Y) * 28) / 240, 0, 1)); if (z < .03) return; const go = q.r + (q.t ? -(1 - ease.out(clamp((now - q.t) / 130, 0, 1))) : 0), shake = q.no ? Math.sin((now - q.no) / 18) * 3 * clamp(1 - (now - q.no) / 260, 0, 1) : 0; c.save(); c.translate(F.x + (X + .5) * S + shake, F.y + (Y + .5) * S); c.scale(S * z, S * z); box(c, -.47, -.47, .94, .94, .13, q.rust ? T.dark ? '#4A3A30' : '#E6D3C4' : T.dark ? '#242932' : '#EEF0F4'); if (near(i)) { c.save(); rrect(c, -.5, -.5, 1, 1, 0); c.clip(); c.rotate(turned(q.k, go)); track(c, q.k, this.lit.has(i) ? hot : undefined); c.restore(); if (q.coin) { dot(c, 0, 0, .15, '#B98A1E'); dot(c, 0, -.015, .13, COL[3]); } if (q.rust) for (const [a, b] of [[-.38, -.38], [.38, -.38], [-.38, .38], [.38, .38]]) dot(c, a, b, .035, '#8A5A34'); } else text(c, '?', 0, .02, .4, T.sub, { w: 800 }); c.restore(); });
    this.puffs = this.puffs.filter(p => now - p.t < 900); for (const p of this.puffs) { const u = (now - p.t) / 900; c.globalAlpha = (1 - u) * .45; dot(c, p.x, p.y - u * 26, S * (.09 + u * .13), T.dark ? '#AEB5C0' : '#868C96'); } c.globalAlpha = 1;
    if (o && (o.l.length || o.x)) for (let i = o.w; i >= 0; i--) { const D = o.l.length - 1 + o.u - .32 - i * GAP, [x, y, a] = this.pos(o, D), u = o.x ? clamp((now - o.x) / 700, 0, 1) : 0, w = (i % 2 ? 1 : -1); c.save(); c.translate(x + u * w * S * .35, y - Math.sin(u * Math.PI) * S * .3); c.rotate(a + u * w * 1.3); c.scale(S * .96, S * .96); c.globalAlpha = 1 - clamp((u - .75) * 4, 0, 1); car(c, i, o.o, t); c.restore(); } c.restore(); c.globalAlpha = 1;
    // les portes : l'arrivée à gauche, les deux sorties à droite
    const arrow = (x, y, col, k = 1) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - 8 * k, y - 11 * k); c.lineTo(x + 8 * k, y); c.lineTo(x - 8 * k, y + 11 * k); c.closePath(); c.fill(); }, y = k => F.y + (B.row(k) + .5) * S, beat = 1 + Math.sin(now / 130) * .12; for (const [i, k] of this.spec.x.entries()) arrow(F.x + S * F.C + 9, y(k), i ? COL[1] : T.dark ? '#A9C46C' : '#8DB52B', this.exit === i ? 1.25 * beat : 1); if (this.spec.e.length > 1 && !o) arrow(F.x - 10, y(this.spec.e[1]), T.line); arrow(F.x - 10, y(this.e), COL[my], o && !o.l.length ? beat * 1.15 : 1);
    if (o && !o.l.length && !o.x) { const s = Math.ceil((o.at - g.now()) / 1000); if (s !== this.sec) { this.sec = s; if (s > 0 && s < 4 && g.live()) { g.sfx('tick', { vol: .7, rate: s < 2 ? 1.5 : 1.1 }); g.buzz('tick'); } } if (s > 0) { const X = F.x + 22, Y = y(this.e) - S * .5 - 2; box(c, X - 24, Y - 15, 48, 32, 10, s < 4 ? COL[1] : T.ink); text(c, String(s), X, Y + 2, 19, s < 4 ? '#fff' : T.bg, { w: 800 }); } }
    if (!this.used && g.plays && T1 < 9) aide(c, 'Touche pour tourner', A.x + A.w / 2, Math.min(A.y + A.h - 18, F.y + S * F.R + 32));
    this.shout(c, F, T1, now);
  }
  shout(c, F, t, now) {
    const l = [...this.M.map(m => [SAY[m.k], m.at]), ['Compte double', FIN]].find(([, a]) => t >= a && t < a + 1.5), k = l ? l[1] : null; if (l && this.told !== k) { this.told = k; this.big = [l[0], now, 0]; this.g.sfx('flag', { vol: .7 }); } const b = this.big; if (!b) return; const v = (now - b[1]) / 1000, z = ease.back(clamp(v / .2, 0, 1)) * (1 - clamp((v - 1.7) / .15, 0, 1)); if (v > 1.9) { this.big = null; return; } if (z < .02) return; c.save(); c.translate(F.x + F.S * F.C / 2, this.g.area.y + 27); c.scale(z, z); c.font = '800 21px Lexend, sans-serif'; const w = c.measureText(b[0]).width + 36; box(c, -w / 2, -22, w, 44, 14, b[2] ? COL[1] : T.ink); text(c, b[0], 0, 2, 21, b[2] ? '#fff' : T.bg, { w: 800 }); c.restore();
  }
  /** La ligne entière, avec les trains là où ils sont. */
  strip(c, A, now) {
    const g = this.g, l = g.ids.filter(i => !g.outs.includes(i)), n = l.length, w = Math.min(64, (A.w - 40) / n), x = i => A.x + A.w / 2 + (i - (n - 1) / 2) * w, y = A.y + 33; line(c, T.cell, 6, [x(0) - w * .4, y], [x(n - 1) + w * .4, y]); l.forEach((id, i) => { const z = id === g.id ? 24 : 18; if (id === g.id) box(c, x(i) - 17, y - 17, 34, 34, 10, T.ink); block(c, x(i) - z / 2, y - z / 2, z, SLOT[id]); });
    for (const o of Object.values(this.where)) { const i = l.indexOf(o.id); if (i < 0) continue; const u = o.x ? .5 : clamp((g.now() - o.at) / 1000 * o.v / 8, 0, 1), k = x(i) + (u - .5) * w; if (o.x && now - o.x > 1200) continue; c.save(); c.translate(k, y - 20); c.scale(24, 24); if (o.x) c.rotate(now / 90); car(c, 0, o.o, 0); c.restore(); }
  }
  /** Avant le départ : qui se met où. */
  lineup(c, A, t) {
    const g = this.g, l = g.ids, n = l.length, i = l.indexOf(g.id), w = Math.min(66, (A.w - 30) / n), h = w * 1.7, y = A.y + A.h * .42, x = j => A.x + A.w / 2 + (j - (n - 1) / 2) * w, now = performance.now(); text(c, 'Téléphones côte à côte', A.x + A.w / 2, A.y + A.h * .13, 25, T.ink, { w: 800, max: A.w - 30 }); text(c, 'Dans cet ordre, le long de la table', A.x + A.w / 2, A.y + A.h * .13 + 30, 16, T.sub, { w: 600, max: A.w - 30 }); line(c, T.line, 7, [x(0) - w * .7, y], [x(n - 1) + w * .7, y]);
    l.forEach((id, j) => { const me = id === g.id, k = me ? 1.12 + Math.sin(now / 220) * .03 : 1, W = (w - 8) * k, H = h * k; box(c, x(j) - W / 2, y - H / 2, W, H, 10, me ? COL[SLOT[id]] : T.panel); if (!me) block(c, x(j) - W * .28, y - W * .28, W * .56, SLOT[id]); else text(c, String(j + 1), x(j), y + 2, W * .62, SLOT[id] === 3 || SLOT[id] === 4 ? '#16181D' : '#fff', { w: 800 }); }); const u = (now / 1600) % 1, X = lerp(x(0) - w * .9, x(n - 1) + w * .9, u); c.save(); c.translate(X, y - h * .5 - 24); c.scale(38, 38); car(c, 0, false, 0); c.restore();
    const bw = Math.min(240, A.w - 60), by = A.y + A.h * .74; box(c, A.x + A.w / 2 - bw / 2, by, bw, 56, 16, this.ok ? T.cell : T.ink); text(c, this.ok ? 'On attend les autres' : 'C\'est posé', A.x + A.w / 2, by + 30, this.ok ? 18 : 21, this.ok ? T.sub : T.bg, { w: 800 });
  }
}
