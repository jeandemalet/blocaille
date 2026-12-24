import { INK, T, COL, SLOT, rrect, text, shade, board } from '../core/theme.js';
import { clamp, ease, mix, rng } from '../core/util.js';
import { chord } from '../core/audio.js';

/* ---------- Cascade ----------
 * Échanger deux formes voisines pour en aligner trois. Chaque case vit sa vie : on peut jouer d'un côté pendant que l'autre tombe. */
export const CW = 7, CH = 8;
const HUES = [1, 2, 3, 4, 5, 6], TAU = Math.PI * 2, STONE = 8, MAXSTONE = 12;
const LINE = 1, COLUMN = 2, BOMB = 3, STAR = 4; // armes : fusée couchée, fusée debout, bombe, étoile
const POP = .17, SWAP = .13;

export class Sweets {
  constructor(seed) {
    this.r = rng(mix(seed, 140)); this.score = 0; this.ev = []; this.dirty = false; this.last = [];
    do { this.a = Array.from({ length: CW }, () => []); for (let x = 0; x < CW; x++) for (let y = 0; y < CH; y++) { let col; do col = this.r.pick(HUES); while ((x > 1 && this.a[x - 1][y].col === col && this.a[x - 2][y].col === col) || (y > 1 && this.a[x][y - 1].col === col && this.a[x][y - 2].col === col)); this.a[x].push(this.tile(col, y)); } } while (this.moves(4).length < 4);
  }
  tile(col, y) { return { col, kind: 0, y, v: 0, dx: 0, dy: 0, sw: 0, pop: 0, chain: 0, up: 0 }; }
  at(x, y) { return this.a[x]?.[y]; }
  /** Posée, ni en train de tomber, ni d'éclater, ni de changer de place. */
  rest(e, y) { return !!e && !e.pop && !e.sw && e.y === y; }
  get still() { return !this.job && this.a.every(c => c.every((e, y) => this.rest(e, y))); }
  same(x, y, col) { const e = this.a[x]?.[y]; return !!e && e.col === col && col !== STONE && e.kind !== STAR; }
  /** Une case de cette couleur, posée là, en alignerait-elle trois ? */
  makes(x, y, col) { const n = (dx, dy) => { let k = 0; while (this.same(x + dx * (k + 1), y + dy * (k + 1), col)) k++; return k; }, h = n(1, 0) + n(-1, 0), v = n(0, 1) + n(0, -1); return (h > 1 ? h : 0) + (v > 1 ? v : 0) + (h > 1 || v > 1 ? 1 : 0); }
  worth(x, y, X, Y) {
    const p = this.at(x, y), q = this.at(X, Y); if (!p || !q || p.col === STONE || q.col === STONE) return 0; if (p.kind === STAR || q.kind === STAR) return 9; if (p.kind && q.kind) return 8; if (p.col === q.col) return 0;
    const a = p.col, b = q.col; p.col = b; q.col = a; const n = Math.max(this.makes(X, Y, a), this.makes(x, y, b)); p.col = a; q.col = b; return n ? n + (p.kind || q.kind ? 1.5 : 0) : 0;
  }
  moves(max = 999) { const l = []; for (let x = 0; x < CW; x++) for (let y = 0; y < CH; y++) for (const [X, Y] of [[x + 1, y], [x, y + 1]]) { const w = X < CW && Y < CH ? this.worth(x, y, X, Y) : 0; if (w) { l.push([x, y, X, Y, w]); if (l.length >= max) return l; } } return l; }
  swap(x, y, X, Y) {
    const p = this.at(x, y), q = this.at(X, Y); if (!this.rest(p, y) || !this.rest(q, Y) || p.col === STONE || q.col === STONE) return false;
    this.put(p, q, x, y, X, Y); (this.job ??= []).push({ p, q, t: SWAP }); return true;
  }
  put(p, q, x, y, X, Y) { this.a[x][y] = q; this.a[X][Y] = p; p.y = Y; q.y = y; p.dx = x - X; p.dy = y - Y; q.dx = X - x; q.dy = Y - y; p.sw = q.sw = SWAP; }
  find(e) { for (let x = 0; x < CW; x++) { const y = this.a[x].indexOf(e); if (y >= 0) return [x, y]; } return null; }
  /** Fait éclater une case après un délai. Une arme touchée part à son tour. */
  hit(x, y, wait = 0, chain = 1, why = 0) {
    const e = this.at(x, y); if (!e || e.pop || e.up > 0) return; if (e.col === STONE) { e.pop = POP + wait; e.wait = wait; e.chain = chain; this.score += 10; return; }
    e.pop = POP + wait; e.wait = wait; e.chain = chain; if (why) { this.score += 10; } if (e.kind) { const k = e.kind; e.kind = 0; e.was = k; this.blast(x, y, k, k === STAR ? this.r.pick(HUES) : e.col, wait, chain); }
  }
  blast(x, y, k, col, wait, chain, big = 0) {
    this.ev.push({ t: 'blast', k, x, y, col, wait, big }); this.atk((k === STAR ? 4 : k === BOMB ? 2 : 1) + big); const far = d => wait + .03 * d;
    if (k === LINE) for (let i = 0; i < CW; i++) for (let j = -big; j <= big; j++) this.hit(i, y + j, far(Math.abs(i - x)), chain, 1);
    if (k === COLUMN) for (let i = 0; i < CH; i++) for (let j = -big; j <= big; j++) this.hit(x + j, i, far(Math.abs(i - y)), chain, 1);
    if (k === BOMB) { const R = 1 + big; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) this.hit(x + i, y + j, far(Math.hypot(i, j)), chain, 1); }
    if (k === STAR) for (let i = 0; i < CW; i++) for (let j = 0; j < CH; j++) if (this.at(i, j).col === col || big > 1) this.hit(i, j, far(Math.hypot(i - x, j - y) * 1.6), chain, 1);
  }
  atk(n) { this.ev.push({ t: 'atk', n }); }
  /** L'échange est fini : arme contre arme, étoile, alignement, ou retour en arrière. */
  settle({ p, q, back }) {
    const P = this.find(p), Q = this.find(q); p.dx = p.dy = q.dx = q.dy = 0; p.sw = q.sw = 0; if (back || !P || !Q) return; const [x, y] = P, [X, Y] = Q;
    if (p.kind === STAR || q.kind === STAR) {
      const [s, o, sx, sy] = p.kind === STAR ? [p, q, x, y] : [q, p, X, Y]; s.kind = 0; s.pop = POP; s.wait = 0; s.chain = 1;
      if (o.kind === STAR) { o.kind = 0; o.pop = POP; o.wait = 0; this.blast(sx, sy, STAR, 0, 0, 1, 2); }
      else { if (o.kind) { const k = o.kind; for (const c of this.a) c.forEach((e, j) => { if (e.col === o.col && !e.kind && this.rest(e, j)) { e.kind = k === BOMB ? BOMB : this.r() < .5 ? LINE : COLUMN; } }); } this.blast(sx, sy, STAR, o.col, 0, 1, o.kind ? 1 : 0); }
      return;
    }
    if (p.kind && q.kind) { const a = p.kind, b = q.kind; p.kind = q.kind = 0; q.pop = p.pop = POP; p.wait = q.wait = 0; p.chain = q.chain = 1; if (a === BOMB && b === BOMB) this.blast(x, y, BOMB, 0, 0, 1, 1); else if (a === BOMB || b === BOMB) { this.blast(x, y, LINE, 0, 0, 1, 1); this.blast(x, y, COLUMN, 0, .08, 1, 1); } else { this.blast(x, y, LINE, 0, 0, 1); this.blast(x, y, COLUMN, 0, 0, 1); } return; }
    this.last = [p, q]; if (!this.match() || !(p.pop || q.pop || p.up || q.up)) { this.put(p, q, x, y, X, Y); this.job.push({ p, q, t: SWAP, back: 1 }); this.ev.push({ t: 'back' }); }
  }
  /** Tous les alignements des cases posées. */
  match() {
    const L = [], ok = (x, y) => { const e = this.at(x, y); return this.rest(e, y) && e.kind !== STAR && e.col !== STONE ? e.col : 0; };
    const scan = (n, m, at) => { for (let j = 0; j < m; j++) for (let i = 0; i < n;) { const c = ok(...at(i, j)); let k = i + 1; while (k < n && c && ok(...at(k, j)) === c) k++; if (c && k - i > 2) L.push({ c, h: n === CW && m === CH && at(1, 0)[0] === 1, l: Array.from({ length: k - i }, (_, u) => at(i + u, j)) }); i = k; } };
    scan(CW, CH, (i, j) => [i, j]); scan(CH, CW, (i, j) => [j, i]); if (!L.length) return false;
    const key = ([x, y]) => x * 20 + y, G = []; for (const r of L) { const s = new Set(r.l.map(key)), hit = G.filter(g => g.c === r.c && [...s].some(k => g.s.has(k))); const g = { c: r.c, s, runs: [r] }; for (const o of hit) { o.s.forEach(k => g.s.add(k)); g.runs.push(...o.runs); G.splice(G.indexOf(o), 1); } G.push(g); }
    for (const g of G) {
      const cells = [...g.s].map(k => [k / 20 | 0, k % 20]), long = g.runs.reduce((a, r) => r.l.length > a.l.length ? r : a), n = long.l.length, cross = g.runs.some(r => r.h !== long.h), chain = Math.max(...cells.map(([x, y]) => this.at(x, y).chain)) + 1;
      const kind = n > 4 ? STAR : cross ? BOMB : n > 3 ? (long.h ? COLUMN : LINE) : 0, spot = kind ? cells.find(([x, y]) => this.last.includes(this.at(x, y))) ?? long.l[n >> 1] : null;
      const gain = (cells.length * 10 + (kind === STAR ? 60 : kind ? 25 : 0)) * chain; this.score += gain; const mx = cells.reduce((a, c) => a + c[0], 0) / cells.length, my = cells.reduce((a, c) => a + c[1], 0) / cells.length; this.ev.push({ t: 'match', n: cells.length, chain, gain, x: mx, y: my, col: g.c }); if (chain > 2) this.atk(chain - 2);
      for (const [x, y] of cells) { for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.at(x + i, y + j)?.col === STONE) this.hit(x + i, y + j, .04, chain); if (spot && x === spot[0] && y === spot[1]) continue; this.hit(x, y, 0, chain); }
      if (spot) { const e = this.at(...spot); if (e.kind) { const k = e.kind; e.kind = 0; this.blast(...spot, k, e.col, 0, chain); } e.pop = 0; e.kind = kind; e.up = .3; e.chain = 0; if (kind === STAR) e.col = 0; this.ev.push({ t: 'made', kind, x: spot[0], y: spot[1], col: g.c }); }
    }
    return true;
  }
  stones(n) { const l = []; let have = this.a.flat().filter(e => e.col === STONE).length; for (let k = 0; k < 40 && n > 0 && have < MAXSTONE; k++) { const x = this.r.int(CW), y = this.r.int(CH), e = this.at(x, y); if (!this.rest(e, y) || e.col === STONE || e.kind) continue; e.col = STONE; e.born = .3; l.push([x, y]); n--; have++; } this.check = true; return l; }
  shuffle() { let n = 0; do { const l = this.a.flat().filter(e => e.col !== STONE && !e.kind), c = this.r.shuffle(l.map(e => e.col)); l.forEach((e, i) => { e.col = n > 30 ? this.r.pick(HUES) : c[i]; e.born = .3; }); } while (n++ < 60 && (!this.moves(1).length || this.a.some((c, x) => c.some((e, y) => e.col !== STONE && this.makes(x, y, e.col))))); this.ev.push({ t: 'mix' }); }
  step(dt) {
    let moved = false; if (this.job) { const l = this.job; this.job = []; for (const j of l) { j.t -= dt; j.p.sw = j.q.sw = Math.max(1e-6, j.t); if (j.t > 0) this.job.push(j); else { this.settle(j); this.dirty = true; } } if (!this.job.length) this.job = null; }
    for (let x = 0; x < CW; x++) {
      const c = this.a[x]; for (let y = c.length - 1; y >= 0; y--) { const e = c[y]; if (e.up > 0) e.up = Math.max(0, e.up - dt); if (e.born > 0) e.born -= dt; if (!e.pop) continue; e.pop -= dt; if (e.pop > 0) continue; c.splice(y, 1); this.ev.push({ t: 'gone', x, y: e.y, col: e.col, was: e.was }); for (let j = y; j < c.length; j++) if (!c[j].pop) c[j].chain = Math.max(c[j].chain, e.chain); c.new = Math.max(c.new ?? 0, e.chain); }
      while (c.length < CH) { const e = this.tile(this.r.pick(HUES), Math.max(CH, (c.at(-1)?.y ?? 0) + 1)); e.chain = c.new ?? 0; c.push(e); } c.new = 0;
      c.forEach((e, y) => { if (e.y > y && !e.pop && !e.sw) { const low = y ? c[y - 1].y + 1 : 0; e.v = Math.min(26, e.v + 74 * dt); e.y = Math.max(y, low, e.y - e.v * dt); moved = true; if (e.y === y) { e.v = 0; this.dirty = true; this.ev.push({ t: 'land', x, y }); } } });
    }
    if (this.dirty) { this.dirty = false; this.match(); for (const c of this.a) c.forEach((e, y) => { if (e.chain && this.rest(e, y)) e.chain = 0; }); this.check = true; }
    if (this.check && !moved && this.still) { this.check = false; if (!this.moves(1).length) this.shuffle(); }
    const ev = this.ev; this.ev = []; return ev;
  }
  str() { let s = ''; for (let y = CH - 1; y >= 0; y--) for (let x = 0; x < CW; x++) { const e = this.a[x][y]; s += e.kind === STAR ? 9 : e.pop ? 0 : e.col; } return s; }
}

