import { T, COL, SLOT, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';

/* ---------- Dix pile ---------- */
export const DW = 8, DH = 10;
const ODDS = [.16, .31, .45, .58, .71, .81, .89, .95, 1];
export class TenSim {
  constructor(seed) { this.seed = seed; this.want = 10; this.k = 0; this.score = 0; this.fill(); }
  fill() { const r = rng(mix(this.seed, 60 + this.k++)); do this.a = Array.from({ length: DW * DH }, () => { const v = r(); return 1 + ODDS.findIndex(o => v < o); }); while (this.moves(6).length < 6); }
  box(x, y, X, Y) { let n = 0; for (let j = y; j <= Y; j++) for (let i = x; i <= X; i++) n += this.a[j * DW + i]; return n; }
  moves(max = 999) {
    const l = []; for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) for (let Y = y; Y < DH; Y++) for (let X = x; X < DW; X++) { const n = this.box(x, y, X, Y); if (n > this.want) break; if (n === this.want) { l.push([x, y, X, Y]); if (l.length >= max) return l; break; } }
    return l;
  }
  take(x, y, X, Y) {
    const l = []; for (let j = y; j <= Y; j++) for (let i = x; i <= X; i++) if (this.a[j * DW + i]) { l.push(j * DW + i); this.a[j * DW + i] = 0; }
    this.score += l.length; const fresh = !this.moves(1).length; if (fresh) { this.score += 5; this.fill(); } return { l, fresh };
  }
  str() { return this.a.map(v => v ? 1 + v % 7 : 0).join(''); }
}
export const dix = {
  id: 'dix', name: 'Dix pile', label: 'Classique', rule: 'Entoure des chiffres qui font dix ensemble.', secs: 75, mini: [DW, DH],
  client: g => new Ten(g),
  bot(b) {
    const s = new TenSim(b.seed); let next = 3;
    return { tick(t) { if (t < next) return; next = t + 5.2 - b.level * 3 + b.rng() * 1.6; const m = s.moves(30); if (!m.length) return; s.take(...b.rng.pick(m)); b.score(s.score); b.snap(s.str()); } };
  },
};
export class Ten {
  get goal() { return 10; }
  constructor(g) { this.g = g; this.s = new TenSim(g.seed); this.born = performance.now(); this.layout(); g.snap(this.s.str()); }
  /** En largeur, la grille se couche : dix colonnes, huit lignes. */
  layout() { const A = this.g.area, lie = this.lie = !!this.g.bar; this.nx = lie ? DH : DW; this.ny = lie ? DW : DH; this.fit(A.w, A.h - 10); this.x = (A.w - this.q * this.nx) / 2; this.y = A.y + (A.h - this.q * this.ny) * (lie ? .5 : .4); }
  fit(w, h) { this.q = Math.min((w - 22) / this.nx, h / this.ny, 72); }
  /** Coin d'une case à l'écran, et rectangle de cases tel qu'il s'affiche. */
  pt(x, y) { return this.lie ? { x: this.x + y * this.q, y: this.y + x * this.q } : { x: this.x + x * this.q, y: this.y + y * this.q }; }
  rc([x, y, X, Y]) { const p = this.pt(x, y), e = this.pt(X + 1, Y + 1); return { x: p.x, y: p.y, w: e.x - p.x, h: e.y - p.y }; }
  cell(p) { const a = Math.floor((p.x - this.x) / this.q), b = Math.floor((p.y - this.y) / this.q); return { x: clamp(this.lie ? b : a, 0, DW - 1), y: clamp(this.lie ? a : b, 0, DH - 1) }; }
  down(p) { if (p.y < this.y - 30 || this.sel) return; const c = this.cell(p); this.sel = { a: c, b: c, id: p.id }; this.sum(); this.g.buzz('tick'); }
  move(p) {
    const s = this.sel; if (!s || s.id !== p.id) return; const c = this.cell(p); if (c.x === s.b.x && c.y === s.b.y) return;
    s.b = c; this.sum(); this.g.sfx('tick', { vol: .35, rate: s.n === this.goal ? 1.6 : 1 }); this.g.buzz(s.n === this.goal ? 'click' : 'tick');
  }
  rect() { const { a, b } = this.sel; return [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)]; }
  sum() { this.sel.n = this.s.box(...this.rect()); }
  up(p) {
    const s = this.sel, g = this.g; if (!s || s.id !== p.id) return; const r = this.rect(); this.sel = null;
    if (s.n !== 10) { if (s.a !== s.b) g.sfx('tap', { rate: .7, vol: .6 }); return; }
    const old = [...this.s.a], t = this.s.take(...r), n = t.l.length; g.score(this.s.score);
    for (const i of t.l) { const p = this.pt(i % DW + .5, (i / DW | 0) + .5); g.fx.burst(p.x, p.y, 1 + old[i] % 7, 7, 220, this.q * .2); }
    const m = this.rc(r); g.gain(n, m.x + m.w / 2, m.y + this.q / 2, { size: 22 + n * 3 }); chord(n, Math.min(n + 1, 6), .8); g.sfx('pop'); g.buzz('heavy');
    if (t.fresh) { this.born = performance.now(); g.sfx('swish'); g.fx.text(this.x + this.q * this.nx / 2, this.y + this.q * 4, 'Nouvelle grille +5', { size: 26, dur: 1.4 }); } g.snap(this.s.str());
  }
  cancel() { this.sel = null; }
  draw(c) {
    const { q, x: X, y: Y, s } = this, now = performance.now(), r = this.sel && this.rect(), ten = this.sel?.n === this.goal, at = this.fresh; c.fillStyle = T.panel; rrect(c, X - 6, Y - 6, q * this.nx + 12, q * this.ny + 12, 12); c.fill();
    s.a.forEach((v, i) => {
      if (!v) return; const x = i % DW, y = i / DW | 0, k = ease.back(clamp((now - (at?.get(i) ?? this.born + (x + y) * 18)) / 260, 0, 1)), on = r && x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3], z = q * k; if (z < 4) return;
      c.fillStyle = on ? (ten ? COL[2] : T.ink) : T.cell; const o = this.pt(x, y); rrect(c, o.x + (q - z) / 2 + 1.5, o.y + (q - z) / 2 + 1.5, z - 3, z - 3, q * .16); c.fill();
      text(c, String(v), o.x + q / 2, o.y + q * .53, q * .5 * k, on ? (ten ? '#fff' : T.bg) : T.ink, { w: 700 });
    });
    if (!r) return; const { x, y, w, h } = this.rc(r), n = this.sel.n, col = ten ? COL[2] : n > this.goal ? COL[1] : T.ink, bx = clamp(x + w / 2, 30, this.g.W - 30), by = y < 42 ? y + h + 24 : y - 24;
    c.strokeStyle = ten ? COL[2] : T.ink; c.lineWidth = 3.5; rrect(c, x, y, w, h, q * .2); c.stroke(); c.fillStyle = col; rrect(c, bx - 26, by - 18, 52, 36, 10); c.fill(); text(c, String(n), bx, by + 1, 21, n >= this.goal ? '#fff' : T.bg, { w: 800 });
  }
}

