// La glissade : une seule patinoire pour tous. On file jusqu'à un obstacle, et les autres en sont.
import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, drawn } from '../core/util.js';
import { box, dot } from '../core/kit.js';
import { eyes, k01, io, tip } from '../core/mini.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { Rush } from './coups.js';

const SECS = 80, LAST = 15, STEAL = 3, HELP = 2, TAKE = 8, LONG = 27, PAUSE = .13, SWAP = [3, 2, 1, 0], DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], sizeOf = n => n < 3 ? [7, 9] : n < 5 ? [8, 11] : [9, 12];
const KINDS = { snow: 'La neige arrête ton bloc', turns: 'Les flèches te font tourner', doors: 'Une porte mène à l\'autre', cracks: 'Un bloc fendu casse au choc' }, ROCK = 1, CRACK = 2, SNOW = 3, DOOR = 4, TURN = 5;
/** La patinoire, sans dessin : la même chez l'hôte, sur chaque téléphone et chez les robots. */
export class Rink {
  constructor(seed, ids, size) { this.seed = seed; this.ids = ids; [this.W, this.H] = size ?? sizeOf(ids.length); this.goals = []; this.fill(0); }
  /** La glace k : on ne garde qu'un dessin où, d'où qu'on parte, assez de cases peuvent être atteintes. */
  fill(k) {
    const { W, H, ids, seed } = this, N = W * H, r = rng(mix(seed, 8400 + k)), all = Object.keys(KINDS); this.k = k; this.kind = k ? all[drawn(seed, all.length, all.length, 84)[(k - 1) % all.length]] : null; this.goals = [];
    for (let z = 0; ; z++) {
      const w = this.w = Array(N).fill(0), l = r.shuffle([...Array(N).keys()]); for (let j = Math.round(N * r.range(.13, .18)); j--;) w[l.pop()] = this.kind === 'cracks' && j % 2 ? CRACK : ROCK; if (this.kind === 'snow') for (let j = W >> 1; j--;) w[l.pop()] = SNOW; if (this.kind === 'turns') for (let j = 3; j--;) w[l.pop()] = TURN + r.int(4); this.door = []; if (this.kind === 'doors') { this.door = [l.pop(), l.pop()]; for (const i of this.door) w[i] = DOOR; }
      this.p = {}; for (const id of ids) this.p[id] = l.splice(l.findIndex(i => !w[i]), 1)[0]; if (this.sure().length >= (z < 40 ? 12 : 8)) break;
    }
  }
  /** Où file un bloc parti de i vers d. at : les blocs des joueurs, où ils sont. Rend le trajet, le mur cassé et le bloc percuté. */
  run(i, d, at = {}) {
    const { W, H, w } = this, l = [i], start = `${i} ${d}`; for (let z = 0; z < 60; z++) {
      const x = i % W + DIR[d][0], y = (i / W | 0) + DIR[d][1], j = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || w[j] === ROCK) return { l, i, d }; if (w[j] === CRACK) return { l, i, d, crack: l.length > 1 ? j : undefined }; if (at[j] !== undefined) return { l, i, d, hit: l.length > 1 ? at[j] : undefined };
      i = j; l.push(i); if (w[i] === SNOW) return { l, i, d }; if (w[i] >= TURN) d = w[i] - TURN; if (w[i] === DOOR) { const o = this.door[1 - this.door.indexOf(i)]; if (at[o] !== undefined) return { l, i, d }; i = o; l.push(-1, i); } if (`${i} ${d}` === start) return { l, i, d };
    } return { l, i, d };
  }
  /** À combien de glissades est chaque case, seul sur la glace ou parmi les autres. */
  far(a, at) { const m = new Map([[a, [0, -1]]]), l = [a]; for (const i of l) for (let d = 0; d < 4; d++) { const j = this.run(i, d, at).i; if (!m.has(j)) { m.set(j, [m.get(i)[0] + 1, i === a ? d : m.get(i)[1]]); l.push(j); } } return m; }
  /** Les cases où l'on peut toujours s'arrêter, de n'importe où : c'est là qu'on pose les ronds. */
