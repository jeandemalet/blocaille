import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { SHAPES, Board, anyShape } from '../core/pieces.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';

const N = 5, COUNT = [3, 4, 4, 5, 6], SIZE = [5, 5, 6, 6, 7], LIMIT = 45;
/** Silhouette tirée au sort à partir de pièces emboîtées : toujours faisable. */
export function puzzle(seed, k) {
  const r = rng(mix(seed, 900 + k)), m = COUNT[k], W = SIZE[k];
  for (;;) {
    const b = new Board(W), cols = r.shuffle([1, 2, 3, 4, 5, 6, 7]), ps = [];
    for (let j = 0; j < m; j++) {
      const l = [];
      for (let q = 0; q < 12; q++) {
        const s = anyShape(r, x => x.n >= 3 && x.n <= 5);
        for (let y = 0; y <= W - s.h; y++) for (let x = 0; x <= W - s.w; x++) if (b.fits(s, y, x)) {
          let e = 0; for (const [a, c] of s.cells) for (const [dy, dx] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const Y = y + a + dy, X = x + c + dx; if (Y >= 0 && X >= 0 && Y < W && X < W && b.a[Y * W + X]) e++; }
          if (j ? e >= 2 : Math.abs(y + s.h / 2 - W / 2) < 1 && Math.abs(x + s.w / 2 - W / 2) < 1) l.push({ s: s.i, y, x, v: e + r() * 2.5 });
        }
      }
      if (!l.length) break; const t = l.reduce((a, z) => z.v > a.v ? z : a); b.put(SHAPES[t.s], t.y, t.x, 1); ps.push({ s: t.s, col: cols[j], sol: [t.y, t.x] });
    }
    if (ps.length === m) return { W, mask: b.a, ps: r.shuffle(ps) };
  }
}

export const silhouette = {
  id: 'silhouette', name: 'Silhouette', rule: 'Remplis la forme avec toutes les pièces. Le plus rapide prend le plus.', secs: 0, referee: true, rounds: true,
  server(s) {
    let k = -1, done = [], t0 = 0, open = false;
    const begin = () => { if (++k >= N) return s.end(.2); done = []; open = true; t0 = s.now() + (k ? 900 : Math.max(0, s.at - s.now())); s.all({ r: k, at: t0 }); };
    const shut = () => { if (!open) return; open = false; s.all({ shut: k }); s.after(1.7, begin); };
    return {
      init: begin, lost: () => open && done.length >= s.alive().length && shut(),
      on(id, d) { if (d.k !== k || !open || done.includes(id)) return; const pts = Math.max(1, s.ids.length - done.length); done.push(id); s.add(id, pts); s.all({ won: id, k, pts, ms: s.now() - t0 }); if (done.length >= s.alive().length) shut(); else if (done.length === 1) s.after(12, () => d.k === k && shut()); },
      tick() { if (open && s.now() > t0 + LIMIT * 1000) shut(); },
    };
  },
  client: g => new Puzzle(g),
  bot(b) { let k = -1, when = 1e9; return { on(_, d) { if (d.r !== undefined) { k = d.r; when = (d.at - b.at) / 1000 + (9 + k * 4) * (1.7 - b.level) * (.7 + b.rng() * .7); } }, tick(t) { if (t > when && b.live()) { when = 1e9; b.send({ k }); } } }; },
};

