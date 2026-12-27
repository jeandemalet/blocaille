// Sur la carte : une ville ou un lieu, une carte muette, et chacun plante son épingle. Le plus près marque le plus. La France, l'Europe, ou un coin du monde.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease, prime, primeSay } from '../core/util.js';
import { nums, EUROPE, MONDE, VUES } from '../core/cartes.js';
import { FRANCE, VILLES_EUROPE, VILLES_MONDE } from '../core/villes.js';
import { chord } from '../core/audio.js';
import { p as P, l as L } from '../core/art.js';
import { box, line, badge } from '../core/mini.js';

const N = 8, SECS = 9, SHOW = 4.2, RAD = Math.PI / 180, KM = 111.2;
/** Le contour, en longitude et latitude : la côte depuis Dunkerque, puis les frontières. */
const LAND = [nums('2.55 51.09 2.37 51.05 1.85 50.97 1.58 50.87 1.58 50.72 1.56 50.5 1.55 50.22 1.37 50.06 1.08 49.93 .72 49.87 .37 49.76 .2 49.71 .07 49.51 .3 49.46 .23 49.42 .05 49.36 -.25 49.29 -.62 49.34 -1.05 49.39 -1.17 49.35 -1.26 49.58 -1.26 49.69 -1.45 49.69 -1.62 49.65 -1.94 49.73 -1.88 49.52 -1.75 49.33 -1.6 49.05 -1.6 48.84 -1.4 48.65 -1.6 48.61 -1.85 48.69 -2.02 48.65 -2.32 48.68 -2.7 48.53 -2.86 48.7 -3.08 48.86 -3.45 48.83 -3.65 48.68 -3.9 48.67 -3.98 48.73 -4.33 48.67 -4.65 48.57 -4.77 48.33 -4.4 48.36 -4.3 48.29 -4.58 48.29 -4.53 48.17 -4.3 48.1 -4.72 48.04 -4.4 47.95 -4.36 47.8 -4.1 47.87 -3.9 47.84 -3.55 47.76 -3.3 47.69 -3.14 47.6 -3.12 47.48 -3.02 47.57 -2.85 47.54 -2.5 47.51 -2.55 47.3 -2.2 47.26 -2.24 47.13 -2 47.03 -2.14 46.87 -1.95 46.69 -1.8 46.49 -1.43 46.34 -1.18 46.31 -1.2 46.15 -1.08 45.98 -1.23 45.79 -1.23 45.69 -1.02 45.62 -.78 45.44 -.66 45.13 -.8 45.32 -1.06 45.56 -1.15 45.45 -1.2 45 -1.26 44.62 -1.05 44.68 -1.22 44.56 -1.3 44.2 -1.41 43.79 -1.56 43.48 -1.78 43.37 -1.6 43.26 -1.4 43.26 -1.36 43.04 -1 43 -.75 42.96 -.55 42.79 -.3 42.84 0 42.69 .35 42.72 .66 42.69 .7 42.85 .9 42.8 1.36 42.71 1.44 42.6 1.73 42.6 1.73 42.49 1.96 42.41 2.02 42.35 2.26 42.43 2.55 42.34 2.86 42.46 3.17 42.43 3.06 42.55 3.04 42.8 3.1 43.08 3.3 43.25 3.55 43.29 3.7 43.4 3.95 43.53 4.15 43.49 4.43 43.45 4.6 43.36 4.85 43.37 4.95 43.42 5.04 43.33 5.33 43.34 5.38 43.22 5.62 43.17 5.93 43.08 6.13 43.04 6.38 43.13 6.68 43.18 6.62 43.28 6.78 43.42 7 43.54 7.13 43.55 7.27 43.69 7.52 43.78 7.5 43.9 7.68 44.05 7.64 44.17 7.36 44.12 7 44.24 6.88 44.38 6.86 44.53 7.05 44.69 6.97 44.85 6.75 44.92 6.63 45.11 6.9 45.17 7.13 45.25 7.17 45.41 6.98 45.65 6.81 45.73 6.83 45.84 7.04 45.92 6.87 46.05 6.8 46.14 6.8 46.38 6.48 46.38 6.25 46.3 6.3 46.23 6.14 46.14 5.97 46.15 6.02 46.26 6.12 46.33 6.08 46.46 6.12 46.58 6.45 46.77 6.45 46.94 6.72 47.06 7.03 47.31 6.9 47.37 7.03 47.5 7.4 47.44 7.59 47.58 7.53 47.75 7.57 48.05 7.72 48.32 7.82 48.6 8.02 48.78 8.22 48.97 7.93 49.05 7.6 49.08 7.4 49.18 7.05 49.12 6.85 49.2 6.72 49.17 6.55 49.42 6.36 49.47 5.98 49.45 5.8 49.54 5.47 49.5 5.2 49.69 4.87 49.79 4.87 50.14 4.72 50.06 4.68 49.99 4.2 49.96 4.18 50.27 4.02 50.35 3.7 50.32 3.65 50.46 3.35 50.5 3.27 50.65 3.17 50.76 2.92 50.71 2.63 50.82'), nums('9.4 43.01 9.47 42.95 9.48 42.78 9.45 42.65 9.54 42.42 9.55 42.12 9.4 41.88 9.39 41.68 9.24 41.46 9.17 41.37 8.93 41.49 8.79 41.57 8.72 41.72 8.76 41.92 8.6 41.9 8.6 42.03 8.7 42.1 8.57 42.23 8.58 42.38 8.75 42.57 8.93 42.64 9.12 42.72 9.3 42.68 9.33 42.86')];
/** Quatre fleuves, pour s'y retrouver. */
const RIVERS = [nums('-2.16 47.28 -1.55 47.21 -.9 47.37 -.1 47.27 .69 47.39 1.33 47.59 1.91 47.9 2.45 47.74 2.87 47.4 3.12 46.99 3.75 46.6 4.05 46.1 4.25 45.5 3.95 45.1 4.2 44.84'), nums('.28 49.44 .75 49.46 1.1 49.42 1.5 49.08 2.1 48.95 2.35 48.86 2.66 48.54 2.96 48.38 3.5 48.49 4.07 48.3 4.57 47.86 4.72 47.49'), nums('-.66 45.05 -.56 44.84 -.2 44.55 .62 44.2 1.1 44.03 1.44 43.6 1.15 43.25 .72 43.11 .68 42.87'), nums('4.83 43.38 4.64 43.68 4.8 43.95 4.75 44.56 4.87 44.93 4.8 45.4 4.84 45.76 5.3 45.82 5.7 45.68 5.83 46.05 6.14 46.18')];
const north = y => Math.log(Math.tan(Math.PI / 4 + y * RAD / 2)) / RAD, south = v => (2 * Math.atan(Math.exp(v * RAD)) - Math.PI / 2) / RAD;
/** Chaque carte : ce qu'on y cherche, ses bords (ouest, est, sud, nord), et ses distances : pile dessus, puis un point de moins par pas. */
export const MAPS = {
  france: { spots: FRANCE, land: LAND, rivers: RIVERS, lakes: [], box: [-5.02, 9.68, 41.2, 51.2], free: 12, step: 30 },
  europe: { spots: VILLES_EUROPE, ...EUROPE, box: [-11.5, 43.5, 34, 71.6], free: 45, step: 85, sea: true },
  monde: { spots: VILLES_MONDE, ...MONDE, free: 110, step: 190, sea: true },
};
/** Le coin du monde où un lieu se montre : celui où il est le plus au milieu. */
const deep = (b, p) => Math.min((p.x - b[0]) / (b[1] - b[0]), (b[1] - p.x) / (b[1] - b[0]), (p.y - b[2]) / (b[3] - b[2]), (b[3] - p.y) / (b[3] - b[2]));
for (const l of VILLES_MONDE) for (const p of l) { let top = -1; for (const k in VUES) { const v = deep(VUES[k], p); if (v > top) { top = v; p.box = VUES[k]; } } }
const LADDER = [[0, 0, 1, 0, 1, 1, 2, 2], [0, 1, 0, 1, 2, 0, 1, 2], [0, 1, 0, 2, 1, 0, 2, 1]];
/** Huit lieux tirés du sac de l'hôte : des connus, des moins connus et des retors, jamais les mêmes d'une partie à l'autre. */
const deal = (seed, M) => { const by = [3, 3, 2].map((n, d) => sac(seed, M.spots[d], n, d)); return rng(mix(seed, 8400)).pick(LADDER).map(d => by[d].pop()); };
export const km = (a, b) => { const u = Math.sin((a.y - b.y) * RAD / 2), v = Math.sin((a.x - b.x) * RAD / 2); return 2 * Math.asin(Math.min(1, Math.sqrt(u * u + Math.cos(a.y * RAD) * Math.cos(b.y * RAD) * v * v))) / RAD * KM; };
/** De dix points pile dessus à zéro. */
const worth = (d, M) => Math.max(0, Math.round(10 - Math.max(0, d - M.free) / M.step)), boxOf = (M, q) => M.box ?? q.box;
const FILM = ['Bordeaux', 'Strasbourg'].map(n => FRANCE[0].find(e => e.n === n));

