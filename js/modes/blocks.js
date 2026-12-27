import { T, COL, block, rrect, text, heart, BOMB } from '../core/theme.js';
import { Board, BlockSim, SHAPES, bestMove, hand, piece } from '../core/pieces.js';
import { ease, clamp, inRect, lerp, rng, mix, drawn } from '../core/util.js';
import { chord } from '../core/audio.js';

/* ---------- Les blocs rares ----------
 * Une case d'une pièce porte un signe. Il agit quand sa ligne disparaît : étoile, points doublés ; bombe, tout saute autour ; éclair, des pierres chez un autre ; œil, la grille cachée se montre ; flocon, les mèches s'arrêtent ; cœur, une vie. */
export function rune(c, k, x, y, q, z = 1, a = 1) {
  if (z <= 0 || a <= 0) return; block(c, x, y, q, BOMB, z, a); c.save(); c.globalAlpha *= a; c.translate(x + q / 2, y + q / 2); c.scale(q * z / 24, q * z / 24); c.lineCap = c.lineJoin = 'round';
  if (k === 'or') { c.fillStyle = COL[3]; c.strokeStyle = COL[3]; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.4 : 7.4, b = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(b) * r, Math.sin(b) * r + .6); } c.closePath(); c.fill(); c.stroke(); }
  else if (k === 'feu') { c.fillStyle = COL[1]; c.beginPath(); c.arc(-.8, 1.6, 6, 0, 7); c.fill(); c.strokeStyle = COL[7]; c.lineWidth = 2.2; c.beginPath(); c.moveTo(3.2, -2.8); c.quadraticCurveTo(4.6, -6.6, 7.4, -5.8); c.stroke(); }
  else if (k === 'choc') { c.fillStyle = COL[5]; c.strokeStyle = COL[5]; c.lineWidth = 1.4; c.beginPath(); for (const [u, v] of [[2.4, -8], [-5.4, 1.4], [-.4, 1.4], [-2.4, 8], [5.4, -1.6], [.4, -1.6]]) c.lineTo(u, v); c.closePath(); c.fill(); c.stroke(); }
  else if (k === 'gel') { c.strokeStyle = COL[5]; c.lineWidth = 2.1; for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, -7.6); c.lineTo(0, 7.6); for (const u of [-1, 1]) { c.moveTo(-2.4, u * 7); c.lineTo(0, u * 4.6); c.lineTo(2.4, u * 7); } c.stroke(); } }
  else if (k === 'vie') { c.fillStyle = COL[1]; heart(c, 0, .5, 7.2); }
  else { c.strokeStyle = COL[3]; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(0, -9, 8, 0); c.quadraticCurveTo(0, 9, -8, 0); c.stroke(); c.fillStyle = COL[3]; c.beginPath(); c.arc(0, 0, 2.7, 0, 7); c.fill(); }
  c.restore();
}
/** Les dessins de départ, une ligne par octet. */
const START = '003C424242423C00 00667E7E3C180000 AA5500000000AA55 C3810000000081C3 80C06030180C0603 8142241818244281 2424240000242424 00242400423C0000 10387C1010100000 0000000000DBB66D 0000000010387CFE E7810000000081E7 0F010100008080F0 1824428142241800 005A005A005A005A 3C4299A1A199423C 0000183C3C180000 6666000000006666'.split(' ');
/** Les pioches d'une manche : trois fois sur sept la pioche ordinaire, sinon une famille de formes. */
const bar = s => s.w === 1 || s.h === 1, FAMILY = [null, ['Rien que des barres', bar], null, ['Rien que des petites', s => s.n <= 3], ['Rien que des coudes', s => s.n < s.w * s.h], null, ['Rien que du lourd', s => s.n >= 4]];
export const linesOf = (b, cells) => { const on = new Set(cells), rows = [], cols = []; for (let y = 0; y < b.h; y++) { let f = true; for (let x = 0; x < b.w && f; x++) f = on.has(y * b.w + x); if (f) rows.push(y); } for (let x = 0; x < b.w; x++) { let f = true; for (let y = 0; y < b.h && f; y++) f = on.has(y * b.w + x); if (f) cols.push(x); } return { rows, cols }; };
/** Une grille qui ne commence jamais pareil : un dessin de départ, une famille de pièces, et des blocs rares. */
export class RareSim extends BlockSim {
  constructor(seed, { kinds = ['or', 'feu', 'choc'], often = .5, max = 64 } = {}) {
    super(seed); this.kinds = kinds; this.often = often; this.x = new Map(); this.k = 1; const r = rng(mix(seed, 7710)), l = START.filter(s => [...s].reduce((n, h) => n + [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4][parseInt(h, 16)], 0) <= max), s = l[drawn(seed, l.length, 1, 7711)[0]], a = r.shuffle([1, 2, 3, 4, 5, 6, 7]), side = r() < .5, up = r() < .5, first = l.indexOf(s);
    this.fam = FAMILY[drawn(seed, FAMILY.length, 1, 7712)[0]]; for (let n = 0; n < 12; n++) { const s = l[(first + n * 5) % l.length]; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) this.b.a[(up ? 7 - y : y) * 8 + (side ? 7 - x : x)] = parseInt(s.slice(y * 2, y * 2 + 2), 16) >> 7 - x & 1 ? a[(x < 4) === (y < 4) ? 0 : 1] : 0; if (this.fair()) break; }
    const on = [...this.b.a.keys()].filter(i => this.b.a[i]); this.x.set(r.pick(on), kinds[r.int(kinds.length)]); this.tray = this.deal(0);
  }
  /** Un départ qui laisse jouer : quinze pièces au moins passent, en jouant simplement. */
  fair(n = 15) { const old = this.b.a.slice(), one = () => .5; let k = 0; for (let i = 0; k < n; i++) { const l = this.deal(i); let m; while (l.some(p => p) && (m = bestMove(this.b, l, one, 0))) { this.b.play(SHAPES[l[m.slot].s], m.r, m.c, 1); l[m.slot] = null; k++; } if (l.some(p => p)) break; } this.b.a.set(old); return k >= n; }
  /** La i-ième poignée, la même pour tous. */
  deal(i) {
    const l = hand(this.seed, i), r = rng(mix(this.seed, 7720 + i)), f = this.fam?.[1]; if (f) { for (let j = 0; j < 3; j++) { const p = piece(r, f); l[j] = p; } if (l.every(p => SHAPES[p.s].n > 3)) l[r.int(3)] = piece(r, s => s.n <= 3); }
    const go = r() < this.often, j = r.int(3), k = this.kinds[r.int(this.kinds.length)], u = r(); if (go && i) l[j].x = { k, at: Math.floor(u * SHAPES[l[j].s].n) }; return l;
  }
  lay(p, r, c) {
    const s = SHAPES[p.s], w = this.b.w, f = this.b.preview(s, r, c), was = this.score; if (p.x) { const [y, x] = s.cells[p.x.at]; this.x.set((r + y) * w + c + x, p.x.k); }
    const res = super.lay(p, r, c); Object.assign(res, linesOf(this.b, f.cells), { rare: [] }); let twice = 1, more = 0;
    for (let j = 0; j < res.gone.length; j++) { const i = res.gone[j].i, k = this.x.get(i); if (!k) continue; this.x.delete(i); res.rare.push({ k, i }); if (k === 'or') twice *= 2; if (k === 'feu') { const l = [], X = i % w, Y = i / w | 0; for (let v = Y - 1; v <= Y + 1; v++) for (let u = X - 1; u <= X + 1; u++) if (u >= 0 && v >= 0 && u < w && v < w) l.push(v * w + u); const g = this.b.wipe(l); more += 10 + g.length * 5; res.gone.push(...g); } }
    res.clean ||= res.n > 0 && !this.b.filled; res.gain = (res.gain + more) * twice * this.k; this.score = was + res.gain; return res;
  }
  play(slot, r, c) { const res = this.lay(this.tray[slot], r, c); this.tray[slot] = null; if (this.tray.every(x => !x)) { this.tray = this.deal(this.i++); res.dealt = true; } return res; }
  reset() { const l = this.b.wipe(this.b.a.keys()); this.x.clear(); this.tray = this.deal(this.i++); this.combo = 0; this.miss = 0; return l; }
  /** Les pierres tombent à la façon du jour : en pluie, en paquet, en rang ou par les bords. */
  stones(n, r, col = 8) {
    const k = this.hail; if (!k || col !== 8 || n < 3) return super.stones(n, r, col); const { w, h, a } = this.b, u = r.int(w), v = r.int(h), l = [], d = i => { const x = i % w, y = i / w | 0; return (k === 1 ? Math.hypot(x - u, y - v) : k === 2 ? (y - v + h) % h : Math.min(x, y, w - 1 - x, h - 1 - y)) + r() * .9; };
    for (const [i] of [...a.keys()].filter(i => !a[i]).map(i => [i, d(i)]).sort((p, q) => p[1] - q[1])) { if (l.length >= n) break; a[i] = col; if (this.b.full().n) a[i] = 0; else l.push(i); } return l;
  }
  /** Ce que donnerait une pose, pour un robot. */
  guess(f) { return { n: f.n, ...linesOf(this.b, f.cells), combo: f.n ? this.combo + 1 : 0, rare: f.cells.filter(i => this.x.has(i)).map(i => ({ k: this.x.get(i), i })) }; }
}