/* ---------- Mémoire ---------- */
const level = n => ({ w: n < 3 ? 3 : n < 7 ? 4 : n < 12 ? 5 : 6, k: Math.min(3 + (n * .72 | 0), 14) });
const pattern = (seed, n, tries) => { const { w, k } = level(n), r = rng(mix(seed, 2000 + n * 17 + tries)); return { w, k, on: new Set(r.shuffle([...Array(w * w).keys()]).slice(0, k)) }; };
export const memoire = {
  id: 'memoire', name: 'Mémoire', rule: 'Retiens les cases allumées, puis retrouve-les toutes.', secs: 60, mini: [0, 0], cells: true,
  client: g => new Memory(g),
  bot(b) {
    let n = 0, at = 2, pts = 0, hit = 0, p = pattern(b.seed, 0, 0);
    const show = () => { let k = 0; b.snap(Array.from({ length: p.w ** 2 }, (_, i) => p.on.has(i) && k++ < hit ? 1 + p.k % 7 : 0).join('')); };
    return { tick(t) { if (t < at || !b.live()) return; if (hit < p.k) { const slip = b.rng() < p.k * (.012 - b.level * .009); if (slip) { n = Math.max(0, n - 1); hit = 0; p = pattern(b.seed, n, b.rng.int(99)); at = t + 2.6 + p.k * .1; } else { hit++; at = t + .62 - b.level * .3 + b.rng() * .25; } show(); return; } pts += p.k; n++; b.score(pts); hit = 0; p = pattern(b.seed, n, 0); at = t + 1.6 + p.k * .105; show(); } };
  },
};
class Memory {
  constructor(g) { this.g = g; this.n = 0; this.tries = 0; this.pts = 0; this.st = 'wait'; }
  begin() { this.deal(); }
  deal() { this.p = pattern(this.g.seed, this.n, this.tries); this.hit = new Map(); this.st = 'show'; this.t = performance.now(); this.g.sfx('swish', { vol: .4 }); this.g.snap(this.str()); }
  box() { const A = this.g.area, s = Math.min(A.w - 32, A.h - 30, 480); return { s, q: s / this.p.w, x: (A.w - s) / 2, y: A.y + (A.h - s) * .42 }; }
  down(p) {
    if (this.st !== 'play') return; const g = this.g, b = this.box(), x = Math.floor((p.x - b.x) / b.q), y = Math.floor((p.y - b.y) / b.q); if (x < 0 || y < 0 || x >= this.p.w || y >= this.p.w) return;
    const i = y * this.p.w + x; if (this.hit.has(i)) return; this.hit.set(i, performance.now()); g.snap(this.str());
    if (!this.p.on.has(i)) { this.st = 'lost'; this.t = performance.now(); this.n = Math.max(0, this.n - 1); this.tries++; g.sfx('bad'); g.buzz('twice'); g.fx.shake(9); return; }
    g.note(this.hit.size - 1, { vol: .9 }); g.buzz('click');
    if (this.hit.size === this.p.k) { this.st = 'won'; this.t = performance.now(); this.pts += this.p.k; this.n++; g.score(this.pts); g.gain(this.p.k, g.W / 2, b.y - 6, { size: 34 }); chord(3, 4, .8); g.buzz('heavy'); }
  }
  str() { return Array.from({ length: this.p.w ** 2 }, (_, i) => this.hit.has(i) ? (this.p.on.has(i) ? 1 + this.p.k % 7 : 8) : 0).join(''); }
  draw(c) {
    if (!this.p) return; const now = performance.now(), show = 750 + this.p.k * 105;
    if (this.st === 'show' && now - this.t > show) { this.st = 'play'; this.t = now; }
    if ((this.st === 'won' && now - this.t > 420 || this.st === 'lost' && now - this.t > 1150) && this.g.live()) this.deal();
    const b = this.box(), d = now - this.t, col = 1 + this.p.k % 7; c.fillStyle = T.panel; rrect(c, b.x - 8, b.y - 8, b.s + 16, b.s + 16, 14); c.fill();
    for (let i = 0; i < this.p.w ** 2; i++) {
      const x = b.x + i % this.p.w * b.q, y = b.y + (i / this.p.w | 0) * b.q, on = this.p.on.has(i), h = this.hit.get(i); c.fillStyle = T.cell; rrect(c, x + 3, y + 3, b.q - 6, b.q - 6, b.q * .14); c.fill();
      if (this.st === 'show') { if (on) block(c, x, y, b.q, col, d < 160 ? ease.back(d / 160) : clamp((show - d) / 130, 0, 1)); }
      else if (h) block(c, x, y, b.q, on ? col : 8, ease.back(clamp((now - h) / 170, 0, 1)) * (this.st === 'won' ? 1 + Math.sin(clamp(d / 420, 0, 1) * 3.14) * .07 : 1));
      else if (this.st === 'lost' && on) block(c, x, y, b.q, col, 1, .4 + .3 * Math.sin(d / 90));
    }
    if (this.g.plays && this.n + this.tries < 3 && (this.st === 'show' || this.st === 'play')) text(c, this.st === 'show' ? 'Retiens ces cases' : 'Touche les mêmes', b.x + b.s / 2, b.y - 32, 20, T.ink, { w: 700 });
    this.g.side = this.st === 'play' ? `${this.hit.size} sur ${this.p.k}` : '';
  }
}