const film = [6, (c, t) => { const F = frame(MAPS.france.box, 12, 20, 76, 77); const i = t < 3 ? 0 : 1, q = FILM[i], u = t % 3; land(c, F, MAPS.france, T.cell, T.bg); text(c, q.n, 50, 10, 11, T.ink, { w: 800 }); const p = at(F, q), a = ease.io(clamp((u - .4) / .8, 0, 1)), x = lerp(50, p.x + 5, a), y = lerp(66, p.y + 4, a); if (u > 1.9) { line(c, T.sub, 1, [x, y], [p.x, p.y]); c.fillStyle = COL[2]; c.beginPath(); c.arc(p.x, p.y, 2.4, 0, 7); c.fill(); } if (u > .4) pin(c, x, y, 11, 2); if (u > 2) text(c, '+8', x + (x > 70 ? -17 : 17), y - 9, 11, COL[1], { w: 800 }); }];
/** La vignette des grandes cartes : une épingle ou deux, posées près du but. */
const world = M => [6, (c, t) => { const k = t < 3 ? 0 : 1, u = t % 3, q = M.spots[0].find(e => e.n === (M.box ? ['Rome', 'Stockholm'] : ['Le Caire', 'Rio de Janeiro'])[k]), F = frame(boxOf(M, q), 4, 20, 92, 78); c.save(); sheet(c, F, 5); land(c, F, M, T.cell, T.bg); c.restore(); text(c, q.n, 50, 10, 11, T.ink, { w: 800 }); const p = at(F, q), a = ease.io(clamp((u - .4) / .8, 0, 1)), x = lerp(50, p.x + 4, a), y = lerp(66, p.y + 3, a); if (u > 1.9) { line(c, T.sub, 1, [x, y], [p.x, p.y]); c.fillStyle = COL[2]; c.beginPath(); c.arc(p.x, p.y, 2.4, 0, 7); c.fill(); } if (u > .4) pin(c, x, y, 11, 2); if (u > 2) text(c, '+9', x + (x > 70 ? -17 : 17), y - 9, 11, COL[1], { w: 800 }); }];

