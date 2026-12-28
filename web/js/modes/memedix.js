import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box, line } from '../core/mini.js';
import { Rush, shot, struck } from './coups.js';

/* ---------- Même ou dix ----------
 * Deux chiffres partent s'ils sont égaux ou s'ils font dix, et s'ils se voient : rien entre eux, en ligne, en colonne, en diagonale ou au fil de la lecture.
 * Plus ils se voient de loin, plus ils rapportent. Une case à -1 est une pierre envoyée par un autre : elle bouche la vue. */
const W = 9, MAX = 8, SECS = 80, FAR = 5;
export class Pairs {
  constructor(seed) { this.seed = seed; this.k = 0; this.score = 0; this.id = 0; this.rb = rng(mix(seed, 5599)); this.fill(); }
  row() { const r = rng(mix(this.seed, 5600 + this.k++)); const c = Array.from({ length: W }, () => 1 + r.int(9)); return { c, g: c.map(() => r() < .055), id: this.id++ }; }
  fill() { do this.l = Array.from({ length: 5 }, () => this.row()); while (this.moves(9).length < 9); }
  at(i) { return this.l[i / W | 0]?.c[i % W] ?? 0; }
  /** Ces deux cases se voient-elles ? */
  link(i, j) {
    if (i === j) return false; if (i > j) [i, j] = [j, i]; const a = this.at(i), b = this.at(j); if (!(a > 0 && b > 0) || a !== b && a + b !== 10) return false; let ok = true; for (let k = i + 1; k < j; k++) if (this.at(k)) { ok = false; break; } if (ok) return true;
    const x = i % W, y = i / W | 0, X = j % W, Y = j / W | 0, dx = Math.sign(X - x), dy = Math.sign(Y - y); if (X !== x && Y !== y && Math.abs(X - x) !== Math.abs(Y - y)) return false; for (let u = x + dx, v = y + dy; u !== X || v !== Y; u += dx, v += dy) if (this.at(v * W + u)) return false; return true;
  }
  moves(max = 99) { const l = [], n = this.l.length * W; for (let i = 0; i < n; i++) if (this.at(i) > 0) for (let j = i + 1; j < n; j++) if (this.link(i, j)) { l.push([i, j]); if (l.length >= max) return l; } return l; }
  /** Combien de cases vides entre les deux : la distance paie. */
  gap(i, j) { const dx = Math.abs(i % W - j % W), dy = Math.abs((i / W | 0) - (j / W | 0)), d = dx && dy && dx !== dy ? Math.abs(i - j) : Math.max(dx, dy); return Math.min(FAR, Math.max(0, (d > W ? 3 : d) - 1)); }
  gold(i) { return !!this.l[i / W | 0]?.g[i % W]; }
  worth(i, j) { return 2 + this.gap(i, j) + (this.gold(i) ? 3 : 0) + (this.gold(j) ? 3 : 0); }
  /** Deux pierres tombent sur des chiffres. */
  recv() { const o = [...Array(this.l.length * W).keys()].filter(i => this.at(i) > 0 && !this.gold(i)), l = []; while (l.length < 2 && o.length > 4) { const i = o.splice(this.rb.int(o.length), 1)[0]; this.l[i / W | 0].c[i % W] = -1; l.push(i); } this.feed(); return l; }
  take(i, j, x2 = 1) {
    const v = this.worth(i, j) * x2, broke = []; for (const k of [i, j]) this.l[k / W | 0].c[k % W] = 0; for (const k of [i, j]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const x = k % W + a, y = (k / W | 0) + b; if (x >= 0 && x < W && this.l[y]?.c[x] === -1) { this.l[y].c[x] = 0; broke.push(y * W + x); } } this.score += v; const n = this.l.length; this.l = this.l.filter(r => r.c.some(v => v > 0)); const rows = n - this.l.length; this.score += rows * 3 * x2; return { v, broke, rows, ...this.feed(x2) };
  }
  /** Plus rien à prendre : des lignes neuves. */
  feed(x2 = 1) {
    let more = 0, fresh = false;
    while (!this.moves(1).length) { if (this.l.length + 3 > MAX || !this.l.length) { this.fill(); this.score += 5 * x2; fresh = true; break; } for (let e = 0; e < 3; e++) this.l.push(this.row()); more += 3; } return { more, fresh };
  }
  str() { let s = ''; for (let i = 0; i < W * MAX; i++) { const v = this.at(i); s += v < 0 ? 8 : v ? 1 + v % 7 : 0; } return s; }
}
export const memedix = {
  id: 'memedix', name: 'Même ou dix', cat: 'calcul', secs: SECS, mini: [W, MAX], aim: true, rule: 'Touche deux chiffres égaux, ou qui font dix. Rien ne doit les séparer.',
  how: 'Touche un chiffre, puis l\'autre, ou glisse de l\'un à l\'autre. Il faut qu\'ils se touchent ou qu\'il n\'y ait que du vide entre eux : en ligne, en colonne, en diagonale, ou de la fin d\'une ligne au début de la suivante. Une paire vaut deux points, et un de plus par case vide franchie : creuse des trous, puis tire de loin. Un chiffre doré vaut trois de plus. Une ligne vidée rapporte trois points et jette deux pierres chez un autre : elles bouchent la vue jusqu\'à ce qu\'on prenne un chiffre à côté.',
  art: Q(2, 2, 8.6, 'B', 1.8) + Q(13.4, 13.4, 8.6, 'B', 1.8) + Q(13.4, 2, 8.6, 'G', 1.8) + Q(2, 13.4, 8.6, 'G', 1.8) + L('M9.500 9.500L14.500 14.500', 'Y', 2.6),
  client: g => new Match(g),
  bot(b) {
    const s = new Pairs(b.seed); let at = 2.4; return {
      on(_, d) { if (d?.a) { s.recv(); b.snap(s.str()); } },
      tick(t) { if (t < at || !b.live()) return; at = t + (3.5 - b.level * 2.2) * (.6 + b.rng() * .8); const m = s.moves(30); if (!m.length) return; const k = Array.from({ length: 1 + Math.round(b.level * 3) }, () => b.rng.pick(m)).sort((p, q) => s.worth(...q) - s.worth(...p))[0], r = s.take(...k, t > SECS - 15 ? 2 : 1); b.score(s.score); b.snap(s.str()); if (r.rows) { const f = b.foes(); if (f.length) b.to(b.rng.pick(f), { a: 1 }); } },
    };
  },
};
class Match {
  constructor(g) { this.g = g; this.s = new Pairs(g.seed); this.y = new Map(); this.sel = null; this.fly = []; this.born = performance.now(); this.last = 0; this.rush = new Rush(g, SECS); this.start(); g.snap?.(this.s.str()); }
  start() { this.s.l.forEach((r, i) => { if (!this.y.has(r.id)) this.y.set(r.id, { y: i, t: performance.now() + i * 40 }); }); }
  layout() { const A = this.g.area; this.q = Math.min((A.w - 20) / W, (A.h - 12) / MAX, 66); this.x = (A.x ?? 0) + (A.w - this.q * W) / 2; this.Y = A.y + (A.h - this.q * MAX) * .4; }
  cell(p) { const x = Math.floor((p.x - this.x) / this.q), y = Math.floor((p.y - this.Y) / this.q); return x < 0 || x >= W || y < 0 || y >= this.s.l.length ? -1 : y * W + x; }
  mid(i) { const r = this.s.l[i / W | 0]; return [this.x + (i % W + .5) * this.q, this.Y + ((this.y.get(r?.id)?.y ?? (i / W | 0)) + .5) * this.q]; }
  on(f, d) { if (!d?.a) return; const g = this.g, l = this.s.recv(), c = this.mid(l[0] ?? 0); struck(g, f, { x: c[0], y: c[1] }); for (const i of l) { const [x, y] = this.mid(i); g.fx.burst(x, y, 8, 8, 200, this.q * .16); } this.sel = null; this.start(); g.snap(this.s.str()); }
  down(p) { const i = this.cell(p), g = this.g; if (i < 0 || !(this.s.at(i) > 0)) { this.sel = null; return; } if (this.sel !== null && this.sel !== i && this.s.link(this.sel, i)) { this.go(this.sel, i); return; } this.sel = this.sel === i ? null : i; this.from = { i, id: p.id }; g.sfx('tap', { vol: .5 }); g.buzz('tick'); }
  up(p) { const f = this.from; this.from = null; if (!f || f.id !== p.id || this.sel !== f.i) return; const i = this.cell(p); if (i < 0 || i === f.i || !(this.s.at(i) > 0)) return; if (this.s.link(f.i, i)) this.go(f.i, i); else { this.sel = null; this.no = performance.now(); this.g.sfx('tap', { rate: .7, vol: .6 }); } }
  cancel() { this.from = null; }
  go(i, j) {
    const g = this.g, s = this.s, n = performance.now(), a = this.mid(i), b = this.mid(j), va = s.at(i), vb = s.at(j); this.sel = this.from = null; this.fly.push({ a, b, va, vb, t: n }); const far = s.gap(i, j), shine = s.gold(i) || s.gold(j), old = this.s.l, k = s.take(i, j, this.rush.k); this.run = n - this.last < 2600 ? (this.run ?? 0) + 1 : 0; this.last = n; g.score(s.score); g.gain(k.v + k.rows * 3 * this.rush.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 8, { size: Math.min(48, 20 + far * 3 + k.rows * 12), color: shine ? COL[3] : undefined }); if (far > 2) g.sfx('zap', { vol: .35, rate: 1 + far * .08 }); if (k.broke.length) g.sfx('hit', { vol: .4 }); g.note(Math.min(14, this.run), { vol: .8 }); g.buzz('click');
    if (k.rows) { shot(g, { x: g.W / 2, y: (a[1] + b[1]) / 2 }); chord(4, 4, .8); g.sfx('done', { vol: .4 }); g.buzz('heavy'); for (const r of old) if (!s.l.includes(r)) { const y = this.Y + ((this.y.get(r.id)?.y ?? 0) + .5) * this.q; for (let x = 0; x < W; x++) g.fx.burst(this.x + (x + .5) * this.q, y, SLOT[g.id], 3, 190, this.q * .16); } } if (k.fresh) { g.fx.text(this.x + this.q * W / 2, this.Y + this.q * 3, 'Nouvelle grille +5', { size: 26, dur: 1.4 }); g.sfx('swish'); this.y.clear(); } else if (k.more) g.sfx('swish', { vol: .6 }); this.start(); g.snap(s.str());
  }
  draw(c, dt, t) { if (this.pilot && this.g.live() && performance.now() > (this.pn ?? 0)) { this.pn = performance.now() + 900; const m = this.s.moves().sort((p, q) => this.s.worth(...q) - this.s.worth(...p))[0]; if (m) this.go(...m); } this.rush.look(t); this.paint(c, dt, t); this.rush.draw(c, this.g.W - 34, this.Y - 24); }
  paint(c, dt) {
    const { q, s } = this, n = performance.now(), sel = this.sel !== null && s.at(this.sel) ? this.sel : null; box(c, this.x - 6, this.Y - 6, q * W + 12, q * MAX + 12, 12, T.panel); s.l.forEach((r, y) => {
      const e = this.y.get(r.id); if (!e) return; e.y = lerp(e.y, y, Math.min(1, dt * 14)); r.c.forEach((v, x) => { const k = ease.back(clamp((n - e.t - x * 14) / 240, 0, 1)); if (k <= .02) return; const i = y * W + x, X = this.x + x * q, Y = this.Y + e.y * q, z = (q - 3) * k, o = (q - z) / 2; if (!v) { c.globalAlpha = .28; box(c, X + q * .38, Y + q * .38, q * .24, q * .24, q * .08, T.line); c.globalAlpha = 1; return; } const on = i === sel; if (v < 0) { box(c, X + o, Y + o, z, z, q * .17, COL[8]); line(c, T.panel, q * .07, [X + q * .32, Y + q * .24], [X + q * .54, Y + q * .44], [X + q * .42, Y + q * .58], [X + q * .66, Y + q * .8]); return; } const au = r.g[x]; box(c, X + o, Y + o, z, z, q * .17, on ? T.ink : au ? COL[3] : T.cell); text(c, String(v), X + q / 2, Y + q * .53, q * .52 * k, on ? T.bg : au ? '#16181D' : T.ink, { w: 700 }); });
    });
    // Un coup de pouce : après huit secondes sans rien trouver, une paire frémit
    if (!this.demo && this.g.live() && n - Math.max(this.last, this.born + 3000) > 8000) { const m = s.moves(1)[0]; if (m && n % 1600 < 500) for (const i of m) { const [x, y] = this.mid(i), k = Math.sin((n % 1600) / 500 * Math.PI); c.globalAlpha = k * .9; c.strokeStyle = COL[3]; c.lineWidth = 3; c.beginPath(); c.roundRect(x - q / 2 + 1.5, y - q / 2 + 1.5, q - 3, q - 3, q * .17); c.stroke(); c.globalAlpha = 1; } }
    this.fly = this.fly.filter(e => n - e.t < 300); for (const e of this.fly) { const k = (n - e.t) / 300, z = (q - 3) * (1 - ease.out(k) * .8), col = COL[SLOT[this.g.id]]; c.globalAlpha = 1 - k; line(c, col, q * .16, e.a, e.b); for (const [p, v] of [[e.a, e.va], [e.b, e.vb]]) { box(c, p[0] - z / 2, p[1] - z / 2, z, z, z * .17, col); text(c, String(v), p[0], p[1] + z * .03, z * .52, '#fff', { w: 700 }); } c.globalAlpha = 1; }
  }
}
{ let v = null, was = 1e9, at = 0, m = null; memedix.demo = [6, (c, t) => { const none = () => { }; if (t < was) { v = Object.create(Match.prototype); Object.assign(v, { g: { id: 1, score: none, gain: none, note: none, buzz: none, sfx: none, snap: none, live: () => false, fx: { burst: none, text: none, fly: none } }, s: new Pairs(21), y: new Map(), sel: null, fly: [], born: 0, last: 0, demo: true, q: 100 / 6.2, x: 1.6, Y: 8 }); v.start(); for (const e of v.y.values()) e.t = 0; at = .5; m = null; } const dt = clamp(t - was, 0, .1); was = t;
  if (!m && t > at) { const l = v.s.moves(60).filter(e => e.every(i => i % W < 6)); m = l[(t * 7 | 0) % l.length]; v.sel = m?.[0] ?? null; at = t; } if (m && t > at + .45) { v.s.link(...m) && quiet(v, m); m = null; at = t + .35; } v.paint(c, dt); }]; }
const quiet = (v, [i, j]) => { const n = performance.now(); v.fly.push({ a: v.mid(i), b: v.mid(j), va: v.s.at(i), vb: v.s.at(j), t: n }); v.sel = null; v.s.take(i, j); v.start(); };
