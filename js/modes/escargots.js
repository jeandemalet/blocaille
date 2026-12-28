// Les escargots : cinq coureurs, trois jetons à miser, une salade pour les uns, une pincée de sel pour les autres.
import { T, COL, SLOT, onColor, block, rrect, shade, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, inRect, sac } from '../core/util.js';
import { READ, announce, chip } from './regles.js';
import { chord } from '../core/audio.js';
import { o as O, p as P, l as L } from '../core/art.js';
import { box, dot, line } from '../core/mini.js';
import { doigt } from './aide.js';

const RACES = 5, LANES = 5, BET = 6.5, LAST = 4.6, DT = .05, MAXT = 24, SEG = .8, EAT = 1.6, HIDE = 1.5, HUES = [7, 5, 4, 6, 3], NAMES = ['Turbo', 'Gaston', 'Mollo', 'Colette', 'Fusée', 'Hector', 'Pépé', 'Flash', 'Bavette', 'Zoé', 'Éclair', 'Mireille', 'Bolide', 'Coco'];
/** Les tempéraments : l'allure selon l'avancée x, le numéro du bout de chemin k et ses hasards. */
const TEMPER = [
  { v: 1.02, wild: .16, at: () => 1 },
  { v: 1.02, wild: .3, at: x => x < .55 ? .76 : 1.62 },
  { v: 1.02, wild: .3, at: x => x < .38 ? 1.62 : .8 },
  { v: 1.225, wild: .3, at: (x, k, naps) => naps.includes(k) ? .04 : 1 },
  { v: .985, wild: .3, at: (x, k) => k % 2 ? .45 : 1.55 },
];
/** La course r, la même chez tout le monde : qui court sur quelle ligne, et comment. track : ce que cette course a de particulier. */
const TRACKS = ['pluie', 'envers', 'tunnel', 'terrain', 'ration', 'inconnu'], race = (seed, r) => r ? sac(seed, TRACKS, RACES - 1, 5)[r - 1] : null, bonus = r => r === RACES - 1 ? 2 : 1;
const grid = (seed, r) => { const k = race(seed, r), G = field(seed, r, k === 'inconnu'), R = rng(mix(seed, 7300 + r)); G.track = k; if (k === 'pluie') for (const s of G) { s.v *= 1.28; if (s.kind === 3) s.v *= .84; s.naps = []; } if (k === 'terrain') R.shuffle([.42, .42, 1.9, 1.9, 1]).forEach((m, i) => { const a = .18 + R() * .5; if (m !== 1) G[i].bit = { a, b: a + (m < 1 ? .14 : .2), m }; }); return G; };
const field = (seed, r, fresh) => { const R = rng(mix(seed, 7100 + r)), who = rng(mix(seed, fresh ? 7400 : 7099)), names = who.shuffle([...NAMES]).slice(0, LANES), order = who.shuffle([0, 1, 2, 3, 4]); return Array.from({ length: LANES }, (_, i) => { const a = 3 + R.int(4), T_ = TEMPER[order[i]]; return { kind: order[i], name: names[i], hue: HUES[i], v: T_.v * R.range(.88, 1.12) / 13.5, n: Array.from({ length: 32 }, () => 1 + R.range(-T_.wild, T_.wild)), naps: [a, a + 1, a + 5 + R.int(4)] }; }); };
/** Où en sont les escargots à l'instant t, avec les salades et le sel reçus en route. fin : l'heure d'arrivée. */
const run = (G, ev, t, out = []) => {
  const x = out.x ??= [], fin = out.fin ??= [], st = out.st ??= []; for (let i = 0; i < LANES; i++) { const s = G[i], E = ev.filter(e => e.i === i); let X = 0, f = 0, m = 0; for (let q = 0; q < t && !f; q += DT) { const d = Math.min(DT, t - q); m = 0; for (const e of E) if (q >= e.t && q < e.t + (e.k ? HIDE : EAT)) m = e.k ? 2 : m || 1; if (m === 2) continue; const k = q / SEG | 0, v = s.v * TEMPER[s.kind].at(X, k, s.naps) * s.n[k % 32] * (s.bit && X >= s.bit.a && X < s.bit.b ? s.bit.m : 1); X += d * (m === 1 ? Math.max(v, s.v) * 1.15 + .05 : v); if (X >= 1) { f = q + d; X = 1; } } x[i] = X; fin[i] = f; st[i] = m; } return out;
};
const rank = (o, G) => { const l = [0, 1, 2, 3, 4].sort((a, b) => (o.fin[a] || 99) - (o.fin[b] || 99) || o.x[b] - o.x[a]); return G?.track === 'envers' ? l.reverse() : l; };
/** Ce que rapporte un jeton posé maintenant : tôt, c'est plus. */
const value = (t, lead) => t < 0 ? 4 : lead < .3 ? 3 : lead < .55 ? 2 : lead < .72 ? 1 : 0;