const carte = (id, label, name, key, rule, how, art) => { const M = MAPS[key]; return {
  id, label, name, cat: 'culture', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule, how, art,
  demo: M.box && key === 'france' ? film : world(M),
  server(s) {
    const Q = deal(s.seed, M); let i = -1, a = {}, end = 0, calm = 0, on = false; const live = () => s.alive();
    const next = () => { if (++i >= N || !live().length) { on = false; return s.end(.2); } a = {}; calm = 0; end = Math.max(s.now(), s.at) + SECS * 1000 + (i ? 300 : 900); on = true; s.all({ i, end }); };
    const close = () => { on = false; const l = live(), p = {}; for (const id of l) if (a[id]) p[id] = worth(km(a[id], Q[i]), M) * prime(s.seed, N, i); s.all({ i, a, p }); s.after(.9, () => { for (const id in p) if (p[id]) s.add(+id, p[id]); }); s.after(SHOW, next); };
    return { init: next, lost(id) { delete a[id]; }, on(id, d) { if (!on || d.i !== i || !Array.isArray(d.p) || !d.p.every(Number.isFinite) || s.now() > end + 300) return; const was = a[id]; a[id] = { x: clamp(d.p[0], -180, 200), y: clamp(d.p[1], -70, 80) }; calm = s.now(); if (!was) s.all({ d: id }); }, tick() { if (!on) return; const n = s.now(); if (n > end + 250 || calm && n > calm + 1600 && live().every(id => a[id])) close(); } };
  },
  client: g => new Atlas(g, M),
  bot(b) {
    const Q = deal(b.seed, M); let jobs = []; return { on(_, d) { if (d.end === undefined) return; const q = Q[d.i], far = lerp(260, 75, b.level) * (.5 + q.d * .55) * M.step / 30, t0 = Math.max(b.now(), b.at); const go = () => { const u = b.rng() * 7, r = Math.sqrt(-2 * Math.log(1 - b.rng() * .96)) * far * .7 / KM; const B = boxOf(M, q); b.send({ i: d.i, p: [clamp(q.x + Math.cos(u) * r / Math.cos(q.y * RAD), B[0], B[1]), clamp(q.y + Math.sin(u) * r, B[2], B[3])].map(v => Math.round(v * 1000) / 1000) }); }; jobs = [[t0 + 1400 + b.rng() * 3800, go]]; }, tick() { while (jobs[0] && b.now() > jobs[0][0]) jobs.shift()[1](); } };
  },
}; };
/** Une carte posée dans un rectangle : ses bords, projetés, et l'échelle. */
export const frame = (b, x, y, w, h, al = .5) => { const W = b[1] - b[0], n = north(b[3]), H = n - north(b[2]), s = Math.min(w / W, h / H); return { x: x + (w - W * s) / 2, y: y + (h - H * s) * al, w: W * s, h: H * s, s, o: b[0], n }; };
export const at = (F, p) => ({ x: F.x + (p.x - F.o) * F.s, y: F.y + (F.n - north(p.y)) * F.s }), back = (F, x, y) => ({ x: (x - F.x) / F.s + F.o, y: south(F.n - (y - F.y) / F.s) });
const path = (c, F, l) => l.forEach((e, i) => { e.n ??= north(e[1]); const X = F.x + (e[0] - F.o) * F.s, Y = F.y + (F.n - e.n) * F.s; i ? c.lineTo(X, Y) : c.moveTo(X, Y); });
/** La mer, dans un cadre arrondi où tout reste. */
export const sheet = (c, F, r) => { rrect(c, F.x, F.y, F.w, F.h, r); c.fillStyle = T.panel; c.fill(); c.clip(); };
export function land(c, F, M, col, water) {
  const L = Math.max(F.w, F.h); c.fillStyle = c.strokeStyle = col; c.lineJoin = c.lineCap = 'round'; c.lineWidth = L * .006; for (const l of M.land) { c.beginPath(); path(c, F, l); c.closePath(); c.fill(); c.stroke(); } const sea = M.sea ? T.panel : water; c.fillStyle = sea; for (const l of M.lakes) { c.beginPath(); path(c, F, l); c.closePath(); c.fill(); }
  c.strokeStyle = sea; c.lineWidth = L * (M.sea ? .0045 : .0055); for (const l of M.rivers) { c.beginPath(); path(c, F, l); c.stroke(); }
}
/** L'épingle d'un joueur : la pointe en (x, y). */
function pin(c, x, y, s, slot, a = 1) { c.save(); c.globalAlpha *= a; c.translate(x, y); c.fillStyle = COL[slot]; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-s * .16, -s * .4, -s * .42, -s * .55, -s * .42, -s * .85); c.arc(0, -s * .85, s * .42, Math.PI, 0); c.bezierCurveTo(s * .42, -s * .55, s * .16, -s * .4, 0, 0); c.fill(); c.restore(); block(c, x - s * .24, y - s * 1.09, s * .48, slot); }

