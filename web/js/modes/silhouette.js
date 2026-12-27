import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { SHAPES, Board, anyShape } from '../core/pieces.js';
import { rng, mix, clamp, lerp, ease, drawn } from '../core/util.js';

const N = 5, COUNT = [3, 4, 4, 5, 6], SIZE = [5, 5, 6, 6, 7], LIMIT = 45, LAST = 9;
/** Les tours : un trou dans la forme, une pièce en trop, des pièces à tourner. Jamais le même ordre d'une partie à l'autre. */
const KIND = [{}, { hole: 1 }, { more: 1 }, { turn: 1 }, { hole: 1, more: 1 }, { hole: 1, turn: 1 }, { hole: 2 }];
const kindOf = (seed, k) => k ? KIND[1 + drawn(seed, KIND.length - 1, N - 1, 901)[k - 1]] : KIND[drawn(seed, 2, 1, 902)[0]];
/** Chaque forme tournée d'un quart de tour. */
const keyOf = l => l.map(c => c.join()).sort().join(' '), BY = new Map(SHAPES.map(s => [keyOf(s.cells), s.i])), TURN = SHAPES.map(s => BY.get(keyOf(s.cells.map(([y, x]) => [x, s.h - 1 - y]))));
/** Silhouette tirée au sort à partir de pièces emboîtées : toujours faisable. */
export function puzzle(seed, k) {
  const r = rng(mix(seed, 900 + k)), K = kindOf(seed, k), m = COUNT[k] - (K.turn && k > 2 ? 1 : 0), W = SIZE[k];
  for (let go = 0; ; go++) {
    const b = new Board(W), cols = r.shuffle([1, 2, 3, 4, 5, 6, 7]), ps = [], mid = W >> 1, holes = go < 150 && K.hole ? K.hole > 1 ? r.pick([[[mid - 1, mid], [mid, mid]], [[mid, mid - 1], [mid, mid]], [[mid - 1, mid - 1], [mid, mid]]]) : [[mid - r.int(2), mid - r.int(2)]] : []; for (const [y, x] of holes) b.a[y * W + x] = 9;
    for (let j = 0; j < m; j++) {
      const l = [];
      for (let q = 0; q < 12; q++) {
        const s = anyShape(r, x => x.n >= 3 && x.n <= 5);
        for (let y = 0; y <= W - s.h; y++) for (let x = 0; x <= W - s.w; x++) if (b.fits(s, y, x)) {
          let e = 0; for (const [a, c] of s.cells) for (const [dy, dx] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const Y = y + a + dy, X = x + c + dx; if (Y >= 0 && X >= 0 && Y < W && X < W && b.a[Y * W + X]) e++; }
          if (j ? e >= 2 : holes.length ? e >= 1 : Math.abs(y + s.h / 2 - W / 2) < 1 && Math.abs(x + s.w / 2 - W / 2) < 1) l.push({ s: s.i, y, x, v: e + r() * 2.5 });
        }
      }
      if (!l.length) break; const t = l.reduce((a, z) => z.v > a.v ? z : a); b.put(SHAPES[t.s], t.y, t.x, 1); ps.push({ s: t.s, was: t.s, col: cols[j], sol: [t.y, t.x] });
    }
    if (ps.length < m || holes.some(([y, x]) => [[0, 1], [1, 0], [0, -1], [-1, 0]].filter(([a, c]) => b.a[(y + a) * W + x + c]).length < 4)) continue;
    const mask = b.a.map(v => v === 1 ? 1 : 0); if (K.more) { const on = new Set(ps.map(p => p.s)); ps.push({ s: anyShape(r, x => x.n >= 3 && x.n <= 5 && !on.has(x.i)).i, col: cols[m], extra: true }); }
    if (K.turn) for (const p of ps) for (let n = 1 + r.int(3); n > 0; n--) p.s = TURN[p.s]; return { W, mask, ps: r.shuffle(ps), K };
  }
}

