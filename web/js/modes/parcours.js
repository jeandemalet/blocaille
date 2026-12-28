// Quatre parcours de plus, où quelque chose pousse derrière : qui traîne est mangé.
import { T, COL, SLOT, shade } from '../core/theme.js';
import { clamp, lerp } from '../core/util.js';
import { pace, guy } from '../core/trial.js';
import { box, dot, line } from '../core/kit.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { Epreuve, Vue, epreuve, gift, pioche } from './epreuve.js';

const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n;
/** Vignette : un robot joue vraiment, la vue suit. w : largeur montrée, top : haut de la fenêtre. */
const clip = (Sim, View, { seed = 7, from = 2, secs = 5, w = 100, top = 0 } = {}) => {
  let v = null, was = 1e9; const make = () => { const s = new Sim(seed, 3); v = Object.create(View.prototype); Object.assign(v, { s, g: { id: 1, ids: [1], seed, W: 100 }, w, u: 100 / w, demo: true }); while (s.t < from) go(s); }, go = s => { s.auto(); s.step(1 / 120); if (s.dead) s.back(); s.ev.length = 0; };
  return [secs, (c, t) => { if (t < was) make(); if (t - was > .3) v.e = undefined; was = t; const s = v.s; while (s.t < from + t) go(s); c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); c.scale(100 / w, 100 / w); c.translate(0, -top); v.world(c, s.t, w, .016); v.hero(c, s.state(), 1, 1, s.t, s.t); v.front?.(c, s.t, w, .016); c.restore(); }];
};

/* ---------- Traversée ----------
 * Des routes, des rivières, des rails, des nénuphars, de la glace. Un pas à la fois. Tous les douze rangs, un autre pays. */