const HOW = far => `Huit lieux, des connus et des retors, jamais les mêmes d'une partie à l'autre. Garde le doigt posé pour ajuster : l'épingle se tient juste au-dessus. Pile dessus, dix points ; à ${far} kilomètres, plus rien. Tu peux changer d'avis tant que le temps n'est pas écoulé. Un lieu doré, on ne sait jamais lequel, vaut triple, et le dernier double.`;
const ART = P('M4 5L10 2.500L15 5L21 3L22 15L16 18L10 15.500L3 18Z', 'G') + P('M12 23C8.500 17.500 7 15 7 12.200A5 5 0 0 1 17 12.200C17 15 15.500 17.500 12 23Z', 'R') + L('M12 12H12.010', 'W', 3.6);
export const surcarte = [
  carte('surcarte', 'La France', 'Sur la carte', 'france', 'Une ville, une carte muette. Plante ton épingle au plus près.', HOW('trois cents'), ART),
  carte('surcarte-europe', 'L\'Europe', 'Sur la carte d\'Europe', 'europe', 'Une ville d\'Europe, une carte muette. Plante ton épingle au plus près.', HOW('neuf cents'), ART),
  carte('surcarte-monde', 'Le monde', 'Sur la carte du monde', 'monde', 'Une ville, un coin du monde. Plante ton épingle au plus près.', HOW('deux mille'), ART),
];

