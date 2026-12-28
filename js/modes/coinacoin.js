// Coin à coin : une seule grille. Mes pièces se touchent par les coins, jamais par les côtés. On s'étend, on se faufile, on coupe la route des autres.
import { BlockView, Board, SHAPES } from './blocks.js';
import { T, COL, SLOT, STONE, block, text, rrect } from '../core/theme.js';
import { anyShape } from '../core/pieces.js';
import { rng, mix, clamp, ease, drawn } from '../core/util.js';
import { q as Q } from '../core/art.js';
import { box, tip, slot, along, pop, k01 } from '../core/mini.js';

const SECS = 84, LANDS = 3, PAUSE = 2.4, STAR = 4, KING = 10, sideOf = n => n < 3 ? 11 : n < 5 ? 13 : 14;
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]], TIPS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/** La grille d'un terrain. fits suit la règle des coins pour la couleur me ; avec free, la pièce se pose partout. */
export class Corner extends Board {
  constructor(n, me = 0) { super(n); this.me = me; this.free = false; this.gold = new Set(); }
  at(y, x) { return y < 0 || x < 0 || y >= this.h || x >= this.w ? -1 : this.a[y * this.w + x]; }
  /** Une case où je peux accrocher une pièce : libre, un coin à moi, aucun côté. */
  hook(i, col = this.me) { if (this.a[i]) return false; const y = i / this.w | 0, x = i % this.w; return !SIDES.some(([a, b]) => this.at(y + a, x + b) === col) && TIPS.some(([a, b]) => this.at(y + a, x + b) === col); }
  hooks(col = this.me) { const l = []; for (let i = 0; i < this.a.length; i++) if (this.hook(i, col)) l.push(i); return l; }
  /** Pourquoi une pièce ne va pas : les cases fautives. Vide : elle ne touche aucun de mes coins. */
  wrong(s, r, c, col = this.me) { const l = []; for (const [y, x] of s.cells) { const v = this.at(r + y, c + x); if (v) { l.push([r + y, c + x]); continue; } for (const [a, b] of SIDES) if (this.at(r + y + a, c + x + b) === col) l.push([r + y + a, c + x + b]); } return l; }
  allow(s, r, c, col = this.me, free = false) { if (r < 0 || c < 0 || r + s.h > this.h || c + s.w > this.w) return false; let tie = free; for (const [y, x] of s.cells) { if (this.at(r + y, c + x)) return false; if (free) continue; for (const [a, b] of SIDES) if (this.at(r + y + a, c + x + b) === col) return false; tie ||= TIPS.some(([a, b]) => this.at(r + y + a, c + x + b) === col); } return tie; }
  fits(s, r, c) { return this.allow(s, r, c, this.me, this.free); }
  can(p, col = this.me) { const s = SHAPES[p.s]; for (let r = 0; r <= this.h - s.h; r++) for (let c = 0; c <= this.w - s.w; c++) if (this.allow(s, r, c, col, !!p.x)) return true; return false; }
  preview() { return { n: 0, cells: [] }; }
  lay(s, r, c, col) { const put = this.put(s, r, c, col), gold = put.filter(i => this.gold.delete(i)); return { put, gold, n: 0, gone: [], r, c, s }; }
  count(col) { let n = 0; for (const v of this.a) if (v === col) n++; return n; }
}
/** Un terrain : rochers et étoiles posés par quarts de tour, pour que chaque départ se vaille. */
export function land(seed, no, ids, me = 0) {
  const n = sideOf(ids.length), b = new Corner(n, me), r = rng(mix(seed, 9100 + no)), m = n - 1, way = drawn(seed, 6, LANDS, 9101)[no] ?? r.int(6), k = 1 + r.int(2);
  const spots = [[k, k], [m - k, m - k], [k, m - k], [m - k, k], [k, m >> 1], [m - k, m >> 1], [m >> 1, k], [m >> 1, m - k]], seat = r.shuffle([...ids]); if (ids.length > 2 && ids.length < 5) r.shuffle(spots.splice(0, 4)).forEach(p => spots.unshift(p));
  const four = (y, x) => [[y, x], [x, m - y], [m - y, m - x], [m - x, y]].map(([a, c]) => a * n + c), near = (y, x) => spots.slice(0, ids.length > 4 ? 8 : 4).some(([a, c]) => Math.max(Math.abs(a - y), Math.abs(c - x)) < 3), h = m / 2;
  const draw = [() => r() < .06, (y, x) => Math.abs(y - x) < 1 && y > 3 && r() < .8, (y, x) => x === Math.floor(h) && y < h - 1 && y % 3 !== no % 3, (y, x) => Math.abs(y - h) < 1.6 && Math.abs(x - h) < 1.6, (y, x) => Math.max(Math.abs(y - h), Math.abs(x - h)) === Math.floor(h) - 2 && (y + x) % 3 === 0, () => false][way];
  for (let y = 0; y <= m / 2; y++) for (let x = 0; x <= m / 2; x++) if (draw(y, x) && !near(y, x)) for (const i of four(y, x)) if (!near(i / n | 0, i % n)) b.a[i] = STONE;
  seat.forEach((id, i) => { const [y, x] = spots[i]; b.a[y * n + x] = SLOT[id]; }); const mid = h | 0;
  for (let i = 0, g = 0; i < 60 && g < 1 + r.int(2) + (way === 5 ? 1 : 0); i++) { const y = r.int(mid + 1), x = r.int(mid + 1), l = four(y, x); if (l.some(j => b.a[j]) || Math.abs(y - x) < 1 && y < 3 || spots.some(([a, c]) => Math.abs(a - y) + Math.abs(c - x) < 3)) continue; l.forEach(j => b.gold.add(j)); g++; }
  return b;
}
/** Une pièce au hasard, parfois une étoilée qui se pose n'importe où. */
const make = (r, ok, rare = .1) => { const s = anyShape(r, ok), x = r() < rare ? { k: 'or', at: r.int(s.n) } : null; return x ? { s: s.i, col: 1, x } : { s: s.i, col: 1 }; };