const CQ = 8.6, NC = 7, CW = CQ * NC, HOP = .13, CHASE = pace(.45, .017, 1.7), COLX = i => (i + .5) * CQ, PAYS = 12, WARN = 1.1, TRAIN = 170, WAGON = 74, SIT = 1.7;
const LANDS = { campagne: 'Campagne', gare: 'La gare', marais: 'Le marais', rapide: 'Autoroute', glace: 'Banquise', ville: 'En ville' }, KIND = { campagne: [1, 1, 2], gare: [3, 3, 1], marais: [4, 4, 2], rapide: [1], glace: [5, 5, 2], ville: [1, 1, 3] };
class Cross extends Epreuve {
  constructor(seed) { super(seed, 5900); this.R = []; this.Z = []; this.zone = pioche(this.r, Object.keys(LANDS)); this.row = 0; this.x = COLX(3); this.fx = this.x; this.fr = 0; this.ht = -9; this.max = 0; this.wait = 0; this.way = 3; this.BOND = 3.2; this.at(20); }
  land(i) { const k = Math.floor(Math.max(0, i - 3) / PAYS); while (this.Z.length <= k) this.Z.push(this.zone()); return this.Z[k]; }
  /** Une rangée. way : une colonne toujours libre, d'un bout à l'autre. */
  at(j) {
    const { r, R } = this; while (R.length <= j) {
      const i = R.length, lv = Math.min(1, i / 70); if (i < 3) { R.push({ k: 0, tr: [] }); continue; } const o = R.at(-1), Z = this.land(i), run = this.left ?? 0;
      if (run > 0) this.left--; else { this.kind = o.k ? 0 : r.pick(KIND[Z]); this.left = !this.kind ? r() < .35 ? 1 : 0 : this.kind === 3 ? r.int(2 + Math.round(lv)) : Z === 'rapide' ? 2 + r.int(3) : this.kind > 3 ? 1 + r.int(2) : r.int(2 + Math.round(lv * 2)); }
      const step = r.pick([-1, 0, 1]), side = r.pick([-1, 1]), was = this.way, k = this.kind, some = n => { const l = []; for (let g = 0; g < n; g++) { const a = r.int(NC); if (!l.includes(a) && a !== this.way && a !== was) l.push(a); } return l; }; let e;
      if (k === 4) { this.way = clamp(this.way + (r() < .55 ? step : 0), 0, NC - 1); e = { k, pads: [...new Set([was, this.way, ...some(2)])] }; } else if (k === 0) e = { k, tr: some(r.int(3)) }; else if (k === 5) e = { k, tr: some(1 + r.int(2)) }; else if (k === 3) { const per = r.range(5.4, 7.6) - lv * 1.4; e = { k, d: side, per, ph: r() * per }; }
      else { const s = (o.k === k ? -Math.sign(o.v) : side) * lerp(r.range(9, 18), r.range(14, 29), lv) * (Z === 'rapide' ? 1.35 : 1), river = k === 2, len = river ? r.range(17, 27) - lv * 4 : r.pick(Z === 'rapide' ? [9, 9, 15, 22] : [9, 9, 9, 15]), gap = river ? r.range(9, 14) + lv * 3 : r.range(24, 38) - lv * 7 + (Z === 'rapide' ? 9 : 0); e = { k, v: river ? s * .62 : s, len, per: len + gap, ph: r() * 200, c: r.pick([1, 2, 3, 4, 6, 7]), feu: k === 1 && Z === 'ville' && r() < .8 ? r() * 6 : null }; }
      const g = this.lot(i < 5 || k === 2 || k === 3 ? 0 : .34), c = k === 4 ? e.pads.at(-1) : this.o.int(NC); if (g && !e.tr?.includes(c)) e.it = Object.assign(g, { c }); R.push(e);
    } return R[j];
  }
  /** Le temps d'une rue : au feu, les voitures s'arrêtent deux secondes et demie sur six. */
  clock(o, t) { if (o.feu == null) return t; const u = t + o.feu, k = Math.floor(u / 6); return k * 3.5 + Math.min(3.5, u - k * 6); }
  halt(o, t) { return o.feu != null && mod(t + o.feu, 6) > 3.5; }
  /** Milieu des engins (ou des troncs) d'une rangée, à l'instant t. */
  things(o, t) { const n = Math.ceil((CW + 50) / o.per) + 1, S = n * o.per, l = []; t = this.clock(o, t); for (let i = 0; i < n; i++) l.push(mod(o.ph + o.v * t + i * o.per, S) - 25); return l; }
  /** Où en est le train : secondes avant son passage, puis sa position. */
  train(o, t) { const u = mod(t + o.ph, o.per), q = u - WARN, x = q < 0 ? null : q * TRAIN - WAGON / 2 - 6; return { warn: u < WARN, u, x: x === null || x > CW + WAGON ? null : o.d > 0 ? x : CW - x }; }
  get hop() { return clamp((this.t - this.ht) / HOP, 0, 1); }
  go(dx, dj, slide) {
    if (this.hop < 1 || this.dead) return; const j = this.row + dj, o = this.at(Math.max(0, j)); if (j < 0) return; let x = this.x + dx * CQ; const c = clamp(Math.round(x / CQ - .5), 0, NC - 1); if (o.tr) { if (dx && (x < 0 || x > CW)) return; if (o.tr.includes(c)) { if (!slide) this.ev.push('land'); return; } x = COLX(c); } else if (o.k !== 2) x = COLX(c); else x = clamp(x, 2, CW - 2);
    this.fx = this.x; this.fr = this.row; this.x = x; this.row = j; this.ht = this.t; this.dir = [dx, dj]; if (!slide) this.ev.push('jump'); if (j > this.max) { this.max = j; this.score = j; if (j % 5 === 0) this.ev.push('pass'); }
  }
  hits(o, x, t, m = 2.7) { if (o.k === 3) { const a = this.train(o, t).x; return a !== null && Math.abs(a - x) < WAGON / 2 + m; } return o.k === 1 && this.things(o, t).some(a => Math.abs(a - x) < o.len / 2 + m); }
  floats(o, x, t, m = 1) { if (o.k === 4) return o.pads.includes(Math.round(x / CQ - .5)); return o.k !== 2 || this.things(o, t).some(a => Math.abs(a - x) < o.len / 2 - m); }
  get wall() { return CHASE.at(this.t - 3) - 5 + this.bond; }
  /** Depuis combien de temps on pèse sur un nénuphar. */
  get sink() { return this.at(this.row).k === 4 ? clamp((this.t - this.ht - HOP) / SIT, 0, 1) : 0; }
  step(dt) {
    this.t += dt; this.ombre(dt); const o = this.at(this.row); this.at(this.row + 14); if (o.k === 2 && this.hop >= 1) this.x += o.v * dt; if (o.it && this.hop > .7 && Math.abs(COLX(o.it.c) - this.x) < CQ * .6) this.take(o.it);
    if (o.k === 5 && this.hop >= 1 && this.dir) { const d = this.dir; this.dir = null; this.go(...d, true); }
    if (this.hop > .55 && this.hits(o, this.x, this.t) || this.hop >= 1 && (!this.floats(o, this.x, this.t, 0) || this.sink >= 1 || this.x < -1 || this.x > CW + 1) || this.row < this.wall) this.die();
  }
  reset() { let j = Math.max(this.row, Math.ceil(this.wall) + 4); while (this.at(j).k) j++; const o = this.at(j), c = [3, 2, 4, 1, 5, 0, 6].find(i => !o.tr.includes(i)); this.row = this.fr = j; this.x = this.fx = COLX(c); this.dir = null; this.max = Math.max(this.max, j); this.score = this.max; }
  swipe(dx, dy) { if (Math.abs(dx) > Math.abs(dy)) this.go(Math.sign(dx), 0); else this.go(0, dy > 0 ? -1 : 1); }
  /** Le premier pas d'un chemin qui avance vraiment, glissades comprises, sans regarder ce qui roule. */
  plan() {
    const j0 = this.row, c0 = clamp(Math.round(this.x / CQ - .5), 0, NC - 1), seen = new Set([j0 * 8 + c0]); let q = [[j0, c0, null]], best = [j0, null]; const slide = (r, c, dx, dj) => { let ok = false; for (let i = 0; i < 8; i++) { const R = r + dj, C = c + dx; if (R < Math.max(0, j0 - 4) || C < 0 || C >= NC) break; const o = this.at(R); if (o.tr?.includes(C)) break; if (o.k === 4 && !o.pads.includes(C)) return null; r = R; c = C; ok = true; if (o.k !== 5) break; } return ok ? [r, c] : null; };
    for (let n = 0; n < 24 && q.length; n++) { const l = []; for (const [r, c, m] of q) { if (r > best[0]) best = [r, m]; if (r >= j0 + 4) return m; for (const d of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const e = slide(r, c, ...d); if (!e || seen.has(e[0] * 8 + e[1])) continue; seen.add(e[0] * 8 + e[1]); l.push([...e, m ?? d]); } } q = l; } return best[1];
  }
  auto() {
    if (this.t < this.wait || this.hop < 1) return; this.wait = this.t + .09 + this.wob * .08; const { t, x } = this, j = this.row, ok = (J, X) => { const o = this.at(J), c = clamp(Math.round(X / CQ - .5), 0, NC - 1); if (X < 0 || X > CW) return false; if (o.tr) return !o.tr.includes(c); if (o.k === 4) return o.pads.includes(c); if (o.k === 1 || o.k === 3) { for (let q = HOP * .5; q < .5; q += .06) if (this.hits(o, COLX(c), t + q, 3.4)) return false; return true; } return this.floats(o, X, t + HOP, 2.2) && X + o.v * .5 > 3 && X + o.v * .5 < CW - 3; };
    const o = this.at(j), late = j < this.wall + 2.5, c = Math.round(x / CQ - .5); if (o.k === 0 && !late && j > this.wall + 3.5 + this.wob) for (const n of [o, this.at(j + 1)]) { const e = n.it, d = e ? e.c - c : 0; if (e && !this.had.has(e) && n.k !== 5 && d && Math.abs(d) < 4 && ok(j, x + Math.sign(d) * CQ)) return this.go(Math.sign(d), 0); }
    const bad = (o.k === 1 || o.k === 3) && [.1, .2, .3, .4].some(q => this.hits(o, x, t + q, 3)) || o.k === 2 && (x + o.v * .6 < 2 || x + o.v * .6 > CW - 2) || this.sink > .5, m = this.plan() ?? [0, 1]; if (ok(j + m[1], x + m[0] * CQ)) return this.go(...m);
    const l = [[0, 1], [1, 0], [-1, 0], [0, -1]].filter(([a, b]) => j + b >= 0 && ok(j + b, x + a * CQ)); if ((bad || late && o.k !== 5) && l.length) this.go(...(l.find(([a, b]) => !b && ok(j + 1, x + a * CQ)) ?? l[0]));
  }
  etat() { const k = this.hop; return [lerp(this.fx, this.x, k), lerp(this.fr, this.row, k), Math.sin(k * Math.PI)]; }
}
const SOIL = { campagne: ['#C5D9A4', '#BBD198', '#587549', '#527044'], gare: ['#E2D3AE', '#DACAA2', '#6B6146', '#645A40'], marais: ['#CFD79A', '#C5CE8D', '#62683B', '#5B6135'], rapide: ['#D3D8C2', '#CACFB8', '#54594A', '#4D5243'], glace: ['#F1F6F9', '#E6EEF3', '#7E8C98', '#76848F'], ville: ['#D6D8DD', '#CCCFD5', '#565B65', '#4F545E'] };
class Crossing extends Vue {
  layout() { this.wide = CW; super.layout(); }
  suit(a) { const s = this.s; s.x = s.fx = a[0]; s.row = s.fr = Math.max(0, a[1]); }
  get eye() { const s = this.s, [, j] = s.state(), to = Math.max(j, s.wall + 4.4); this.e = this.e === undefined || Math.abs(this.e - to) > 12 ? to : lerp(this.e, to, .1); return this.e; }
  y(j) { return 72 - (j - (this.e ?? 0)) * CQ; }
  place(s, t, n) { return [s[0], this.y(s[1]) - s[2] * 2.6]; }
  down(p) { this.o = [p.x, p.y, p.id]; } move(p) { const o = this.o; if (!o || o[2] !== p.id) return; const dx = p.x - o[0], dy = p.y - o[1]; if (Math.hypot(dx, dy) > 22) { this.o = null; if (!this.s.dead) this.s.swipe(dx, dy); } } up(p) { if (this.o?.[2] === p.id && !this.s.dead) this.s.go(0, 1); this.o = null; } cancel() { this.o = null; }
  key(e) { const m = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], ' ': [0, 1] }[e.key]; if (m && !this.s.dead) this.s.go(...m); }
  world(c, n, w) {
    this.eye; const s = this.s, e = this.e, D = T.dark, road = D ? '#3A404A' : '#59616E', water = D ? '#35718A' : '#8CC3D3'; if (!this.demo) this.say(Math.floor(Math.max(0, s.row - 3) / PAYS), LANDS[s.land(s.row)]);
    for (let j = Math.floor(e - 4); j < e + 10; j++) {
      const o = j < 0 ? { k: 0, tr: [] } : s.at(j), y = this.y(j) - CQ / 2, G = SOIL[s.land(j)]; c.fillStyle = o.k === 0 ? G[mod(j, 2) + (D ? 2 : 0)] : o.k === 1 ? road : o.k === 3 ? D ? '#4A4640' : '#A9A296' : o.k === 5 ? D ? '#4F7386' : '#BFDDE9' : water; c.fillRect(-1, y, CW + 2, CQ + .1); if (o.k === 1 && j + 1 < s.R.length && s.at(j + 1).k === 1) { c.fillStyle = 'rgba(255,255,255,.45)'; for (let x = 1; x < CW; x += 9) c.fillRect(x, y - .3, 5, .6); }
      if (o.k === 2) for (const a of s.things(o, n)) { box(c, a - o.len / 2, y + 1.3, o.len, CQ - 2.2, 2.8, '#7A5238'); box(c, a - o.len / 2, y + .9, o.len, CQ - 2.6, 2.8, '#A87650'); for (const q of [-.25, .1, .32]) box(c, a + q * o.len, y + 2.6 + (q > 0 ? 1.6 : 0), 3, .6, .3, '#8A5E40'); }
      if (o.k === 3) { for (let x = 1.4; x < CW; x += 5) box(c, x, y + 1, 2.2, CQ - 2, .5, D ? '#6B5644' : '#7A5D45'); for (const q of [2.2, CQ - 3]) box(c, -1, y + q, CW + 2, .9, 0, D ? '#A7AEBA' : '#DDE1E6'); }
      if (o.k === 4) for (const a of o.pads) { const mine = j === s.row && !s.dead && Math.abs(COLX(a) - s.x) < 1 ? s.sink : 0, k = 1 - mine * .3, x = COLX(a) + (mine > .5 ? Math.sin(n * 40) * .3 : 0), Y = y + CQ / 2 + .4; c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(x, Y + .7, 3.9 * k, 3.3 * k, 0, 0, 7); c.fill(); c.fillStyle = mine > .55 ? COL[7] : '#8DB52B'; c.beginPath(); c.moveTo(x, Y); c.ellipse(x, Y, 3.9 * k, 3.3 * k, 0, .35, 5.95); c.fill(); if (a % 3 === 0) { dot(c, x - 1.8, Y - 1.2, 1, COL[4]); dot(c, x - 1.8, Y - 1.2, .4, '#fff'); } }
      if (o.k === 5) { c.strokeStyle = D ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.9)'; c.lineWidth = .7; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = mod(j * 23 + i * 17, CW); c.beginPath(); c.moveTo(x, y + 2.5 + i % 2 * 3); c.lineTo(x + 5, y + 1.6 + i % 2 * 3); c.stroke(); } }
      if (o.it && !s.had.has(o.it)) gift(c, o.it.k, COLX(o.it.c), y + CQ / 2 - .3, 2.7, n);
    }
    for (let j = Math.floor(e + 10); j > e - 4; j--) {
      const o = j < 0 ? { k: 0, tr: j < -1 ? [0, 1, 2, 3, 4, 5, 6] : [] } : s.at(j), y = this.y(j), Z = s.land(j); if (o.tr) for (const a of o.tr) { const x = COLX(a); c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(x + 1, y + 2.6, 3.5, 1.6, 0, 0, 7); c.fill(); this.bush(c, Z, x, y); }
      if (o.k === 1) for (const a of s.things(o, n)) { const z = o.len, d = Math.sign(o.v), k = COL[o.c]; c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.roundRect(a - z / 2 + .4, y - CQ * .33 + 1, z, CQ * .74, 1.6); c.fill(); box(c, a - z / 2, y - CQ * .37, z, CQ * .74, 1.8, shade(k, -.2)); box(c, a - z / 2, y - CQ * .39, z, CQ * .62, 1.8, k); if (z > 12) { box(c, a - d * z * .14 - z * .33, y - CQ * .34, z * .66, CQ * .5, .9, D ? '#D5DAE2' : '#fff'); box(c, a + d * z * .35 - 1.1, y - CQ * .3, 2.2, CQ * .44, .7, '#26303C'); } else { box(c, a - 2.6 - d * .5, y - CQ * .29, 5.2, CQ * .42, 1, '#26303C'); box(c, a - 1.4 - d * .5, y - CQ * .29, 2.8, CQ * .42, .4, shade(k, .12)); } for (const q of [-1, 1]) dot(c, a + d * (z / 2 - .7), y - .3 + q * 1.9, .6, '#FFE9A8'); }
      if (o.feu != null) { const go = s.halt(o, n); for (const x of [2.1, CW - 2.1]) { box(c, x - 1.5, y - 4.4, 3, 5.4, 1, '#26303C'); dot(c, x, y - 3.1, .95, go ? '#4A525E' : COL[1]); dot(c, x, y - .6, .95, go ? '#A7D13A' : '#4A525E'); } }
      if (o.k === 3) { const q = s.train(o, n), near = q.warn || q.x !== null; for (const [x, i] of [[2.2, 0], [CW - 2.2, 1]]) { box(c, x - 1.7, y - 4.2, 3.4, 3.4, 1, '#26303C'); dot(c, x, y - 2.5, 1.15, near && n * 5 % 2 < 1 === !i ? COL[1] : near ? '#F4A79E' : '#4A525E'); } if (near && !this.demo && Math.abs(j - s.row) < 5 && this.rang !== j + ' ' + Math.floor((n + o.ph) / o.per)) { this.rang = j + ' ' + Math.floor((n + o.ph) / o.per); this.g.sfx('cloche5', { vol: .3 }); }
        if (q.x !== null) { const L = WAGON / 4, C = COL[[1, 2, 6][j % 3]]; c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(q.x - WAGON / 2, y - 1.6, WAGON, CQ * .7); for (let i = 0; i < 4; i++) { const a = q.x - WAGON / 2 + i * L; box(c, a + .3, y - CQ * .5, L - .6, CQ * .86, 1.6, shade(C, -.25)); box(c, a + .3, y - CQ * .54, L - .6, CQ * .7, 1.6, C); for (let k = 0; k < 3; k++) box(c, a + 2.4 + k * 5.2, y - CQ * .4, 3.6, CQ * .3, .7, '#FFE9A8'); } } }
    }
  }
  /** Ce qui barre le passage, selon le pays. */
  bush(c, Z, x, y) {
    if (Z === 'glace') { c.fillStyle = '#9FB4C2'; c.beginPath(); c.moveTo(x - 3.6, y + 2.8); c.lineTo(x - 1.6, y - 4); c.lineTo(x + 1.4, y - 5.4); c.lineTo(x + 3.8, y + 2.8); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 1.6, y - 4); c.lineTo(x + 1.4, y - 5.4); c.lineTo(x + .4, y - .6); c.lineTo(x - 2.2, y - 1.2); c.fill(); }
    else if (Z === 'gare') { box(c, x - 3.4, y - 3.6, 6.8, 6.6, .9, '#8A5E40'); box(c, x - 3.4, y - 4.6, 6.8, 6, .9, '#B98A5E'); line(c, '#8A5E40', .8, [x - 2.4, y - 3.6], [x + 2.4, y + .4]); line(c, '#8A5E40', .8, [x + 2.4, y - 3.6], [x - 2.4, y + .4]); }
    else if (Z === 'rapide') { for (const q of [-2.1, 2.1]) { c.fillStyle = COL[7]; c.beginPath(); c.moveTo(x + q - 1.7, y + 2.6); c.lineTo(x + q, y - 4); c.lineTo(x + q + 1.7, y + 2.6); c.fill(); box(c, x + q - 1, y - .9, 2, 1.2, .2, '#fff'); } }
    else if (Z === 'ville') { box(c, x - 3.2, y - 1.6, 6.4, 4.6, .8, '#7E5A41'); for (const [a, b] of [[-1.8, -2.4], [1.8, -2.4], [0, -4]]) dot(c, x + a, y + b, 2.3, '#8DB52B'); }
    else { box(c, x - .8, y - .5, 1.6, 3.4, .5, '#7A5238'); dot(c, x, y - 2.4, 3.8, Z === 'marais' ? '#8E9A45' : '#5E8A45'); dot(c, x - .8, y - 3.3, 2.5, Z === 'marais' ? '#A8B45A' : '#79A85A'); }
  }
  front(c, n, w) { const y = this.y(this.s.wall - .5); if (y < 104) { const g = T.dark ? '#0C0E11' : '#2B2F37'; c.fillStyle = g; c.beginPath(); c.moveTo(-2, 110); for (let i = 0; i <= 12; i++) c.lineTo(i * CW / 12, y + (i % 2 ? 2.6 : 0) + Math.sin(n * 6 + i) * .5); c.lineTo(CW + 2, 110); c.fill(); } }
  hero(c, s, id, a, n) { const [x, y] = this.place(s, n, n), h = s[2]; c.save(); c.globalAlpha *= a; c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, this.y(s[1]) + 2.9, 2.9 - h * .6, 1.2, 0, 0, 7); c.fill(); for (const q of [-1, 1]) box(c, x + q * 1.4 - .7, y + 1.6, 1.4, 1.6, .5, shade(COL[SLOT[id]], -.35)); c.restore(); guy(this, c, x, y - .6, 6, id, a, 0, 2); if (id === this.g.id) this.halo(c, x, y - .4, 5); }
}
export const traversee = epreuve({
  id: 'traversee', geste: 'Touche pour avancer', name: 'Traversée', rule: 'Touche pour avancer, glisse pour aller sur le côté. Attention à ce qui passe.', calm: 1.5, trio: true,
  how: 'Tous les douze rangs, un autre pays tiré au sort. Les troncs t\'emportent, un nénuphar coule si tu restes dessus, la glace te fait glisser jusqu\'au bout, le train sonne avant de passer. Cinq étoiles font bondir l\'ombre derrière celui qui mène. La bulle encaisse un choc, le cœur rend une vie. L\'ombre avance de plus en plus vite : trois vies, le dernier debout gagne.',
  art: P('M1 9H23V16H1Z', 'G') + Q(3, 9.800, 5.400, 'B', 1.300) + Q(15.500, 9.800, 5.400, 'Y', 1.300) + Q(9, 17.500, 5.500, 'R', 1.300) + L('M11.750 7V2.500M8.500 5L11.750 1.800L15 5', 'K', 2), demo: clip(Cross, Crossing, { seed: 5, from: 1, w: CW, top: 26 }),
}, Cross, Crossing);

