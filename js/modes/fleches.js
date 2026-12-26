// Les flèches : un nœud de flèches emmêlées. Chacune file droit devant elle, corps compris, si rien ne lui barre la route.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, box, dot, rrect } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { rng, mix, ease } from '../core/util.js';
import { o as O, l as L } from '../core/art.js';

const H = 138, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], HUES = [1, 2, 3, 5, 6, 7, 4], STUN = .5, MAX = 8;
/** Une grille qui se vide toujours : on pose les flèches dans l'ordre inverse des départs. */
export function knot(seed, k) {
  const r = rng(mix(seed, 8600 + k)), W = Math.min(11, 6 + k), Hc = Math.min(14, 8 + k); let best = null; for (let go = 0; go < 8; go++) {
    const a = new Int16Array(W * Hc).fill(-1), l = [], at = (x, y) => x < 0 || y < 0 || x >= W || y >= Hc ? -2 : a[y * W + x], ray = (x, y, d) => { const o = []; for (let u = x + DIR[d][0], v = y + DIR[d][1]; at(u, v) !== -2; u += DIR[d][0], v += DIR[d][1]) { if (at(u, v) !== -1) return null; o.push(v * W + u); } return o; };
    for (let e = 0; e < 400; e++) {
      const c = []; for (let y = 0; y < Hc; y++) for (let x = 0; x < W; x++) if (at(x, y) === -1) for (let d = 0; d < 4; d++) { const b = [x - DIR[d][0], y - DIR[d][1]]; if (at(...b) !== -1) continue; const q = ray(x, y, d); if (q) c.push([q.length + r() * 3.5, x, y, d, q]); } if (!c.length) break;
      c.sort((p, q) => q[0] - p[0]); const [, x, y, d, q] = c[r.int(Math.min(c.length, 5))], want = 2 + r.int(MAX - 2), p = [[x, y], [x - DIR[d][0], y - DIR[d][1]]], used = new Set([...q, y * W + x, p[1][1] * W + p[1][0]]);
      let last = d; while (p.length < want) { const [u, v] = p.at(-1), o = [0, 1, 2, 3].map(i => [i, u - DIR[i][0], v - DIR[i][1]]).filter(([, X, Y]) => at(X, Y) === -1 && !used.has(Y * W + X)); if (!o.length) break; const n = o.find(e => e[0] === last), t = n && r() < .45 ? n : r.pick(o); last = t[0]; p.push([t[1], t[2]]); used.add(t[2] * W + t[1]); }
      const near = new Set(); for (const [u, v] of p) for (const [i, j] of DIR) { const o = at(u + i, v + j); if (o >= 0) near.add(l[o].c); } const free = HUES.filter(h => !near.has(h)); for (const [u, v] of p) a[v * W + u] = l.length; l.push({ p: p.reverse(), d, c: r.pick(free.length ? free : HUES) });
    }
    const full = a.reduce((n, v) => n + (v >= 0), 0) / a.length, val = full * 10 - l.length * .05; if (!best || val > best.val) best = { W, Hc, l, val }; } return best;
}
class Knot extends Play {
  constructor(seed) { super(seed, 8500); this.H = H; this.seed = seed; this.k = -1; this.gone = []; this.next(); }
  next() { this.k++; const { W, Hc, l } = knot(this.seed, this.k); Object.assign(this, { W, Hc, l }); this.z = Math.min(94 / W, (H - 6) / Hc); this.x0 = 50 - W * this.z / 2; this.y0 = H / 2 - Hc * this.z / 2; for (const e of l) e.on = true; this.born = this.t; this.ready = this.t + .3; this.end = 0; this.map(); }
  map() { this.a = new Int16Array(this.W * this.Hc).fill(-1); this.l.forEach((e, i) => { if (e.on) for (const [x, y] of e.p) this.a[y * this.W + x] = i; }); }
  /** Cases libres devant la pointe, et la flèche qui bloque s'il y en a une. */
  ahead(e) { const [dx, dy] = DIR[e.d]; let [x, y] = e.p.at(-1), n = 0; for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= this.W || y >= this.Hc) return { n, o: null }; const i = this.a[y * this.W + x]; if (i >= 0) return { n, o: this.l[i] }; n++; } }
  xy(x, y) { return [this.x0 + (x + .5) * this.z, this.y0 + (y + .5) * this.z]; }
  down(x, y) {
    if (this.t < this.ready || this.end || this.t < (this.stop ?? 0)) return; let o = null, best = this.z * .85; for (const e of this.l) if (e.on) for (const [i, j] of e.p) { const [u, v] = this.xy(i, j), d = Math.hypot(u - x, v - y); if (d < best) { best = d; o = e; } } if (o) this.go(o);
  }
  go(e) {
    const k = this.ahead(e), [x, y] = this.xy(...e.p.at(-1)); if (k.o) { e.bump = { t: this.t, n: k.n + .35 }; k.o.hit = this.t + .05 + k.n * .035; this.stop = this.t + STUN; this.run = 0; this.add(-1, x, y); this.ev.push(['sfx', 'hit', { vol: .7 }, 'twice'], ['shake', 7]); return false; }
    e.on = false; this.map(); this.gone.push({ e, t: this.t }); this.run = this.t - (this.last ?? -9) < 1.5 ? (this.run ?? 0) + 1 : 0; this.last = this.t; this.add(1); this.ev.push(['note', Math.min(14, this.run)], ['sfx', 'swish', { vol: .4, rate: .9 + e.p.length * .04 }]);
    if (!this.l.some(o => o.on)) { this.end = this.t + .85; this.add(5, 50, H * .4); this.ev.push(['say', 'Démêlé', 50, H * .55], ['sfx', 'done', { vol: .7 }, 'heavy']); } return true;
  }
  step(dt) { this.t += dt; if (this.gone.length) this.gone = this.gone.filter(o => this.t - o.t < .9); if (this.end && this.t > this.end) this.next(); }
  auto() { if (this.t < this.ready || this.end || this.t < (this.stop ?? 0)) return; this.mind ??= this.t + lerp(1.7, .5, this.lv) * (.6 + this.rb() * .8); if (this.t < this.mind) return; this.mind = null; const l = this.l.filter(e => e.on); if (!l.length) return; const ok = l.filter(e => !this.ahead(e).o); this.go(this.rb() < (1 - this.lv) * .2 ? this.rb.pick(l) : this.rb.pick(ok)); }
  /** Pour les autres : la couleur, la case de départ et le chemin de chaque flèche encore là. */
  look() { const l = [this.W, this.Hc]; for (const e of this.l) if (e.on) { let q = 1; for (let i = 1; i < e.p.length; i++) q = q * 4 + DIR.findIndex(d => d[0] === e.p[i][0] - e.p[i - 1][0] && d[1] === e.p[i][1] - e.p[i - 1][1]); l.push(e.c * 1000 + e.p[0][1] * 20 + e.p[0][0], q); } return l; }
}
const peek = (c, m, x, y, s) => { const W = m?.[1] ?? 6, Hc = m?.[2] ?? 7, q = s / Math.max(W, Hc), X = x + (s - W * q) / 2, Y = y + (s - Hc * q) / 2; box(c, X, Y, W * q, Hc * q, 4, T.cell); if (!m) return; c.lineCap = c.lineJoin = 'round'; c.lineWidth = Math.max(1.2, q * .5); for (let i = 3; i < m.length; i += 2) { const v = m[i], n = m[i + 1].toString(4).slice(1); let u = v % 1000 % 20, w = v % 1000 / 20 | 0; c.strokeStyle = COL[v / 1000 | 0]; c.beginPath(); c.moveTo(X + (u + .5) * q, Y + (w + .5) * q); for (const d of n) { u += DIR[d][0]; w += DIR[d][1]; c.lineTo(X + (u + .5) * q, Y + (w + .5) * q); } c.stroke(); } };
class Tangle extends Stand {
  /** Une flèche avancée de v cases le long de son chemin, puis tout droit. */
  arrow(c, s, e, v, col, w = .46, tip = 1) {
    const [dx, dy] = DIR[e.d], n = e.p.length - 1, at = k => { if (k >= n) return [e.p[n][0] + dx * (k - n), e.p[n][1] + dy * (k - n)]; const i = Math.floor(k), f = k - i, a = e.p[i], b = e.p[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }, z = s.z, end = n + v, P = k => s.xy(...at(k)); c.strokeStyle = c.fillStyle = col; c.lineWidth = z * w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...P(v)); for (let k = Math.floor(v) + 1; k < end - .12; k++) c.lineTo(...P(k)); const [x, y] = P(end); c.lineTo(x - dx * z * .1, y - dy * z * .1); c.stroke();
    const a = z * .46 * tip, b = z * .44 * tip; c.lineWidth = z * .12; c.beginPath(); c.moveTo(x + dx * a, y + dy * a); c.lineTo(x - dx * a * .35 - dy * b, y - dy * a * .35 + dx * b); c.lineTo(x - dx * a * .35 + dy * b, y - dy * a * .35 - dx * b); c.closePath(); c.fill(); c.stroke();
  }
  world(c, s, t) {
    const n = s.t, D = T.dark, z = s.z; for (let y = 0; y < s.Hc; y++) for (let x = 0; x < s.W; x++) dot(c, ...s.xy(x, y), z * .07, D ? '#3A414C' : '#C9CED6');
    s.l.forEach((e, i) => { if (!e.on) return; const k = ease.out(clamp((n - s.born - (i / s.l.length) * .35) / .3, 0, 1)); if (k <= 0) return; let v = 0, red = 0, w = 0; if (e.bump) { const u = n - e.bump.t, go = .05 + e.bump.n * .035; if (u > go + .3) e.bump = null; else { v = e.bump.n * (u < go ? u / go : 1 - ease.out((u - go) / .3)); red = 1; } } if (e.hit && n > e.hit) { const u = (n - e.hit) / .3; if (u > 1) e.hit = 0; else w = Math.sin(u * 16) * (1 - u) * z * .07; } c.save(); c.translate(w, w); c.globalAlpha = k; this.arrow(c, s, e, v, red ? COL[1] : COL[e.c]); if (red) { c.globalAlpha = .5; const [x, y] = s.xy(...e.p.at(-1)); dot(c, x + DIR[e.d][0] * v * z, y + DIR[e.d][1] * v * z, z * .16, '#fff'); } c.restore(); });
    for (const { e, t: a } of s.gone) { const u = n - a; c.globalAlpha = clamp((.85 - u) * 5, 0, 1); this.arrow(c, s, e, u * 9 + u * u * 34, COL[e.c]); c.globalAlpha = 1; }
  }
}
export const fleches = stand({
  id: 'fleches', name: 'Les flèches', cat: 'tete', secs: 80, peek, rule: 'Touche une flèche : elle file tout droit, si rien ne lui barre la route.',
  how: 'Le même nœud pour tous. Chaque flèche partie vaut un point, un nœud entièrement démêlé cinq de plus, et le suivant est plus grand. Une flèche bloquée cogne : un point de moins et un instant perdu. Suis des yeux la pointe, pas le corps.',
  art: L('M4 20V12H12V5', 'B', 3.4) + `<path d="M12 0.500L16.500 7H7.500Z" fill="#2C54A6"/>` + L('M9 20H19V13', 'R', 3.4) + `<path d="M19 7.500L23 14H15Z" fill="#C5402D"/>` + O(5, 5, 1.300, 'G'), demo: booth(Knot, Tangle, { seed: 4, from: .6, secs: 8, zoom: .72, left: -19 }),
}, Knot, Tangle);
