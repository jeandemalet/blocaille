import { T, COL, SLOT, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, clamp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';

/* ---------- La tour ---------- */
const period = n => Math.max(1.15, 2.5 - n * .045);
const swing = (t, p) => { const k = (((t / p) % 1) + 1) % 1; return k < .5 ? k * 4 - 1 : 3 - k * 4; };
export class TowerSim {
  constructor() { this.l = [{ x: .5, w: .46 }]; this.streak = 0; this.t0 = 0; this.stop = 0; }
  get top() { return this.l.at(-1); }
  get n() { return this.l.length - 1; }
  /** Les derniers étages, pour l'aperçu. */
  str() { const l = this.l.slice(-6); return [this.n, ...l.map(e => [+e.x.toFixed(2), +e.w.toFixed(2)])]; }
  x(t) { return .5 + swing(t - this.t0 + period(this.n) * (this.n % 2 ? .5 : 0), period(this.n)) * .4; }
  drop(t, x = this.x(t)) {
    const a = this.top, dx = x - a.x;
    if (Math.abs(dx) < .02) {
      this.streak++; this.l.push({ x: a.x, w: this.streak >= 2 ? Math.min(.46, a.w + .04) : a.w }); this.t0 = t;
      return { ok: true, perfect: this.streak };
    }
    this.streak = 0; const w = a.w - Math.abs(dx);
    if (w <= .012) {
      // Raté : un seul étage perdu, et assez de largeur pour repartir
      const cut = this.l.splice(Math.max(1, this.l.length - 1)); this.top.w = Math.max(this.top.w, .28); this.stop = t + 1.1; this.t0 = this.stop;
      return { ok: false, cut, x, w: a.w };
    }
    this.l.push({ x: a.x + dx / 2, w }); this.t0 = t;
    return { ok: true, off: { x: dx > 0 ? a.x + a.w / 2 + dx / 2 : a.x - a.w / 2 + dx / 2, w: Math.abs(dx) } };
  }
}
export const tour = {
  id: 'tour', name: 'La tour', rule: 'Touche pour lâcher l\'étage. Ce qui dépasse tombe.', secs: 60, mini: [1, 1],
  /** Le haut de la tour d'un autre, et son étage. */
  peek(c, m, x, y, s) {
    c.fillStyle = T.cell; rrect(c, x, y, s, s, 5); c.fill(); if (!m) return; const [n, ...l] = m, h = s / 8; c.save(); rrect(c, x, y, s, s, 5); c.clip();
    l.forEach(([a, w], i) => { c.fillStyle = COL[1 + ((n - l.length + 1 + i) / 2 | 0) % 7]; c.fillRect(x + (a - w / 2) * s, y + s - (i + 1) * h, Math.max(1.5, w * s), h - 1); }); c.restore();
  },
  client: g => new Tower(g),
  bot(b) {
    const s = new TowerSim(); let at = 1;
    return { tick(t) { if (t < at || t < s.stop) return; const e = (b.rng() + b.rng() - 1) * (.13 - b.level * .09); s.drop(t, s.top.x + e); at = t + 1 + b.rng() * .9; b.score(s.n); b.snap(s.str()); } };
  },
};
class Tower {
  constructor(g) { this.g = g; this.s = new TowerSim(); this.cam = 0; this.off = []; this.H = 30; this.ring = 0; g.snap(this.s.str()); }
  col(i) { return 1 + (i / 2 | 0) % 7; }
  /** Largeur de course du bloc : bornée quand l'écran est large. */
  get span() { const A = this.g.area; return Math.min(A.w - 40, Math.max(340, A.h * 1.1)); }
  sx(x) { const A = this.g.area, w = this.span; return A.x + (A.w - w) / 2 + x * w; }
  sy(i) { return this.g.area.y + this.g.area.h * .72 - (i - this.cam) * this.H; }
  down() {
    const g = this.g, t = g.t(), s = this.s; if (t < s.stop) return;
    const was = s.n, r = s.drop(t); g.score(s.n); g.snap(s.str());
    if (!r.ok) {
      r.cut.forEach((e, i) => this.off.push({ ...e, y: this.sy(was - r.cut.length + 1 + i), vy: -100, c: this.col(was - r.cut.length + 1 + i), vx: (Math.random() - .5) * 260 }));
      this.off.push({ x: r.x, w: r.w, y: this.sy(was + 1), vy: 0, vx: 0, c: this.col(was + 1) });
      g.sfx('crash'); g.buzz('fall'); g.fx.shake(16); g.gain(-r.cut.length, g.W / 2, this.sy(was) - 40, { color: COL[1], size: 36 }); return;
    }
    if (r.perfect) {
      chord(Math.min(r.perfect, 9), 2, .9); g.buzz('heavy'); this.ring = performance.now();
      g.fx.text(this.sx(s.top.x), this.sy(s.n) - 24, r.perfect > 2 ? 'Parfait x' + r.perfect : 'Parfait', { size: 22 + Math.min(r.perfect, 6) * 2 });
    } else {
      g.sfx('slice', { vol: .5, rate: 1.1 }); g.sfx('drop'); g.buzz('click');
      this.off.push({ ...r.off, y: this.sy(s.n), vy: 0, vx: (r.off.x > s.top.x ? 1 : -1) * 40, c: this.col(s.n) });
    }
  }
  key(e) { if (e.key === ' ') this.down(); }
  slab(c, x, w, y, col) {
    const X = this.sx(x - w / 2), L = w * this.span;
    c.fillStyle = COL[col]; c.fillRect(X, y, L, this.H - 2); c.fillStyle = shade(COL[col], -.14); c.fillRect(X, y + this.H - 9, L, 7);
  }
  draw(c, dt, t) {
    const g = this.g, s = this.s, A = g.area; this.H = clamp(A.h / 17, 24, 38); this.cam += (Math.max(0, s.n - 3) - this.cam) * Math.min(1, dt * 7);
    c.save(); c.beginPath(); c.rect(0, A.y - 24, g.W, g.H); c.clip();
    c.fillStyle = T.panel; c.fillRect(0, this.sy(0) + this.H, g.W, g.H);
    const same = {}, tie = {}; for (const id of g.others) { const v = g.scores[id] ?? 0; same[v] = (same[v] ?? 0) + 1; }
    for (const id of g.others) { // hauteur des autres, côte à côte à égalité
      const v = g.scores[id] ?? 0, k = tie[v] = (tie[v] ?? -1) + 1, y = this.sy(g.scores[id] ?? 0); if (y < A.y - 10 || y > g.H) continue;
      c.fillStyle = g.color(id); c.globalAlpha = .55; c.fillRect(0, y - 1, g.W, 3); c.globalAlpha = 1; block(c, 6 + k * 24, y - 10, 20, SLOT[id]); if (same[v] === 1) text(c, g.name(id), 31, y - 11, 12, T.sub, { al: 'left' });
    }
    for (let i = Math.max(0, Math.floor(this.cam) - 12); i <= s.n; i++) { const e = s.l[i]; this.slab(c, e.x, e.w, this.sy(i), this.col(i)); }
    const k = this.ring ? (performance.now() - this.ring) / 380 : 1;
    if (k < 1) { const e = s.top, y = this.sy(s.n), X = this.sx(e.x - e.w / 2), L = e.w * this.span, m = 26 * ease.out(k); c.strokeStyle = T.ink; c.globalAlpha = 1 - k; c.lineWidth = 3; c.strokeRect(X - m, y - m * .6, L + 2 * m, this.H + m * 1.2); c.globalAlpha = 1; }
    if (t >= s.stop && !g.over) this.slab(c, t < 0 ? .1 : s.x(t), s.top.w, this.sy(s.n + 1), this.col(s.n + 1));
    for (const o of this.off) { o.vy += 1500 * dt; o.y += o.vy * dt; o.x += o.vx * dt / this.span; this.slab(c, o.x, o.w, o.y, o.c); }
    this.off = this.off.filter(o => o.y < g.H + 60); c.restore();
  }
}

/* ---------- Éclats ---------- */
const EW = 8, EH = 9, HUES = [1, 2, 3, 5];
export class PopSim {
  constructor(seed) {
    this.r = Array.from({ length: EW }, (_, i) => rng(mix(seed, 40 + i))); this.mixr = rng(mix(seed, 39));
    this.a = Array.from({ length: EW }, (_, x) => Array.from({ length: EH }, () => this.tile(x))); this.score = 0; this.unlock();
  }
  tile(x) { return { col: HUES[this.r[x].int(4)], y: null, v: 0 }; }
  group(x, y) {
    const col = this.a[x]?.[y]?.col; if (!col || col === 8) return [];
    const seen = new Set([x * 20 + y]), q = [[x, y]], l = [];
    while (q.length) { const [a, b] = q.pop(); l.push([a, b]); for (const [i, j] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (this.a[i]?.[j]?.col === col && !seen.has(i * 20 + j)) { seen.add(i * 20 + j); q.push([i, j]); } }
    return l;
  }
  moves() { const seen = new Set(), l = []; for (let x = 0; x < EW; x++) for (let y = 0; y < EH; y++) if (!seen.has(x * 20 + y)) { const g = this.group(x, y); g.forEach(([a, b]) => seen.add(a * 20 + b)); if (g.length > 1) l.push(g); } return l; }
  unlock() { let done = false; while (!this.moves().length) { for (const col of this.a) for (const t of col) t.col = HUES[this.mixr.int(4)]; done = true; } return done; }
  pop(g) {
    const kill = new Set(g.map(([x, y]) => x * 20 + y)), out = [];
    for (const [x, y] of g) for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (this.a[i]?.[j]?.col === 8) kill.add(i * 20 + j);
    for (let x = 0; x < EW; x++) { const keep = []; this.a[x].forEach((t, y) => kill.has(x * 20 + y) ? out.push({ x, y, col: t.col }) : keep.push(t)); while (keep.length < EH) keep.push(this.tile(x)); this.a[x] = keep; }
    const gain = g.length * (g.length - 1); this.score += gain; return { out, gain, mixed: this.unlock() };
  }
  stones(n, r) { const l = []; for (let i = 0; i < n; i++) { const x = r.int(EW), y = r.int(EH); if (this.a[x][y].col !== 8) { this.a[x][y].col = 8; l.push([x, y]); } } this.unlock(); return l; }
  str() { let s = ''; for (let y = EH - 1; y >= 0; y--) for (let x = 0; x < EW; x++) s += this.a[x][y].col; return s; }
}
export const eclats = {
  id: 'eclats', name: 'Éclats', rule: 'Touche les groupes. Six ou plus : des pierres chez un autre.', secs: 60, mini: [EW, EH], aim: true,
  client: g => new Pops(g),
  bot(b) {
    const s = new PopSim(b.seed); let next = 1.2, k = b.id;
    return {
      on(_, d) { if (d.a) { s.stones(d.a, b.rng); b.snap(s.str()); } },
      tick(t) {
        if (t < next) return; next = t + 1.9 - b.level + b.rng() * .8;
        const m = s.moves().sort((x, y) => y.length - x.length), g = m[b.rng() < b.level ? 0 : b.rng.int(m.length)]; s.pop(g); b.score(s.score); b.snap(s.str());
        const f = b.foes(); if (g.length > 5 && f.length) b.to(f[k++ % f.length], { a: g.length > 8 ? 5 : 3 });
      },
    };
  },
};
class Pops {
  constructor(g) { this.g = g; this.s = new PopSim(g.seed); this.layout(); for (const col of this.s.a) col.forEach((t, y) => { t.y = y; }); g.snap(this.s.str()); }
  layout() { const A = this.g.area; this.q = Math.min((A.w - 22) / EW, (A.h - 10) / EH, 76); this.x = (A.w - this.q * EW) / 2; this.y = A.y + (A.h - this.q * EH) * .4; }
  on(f, d) {
    if (!d.a) return; const g = this.g, l = this.s.stones(d.a, g.rng);
    for (const [x, y] of l) g.fx.ring(this.x + (x + .5) * this.q, this.y + (EH - y - .5) * this.q, this.q, 8); g.sfx('hit'); g.buzz('heavy'); g.fx.shake(8); g.snap(this.s.str());
  }
  down(p) {
    const g = this.g, x = Math.floor((p.x - this.x) / this.q), y = EH - 1 - Math.floor((p.y - this.y) / this.q), l = this.s.group(x, y); if (!l.length) return;
    if (l.length < 2) { this.no = { x, y, t: performance.now() }; g.sfx('tap', { rate: .7, vol: .6 }); return; }
    const r = this.s.pop(l), big = l.length > 5;
    for (const e of r.out) g.fx.burst(this.x + (e.x + .5) * this.q, this.y + (EH - e.y - .5) * this.q, e.col, l.length > 12 ? 4 : 6, 200, this.q * .22);
    g.score(this.s.score); g.gain(r.gain, p.x, p.y - 26); g.sfx('pop', { rate: .8 + Math.min(l.length, 12) * .07 }); chord(l.length - 2, Math.min(5, 1 + (l.length / 2 | 0)), .7); g.buzz(big ? 'heavy' : 'click');
    if (big) { g.fx.shake(l.length); const f = g.foe(); if (f !== null) { const n = l.length > 8 ? 5 : 3, e = g.foeAt(f); g.to(f, { a: n }); g.fx.fly(p.x, p.y, e.x, e.y, 8, n); g.sfx('pass', { vol: .6 }); } }
    if (r.mixed) g.sfx('swish'); g.snap(this.s.str());
  }
  draw(c, dt) {
    const { q, x: X, y: Y, s } = this, now = performance.now(); c.fillStyle = T.panel; rrect(c, X - 6, Y - 6, q * EW + 12, q * EH + 12, 12); c.fill();
    c.save(); c.beginPath(); c.rect(X - 6, Y - 6, q * EW + 12, q * EH + 12); c.clip();
    for (let x = 0; x < EW; x++) {
      let above = EH; for (let y = 0; y < EH; y++) {
        const t = s.a[x][y]; if (t.y === null) t.y = Math.max(above, y) + .6; above = t.y + 1;
        if (t.y > y) { t.v += 62 * dt; t.y = Math.max(y, t.y - t.v * dt); if (t.y === y) t.v = 0; }
        const dx = this.no?.x === x && this.no.y === y && now - this.no.t < 260 ? Math.sin((now - this.no.t) / 18) * 4 : 0;
        block(c, X + x * q + dx, Y + (EH - 1 - t.y) * q, q, t.col);
      }
    }
    c.restore();
  }
}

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
    this.g.side = this.st === 'play' ? `${this.hit.size} sur ${this.p.k}` : '';
  }
}
