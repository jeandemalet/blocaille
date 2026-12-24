import { rng, mix } from './util.js';

// Les formes, avec leur poids ; toutes les rotations et symétries en sont tirées.
const BASE = [['#', 2], ['##', 4], ['###', 4.5], ['####', 3], ['#####', 1.4], ['##/##', 5], ['##/#.', 5], ['###/#..', 5], ['###/.#.', 4], ['##./.##', 3.5], ['###/###', 3], ['###/###/###', 1.5], ['###/#../#..', 2.4]];
const turn = g => g[0].map((_, c) => g.map(r => r[c]).reverse());
const flip = g => g.map(r => [...r].reverse());

export const SHAPES = [];
for (const [src, w] of BASE) {
  const seen = new Map(); let g = src.split('/').map(r => [...r].map(x => x === '#' ? 1 : 0));
  for (let m = 0; m < 2; m++, g = flip(g)) for (let i = 0; i < 4; i++, g = turn(g)) seen.set(g.map(r => r.join('')).join('/'), g);
  for (const v of seen.values()) {
    const cells = []; v.forEach((r, y) => r.forEach((x, c) => x && cells.push([y, c])));
    SHAPES.push({ i: SHAPES.length, w: v[0].length, h: v.length, cells, n: cells.length, p: w / seen.size });
  }
}
const TOTAL = SHAPES.reduce((a, s) => a + s.p, 0);
export function anyShape(r, ok) {
  if (ok) { const l = SHAPES.filter(ok), t = l.reduce((a, s) => a + s.p, 0); let x = r() * t; for (const s of l) if ((x -= s.p) <= 0) return s; return l[l.length - 1]; }
  let x = r() * TOTAL; for (const s of SHAPES) if ((x -= s.p) <= 0) return s; return SHAPES[0];
}
export const piece = (r, ok) => ({ s: anyShape(r, ok).i, col: 1 + r.int(7) });

/** La i-ième poignée de trois pièces d'une partie : la même pour tous, avec toujours une petite. */
export function hand(seed, i) {
  const r = rng(mix(seed, i)), l = [piece(r), piece(r), piece(r)];
  if (l.every(p => SHAPES[p.s].n > 3)) l[r.int(3)] = piece(r, s => s.n <= 3);
  return l;
}

/** Une grille : 0 vide, sinon un numéro de couleur. */
export class Board {
  constructor(w = 8, h = w) { this.w = w; this.h = h; this.a = new Uint8Array(w * h); }
  fits(s, r, c) {
    if (r < 0 || c < 0 || r + s.h > this.h || c + s.w > this.w) return false;
    for (const [y, x] of s.cells) if (this.a[(r + y) * this.w + c + x]) return false;
    return true;
  }
  any(s) { for (let r = 0; r <= this.h - s.h; r++) for (let c = 0; c <= this.w - s.w; c++) if (this.fits(s, r, c)) return true; return false; }
  put(s, r, c, col) { return s.cells.map(([y, x]) => { const i = (r + y) * this.w + c + x; this.a[i] = col; return i; }); }
  /** Lignes et colonnes pleines. */
  full() {
    const cells = new Set(); let n = 0;
    for (let r = 0; r < this.h; r++) { let f = true; for (let c = 0; c < this.w && f; c++) f = !!this.a[r * this.w + c]; if (f) { n++; for (let c = 0; c < this.w; c++) cells.add(r * this.w + c); } }
    for (let c = 0; c < this.w; c++) { let f = true; for (let r = 0; r < this.h && f; r++) f = !!this.a[r * this.w + c]; if (f) { n++; for (let r = 0; r < this.h; r++) cells.add(r * this.w + c); } }
    return { n, cells: [...cells] };
  }
  wipe(cells) { const l = []; for (const i of cells) if (this.a[i]) { l.push({ i, col: this.a[i] }); this.a[i] = 0; } return l; }
  /** Pose et vide les lignes complètes. */
  play(s, r, c, col) { const put = this.put(s, r, c, col), f = this.full(); return { put, n: f.n, gone: this.wipe(f.cells), r, c, s }; }
  /** Lignes qui seraient complètes si on posait là. */
  preview(s, r, c) { const old = this.a.slice(); this.put(s, r, c, 1); const f = this.full(); this.a.set(old); return f; }
  get filled() { let n = 0; for (const v of this.a) if (v) n++; return n; }
  str() { let s = ''; for (const v of this.a) s += v; return s; }
}

const LINE = [0, 10, 30, 60, 100, 150, 210, 280, 360];
/** Partie de blocs d'un joueur, sans dessin : sert au téléphone comme aux robots. */
export class BlockSim {
  constructor(seed, { w = 8 } = {}) { this.seed = seed; this.b = new Board(w); this.i = 0; this.score = 0; this.combo = 0; this.miss = 0; this.tray = hand(seed, this.i++); }
  /** Pose une pièce et compte les points. */
  lay(p, r, c) {
    const res = this.b.play(SHAPES[p.s], r, c, p.col);
    if (res.n) { this.combo++; this.miss = 0; } else if (++this.miss >= 3) this.combo = 0;
    res.gain = SHAPES[p.s].n + Math.round(LINE[Math.min(res.n, 8)] * (1 + Math.max(0, this.combo - 1) * .5));
    res.combo = this.combo; res.clean = res.n > 0 && !this.b.filled; if (res.clean) res.gain += 50;
    this.score += res.gain; return res;
  }
  play(slot, r, c) {
    const res = this.lay(this.tray[slot], r, c); this.tray[slot] = null;
    if (this.tray.every(x => !x)) { this.tray = hand(this.seed, this.i++); res.dealt = true; }
    return res;
  }
  get stuck() { return !this.tray.some(p => p && this.b.any(SHAPES[p.s])); }
  reset() { const l = this.b.wipe(this.b.a.keys()); this.tray = hand(this.seed, this.i++); this.combo = 0; this.miss = 0; return l; }
  /** Pierres sur des cases libres, sans jamais finir une ligne. */
  stones(n, r, col = 8) {
    const free = r.shuffle([...this.b.a.keys()].filter(i => !this.b.a[i])), l = [];
    for (const i of free) { if (l.length >= n) break; this.b.a[i] = col; if (this.b.full().n) this.b.a[i] = 0; else l.push(i); }
    return l;
  }
}

/** Meilleure pose pour un robot. sloppy : 0 joue bien, 1 joue mal. */
export function bestMove(b, tray, r, sloppy = .3, bonus) {
  let best = null, top = -1e9;
  tray.forEach((p, slot) => {
    if (!p) return; const s = SHAPES[p.s];
    for (let y = 0; y <= b.h - s.h; y++) for (let x = 0; x <= b.w - s.w; x++) {
      if (!b.fits(s, y, x)) continue;
      let touch = 0; const own = new Set(s.cells.map(([a, c]) => (y + a) * b.w + x + c));
      for (const [a, c] of s.cells) for (const [dy, dx] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const Y = y + a + dy, X = x + c + dx;
        if (Y < 0 || X < 0 || Y >= b.h || X >= b.w) touch += .8; else if (!own.has(Y * b.w + X) && b.a[Y * b.w + X]) touch += 1;
      }
      const f = b.preview(s, y, x);
      const v = f.n * 22 + touch / s.n * 6 + s.n * .8 + (bonus ? bonus(f) : 0) + r() * 26 * sloppy;
      if (v > top) { top = v; best = { slot, r: y, c: x, v }; }
    }
  });
  return best;
}