export const silhouette = {
  id: 'silhouette', name: 'Silhouette', rule: 'Remplis la forme avec les pièces. Le plus rapide prend le plus.', secs: 0,
  how: 'Cinq formes, les mêmes pour tous, jamais les mêmes d\'une partie à l\'autre. Certaines ont un trou, une pièce en trop, ou des pièces à tourner : touche-les, elles font un quart de tour. Dès que l\'un de vous a fini, les autres ont neuf secondes. La dernière forme compte double.', referee: true, rounds: true, mini: [0, 0],
  server(s) {
    let k = -1, done = [], t0 = 0, open = false;
    const begin = () => { if (++k >= N) return s.end(.2); done = []; open = true; t0 = s.now() + (k ? 900 : Math.max(0, s.at - s.now())); s.all({ r: k, at: t0 }); };
    const shut = () => { if (!open) return; open = false; s.all({ shut: k }); s.after(1.7, begin); };
    return {
      init: begin, lost: () => open && done.length >= s.alive().length && shut(),
      on(id, d) { if (d.k !== k || !open || done.includes(id)) return; const pts = Math.max(1, s.ids.length - done.length) * (k === N - 1 ? 2 : 1); done.push(id); s.add(id, pts); s.all({ won: id, k, pts, ms: s.now() - t0 }); if (done.length >= s.alive().length) shut(); else if (done.length === 1) s.after(LAST, () => d.k === k && shut()); },
      tick() { if (open && s.now() > t0 + LIMIT * 1000) shut(); },
    };
  },
  client: g => new Puzzle(g),
  bot(b) {
    let k = -1, t0 = 0, when = 1e9, p = null, n = 0; const show = () => b.snap(fill(p.W, p.mask, p.ps.filter(e => !e.extra).slice(0, n).map(e => ({ ...e, s: e.was, to: { r: e.sol[0], c: e.sol[1] } }))));
    return { on(_, d) { if (d.r !== undefined) { k = d.r; p = puzzle(b.seed, k); n = 0; t0 = (d.at - b.at) / 1000; when = t0 + (9 + k * 3.2) * (p.K.turn ? 1.3 : p.K.more ? 1.15 : 1) * (1.7 - b.level) * (.7 + b.rng() * .7); show(); } }, tick(t) { if (!p || !b.live() || when > 1e8) return; const m = Math.floor(clamp((t - t0) / (when - t0), 0, 1) * p.ps.filter(e => !e.extra).length); if (m > n) { n = m; show(); } if (t > when) { when = 1e9; b.send({ k }); } } };
  },
};
/** Grille d'aperçu : gris où il manque une pièce. */
const fill = (W, mask, ps) => { const a = [...mask].map(v => v ? 8 : 0); for (const p of ps) if (p.to) for (const [r, c] of SHAPES[p.s].cells) a[(p.to.r + r) * W + p.to.c + c] = p.col; return a.join(''); };