export const coinacoin = {
  id: 'coinacoin', name: 'Coin à coin', cat: 'tete', secs: SECS, referee: true, trio: true, rule: 'Pose tes pièces sur la grille de tous. Elles ne se touchent que par les coins.',
  how: 'Tout le monde pose en même temps sur la même grille. Une nouvelle pièce doit toucher un de tes coins, et jamais un de tes côtés. Les ronds à ta couleur montrent où t\'accrocher. Un point par case, et une étoile en vaut quatre de plus. Une pièce marquée d\'une étoile se pose n\'importe où : garde-la pour ouvrir un nouveau front, ou pour couper la route d\'un autre. Trois terrains, dix points au plus grand territoire de chacun, et le dernier compte double.',
  art: Q(1.8, 1.8, 6.8, 'B', 1.6) + Q(8.6, 8.6, 6.8, 'B', 1.6) + Q(15.4, 15.4, 6.8, 'B', 1.6) + Q(15.4, 1.8, 6.8, 'R', 1.6) + Q(1.8, 15.4, 6.8, 'Y', 1.6),
  server(s) {
    let b, no = -1, end = 0, next = 0, hands, shut, slow, alone; const r = rng(mix(s.seed, 9200)), tell = id => s.to(id, { h: hands[id] });
    const start = t => {
      no++; b = land(s.seed, no, s.ids); const left = LANDS - no; end = t + (SECS - .6 - t - (left - 1) * PAUSE) / left; next = 0; hands = {}; shut = new Set(); slow = {}; alone = false; s.all({ z: no, e: +end.toFixed(2) }); const q = rng(mix(s.seed, 9300 + no)), l = [make(q, x => x.n > 2, 0), make(q, x => x.n < 4, 0), make(q, x => x.n > 3, 0)]; for (const id of s.ids) { hands[id] = l.map(p => ({ ...p })); tell(id); }
    };
    const close = t => { const n = s.ids.map(id => b.count(SLOT[id])), top = Math.max(...n), k = no === LANDS - 1 ? 2 : 1, w = s.ids.filter((id, i) => n[i] === top && s.alive().includes(id)); for (const id of w) s.add(id, KING * k); s.all({ f: w, g: KING * k }); next = t + PAUSE; };
    return {
      init: () => start(0),
      on(id, d) {
        if (!Array.isArray(d.p) || next || !hands?.[id]) return; const [i, y, x] = d.p, p = hands[id][i], col = SLOT[id]; if (!p || !Number.isInteger(y) || !Number.isInteger(x)) return; if (!b.allow(SHAPES[p.s], y, x, col, !!p.x)) return s.to(id, { no: 1 });
        const res = b.lay(SHAPES[p.s], y, x, col), g = (res.put.length + res.gold.length * STAR) * (no === LANDS - 1 ? 2 : 1); s.add(id, g); hands[id][i] = make(r); s.all({ p: [p.s, y, x, i], w: id, g }); tell(id);
      },
      tick(t) {
        if (next) { if (t >= next && no < LANDS - 1) start(t); else if (no === LANDS - 1 && t >= next - .4) s.end(0); return; } if (t >= end) return close(t); if (t < (this.at ?? 0)) return; this.at = t + .35;
        const l = s.alive(); for (const id of l) {
          if (shut.has(id)) continue; const col = SLOT[id]; if (hands[id].some(p => b.can(p, col))) { slow[id] = 0; continue; } if (!b.hooks(col).length) { shut.add(id); s.to(id, { c: 1 }); continue; } slow[id] ||= t; if (t < slow[id] + .8) continue;
          slow[id] = 0; const ok = x => b.can({ s: x.i }, col); hands[id] = [make(r, ok, 0), make(r, ok), make(r)]; tell(id); s.to(id, { r: 1 });
        }
        const open = l.filter(id => !shut.has(id)).length; if (!open) close(t); else if (open === 1 && l.length > 1 && !alone) { alone = true; if (end > t + 7) { end = t + 7; s.all({ e: +end.toFixed(2) }); } }
      },
    };
  },
  client: g => view(g),
  bot(b) {
    const col = SLOT[b.id]; let bd = null, hand = [], next = 2, want = 0, open = false;
    return {
      on(_, d) { if (d.z !== undefined) { bd = land(b.seed, d.z, b.ids, col); open = true; want = 0; next = b.t() + 1.4 + b.rng() * (2.2 - b.level); } if (d.f) open = false; if (d.h) { hand = d.h; want = 0; } if (d.no) want = 0; if (d.p && bd) bd.lay(SHAPES[d.p[0]], d.p[1], d.p[2], SLOT[d.w]); },
      tick(t) {
        if (!b.live() || !open || !bd || t < next || want && t < want + 1.2) return; let best = null, top = -1e9; const mid = (bd.w - 1) / 2, foe = b.ids.filter(i => i !== b.id).map(i => SLOT[i]), hot = new Set(foe.flatMap(k => bd.hooks(k)));
        hand.forEach((p, i) => { const s = SHAPES[p.s]; for (let r = 0; r <= bd.h - s.h; r++) for (let c = 0; c <= bd.w - s.w; c++) { if (!bd.allow(s, r, c, col, !!p.x)) continue; let v = s.n * 1.4 - (p.x ? 5 : 0) + b.rng() * 9 * (1 - b.level), y = 0; for (const [a, u] of s.cells) { const Y = r + a, X = c + u; y -= Math.max(Math.abs(Y - mid), Math.abs(X - mid)) * .12; if (bd.gold.has(Y * bd.w + X)) v += STAR; if (hot.has(Y * bd.w + X)) v += b.level * 1.1; } for (const [a, u] of s.cells) for (const [m, n] of TIPS) if (!bd.at(r + a + m, c + u + n)) y += .16; v += y; if (v > top) { top = v; best = [i, r, c]; } } });
        next = t + 3.7 - b.level * 2 + b.rng() * 1.3; if (best) { b.send({ p: best }); want = t; }
      },
    };
  },
  demo: [6.6, (c, t) => {
    const q = 15, X = 12.5, Y = 8, cell = (x, y, col, k = 1) => k > 0 && box(c, X + x * q + q / 2 - q * .46 * k, Y + y * q + q / 2 - q * .46 * k, q * .92 * k, q * .92 * k, q * .17, COL[col]); for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) slot(c, X + x * q, Y + y * q, q);
    const A = [[0, 0], [0, 1], [1, 1]], B = [[2, 2], [3, 2]], R = [[4, 3], [4, 4], [3, 4]], D = [[1, 3], [1, 4]]; for (const [x, y] of A) cell(x, y, 2); const move = (l, a, b, col, from) => { if (t < a) return; const k = t < b ? along(t, [a, ...from], [b - .15, 0, 0]) : [0, 0]; for (const [x, y] of l) cell(x + k[0], y + k[1], col, t < b ? 1 : .86 + .14 * pop(t, b, .2)); };
    cell(4, 0, 1); if (t > 4.6) cell(3, 1, 1, pop(t, 4.6)); if (t < 1.6 && t > .4) { const u = .6 + Math.sin(t * 9) * .1; box(c, X + 2.5 * q - 3 * u, Y + 2.5 * q - 3 * u, 6 * u, 6 * u, 3 * u, COL[2]); } move(B, .5, 1.8, 2, [-.5, 3.4]); move(R, 2, 3, 1, [1.5, 1]); move(D, 3.2, 4.3, 2, [2, 1.6]); if (t > .5 && t < 2) { const k = along(t, [.5, 2, 5.6], [1.65, 2.7, 2.7]); tip(c, X + k[0] * q, Y + k[1] * q, 1 - k01(t, 1.7, 1.95)); } if (t > 3.2 && t < 4.5) { const k = along(t, [3.2, 3.5, 5.6], [4.15, 1.6, 4.1]); tip(c, X + k[0] * q, Y + k[1] * q, 1 - k01(t, 4.2, 4.45)); }
  }],
};