class Puzzle {
  constructor(g) { this.g = g; this.k = -1; this.drag = null; }
  load(k, at) { const p = puzzle(this.g.seed, k); Object.assign(this, { k, at, W: p.W, mask: p.mask, ps: p.ps.map(x => ({ ...x, to: null, bx: 0, by: 0, bt: 0 })), ok: false, shut: false, won: {}, okT: 0 }); this.drag = null; this.layout(); }
  layout() {
    if (!this.ps) return; const A = this.g.area, rows = this.ps.length > 3 ? 2 : 1, th = clamp(A.h * (rows > 1 ? .37 : .24), 100, rows > 1 ? 240 : 140); this.rows = rows; this.per = Math.ceil(this.ps.length / rows);
    this.q = Math.floor(Math.min((A.w - 40) / this.W, (A.h - th - 34) / this.W, 62)); this.x = (A.w - this.q * this.W) / 2; this.y = A.y + 6 + (A.h - th - 20 - this.q * this.W) * .4; this.ty = A.y + A.h - th; this.th = th; this.z = Math.min(this.q * .62, th / rows / 3.5, A.w / this.per / 3.7);
  }
  home(i) { const s = SHAPES[this.ps[i].s], c = i % this.per, r = i / this.per | 0, n = r ? this.ps.length - this.per : this.per, w = this.g.W / n; return { x: (c + .5) * w - s.w * this.z / 2, y: this.ty + (r + .5) * this.th / this.rows - s.h * this.z / 2 }; }
  board(but) { const b = new Board(this.W); this.ps.forEach((p, i) => { if (p.to && i !== but) b.put(SHAPES[p.s], p.to.r, p.to.c, 1); }); return b; }
  hit(p) {
    for (let i = 0; i < this.ps.length; i++) { const e = this.ps[i], s = SHAPES[e.s]; if (e.to) { const c = Math.floor((p.x - this.x) / this.q) - e.to.c, r = Math.floor((p.y - this.y) / this.q) - e.to.r; if (s.cells.some(([a, b]) => a === r && b === c)) return i; } }
    if (p.y < this.ty - 12) return -1; let best = -1, top = 80; this.ps.forEach((e, i) => { if (e.to) return; const h = this.home(i), s = SHAPES[e.s], d = Math.hypot(p.x - h.x - s.w * this.z / 2, p.y - h.y - s.h * this.z / 2); if (d < top) { top = d; best = i; } }); return best;
  }
  down(p) { if (this.drag || this.ok || this.shut || !this.ps || this.g.now() < this.at) return; const i = this.hit(p); if (i < 0) return; const was = this.ps[i].to; this.drag = { i, id: p.id, x: p.x, y: p.y, sy: p.y, t: performance.now(), was, q0: was ? this.q : this.z }; this.ps[i].to = null; this.g.sfx('pick', { vol: .6 }); this.g.buzz('tick'); this.aim(); }
  held() { const d = this.drag, s = SHAPES[this.ps[d.i].s], k = ease.out(clamp((performance.now() - d.t) / 110, 0, 1)), q = lerp(d.q0, this.q, k); return { q, x: d.x - s.w * q / 2, y: d.y - s.h * q - lerp(-s.h * q / 2, 40, k) }; }
  aim() {
    const d = this.drag, s = SHAPES[this.ps[d.i].s], b = this.board(d.i), fr = (d.y - s.h * this.q - 40 - this.y) / this.q, fc = (d.x - s.w * this.q / 2 - this.x) / this.q; let best = null, top = .95;
    for (let r = Math.floor(fr) - 1; r <= fr + 2; r++) for (let c = Math.floor(fc) - 1; c <= fc + 2; c++) { const q = Math.hypot(r - fr, c - fc); if (q < top && b.fits(s, r, c) && s.cells.every(([a, e]) => this.mask[(r + a) * this.W + c + e])) { top = q; best = { r, c }; } }
    if (best && (d.to?.r !== best.r || d.to?.c !== best.c)) this.g.buzz('tick'); d.to = best;
  }
  move(p) { const d = this.drag; if (d?.id === p.id) { d.x = p.x; d.y = p.y; this.aim(); } }
  up(p) {
    const d = this.drag; if (!d || d.id !== p.id) return; this.move(p); const h = this.held(), e = this.ps[d.i]; this.drag = null;
    if (!d.to) { Object.assign(e, { bx: h.x, by: h.y, bq: h.q, bt: performance.now() }); return; }
    e.to = d.to; e.pt = performance.now(); this.g.sfx('place'); this.g.buzz('click');
    if (this.ps.every(x => x.to)) { this.ok = true; this.okT = performance.now(); this.g.send({ k: this.k }); this.g.sfx('done'); this.g.buzz('heavy'); this.ps.forEach(x => SHAPES[x.s].cells.forEach(([a, c]) => this.g.fx.burst(this.x + (x.to.c + c + .5) * this.q, this.y + (x.to.r + a + .5) * this.q, x.col, 3, 200, 9))); }
  }
  cancel() { this.drag = null; }
  on(_, d) {
    const g = this.g; if (d.r !== undefined) return this.load(d.r, d.at); if (d.shut !== undefined) { this.shut = true; this.drag = null; }
    if (d.won !== undefined) { this.won[d.won] = d.ms; if (d.won === g.id) g.gain(d.pts, g.W / 2, this.y + 30, { size: 46 }); else g.sfx('tap', { rate: .8 }); }
  }
  draw(c) {
    const g = this.g, now = performance.now(); if (!this.ps) return; const { q, W, x: X, y: Y } = this, wait = g.now() < this.at; g.side = `${this.k + 1} sur ${N}`;
    c.fillStyle = T.panel; rrect(c, X - 10, Y - 10, q * W + 20, q * W + 20, 14); c.fill();
    c.fillStyle = shadeCell(); for (let i = 0; i < W * W; i++) if (this.mask[i]) { c.fillRect(X + i % W * q, Y + (i / W | 0) * q, q + .5, q + .5); }
    const flash = this.ok ? clamp((now - this.okT) / 500, 0, 1) : 0;
    if (this.drag?.to) { const e = this.ps[this.drag.i]; for (const [a, b] of SHAPES[e.s].cells) block(c, X + (this.drag.to.c + b) * q, Y + (this.drag.to.r + a) * q, q, e.col, 1, .4); }
    this.ps.forEach((e, i) => {
      if (this.drag?.i === i) return; const s = SHAPES[e.s]; let x, y, z, k = 1;
      if (e.to) { x = X + e.to.c * q; y = Y + e.to.r * q; z = q; k = .8 + .2 * ease.back(clamp((now - e.pt) / 180, 0, 1)); if (flash && flash < 1) k *= 1 + Math.sin(flash * 3.14) * .1; }
      else { if (wait && this.k) { const w = clamp((this.at - g.now()) / 500, 0, 1); k = 1 - w; } const h = this.home(i), m = ease.out(clamp((now - e.bt) / 170, 0, 1)); x = lerp(e.bx, h.x, e.bt ? m : 1); y = lerp(e.by, h.y, e.bt ? m : 1); z = lerp(e.bq ?? this.z, this.z, e.bt ? m : 1); }
      for (const [a, b] of s.cells) block(c, x + b * z, y + a * z, z, e.col, k);
    });
    if (this.drag) { const h = this.held(), e = this.ps[this.drag.i]; for (const [a, b] of SHAPES[e.s].cells) block(c, h.x + b * h.q, h.y + a * h.q, h.q, e.col); }
    const w = Object.entries(this.won); w.forEach(([id, ms], i) => { const y = this.ty + 16 + i * 30; if (this.ok || this.shut) { block(c, g.W / 2 - 86, y - 11, 22, SLOT[id]); text(c, g.name(+id), g.W / 2 - 56, y + 1, 16, T.ink, { al: 'left', max: 90 }); text(c, (ms / 1000).toFixed(1) + ' s', g.W / 2 + 88, y + 1, 16, T.sub, { al: 'right' }); } else block(c, 14 + i * 26, Y - 36 < g.area.y ? g.area.y : Y - 36, 20, SLOT[id]); });
    if (this.shut && !this.ok && now % 1e9) text(c, 'Trop tard', g.W / 2, Y + q * W + 26 > this.ty ? Y - 14 : Y + q * W + 26, 18, COL[1], { w: 700 });
  }
}
const shadeCell = () => T.dark ? '#4A505C' : '#AEB4BE';