class Puzzle {
  constructor(g) { this.g = g; this.k = -1; this.drag = null; }
  load(k, at) { const p = puzzle(this.g.seed, k); Object.assign(this, { k, at, W: p.W, mask: p.mask, K: p.K, all: p.mask.reduce((a, v) => a + v, 0), first: 0, ps: p.ps.map(x => ({ ...x, to: null, bx: 0, by: 0, bt: 0 })), ok: false, shut: false, won: {}, okT: 0 }); this.drag = null; this.layout(); this.show(); }
  show() { this.g.snap(fill(this.W, this.mask, this.ps)); }
  layout() {
    if (!this.ps) return; const A = this.g.area, n = this.ps.length, side = this.side = !!this.g.bar;
    let l = 9, t = 9, r = 0, b = 0; for (let i = 0; i < this.mask.length; i++) if (this.mask[i]) { const x = i % this.W, y = i / this.W | 0; l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
    const nx = r - l, ny = b - t, set = (x, y, w, h) => { this.pan = { x, y, w, h }; this.x = x + (w - nx * this.q) / 2 - l * this.q; this.y = y + (h - ny * this.q) / 2 - t * this.q + 8; };
    if (side) { // en largeur : la forme à gauche, les pièces à droite
      const cols = n > 3 ? 2 : 1, tw = Math.min(cols * 150, A.w * .46); this.cols = cols; this.rows = Math.ceil(n / cols); this.q = Math.floor(Math.min((A.w - tw - 70) / nx, (A.h - 78) / ny, 84)); const w = Math.max(nx * this.q + 36, Math.min(A.h - 12, A.w - tw - 40) * .8), h = A.h - 12, gap = Math.min(30, A.w - w - tw - 16), x = (A.w - w - tw - gap) / 2; set(x, A.y + 6, w, h);
      this.tray = { x: x + w + gap, y: A.y, w: tw, h: A.h }; this.ty = A.y; this.th = A.h; this.z = Math.min(this.q * .62, A.h / this.rows / 3.7, tw / cols / 3.7); return;
    }
    const rows = n > 3 ? 2 : 1, th = clamp(A.h * (rows > 1 ? .37 : .24), 100, rows > 1 ? 240 : 140); this.rows = rows; this.cols = Math.ceil(n / rows);
    const s = Math.min(A.w - 24, A.h - th - 14); this.q = Math.floor(Math.min((s - 34) / nx, (s - 76) / ny, 72)); set((A.w - s) / 2, A.y + (A.h - th - 14 - s) * .4, s, s); this.ty = A.y + A.h - th; this.th = th; this.tray = { x: 0, y: this.ty, w: A.w, h: th }; this.z = Math.min(this.q * .62, th / rows / 3.5, A.w / this.cols / 3.7);
  }
  home(i) { const s = SHAPES[this.ps[i].s], e = this.tray, c = i % this.cols, r = i / this.cols | 0, n = Math.min(this.cols, this.ps.length - r * this.cols), w = e.w / n; return { x: e.x + (c + .5) * w - s.w * this.z / 2, y: e.y + (r + .5) * e.h / this.rows - s.h * this.z / 2 }; }
  board(but) { const b = new Board(this.W); this.ps.forEach((p, i) => { if (p.to && i !== but) b.put(SHAPES[p.s], p.to.r, p.to.c, 1); }); return b; }
  hit(p) {
    for (let i = 0; i < this.ps.length; i++) { const e = this.ps[i], s = SHAPES[e.s]; if (e.to) { const c = Math.floor((p.x - this.x) / this.q) - e.to.c, r = Math.floor((p.y - this.y) / this.q) - e.to.r; if (s.cells.some(([a, b]) => a === r && b === c)) return i; } }
    if (this.side ? p.x < this.tray.x - 24 : p.y < this.ty - 12) return -1; let best = -1, top = 80; this.ps.forEach((e, i) => { if (e.to) return; const h = this.home(i), s = SHAPES[e.s], d = Math.hypot(p.x - h.x - s.w * this.z / 2, p.y - h.y - s.h * this.z / 2); if (d < top) { top = d; best = i; } }); return best;
  }
  down(p) { if (this.drag || this.ok || this.shut || !this.ps || this.g.now() < this.at) return; const i = this.hit(p); if (i < 0) return; const was = this.ps[i].to; this.drag = { i, id: p.id, x: p.x, y: p.y, x0: p.x, sy: p.y, t: performance.now(), was, q0: was ? this.q : this.z }; this.ps[i].to = null; if (was) this.show(); this.g.sfx('pick', { vol: .6 }); this.g.buzz('tick'); this.aim(); }
  held() { const d = this.drag, s = SHAPES[this.ps[d.i].s], k = ease.out(clamp((performance.now() - d.t) / 110, 0, 1)), q = lerp(d.q0, this.q, k); return { q, x: d.x - s.w * q / 2, y: d.y - s.h * q - lerp(-s.h * q / 2, this.rise, k) }; }
  /** Hauteur de la pièce au-dessus du doigt ; en largeur, elle le rejoint en bas de l'écran. */
  get rise() { return this.side ? 40 * clamp((this.g.H - 8 - this.drag.y) / 80, 0, 1) : 40; }
  aim() {
    const d = this.drag, s = SHAPES[this.ps[d.i].s], b = this.board(d.i), fr = (d.y - s.h * this.q - this.rise - this.y) / this.q, fc = (d.x - s.w * this.q / 2 - this.x) / this.q; let best = null, top = .95;
    for (let r = Math.floor(fr) - 1; r <= fr + 2; r++) for (let c = Math.floor(fc) - 1; c <= fc + 2; c++) { const q = Math.hypot(r - fr, c - fc); if (q < top && b.fits(s, r, c) && s.cells.every(([a, e]) => this.mask[(r + a) * this.W + c + e])) { top = q; best = { r, c }; } }
    if (best && (d.to?.r !== best.r || d.to?.c !== best.c)) this.g.buzz('tick'); d.to = best;
  }
  move(p) { const d = this.drag; if (d?.id === p.id) { d.x = p.x; d.y = p.y; this.aim(); } }
  up(p) {
    const d = this.drag; if (!d || d.id !== p.id) return; this.move(p); const h = this.held(), e = this.ps[d.i]; this.drag = null; if (this.K.turn && performance.now() - d.t < 320 && Math.hypot(p.x - d.x0, p.y - d.sy) < 12) { e.s = TURN[e.s]; e.rt = performance.now(); e.to = null; this.show(); this.g.sfx('tap', { rate: 1.15 }); this.g.buzz('click'); return; }
    if (!d.to) { Object.assign(e, { bx: h.x, by: h.y, bq: h.q, bt: performance.now() }); return; }
    e.to = d.to; e.pt = performance.now(); this.show(); this.g.sfx('place'); this.g.buzz('click');
    if (this.ps.reduce((n, x) => n + (x.to ? SHAPES[x.s].n : 0), 0) === this.all) { this.ok = true; this.okT = performance.now(); this.g.send({ k: this.k }); this.g.sfx('done'); this.g.buzz('heavy'); this.ps.forEach(x => x.to && SHAPES[x.s].cells.forEach(([a, c]) => this.g.fx.burst(this.x + (x.to.c + c + .5) * this.q, this.y + (x.to.r + a + .5) * this.q, x.col, 3, 200, 9))); }
  }
  cancel() { this.drag = null; }
  on(_, d) {
    const g = this.g; if (d.r !== undefined) return this.load(d.r, d.at); if (d.shut !== undefined) { this.shut = true; this.drag = null; }
    if (d.won !== undefined) { this.won[d.won] = d.ms; if (!this.first) { this.first = performance.now(); if (d.won !== g.id) { g.sfx('warn', { vol: .6 }); g.buzz('twice'); } } if (d.won === g.id) g.gain(d.pts, this.pan.x + this.pan.w / 2, this.pan.y + 40, { size: 46 }); else g.sfx('tap', { rate: .8 }); }
  }
  draw(c) {
    const g = this.g, now = performance.now(); if (!this.ps) return; if (this.pilot && !this.ok && !this.shut && g.now() > this.at + 1500 && now > (this.pn ?? 0)) { this.pn = now + 1900; const e = this.ps.find(x => !x.to && !x.extra); if (e) { e.s = e.was; e.to = { r: e.sol[0], c: e.sol[1] }; e.pt = now; this.show(); if (!this.ps.some(x => !x.to && !x.extra)) { this.ok = true; this.okT = now; g.send({ k: this.k }); } } } const { q, W, x: X, y: Y, pan: m } = this, wait = g.now() < this.at; g.side = `${this.k + 1} sur ${N}${this.k === N - 1 ? ', compte double' : ''}`;
    c.fillStyle = T.panel; rrect(c, m.x, m.y, m.w, m.h, 16); c.fill();
    c.fillStyle = shadeCell(); for (let i = 0; i < W * W; i++) if (this.mask[i]) { c.fillRect(X + i % W * q, Y + (i / W | 0) * q, q + .5, q + .5); }
    const say = this.K.turn ? 'Touche une pièce pour la tourner' : this.K.more ? 'Il y a une pièce en trop' : ''; if (say && !this.ok && !this.shut) text(c, say, m.x + m.w / 2, m.y + m.h - 18, 15, T.sub, { w: 600, max: m.w - 24 });
    if (this.first && !this.ok && !this.shut) { const u = clamp(1 - (now - this.first) / (LAST * 1000), 0, 1), w = m.w - 32; c.fillStyle = T.cell; rrect(c, m.x + 16, m.y + 36, w, 7, 3.5); c.fill(); if (u > .02) { c.fillStyle = COL[1]; rrect(c, m.x + 16, m.y + 36, w * u, 7, 3.5); c.fill(); } const s = Math.ceil(u * LAST); if (s !== this.tk && s < 6) this.g.sfx('tick', { vol: .6 }); this.tk = s; }
    const flash = this.ok ? clamp((now - this.okT) / 500, 0, 1) : 0;
    if (this.drag?.to) { const e = this.ps[this.drag.i]; for (const [a, b] of SHAPES[e.s].cells) block(c, X + (this.drag.to.c + b) * q, Y + (this.drag.to.r + a) * q, q, e.col, 1, .4); }
    this.ps.forEach((e, i) => {
      if (this.drag?.i === i) return; const s = SHAPES[e.s]; let x, y, z, k = 1;
      if (e.to) { x = X + e.to.c * q; y = Y + e.to.r * q; z = q; k = .8 + .2 * ease.back(clamp((now - e.pt) / 180, 0, 1)); if (flash && flash < 1) k *= 1 + Math.sin(flash * 3.14) * .1; }
      else { if (wait && this.k) { const w = clamp((this.at - g.now()) / 500, 0, 1); k = 1 - w; } const h = this.home(i), m = ease.out(clamp((now - e.bt) / 170, 0, 1)); if (e.rt) k *= .8 + .2 * ease.back(clamp((now - e.rt) / 190, 0, 1)); x = lerp(e.bx, h.x, e.bt ? m : 1); y = lerp(e.by, h.y, e.bt ? m : 1); z = lerp(e.bq ?? this.z, this.z, e.bt ? m : 1); }
      for (const [a, b] of s.cells) block(c, x + b * z, y + a * z, z, e.col, k);
    });
    if (this.drag) { const h = this.held(), e = this.ps[this.drag.i]; for (const [a, b] of SHAPES[e.s].cells) block(c, h.x + b * h.q, h.y + a * h.q, h.q, e.col); }
    const w = Object.entries(this.won); w.forEach(([id, ms], i) => { const X0 = this.tray.x + this.tray.w / 2, y = this.side ? this.tray.h / 2 + this.tray.y + (i - (w.length - 1) / 2) * 32 : this.ty + 16 + i * 30; if (this.ok || this.shut) { block(c, X0 - 86, y - 11, 22, SLOT[id]); text(c, g.name(+id), X0 - 56, y + 1, 16, T.ink, { al: 'left', max: 90 }); text(c, (ms / 1000).toFixed(1) + ' s', X0 + 88, y + 1, 16, T.sub, { al: 'right' }); } else block(c, m.x + 9 + i * 25, m.y + 9, 20, SLOT[id]); });
    if (this.shut && !this.ok && now % 1e9) text(c, 'Trop tard', m.x + m.w / 2, m.y + 22, 19, COL[1], { w: 700 });
  }
}
const shadeCell = () => T.dark ? '#4A505C' : '#AEB4BE';