/* ---------- Hélice ----------
 * On tourne la tour, la bille tombe par les trous. Tous les neuf étages, un autre genre d'étage. */
const HZ = 12, HR = 27, HI = 7, HE = .34, HS = 24, ST = TAU / HS, FRONT = Math.PI / 2, CEIL = pace(6.5, .16, 21), BLOC = 9;
const FLOORS = { simple: 'Tour simple', tourne: 'Étages tournants', fissure: 'Étages fissurés', porte: 'Trappes', rouge: 'Fournaise', puits: 'Le puits' };
class Helix extends Epreuve {
  constructor(seed) { super(seed, 6000); this.L = []; this.Z = []; this.zone = pioche(this.r, Object.keys(FLOORS)); this.k = 0; this.z = -8; this.v = 0; this.A = 0; this.fall = 0; this.gone = []; this.BOND = 30; this.at(20); }
  land(i) { const k = Math.floor(Math.max(0, i - 2) / BLOC); while (this.Z.length <= k) this.Z.push(this.zone()); return this.Z[k]; }
  /** Un étage : HS parts, 0 vide, 1 plein, 2 rouge, 3 fissuré (cède au premier rebond). w : il tourne ; lid : ses trous se ferment par moments. */
  at(i) {
    const { r, L } = this; while (L.length <= i) {
      const n = L.length, lv = Math.min(1, n / 60), Z = n < 2 ? 'simple' : this.land(n), g = Array(HS).fill(Z === 'fissure' ? 3 : 1), hole = (w, a) => { for (let j = 0; j < w; j++) g[mod(a + j, HS)] = 0; }, x = r.int(HS), y = 8 + r.int(6), a = !n ? 12 : Z === 'puits' && (n - 2) % BLOC ? mod(this.was + r.int(3) - 1, HS) : x, two = r() < .4, sp = r.pick([-1, 1]) * r.range(.45, .8 + lv * .5), ph = r() * 9; this.was = a;
      hole(Math.round(lerp(6, 4, lv)) - (Z === 'fissure' ? 1 : 0), a); if (two && Z !== 'fissure') hole(3, a + y); const reds = r.int(2 + Math.round(lv * 2));
      for (let q = 0; q < 6; q++) { const b = r.int(HS), w = 2 + r.int(2 + Math.round(lv * 2)); if (n > 1 && q < (Z === 'rouge' ? 4 + Math.round(lv * 2) : Z === 'puits' ? 1 : 1 + reds)) for (let j = 0; j < w; j++) if (g[mod(b + j, HS)]) g[mod(b + j, HS)] = 2; }
      const w = Math.round(lerp(6, 4, lv)); for (const j of [a - 1, a - 2, a + w]) if (g[mod(j, HS)] === 2) g[mod(j, HS)] = 1; if (!n) for (let j = 4; j < 9; j++) g[j] = 1;
      const e = { g, Z, c: { simple: 2, tourne: 5, fissure: 7, porte: 6, rouge: 8, puits: 3 }[Z], w: Z === 'tourne' ? sp : 0, lid: Z === 'porte' ? ph : null }, p = this.lot(n < 3 ? 0 : Z === 'puits' ? 1 : .42), q = this.o(), l = []; for (let j = 0; j < HS; j++) if (q < .5 || Z === 'puits' ? !g[j] && !g[mod(j + 1, HS)] : g[j] === 1 || g[j] === 3) l.push(j); const m = this.o.int(1e6); if (p && l.length) e.it = Object.assign(p, { a: l[m % l.length], hole: !g[l[m % l.length]] }); L.push(e);
    } return L[i];
  }
  /** L'angle propre d'un étage à l'instant t. */
  off(o, t) { return (o.w || 0) * t; }
  shut(o, t) { return o.lid !== null && o.lid !== undefined && mod(t + o.lid, 2.3) < .85; }
  /** Ce qu'il y a sous l'angle a de l'étage o, à l'instant t. */
  read(o, a, t, m = 0) { const v = o.g[mod(Math.floor(mod(a - this.off(o, t), TAU) / ST + m), HS)]; return v || (this.shut(o, t) ? 1 : 0); }
  part(o) { return Math.floor(mod(FRONT - this.A - this.off(o, this.t), TAU) / ST); }
  get wall() { return CEIL.at(this.t - 2.5) - 34 + this.bond; }
  /** Le cadeau de l'étage o est-il sous la bille ? */
  near(o) { if (!o.it) return; const d = mod(this.part(o) - o.it.a + 12, HS) - 12; if (Math.abs(d) < 2) this.take(o.it); }
  step(dt) {
    this.tic = dt; this.t += dt; this.ombre(dt); this.v = Math.min(95, this.v + 190 * dt); this.z += this.v * dt; const f = this.k * HZ; this.gone = this.gone.filter(g => this.t - g.t < .7); if (this.z < this.wall) this.die();
    if (this.v > 0 && this.z >= f - 2.4) {
      const o = this.at(this.k), i = this.part(o), p = this.read(o, FRONT - this.A, this.t), smash = this.fall > 2; this.at(this.k + 14); if (p === 0 || smash) { if (this.z >= f - 1.4 || smash) { this.near(o); this.gone.push({ ...o, g: [...o.g], z: f, t: this.t, A: this.A + this.off(o, this.t), s: smash && p > 0 }); if (p && smash) { this.fall = 0; this.v = -40; this.ev.push('smash'); } else this.fall++; this.k++; this.score = this.k; this.ev.push('pass'); } }
      else { if (p === 2) this.die(); if (p === 3) { for (const j of [-1, 0, 1]) if (o.g[mod(i + j, HS)] === 3) o.g[mod(i + j, HS)] = 0; this.ev.push(['crac']); } this.near(o); this.z = f - 2.4; this.v = -43; this.fall = 0; this.hit = this.t; this.ev.push('land'); }
    }
  }
  reset() { while (this.k * HZ - 8 < this.wall + 26) this.k++; this.z = this.k * HZ - 9; this.v = 0; this.fall = 0; this.score = this.k; }
  spin(d) { this.A += d; }
  /** Tourne vers le trou le plus proche, sans toucher le rouge au rebond, et sans tomber dessus à l'étage d'après. */
  auto() {
    const dt = this.tic ?? 1 / 60, SP = 4.2, f = this.k * HZ - 2.4 - this.z, tau = f <= 0 ? 0 : (-this.v + Math.sqrt(Math.max(0, this.v * this.v + 380 * f))) / 190, a = mod(FRONT - this.A, TAU), T = this.t + tau, at = (i, q, m = 0) => this.read(this.at(i), q, T + (i - this.k) * .14, m), red = (i, q) => [-.4, 0, .4].some(m => at(i, q, m) === 2), o = this.at(this.k), g = o.g, F = this.off(o, T); let d = 99, low = 1e9;
    const trap = (i, q, n) => n > 2 || (at(i, q) === 1 || at(i, q) === 3) && !red(i, q) ? 0 : red(i, q) ? 1 : i > this.k + 3 ? 0 : trap(i + 1, q, n + 1) * .7, gift = o.it && !this.had.has(o.it) && this.z - this.wall > 30 ? o.it.a : -9;
    for (let i = 0; i < HS; i++) { const free = !g[i] && !g[mod(i + 1, HS)]; if (!free && g[i] !== 3) continue; const e = mod((i + (free ? 1 : .5)) * ST + F - a + Math.PI, TAU) - Math.PI, k = Math.abs(e) + (free ? 2.2 * trap(this.k + 1, a + e, this.fall + 1) + (this.shut(o, T) ? .7 : 0) : 1.1) - (Math.abs(i - gift) < 2 ? 1.2 : 0); if (k < low) { low = k; d = e; } }
    const w = Math.sign(d) || 1, open = this.fall < 3 && at(this.k, a) === 0 && tau < .09 && trap(this.k + 1, a, this.fall + 1); let go = null; if (!open) for (const s of [w, -w]) { const m = Math.min(s === w ? Math.abs(d) : 1.2, SP * tau); for (let u = m; u >= 0 && go === null; u -= .04) if (this.fall > 2 || !red(this.k, a + s * u)) go = s * u; if (go !== null) break; } this.A -= this.way = clamp(go ?? d, -SP * dt, SP * dt);
  }
  /** La tête ailleurs : le doigt continue sur sa lancée. */
  drift() { this.A -= Math.sign(this.way || 1) * 1.5 * (this.tic ?? 1 / 60); }
  etat() { return [this.z, this.A, this.v]; }
}
class Tower extends Vue {
  TOUR = 'Le plafond bondit';
  fait(e) { if (e[0] === 'crac') { const g = this.g, p = this.spot(this.s.state()); g.sfx('crash', { vol: .35, rate: 1.7 }); g.buzz('click'); g.fx.burst(p.x, p.y + 8, 7, 8, 210, 8); } }
  layout() { this.wide = 70; super.layout(); }
  suit(a, n) { this.s.k = n; this.s.z = a[0]; this.s.A = a[1]; }
  get cam() { const to = this.s.k * HZ - 40; this.e = this.e === undefined || Math.abs(this.e - to) > 90 ? to : lerp(this.e, to, .11); return this.e; }
  place(s) { const a = FRONT + (this.s.A - s[1]) * -1, R = (HR + HI) / 2 + 1; return [this.w / 2 + Math.cos(a) * R, s[0] - (this.e ?? 0) + Math.sin(a) * R * HE - 1]; }
  down(p) { this.o = [p.x, p.id]; } move(p) { if (this.o?.[1] !== p.id) return; this.s.spin(-(p.x - this.o[0]) * (this.demo ? 1 : .0135)); this.o[0] = p.x; } up() { this.o = null; } cancel() { this.o = null; } key(e) { if (e.key === 'ArrowLeft') this.s.spin(.26); if (e.key === 'ArrowRight') this.s.spin(-.26); }
  ev(e) { const g = this.g; if (e === 'land') { g.sfx('tap', { vol: .3, rate: .8 }); this.runs = -1; } else if (e === 'smash') { g.sfx('boom', { vol: .6, rate: 1.3 }); g.buzz('heavy'); g.fx.shake(8); const p = this.spot(this.s.state()); g.fx.burst(p.x, p.y, 7, 18, 380, 11); } else { super.ev(e); g.buzz('tick'); } }
  /** Un étage en perspective : le dessus, puis la tranche du devant. */
  ring(c, x, y, o, A, k = 1, a = 1, lid = 0) {
    const st = TAU / HS, P = (r, q) => [x + Math.cos(q) * r * k, y + Math.sin(q) * r * HE * k], col = [null, o.c === 8 ? T.dark ? '#6E7683' : '#A3A9B4' : COL[o.c], COL[1], shade(COL[o.c], .34), T.dark ? '#565D69' : '#B9BFC9'], base = [null, col[1], COL[1], COL[o.c], col[4]]; c.globalAlpha = a; for (const front of [0, 1]) for (let i = 0; i < HS; i++) { const p = o.g[i] || lid; if (!p) continue; const q = A + i * st, m = Math.sin(q + st / 2) > 0; if (front !== +m) continue; const e = st * 1.04, f = base[p]; if (m) { c.fillStyle = shade(f, -.32); c.beginPath(); for (let j = 0; j <= 3; j++) c.lineTo(...P(HR, q + e * j / 3)); for (let j = 3; j >= 0; j--) { const [X, Y] = P(HR, q + e * j / 3); c.lineTo(X, Y + 3.6 * k); } c.fill(); } for (const b of [q, q + st]) { const j = b === q ? i - 1 : i + 1; if (!o.g[mod(j, HS)] && !lid && Math.cos(b) * (b === q ? 1 : -1) > 0) { c.fillStyle = shade(f, -.42); c.beginPath(); const [X, Y] = P(HR, b), [U, V] = P(HI, b); c.moveTo(X, Y); c.lineTo(X, Y + 3.6 * k); c.lineTo(U, V + 3.6 * k); c.lineTo(U, V); c.fill(); } } }
    for (let i = 0; i < HS; i++) { const p = o.g[i] || lid; if (!p) continue; const q = A + i * st, e = st * 1.03; c.fillStyle = p === 1 && i % 2 ? shade(col[1], .05) : col[p]; c.beginPath(); for (let j = 0; j <= 3; j++) c.lineTo(...P(HR, q + e * j / 3)); for (let j = 3; j >= 0; j--) c.lineTo(...P(HI - 1, q + e * j / 3)); c.fill(); if (p === 3) { c.strokeStyle = shade(COL[o.c], -.3); c.lineWidth = .7 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(...P(HI + 3, q + e * .5)); c.lineTo(...P(15, q + e * (i % 2 ? .2 : .75))); c.lineTo(...P(20, q + e * .55)); c.lineTo(...P(HR - 1, q + e * (i % 2 ? .85 : .2))); c.stroke(); } } c.globalAlpha = 1;
  }
  world(c, n, w) {
    const s = this.s, e = this.cam, x = w / 2; if (!this.demo) this.say(Math.floor(Math.max(0, s.k - 2) / BLOC), FLOORS[s.land(s.k)]); const core = T.dark ? '#3A404A' : '#C9CFD8', i1 = Math.floor((e + 104) / HZ), post = (a, b) => { c.fillStyle = core; c.fillRect(x - HI, a, HI * 2, b - a); c.fillStyle = shade(core, -.12); c.fillRect(x + HI * .3, a, HI * .7, b - a); }; post(-4, 106); for (let i = i1; i >= s.k; i--) { const y = i * HZ - e; const o = s.at(i), A = s.A + s.off(o, n); this.ring(c, x, y, o, A, 1, 1, s.shut(o, n) ? 4 : 0); if (o.it && !s.had.has(o.it)) { const q = A + (o.it.a + (o.it.hole ? 1 : .5)) * ST, R = (HR + HI) / 2 + 1; gift(c, o.it.k, x + Math.cos(q) * R, y + Math.sin(q) * R * HE - 3.2, 2.7, n); } post(y - HZ + 1, y); c.fillStyle = core; c.beginPath(); c.ellipse(x, y, HI, HI * HE, 0, 0, Math.PI); c.fill(); }
    post(-4, s.k * HZ - e - HZ + 2); for (const g of s.gone) { const q = (n - g.t) / .7; if (q >= 0 && q < 1) this.ring(c, x, g.z - e - q * (g.s ? -14 : 9), g, g.A + q, 1 + q * (g.s ? .9 : .4), 1 - q); } const y = s.wall - e; if (y > -8) { c.fillStyle = T.dark ? '#0C0E11' : '#2B2F37'; c.beginPath(); c.moveTo(-2, -10); for (let i = 0; i <= 12; i++) c.lineTo(i * w / 12, y + (i % 2 ? 0 : 3)); c.lineTo(w + 2, -10); c.fill(); }
  }
  hero(c, s, id, a, n) { const [x, y] = this.place(s), me = id === this.g.id, near = me && this.s.hit && n - this.s.hit < .09 ? .8 : 1, st = clamp(s[2] / 260, -.12, .3); if (me && this.s.fall > 2) for (let i = 1; i < 5; i++) { c.globalAlpha = .4 - i * .08; dot(c, x, y - i * 3, 2.6 - i * .35, i % 2 ? COL[3] : COL[7]); } c.globalAlpha = a; c.fillStyle = 'rgba(0,0,0,.2)'; if (me) { c.beginPath(); c.ellipse(x, this.s.k * HZ - this.e + (HR + HI) / 2 * HE + .6, 2.6, .9, 0, 0, 7); c.fill(); } c.save(); c.translate(x, y); c.scale((2 - near) * (1 - st * .5), near * (1 + st)); guy(this, c, 0, -2.6, me ? 5.6 : 4.6, id, me ? 1 : .8, 0, 2); if (me) this.halo(c, 0, -2.6, 4.8); c.restore(); c.globalAlpha = 1; }
}
export const helice = epreuve({
  id: 'helice', geste: 'Glisse pour tourner', name: 'Hélice', rule: 'Glisse pour tourner la tour. Tombe par les trous, jamais sur le rouge.', calm: 1.5, trio: true,
  how: 'Trois étages traversés d\'un coup, et tu casses le suivant, même rouge. Tous les neuf étages, un autre genre : étages qui tournent, dalles fissurées qui cèdent au premier rebond, trappes qui s\'ouvrent et se ferment, longs puits. Cinq étoiles font bondir le plafond de celui qui mène. La bulle encaisse un choc, le cœur rend une vie. Le plafond descend de plus en plus vite : trois vies, le dernier debout gagne.',
  art: L('M12 1V23', 'G', 4) + P('M2 8Q12 13 22 8V10.500Q12 15.500 2 10.500Z', 'B') + P('M2 17Q12 22 22 17V19.500Q12 24.500 2 19.500Z', 'V') + O(7.500, 5.500, 2.600, 'R'), demo: clip(Helix, Tower, { seed: 9, from: 2, w: 70, top: 14 }),
}, Helix, Tower);

