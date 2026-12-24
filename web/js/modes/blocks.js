import { T, COL, block, rrect, text, BOMB } from '../core/theme.js';
import { Board, BlockSim, SHAPES, bestMove } from '../core/pieces.js';
import { ease, clamp, inRect, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';

/** Grille de blocs jouée au doigt. Les modes la règlent par des rappels :
 *  tray() pièces de la réserve, ask(slot, r, c) pose soumise à l'arbitre, placed(res), stuck(). */
export class BlockView {
  constructor(g, { board, sim, slots = 3, tray, ask, placed, stuck, dark = false, tint = null, over, under, head = 0 } = {}) {
    Object.assign(this, { g, sim, slots, ask, placed, isStuck: stuck, dark, tint, over, under, head }); this.b = board ?? sim.b; this.tray = tray ?? (() => sim.tray);
    const n = this.b.w * this.b.h; this.put = new Float64Array(n); this.seen = new Float64Array(n); this.dying = []; this.drag = null; this.back = null; this.wait = null; this.frozen = 0; this.dealt = performance.now(); this.hint = null; this.layout();
  }
  layout() {
    const A = this.g.area, b = this.b; this.side = !!this.g.bar;
    if (this.side) {
      const tw = clamp(A.w * .26, 92, 190), gap = 16, hd = this.head, cell = Math.floor(Math.min((A.w - tw - gap - 16) / b.w, (A.h - 12 - hd) / b.h, 84) * 4) / 4, w = cell * b.w, h = cell * b.h; this.cell = cell;
      this.x = Math.max(8, (A.w - w - gap - tw) / 2); this.y = A.y + 6 + hd + Math.max(0, A.h - 12 - hd - h) / 2; this.tx = this.x + w + gap; this.ty = this.y; this.sw = tw; this.th = h / this.slots; this.mini = Math.min(cell * .64, tw / 5.2, this.th / (this.slots > 3 ? 4.6 : 5.1)); return;
    }
    const th = clamp(A.h * .26, 92, 176), gap = 14, cell = Math.floor(Math.min((A.w - 26) / b.w, (A.h - th - gap - 8) / b.h, 74) * 4) / 4;
    const w = cell * b.w, h = cell * b.h, free = Math.max(0, A.h - h - gap - th); this.cell = cell; this.x = (A.w - w) / 2 + A.x; this.y = A.y + 4 + free * .4;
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
  land(l) { const now = performance.now(); for (const i of l) { this.put[i] = now; this.seen[i] = now; } }
  draw(c) {
    const { b, cell: q, x: X, y: Y } = this, now = performance.now(), g = this.g, W = q * b.w, H = q * b.h;
    c.fillStyle = T.panel; rrect(c, X - 6, Y - 6, W + 12, H + 12, 12); c.fill(); this.under?.(c, now);
    const d = this.drag, to = d?.to ?? this.wait, glow = new Set(to && !this.dark ? to.f?.cells : []), gc = (d ?? this.wait)?.pc.col;
    for (let i = 0; i < b.a.length; i++) {
      const x = X + i % b.w * q, y = Y + (i / b.w | 0) * q, v = b.a[i]; let a = 1; if (this.dark && v) a = clamp(1.4 - (now - this.seen[i]) / 700, 0, 1);
      if (!v || a < 1) { c.fillStyle = T.cell; rrect(c, x + 1.4, y + 1.4, q - 2.8, q - 2.8, q * .13); c.fill(); }
      if (v && a) { const k = clamp((now - this.put[i]) / 190, 0, 1); block(c, x, y, q, glow.has(i) ? (this.tint ?? gc) : v, k < 1 ? .72 + .28 * ease.back(k) : 1, a); }
    }
    this.dying = this.dying.filter(e => { const k = (now - e.t) / 230; if (k >= 1) return false; const p = this.at(e.i); block(c, p.x, p.y, q, e.col, k <= 0 ? 1 : k < .25 ? 1 + k * .5 : 1.12 * (1 - (k - .25) / .75)); return true; });
    if (to) { const s = SHAPES[(d ?? this.wait).pc.s], a = this.wait ? 1 : .42; for (const [r, k] of s.cells) block(c, X + (to.c + k) * q, Y + (to.r + r) * q, q, this.tint ?? gc, 1, a); }
    this.over?.(c, now);
    this.reserve(c, now);
    if (now < this.frozen && this.stopT) { const k = clamp((this.frozen - now) / (this.stopT[1] - this.stopT[0]), 0, 1); c.lineWidth = 9; c.strokeStyle = T.cell; c.beginPath(); c.arc(X + W / 2, Y + H / 2, 34, 0, 7); c.stroke(); c.strokeStyle = COL[1]; c.beginPath(); c.arc(X + W / 2, Y + H / 2, 34, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); c.stroke(); }
    if (d) { const h = this.held(), s = SHAPES[d.pc.s]; for (const [r, k] of s.cells) block(c, h.x + k * h.q, h.y + r * h.q, h.q, this.tint ?? d.pc.col, .97); }
  }
  reserve(c, now) {
    const l = this.tray(), can = this.g.live() || this.g.t() < 0;
    for (let i = 0; i < this.slots; i++) {
      const p = l[i]; if (!p || this.drag?.i === i || this.wait?.i === i) continue;
      const s = SHAPES[p.s], q = this.mini, born = Math.max(this.dealt, p.born ?? 0) + (p.born ? 0 : i * 55), k = ease.back(clamp((now - born) / 260, 0, 1)); if (now < born) continue;
      const e = this.slot(i); let x = e.x + e.w / 2 - s.w * q / 2, y = e.y + e.h / 2 - s.h * q / 2, z = q; const bk = this.back;
      if (bk?.i === i) { const f = ease.out(clamp((now - bk.t) / 170, 0, 1)); x = lerp(bk.x, x, f); y = lerp(bk.y, y, f); z = lerp(bk.q, q, f); if (f >= 1) this.back = null; }
      const ok = this.dark || this.b.any(s), cx = x + s.w * z / 2, cy = y + s.h * z / 2;
      for (const [r, m] of s.cells) block(c, cx + (m - s.w / 2) * z * k, cy + (r - s.h / 2) * z * k, z * k, this.tint ?? p.col, 1, ok || !can ? 1 : .34);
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