/** Grille de blocs jouée au doigt. Les modes la règlent par des rappels :
 *  tray() pièces de la réserve, ask(slot, r, c) pose soumise à l'arbitre, placed(res), stuck(). */
export class BlockView {
  constructor(g, { board, sim, slots = 3, tray, ask, placed, stuck, dark = false, tint = null, over, under, head = 0, top = 0 } = {}) {
    Object.assign(this, { g, sim, slots, ask, placed, isStuck: stuck, dark, tint, over, under, head: head + top, top }); this.b = board ?? sim.b; this.tray = tray ?? (() => sim.tray);
    const n = this.b.w * this.b.h; this.put = new Float64Array(n); this.seen = new Float64Array(n); this.dying = []; this.drag = null; this.back = null; this.wait = null; this.frozen = 0; this.dealt = performance.now(); this.hint = null; this.layout();
  }
  layout() {
    const A = this.g.area, b = this.b; this.side = !!this.g.bar;
    if (this.side) {
      const tw = clamp(A.w * .26, 92, 190), gap = 16, hd = this.head, cell = Math.floor(Math.min((A.w - tw - gap - 16) / b.w, (A.h - 12 - hd) / b.h, 84) * 4) / 4, w = cell * b.w, h = cell * b.h; this.cell = cell;
      this.x = Math.max(8, (A.w - w - gap - tw) / 2); this.y = A.y + 6 + hd + Math.max(0, A.h - 12 - hd - h) / 2; this.tx = this.x + w + gap; this.ty = this.y; this.sw = tw; this.th = h / this.slots; this.mini = Math.min(cell * .64, tw / 5.2, this.th / (this.slots > 3 ? 4.6 : 5.1)); return;
    }
    const th = clamp(A.h * .26, 92, 176), gap = 14, up = this.top, cell = Math.floor(Math.min((A.w - 26) / b.w, (A.h - th - gap - 8 - up) / b.h, 74) * 4) / 4;
    const w = cell * b.w, h = cell * b.h, free = Math.max(0, A.h - h - gap - th - up); this.cell = cell; this.x = (A.w - w) / 2 + A.x; this.y = A.y + 4 + up + free * .4;
    this.ty = this.y + h + gap + free * .12; this.th = th; const sw = Math.min(A.w - 12, w + 20) / this.slots; this.sw = sw; this.tx = A.x + (A.w - sw * this.slots) / 2; this.mini = Math.min(cell * .64, sw / 5.2, th / 5.1);
  }
  at(i) { return { x: this.x + i % this.b.w * this.cell, y: this.y + (i / this.b.w | 0) * this.cell }; }
  mid(l) { let x = 0, y = 0; for (const i of l) { const p = this.at(i); x += p.x; y += p.y; } return { x: x / l.length + this.cell / 2, y: y / l.length + this.cell / 2 }; }
  /** Place d'une pièce de la réserve, et milieu de la réserve. */
  slot(i) { return this.side ? { x: this.tx, y: this.ty + i * this.th, w: this.sw, h: this.th } : { x: this.tx + i * this.sw, y: this.ty, w: this.sw, h: this.th }; }
  get hub() { return this.side ? { x: this.tx + this.sw / 2, y: this.ty + this.th * this.slots / 2 } : { x: this.tx + this.sw * this.slots / 2, y: this.ty + this.th / 2 }; }
  slotAt(p) { if (this.side) { if (p.x < this.tx - 6) return -1; const i = clamp(Math.floor((p.y - this.ty) / this.th), 0, this.slots - 1); return i; } if (p.y < this.ty - 18 || p.y > this.ty + this.th + 60) return -1; const i = Math.floor((p.x - this.tx) / this.sw); return i >= 0 && i < this.slots ? i : -1; }
  down(p) {
    if (this.drag || this.wait || performance.now() < this.frozen) return;
    const i = this.slotAt(p), pc = i >= 0 && this.tray()[i]; if (!pc) return;
    this.drag = { i, pc, id: p.id, x: p.x, y: p.y, sx: p.x, sy: p.y, t: performance.now() }; this.g.sfx('pick', { vol: .6 }); this.g.buzz('tick'); this.picked?.(i); this.aim();
  }
  move(p) { if (this.drag?.id === p.id) { this.drag.x = p.x; this.drag.y = p.y; this.aim(); } }
  /** Avance de la pièce sur le doigt : au-dessus de lui, et un peu plus vite que lui vers la grille. En bas de l'écran, elle le rejoint. */
  lead() { const d = this.drag; return this.side ? { x: Math.max(0, d.sx - d.x) * .16, up: 46 * clamp((this.g.H - 8 - d.y) / 90, 0, 1), y: 0 } : { x: 0, up: 46, y: Math.max(0, d.sy - d.y) * .16 }; }
  /** Coin haut gauche de la pièce tenue. */
  held() {
    const d = this.drag, s = SHAPES[d.pc.s], k = ease.out(clamp((performance.now() - d.t) / 110, 0, 1)), q = lerp(this.mini, this.cell, k), l = this.lead();
    return { q, x: d.x - s.w * q / 2 - l.x, y: d.y - s.h * q - lerp(-s.h * q / 2, l.up, k) - l.y };
  }
  aim() {
    const d = this.drag, s = SHAPES[d.pc.s], l = this.lead(), y = d.y - s.h * this.cell - l.up - l.y, x = d.x - s.w * this.cell / 2 - l.x;
    const fr = (y - this.y) / this.cell, fc = (x - this.x) / this.cell; let best = null, top = this.dark ? 9 : 1.05;
    if (fr > -1.2 && fc > -1.2 && fr < this.b.h - s.h + 1.2 && fc < this.b.w - s.w + 1.2) for (let r = Math.floor(fr) - 1; r <= fr + 2; r++) for (let c = Math.floor(fc) - 1; c <= fc + 2; c++) {
      const q = Math.hypot(r - fr, c - fc); if (q >= top) continue;
      if (this.dark ? r >= 0 && c >= 0 && r + s.h <= this.b.h && c + s.w <= this.b.w : this.b.fits(s, r, c)) { top = q; best = { r, c }; }
    }
    if (best && (best.r !== d.to?.r || best.c !== d.to?.c)) { best.f = this.dark ? { n: 0, cells: [] } : this.b.preview(s, best.r, best.c); if (d.to || best.f.n) this.g.buzz('tick'); d.to = best; } else if (!best) d.to = null;
  }
  up(p) {
    const d = this.drag; if (!d || d.id !== p.id) return; this.move(p); const h = this.held(); this.drag = null; this.picked?.(-1);
    if (!d.to) { this.back = { i: d.i, x: h.x, y: h.y, q: h.q, t: performance.now() }; return; }
    if (this.ask) { this.wait = { pc: d.pc, i: d.i, ...d.to }; this.ask(d.i, d.to.r, d.to.c); return; }
    if (this.dark && !this.b.fits(SHAPES[d.pc.s], d.to.r, d.to.c)) { this.back = { i: d.i, x: h.x, y: h.y, q: h.q, t: performance.now() }; this.missed?.(d.to); return; }
    const res = this.sim.play(d.i, d.to.r, d.to.c); if (res.dealt) this.dealt = performance.now(); this.show(res); this.placed?.(res); this.check();
  }
  cancel() { if (this.drag) { this.drag = null; this.picked?.(-1); } }
  key() { }
  check() { if (this.sim?.stuck) this.isStuck?.(); }
  /** Effets d'une pose, à soi ou à un autre. */
  show(res, { mine = true, vol = 1 } = {}) {
    const g = this.g, now = performance.now(); for (const i of res.put) { this.put[i] = now; this.seen[i] = now; }
    if (mine) { g.sfx('place', { rate: .94 + Math.random() * .12, vol }); g.buzz(res.n ? 'heavy' : 'click'); } else g.sfx('place', { rate: .7, vol: .35 });
    if (!res.n) return; const m = this.mid(res.put);
    for (const e of res.gone) { const p = this.at(e.i), q = Math.hypot(p.x + this.cell / 2 - m.x, p.y + this.cell / 2 - m.y) / this.cell; this.dying.push({ ...e, t: now + q * 26 }); g.fx.burst(p.x + this.cell / 2, p.y + this.cell / 2, e.col, res.gone.length > 24 ? 2 : 4, 170, this.cell * .2); }
    if (mine) { chord(res.n + Math.min(res.combo ?? 0, 6), Math.min(2 + res.n, 6), .9); g.fx.shake(2 + res.n * 2.5); if (res.combo > 1) g.fx.text(m.x, m.y - 34, 'x' + res.combo, { size: 24 + res.combo * 3, color: COL[1 + res.combo % 7] }); if (res.clean) g.fx.text(this.x + this.cell * this.b.w / 2, this.y + this.cell * 4, 'Table rase', { size: 40, dur: 1.4 }); }
    else chord(-5, 2, .3);
  }
  /** Tout tombe : partie bloquée. */
  wreck(l, secs = 2.2) {
    const now = performance.now(); this.drag = null; for (const e of l) { const p = this.at(e.i); this.g.fx.fall(p.x, p.y, this.cell, e.col, (this.b.h - (e.i / this.b.w | 0)) * .035 + Math.random() * .05); }
    this.frozen = now + secs * 1000; this.dealt = this.frozen; this.g.sfx('crash'); this.g.buzz('fall'); this.g.fx.shake(12); this.stopT = [now, this.frozen];
  }
  /** Des cases balayées. */
  dust(l) { const now = performance.now(); for (const e of l) { const p = this.at(e.i); this.dying.push({ ...e, t: now + (e.i % this.b.w) * 30 }); this.g.fx.burst(p.x + this.cell / 2, p.y + this.cell / 2, e.col, 3, 200, this.cell * .2); } this.g.sfx('swish'); this.g.buzz('click'); }
  land(l) { const now = performance.now(); for (const i of l) { this.put[i] = now; this.seen[i] = now; } }
  /** Un robot joue à ma place, pour les photos de contrôle. */
  drive(now) { const s = this.sim; if (now < (this.pn ?? 0) || now < this.frozen || this.drag || this.wait) return; this.pn = now + (this.ask ? 1400 : 650); const l = this.tray().map(p => p && (this.okay?.(p) ?? true) ? p : null), m = bestMove(this.b, l, this.g.rng, .05); if (!m) return; if (this.ask) { this.wait = { pc: l[m.slot], i: m.slot, r: m.r, c: m.c }; this.ask(m.slot, m.r, m.c); return; } const res = s.play(m.slot, m.r, m.c); if (res.dealt) this.dealt = now; this.show(res); this.placed?.(res); this.check(); }
  draw(c) {
    const { b, cell: q, x: X, y: Y } = this, now = performance.now(), g = this.g, W = q * b.w, H = q * b.h; if (this.pilot && this.sim && g.live()) this.drive(now);
    c.fillStyle = T.panel; rrect(c, X - 6, Y - 6, W + 12, H + 12, 12); c.fill(); this.under?.(c, now);
    const d = this.drag, to = d?.to ?? this.wait, glow = new Set(to && !this.dark ? to.f?.cells : []), gc = (d ?? this.wait)?.pc.col;
    for (let i = 0; i < b.a.length; i++) {
      const x = X + i % b.w * q, y = Y + (i / b.w | 0) * q, v = b.a[i]; let a = 1; if (this.dark && v) a = clamp(1.4 - (now - this.seen[i]) / 700, 0, 1);
      if (!v || a < 1) { c.fillStyle = T.cell; rrect(c, x + 1.4, y + 1.4, q - 2.8, q - 2.8, q * .13); c.fill(); }
      if (v && a) { const k = clamp((now - this.put[i]) / 190, 0, 1), z = k < 1 ? .72 + .28 * ease.back(k) : 1, x9 = this.sim?.x?.get(i); if (x9) rune(c, x9, x, y, q, z, a); else block(c, x, y, q, glow.has(i) ? (this.tint ?? gc) : v, z, a); }
    }
    this.dying = this.dying.filter(e => { const k = (now - e.t) / 230; if (k >= 1) return false; const p = this.at(e.i); block(c, p.x, p.y, q, e.col, k <= 0 ? 1 : k < .25 ? 1 + k * .5 : 1.12 * (1 - (k - .25) / .75)); return true; });
    if (to) { const s = SHAPES[(d ?? this.wait).pc.s], a = this.wait ? 1 : .42; const w = (d ?? this.wait).pc.x; s.cells.forEach(([r, k], i) => w?.at === i ? rune(c, w.k, X + (to.c + k) * q, Y + (to.r + r) * q, q, 1, a) : block(c, X + (to.c + k) * q, Y + (to.r + r) * q, q, this.tint ?? gc, 1, a)); }
    this.over?.(c, now);
    this.reserve(c, now);
    if (now < this.frozen && this.stopT) { const k = clamp((this.frozen - now) / (this.stopT[1] - this.stopT[0]), 0, 1); c.lineWidth = 9; c.strokeStyle = T.cell; c.beginPath(); c.arc(X + W / 2, Y + H / 2, 34, 0, 7); c.stroke(); c.strokeStyle = COL[1]; c.beginPath(); c.arc(X + W / 2, Y + H / 2, 34, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); c.stroke(); }
    if (d) { const h = this.held(), s = SHAPES[d.pc.s]; s.cells.forEach(([r, k], i) => d.pc.x?.at === i ? rune(c, d.pc.x.k, h.x + k * h.q, h.y + r * h.q, h.q, .97) : block(c, h.x + k * h.q, h.y + r * h.q, h.q, this.tint ?? d.pc.col, .97)); }
  }
  reserve(c, now) {
    const l = this.tray(), can = this.g.live() || this.g.t() < 0;
    for (let i = 0; i < this.slots; i++) {
      const p = l[i]; if (!p || this.drag?.i === i || this.wait?.i === i) continue;
      const s = SHAPES[p.s], q = this.mini, born = Math.max(this.dealt, p.born ?? 0) + (p.born ? 0 : i * 55), k = ease.back(clamp((now - born) / 260, 0, 1)); if (now < born) continue;
      const e = this.slot(i); let x = e.x + e.w / 2 - s.w * q / 2, y = e.y + e.h / 2 - s.h * q / 2, z = q; const bk = this.back;
      if (bk?.i === i) { const f = ease.out(clamp((now - bk.t) / 170, 0, 1)); x = lerp(bk.x, x, f); y = lerp(bk.y, y, f); z = lerp(bk.q, q, f); if (f >= 1) this.back = null; }
      const ok = this.dark || (this.okay ? this.okay(p) : this.b.any(s)), cx = x + s.w * z / 2, cy = y + s.h * z / 2;
      s.cells.forEach(([r, m], j) => { const u = cx + (m - s.w / 2) * z * k, v = cy + (r - s.h / 2) * z * k, a = ok || !can ? 1 : .34; p.x?.at === j ? rune(c, p.x.k, u, v, z * k, 1, a) : block(c, u, v, z * k, this.tint ?? p.col, 1, a); });
      this.mark?.(c, i, cx, e.y + e.h - 2);
    }
  }
}

/** Robot des modes à grille personnelle. */
export function blockBot(b, { sim = new BlockSim(b.seed), pace = 1, played, stuck, tick, on, bonus } = {}) {
  const slow = () => (3.1 - b.level * 1.7 + b.rng() * 1.1) * pace; let next = 1 + b.rng();
  const self = {
    sim, on, hold: s => { next = b.t() + s; }, tick(t) {
      tick?.(t, self); if (t < next || !b.live()) return; next = t + slow();
      if (sim.stuck) { stuck ? stuck(self) : (sim.reset(), next = t + 3); b.snap(sim.b.str()); return; }
      const m = bestMove(sim.b, sim.tray, b.rng, 1 - b.level, bonus && (f => bonus(f, self))); if (!m) return; const res = sim.play(m.slot, m.r, m.c); b.score(sim.score); played?.(res, self); b.snap(sim.b.str());
    },
  };
  return self;
}
export { Board, BlockSim, SHAPES, BOMB, inRect, text };