sure() {
    const next = this.w.map((w, i) => w === ROCK || w === CRACK ? null : [0, 1, 2, 3].map(d => this.run(i, d).i)), back = next.map(() => []), all = []; next.forEach((n, i) => { if (!n) return; all.push(i); for (const j of n) back[j].push(i); }); const walk = (a, g) => { const s = new Set([a]); for (const i of s) for (const j of g[i]) s.add(j); return s; };
    // On descend jusqu'à un groupe de cases d'où l'on ne sort plus ; il compte si toute la glace y mène
    for (let a = all[0]; ;) { const to = walk(a, next), from = walk(a, back), out = [...to].find(i => !from.has(i)); if (out === undefined) return from.size === all.length ? [...to] : []; a = out; }
  }
  where(no) { const m = {}; for (const id of this.ids) if (id !== no) m[this.p[id]] = id; return m; }
  /** Un rond : loin de tous, il vaut plus. */
  goal(r, ids, odd) { const l = this.sure().filter(i => !this.goals.some(g => g.i === i) && !Object.values(this.p).includes(i)); if (!l.length) return null; const m = ids.map(id => this.far(this.p[id])), v = i => m.map(e => e.get(i)?.[0] ?? 9), o = l.map(i => { const d = v(i); return { i, min: Math.min(...d), v: clamp(Math.round(d.reduce((a, b) => a + b) / d.length), 2, 6) }; }), good = o.filter(e => e.min > 1), e = r.pick(good.length ? good : o); return { i: e.i, v: e.v, ...odd && { s: odd } }; }
  /** Une glissade, et tout ce qu'elle bouscule : un bloc percuté file à son tour. */
  go(id, d) { const out = []; for (let z = 0, who = id; z < 4 && who !== undefined; z++) { const e = this.run(this.p[who], d, this.where(who)), was = this.p[who]; this.p[who] = e.i; if (e.crack !== undefined) this.w[e.crack] = 0; if (e.l.length > 1) out.push({ id: who, was, ...e }); d = e.d; who = e.hit; } return out; }
}
const late = (score, ids, id) => { const v = ids.map(i => score[i] ?? 0); return ids.length > 1 && (score[id] ?? 0) === Math.min(...v) && Math.max(...v) - (score[id] ?? 0) > 9; };