export const cascade = {
  id: 'cascade', name: 'Cascade', rule: 'Échange deux formes voisines pour en aligner trois. Quatre ou plus : une arme.', secs: 75, mini: [CW, CH], aim: true,
  client: g => new Cascade(g),
  bot(b) {
    const s = new Sweets(b.seed); let next = 1 + b.rng(), old = 0, k = b.id, fury = 0, at = 0;
    return {
      on(_, d) { if (d.a) { s.stones(d.a); b.snap(s.str()); } },
      tick(t) {
        if (!b.live()) return; const dt = Math.min(.1, old ? t - old : 0); old = t; let ch = false; for (const e of s.step(dt)) { if (e.t === 'atk') { if (!fury) at = t + .4; fury += e.n; } if (e.t !== 'land') ch = true; }
        if (t > next) { const l = s.moves().filter(([x, y, X, Y]) => s.rest(s.at(x, y), y) && s.rest(s.at(X, Y), Y)).sort((p, q) => q[4] - p[4]); if (l.length) { const m = l[b.rng() < b.level ? 0 : b.rng.int(l.length)]; s.swap(m[0], m[1], m[2], m[3]); next = t + 2.3 - b.level * 1.3 + b.rng() * .8; } else next = t + .3; }
        if (ch) { b.score(s.score); b.snap(s.str()); } if (fury && t > at) { const f = b.foes(); if (f.length) b.to(f[k++ % f.length], { a: Math.min(6, fury) }); fury = 0; }
      },
    };
  },
};

