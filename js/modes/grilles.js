// Deux grilles à résoudre sans jamais deviner : une couronne par couleur, et des soleils et des lunes à parts égales.
import { Play, Stand, stand, booth, clamp, lerp, T, COL, SLOT, box, dot, text } from '../core/stand.js';
import { shade } from '../core/theme.js';
import { ease } from '../core/util.js';
import { line } from '../core/mini.js';
import { q as Q, o as O, p as P } from '../core/art.js';

const MID = 78;
/** Ce que les deux grilles ont en commun : n sur n cases, un doigt, une grille après l'autre. */
class Grille extends Play {
  constructor(seed, salt) { super(seed, salt); this.H = 150; this.no = -1; this.think = 2; this.fresh(); }
  fresh() { this.no++; this.deal(this.no); this.q = 92 / this.n; this.from = this.t; this.over = 0; this.when = {}; this.think = this.t + 1.2; }
  at(k) { const q = this.q; return [4 + (k % this.n + .5) * q, MID - 46 + ((k / this.n | 0) + .5) * q]; }
  cell(x, y) { const X = Math.floor((x - 4) / this.q), Y = Math.floor((y - MID + 46) / this.q); return X < 0 || Y < 0 || X >= this.n || Y >= this.n ? -1 : Y * this.n + X; }
  /** Grille finie : les points, puis la suivante. */
  win(p) { p += Math.max(0, Math.round((this.n * 5 - this.t + this.from) / 4)); this.over = this.t + .95; this.combo++; this.add(p, 50, MID); this.ev.push(['sfx', 'done', { vol: .6 }, 'heavy'], ['burst', 3, 50, MID, 22, 380, 10]); if (this.combo > 1) this.ev.push(['send', 1]); }
  step(dt) { this.t += dt; if (this.over && this.t > this.over) this.fresh(); }
}
const frame = (c, s, draw) => { const come = ease.out(clamp((s.t - s.from) / .4, 0, 1)), out = s.over ? clamp(1 - (s.over - s.t) / .3, 0, 1) : 0; c.save(); c.translate((1 - come) * (s.no ? 104 : 0) - ease.io(out) * 104, 0); draw(); c.restore(); };