export const glissade = {
  id: 'glissade', name: 'La glissade', cat: 'tete', secs: SECS, referee: true, trio: true, rule: 'Ton bloc file jusqu\'à un obstacle. Arrête-le pile sur un rond, avant les autres.',
  how: 'Balaie dans une direction : ton bloc file sur la glace et ne s\'arrête que contre un mur, une pierre ou un autre joueur. Pose-le pile sur un rond pour gagner son nombre. Percute quelqu\'un et il file à son tour. Un rond à étoile compte double, un rond à éclair prend trois points au premier, et le dernier gagne deux points de plus par rond. La glace change souvent, avec une règle rare. À la fin, tout compte double.',
  art: Q(1.5, 15.5, 7, 'R') + L('M11 19H18.5V10', 'B', 2.4) + O(18.5, 5, 3.6, 'Y') + Q(10, 1.5, 4.5, 'G') + Q(3, 3.5, 4.5, 'G'),
  server(s) {
    const F = new Rink(s.seed, s.ids), r = rng(mix(s.seed, 8490)), at = {}; let took = 0, born = 0, next = null, n = 0; const k = () => s.t() > s.secs - LAST ? 2 : 1, add = () => { const g = F.goal(r, s.alive(), ++n % 5 === 3 ? 'or' : n % 7 === 5 ? 'vol' : null); if (g) { F.goals.push(g); s.all({ r: g }); } else if (!F.goals.length) next ??= s.t() + .6; };
    const give = (id, g) => { const m = k(); let v = (g.v + (late(s.score, s.alive(), id) ? HELP : 0)) * (g.s === 'or' ? 2 : 1) * m, h; if (g.s === 'vol') { const top = s.alive().filter(o => o !== id).sort((a, b) => (s.score[b] ?? 0) - (s.score[a] ?? 0))[0], q = top === undefined ? 0 : Math.min(STEAL * m, s.score[top] ?? 0); if (q) { s.add(top, -q); v += q; h = top; } } s.add(id, v); F.goals = F.goals.filter(o => o !== g); s.all({ x: id, i: g.i, v, ...h !== undefined && { h } }); took++; };
    return {
      init() { for (let i = 0; i < 3; i++) add(); },
      on(id, d) { const t = s.t(); if (next || d.k !== F.k || !(d.d >= 0 && d.d < 4) || t < (at[id] ?? -9) || !s.alive().includes(id)) return; const l = F.go(id, d.d); if (!l.length) return; at[id] = t + PAUSE * .7; s.all({ m: [id, d.d] }); for (const e of l) { const g = F.goals.find(g => g.i === e.i); if (g) give(e.id, g); } if (took >= TAKE) { next = t + 1.1; return; } while (F.goals.length < 3 && !next) { const c = F.goals.length; add(); if (F.goals.length === c) break; } },
      tick(t) { if (!next && t - born > LONG) next = t; if (next && t >= next) { next = null; took = 0; born = t; F.fill(F.k + 1); s.all({ z: F.k }); for (let i = 0; i < 3; i++) add(); } },
    };
  },
  client: g => new Ice(g),
  bot(b) {
    const F = new Rink(b.seed, b.ids), sc = {}; let at = 1.1 + b.rng() * .8; return {
      on(f, d) { if (d.m) F.go(...d.m); if (d.r) F.goals.push(d.r); if (d.x !== undefined) { F.goals = F.goals.filter(g => g.i !== d.i); sc[d.x] = (sc[d.x] ?? 0) + d.v; } if (d.z) { F.fill(d.z); at = Math.max(at, b.t() + 1.2); } },
      tick(t) { if (!b.live() || t < at) return; at = t + lerp(1.55, .72, b.level) * (.7 + b.rng() * .6); if (!F.goals.length) return; let d = b.rng.int(4); if (b.rng() < .45 + b.level * .5) { const m = F.far(F.p[b.id], F.where(b.id)), l = F.goals.map(g => [g, m.get(g.i)]).filter(e => e[1]).sort((a, b) => (b[0].v + 1) / (b[1][0] + 1) - (a[0].v + 1) / (a[1][0] + 1)); if (l.length) d = l[0][1][1]; } b.send({ k: F.k, d }); },
    };
  },
  demo: [4.6, (c, t) => {
    const F = Object.assign(Object.create(Rink.prototype), { W: 6, H: 6, ids: [0, 1], w: Array(36).fill(0), p: { 0: 30, 1: 13 }, door: [] }); for (const i of [34, 9, 7, 23, 26]) F.w[i] = ROCK; const u = 16, X = 2, Y = 2, xy = i => [X + (i % 6 + .5) * u, Y + ((i / 6 | 0) + .5) * u], S = [[.7, 1], [1.7, 0], [2.8, 3]], at = { 0: xy(30), 1: xy(13) }; let face = [1, 0];
    box(c, X - 1, Y - 1, 98, 98, 5, T.cell); F.w.forEach((k, i) => tile(c, k, ...xy(i), u, 1)); for (const [a, d] of S) { if (t < a) break; face = DIR[d]; let b = a; for (const e of F.go(0, d)) { const [p, q] = [xy(e.was), xy(e.i)], D = .1 + e.l.length * .04, k = ease.out(k01(t, b, b + D)); at[e.id] = [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]; b += D * .8; } }
    for (const [i, v, on] of [[15, 3, 1.95], [5, 5, 9], [35, 2, 9]]) { const [x, y] = xy(i), z = 1 - k01(t, on, on + .2); if (z > 0) { dot(c, x, y, 6.6 * z, COL[3]); text(c, String(v), x, y + .5, 9 * z, '#16181D', { w: 800 }); } } for (const id of [1, 0]) { block(c, at[id][0] - 7.2, at[id][1] - 7.2, 14.4, id ? 2 : 1); eyes(c, at[id][0], at[id][1] - 1, 2.4, ...id ? [0, 0] : face); }
    if (t > 1.95 && t < 2.7) { const [x, y] = xy(15); c.globalAlpha = 1 - k01(t, 2.4, 2.7); text(c, '+3', x + 13, y - 4 - io(t, 1.95, 2.6) * 9, 13, T.ink, { w: 800 }); c.globalAlpha = 1; } for (const [a, d] of S) if (t > a - .35 && t < a + .15) { const k = k01(t, a - .25, a + .05), [x, y] = DIR[d]; tip(c, 74 + x * (k * 20 - 10), 74 + y * (k * 20 - 10), 1); }
  }],
};