// Les formes : une par couleur, posées sur leur tranche.
const cache = new Map();
function path(c, col, r) {
  c.beginPath();
  if (col === 1) c.arc(0, 0, r * .92, 0, 7);
  else if (col === 2) c.roundRect(-r * .8, -r * .8, r * 1.6, r * 1.6, r * .36);
  else if (col === 3) { const q = r * .3; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3, x = Math.cos(a) * r * .78, y = Math.sin(a) * r * .78 + r * .14; c.arc(x, y, q, a - Math.PI / 3, a + Math.PI / 3); } c.closePath(); }
  else if (col === 4) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.moveTo(Math.cos(a) * r * .5 + r * .47, Math.sin(a) * r * .5); c.arc(Math.cos(a) * r * .5, Math.sin(a) * r * .5, r * .47, 0, 7); } c.rect(-r * .4, -r * .4, r * .8, r * .8); }
  else if (col === 5) { c.save(); c.rotate(Math.PI / 4); c.roundRect(-r * .72, -r * .72, r * 1.44, r * 1.44, r * .26); c.restore(); }
  else if (col === 6) { for (let i = 0; i < 6; i++) { const a = i * TAU / 6, b = a + TAU / 12; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(b) * r * .7, Math.sin(b) * r * .7); } c.closePath(); }
  else c.roundRect(-r * .86, -r * .86, r * 1.72, r * 1.72, r * .2);
}
function sprite(col, kind, q) {
  const px = Math.max(8, Math.round(q * Math.min(devicePixelRatio || 1, 2.6))), key = `${col}|${kind}|${px}|${T.dark}`; let v = cache.get(key); if (v) return v;
  v = document.createElement('canvas'); v.width = v.height = px; const c = v.getContext('2d'); c.translate(px / 2, px / 2); sweet(c, px, col, kind);
  if (cache.size > 160) cache.clear(); cache.set(key, v); return v;
}
/** Dessine une forme de côté px autour de l'origine. */
export function sweet(c, px, col, kind = 0) {
  const r = px * .39, d = px * .055, e = Math.max(1.2, px * .1); c.save(); c.translate(0, -d * .5); c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = INK; c.lineWidth = e; if (!col) kind = STAR;
  if (kind === STAR) { c.beginPath(); c.arc(0, d * .6, r + e * .6, 0, 7); c.fill(); HUES.forEach((h, i) => { c.fillStyle = COL[h]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * TAU / 6 - Math.PI / 2, (i + 1) * TAU / 6 - Math.PI / 2); c.fill(); }); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, r * .46, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r * .3, 0, 7); c.fill(); }
  else {
    const f = COL[col], ink = '#fff'; for (const y of [d * 1.5, 0]) { c.save(); c.translate(0, y); path(c, col, r); c.stroke(); c.restore(); } c.save(); c.translate(0, d * 1.5); c.fillStyle = shade(f, -.32); path(c, col, r); c.fill(); c.restore(); c.fillStyle = f; path(c, col, r); c.fill(); c.save(); path(c, col, r); c.clip();
    if (kind === LINE || kind === COLUMN) { c.fillStyle = ink; if (kind === COLUMN) c.rotate(Math.PI / 2); for (const y of [-.44, 0, .44]) c.fillRect(-r * 1.2, y * r - r * .085, r * 2.4, r * .17); }
    else if (col === STONE) { c.strokeStyle = shade(f, -.2); c.lineWidth = r * .22; c.lineCap = 'round'; c.beginPath(); c.moveTo(-r * .36, -r * .36); c.lineTo(r * .36, r * .36); c.moveTo(r * .36, -r * .36); c.lineTo(-r * .36, r * .36); c.stroke(); }
    if (!kind && col !== STONE) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-r * .3, -r * (col === 3 ? .42 : .52), r * .26, r * .13, -.5, 0, 7); c.fill(); }
    c.restore(); if (kind === BOMB) { c.strokeStyle = ink; c.lineWidth = r * .15; c.beginPath(); c.arc(0, col === 3 ? r * .14 : 0, r * .42, 0, 7); c.stroke(); c.fillStyle = ink; c.beginPath(); c.arc(0, col === 3 ? r * .14 : 0, r * .17, 0, 7); c.fill(); }
  }
  c.restore();
}
/** Une forme, centrée en x, y. */
export function candy(c, x, y, q, col, kind = 0, k = 1) { if (k <= 0) return; const s = q * k; c.drawImage(sprite(col, kind, q), x - s / 2, y - s / 2, s, s); }