/* ---------- Les reines ---------- */
const HUE = [COL[1], COL[2], COL[3], COL[5], COL[6], COL[7], COL[8], '#8DB52B'], tone = i => T.dark ? shade(HUE[i], -.36) : shade(HUE[i], [.5, .5, .36, .42, .46, .4, .42, .36][i]);
/** Des régions qui poussent autour d'une solution : certaines restent toutes petites, c'est ce qui rend la grille lisible. */
const grow = (r, n) => { let q; do q = r.shuffle([...Array(n).keys()]); while (!q.every((c, i) => !i || Math.abs(c - q[i - 1]) > 1)); const own = Array(n * n).fill(-1), w = q.map(() => .12 + r() ** 2); q.forEach((c, i) => { own[i * n + c] = i; }); let left = n * n - n; while (left) { const k = r.int(n * n); if (own[k] >= 0) continue; const x = k % n, y = k / n | 0, l = [x && own[k - 1], x < n - 1 ? own[k + 1] : -1, y ? own[k - n] : -1, y < n - 1 ? own[k + n] : -1].filter((e, i) => e >= 0 && (i || x)); if (!l.length) continue; const e = r.pick(l); if (r() > w[e]) continue; own[k] = e; left--; } return { q, own }; };
/** Combien de façons de poser les couronnes, sans compter plus loin que deux. */
const ways = (n, own) => { let found = 0; const go = (y, cm, rm, p) => { if (y === n) { found++; return; } for (let x = 0; x < n && found < 2; x++) { if (cm >> x & 1 || Math.abs(x - p) < 2) continue; const o = own[y * n + x]; if (rm >> o & 1) continue; go(y + 1, cm | 1 << x, rm | 1 << o, x); } }; go(0, 0, 0, -9); return found; };
class Reines extends Grille {
  constructor(seed) { super(seed, 7661); }
  deal(k) { const { r } = this, n = this.n = Math.min(8, 5 + (k + 1 >> 1)); let g; do g = grow(r, n); while (ways(n, g.own) !== 1); const mix = r.shuffle([...Array(8).keys()]); this.sol = g.q.map((c, i) => i * n + c); this.own = g.own; this.hue = mix.slice(0, n); this.crown = new Set(); this.cross = new Set(); this.pen = null; }
  hits(a, b) { const { n, own } = this; return a !== b && (own[a] === own[b] || a % n === b % n || (a / n | 0) === (b / n | 0) || Math.abs(a % n - b % n) < 2 && Math.abs((a / n | 0) - (b / n | 0)) < 2); }
  /** Une case que les couronnes posées interdisent déjà. */
  shut(k) { for (const c of this.crown) if (this.hits(c, k)) return true; return false; }
  down(x, y, id) { const k = this.cell(x, y); if (k < 0 || this.over || this.pen) return; this.pen = { id, k, last: k, moved: false }; }
  move(x, y, id) { const p = this.pen, k = this.cell(x, y); if (!p || p.id !== id || k < 0 || k === p.last || this.over) return; if (!p.moved) { p.moved = true; p.on = !this.cross.has(p.k); this.mark(p.k, p.on); } p.last = k; this.mark(k, p.on); }
  mark(k, on) { if (this.crown.has(k) || this.cross.has(k) === on) return; if (on) this.cross.add(k); else this.cross.delete(k); this.when[k] = this.t; this.ev.push(['sfx', 'tick', { vol: .35 }, 'tick']); }
  up(x, y, id, off) { const p = this.pen; if (!p || p.id !== id && id !== -1) return; this.pen = null; if (!p.moved && !off) this.tap(p.k); }
  tap(k) { if (this.over) return; if (this.crown.delete(k)) { this.ev.push(['sfx', 'tap', { vol: .5, rate: .8 }, 'click']); return; } if (this.shut(k)) { this.no_ = [k, this.t]; this.ev.push(['sfx', 'bad', { vol: .4 }, 'tick']); return; } this.crown.add(k); this.cross.delete(k); this.when[k] = this.t; this.ev.push(['note', 2 + this.crown.size * 2, .6]); if (this.crown.size === this.n) this.win(this.n + this.no); }
  recv() { const l = [...this.crown].slice(-2); if (!l.length || this.over) return; for (const k of l) this.crown.delete(k); this.ev.push(['say', 'Un coup de vent', 50, 18]); }
  auto() { const { t, lv, rb } = this; if (t < this.think || this.over) return; this.think = t + lerp(6, 2.1, lv) * (.6 + rb() * .8) * this.n / 6; const bad = [...this.crown].find(k => !this.sol.includes(k)); if (bad !== undefined) { this.tap(bad); return; } const free = this.sol.filter(k => !this.crown.has(k)); if (rb() < (1 - lv) * .3) { const l = this.own.map((_, k) => k).filter(k => !this.shut(k) && !this.crown.has(k)); if (l.length) { this.tap(rb.pick(l)); return; } } if (free.length) { const k = rb.pick(free); if (this.shut(k)) { const c = [...this.crown].find(e => this.hits(e, k)); this.tap(c); } else this.tap(k); } }
  look() { return this.sol.flatMap((_, i) => { const k = this.own.indexOf(i), [x, y] = this.at(k); return [x, y, 2.4, 0]; }).concat([...this.crown].flatMap(k => [...this.at(k), 6, 3])); }
}
const couronne = (c, x, y, s, a = 1) => { c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(s, s); const body = (d, col) => { c.fillStyle = col; c.beginPath(); for (const [u, v] of [[-1, -.55], [-.5, .02], [0, -.86], [.5, .02], [1, -.55], [.78, .62], [-.78, .62]]) c.lineTo(u, v + d); c.closePath(); c.lineJoin = 'round'; c.fill(); c.strokeStyle = col; c.lineWidth = .18; c.stroke(); }; body(.13, '#9C6F12'); body(0, '#F0BC3A'); for (const [u, v] of [[-1, -.62], [0, -.94], [1, -.62]]) dot(c, u, v, .17, '#FFF1C4'); box(c, -.7, .34, 1.4, .2, .1, '#C98F1E'); c.restore(); };
class ReinesView extends Stand {
  world(c, s, t) {
    void t; frame(c, s, () => {
      const { n, q } = s, wall = T.dark ? '#0B0D10' : '#2B303A'; for (let k = 0; k < n * n; k++) { const [x, y] = s.at(k); c.fillStyle = tone(s.hue[s.own[k]]); c.fillRect(x - q / 2 - .06, y - q / 2 - .06, q + .12, q + .12); } c.globalAlpha = .18; for (let i = 1; i < n; i++) { line(c, wall, .35, [4 + i * q, MID - 46], [4 + i * q, MID + 46]); line(c, wall, .35, [4, MID - 46 + i * q], [96, MID - 46 + i * q]); } c.globalAlpha = 1;
      for (let k = 0; k < n * n; k++) { const x = 4 + k % n * q, y = MID - 46 + (k / n | 0) * q; if (k % n < n - 1 && s.own[k] !== s.own[k + 1]) line(c, wall, 1.1, [x + q, y], [x + q, y + q]); if (k + n < n * n && s.own[k] !== s.own[k + n]) line(c, wall, 1.1, [x, y + q], [x + q, y + q]); } c.strokeStyle = wall; c.lineWidth = 1.4; c.lineJoin = 'round'; c.strokeRect(4, MID - 46, 92, 92);
      for (let k = 0; k < n * n; k++) { const [x, y] = s.at(k), u = clamp((s.t - (s.when[k] ?? -9)) / .22, 0, 1); if (s.crown.has(k)) { const w = s.over ? Math.sin((s.t - s.over) * 14 + k) * .06 : 0; couronne(c, x, y + q * .04, q * .33 * ease.back(u) * (1 + w)); continue; } const shut = s.shut(k); if (s.cross.has(k)) { const z = q * .13 * u; line(c, wall, q * .055, [x - z, y - z], [x + z, y + z]); line(c, wall, q * .055, [x + z, y - z], [x - z, y + z]); } else if (shut) { c.globalAlpha = .3; dot(c, x, y, q * .06, wall); c.globalAlpha = 1; } }
      const no = s.no_ && clamp(1 - (s.t - s.no_[1]) / .4, 0, 1); if (no > 0 && !s.over) { const k = s.no_[0]; for (const e of s.crown) if (s.hits(e, k)) { const [x, y] = s.at(e); c.globalAlpha = no; c.strokeStyle = COL[1]; c.lineWidth = 1.6; c.strokeRect(x - q * .44, y - q * .44, q * .88, q * .88); c.globalAlpha = 1; } }
    }); for (let i = 0; i < s.n; i++) couronne(c, 50 + (i - (s.n - 1) / 2) * 7.6, 137, 2.3, i < s.crown.size ? 1 : .22);
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 9 && !this.s.score && this.s.crown.size < 2) text(c, 'Touche pour couronner, glisse pour barrer', g.W / 2, this.F.y + this.u * 16, 15.5, T.ink, { w: 700, max: g.W - 40 }); }
}
export const reines = stand({
  id: 'reines', name: 'Les reines', secs: 100, cat: 'tete', trio: true, rule: 'Une couronne par couleur, par ligne et par colonne, et jamais deux côte à côte.',
  how: 'Même en diagonale, deux couronnes ne se touchent pas. Commence par les plus petites couleurs. Touche une case pour la couronner, glisse pour barrer celles qui sont impossibles. Chaque grille n\'a qu\'une solution, et la suivante est plus grande. Finir vite rapporte plus. Deux grilles de suite, et un coup de vent emporte deux couronnes chez un autre.',
  art: Q(1, 1, 22, 'V', 3) + P('M4 8.5L8.2 12.2L12 5.2L15.8 12.2L20 8.5L18.2 18.5H5.8Z', 'Y') + O(4, 7.6, 1.5, 'Y') + O(12, 4.6, 1.6, 'Y') + O(20, 7.6, 1.5, 'Y'), demo: booth(Reines, ReinesView, { seed: 4, from: 3, secs: 9, top: 30, zoom: 1 }),
}, Reines, ReinesView);

