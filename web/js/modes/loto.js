// Le loto des calculs : une opération sort du boulier, chacun cherche le résultat sur son carton.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q } from '../core/art.js';

const N = 4, POOL = 25, LINES = [...Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => r * N + c)), ...Array.from({ length: N }, (_, c) => Array.from({ length: N }, (_, r) => r * N + c)), [0, 5, 10, 15], [3, 6, 9, 12]];
/** Une opération qui donne n ; h de 0 à 1 : plus ou moins facile. */
const ask = (r, n, h) => {
  const l = []; for (let a = 2; a <= 9; a++) if (n % a === 0 && n / a >= 2 && n / a <= 9) l.push([a, '×', n / a], [n / a, '×', a]); if (l.length && r() < .55 + h * .2) return r.pick(l); const k = r();
  if (n <= 9 && k < .4) { const b = 2 + r.int(3 + Math.round(h * 5)); return [n * b, '÷', b]; } if (n > 4 && k < .72) { const a = 1 + r.int(n - 1); return [Math.max(a, n - a), '+', Math.min(a, n - a)]; } const b = 2 + r.int(6 + Math.round(h * 14)); return [n + b, '\u2212', b];
};
/** Le même tirage pour tous, un carton différent chacun. */
const setup = seed => { const r = rng(mix(seed, 41)), all = r.shuffle([4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 25, 27, 28, 30, 32, 35, 36, 40, 42, 45, 48, 49, 54, 56, 63, 64, 72]).slice(0, POOL); let t = 1; const calls = r.shuffle([...all]).map((n, i) => { const c = { n, q: ask(r, n, i / POOL), at: t }; t += lerp(4.1, 2.5, i / (POOL - 1)); return c; }); return { calls, all, end: t + 1 }; };
const card = (seed, id, all) => rng(mix(seed, 900 + id)).shuffle([...all]).slice(0, N * N).sort((a, b) => a - b).reduce((o, v, i) => { o[(i % N) * N + (i / N | 0)] = v; return o; }, []);
/** Points d'une case bien cochée : deux si l'on a été vif, trois par rangée finie, dix pour le carton plein. */
const gainOf = (on, i, quick) => { let v = quick ? 2 : 1; const done = LINES.filter(l => l.includes(i) && l.every(k => on.has(k))); v += done.length * 3; if (on.size === N * N) v += 10; return [v, done]; };
const SECS = Math.ceil(setup(1).end);
const peek = (c, m, x, y, s, _, id) => { const z = s / N; for (let i = 0; i < N * N; i++) { const on = m && (m >> i) & 1; c.fillStyle = on ? COL[SLOT[id] ?? 2] : T.cell; rrect(c, x + (i % N) * z + 1, y + (i / N | 0) * z + 1, z - 2, z - 2, z * .24); c.fill(); } };
const ball = (c, x, y, r, col, s, size) => { c.fillStyle = COL[col]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.fill(); if (s) text(c, s, x, y + size * .04, size, '#fff', { w: 800, max: r * 1.8 }); };