export const escargots = {
  id: 'escargots', name: 'Les escargots', cat: 'nous', secs: 0, referee: true, rounds: true, trio: true, wide: true, rule: 'Mise sur le gagnant. Plus tu mises tôt, plus ça rapporte.',
  how: 'Cinq courses, trois jetons par course. Un jeton posé avant le départ vaut quatre points si l\'escargot gagne, puis de moins en moins ; il en vaut un s\'il finit deuxième. Pendant la course, une salade fait filer un escargot, et une pincée de sel en fige un autre. Le caractère de chacun est écrit à côté de son nom. Après la première, chaque course a sa surprise, comme la pluie, le tunnel ou la course du plus lent, et la dernière compte double.',
  art: P('M3 21Q1 21 1 18.500V12H4V17H17Q23 17 23 21Z', 'G') + O(13, 11, 8, 'R') + L('M13 11A2 2 0 0 1 17 11.500A4.500 4.500 0 0 1 8.500 11.500A6 6 0 0 1 12 5.500', 'W', 1.8) + L('M1.800 12V8M4.600 12V9', 'G', 1.6),
  demo: [7, (c, t) => { const X = [along(t, 0, .1, 5.6, .7), along(t, 0, .1, 3, .28, 6, .84), along(t, 0, .1, 2, .5, 6.4, .62)]; box(c, 88, 14, 5, 74, 1, T.cell); X.forEach((x, i) => { const y = 26 + i * 25; line(c, T.cell, 5, [8, y + 9], [84, y + 9]); snail(c, 6 + x * 82, y + 9, 17, HUES[i], { t: t * 6 + i, mood: i === 1 && t > 3 && t < 4.4 ? 1 : 0 }); if (t > .5 + i * .4) { const k = ease.back(clamp((t - .5 - i * .4) / .3, 0, 1)); block(c, 8 - 5 * k + 1, y - 8 - 4 * k, 9 * k, [1, 2, 3][i]); } }); }],
  server(s) {
    let r = -1, G = [], ev = [], t0 = 0, on = false, done = false, chips = [], left = {}; const o = {}, live = i => s.alive().includes(i);
    const begin = () => { if (++r >= RACES || s.alive().length < 2) return s.end(.2); G = grid(s.seed, r); ev = []; chips = []; done = false; const n = G.track === 'ration' ? 2 : 1; left = Object.fromEntries(s.ids.map(i => [i, { j: 3, g: n, s: n }])); t0 = Math.max(0, s.t()) + BET + (r ? 0 : 1.5) + (G.track ? READ / 1000 - .5 : 0); on = true; s.all({ r, t0: +t0.toFixed(2) }); };
    return { init: begin, lost() { if (s.alive().length < 2 && on) { on = false; s.end(.2); } }, on(i, d) {
      if (!on || d.r !== r || !live(i) || !(d.i >= 0 && d.i < LANES)) return; const t = s.t() - t0, L = left[i], k = d.k; if (!L || !L[k]) return; run(G, ev, Math.max(0, t), o); const lead = Math.max(...o.x); if (k === 'j') { const v = value(t, lead) * bonus(r); if (!v) return; L.j--; chips.push({ id: i, i: d.i, v }); s.all({ j: d.i, id: i, v }); return; } if (t < 0 || o.fin[d.i] || done) return; L[k]--; const e = { i: d.i, k: k === 's' ? 1 : 0, t: +(t + .1).toFixed(2), id: i }; ev.push(e); s.all({ e });
    }, tick(t) {
      if (!on || t < t0) return; run(G, ev, t - t0, o); if (o.fin.filter(Boolean).length < (G.track === 'envers' ? 4 : 2) && t - t0 < MAXT) return; on = false; const l = rank(o, G), w = {}; for (const e of chips) { const v = e.i === l[0] ? e.v : e.i === l[1] ? bonus(r) : 0; if (v) w[e.id] = (w[e.id] ?? 0) + v; } for (const i in w) if (live(+i)) s.add(+i, w[i]); s.all({ l, w, at: +(t - t0).toFixed(2) }); s.after(LAST, begin);
    } };
  },
  client: g => new Track(g),
  bot(b) {
    let r = -1, t0 = 1e9, G = [], ev = [], chips = [], plan = [], open = false; const o = {}, guess = () => { const l = [0, 1, 2, 3, 4]; if (b.rng() < b.level * .45) { run(G, [], 9, o); return rank(o, G)[b.rng() < .6 ? 0 : 1]; } return b.rng.pick(l); };
    return { on(f, d) { if (d.t0 !== undefined) { r = d.r; t0 = d.t0; G = grid(b.seed, r); ev = []; chips = []; open = true; const first = guess(); plan = [[t0 - 5 + b.rng() * 4, 'j', first], [t0 + (b.rng() < .5 ? -.8 : 2 + b.rng() * 3), 'j', b.rng() < .6 ? first : -1], [t0 + 2 + b.rng() * 5, 'j', -1], [t0 + 3 + b.rng() * 7, 'g', -2], [t0 + 3 + b.rng() * 7, 's', -3]].sort((a, c) => a[0] - c[0]); } if (d.e) ev.push(d.e); if (d.j !== undefined && d.id === b.id) chips.push(d); if (d.l) { open = false; plan = []; } }, tick(t) {
      while (open && plan[0] && t >= plan[0][0]) { let [, k, i] = plan.shift(); run(G, ev, Math.max(0, t - t0), o); const l = rank(o, G), mine = chips.map(e => e.j); if (G.track === 'envers' && (k === 'g' || k === 's')) k = k === 'g' ? 's' : 'g'; if (i === -1) i = l[b.rng() < .5 + b.level * .3 ? 0 : 1]; else if (i === -2) { if (!mine.length) continue; i = mine.sort((x, y) => o.x[y] - o.x[x])[0]; } else if (i === -3) { i = l.find(e => !mine.includes(e)) ?? l[0]; } b.send({ r, k, i }); }
    } };
  },
};
/** Une valeur qui suit des repères : temps, valeur, temps, valeur… */
function along(t, ...p) { let i = 2; while (i < p.length - 2 && t > p[i]) i += 2; const k = clamp((t - p[i - 2]) / (p[i] - p[i - 2]), 0, 1); return lerp(p[i - 1], p[i + 1], k); }
/** L'escargot : posé en y, la tête à droite. mood : 1 il file, 2 il est rentré dans sa coquille. */
export function snail(c, x, y, s, hue, { t = 0, mood = 0, joy = 0 } = {}) {
  const col = COL[hue], skin = T.dark ? '#C9B79C' : '#D8C6AA', w = Math.sin(t) * .5 + .5, hop = joy ? Math.abs(Math.sin(t * 1.3)) * s * .35 : 0; c.save(); c.translate(x, y - hop); c.lineCap = c.lineJoin = 'round';
  if (mood !== 2) { const k = s * (mood ? 1.12 : 1), len = k * (.62 + w * .14), h = k * .2; c.fillStyle = skin; c.beginPath(); c.moveTo(-k * .72 - w * k * .08, 0); c.quadraticCurveTo(-k * .5, -h * 1.2, 0, -h * 1.2); c.lineTo(len * .72, -h * 1.1); c.quadraticCurveTo(len * .8, -k * .62, len * 1.02, -k * .62); c.quadraticCurveTo(len * 1.42, -k * .62, len * 1.36, -k * .2); c.quadraticCurveTo(len * 1.3, 0, len * .95, 0); c.closePath(); c.fill(); c.strokeStyle = skin; c.lineWidth = k * .07; for (const [d, u] of [[1.02, .02], [1.24, .1]]) { const X = len * d + k * u, Y = -k * (.92 + w * .04); c.beginPath(); c.moveTo(len * d, -k * .55); c.lineTo(X, Y); c.stroke(); c.fillStyle = skin; c.beginPath(); c.arc(X, Y, k * .115, 0, 7); c.fill(); c.fillStyle = '#16181D'; c.beginPath(); c.arc(X + k * .02, Y, k * .07, 0, 7); c.fill(); } }
  const R = s * .47, Y = -R * (mood === 2 ? .98 : 1.16), X = -s * .14; c.translate(X, Y); c.rotate(mood === 2 ? Math.sin(t * 9) * .05 : mood === 1 ? -.16 : (w - .5) * .08); c.fillStyle = shade(col, -.28); c.beginPath(); c.arc(0, R * .07, R, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(0, 0, R * .97, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = R * .19; c.beginPath(); for (let i = 0; i <= 34; i++) { const a = i / 34 * 11.5 - .6, d = R * (.06 + i / 34 * .66); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.stroke(); c.restore();
}
/** Le caractère d'un escargot, en deux mots. */
const CARAC = ['régulier', 'finit fort', 'part fort', 'fait la sieste', 'par bonds'];
const leaf = (c, x, y, s) => { c.fillStyle = '#8DB52B'; for (const a of [-.7, 0, .7]) { c.save(); c.translate(x, y + s * .5); c.rotate(a); c.beginPath(); c.ellipse(0, -s * .55, s * .34, s * .6, 0, 0, 7); c.fill(); c.restore(); } c.strokeStyle = '#D6E8A0'; c.lineWidth = s * .12; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + s * .4); c.lineTo(x, y - s * .4); c.stroke(); };
const salt = (c, x, y, s) => { c.fillStyle = COL[8]; rrect(c, x - s * .3, y - s * .72, s * .6, s * .34, s * .12); c.fill(); c.fillStyle = T.dark ? '#E8EAEE' : '#fff'; c.strokeStyle = COL[8]; c.lineWidth = s * .1; c.beginPath(); c.moveTo(x - s * .3, y - s * .4); c.lineTo(x + s * .3, y - s * .4); c.lineTo(x + s * .46, y + s * .62); c.lineTo(x - s * .46, y + s * .62); c.closePath(); c.fill(); c.stroke(); c.fillStyle = COL[8]; for (const [a, b] of [[-.12, -.02], [.14, .06], [0, .3]]) { c.beginPath(); c.arc(x + a * s, y + b * s, s * .07, 0, 7); c.fill(); } };

class Track {
  constructor(g) { this.g = g; this.r = -1; this.G = []; this.ev = []; this.chips = []; this.o = {}; this.x = [0, 0, 0, 0, 0]; this.tool = 'j'; this.left = { j: 3, g: 1, s: 1 }; this.pops = []; this.bits = []; }
  on(f, d) {
    if (f !== -1) return; const g = this.g, now = performance.now(); if (d.t0 !== undefined) { this.r = d.r; this.t0 = d.t0; this.G = grid(g.seed, d.r); this.ev = []; this.chips = []; this.res = null; this.x = [0, 0, 0, 0, 0]; this.tool = 'j'; const n = this.G.track === 'ration' ? 2 : 1; this.left = { j: 3, g: n, s: n }; this.came = now; this.crossed = 0; if (this.G.track) { g.sfx('warn', { vol: .55, rate: 1.2 }); g.buzz('twice'); } else g.sfx('join', { vol: .5 }); return; }
    if (d.j !== undefined) { this.chips.push({ id: d.id, i: d.j, v: d.v, t: now }); g.sfx('place', { vol: d.id === g.id ? .7 : .3, rate: d.id === g.id ? 1 : 1.3 }); if (d.id === g.id) { g.buzz('click'); if (this.sent) this.sent--; } return; }
    if (d.e) { this.ev.push(d.e); const e = d.e, b = this.lane(e.i), x = this.px(this.x[e.i]); this.pops.push({ ...e, at: now }); g.sfx(e.k ? 'bad' : 'pop', { vol: .7, rate: e.k ? 1.3 : 1 }); if (e.id === g.id) g.buzz('click'); for (let i = 0; i < 12; i++) this.bits.push({ x, y: b.y + b.h * .25, vx: (Math.random() - .5) * 170, vy: -Math.random() * 130, t: 0, c: e.k ? (T.dark ? '#E8EAEE' : '#868C96') : '#8DB52B' }); return; }
    if (d.l) { this.res = { ...d, t: now }; const v = d.w[g.id] ?? 0, b = this.lane(d.l[0]); if (g.plays) { if (v) { g.gain(v, g.W / 2, b.y + b.h / 2, { size: 34 + Math.min(16, v * 1.4) }); chord(1 + Math.min(4, v / 3 | 0), 5, .8); g.buzz('heavy'); g.fx.burst(this.px(1), b.y + b.h / 2, this.G[d.l[0]].hue, 24, 380, 10); } else { g.sfx('drop', { vol: .6 }); g.buzz('fall'); } } g.sfx('done', { vol: .5 }); }
  }
  get land() { const A = this.g.area; return A.w > A.h * 1.1; }
  frame() { const A = this.g.area, land = this.land, foot = land ? 0 : 92, side = land ? 104 : 0, head = land ? 34 : 54, H = Math.min((A.h - foot - head - 6) / LANES, 104), W = A.w - side - 16, y = A.y + head + Math.max(0, (A.h - foot - head - H * LANES) * .35); return { x: A.x + 8, y, W, H, foot, side, head }; }
  lane(i) { const F = this.frame(); return { x: F.x, y: F.y + i * F.H, w: F.W, h: F.H - 6 }; }
  px(x) { const F = this.frame(), z = this.size(); return F.x + z * .95 + x * (F.W - z * 2.95 - 26); }
  size() { return Math.min(52, (this.frame().H - 6) * .53); }
  /** Avant le départ, il n'y a qu'une chose à faire : miser. La salade et le sel arrivent avec la course. */
  tools() { const A = this.g.area, land = this.land, F = this.frame(), l = ['j', 'g', 's']; if (this.clock < 0 && !this.res) { const w = Math.min(A.w - 16, 420), h = Math.min(250, A.h - 20); return [land ? { k: 'j', all: 1, x: A.x + A.w - 100, y: A.y + (A.h - h) / 2, w: 92, h } : { k: 'j', all: 1, x: A.x + (A.w - w) / 2, y: A.y + A.h - 82, w, h: 76 }]; } if (land) { const h = Math.min(92, (A.h - 20) / 3); return l.map((k, i) => ({ k, x: A.x + A.w - 100, y: A.y + (A.h - h * 3 - 16) / 2 + i * (h + 8), w: 92, h })); } const w = (Math.min(A.w - 16, 420) - 16) / 3, x = A.x + (A.w - w * 3 - 16) / 2; return l.map((k, i) => ({ k, x: x + i * (w + 8), y: A.y + A.h - 82, w, h: 76 })); }
  get clock() { return this.g.t() - this.t0; }
  worth() { return this.res || this.r < 0 ? 0 : value(this.clock, Math.max(...(this.o.x ?? [0]))) * bonus(this.r); }
  /** L'annonce de la course est encore à l'écran. */
  get busy() { return this.G.track && performance.now() - this.came < READ - 300; }
  down(p) {
    const g = this.g; if (this.r < 0 || !g.plays || this.res || this.busy) return; const b = this.tools().find(b => inRect(p, b, 3)); if (b) { if (this.left[b.k]) { this.tool = b.k; g.sfx('tap', { vol: .5 }); g.buzz('tick'); } return; } for (let i = 0; i < LANES; i++) if (inRect(p, this.lane(i), 3)) return this.use(i);
  }
  use(i) {
    const g = this.g, k = this.tool, no = () => { g.sfx('bad', { vol: .4 }); this.shy = { i, t: performance.now() }; }; if (!this.left[k]) return no(); if (k === 'j' ? !this.worth() : this.clock < 0 || this.o.fin?.[i]) return no(); this.left[k]--; g.send({ r: this.r, k, i }); this.hit = { i, t: performance.now() }; g.sfx('tap', { vol: .5 }); if (k !== 'j' || !this.left.j) this.tool = this.left.j && this.worth() ? 'j' : this.left.g ? 'g' : this.left.s ? 's' : 'j';
  }
  /** Le bouton de mise, seul avant le départ : mes jetons, et ce que chacun rapporte si l'escargot gagne. */
  mise(c, b, n, v, on) {
    const g = this.g, tall = b.h > b.w, z = tall ? 26 : 30, X = b.x + b.w / 2, Y = b.y + b.h / 2, ink = on ? T.bg : T.ink, coin = (x, y) => { dot(c, x, y, 19, COL[3]); text(c, '+' + v, x, y + 1, 18, '#16181D', { w: 800 }); };
    if (tall) { for (let i = 0; i < n; i++) block(c, X - z / 2, b.y + 14 + i * (z + 5), z, SLOT[g.id]); if (v && n) { coin(X, b.y + b.h - 62); text(c, 's\'il gagne', X, b.y + b.h - 26, 14, ink, { w: 700, max: b.w - 8 }); } return; }
    c.font = '700 17px Lexend, sans-serif'; const w = c.measureText('s\'il gagne').width, W = n * (z + 5) + 20 + 38 + 10 + w; if (!n) { text(c, 'Tout est misé', X, Y + 1, 17, ink, { w: 700 }); return; } let x = X - W / 2; for (let i = 0; i < n; i++) block(c, x + i * (z + 5), Y - z / 2, z, SLOT[g.id]); x += n * (z + 5) + 20; if (v) { coin(x + 19, Y); text(c, 's\'il gagne', x + 48, Y + 1, 17, ink, { w: 700, al: 'left' }); }
  }
  /** La boue ou les flèches d'une ligne. */
  ground(c, B, b, z, q) {
    const x = this.px(B.a) + z * .1, w = this.px(B.b) - this.px(B.a), y = b.y + b.h - 15, fast = B.m > 1; box(c, x, y, w, 11, 5, fast ? COL[5] : T.dark ? '#6B5137' : '#A98A63'); if (!fast) { for (const [k, r] of [[.2, 3], [.55, 4], [.82, 2.6]]) dot(c, x + w * k, y + 3, r, T.dark ? '#806344' : '#C3A77F'); return; }
    for (let k = 0; k < 3; k++) { const X = x + w * (.2 + k * .3) + Math.sin(performance.now() / 160 - k) * 1.5; line(c, '#fff', 2.4, [X - 3, y + 2.5], [X + 1.5, y + 5.5], [X - 3, y + 8.5]); }
  }
  /** Le tunnel : il s'ouvre quand la course est finie. */
  hole(c, b, z, age, R) {
    const k = R ? 1 - ease.io(clamp((performance.now() - R.t) / 500, 0, 1)) : ease.out(clamp((age - 300) / 500, 0, 1)); if (k <= 0) return; const x = this.px(.2) + z * .95, w = (this.px(.8) - this.px(.2)) * k; c.fillStyle = T.dark ? '#050608' : T.ink; rrect(c, x, b.y + 24, w, b.h - 28, 10); c.fill(); c.fillStyle = COL[8]; for (const X of [x, x + w - 7]) { rrect(c, X, b.y + 21, 7, b.h - 22, 3); c.fill(); } text(c, '?', x + w / 2, b.y + 24 + (b.h - 28) / 2, Math.min(24, b.h * .34) * k, '#868C96', { w: 800 });
  }
  key(e) { const n = +e.key; if (n >= 1 && n <= LANES) this.use(n - 1); if (e.key === 'g' || e.key === 's' || e.key === 'j') this.tool = e.key; }
  draw(c, dt, t) {
    const g = this.g, A = g.area, now = performance.now(); if (this.r < 0) return; const F = this.frame(), z = this.size(), q = this.clock, R = this.res; run(this.G, this.ev, Math.max(0, R ? Math.min(q, R.at + 6) : q), this.o); const o = this.o, lead = Math.max(...o.x), v = this.worth(), goal = this.px(1) + z * .95;
    if (this.pilot && !R) { const k = q > -4 && this.left.j === 3 || q > -2 && this.left.j === 2 || q > 3 && this.left.j ? 'j' : q > 5 && this.left.g ? 'g' : q > 7 && this.left.s ? 's' : null; if (k && now - (this.pt ?? 0) > 700) { this.pt = now; this.tool = k; this.use(k === 's' ? rank(o).find(i => !this.chips.some(e => e.id === g.id && e.i === i)) ?? 0 : k === 'g' ? this.chips.find(e => e.id === g.id)?.i ?? 0 : rank(o, this.G)[0]); } }
    // Le départ et l'arrivée
    const s0 = Math.ceil(-q); if (q < 0 && s0 !== this.sec) { this.sec = s0; if (s0 < 4 && g.t() > 0) g.sfx('count', { vol: .5 }); } if (q >= 0 && this.sec !== 0) { this.sec = 0; if (q < 1) { g.sfx('go', { vol: .7 }); g.buzz('heavy'); } } if (q > 0 && !R && lead > .78) { const k = Math.floor(q * lerp(5, 11, (lead - .78) / .22)); if (k !== this.drum) { this.drum = k; g.sfx('tick', { vol: .25 }); } }
    const fin = o.fin.filter(Boolean).length; if (fin > this.crossed) { this.crossed = fin; if (fin < (this.G.track === 'envers' ? 5 : 4)) { g.sfx('flag', { vol: .6, rate: 1.1 - fin * .1 }); g.fx.shake(fin === 1 ? 6 : 2); } }
    const K = this.G.track, me = Object.create(g, { area: { value: { ...A, w: F.W + 16 } } }), title = R ? this.G[R.l[0]].name + ' gagne' : q < 0 ? !this.r && g.plays && this.left.j === 3 ? 'Touche ton favori' : 'Faites vos jeux' : g.plays && this.left[this.tool] && (this.tool !== 'j' || v) ? { j: this.left.j === 3 ? 'Touche ton favori' : 'Mise encore', g: 'Accélère un escargot', s: 'Bloque un escargot' }[this.tool] : `Course ${this.r + 1} sur ${RACES}`; g.side = `${this.r + 1} sur ${RACES}${bonus(this.r) > 1 ? ', ×2' : ''}`; if (K && !R) chip(c, me, { k: K }, now - this.came, A.y + (this.land ? 13 : F.head / 2 - 4)); else text(c, title, A.x + (F.W + 16) / 2, A.y + F.head / 2 - (this.land ? 1 : 4), this.land ? 20 : 25, R ? COL[this.G[R.l[0]].hue] : T.ink, { w: 800, max: F.W - 130 }); if (q < 0) { const k = clamp(-q / BET, 0, 1); text(c, String(Math.max(1, s0)), F.x + F.W - 24, A.y + F.head / 2 - (this.land ? 1 : 4), this.land ? 22 : 28, s0 < 4 ? COL[1] : T.sub, { w: 800 }); const by = F.y - (this.land ? 5 : 9), bh = this.land ? 3 : 4; box(c, F.x, by, F.W, bh, 2, T.cell); box(c, F.x, by, Math.max(4, F.W * k), bh, 2, s0 < 4 ? COL[1] : T.ink); }
    const l = R ? R.l : rank(o, this.G); for (let i = 0; i < LANES; i++) {
      const b = this.lane(i), s = this.G[i], place = R ? R.l.indexOf(i) : -1, mine = this.chips.some(e => e.id === g.id && e.i === i), hit = this.hit?.i === i && now - this.hit.t < 150, shy = this.shy?.i === i && now - this.shy.t < 300 ? Math.sin((now - this.shy.t) / 20) * 4 : 0, e = ease.out(clamp((now - this.came - i * 60) / 260, 0, 1)); c.save(); c.translate((1 - e) * -40 + shy, 0); c.globalAlpha = e; if (R && place > 1) c.globalAlpha = .55;
      box(c, b.x, b.y, b.w, b.h, 14, hit ? T.line : place === 0 ? T.panel : T.cell); if (place !== 0) { box(c, b.x + 2, b.y + 2, b.w - 4, b.h - 4, 12, T.panel); } else { c.strokeStyle = COL[s.hue]; c.lineWidth = 4; rrect(c, b.x + 2, b.y + 2, b.w - 4, b.h - 4, 13); c.stroke(); }
      const n = Math.max(3, Math.round((b.h - 12) / 9)), u = (b.h - 12) / n; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) if ((k + j) % 2) { c.fillStyle = T.sub; c.globalAlpha *= .5; c.fillRect(goal + j * u, b.y + 6 + k * u, u, u); c.globalAlpha /= .5; }
      if (s.bit) this.ground(c, s.bit, b, z, q); this.x[i] = Math.abs(o.x[i] - this.x[i]) > .2 ? o.x[i] : lerp(this.x[i], o.x[i], Math.min(1, dt * 16)); const past = o.fin[i] ? Math.min(.7, (Math.max(q, 0) - o.fin[i]) * .6) : 0, X = this.px(this.x[i]) + past * z, Y = b.y + b.h - 9; if (X - this.px(0) > 6) { c.globalAlpha *= .3; line(c, COL[s.hue], 6, [this.px(0) - z * .5, Y - 1], [X - z * .5, Y - 1]); c.globalAlpha /= .3; }
      const ix = b.h < 74 ? 56 : 0; text(c, s.name, b.x + 12 + ix, b.y + 15, 14, T.sub, { w: 700, al: 'left' }); c.font = '700 14px Lexend, sans-serif'; const nw = c.measureText(s.name).width; let cw = 24; if (K === 'inconnu' && !R) text(c, '?', b.x + 32 + ix + nw, b.y + 16, 16, COL[6], { w: 800 }); else { text(c, CARAC[s.kind], b.x + 19 + ix + nw, b.y + 15.5, 13, T.ink, { w: 500, al: 'left' }); c.font = '500 13px Lexend, sans-serif'; cw = c.measureText(CARAC[s.kind]).width; }
      snail(c, X, Y, z, s.hue, { t: q > 0 && !o.fin[i] ? (this.x[i] * 60 + q * 3) : now / 700 + i, mood: q > 0 ? o.st[i] : 0, joy: place === 0 ? 1 : 0 }); if (K === 'tunnel') this.hole(c, b, z, now - this.came, R); c.font = '700 14px Lexend, sans-serif'; const m = this.chips.filter(e => e.i === i), w = Math.min(20, b.h * .28), x0 = b.x + 28 + ix + nw + cw, step = Math.min(w + 3, (b.x + b.w - 10 - w - x0) / Math.max(1, m.length - 1)); m.forEach((e, k) => { const p = ease.back(clamp((now - e.t) / 260, 0, 1)), x = x0 + k * step, me = e.id === g.id, W = w * p; block(c, x + (w - W) / 2, b.y + 7 + (w - W) / 2, W, SLOT[e.id]); if (me && p > .5) text(c, String(e.v), x + w / 2, b.y + 8 + w / 2, w * .66, onColor(e.id), { w: 800 }); });
      if (place >= 0 && place < 2) text(c, place ? '2e' : '1er', this.px(.5), b.y + b.h * .56, Math.min(30, b.h * .42), place ? T.sub : COL[s.hue], { w: 800 }); c.restore(); c.globalAlpha = 1;
    }
    if (K) announce(c, me, { k: K }, now - this.came, { x: F.x, y: F.y, w: F.W, h: F.H * LANES }, A.y + F.head / 2);
    this.pops = this.pops.filter(e => now - e.at < 1300); for (const e of this.pops) { const b = this.lane(e.i), k = (now - e.at) / 1300, x = this.px(this.x[e.i]) + z * 1.45, y = b.y + b.h * .66 - k * 14; c.globalAlpha = 1 - Math.max(0, k - .6) * 2.5; (e.k ? salt : leaf)(c, x, y, 11); block(c, x + 12, y - 8, 15, SLOT[e.id]); c.globalAlpha = 1; }
    this.bits = this.bits.filter(b => (b.t += dt) < .7); for (const b of this.bits) { b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; dot(c, b.x, b.y, 4 * (1 - b.t / .7), b.c); }
    if (!g.plays) return; if (!this.r && q < 0 && this.left.j === 3 && t > .3 && g.live()) { const i = Math.floor(t / 1.1) % LANES, b = this.lane(i); doigt(c, b.x + b.w * .62, b.y + b.h * .55, t, 17); }
    if (q >= 0) this.arme ??= now; for (const b of this.tools()) { const n = this.left[b.k], on = this.tool === b.k && n && !R, off = !n || R || (b.k === 'j' ? !v : q < 0), X = b.x + b.w / 2, Y = b.y + b.h / 2, r = Math.min(24, b.h * .3); c.globalAlpha = off ? .4 : 1; box(c, b.x, b.y, b.w, b.h, 16, on ? T.ink : T.panel); if (b.all) { this.mise(c, b, n, v, on); c.globalAlpha = 1; continue; } if (b.k === 'j') { for (let i = 0; i < Math.max(1, n); i++) block(c, X - r * .46 - (n - 1) * r * .52 + i * r * 1.04 - (n > 2 ? 12 : 0), Y - r * .46, r * .92, SLOT[g.id]); if (v && n) { dot(c, b.x + b.w - 18, b.y + 18, 14, COL[3]); text(c, '+' + v, b.x + b.w - 18, b.y + 19, 14, '#16181D', { w: 800 }); } } else { const p = ease.back(clamp((now - (this.arme ?? now)) / 350, 0, 1)); (b.k === 'g' ? leaf : salt)(c, X, Y - 9, r * .86 * p); text(c, b.k === 'g' ? 'Accélère' : 'Bloque', X, b.y + b.h - 13, 14, on ? T.bg : T.ink, { w: 700, max: b.w - 8 }); } c.globalAlpha = 1; }
  }
}
