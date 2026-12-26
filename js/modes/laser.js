// Le rayon : des miroirs à tourner d'un quart de tour pour que la lumière passe par toutes les lampes.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';

const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], MID = 80;
/** Un miroir : 0 pour \, 1 pour /. Rend la nouvelle direction. */
const bend = ([x, y], k) => k ? [-y, -x] : [y, x];
class Laser extends Play {
  constructor(seed) { super(seed, 7657); this.H = 150; this.no = -1; this.think = 1.6; this.fresh(); }
  /** On trace d'abord le chemin de la lumière, puis on dérègle ses miroirs. */
  fresh() {
    const { r } = this, n = ++this.no, w = Math.min(7, 5 + (n + 1 >> 1)), h = Math.min(8, 6 + (n >> 1)), want = Math.min(9, 3 + n); this.w = w; this.h = h; this.q = Math.min(92 / w, 104 / h); let best = null;
    for (let z = 0; z < 160; z++) {
      const side = r.int(4), d0 = D[side], s = side === 0 ? [-1, r.int(h)] : side === 1 ? [r.int(w), -1] : side === 2 ? [w, r.int(h)] : [r.int(w), h], M = new Map(), way = new Map(); let [x, y] = s, d = d0, turns = 0, dead = false; for (let i = 0; i < 40 && !dead; i++) {
        const free = []; let a = x + d[0], b = y + d[1]; while (a >= 0 && a < w && b >= 0 && b < h) { const k = b * w + a; if (M.has(k)) break; free.push([a, b, k]); a += d[0]; b += d[1]; } const can = free.filter(([, , k], j) => !way.has(k) && (j > 0 || turns === 0 || free.length === 1)); if (turns >= want || !can.length) { for (const [, , k] of free) way.set(k, (way.get(k) ?? 0) + 1); break; } const [X, Y, K] = r.pick(can), t = r.int(2); for (const [, , k] of free) { if (k === K) break; way.set(k, (way.get(k) ?? 0) + 1); } M.set(K, t); turns++; [x, y] = [X, Y]; d = bend(d, t);
      } if (!best || turns > best.turns) best = { M, way, s, d: d0, turns }; if (turns >= want && way.size > 3) break;
    }
    const { M, s, d } = best, path = this.trace(M, s, d, new Set(), []).cells, open = path.filter(k => !M.has(k)), stars = [open.at(-1) ?? path.at(-1)], many = Math.min(4, 1 + (n + 1 >> 1)); for (const k of r.shuffle([...new Set(open)])) if (stars.length < many && !stars.includes(k)) stars.push(k); this.s = s; this.d = d; this.sol = new Map(M); this.m = new Map(M); this.stars = [...new Set(stars)]; const free = r.shuffle(Array.from({ length: w * h }, (_, i) => i).filter(k => !M.has(k) && !path.includes(k))); this.block = new Set(free.splice(0, Math.min(free.length >> 2, 1 + r.int(2) + (n >> 1)))); for (const k of free.splice(0, Math.min(free.length >> 1, 1 + n))) this.m.set(k, r.int(2)); const keys = r.shuffle([...M.keys()]); keys.forEach((k, i) => { if (i < 2 || r() < .5) this.m.set(k, 1 - M.get(k)); }); for (let i = 0; i < 30 && this.all(); i++) { const k = r.pick(keys); this.m.set(k, 1 - this.m.get(k)); } if (this.all()) { this.no--; this.fresh(); return; } // des lampes toutes avant le premier miroir : on retire
    this.turn = new Map(); this.from = this.t; this.over = 0; this.lit = new Set(); this.see(true);
  }
  trace(M, s, d, block = this.block, stars = this.stars) { let [x, y] = s; const pts = [[x, y]], cells = [], on = new Set(); for (let i = 0; i < 160; i++) { x += d[0]; y += d[1]; if (x < 0 || y < 0 || x >= this.w || y >= this.h) { pts.push([x, y]); break; } const k = y * this.w + x; if (block.has(k)) { pts.push([x - d[0] * .42, y - d[1] * .42]); break; } cells.push(k); if (stars.includes(k)) on.add(k); if (M.has(k)) { pts.push([x, y]); d = bend(d, M.get(k)); } } return { pts, cells, on }; }
  all() { return this.trace(this.m, this.s, this.d).on.size === this.stars.length; }
  /** La lumière refait son chemin. */
  see(quiet) { const e = this.trace(this.m, this.s, this.d); this.ray = e; for (const k of e.on) if (!this.lit.has(k) && !quiet) { this.ev.push(['note', 5 + e.on.size * 3, .6]); (this.pop ??= new Map()).set(k, this.t); } this.lit = e.on; if (e.on.size === this.stars.length && !this.over) { this.over = this.t + .75; this.combo++; const [x, y] = this.at(this.stars[0]); this.add(4 + this.sol.size, x, y - 8); this.ev.push(['sfx', 'done', { vol: .5 }, 'heavy']); for (const s of this.stars) this.ev.push(['burst', 3, ...this.at(s), 10, 280, 8]); if (this.combo % 2 === 0) this.ev.push(['send', 1]); } }
  at(k) { const q = this.q; return [50 - this.w * q / 2 + (k % this.w + .5) * q, MID - this.h * q / 2 + ((k / this.w | 0) + .5) * q]; }
  flip(k) { this.m.set(k, 1 - this.m.get(k)); this.turn.set(k, this.t); this.see(); }
  recv() { if (this.over) return; const l = this.r.shuffle([...this.sol.keys()]).slice(0, 2); for (const k of l) { this.m.set(k, 1 - this.m.get(k)); this.turn.set(k, this.t); } if (this.all()) this.m.set(l[0], 1 - this.m.get(l[0])); this.see(true); this.ev.push(['say', 'On touche à tes miroirs', 50, 16]); }
  down(x, y) { if (this.over || this.t < this.from + .15) return; const q = this.q, X = Math.floor((x - 50 + this.w * q / 2) / q), Y = Math.floor((y - MID + this.h * q / 2) / q), k = Y * this.w + X; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h || !this.m.has(k)) return; this.ev.push(['sfx', 'tap', { vol: .5, rate: 1.1 }, 'click']); this.flip(k); }
  step(dt) { this.t += dt; if (this.over && this.t > this.over) this.fresh(); }
  auto() { const { t, lv, rb } = this; if (t < this.think || this.over || t < this.from + .7) return; this.think = t + lerp(2, .78, lv) * (.7 + rb() * .6); if (rb() < (1 - lv) * .45) { this.flip(rb.pick([...this.m.keys()])); return; } const bad = this.ray.cells.find(k => this.sol.has(k) && this.m.get(k) !== this.sol.get(k)) ?? [...this.sol.keys()].find(k => this.m.get(k) !== this.sol.get(k)); if (bad !== undefined) this.flip(bad); }
  look() { return [...[...this.m.keys()].flatMap(k => [...this.at(k), 3, 0]), ...this.stars.flatMap(k => [...this.at(k), 5, this.lit.has(k) ? 3 : 8]), ...this.ray.pts.slice(1).flatMap(([x, y]) => [...this.spot(x, y), 2.4, 1])]; }
  spot(x, y) { const q = this.q; return [clamp(50 - this.w * q / 2 + (x + .5) * q, 0, 100), MID - this.h * q / 2 + (y + .5) * q]; }
}
class LaserView extends Stand {
  world(c, s) {
    const dark = T.dark, t = s.t, q = s.q, out = s.over ? clamp(1 - (s.over - t) / .3, 0, 1) : 0, come = ease.out(clamp((t - s.from) / .4, 0, 1)), red = COL[1]; c.save(); c.translate((1 - come) * (s.no ? 104 : 0) - ease.io(out) * 104, 0);
    for (let k = 0; k < s.w * s.h; k++) { const [x, y] = s.at(k); if (s.block.has(k)) { box(c, x - q * .44, y - q * .38, q * .88, q * .88, q * .16, dark ? '#0E1014' : '#8D96A5'); box(c, x - q * .44, y - q * .46, q * .88, q * .86, q * .16, dark ? '#3A4250' : '#B9C0CC'); } else box(c, x - q * .46, y - q * .46, q * .92, q * .92, q * .15, dark ? '#1F242B' : '#EDF0F4'); }
    const P = s.ray.pts.map(([x, y]) => s.spot(x, y)), a = s.at(0), [sx, sy] = s.spot(...s.s), S = [sx, sy]; { const [dx, dy] = s.d, m = q * .5, X = clamp(sx + dx * m * .3, 4.4, 95.6), Y = clamp(sy + dy * m * .3, a[1] - q * 1.1, 150); S[0] = X; S[1] = Y; }
    for (const k of s.stars) { const [x, y] = s.at(k), on = s.lit.has(k), u = clamp((t - (s.pop?.get(k) ?? -9)) / .28, 0, 1), z = on ? 1 + Math.sin(u * Math.PI) * .22 : 1; if (on) { c.fillStyle = shade(COL[3], dark ? -.5 : .55); for (let i = 0; i < 8; i++) { const b = i * Math.PI / 4 + t * .5; c.beginPath(); c.moveTo(x + Math.cos(b - .16) * q * .3, y + Math.sin(b - .16) * q * .3); c.lineTo(x + Math.cos(b) * q * .5 * z, y + Math.sin(b) * q * .5 * z); c.lineTo(x + Math.cos(b + .16) * q * .3, y + Math.sin(b + .16) * q * .3); c.fill(); } } dot(c, x, y + q * .03, q * .3 * z, on ? shade(COL[3], -.25) : dark ? '#0E1014' : '#9AA3B2'); dot(c, x, y, q * .3 * z, on ? COL[3] : dark ? '#4B5464' : '#C3C9D3'); dot(c, x - q * .08, y - q * .09, q * .09, on ? '#FFF6D8' : dark ? '#6A7486' : '#E2E6EC'); }
    P[0] = S; const beat = .5 + Math.sin(t * 22) * .5; line(c, shade(red, dark ? -.25 : .45), q * .2 + beat * .3, ...P); line(c, red, q * .115, ...P); line(c, '#fff', q * .035, ...P); const e = P.at(-1), hit = s.ray.pts.at(-1), inside = hit[0] >= 0 && hit[0] < s.w && hit[1] >= 0 && hit[1] < s.h; if (inside) for (let i = 0; i < 5; i++) { const b = t * 9 + i * 1.257; line(c, red, .7, [e[0] + Math.cos(b) * 1, e[1] + Math.sin(b) * 1], [e[0] + Math.cos(b) * (2 + beat * 1.6), e[1] + Math.sin(b) * (2 + beat * 1.6)]); }
    for (const [k, v] of s.m) { const [x, y] = s.at(k), u = ease.out(clamp((t - (s.turn.get(k) ?? -9)) / .16, 0, 1)), A = v ? -Math.PI / 4 : Math.PI / 4, b = A - (1 - u) * Math.PI / 2, l = q * .4, C = Math.cos(b) * l, N = Math.sin(b) * l, hot = s.ray.cells.includes(k); line(c, dark ? '#0B0D10' : '#8D96A5', q * .2, [x - C, y - N + q * .05], [x + C, y + N + q * .05]); line(c, hot ? COL[SLOT[this.g.id]] : dark ? '#6A7486' : '#5B6371', q * .2, [x - C, y - N], [x + C, y + N]); line(c, dark ? '#D5DAE2' : '#fff', q * .07, [x - C * .92, y - N * .92], [x + C * .92, y + N * .92]); }
    { const [dx, dy] = s.d; c.save(); c.translate(S[0], S[1]); c.rotate(Math.atan2(dy, dx)); box(c, -4.4, -3.8, 7.4, 8.2, 1.8, dark ? '#0B0D10' : '#5B6371'); box(c, -4.4, -4.2, 7.4, 8, 1.8, dark ? '#E9ECF1' : '#2B303A'); box(c, 2, -2, 2.6, 4, .8, red); c.restore(); } c.restore();
    s.stars.forEach((k, i) => dot(c, 50 + (i - (s.stars.length - 1) / 2) * 6, 141, 1.9, s.lit.has(k) ? COL[3] : T.cell));
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 8 && !this.s.score) text(c, 'Touche les miroirs pour les tourner', g.W / 2, this.F.y + this.u * 11, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const laser = stand({
  id: 'laser', name: 'Le rayon', secs: 90, cat: 'tete', trio: true, rule: 'Tourne les miroirs pour que le rayon allume toutes les lampes.',
  how: 'Touche un miroir, il tourne d\'un quart de tour et le rayon change de route aussitôt. Toutes les lampes doivent être sur son chemin. Certains miroirs ne servent à rien. Chaque tableau rapporte quatre points, plus un par miroir utile, et le suivant en a davantage. Tous les deux tableaux, tu dérègles deux miroirs chez un autre.',
  art: Q(1, 1, 22, 'V', 3) + L('M1 17H8.5V7H18', 'R', 2.4) + L('M5.5 20L11.5 14', 'W', 2.6) + L('M5.5 10L11.5 4', 'W', 2.6) + O(18.5, 7, 3.2, 'Y'), demo: booth(Laser, LaserView, { seed: 7, from: 9, secs: 9, top: 22, zoom: .86, left: -8 }),
}, Laser, LaserView);
export { Laser };
