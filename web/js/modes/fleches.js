// Les flèches : un nœud de flèches emmêlées. Chacune file droit devant elle, corps compris, si rien ne lui barre la route.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot } from '../core/stand.js';
import { line } from '../core/mini.js';
import { shade } from '../core/theme.js';
import { rng, mix, ease, drawn } from '../core/util.js';
import { o as O, l as L } from '../core/art.js';

const H = 138, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], HUES = [1, 2, 5, 6, 4], STUN = .5, MAX = 8, STREAK = 8;
/** Les silhouettes d'un nœud, de -1 à 1 en largeur et en hauteur. */
const SHAPE = [() => true, (u, v) => Math.abs(u) + Math.abs(v) < 1.18, (u, v) => u * u + v * v < 1.12, (u, v) => u * u + v * v > .16, (u, v) => Math.abs(u) < .5 || Math.abs(v) < .42, (u, v) => { const y = -v * 1.15 + .1, x = u * 1.12; return (x * x + y * y - .82) ** 3 - x * x * y * y * y * 1.4 < 0; }, (u, v) => Math.abs(u) > Math.abs(v) * .9 - .32 && !(Math.abs(u) > .98 && Math.abs(v) < .3) || Math.abs(v) > .62, (u, v) => Math.abs(u) > .34 || Math.abs(v) < .34, (u, v) => u + v < .75 && u + v > -.95, (u, v) => v < 0 ? Math.abs(u) < 1.12 + v : Math.abs(u) < .56, (u, v) => (u > 0) === (v > 0) || Math.abs(u) < .4 || Math.abs(v) < .3, (u, v) => Math.abs(v) > .3 || Math.abs(u) < .36];
/** Une grille qui se vide toujours : on pose les flèches dans l'ordre inverse des départs. */
export function knot(seed, k) {
  const r = rng(mix(seed, 8600 + k)), W = Math.min(11, 6 + k), Hc = Math.min(14, 8 + k), form = SHAPE[drawn(seed, SHAPE.length, 6, 8601)[k % 6]], out = []; for (let y = 0; y < Hc; y++) for (let x = 0; x < W; x++) if (k && !form((x + .5) / W * 2 - 1, (y + .5) / Hc * 2 - 1)) out.push(y * W + x); let best = null; for (let go = 0; go < 8; go++) {
    const a = new Int16Array(W * Hc).fill(-1), l = []; for (const i of out) a[i] = -3; const at = (x, y) => x < 0 || y < 0 || x >= W || y >= Hc ? -2 : a[y * W + x], ray = (x, y, d) => { const o = []; for (let u = x + DIR[d][0], v = y + DIR[d][1]; at(u, v) !== -2; u += DIR[d][0], v += DIR[d][1]) { if (at(u, v) >= 0) return null; o.push(v * W + u); } return o; };
    for (let e = 0; e < 400; e++) {
      const c = []; for (let y = 0; y < Hc; y++) for (let x = 0; x < W; x++) if (at(x, y) === -1) for (let d = 0; d < 4; d++) { const b = [x - DIR[d][0], y - DIR[d][1]]; if (at(...b) !== -1) continue; const q = ray(x, y, d); if (q) c.push([q.length + r() * 3.5, x, y, d, q]); } if (!c.length) break;
      c.sort((p, q) => q[0] - p[0]); const [, x, y, d, q] = c[r.int(Math.min(c.length, 5))], want = 2 + r.int(MAX - 2), p = [[x, y], [x - DIR[d][0], y - DIR[d][1]]], used = new Set([...q, y * W + x, p[1][1] * W + p[1][0]]);
      let last = d; while (p.length < want) { const [u, v] = p.at(-1), o = [0, 1, 2, 3].map(i => [i, u - DIR[i][0], v - DIR[i][1]]).filter(([, X, Y]) => at(X, Y) === -1 && !used.has(Y * W + X)); if (!o.length) break; const n = o.find(e => e[0] === last), t = n && r() < .45 ? n : r.pick(o); last = t[0]; p.push([t[1], t[2]]); used.add(t[2] * W + t[1]); }
      const near = new Set(); for (const [u, v] of p) for (const [i, j] of DIR) { const o = at(u + i, v + j); if (o >= 0) near.add(l[o].c); } const free = HUES.filter(h => !near.has(h)); for (const [u, v] of p) a[v * W + u] = l.length; l.push({ p: p.reverse(), d, c: r.pick(free.length ? free : HUES) });
    }
    const full = a.reduce((n, v) => n + (v >= 0), 0) / (a.length - out.length), val = full * 10 - l.length * .05; if (!best || val > best.val) best = { W, Hc, l, val, out }; }
  // Les rares : la clé part toujours avant son cadenas dans l'ordre prévu, donc le nœud se vide toujours ; la mèche brûle ; la dorée rapporte
  const l = best.l, n = l.length, u = r(), i = r.int(Math.max(1, n >> 1)), j = i + 1 + r.int(Math.max(1, n - i - 1)), m = r.int(n), g = r.int(n), w = r(); if (k && u < .7 && j < n) { l[i].lock = j; l[j].key = i; } if (k && (w < .6 || u >= .7) && l[m].lock === undefined && l[m].key === undefined) { l[m].fuse = 8 + k + r.int(5); l[m].c = 7; } else if (l[g].lock === undefined && l[g].key === undefined) { l[g].gold = 1; l[g].c = 3; } return best;
}
class Knot extends Play {
  constructor(seed) { super(seed, 8500); this.H = H; this.seed = seed; this.k = -1; this.gone = []; this.next(); }
  next() { this.k++; const { W, Hc, l, out } = knot(this.seed, this.k); Object.assign(this, { W, Hc, l, hole: new Set(out) }); this.ice = new Map(); this.z = Math.min(94 / W, (H - 6) / Hc); this.x0 = 50 - W * this.z / 2; this.y0 = H / 2 - Hc * this.z / 2; for (const e of l) e.on = true; this.born = this.t; this.ready = this.t + .3; this.end = 0; this.map(); }
  map() { this.a = new Int16Array(this.W * this.Hc).fill(-1); this.l.forEach((e, i) => { if (e.on) for (const [x, y] of e.p) this.a[y * this.W + x] = i; }); }
  /** Cases libres devant la pointe, et la flèche qui bloque s'il y en a une. */
  ahead(e) { const [dx, dy] = DIR[e.d]; let [x, y] = e.p.at(-1), n = 0; for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= this.W || y >= this.Hc) return { n, o: null }; const i = this.a[y * this.W + x]; if (i >= 0) return { n, o: this.l[i] }; n++; } }
  xy(x, y) { return [this.x0 + (x + .5) * this.z, this.y0 + (y + .5) * this.z]; }
  down(x, y) {
    if (this.t < this.ready || this.end || this.t < (this.stop ?? 0)) return; let o = null, best = this.z * .85; for (const e of this.l) if (e.on) for (const [i, j] of e.p) { const [u, v] = this.xy(i, j), d = Math.hypot(u - x, v - y); if (d < best) { best = d; o = e; } } if (o) this.go(o);
  }
  /** Une flèche gelée par un autre : il faut d'abord casser la glace. */
  recv() { const l = this.l.filter(e => e.on && !this.ice.has(e)); this.rb.shuffle(l); for (const e of l.slice(0, 2)) this.ice.set(e, this.t); if (l.length) this.ev.push(['say', 'Gelées', 50, H * .5]); }
  /** Combien de temps il reste à la mèche, de 1 à 0. */
  left(e) { return clamp(1 - (this.t - this.ready) / e.fuse, 0, 1); }
  shut(e) { return e.lock !== undefined && this.l[e.lock].on; }
  go(e) {
    const k = this.ahead(e), [x, y] = this.xy(...e.p.at(-1)); if (this.ice.has(e)) { this.ice.delete(e); this.ev.push(['burst', 5, x, y, 12, 260, 8], ['sfx', 'crash', { vol: .4, rate: 1.7 }, 'click']); return false; }
    if (this.shut(e)) { e.hit = this.t; this.l[e.lock].hit = this.t; this.ev.push(['sfx', 'tap', { vol: .6, rate: .7 }, 'twice']); return false; } if (k.o) { e.bump = { t: this.t, n: k.n + .35 }; k.o.hit = this.t + .05 + k.n * .035; this.stop = this.t + STUN; this.run = 0; this.chain = 0; this.add(-1, x, y); this.ev.push(['sfx', 'hit', { vol: .7 }, 'twice'], ['shake', 7]); return false; }
    e.on = false; this.map(); this.gone.push({ e, t: this.t }); this.run = this.t - (this.last ?? -9) < 1.5 ? (this.run ?? 0) + 1 : 0; this.last = this.t; const extra = e.fuse && this.left(e) > 0 ? 5 : e.gold ? 3 : 0; this.add(1 + extra, ...extra ? [x, y] : []); if (extra) this.ev.push(['burst', e.c, x, y, 14, 300, 9]); if (e.key !== undefined) this.ev.push(['burst', 3, ...this.xy(...this.l[e.key].p.at(-1)), 10, 240, 8], ['sfx', 'pick', { vol: .7, rate: .8 }]); this.chain = (this.chain ?? 0) + 1; if (this.chain % STREAK === 0) this.ev.push(['send', 1]); this.ev.push(['note', Math.min(14, this.run)], ['sfx', 'swish', { vol: .4, rate: .9 + e.p.length * .04 }]);
    if (!this.l.some(o => o.on)) { this.end = this.t + .85; this.add(5, 50, H * .4); this.ev.push(['say', 'Démêlé', 50, H * .55], ['sfx', 'done', { vol: .7 }, 'heavy']); } return true;
  }
  step(dt) { this.t += dt; if (this.gone.length) this.gone = this.gone.filter(o => this.t - o.t < .9); if (this.end && this.t > this.end) this.next(); }
  auto() { if (this.t < this.ready || this.end || this.t < (this.stop ?? 0)) return; this.mind ??= this.t + lerp(1.7, .5, this.lv) * (.6 + this.rb() * .8); if (this.t < this.mind) return; this.mind = null; const l = this.l.filter(e => e.on); if (!l.length) return; const ok = l.filter(e => !this.ahead(e).o && !this.shut(e)); if (!ok.length) return; const hot = ok.find(e => e.fuse || e.key !== undefined); if (hot && this.rb() < this.lv) return void this.go(hot); this.go(this.rb() < (1 - this.lv) * .2 ? this.rb.pick(l) : this.rb.pick(ok)); }
  /** Pour les autres : la couleur, la case de départ et le chemin de chaque flèche encore là. */
  look() { const l = [this.W, this.Hc]; for (const e of this.l) if (e.on) { let q = 1; for (let i = 1; i < e.p.length; i++) q = q * 4 + DIR.findIndex(d => d[0] === e.p[i][0] - e.p[i - 1][0] && d[1] === e.p[i][1] - e.p[i - 1][1]); l.push((this.shut(e) ? 8 : e.c) * 1000 + e.p[0][1] * 20 + e.p[0][0], q); } return l; }
}
const peek = (c, m, x, y, s) => { const W = m?.[1] ?? 6, Hc = m?.[2] ?? 7, q = s / Math.max(W, Hc), X = x + (s - W * q) / 2, Y = y + (s - Hc * q) / 2; box(c, X, Y, W * q, Hc * q, 4, T.cell); if (!m) return; c.lineCap = c.lineJoin = 'round'; c.lineWidth = Math.max(1.2, q * .5); for (let i = 3; i < m.length; i += 2) { const v = m[i], n = m[i + 1].toString(4).slice(1); let u = v % 1000 % 20, w = v % 1000 / 20 | 0; c.strokeStyle = COL[v / 1000 | 0]; c.beginPath(); c.moveTo(X + (u + .5) * q, Y + (w + .5) * q); for (const d of n) { u += DIR[d][0]; w += DIR[d][1]; c.lineTo(X + (u + .5) * q, Y + (w + .5) * q); } c.stroke(); } };
class Tangle extends Stand {
  /** Une flèche avancée de v cases le long de son chemin, puis tout droit. */
  arrow(c, s, e, v, col, w = .46, tip = 1) {
    const [dx, dy] = DIR[e.d], n = e.p.length - 1, at = k => { if (k >= n) return [e.p[n][0] + dx * (k - n), e.p[n][1] + dy * (k - n)]; const i = Math.floor(k), f = k - i, a = e.p[i], b = e.p[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }, z = s.z, end = n + v, P = k => s.xy(...at(k)); c.strokeStyle = c.fillStyle = col; c.lineWidth = z * w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...P(v)); for (let k = Math.floor(v) + 1; k < end - .12; k++) c.lineTo(...P(k)); const [x, y] = P(end); c.lineTo(x - dx * z * .1, y - dy * z * .1); c.stroke();
    const a = z * .46 * tip, b = z * .44 * tip; c.lineWidth = z * .12; c.beginPath(); c.moveTo(x + dx * a, y + dy * a); c.lineTo(x - dx * a * .35 - dy * b, y - dy * a * .35 + dx * b); c.lineTo(x - dx * a * .35 + dy * b, y - dy * a * .35 - dx * b); c.closePath(); c.fill(); c.stroke();
  }
  world(c, s, t) {
    const n = s.t, D = T.dark, z = s.z; for (let y = 0; y < s.Hc; y++) for (let x = 0; x < s.W; x++) if (!s.hole.has(y * s.W + x)) dot(c, ...s.xy(x, y), z * .07, D ? '#3A414C' : '#C9CED6');
    s.l.forEach((e, i) => { if (!e.on) return; const k = ease.out(clamp((n - s.born - (i / s.l.length) * .35) / .3, 0, 1)); if (k <= 0) return; let v = 0, red = 0, w = 0; if (e.bump) { const u = n - e.bump.t, go = .05 + e.bump.n * .035; if (u > go + .3) e.bump = null; else { v = e.bump.n * (u < go ? u / go : 1 - ease.out((u - go) / .3)); red = 1; } } if (e.hit && n > e.hit) { const u = (n - e.hit) / .3; if (u > 1) e.hit = 0; else w = Math.sin(u * 16) * (1 - u) * z * .07; } c.save(); c.translate(w, w); c.globalAlpha = k; const shut = s.shut(e); this.arrow(c, s, e, v, red ? COL[1] : shut ? COL[8] : COL[e.c]); this.extra(c, s, e, v, shut, n); if (red) { c.globalAlpha = .5; const [x, y] = s.xy(...e.p.at(-1)); dot(c, x + DIR[e.d][0] * v * z, y + DIR[e.d][1] * v * z, z * .16, '#fff'); } c.restore(); });
    for (const { e, t: a } of s.gone) { const u = n - a; c.globalAlpha = clamp((.85 - u) * 5, 0, 1); this.arrow(c, s, e, u * 9 + u * u * 34, COL[e.c]); c.globalAlpha = 1; }
    // La série : huit flèches de suite, et deux gèlent chez un autre
    const k = (s.chain ?? 0) % STREAK; if (!this.demo) for (let i = 0; i < STREAK; i++) dot(c, 50 + (i - (STREAK - 1) / 2) * 4.6, H - 2.6, i < k ? 1.5 : 1.05, i < k ? COL[SLOT[this.g.id]] : T.line);
  }
  /** Ce qui se pose sur une flèche rare : mèche qui brûle, étoile, clé, cadenas, glace. */
  extra(c, s, e, v, shut, n) {
    const z = s.z, [x, y] = s.xy(...e.p[0]), ink = '#16181D'; if (e.fuse && s.left(e) > 0) { const m = e.p.length - 1, u = (1 - s.left(e)) * m, i = Math.min(m - 1, Math.floor(u)), P = [lerp(e.p[i][0], e.p[i + 1][0], u - i), lerp(e.p[i][1], e.p[i + 1][1], u - i)]; c.strokeStyle = T.dark ? '#5B6371' : '#8D96A5'; c.lineWidth = z * .46; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y); for (let j = 1; j <= i; j++) c.lineTo(...s.xy(...e.p[j])); const [X, Y] = s.xy(...P); c.lineTo(X, Y); c.stroke(); const b = Math.sin(n * 31) * z * .05; dot(c, X, Y, z * .4 + b, COL[1]); dot(c, X, Y, z * .25 - b, COL[3]); }
    else if (e.gold) { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = z * (i % 2 ? .12 : .28), b = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } c.fill(); }
    if (e.key !== undefined && s.l[e.key].on) { dot(c, x, y, z * .46, COL[3]); c.strokeStyle = ink; c.lineWidth = z * .1; c.lineCap = 'round'; c.beginPath(); c.arc(x - z * .13, y, z * .12, 0, 7); c.moveTo(x, y); c.lineTo(x + z * .28, y); c.moveTo(x + z * .2, y); c.lineTo(x + z * .2, y + z * .13); c.stroke(); }
    if (shut) { dot(c, x, y, z * .46, ink); c.strokeStyle = COL[3]; c.lineWidth = z * .09; c.beginPath(); c.arc(x, y - z * .06, z * .13, Math.PI, 0); c.stroke(); box(c, x - z * .2, y - z * .06, z * .4, z * .3, z * .06, COL[3]); }
    const f = s.ice.get(e); if (f !== undefined) { const k = clamp((n - f) / .2, 0, 1); for (const [a, b] of e.p) { const [X, Y] = s.xy(a, b), w = z * .92 * k; c.globalAlpha = .62; box(c, X - w / 2, Y - w / 2, w, w, z * .2, COL[5]); c.globalAlpha = 1; line(c, '#fff', z * .06, [X - z * .2, Y + z * .16], [X + z * .16, Y - z * .2]); } }
  }
}
export const fleches = stand({
  id: 'fleches', name: 'Les flèches', cat: 'tete', secs: 80, aim: true, trio: true, peek, rule: 'Touche une flèche : elle file tout droit, si rien ne lui barre la route.',
  how: 'Les mêmes nœuds pour tous, chacun avec sa forme. Une flèche partie vaut un point, un nœud démêlé cinq de plus. La mèche en rapporte cinq si elle file avant d\'avoir brûlé, la dorée trois. La flèche à la clé ouvre celle au cadenas. Huit départs de suite sans erreur, et deux flèches gèlent chez un autre : il doit casser la glace d\'abord. Une flèche bloquée cogne : un point de moins et un instant perdu.',
  art: L('M4 20V12H12V5', 'B', 3.4) + `<path d="M12 0.500L16.500 7H7.500Z" fill="#2C54A6"/>` + L('M9 20H19V13', 'R', 3.4) + `<path d="M19 7.500L23 14H15Z" fill="#C5402D"/>` + O(5, 5, 1.300, 'G'), demo: booth(Knot, Tangle, { seed: 4, from: .6, secs: 8, zoom: .72, left: -19 }),
}, Knot, Tangle);