class Atlas {
  constructor(g, M) { this.g = g; this.M = M; this.Q = deal(g.seed, M); this.i = -1; this.done = new Set(); }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  frame() { const A = this.g.area, land = this.land, top = land ? 8 : 92, w = land ? A.w * .62 : A.w - 12, h = A.h - top - (land ? 8 : 14); return frame(boxOf(this.M, this.Q[Math.max(0, this.i)]), land ? A.x + A.w - w - 6 : A.x + 6, A.y + top, w, h, land ? .5 : .4); }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now(); if (d.end !== undefined) { Object.assign(this, { i: d.i, end: d.end, me: null, res: null, born: now, held: false, lift: 0 }); this.done.clear(); this.x = prime(g.seed, N, d.i); g.side = primeSay(g.seed, N, d.i); g.sfx(this.x > 1 ? 'warn' : 'flag', { vol: .5 }); return; }
    if (d.d !== undefined) { this.done.add(d.d); if (d.d !== g.id) g.sfx('tap', { vol: .3 }); } if (d.p) { this.res = { ...d, at: now }; this.held = false; g.sfx('swish', { vol: .6 }); }
  }
  put(p) { const F = this.frame(); this.me = back(F, clamp(p.x, F.x, F.x + F.w), clamp(p.y - this.lift, F.y, F.y + F.h)); }
  down(p) { const g = this.g; if (this.i < 0 || !g.plays || this.res || g.t() < 0 || p.y < g.area.y + (this.land ? 0 : 60)) return; this.held = true; this.pid = p.id; this.t0 = performance.now(); this.lift = 0; this.p0 = p; this.put(p); g.sfx('tap', { vol: .5 }); g.buzz('tick'); }
  move(p) { if (!this.held || p.id !== this.pid) return; if (!this.lift && Math.hypot(p.x - this.p0.x, p.y - this.p0.y) < 7) return; this.lift = Math.min(46, Math.max(this.lift, Math.hypot(p.x - this.p0.x, p.y - this.p0.y))); this.put(p); }
  up(p) { if (!this.held || p.id !== this.pid) return; this.held = false; this.say(); this.g.sfx('place', { vol: .5 }); this.g.buzz('click'); } cancel() { if (this.held) { this.held = false; this.say(); } }
  say() { if (this.me) this.g.send({ i: this.i, p: [this.me.x, this.me.y].map(v => Math.round(v * 1000) / 1000) }); }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(); if (this.i < 0) return; const F = this.frame(), q = this.Q[this.i], left = (this.end - g.now()) / 1000, res = this.res, L = this.land, tx = L ? A.x + (F.x - A.x) / 2 : A.x + A.w / 2, tw = L ? F.x - A.x - 16 : A.w - 20, u = ease.back(clamp((now - this.born) / 300, 0, 1)); c.save(); if (this.M.sea) sheet(c, F, 18); land(c, F, this.M, T.cell, T.bg); c.restore();
    if (this.held && left < .2 && !res) { this.held = false; this.say(); }
    if (this.pilot && !res && !this.me && t > 0 && left < SECS - 2.5) { this.me = { x: q.x + F.w / F.s * .045, y: q.y - F.w / F.s * .03 }; this.say(); }
    const ty = L ? A.y + A.h * .3 : A.y + 26; c.font = '800 34px Lexend, sans-serif'; const fs = Math.min(34, 34 * tw / Math.max(1, c.measureText(q.n).width)) * (.7 + .3 * u); text(c, q.n, tx, ty, fs, T.ink, { w: 800 });
    badge(c, tx - Math.min(tw, 260) / 2 + (L ? 17 : -26), L ? ty - 38 : ty + 32, this.x, u);
    if (!res) { const bw = Math.min(tw, 260), k = clamp(left / SECS, 0, 1), sec = Math.ceil(left); box(c, tx - bw / 2, ty + 28, bw, 8, 4, T.cell); if (k > .02) box(c, tx - bw / 2, ty + 28, Math.max(8, bw * k), 8, 4, left < 3 ? COL[1] : T.ink); if (sec !== this.sec) { this.sec = sec; if (sec > 0 && sec < 4 && g.live()) g.sfx('tick', { vol: .5 }); } const o = [...this.done].filter(i => g.ids.includes(i)); o.forEach((id, i) => block(c, tx - o.length * 13 + i * 26 + 3, ty + 46, 20, SLOT[id])); if (!this.me && g.plays && this.i === 0 && t > .5) text(c, 'Touche la carte', F.x + F.w / 2, F.y + F.h * .52, 18, T.sub, { w: 700 }); }
    if (this.me && !res) { const p = at(F, this.me); pin(c, p.x, p.y, 40, SLOT[g.id]); c.fillStyle = T.ink; c.beginPath(); c.arc(p.x, p.y, 2.5, 0, 7); c.fill(); }
    if (res) this.reveal(c, F, q, now, tx, ty, tw);
  }
  reveal(c, F, q, now, tx, ty, tw) {
    const g = this.g, r = this.res, e = now - r.at, o = at(F, q), ids = Object.keys(r.a).map(Number).sort((a, b) => km(r.a[a], q) - km(r.a[b], q)), k = ease.io(clamp((e - 500) / 450, 0, 1)); for (const id of [...ids].reverse()) { const p = at(F, r.a[id]), u = ease.back(clamp((e - 60 * ids.indexOf(id)) / 240, 0, 1)); if (k > 0) { c.strokeStyle = g.color(id); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(lerp(p.x, o.x, k), lerp(p.y, o.y, k)); c.stroke(); } pin(c, p.x, p.y, (id === g.id ? 38 : 30) * u, SLOT[id]); }
    const b = ease.back(clamp((e - 380) / 280, 0, 1)); if (b > 0) { c.fillStyle = T.bg; c.beginPath(); c.arc(o.x, o.y, 10 * b, 0, 7); c.fill(); c.fillStyle = T.ink; c.beginPath(); c.arc(o.x, o.y, 6.5 * b, 0, 7); c.fill(); if (!r.rung) { r.rung = true; const v = r.p[g.id]; if (v) { const p = at(F, r.a[g.id]); g.gain(v, p.x, p.y - 56, { size: 24 + Math.min(12, v) * 2 }); } if (v > 7 * this.x) { chord(3, 6, .9); g.buzz('heavy'); g.fx.burst(o.x, o.y, SLOT[g.id], 16, 280, 8); } else g.sfx(v ? 'done' : 'drop', { vol: .5 }); } }
    if (e < 700) return; const l = ids.slice(0, this.land ? 6 : 3), w = this.land ? Math.min(tw, 230) : Math.min(tw, 380), h = this.land ? 34 : 24, y0 = ty + 30; l.forEach((id, i) => { const a = ease.out(clamp((e - 700 - i * 90) / 220, 0, 1)), d = Math.round(km(r.a[id], q)), land = this.land, cw = land ? w : w / l.length, x = land ? tx - w / 2 : tx - w / 2 + i * cw, y = land ? y0 + i * h : y0 + 8; c.globalAlpha = a; if (land) { block(c, x, y, 24, SLOT[id]); text(c, d <= this.M.free ? 'Pile dessus' : d + ' km', x + 34, y + 13, 18, T.ink, { w: 800, al: 'left' }); text(c, '+' + (r.p[id] ?? 0), x + w, y + 13, 18, g.color(id), { w: 800, al: 'right' }); } else { const s = d <= this.M.free ? 'Pile' : d + ' km'; c.font = '800 17px Lexend, sans-serif'; const m = c.measureText(s).width + 30, X = x + (cw - m) / 2; block(c, X, y - 2, 22, SLOT[id]); text(c, s, X + 30, y + 10, 17, T.ink, { w: 800, al: 'left' }); } c.globalAlpha = 1; });
  }
}