function view(g) {
  const me = SLOT[g.id]; let b = new Corner(sideOf(g.ids.length), me), hand = [null, null, null], no = -1, from = 0, end = 0, shut = false, over = 0, kings = [], hooks = [], rest = new Map(), tell = 0;
  const own = (p, i) => p ? { ...p, col: me, born: hand[i] && hand[i].s === p.s && !!hand[i].x === !!p.x ? hand[i].born : performance.now() } : null, look = () => { hooks = g.plays ? b.hooks() : []; rest = new Map(); for (const id of g.others) for (const i of b.hooks(SLOT[id])) rest.set(i, [...(rest.get(i) ?? []), SLOT[id]]); };
  const v = new BlockView(g, { board: b, top: 30, tray: () => hand, tint: me, ask: (i, y, x) => g.send({ p: [i, y, x] }), over: draw });
  v.okay = p => !over && !shut && b.can(p); v.picked = i => { b.free = i >= 0 && !!hand[i]?.x; };
  /** Pose une pièce chez tout le monde. */
  const put = ([s, y, x, slot], w, gain) => {
    const old = hooks, res = b.lay(SHAPES[s], y, x, SLOT[w]), mine = w === g.id, p = v.mid(res.put); v.show(res, { mine }); if (mine) { if (v.wait) hand[v.wait.i] = null; else if (hand[slot]) hand[slot] = null; v.wait = null; g.gain(gain, p.x, p.y, { size: 24 + res.gold.length * 8 }); }
    for (const i of res.gold) { const q = v.at(i); g.fx.burst(q.x + v.cell / 2, q.y + v.cell / 2, 3, 12, 260, v.cell * .22); g.sfx('zap', { vol: mine ? .7 : .25 }); } look(); if (!mine && old.length) { const lost = old.filter(i => res.put.includes(i)); for (const i of lost) { const q = v.at(i); g.fx.burst(q.x + v.cell / 2, q.y + v.cell / 2, me, 5, 160, v.cell * .16); } if (lost.length > 1) g.buzz('tick'); }
    if (v.drag) { v.drag.to = null; v.aim(); }
  };
  v.on = (f, d) => {
    if (d.z !== undefined) { const was = b, now = performance.now(); no = d.z; b = v.b = land(g.seed, no, g.ids, me); if (no) was.a.forEach((col, i) => { if (col) v.dying.push({ i, col, t: now + (i % was.w + (i / was.w | 0)) * 14 }); }); v.put.fill(0); b.a.forEach((c, i) => { if (c) v.put[i] = now + (i % b.w) * 12; }); v.cancel(); v.wait = null; shut = false; over = 0; kings = []; from = Math.max(0, g.t()); hand = [null, null, null]; look(); if (no) { g.sfx('swish', { vol: .6 }); const m = middle(); g.fx.text(m.x, m.y, no === LANDS - 1 ? 'Dernier terrain' : 'Terrain ' + (no + 1), { size: 30, dur: 1.3 }); if (no === LANDS - 1) g.fx.text(m.x, m.y + 40, 'Points doublés', { size: 22, dur: 1.5, color: COL[1] }); } }
    if (d.e !== undefined) { if (d.z === undefined && end - d.e > 1) { from = Math.min(from, d.e - 7); } end = d.e; } if (d.h) hand = d.h.map(own); if (d.p) put(d.p, d.w, d.g); if (d.r) g.sfx('swish', { vol: .4 }); if (d.c) { shut = true; v.cancel(); v.wait = null; g.sfx('lose', { vol: .35 }); }
    if (d.no) { const w = v.wait; v.wait = null; g.sfx('bad', { vol: .6 }); g.buzz('twice'); if (w) g.fx.text(v.x + (w.c + 1) * v.cell, v.y + w.r * v.cell, 'Trop tard', { size: 22, color: COL[1] }); }
    if (d.f) { over = performance.now(); kings = d.f; v.cancel(); v.wait = null; const m = middle(), mine = d.f.includes(g.id); g.sfx(mine ? 'win' : 'pass', { vol: .7 }); g.buzz(mine ? 'heavy' : 'click'); if (mine) g.gain(d.g, m.x, m.y + 36, { size: 38 }); }
  };
  const middle = () => ({ x: v.x + v.cell * b.w / 2, y: v.y + v.cell * b.h / 2 }), down = v.down, up = v.up; let told = 0;
  /** Lâchée au mauvais endroit : un mot dit pourquoi, les premières fois. */
  v.up = p => { const d = v.drag; if (d?.id === p.id) { v.move(p); if (!d.to && told < 5) { const h = v.held(), r = Math.round((h.y - v.y) / v.cell), k = Math.round((h.x - v.x) / v.cell), s = SHAPES[d.pc.s]; if (r >= 0 && k >= 0 && r + s.h <= b.h && k + s.w <= b.w) { told++; const l = b.wrong(s, r, k), side = l.some(([y, x]) => b.at(y, x) === me), m = middle(); g.fx.text(m.x, v.y + v.cell * b.h + 14, !l.length ? 'Touche un de tes coins' : side ? 'Jamais par le côté' : 'Déjà pris', { size: 20, color: COL[1], dur: 1.3 }); g.sfx('bad', { vol: .4 }); } } } up.call(v, p); }; v.down = p => { if (!over && !shut && g.live()) down.call(v, p); };
  /** Le robot des photos de contrôle. */
  const drive = now => { if (now < tell || v.wait || over || shut) return; tell = now + 1500; let best = null, top = -1; hand.forEach((p, i) => { if (!p) return; const s = SHAPES[p.s]; for (let r = 0; r <= b.h - s.h; r++) for (let c = 0; c <= b.w - s.w; c++) if (b.allow(s, r, c, me, !!p.x)) { const w = s.n + g.rng(); if (w > top) { top = w; best = { i, r, c }; } } }); if (best) { v.wait = { pc: hand[best.i], ...best }; g.send({ p: [best.i, best.r, best.c] }); } };
  function star(c, x, y, r) { c.fillStyle = c.strokeStyle = COL[3]; c.lineWidth = r * .22; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 10; i++) { const z = i % 2 ? r * .48 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); } c.closePath(); c.fill(); c.stroke(); }
  function draw(c, now) {
    if (v.pilot && g.live()) drive(now); const q = v.cell, t = g.t(), d = v.drag, free = !!d?.pc.x, beat = Math.sin(now / 160), W = q * b.w, held = new Set(); if (d?.to ?? v.wait) { const to = d?.to ?? v.wait; for (const [y, x] of SHAPES[(d ?? v.wait).pc.s].cells) held.add((to.r + y) * b.w + to.c + x); }
    for (const i of b.gold) { const p = v.at(i); star(c, p.x + q / 2, p.y + q / 2 + q * .02, q * .27); }
    if (!over) { for (const [i, l] of rest) { const p = v.at(i); l.forEach((col, j) => { const a = l.length > 1 || hooks.includes(i) ? j * 6.283 / l.length + .8 : 0, z = a ? q * .27 : 0; c.globalAlpha = .5; c.fillStyle = COL[col]; c.beginPath(); c.arc(p.x + q / 2 + Math.cos(a) * z, p.y + q / 2 + Math.sin(a) * z, q * .075, 0, 7); c.fill(); }); } c.globalAlpha = 1; c.fillStyle = COL[me]; for (const i of hooks) if (!held.has(i)) { const p = v.at(i); c.beginPath(); c.arc(p.x + q / 2, p.y + q / 2, q * (d && !free ? .19 + beat * .035 : .14), 0, 7); c.fill(); } }
    if (d && !d.to) { const s = SHAPES[d.pc.s], h = v.held(), r = Math.round((h.y - v.y) / q), k = Math.round((h.x - v.x) / q); if (r >= 0 && k >= 0 && r + s.h <= b.h && k + s.w <= b.w) { c.strokeStyle = COL[1]; c.lineWidth = Math.max(2, q * .1); for (const [y, x] of b.wrong(s, r, k)) { rrect(c, v.x + x * q + 2, v.y + y * q + 2, q - 4, q - 4, q * .13); c.stroke(); } } }
    // Le bandeau : le terrain, et le temps qu'il lui reste
    const Y = v.y - 26, left = clamp((end - t) / Math.max(1, end - from), 0, 1), hot = end - t < 4 && !over && t > 0; for (let i = 0; i < LANDS; i++) { const on = i <= no; c.globalAlpha = i < no ? .35 : 1; box(c, v.x + i * 17, Y, 13, 13, 3.5, on ? T.ink : T.line); c.globalAlpha = 1; } if (no === LANDS - 1) text(c, 'x2', v.x + LANDS * 17 + 4, Y + 7, 15, COL[1], { w: 800, al: 'left' }); const bx = v.x + LANDS * 17 + (no === LANDS - 1 ? 32 : 8), bw = v.x + W - bx; box(c, bx, Y + 3, bw, 7, 3.5, T.line); if (left > .01 && !over) box(c, bx, Y + 3, Math.max(7, bw * left), 7, 3.5, hot ? COL[1] : T.ink); if (hot && g.live()) { const k = Math.ceil(end - t); if (k !== v.beep) { v.beep = k; g.sfx('tick', { vol: .5, rate: 1.3 }); } }
    if (over) { const k = clamp((now - over) / 300, 0, 1); c.globalAlpha = .72 * k; box(c, v.x - 6, v.y - 6, W + 12, q * b.h + 12, 12, T.panel); c.globalAlpha = 1; for (const id of kings) b.a.forEach((col, i) => { if (col !== SLOT[id]) return; const p = v.at(i); block(c, p.x, p.y, q, col, 1 + Math.sin(clamp((now - over - (i % b.w) * 22) / 260, 0, 1) * Math.PI) * .18); }); const m = middle(), z = ease.back(clamp((now - over - 250) / 260, 0, 1)), s = kings.includes(g.id) ? 'Le plus grand territoire' : kings.map(i => g.name(i)).join(', '); if (z > 0) { c.save(); c.translate(m.x, m.y - 14); c.scale(z, z); const size = Math.min(26, W / Math.max(8, s.length) * 1.6); c.font = `800 ${size}px Lexend, sans-serif`; const w = c.measureText(s).width + 30; box(c, -w / 2, -size * .95, w, size * 1.9, 12, T.ink); text(c, s, 0, 1, size, T.bg, { w: 800 }); c.restore(); } }
    if (shut && !over) { const h = v.hub; text(c, 'Plus aucun coin libre', h.x, h.y, v.side ? 12 : 17, T.sub, { w: 700 }); }
  }
  v.lost = look;
  return v;
}