/* ---------- Soleil et lune ---------- */
/** Une ligne est juste tant qu'il n'y a pas trois signes pareils à la suite, ni trop du même. */
const fine = (v, n, k) => { const y = k / n | 0, x = k % n, a = v[k], h = n / 2; let c = 0, d = 0; for (let i = 0; i < n; i++) { if (v[y * n + i] === a) c++; if (v[i * n + x] === a) d++; } if (c > h || d > h) return false; for (const [s, p] of [[1, x], [n, y]]) for (let i = Math.max(0, p - 2); i <= Math.min(n - 3, p); i++) { const o = k + (i - p) * s; if (v[o] === a && v[o + s] === a && v[o + 2 * s] === a) return false; } return true; };
const tied = (v, S, k) => S.every(([a, b, eq]) => a !== k && b !== k || !v[a] || !v[b] || (v[a] === v[b]) === !!eq);
const solve = (v, n, S, r, max) => { let found = 0, first = null; const go = () => { let k = -1, few = 3; for (let i = 0; i < v.length; i++) { if (v[i]) continue; let m = 0; for (const a of [1, 2]) { v[i] = a; if (fine(v, n, i) && tied(v, S, i)) m++; } v[i] = 0; if (m < few) { few = m; k = i; if (!m) return; if (m === 1) break; } } if (k < 0) { found++; first ??= [...v]; return; } for (const a of r && r() < .5 ? [2, 1] : [1, 2]) { v[k] = a; if (fine(v, n, k) && tied(v, S, k)) go(); v[k] = 0; if (found >= max) return; } }; go(); return { found, first }; };
class Astres extends Grille {
  constructor(seed) { super(seed, 7669); }
  deal(k) {
    const { r } = this, n = this.n = k < 1 ? 4 : 6, sol = this.sol = solve(Array(n * n).fill(0), n, [], r, 1).first, all = []; for (let i = 0; i < n * n; i++) { if (i % n < n - 1) all.push([i, i + 1, sol[i] === sol[i + 1] ? 1 : 0]); if (i + n < n * n) all.push([i, i + n, sol[i] === sol[i + n] ? 1 : 0]); } const S = this.signs = r.shuffle(all).slice(0, n === 4 ? 3 : 5 + r.int(4)), given = new Set(sol.keys()); for (const i of r.shuffle([...sol.keys()])) { given.delete(i); if (solve(sol.map((v, j) => given.has(j) ? v : 0), n, S, null, 2).found !== 1) given.add(i); } const spare = k ? Math.max(2, 10 - k * 2) : 2; for (const i of r.shuffle([...sol.keys()].filter(i => !given.has(i))).slice(0, spare)) given.add(i); this.fix = given; this.v = sol.map((v, i) => given.has(i) ? v : 0); this.first = null;
  }
  wrong(k) { const { v, n } = this; return v[k] && (!fine(v, n, k) || !tied(v, this.signs, k)); }
  down(x, y) { const k = this.cell(x, y); if (k < 0 || this.over) return; if (this.fix.has(k)) { this.no_ = [k, this.t]; this.ev.push(['sfx', 'tick', { vol: .4 }, 'tick']); return; } this.put(k, (this.v[k] + 1) % 3); }
  put(k, a) { const { v } = this; v[k] = a; this.when[k] = this.t; this.first ??= this.t; this.ev.push(['sfx', a ? 'pick' : 'tap', { vol: .5, rate: a === 2 ? .85 : 1.15 }, 'click']); if (v.every((e, i) => e && !this.wrong(i))) this.win(this.n === 4 ? 4 : 7 + Math.min(5, this.no)); }
  recv() { const l = this.r.shuffle([...this.v.keys()].filter(k => this.v[k] && !this.fix.has(k))).slice(0, 3); if (!l.length || this.over) return; for (const k of l) { this.v[k] = 0; this.when[k] = this.t; } this.ev.push(['say', 'Une éclipse', 50, 18]); }
  auto() { const { t, lv, rb } = this; if (t < this.think || this.over) return; this.think = t + lerp(2.2, .8, lv) * (.6 + rb() * .8); const bad = [...this.v.keys()].filter(k => this.v[k] && this.v[k] !== this.sol[k]); if (bad.length && rb() < .5 + lv * .4) { this.put(bad[0], this.sol[bad[0]]); return; } const free = [...this.v.keys()].filter(k => !this.v[k]); if (!free.length) return; const k = rb.pick(free); this.put(k, rb() < .04 + (1 - lv) * .14 ? 3 - this.sol[k] : this.sol[k]); }
  look() { return this.v.flatMap((a, k) => a ? [...this.at(k), this.q * .3, a === 1 ? 3 : 2] : []); }
}
const soleil = (c, x, y, r) => { c.fillStyle = shade(COL[3], -.12); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(x + Math.cos(a - .26) * r * .7, y + Math.sin(a - .26) * r * .7); c.lineTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12); c.lineTo(x + Math.cos(a + .26) * r * .7, y + Math.sin(a + .26) * r * .7); c.fill(); } dot(c, x, y, r * .66, COL[3]); dot(c, x - r * .16, y - r * .18, r * .2, '#FBE6A6'); };
const lune = (c, x, y, r) => { const col = T.dark ? '#7FA0E8' : COL[2]; c.fillStyle = col; c.beginPath(); c.arc(x, y, r * .86, .52, 4.6); c.arc(x + r * .36, y - r * .3, r * .66, 4.1, 1.05, true); c.closePath(); c.fill(); };
class AstresView extends Stand {
  world(c, s, t) {
    void t; frame(c, s, () => {
      const { n, q } = s, dark = T.dark; for (let k = 0; k < n * n; k++) { const [x, y] = s.at(k), fix = s.fix.has(k), no = s.no_?.[0] === k ? clamp(1 - (s.t - s.no_[1]) / .3, 0, 1) : 0, X = x + Math.sin(no * 26) * no * 1.5, bad = s.wrong(k); box(c, X - q * .46, y - q * .46, q * .92, q * .92, q * .16, bad ? dark ? '#5A2620' : '#F3C9C2' : fix ? dark ? '#3A4250' : '#D3D8E0' : dark ? '#262B34' : '#EDF0F4'); const u = s.fix.has(k) ? 1 : ease.back(clamp((s.t - (s.when[k] ?? -9)) / .2, 0, 1)), w = s.over ? 1 + Math.sin((s.t - s.over) * 13 + k) * .07 : 1; if (s.v[k] === 1) soleil(c, X, y, q * .34 * u * w); else if (s.v[k] === 2) lune(c, X, y, q * .34 * u * w); }
      for (const [a, b, eq] of s.signs) { const [x, y] = s.at(a), [X, Y] = s.at(b), mx = (x + X) / 2, my = (y + Y) / 2, z = q * .075, ink = dark ? '#F1F3F6' : '#16181D'; dot(c, mx, my, q * .155, dark ? '#16181D' : '#fff'); if (eq) { line(c, ink, q * .042, [mx - z, my - z * .55], [mx + z, my - z * .55]); line(c, ink, q * .042, [mx - z, my + z * .55], [mx + z, my + z * .55]); } else { line(c, ink, q * .042, [mx - z, my - z], [mx + z, my + z]); line(c, ink, q * .042, [mx + z, my - z], [mx - z, my + z]); } }
    }); const l = s.v.filter(e => e).length / s.v.length; box(c, 26, 135.4, 48, 3.2, 1.6, T.cell); if (l > .02) box(c, 26, 135.4, 48 * l, 3.2, 1.6, COL[SLOT[this.g.id]]);
  }
  after(c, t) { const g = this.g; if (g.live() && t > .2 && t < 9 && !this.s.first) text(c, 'Touche une case : soleil, puis lune', g.W / 2, this.F.y + this.u * 16, 16, T.ink, { w: 700, max: g.W - 40 }); else if (g.plays && !this.demo && t > .2 && t < 24 && !this.s.no) text(c, '= pareil, × contraire', g.W / 2, this.F.y + this.u * 16, 16, T.ink, { w: 700, max: g.W - 40 }); }
}
export const astres = stand({
  id: 'astres', name: 'Soleil et lune', secs: 100, cat: 'tete', trio: true, rule: 'Autant de soleils que de lunes par ligne et par colonne, jamais trois pareils à la suite.',
  how: 'Touche une case pour mettre un soleil, encore pour une lune, encore pour effacer. Entre deux cases, le signe égal veut dire pareil, la croix veut dire différent. Ce qui ne va pas rougit. Chaque grille n\'a qu\'une solution, et finir vite rapporte plus. Deux grilles de suite, et une éclipse efface trois cases chez un autre.',
  art: Q(1, 1, 10.5, 'B', 2) + Q(12.5, 1, 10.5, 'Y', 2) + Q(1, 12.5, 10.5, 'Y', 2) + Q(12.5, 12.5, 10.5, 'B', 2) + O(6.2, 6.2, 3.2, 'W') + O(7.8, 5, 2.7, 'B') + O(17.8, 6.2, 2.8, 'W') + O(6.2, 17.8, 2.8, 'W') + O(17.8, 17.8, 3.2, 'W') + O(19.4, 16.6, 2.7, 'B'), demo: booth(Astres, AstresView, { seed: 6, from: 7, secs: 9, top: 30, zoom: 1 }),
}, Astres, AstresView);
export { Reines, Astres };