/* ---------- Anneaux ----------
 * On ne traverse que sa couleur. Tous les cinq obstacles, une autre forme. */
const INK4 = [1, 2, 3, 5], GAPY = 56, TH = 3.4, FLOOR = pace(8.2, .12, 19), KICK = 47, FALL = 128, LOT5 = 5, SEG = 13;
const SHAPES = { anneau: 'Anneaux', double: 'Anneaux doubles', carre: 'Carrés', barre: 'Barrières', moulin: 'Moulins', cam: 'Caméléon' };
class Rings extends Epreuve {
  constructor(seed) { super(seed, 6100); this.O = []; this.Z = []; this.zone = pioche(this.r, Object.keys(SHAPES)); this.y = 0; this.v = KICK; this.k = 0; this.top = 0; this.wait = 0; this.BOND = 18; this.col = this.ring(0).c; this.ring(6); }
  land(i) { const k = Math.floor(Math.max(0, i - 1) / LOT5); while (this.Z.length <= k) this.Z.push(this.zone()); return this.Z[k]; }
  /** Un obstacle. f : sa forme ; cam : la pastille qui le précède change de couleur toute seule. */
  ring(i) {
    const { r, O } = this; while (O.length <= i) {
      const n = O.length, lv = Math.min(1, n / 24), Z = n < 1 ? 'anneau' : this.land(n), R0 = r.range(15, 18.5), w = r.pick([-1, 1]) * lerp(r.range(1.5, 2), r.range(2.1, 3), lv), ph = r() * TAU, c = r.int(4), x = r(), y = r(), f = Z === 'cam' ? ['anneau', 'carre', 'barre'][Math.floor(x * 3)] : Z, swing = lv > .3 && y < .3 && f !== 'barre' && f !== 'moulin', R = f === 'double' ? 19 : R0;
      O.push({ y: 34 + n * GAPY, R: f === 'barre' ? 15 : f === 'moulin' ? 15 : f === 'carre' ? 17.5 : R, S: 13, w: f === 'moulin' ? Math.abs(w) * (x < .5 ? -.55 : .55) : f === 'carre' || f === 'double' ? w * .75 : w, ph, c, f, swing, cam: Z === 'cam', cx: x < .5 ? -12 : 12, rest: { carre: [14, -7, 32], barre: [12, -4, 24], double: [R, 12 - R, R + 12], moulin: [99, 17, 23] }[f] ?? [R, 5 - R, R + 12], it: n > 1 ? this.lot(f === 'moulin' ? .25 : .5) : null });
    } return O[i];
  }
  /** L'angle d'un obstacle : il tourne, ou se balance d'un côté puis de l'autre. */
  spin(o, t) { return o.swing ? o.ph + o.w * 1.3 * Math.sin(t * 1.1 + o.ph) * 1.4 : o.ph + o.w * t; }
  /** L'anneau du dedans tourne à l'envers, calé pour que la bonne couleur s'aligne à chaque tour. */
  twin(o, A) { return Math.PI - (o.c + .5) * Math.PI - A; }
  /** La couleur de la balle : celle de la dernière pastille avalée. La pastille i mène à l'obstacle i. */
  dye(i, t) { const o = this.ring(i); return o.cam ? (o.c + Math.floor(t / 1.1)) % 4 : o.c; }
  pill(i) { return this.ring(i).y - GAPY / 2 + 1; }
  /** Les couleurs touchées à la hauteur d de l'obstacle o ; e élargit la balle, m décale un peu l'angle. */
  meet(o, d, t, e, m) {
    const l = [], th = TH / 2 + 1.7 + e, A = this.spin(o, t); if (o.f === 'anneau' || o.f === 'double') { for (const [R, s] of o.f === 'double' ? [[o.R, 1], [o.R - 6.5, -1]] : [[o.R, 1]]) if (Math.abs(Math.abs(d) - R) < th) l.push(Math.floor(mod((d > 0 ? -Math.PI / 2 : Math.PI / 2) + m - (s > 0 ? A : this.twin(o, A)), TAU) / TAU * 4)); }
    else if (o.f === 'carre') { const a = A + m, x = -d * Math.sin(a), y = -d * Math.cos(a), k = Math.max(Math.abs(x), Math.abs(y)); if (Math.abs(k - o.S) < th) l.push(Math.abs(x) > Math.abs(y) ? x > 0 ? 0 : 2 : y > 0 ? 1 : 3); }
    else if (o.f === 'barre') { for (let i = 0; i < 2; i++) if (Math.abs(d - this.bar(o, i)) < th) l.push(mod(Math.floor((this.belt(o, i, t) + m * 14) / SEG), 4)); }
    else { const a = -(A + m), X = -o.cx, Y = -d, x = X * Math.cos(a) - Y * Math.sin(a), y = X * Math.sin(a) + Y * Math.cos(a); for (const [u, v, k] of [[x, y, 0], [y, x, 1], [-x, y, 2], [-y, x, 3]]) if (Math.abs(v) < th && u > 1 && u < 17 + 1.7) l.push(k); }
    return l;
  }
  /** Barrières : la hauteur de la i-ième, et ce qui défile sous la balle. */
  bar(o, i) { return i ? 11 : -11; } belt(o, i, t) { return o.ph * 20 + (i % 2 ? -1 : 1) * o.w * 8.5 * t; }
  bad(y, t, k = this.k, m = 0) { for (const i of [k, k + 1]) { const o = this.ring(i), d = y - o.y; if (Math.abs(d) > 27) continue; const c = i > k || this.dyed !== i ? this.dye(i, t) : this.col, w = m ? [m, -m] : [0]; for (const q of w) if (this.meet(o, d, t, m * 4, q).some(x => x !== c)) return true; } return false; }
  get wall() { return FLOOR.at(this.t - 3) - 66 + this.bond; }
  step(dt) {
    this.t += dt; this.ombre(dt); this.v -= FALL * dt; this.y += this.v * dt; const o = this.ring(this.k); this.ring(this.k + 4); if (this.y > this.top) this.top = this.y; if (this.y < this.low) { this.y = this.low; this.v = Math.max(0, this.v); }
    if (o.it && Math.abs(this.y - o.y) < 4.5) this.take(o.it); if (this.dyed !== this.k && this.y > this.pill(this.k) - 3) { this.dyed = this.k; this.col = this.dye(this.k, this.t); if (this.k) this.ev.push(['teint']); }
    if (this.bad(this.y, this.t)) this.die(); if (this.y > o.y + o.R + 7) { this.k++; this.score = this.k; this.ev.push('pass'); } if (this.y < this.wall) this.die();
  }
  /** On ne retombe pas plus bas que l'anneau passé, ni que la pastille avalée. */
  get low() { const o = this.k ? this.ring(this.k - 1) : null; return Math.max(o ? o.y + o.R + 4.5 : -4, this.dyed === this.k && this.k ? this.pill(this.k) - 9 : -99); }
  reset() { const o = this.ring(this.k); if (o.y - o.R - 9 < this.wall + 22) { this.k++; this.score = this.k; } const n = this.ring(this.k); this.y = n.y - n.R - 9; this.v = KICK * .5; if (this.dyed !== this.k) { this.dyed = this.k; this.col = this.dye(this.k, this.t); } }
  tap() { this.v = KICK; this.ev.push('jump'); }
  /** Cherche une suite de coups qui passe l'obstacle et s'y tient ; sinon une qui tient en l'air. */
  auto() {
    if (this.t - (this.seen ?? -9) > .2) this.todo = null; this.seen = this.t; if (this.t < this.wait) return; this.wait = this.t + .099; if (this.todo?.length && this.tk === this.k) { if (this.todo.shift()) this.tap(); return; }
    const o = this.ring(this.k), [edge, rest, under] = o.rest, out = this.y - o.y < -edge || o.f === 'moulin', goal = o.y + (out ? rest : o.R + 6), N = clamp(Math.ceil((goal - this.y) / 3.6) + 2, 6, 12), hov = o.y + (out ? -under : -2), path = [];
    const go = (y, v, t, n, need) => { if (need && y > goal) return true; if (!n) return !need; for (const a of need || y < hov ? [1, 0] : [0, 1]) { if (a && v > 28) continue; let Y = y, V = a ? KICK : v, q = t, ok = true; for (let i = 0; i < 6 && ok; i++) { V -= FALL / 60; Y += V / 60; q += 1 / 60; ok = !this.bad(Y, q, this.k, .1) && Y > this.wall; } if (ok && go(Y, V, q, n - 1, need)) { path.push(a); return true; } } return false; };
    this.todo = null; if (go(this.y, this.v, this.t, N, true)) { path.reverse(); this.tk = this.k; if (path.shift()) this.tap(); this.todo = path; return; } path.length = 0; const a = go(this.y, this.v, this.t, 7, false) ? path.at(-1) : this.v < 0 ? 1 : 0; if (a) this.tap();
  }
  /** La tête ailleurs : il saute sans regarder. */
  drift() { if (this.t > this.wait) { this.wait = this.t + .22; this.todo = null; if (this.v < 10) this.tap(); } }
  etat() { return [this.y, this.v]; }
}
class Anneaux extends Vue {
  TOUR = 'Les pointes bondissent';
  fait(e, p) { if (e[0] === 'teint') { const g = this.g; g.sfx('pop', { rate: 1.5, vol: .5 }); g.fx.ring(p.x, p.y, 34, INK4[this.s.col]); } }
  layout() { this.wide = 62; super.layout(); }
  suit(a, n) { this.s.k = this.s.dyed = n; this.s.y = a[0]; }
  get cam() { const s = this.s, to = Math.max(s.y + 14, s.ring(s.k).y - 8); this.e = this.e === undefined || Math.abs(this.e - to) > 120 ? to : lerp(this.e, to, .07); return this.e; }
  y(y) { return 50 - (y - (this.e ?? 0)); } place(s) { return [this.w / 2, this.y(s[0])]; }
  arcs(c, x, y, R, a, th = TH, A = 1) { c.lineWidth = th; c.lineCap = 'butt'; for (let i = 0; i < 4; i++) { c.globalAlpha = A; c.strokeStyle = COL[INK4[i]]; c.beginPath(); c.arc(x, y, R, a + i * TAU / 4 + .035, a + (i + 1) * TAU / 4 - .035); c.stroke(); } c.globalAlpha = 1; }
  world(c, n, w) {
    this.cam; const s = this.s, x = w / 2; if (!this.demo) this.say(Math.floor(Math.max(0, s.k - 1) / LOT5), SHAPES[s.land(s.k)]);
    for (let i = Math.max(0, s.k - 1); i < s.k + 4; i++) {
      const o = s.ring(i), y = this.y(o.y); if (y < -30 || y > 130) continue; const old = i < s.k ? .25 : 1, A = s.spin(o, n); this.form(c, o, x, y, A, n, old, w); if (o.it && !s.had.has(o.it) && i >= s.k) gift(c, o.it.k, x, y, 3, n);
      if (i > s.k || i === s.k && s.dyed !== i && i) { const Y = this.y(s.pill(i)); if (o.cam) { const k = mod(n / 1.1, 1); c.strokeStyle = COL[INK4[s.dye(i, n)]]; c.lineWidth = 1; c.beginPath(); c.arc(x, Y, 4.4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); c.stroke(); } c.save(); c.translate(x, Y); c.rotate(n * 2); for (let j = 0; j < 4; j++) { c.fillStyle = COL[INK4[j]]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 2.6, j * TAU / 4, (j + 1) * TAU / 4); c.fill(); } c.restore(); dot(c, x, Y, 1.6, COL[INK4[s.dye(i, n)]]); }
    }
    const y = this.y(s.wall); if (y < 104) { c.fillStyle = T.dark ? '#0C0E11' : '#2B2F37'; c.beginPath(); c.moveTo(-2, 110); for (let i = 0; i <= 12; i++) c.lineTo(i * w / 12, y + (i % 2 ? 3 : 0)); c.lineTo(w + 2, 110); c.fill(); }
  }
  /** Une forme à quatre couleurs. */
  form(c, o, x, y, A, n, a, w) {
    const s = this.s, k = i => COL[INK4[i]]; if (o.f === 'anneau' || o.f === 'double') { this.arcs(c, x, y, o.R, A, TH, a); if (o.f === 'double') this.arcs(c, x, y, o.R - 6.5, s.twin(o, A), TH, a); return; } c.globalAlpha = a;
    if (o.f === 'carre') { c.save(); c.translate(x, y); c.rotate(A); c.lineWidth = TH; c.lineCap = 'butt'; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); c.strokeStyle = k(i); c.beginPath(); c.moveTo(o.S, -o.S - TH / 2 + .5); c.lineTo(o.S, o.S + TH / 2 - 3.9); c.stroke(); c.restore(); } c.restore(); }
    else if (o.f === 'barre') for (let i = 0; i < 2; i++) { const Y = y - s.bar(o, i), b = s.belt(o, i, n), j0 = Math.floor((b - x) / SEG) - 1; c.fillStyle = T.cell; for (let j = j0; j < j0 + w / SEG + 3; j++) box(c, x + j * SEG - b + .3, Y - TH / 2, SEG - .6, TH, .9, k(mod(j, 4))); }
    else { const X = x + o.cx; c.save(); c.translate(X, y); c.rotate(A); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); box(c, 1, -TH / 2, 16, TH, 1.6, k(i)); c.restore(); } dot(c, 0, 0, 3, T.dark ? '#565D69' : '#9AA1AD'); c.restore(); }
    c.globalAlpha = 1;
  }
  hero(c, s, id, a) { const [x, y] = this.place(s); if (id !== this.g.id) { const X = x + (this.g.ids.indexOf(id) - (this.g.ids.length - 1) / 2) * 9; if (Math.abs(y) < 200) guy(this, c, X, y, 4, id, a, 0, 2); return; } this.halo(c, x, y, 4.2); const k = COL[INK4[this.s.col]], st = clamp(s[1] / 300, -.14, .2); c.save(); c.translate(x, y); c.scale(1 - st * .5, 1 + st); dot(c, 0, 0, 2.9, shade(k, -.25)); dot(c, 0, -.15, 2.6, k); for (const q of [-1, 1]) { dot(c, q * .95, -.5, .75, '#fff'); dot(c, q * .95, -.6 - st * 1.5, .36, '#16181D'); } c.restore(); }
}
export const anneaux = epreuve({
  id: 'anneaux', geste: 'Touche pour sauter', name: 'Anneaux', rule: 'Touche pour sauter. Ne traverse que la partie de ta couleur.', calm: 1.2, trio: true,
  how: 'Chaque pastille donne une nouvelle couleur à la balle. Tous les cinq obstacles, une autre forme tirée au sort : anneaux, carrés, barrières qui défilent, moulins. Chez le caméléon, la pastille change toute seule : prends-la au bon moment pour choisir ta couleur. Cinq étoiles font bondir les pointes sous celui qui mène. La bulle encaisse un choc, le cœur rend une vie. Trois vies, le dernier debout gagne.',
  art: `<g fill="none" stroke-width="3.600"><path d="M12 2.500A8.500 8.500 0 0 1 20.500 11" stroke="#C5402D"/><path d="M20.500 11A8.500 8.500 0 0 1 12 19.500" stroke="#2C54A6"/><path d="M12 19.500A8.500 8.500 0 0 1 3.500 11" stroke="#E4AF33"/><path d="M3.500 11A8.500 8.500 0 0 1 12 2.500" stroke="#4B9AB3"/></g>` + O(12, 11, 2.600, 'R') + L('M12 22.800V22.600', 'K', 2), demo: clip(Rings, Anneaux, { seed: 4, from: 3, w: 62, top: 14 }),
}, Rings, Anneaux);