const star = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const k = i % 2 ? r * .46 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill(); }, bolt = (c, x, y, r) => { c.beginPath(); for (const [a, b] of [[.25, -1], [-.62, .16], [-.08, .16], [-.28, 1], [.62, -.24], [.06, -.24]]) c.lineTo(x + a * r, y + b * r); c.closePath(); c.fill(); };
class Ice {
  constructor(g) { this.g = g; this.F = new Rink(g.seed, g.ids); this.rush = new Rush(g, SECS, LAST); this.born = performance.now(); this.mv = {}; this.face = {}; this.tell = null; }
  /** Où sont les blocs et les ronds : identique chez tous. */
  get own() { return [...this.g.ids.map(i => this.F.p[i]), -1, ...this.F.goals.map(g => g.i)]; }
  layout() { const b = this.box = this.g.area, lie = this.lie = b.w > b.h * 1.1, { W, H } = this.F, w = lie ? H : W, h = lie ? W : H, u = this.u = Math.min((b.w - 24) / w, (b.h - 54) / h, 58); this.X = b.x + (b.w - w * u) / 2; this.Y = b.y + 42 + Math.max(0, b.h - 54 - h * u) * .4; }
  pos(i) { const x = i % this.F.W + .5, y = (i / this.F.W | 0) + .5; return this.lie ? [this.X + y * this.u, this.Y + x * this.u] : [this.X + x * this.u, this.Y + y * this.u]; }
  way(d) { return this.lie ? SWAP[d] : d; }
  on(f, d) {
    const { F, g } = this, n = performance.now(); if (d.z) { F.fill(d.z); this.born = n; this.mv = {}; g.sfx('swish', { vol: .5 }); return; } if (d.r) { F.goals.push({ ...d.r, t: n + 160 }); return; }
    if (d.m) { let t = n; for (const e of F.go(...d.m)) { const T0 = Math.max(t, n), D = 60 + e.l.length * 20; this.mv[e.id] = { l: e.l, t: T0, D }; this.face[e.id] = DIR[e.d]; t = T0 + D * .8; if (e.id === g.id && e.id !== d.m[0]) { g.sfx('hit', { vol: .7, when: (T0 - n) / 1000 }); g.buzz('twice'); g.fx.shake(6); } if (e.crack !== undefined) { const [x, y] = this.pos(e.crack); this.broke = { i: e.crack, t }; g.fx.burst(x, y, 8, 10, 220, 10); if (e.id === g.id) g.sfx('crash', { vol: .4 }); } if (e.hit !== undefined && d.m[0] === g.id) g.sfx('hit', { vol: .5 }); } return; }
    if (d.x === undefined) return; const o = F.goals.find(e => e.i === d.i), [x, y] = this.pos(d.i); F.goals = F.goals.filter(e => e !== o); if (d.x === g.id) { g.gain(d.v, x, y, { size: 38 }); g.fx.burst(x, y, 3, 12, 260, 10); chord(3, 3, .8); g.buzz('heavy'); } else { g.fx.text(x, y, `+${d.v}`, { size: 20, color: g.color(d.x) }); g.sfx('place', { vol: .25 }); } if (d.h === g.id) { g.fx.text(g.W / 2, this.Y + this.u * 2, 'Volé !', { size: 32, color: COL[1] }); g.sfx('steal'); g.buzz('twice'); }
  }
  swipe(d) { const { g, F } = this; if (!g.live()) return; const n = performance.now(); if (n < (this.wait ?? 0)) { this.next = d; return; } const e = F.run(F.p[g.id], d, F.where(g.id)); if (e.l.length < 2) { g.sfx('pass', { vol: .35 }); this.bump = { d, t: n }; return; } this.wait = n + PAUSE * 1000; g.send({ k: F.k, d }); g.sfx('swish', { vol: .45, rate: 1.1 }); g.buzz('click'); }
  down(p) { this.from = p; this.gone = false; } move(p) { if (!this.from || this.gone) return; const x = p.x - this.from.x, y = p.y - this.from.y; if (Math.hypot(x, y) < 18) return; this.gone = true; this.swipe(this.way(Math.abs(x) > Math.abs(y) ? x > 0 ? 1 : 3 : y > 0 ? 2 : 0)); } up() { this.from = null; } cancel() { this.from = null; }
  key(e) { const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key); if (d >= 0) this.swipe(this.way(d)); }
  /** Où est un bloc à l'instant n, le long de sa glissade. */
  spot(id, n) { const m = this.mv[id]; if (!m || n > m.t + m.D) return this.pos(this.F.p[id]); const k = clamp((n - m.t) / m.D, 0, 1), e = k < .75 ? k * 1.1 : .825 + (k - .75) * .7, z = Math.min(1, e) * (m.l.length - 1), a = Math.floor(z), A = m.l[a], B = m.l[Math.min(m.l.length - 1, a + 1)]; if (A < 0) return this.pos(B); if (B < 0) return this.pos(A); const [x, y] = this.pos(A), [X, Y] = this.pos(B); return [lerp(x, X, z - a), lerp(y, Y, z - a)]; }
  draw(c, dt, t) {
    const { F, g, u } = this, n = performance.now(), { W, H } = F, w = this.lie ? H : W, h = this.lie ? W : H, low = late(g.scores, g.ids.filter(i => !g.outs.includes(i)), g.id); this.rush.look(t); if (this.next !== undefined && n > (this.wait ?? 0)) { const d = this.next; this.next = undefined; this.swipe(d); }
    if (this.pilot && g.live() && n > (this.pn ?? 0)) { this.pn = n + 620; const m = F.far(F.p[g.id], F.where(g.id)), l = F.goals.map(e => m.get(e.i)).filter(Boolean).sort((a, b) => a[0] - b[0]); if (l.length) this.swipe(l[0][1]); }
    text(c, F.kind ? KINDS[F.kind] : 'Arrête-toi pile sur un rond', this.X + w * u / 2, this.Y - 22, 20, T.ink, { w: 800, max: this.box.w - 80 }); this.rush.draw(c, this.X + w * u - 14, this.Y - 22);
    box(c, this.X - 5, this.Y - 5, w * u + 10, h * u + 10, 12, T.panel); const born = (n - this.born) / 260; F.w.forEach((k, i) => { const [x, y] = this.pos(i), z = ease.back(clamp(born - (i % W + (i / W | 0)) * .06, 0, 1)); tile(c, k, x, y, u, z, k >= TURN ? DIR[this.way(k - TURN)] : undefined); });
    if (this.broke && n < this.broke.t) { const [x, y] = this.pos(this.broke.i); tile(c, CRACK, x, y, u, 1); }
    // Où mon bloc s'arrêterait dans chaque sens
    if (g.plays && !g.over) { const at = F.where(g.id), m = this.mv[g.id]; if (!m || n > m.t + m.D) for (let d = 0; d < 4; d++) { const e = F.run(F.p[g.id], d, at); if (e.l.length < 2 || F.goals.some(o => o.i === e.i)) continue; const [x, y] = this.pos(e.i), a = c.globalAlpha; c.globalAlpha = a * .5; c.strokeStyle = g.color(g.id); c.lineWidth = 2; c.beginPath(); c.arc(x, y, u * .13, 0, 7); c.stroke(); c.globalAlpha = a; } }
    for (const o of F.goals) { const [x, y] = this.pos(o.i), k = ease.back(clamp((n - (o.t ?? 0)) / 260, 0, 1)), r = u * .4 * k, col = o.s === 'vol' ? 1 : 3, v = (o.v + (low ? HELP : 0)) * (o.s === 'or' ? 2 : 1) * this.rush.k; if (k <= 0) continue; dot(c, x, y, r, COL[col]); text(c, String(v), x, y + r * .06, r * 1.15, col === 1 ? '#fff' : '#16181D', { w: 800 }); if (o.s) { dot(c, x + r * .86, y - r * .8, r * .48, T.ink); c.fillStyle = T.bg; (o.s === 'or' ? star : bolt)(c, x + r * .86, y - r * .8, r * .32); } }
    for (const id of [...g.others, g.id]) { if (g.outs.includes(id)) continue; let [x, y] = this.spot(id, n); const m = this.mv[id], s = u * .88, on = m && n >= m.t && n < m.t + m.D; if (id === g.id && this.bump && n - this.bump.t < 130) { const k = Math.sin((n - this.bump.t) / 130 * Math.PI) * u * .1, [a, b] = DIR[this.way(this.bump.d)]; x += a * k; y += b * k; } if (on) { const [X, Y] = this.pos(m.l[0]), a = c.globalAlpha; if (!m.l.includes(-1) && (Math.abs(X - x) < 1 || Math.abs(Y - y) < 1)) { c.globalAlpha = a * .22; c.strokeStyle = g.color(id); c.lineWidth = s * .7; c.lineCap = 'round'; c.beginPath(); c.moveTo(X, Y); c.lineTo(x, y); c.stroke(); c.globalAlpha = a; } } block(c, x - s / 2, y - s / 2, s, SLOT[id]); let [a, b] = this.face[id] ?? [0, 0]; if (this.lie) [a, b] = [b, a]; eyes(c, x, y - s * .06, s * .16, a, b); if (id === g.id) { c.strokeStyle = T.ink; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2, s * .2); c.stroke(); } }
  }
}
/** Une case de glace. d : le sens d'une flèche, à l'écran. */
function tile(c, k, x, y, u, z, [a, b] = [0, -1]) {
  if (!k) { dot(c, x, y, 1.8, T.line); return; } const s = u * .92 * z; if (s < 1) return; if (k === ROCK || k === CRACK) { box(c, x - s / 2, y - s / 2, s, s, s * .17, k === ROCK ? T.sub : T.dark ? '#4A515C' : '#A9AFBA'); if (k === CRACK) { c.strokeStyle = T.panel; c.lineWidth = Math.max(2, u * .06); c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (const [a, b] of [[-.1, -.46], [.08, -.16], [-.12, .06], [.1, .46]]) c.lineTo(x + a * s, y + b * s); c.moveTo(x - .12 * s, y + .06 * s); c.lineTo(x - .4 * s, y + .2 * s); c.stroke(); } return; }
  if (k === SNOW) { box(c, x - s / 2, y - s / 2, s, s, s * .3, T.dark ? '#3A4350' : '#D3DCE4'); for (const [a, b] of [[-.2, -.18], [.18, -.08], [-.05, .2]]) dot(c, x + a * s, y + b * s, s * .08, T.dark ? '#8FA0B5' : '#fff'); return; } if (k === DOOR) { c.strokeStyle = COL[6]; c.lineWidth = u * .13; c.beginPath(); c.arc(x, y, u * .33 * z, 0, 7); c.stroke(); dot(c, x, y, u * .1, COL[6]); return; }
  c.save(); c.translate(x, y); c.rotate(Math.atan2(b, a) + Math.PI / 2); c.fillStyle = COL[5]; c.beginPath(); c.moveTo(0, -s * .4); c.lineTo(s * .32, 0); c.lineTo(s * .13, 0); c.lineTo(s * .13, s * .36); c.lineTo(-s * .13, s * .36); c.lineTo(-s * .13, 0); c.lineTo(-s * .32, 0); c.closePath(); c.fill(); c.restore();
}