export const loto = {
  id: 'loto', name: 'Loto', cat: 'calcul', secs: SECS, mini: [1, 1], peek, rule: 'Calcule, puis coche le résultat s\'il est sur ton carton.',
  how: 'Une opération sort toutes les trois secondes. Si son résultat est sur ton carton, touche-le : deux points si tu es vif, un sinon. Une ligne, une colonne ou une diagonale rapporte trois points, le carton plein dix. Se tromper coûte un point.',
  art: Q(1.5, 9, 6, 'B', 1.2) + Q(9, 9, 6, 'Y', 1.2) + Q(16.5, 9, 6, 'B', 1.2) + Q(1.5, 16.500, 6, 'Y', 1.2) + Q(9, 16.500, 6, 'B', 1.2) + Q(16.500, 16.500, 6, 'Y', 1.2) + Q(8.500, .8, 7, 'R', 3.500),
  demo: [5, (c, t) => { const L = [12, 35, 7, 56, 18, 42, 9, 24, 63], q = [['6 × 7', 5], ['4 + 5', 6], ['9 × 7', 8], ['35 ÷ 5', 2]], k = Math.min(3, t / 1.25 | 0), e = t - k * 1.25; ball(c, 50, lerp(-12, 17, ease.out(clamp(e / .3, 0, 1))), 15, [2, 1, 6, 7][k], q[k][0], 9.5); L.forEach((n, i) => { const x = 20 + (i % 3) * 21, y = 37 + (i / 3 | 0) * 21, j = q.findIndex(a => a[1] === i), on = j >= 0 && t > j * 1.25 + .8; if (on) block(c, x, y, 19, 2); else { c.fillStyle = T.cell; rrect(c, x, y, 19, 19, 3.6); c.fill(); } text(c, String(n), x + 9.5, y + 10.2, 9.5, on ? '#fff' : T.ink, { w: 700 }); }); }],
  client: g => new Card(g),
  bot(b) {
    const S = setup(b.seed), L = card(b.seed, b.id, S.all), on = new Set(), jobs = S.calls.flatMap(k => { const i = L.indexOf(k.n), e = b.rng(); if (i < 0) return e < .05 * (1 - b.level) ? [[k.at + 2, -1]] : []; return e < .52 + b.level * .46 ? [[k.at + lerp(3.4, 1.25, b.level) * (.7 + b.rng() * .6), i, k.at]] : []; }).sort((a, b) => a[0] - b[0]); let score = 0;
    return { tick(t) { while (jobs[0] && t >= jobs[0][0]) { const [at, i, from] = jobs.shift(); if (i < 0) score = Math.max(0, score - 1); else { on.add(i); score += gainOf(on, i, at - from < 2)[0]; b.snap([...on].reduce((m, k) => m | 1 << k, 0)); } b.score(score); } } };
  },
};
class Card {
  constructor(g) { this.g = g; const S = setup(g.seed); this.calls = S.calls; this.L = card(g.seed, g.id, S.all); this.on = new Map(); this.bad = new Map(); this.score = 0; this.k = -1; this.lines = []; this.miss = new Map(); }
  get boxes() { const A = this.g.area, land = A.w > A.h * 1.1, w = land ? Math.min(A.h - 8, A.w * .6) : Math.min(A.w - 8, A.h * .66), top = land ? 0 : Math.min(190, A.h - w - 10), W = land ? w + Math.min(230, A.w - w) : w, H = top + w, x = A.x + (A.w - W) / 2, y = A.y + (A.h - H) / 2; return land ? { land, x: x + W - w, y, w, ball: { x: x + (W - w) / 2 - 8, y: A.y + A.h * .4, r: Math.min(74, (W - w) / 2 - 12) } } : { land, x, y: y + top, w, ball: { x: A.x + A.w / 2, y: y + top / 2 - 4, r: Math.min(74, top / 2 - 14) } }; }
  /** Les deux dernières boules comptent encore. */
  heard(t) { return this.calls.filter((c, i) => i <= this.k && i >= this.k - 1 && t >= c.at); }
  down(p) {
    const B = this.boxes, z = B.w / N, i = Math.floor((p.x - B.x) / z), j = Math.floor((p.y - B.y) / z); if (i < 0 || j < 0 || i >= N || j >= N) return; this.tap(j * N + i);
  }
  tap(n) {
    const g = this.g, t = g.t(), now = performance.now(); if (this.on.has(n) || now - (this.bad.get(n) ?? 0) < 500) return; const B = this.boxes, z = B.w / N, x = B.x + (n % N + .5) * z, y = B.y + ((n / N | 0) + .5) * z, k = this.heard(t).find(c => c.n === this.L[n]);
    if (!k) { this.bad.set(n, now); if (this.score > 0) { this.score--; g.gain(-1, x, y - 10, { size: 26, color: COL[1] }); } g.score(this.score); g.sfx('bad'); g.buzz('fall'); return; }
    this.on.set(n, now); const quick = t - k.at < 2, [v, done] = gainOf(new Set(this.on.keys()), n, quick); this.score += v; g.score(this.score); g.snap([...this.on.keys()].reduce((m, k) => m | 1 << k, 0)); g.gain(v, x, y - z * .3, { size: done.length ? 44 : quick ? 30 : 22 }); g.fx.burst(x, y, SLOT[g.id], quick ? 14 : 8, 300, 9); g.note(Math.min(14, this.on.size), { vol: .8 }); g.buzz('click');
    for (const l of done) this.lines.push({ l, t: now }); if (this.on.size === N * N) { chord(5, 6, 1); g.fx.shake(12); g.buzz('heavy'); g.fx.text(B.x + B.w / 2, B.y - 14, 'Carton plein', { size: 34 }); } else if (done.length) { chord(2 + this.lines.length, 4, .8); g.buzz('heavy'); }
  }
  draw(c, dt, t) {
    const g = this.g, now = performance.now(), B = this.boxes, z = B.w / N, R = B.ball; t = Math.max(0, t); let k = -1; while (k + 1 < this.calls.length && t >= this.calls[k + 1].at) k++; if (k !== this.k) { const old = this.calls[k - 2], i = old ? this.L.indexOf(old.n) : -1; if (i >= 0 && !this.on.has(i)) this.miss.set(i, now); this.k = k; if (k >= 0) g.sfx('pop', { vol: .5, rate: .9 }); }
    if (this.pilot && g.live()) for (const q of this.heard(t)) { const i = this.L.indexOf(q.n); if (i >= 0 && !this.on.has(i) && t - q.at > 1.1) this.tap(i); }
    // Le boulier : la boule du moment, la précédente qui s'efface, le temps qui reste autour
    const q = this.calls[k], next = this.calls[k + 1], prev = this.calls[k - 1], col = i => [2, 1, 6, 7, 5][i % 5]; if (prev) { const e = clamp((t - q.at) / .35, 0, 1), u = ease.io(e), r = R.r * lerp(1, .5, u), x = B.land ? R.x : lerp(R.x, R.x - R.r * 1.95, u), y = B.land ? lerp(R.y, R.y + R.r * 1.8, u) : lerp(R.y, R.y + R.r * .45, u); ball(c, x, y, r, col(k - 1), prev.q.join(' '), r * .52); }
    if (q) { const e = t - q.at, u = ease.back(clamp(e / .34, 0, 1)), left = next ? 1 - clamp(e / (next.at - q.at), 0, 1) : 1 - clamp(e / 2.6, 0, 1); c.strokeStyle = T.line; c.lineWidth = 7; c.beginPath(); c.arc(R.x, R.y, R.r + 8, 0, 7); c.stroke(); if (left > 0) { c.strokeStyle = COL[col(k)]; c.lineCap = 'round'; c.beginPath(); c.arc(R.x, R.y, R.r + 8, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); c.stroke(); } ball(c, R.x, R.y - (1 - Math.min(1, u)) * R.r * 1.6, R.r * Math.min(1, .5 + u * .5), col(k), q.q.join(' '), R.r * .54); }
    // Le carton
    c.fillStyle = T.panel; rrect(c, B.x - 4, B.y - 4, B.w + 8, B.w + 8, 18); c.fill(); for (let i = 0; i < N * N; i++) {
      const x = B.x + (i % N) * z + 3.5, y = B.y + (i / N | 0) * z + 3.5, s = z - 7, at = this.on.get(i), bad = now - (this.bad.get(i) ?? -999), dx = bad < 350 ? Math.sin(bad / 22) * 5 * (1 - bad / 350) : 0, m = now - (this.miss.get(i) ?? -9999); c.fillStyle = bad < 350 ? COL[1] : T.cell; rrect(c, x + dx, y, s, s, s * .18); c.fill(); if (m < 900) { c.strokeStyle = T.sub; c.globalAlpha = 1 - m / 900; c.lineWidth = 3; rrect(c, x + 2, y + 2, s - 4, s - 4, s * .16); c.stroke(); c.globalAlpha = 1; }
      if (at) { const u = ease.back(clamp((now - at) / 220, 0, 1)), l = this.lines.find(l => l.l.includes(i) && now - l.t < 700), h = l ? Math.sin(clamp((now - l.t - l.l.indexOf(i) * 70) / 300, 0, 1) * Math.PI) * 7 : 0, w = s * u; block(c, x + (s - w) / 2, y + (s - w) / 2 - h, w, SLOT[g.id]); text(c, String(this.L[i]), x + s / 2, y + s / 2 + 2 - h, s * .4, onColor(g.id), { w: 800 }); } else text(c, String(this.L[i]), x + s / 2 + dx, y + s / 2 + 2, s * .4, bad < 350 ? '#fff' : T.ink, { w: 700 });
    }
  }
}