/* ---------- Liane ----------
 * On s'accroche, on se balance, on lâche. Tous les huit crochets, un autre passage. */
const SG = 92, REACH = 50, LP = pace(24, .8, 66), SOLE = 89, HUIT = 8, CEDE = 1.25;
const VINES = { simple: 'Grand saut', mobile: 'Crochets baladeurs', friable: 'Crochets fragiles', tremplin: 'Tremplins', scie: 'Scies', turbo: 'Cerceaux' };
class Swing extends Epreuve {
  constructor(seed) { super(seed, 6200); this.Z = []; this.zone = pioche(this.r, Object.keys(VINES)); this.N = [{ x: 30, y: 16, Z: 'simple' }]; this.hold = false; this.i = 0; this.wait = 0; this.cut = new Set(); this.BOND = 34; this.node(30); this.hang(0); }
  land(i) { const k = Math.floor(i / HUIT); while (this.Z.length <= k) this.Z.push(this.zone()); return this.Z[k]; }
  /** Pendu à une liane : on part de là, et on y reste un moment tant qu'on n'a rien touché. */
  hang(i) { const o = this.N[i], [X, Y] = this.pos(i); this.h = this.i = i; this.cut.delete(i); this.x = X - 14; this.y = Y + 17; this.L = Math.hypot(14, 17); this.vx = 22; this.vy = 16; this.got = this.t; }
  /** Un crochet, et ce qui attend entre lui et le précédent : un tremplin, une scie, un cerceau, un cadeau. */
  node(i) {
    const { r, N } = this; while (N.length <= i) {
      const n = N.length, lv = Math.min(1, n / 40), o = N.at(-1), Z = this.land(n), a = r(), b = r(), wide = Z === 'tremplin' && n % 2 === 0, gap = r.range(24, 31) + lv * 12 + (wide ? 34 : 0), e = { x: o.x + gap, y: clamp(o.y + r.range(-9, 9), 9, 32), Z }; if (Z === 'mobile') { e.dx = a < .5 ? 7 + lv * 3 : 0; e.dy = a < .5 ? 0 : 7; e.w = 1.5 + b; e.ph = b * 40; }
      if (wide) e.pad = [o.x + 13, e.x - 9]; if (Z === 'scie' && n % 2) e.saw = { x: o.x + gap / 2, y: 68 - lv * 5, d: 12, w: 1.4 + a, ph: b * 9, R: 6 }; if (Z === 'turbo' && n % 2) e.hoop = { x: o.x + gap / 2, y: 36 + a * 18 }; const g = this.lot(n < 2 ? 0 : .5), v = this.o(), w = this.o(); if (g) e.it = Object.assign(g, { x: o.x + gap * (.3 + v * .4), y: 26 + w * 38 }); N.push(e);
    } return N[i];
  }
  /** Où est un crochet, à l'instant t. */
  pos(i, t = this.t) { const o = this.node(i); return o.w ? [o.x + o.dx * Math.sin(t * o.w + o.ph), o.y + o.dy * Math.sin(t * o.w + o.ph) + (o.dy ? 3 : 0)] : [o.x, o.y]; }
  get wall() { return LP.at(this.t - 3.5) - 42 + this.bond; }
  /** La meilleure prise : devant, à portée. */
  pick() { let b = -1, bs = 1e9; for (let i = Math.max(0, this.i - 2); this.node(i).x < this.x + REACH + 12; i++) { const [X, Y] = this.pos(i), d = Math.hypot(X - this.x, Y - this.y); if (d > REACH || Y > this.y - 2 || X < this.x - 6 || this.cut.has(i)) continue; const s = Math.abs(X - this.x - 15) + d * .2; if (s < bs) { bs = s; b = i; } } return b; }
  grab() { if (this.h >= 0) return; const i = this.pick(); if (i < 0) return; this.h = i; this.i = Math.max(this.i, i); this.got = this.t; const [X, Y] = this.pos(i); this.L = Math.max(9, Math.hypot(X - this.x, Y - this.y)); this.ev.push('grab'); }
  drop() { if (this.h < 0) return; this.h = -1; this.vx = Math.max(this.vx * 1.04, 22); this.vy = this.vy * 1.04 - 9; this.ev.push('jump'); }
  tap() { this.hold = true; this.grab(); } free() { this.hold = false; this.drop(); }
  /** Un crochet fragile cède au bout d'un moment. */
  get crack() { return this.h >= 0 && this.N[this.h].Z === 'friable' ? clamp((this.t - this.got) / CEDE, 0, 1) : 0; }
  step(dt) {
    this.t += dt; this.ombre(dt); if (this.hold && this.h < 0) this.grab(); else if (!this.hold && this.h >= 0 && this.t > this.idle) this.drop(); if (this.crack >= 1 && this.t > this.idle) { this.cut.add(this.h); this.ev.push(['cede']); this.h = -1; }
    this.vy += SG * dt; if (this.h >= 0) { const [X, Y] = this.pos(this.h), s = Math.hypot(this.vx, this.vy); if (this.vx > 0 && s < 74) { this.vx *= 1 + .5 * dt; this.vy *= 1 + .5 * dt; } this.x += this.vx * dt; this.y += this.vy * dt; this.L = Math.max(12, this.L - 5 * dt); const dx = this.x - X, dy = this.y - Y, d = Math.hypot(dx, dy) || 1; if (d > this.L) { const nx = dx / d, ny = dy / d, vr = this.vx * nx + this.vy * ny; this.x = X + nx * this.L; this.y = Y + ny * this.L; if (vr > 0) { this.vx -= vr * nx; this.vy -= vr * ny; } } } else { this.x += this.vx * dt; this.y += this.vy * dt; if (this.vy > 80) this.vy = 80; } if (this.y < 3) { this.y = 3; this.vy = Math.max(0, this.vy); }
    this.score = Math.max(this.score, this.x / 10); const p = Math.floor(this.x / 60); if (p > (this.pp ?? 0)) { this.pp = p; this.ev.push('pass'); } this.meet(); if (this.y > 97 || this.x < this.wall) this.die(); if (this.y > 97) { this.y = 97; this.vy = -60; }
  }
  /** Tremplins, scies, cerceaux et cadeaux autour de moi. */
  meet() {
    for (let i = Math.max(1, this.i - 1); i < this.i + 5; i++) { const o = this.node(i); if (o.pad && this.y > SOLE - 3 && this.vy > 0 && this.x > o.pad[0] && this.x < o.pad[1]) { this.y = SOLE - 3; this.vy = -98; this.vx = Math.max(this.vx, 34); this.ev.push(['bond']); } if (o.it && Math.hypot(o.it.x - this.x, o.it.y - this.y) < 6.4) this.take(o.it); if (o.saw && Math.hypot(o.saw.x - this.x, this.saw(o.saw) - this.y) < o.saw.R + 2.4) this.die(); if (o.hoop && !this.had.has(o.hoop) && Math.abs(o.hoop.x - this.x) < 2 && Math.abs(o.hoop.y - this.y) < 10) { this.had.add(o.hoop); this.vx = Math.min(92, this.vx + 16); this.vy -= 14; this.ev.push(['file']); } }
  }
  saw(o, t = this.t) { return o.y + o.d * Math.sin(t * o.w + o.ph); }
  reset() { this.hold = false; this.x = Math.max(this.x, this.wall + 34); let i = 0; while (this.node(i).x < this.x + 12) i++; this.hang(i); }
  auto() { if (this.h < 0) { this.hold = false; if (this.t > this.wait && (this.vy > 4 || this.y > 48)) this.tap(); } else { const [X] = this.pos(this.h), dx = this.x - X; if (dx > this.L * .5 && this.vy < 0 || dx > this.L * .8 || this.vx < 0 && dx > 0 && this.t - this.got > .4 || this.crack > .82 && this.vx > 8 && dx > -4) { this.free(); this.wait = this.t + .16; } } }
  /** La tête ailleurs : lâche trop tôt. */
  drift() { if (this.h >= 0 && this.t - this.got > .12) this.free(); }
  etat() { return [this.x, this.y, this.h, this.vx, this.vy]; }
}
class Vines extends Vue {
  /** En hauteur, on recule un peu pour voir venir le crochet suivant. */
  layout() { const A = this.g.area; this.wide = A.w < A.h ? 76 : 0; super.layout(); }
  fait(e, p) { const g = this.g; if (e[0] === 'bond') { g.sfx('pop', { rate: .6 }); g.buzz('heavy'); g.fx.burst(p.x, p.y, 5, 9, 260, 8); } else if (e[0] === 'cede') { g.sfx('crash', { vol: .4, rate: 1.5 }); g.buzz('click'); } else if (e[0] === 'file') { g.sfx('zap', { vol: .5 }); g.buzz('click'); g.fx.ring(p.x, p.y, 70, 3); } }
  suit(a) { const s = this.s; s.x = a[0]; s.y = a[1]; s.h = -1; while (s.node(s.i + 1).x < s.x) s.i++; }
  get cam() { const to = this.s.x; this.e = this.e === undefined || Math.abs(this.e - to) > 60 ? to : lerp(this.e, to, .14); return this.e; }
  X(x) { return x - (this.e ?? 0) + this.w * .36; } place(s) { return [this.X(s[0]), s[1]]; }
  up() { this.s.free(); } cancel() { this.s.free(); } key(e) { if (e.key === ' ') { if (this.s.hold) this.s.free(); else this.s.tap(); } }
  ev(e) { if (e === 'grab') { this.g.sfx('pick', { vol: .6 }); this.g.buzz('click'); } else super.ev(e); }
  world(c, n, w) {
    this.cam; const s = this.s, e = this.e; if (!this.demo) this.say(Math.floor(s.i / HUIT), VINES[s.land(s.i)]); for (const [v, h, k] of [[.18, 44, .5], [.4, 26, .9]]) { c.globalAlpha = k; c.fillStyle = T.cell; for (let i = -1; i < w / 13 + 2; i++) { const j = i + Math.floor(e * v / 13), x = j * 13 - e * v; box(c, x, 100 - h - mod(j * 7919, 11) * 1.6, 11.5, 90, 1.5, T.cell); } } c.globalAlpha = 1;
    c.fillStyle = T.dark ? '#2A2F37' : '#C9CFD8'; c.fillRect(-1, -1, w + 2, 4.5); for (let i = Math.floor(e / 8) - 6; i * 8 - e < w; i++) box(c, this.X(i * 8), 3, 7.4, 1.4, .5, T.line); const best = s.h < 0 && !this.demo ? s.pick() : s.h; for (let i = Math.max(0, s.i - 6); i < s.N.length; i++) { const o = s.N[i], [hx, hy] = s.pos(i, n), x = this.X(hx); if (this.X(o.x) < -70) continue; if (this.X(o.x) > w + 80) break; this.extra(c, o, n); if (o.w) { c.globalAlpha = .7; line(c, T.line, 1.4, [this.X(o.x - o.dx), o.y + (o.dy ? 3 - o.dy : 0)], [this.X(o.x + o.dx), o.y + (o.dy ? 3 + o.dy : 0)]); c.globalAlpha = 1; } line(c, T.line, .8, [x, 3], [x, hy]); if (s.cut.has(i)) continue; const on = i === best, f = o.Z === 'friable', q = i === s.h ? s.crack : 0, X = x + (q > .4 ? Math.sin(n * 50) * q * .7 : 0); dot(c, X, hy, on ? 2.8 : 2.2, on ? COL[7] : f ? COL[1] : o.w ? COL[2] : COL[8]); if (f) { c.strokeStyle = T.panel; c.lineWidth = .7; c.beginPath(); c.moveTo(X - 1.6, hy - 1.4); c.lineTo(X - .1, hy + .2); c.lineTo(X + 1.5, hy + 1.6); c.stroke(); } else dot(c, X, hy, 1, T.panel); }
    c.fillStyle = COL[1]; c.beginPath(); c.moveTo(-1, 101); const k = mod(this.X(0), 6); for (let i = -1; i < w / 6 + 2; i++) { c.lineTo(k + i * 6, 101); c.lineTo(k + i * 6 + 3, 94.5); } c.lineTo(w + 6, 101); c.fill(); for (let i = Math.max(1, s.i - 4); i < s.i + 8; i++) { const o = s.node(i); if (!o.pad) continue; const a = this.X(o.pad[0]), l = o.pad[1] - o.pad[0], u = this.lean?.i === i ? 1 : 0; box(c, a, 93, l, 9, 1.5, shade(COL[5], -.3)); box(c, a - 1, SOLE, l + 2, 4.4, 2, COL[5]); for (let k = 5; k < l - 3; k += 9) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(a + k - 1.8, SOLE + 3.1); c.lineTo(a + k, SOLE + 1.1); c.lineTo(a + k + 1.8, SOLE + 3.1); c.fill(); } } const wl = this.X(s.wall); if (wl > -4) { c.fillStyle = T.dark ? '#0C0E11' : '#2B2F37'; c.beginPath(); c.moveTo(-10, -2); for (let i = 0; i <= 14; i++) c.lineTo(wl + (i % 2 ? 3 : 0), i * 102 / 14); c.lineTo(-10, 102); c.fill(); }
  }
  /** Scie, cerceau et cadeau d'un passage. */
  extra(c, o, n) {
    const s = this.s; if (o.saw) { const x = this.X(o.saw.x), y = s.saw(o.saw, n), R = o.saw.R; line(c, T.line, 1, [x, o.saw.y - o.saw.d], [x, 98]); c.save(); c.translate(x, y); c.rotate(n * 7); c.fillStyle = T.dark ? '#B9BFC9' : '#6D7480'; c.beginPath(); for (let i = 0; i < 20; i++) { const a = i * TAU / 20, q = i % 2 ? R : R * 1.24; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); dot(c, 0, 0, R * .36, COL[1]); c.restore(); }
    if (o.hoop) { const x = this.X(o.hoop.x), y = o.hoop.y, had = s.had.has(o.hoop); c.globalAlpha = had ? .3 : 1; c.strokeStyle = COL[3]; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 3.4, 10, 0, 0, 7); c.stroke(); c.lineWidth = 1; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = COL[7]; for (const q of [-2, 2]) { c.beginPath(); c.moveTo(x + q - 1.4, y - 2.4); c.lineTo(x + q + 1, y); c.lineTo(x + q - 1.4, y + 2.4); c.stroke(); } c.globalAlpha = 1; }
    if (o.it && !s.had.has(o.it)) gift(c, o.it.k, this.X(o.it.x), o.it.y, 3.2, n);
  }
  hero(c, s, id, a, n = 0, t = n) { const [x, y] = this.place(s), h = Math.round(s[2]); let rot = clamp(s[4] / 140, -.5, .5); if (h >= 0 && this.s.node(h)) { const [hx, hy] = this.s.pos(h, t), o = { y: hy }, X = this.X(hx); if (Math.hypot(X - x, o.y - y) < REACH + 12) { c.globalAlpha *= a; line(c, WOODY, .9, [x, y - 1], [X, o.y]); c.globalAlpha /= a; rot = Math.atan2(x - X, y - o.y) * -.7; } } guy(this, c, x, y, 6.6, id, a, rot); if (id === this.g.id) this.halo(c, x, y, 5.6); }
}
const WOODY = '#B98A5E';
export const liane = epreuve({
  id: 'liane', geste: 'Appuie pour t\'accrocher', name: 'Liane', rule: 'Reste appuyé pour t\'accrocher et te balancer, lâche pour sauter.', calm: 1.4, trio: true,
  how: 'Lâche en remontant pour aller loin. En bas, des pointes. Tous les huit crochets, un autre passage tiré au sort : crochets qui bougent, crochets fragiles qui cèdent, tremplins au sol, scies, cerceaux qui te lancent. Cinq étoiles font bondir l\'ombre derrière celui qui mène. La bulle encaisse un choc, le cœur rend une vie. Trois vies, le dernier debout gagne.',
  art: O(6, 4, 2.600, 'O') + O(19, 6, 2.600, 'G') + L('M6 4L13.500 14', 'K', 1.800) + Q(10.700, 11.500, 7, 'R', 1.500) + P('M1 23L4.500 18.500L8 23L11.500 18.500L15 23L18.500 18.500L22 23Z', 'V'), demo: clip(Swing, Vines, { seed: 6, from: 2 }),
}, Swing, Vines);