class Cascade {
  constructor(g) { this.g = g; this.s = new Sweets(g.seed); this.fury = 0; this.beam = []; this.idle = 0; this.layout(); g.snap(this.s.str()); }
  layout() { const A = this.g.area; this.q = Math.min((A.w - 20) / CW, (A.h - 14) / CH, 80); this.x = (A.w - this.q * CW) / 2; this.y = A.y + (A.h - this.q * CH) * .4; }
  mid(x, y) { return { x: this.x + (x + .5) * this.q, y: this.y + (CH - y - .5) * this.q }; }
  cell(p) { const x = Math.floor((p.x - this.x) / this.q), y = CH - 1 - Math.floor((p.y - this.y) / this.q); return x >= 0 && y >= 0 && x < CW && y < CH ? [x, y] : null; }
  down(p) {
    const c = this.cell(p); this.hold = null; if (!c) { this.pick = null; return; } const k = this.pick; if (k && Math.abs(k[0] - c[0]) + Math.abs(k[1] - c[1]) === 1) { this.pick = null; return this.go(...k, ...c); }
    if (this.s.at(...c).col === STONE) { this.g.sfx('tap', { rate: .6, vol: .5 }); return; } this.hold = { c, x: p.x, y: p.y, id: p.id }; this.g.sfx('tap', { rate: 1.2, vol: .35 }); this.g.buzz('tick');
  }
  move(p) { const h = this.hold; if (!h || p.id !== h.id) return; const dx = p.x - h.x, dy = p.y - h.y, m = Math.max(Math.abs(dx), Math.abs(dy)); if (m < this.q * .36) return; const [x, y] = h.c; this.hold = null; this.pick = null; Math.abs(dx) > Math.abs(dy) ? this.go(x, y, x + Math.sign(dx), y) : this.go(x, y, x, y - Math.sign(dy)); }
  up() { if (this.hold) { const c = this.hold.c; this.pick = this.pick && this.pick[0] === c[0] && this.pick[1] === c[1] ? null : c; } this.hold = null; } cancel() { this.hold = null; }
  go(x, y, X, Y) { const g = this.g; this.idle = 0; if (X < 0 || Y < 0 || X >= CW || Y >= CH || !this.s.swap(x, y, X, Y)) { g.sfx('tap', { rate: .7, vol: .5 }); return; } g.sfx('swish', { vol: .35, rate: 1.4 }); g.buzz('click'); }
  on(f, d) { if (!d.a) return; const g = this.g, l = this.s.stones(d.a); for (const c of l) { const p = this.mid(...c); g.fx.ring(p.x, p.y, this.q * .8, STONE); } if (l.length) { g.sfx('hit'); g.buzz('heavy'); g.fx.shake(6 + l.length); } g.snap(this.s.str()); }
  /** Ce que la grille vient de faire : sons, éclats, points. */
  play(e) {
    const g = this.g, q = this.q, now = performance.now(), p = e.x === undefined ? null : this.mid(e.x, e.y);
    if (e.t === 'match') { g.sfx('pop', { rate: .9 + e.chain * .12 }); chord(e.chain * 2 - 2 + (e.n > 3 ? 1 : 0), Math.min(5, e.n - 1), .75); g.buzz(e.chain > 1 || e.n > 3 ? 'heavy' : 'click'); g.gain(e.gain, p.x, p.y, { size: 20 + Math.min(20, e.chain * 5 + e.n), rise: 34 }); if (e.chain > 1) { g.fx.text(g.W / 2, this.y + q * 1.1, `×${e.chain}`, { size: 34 + Math.min(28, e.chain * 7), color: COL[HUES[e.chain % 6]], dur: .8 }); g.fx.shake(3 + e.chain * 2); } }
    if (e.t === 'gone') g.fx.burst(p.x, p.y, e.col || 3, 5, 170, q * .15);
    if (e.t === 'made') { g.fx.ring(p.x, p.y, q * .9, e.col); g.sfx('pick', { rate: 1.2 }); }
    if (e.t === 'back') { g.sfx('tap', { rate: .65, vol: .7 }); }
    if (e.t === 'mix') { g.sfx('swish'); g.fx.text(g.W / 2, this.y + q * CH / 2, 'On mélange', { size: 26 }); }
    if (e.t === 'land') this.landed = true; if (e.t === 'atk') { if (!this.fury) this.when = now + 380; this.fury += e.n; this.from = this.from ?? p; }
    if (e.t === 'blast') { this.beam.push({ ...e, at: now + e.wait * 1000 }); this.from = p; g.sfx(e.k === STAR ? 'splash' : e.k === BOMB ? 'boom' : 'slice', { vol: .85, when: e.wait }); g.buzz('heavy'); g.fx.shake(e.k === STAR || e.big ? 16 : 9); }
  }
  /** Les pierres gagnées partent d'un bloc chez la cible. */
  throw() { const g = this.g, n = Math.min(6, this.fury), f = g.foe(); this.fury = 0; const p = this.from ?? { x: g.W / 2, y: this.y }; this.from = null; if (f === null) return; const e = g.foeAt(f); g.to(f, { a: n }); g.fx.fly(p.x, p.y, e.x, e.y, STONE, n); g.sfx('pass', { vol: .6 }); }
  draw(c, dt, t) {
    const { g, s, q, x: X, y: Y } = this, now = performance.now(), was = s.score;
    if (g.live()) { let ch = false; this.landed = false; for (const e of s.step(dt)) { this.play(e); ch = ch || e.t !== 'land'; } if (this.landed) g.sfx('place', { vol: .22, rate: 1.3 }); if (s.score !== was) g.score(s.score); if (ch) g.snap(s.str()); if (this.fury && now > this.when) this.throw(); if (s.still) { this.idle += dt; if (this.idle > 5 && !this.tip) { const l = s.moves(); this.tip = l.length ? l.reduce((a, m) => m[4] > a[4] ? m : a) : null; } } if (!s.still || this.idle < 5) this.tip = null; }
    board(c, X - 6, Y - 6, q * CW + 12, q * CH + 12, 14); c.fillStyle = T.cell; c.globalAlpha = .5; for (let x = 0; x < CW; x++) for (let y = 0; y < CH; y++) if ((x + y) % 2) { rrect(c, X + x * q + 1, Y + y * q + 1, q - 2, q - 2, q * .14); c.fill(); } c.globalAlpha = 1;
    if (this.pick && s.rest(s.at(...this.pick), this.pick[1])) { const p = this.mid(...this.pick); c.strokeStyle = T.ink; c.lineWidth = 3; rrect(c, p.x - q / 2 + 2, p.y - q / 2 + 2, q - 4, q - 4, q * .2); c.stroke(); } else if (this.pick) this.pick = null;
    c.save(); c.beginPath(); c.rect(X - 6, Y - 6, q * CW + 12, q * CH + 12); c.clip();
    for (let x = 0; x < CW; x++) s.a[x].forEach((e, y) => {
      if (e.y > CH + 1) return; const m = e.sw / SWAP, u = ease.io(m), o = m > 0 ? 1 : 0, px = X + (x + .5 + e.dx * u) * q, py = Y + (CH - e.y - .5 - e.dy * u) * q; let k = 1; if (e.pop && e.pop < POP) { const z = e.pop / POP; k = z > .7 ? 1 + (1 - z) * .6 : z / .7 * 1.18; } if (e.up > 0) k = 1 + Math.sin(e.up / .3 * Math.PI) * .35; if (e.born > 0) k = ease.back(clamp(1 - e.born / .3, 0, 1)); if (o) k *= 1 + Math.sin(m * Math.PI) * .06;
      const held = this.hold?.c[0] === x && this.hold.c[1] === y, tip = this.tip && ((this.tip[0] === x && this.tip[1] === y) || (this.tip[2] === x && this.tip[3] === y)), armed = e.kind && !e.pop; if (held) k *= 1.12; if (armed) k *= 1 + Math.sin(now / 170 + x * 2 + y) * .045; if (tip) k *= 1 + Math.abs(Math.sin(now / 200)) * .13;
      if (!e.col) { c.save(); c.translate(px, py); c.rotate(now / 700); candy(c, 0, 0, q, e.col, e.kind, k); c.restore(); } else candy(c, px, py, q, e.col, e.kind, k);
    });
    this.beam = this.beam.filter(b => {
      const u = (now - b.at) / 330; if (u >= 1) return false; if (u < 0) return true; const p = this.mid(b.x, b.y), a = 1 - u, f = b.col ? COL[b.col] : T.ink, w = q * (.5 + b.big * 2) * a; c.globalAlpha = a; c.fillStyle = T.dark ? '#fff' : f;
      if (b.k === LINE) { const l = q * CW * ease.out(Math.min(1, u * 2.4)); rrect(c, p.x - l, p.y - w / 2, l * 2, w, w / 2); c.fill(); } if (b.k === COLUMN) { const l = q * CH * ease.out(Math.min(1, u * 2.4)); rrect(c, p.x - w / 2, p.y - l, w, l * 2, w / 2); c.fill(); }
      if (b.k === BOMB) { c.strokeStyle = c.fillStyle; c.lineWidth = q * .5 * a; c.beginPath(); c.arc(p.x, p.y, q * (1.6 + b.big) * ease.out(u), 0, 7); c.stroke(); } if (b.k === STAR) { c.strokeStyle = c.fillStyle; c.lineWidth = q * .3 * a; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(p.x, p.y, q * CH * Math.max(0, ease.out(u) - i * .14), 0, 7); c.stroke(); } } c.globalAlpha = 1; return true;
    });
    c.restore();
  }
}
