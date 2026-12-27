// Le mur : les grilles d'un même casse-tête, affichées devant tout le monde. On choisit la sienne, et le premier qui la finit la prend.
import { T, COL, SLOT, block, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, drawn, draw } from '../core/util.js';
import { key, press, box, dot } from '../core/kit.js';
import { gestures, replay } from '../core/casse.js';
import { tip, k01, io } from '../core/mini.js';
import { chord } from '../core/audio.js';
import { Rush } from './coups.js';

const SECS = 90, LAST = 15, LINE = 5, HELP = 2, STEAL = 3, WORTH = [2, 4, 7], LONG = [.52, 1, 1.75], REST = 1300, RARE = [5, 7];
/** La fin de toutes les explications : ce que le mur change. */
export const MUR = ' Le mur est le même pour tous, et chaque grille porte son prix. Le premier qui la finit la prend, les autres peuvent la finir pour la moitié. Trois grilles alignées : cinq points. L\'étoile compte double, l\'éclair prend trois points au premier, et le dernier, quand il est loin, gagne deux points de plus par grille. À la fin, tout compte double.';
const format = n => n > 4 ? 4 : 3;
/** Les suites de trois, dans les quatre sens. */
const rowsOf = z => { const l = []; for (let y = 0; y < z; y++) for (let x = 0; x < z; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (x + 2 * a >= 0 && x + 2 * a < z && y + 2 * b < z) l.push([0, 1, 2].map(k => (y + b * k) * z + x + a * k)); return l; };
const ROWS = { 3: rowsOf(3), 4: rowsOf(4) };
/** Le mur w : pour chaque place, le prix, la difficulté, la règle rare et le bonus. Les règles rares changent d'une partie à l'autre. */
const plans = new Map(), plan = (G, seed, w, z) => {
  const id = `${G.id} ${seed} ${w} ${z}`; if (plans.has(id)) return plans.get(id); if (plans.size > 40) plans.clear(); const r = rng(mix(seed, 8700 + w)), N = z * z, X = Object.keys(G.twist), pick = drawn(seed, X.length, X.length, 87), rare = [0, 1].slice(0, w ? 2 : 1).map(k => X[pick[(w ? w * 2 - 1 + k : 0) % X.length]]);
  const d = r.shuffle(Array.from({ length: N }, (_, i) => i < N * .44 ? 0 : i < N * .78 ? 1 : 2)), odd = r.shuffle([...Array(N).keys()]).slice(0, Math.round(N * (w ? .56 : .34))), l = d.map((k, i) => ({ d: k, v: WORTH[k], lv: Math.min(8, k * 3 + w), x: odd.includes(i) ? rare[odd.indexOf(i) % rare.length] : null, s: null })), [a, b] = r.shuffle([...Array(N).keys()].filter(i => l[i].d < 2)); l[a].s = 'or'; l[b].s = 'vol'; plans.set(id, l); return l;
};
const bank = new Map(), ask = (G, seed, w, z, i) => { const id = `${G.id} ${seed} ${w} ${z} ${i}`; if (!bank.has(id)) { if (bank.size > 120) bank.clear(); const e = plan(G, seed, w, z)[i]; bank.set(id, G.make(draw(seed, 8800 + w * 16, i), e.lv, e.x)); } return bank.get(id); };
/** Le dernier, quand il est loin du premier, a un coup de pouce. */
const behind = (score, ids, id) => { const v = ids.map(i => score[i] ?? 0), me = score[id] ?? 0; return ids.length > 1 && me === Math.min(...v) && Math.max(...v) - me > 7; };
const price = (e, low) => (e.v + (low ? HELP : 0)) * (e.s === 'or' ? 2 : 1), half = v => Math.ceil(v / 2);

/** L'arbitre : à qui est chaque grille, les suites de trois, et le mur suivant quand tout est pris. */
const referee = G => s => {
  const z = format(s.ids.length), N = z * z; let w = 0, own = Array(N).fill(null), done = new Set(), rows = new Set(), next = false; const k = () => s.t() > s.secs - LAST ? 2 : 1;
  return {
    init: () => s.all({ z: 0 }),
    on(id, d) {
      if (!Array.isArray(d.f)) return; const [W, i] = d.f; if (!(W >= 0 && W <= w && i >= 0 && i < N) || done.has(`${W} ${i} ${id}`)) return; done.add(`${W} ${i} ${id}`); const e = plan(G, s.seed, W, z)[i], v = price(e, behind(s.score, s.alive(), id)) * k();
      if (W < w || own[i] !== null) { s.add(id, half(v)); s.to(id, { q: half(v) }); return; } own[i] = id; let g = v, h; const l = ROWS[z].map((r, j) => rows.has(j) || !r.every(c => own[c] === id) ? -1 : j).filter(j => j >= 0); for (const j of l) { rows.add(j); g += LINE * k(); }
      if (e.s === 'vol') { const top = s.alive().filter(o => o !== id).sort((a, b) => (s.score[b] ?? 0) - (s.score[a] ?? 0))[0], n = top === undefined ? 0 : Math.min(STEAL, s.score[top] ?? 0); if (n) { s.add(top, -n); g += n; h = top; } }
      s.add(id, g); s.all({ k: [w, i], w: id, g, l, ...h === undefined ? {} : { h } }); if (own.includes(null) || next) return; next = true; s.after(REST / 1000, () => { next = false; w++; own = Array(N).fill(null); rows = new Set(); s.all({ z: w }); });
    },
  };
};

/** L'horloge des animations, la même que celle des autres casse-tête. */
const clock = { k(ts, d = .16) { return clamp((this.T - (ts ?? -9)) / d, 0, 1); }, pop(ts, d = .22) { return ease.back(this.k(ts, d)); } };
const still = (G, q, s, col) => Object.assign(Object.create(clock), { G, g: {}, q, s, T: 1e9, col, held: false, demo: true });
const pack = (G, w, i, s) => [w, i, ...i < 0 ? [] : G.keep.map(k => s[k])];
/** Où en est la grille d'un robot : sa solution, rejouée jusqu'à la fraction f. */
const watch = (G, b, w, z, i, f) => { const q = ask(G, b.seed, w, z, i), [ev] = q.ev ??= gestures(G, q), L = ev.at(-1)[0], n = ev.filter(e => e[0] <= f * L).length, id = `${w} ${i} ${n}`; if (b.seen !== id) { b.seen = id; b.snap(pack(G, w, i, replay(G, q, ev, f * L)[0].s)); } };
/** Un robot choisit comme un joueur : ce qui rapporte vite, ce qui finit une suite, ce que personne d'autre ne regarde. */
const robot = G => b => {
  const z = format(b.ids.length), N = z * z, at = {}; let w = -1, own = [], cur = -1, W = 0, from = 0, end = 0, when = 1.2, said = 0; const pace = lerp(G.slow, G.fast, b.level);
  const pickOne = () => { const l = plan(G, b.seed, w, z); let best = -1, top = -1e9; for (let i = 0; i < N; i++) { if (own[i] !== null) continue; let v = price(l[i], false) / (3 + pace * LONG[l[i].d]) * 10 + b.rng() * 5 * (1.2 - b.level); for (const r of ROWS[z]) if (r.includes(i)) { const o = r.filter(c => c !== i).map(c => own[c]); if (o[0] !== null && o[0] === o[1]) v += o[0] === b.id ? 4 : 2 * b.level; } for (const f in at) if (at[f] === w * 16 + i) v -= 2.2; if (v > top) { top = v; best = i; } } return best; };
  return {
    on(f, d) { if (d.o !== undefined) at[f] = d.o; if (d.z !== undefined) { w = d.z; own = Array(N).fill(null); if (cur < 0) when = Math.max(0, b.t()) + .8 + b.rng() * .8; } if (d.k && d.k[0] === w) { own[d.k[1]] = d.w; if (W === w && cur === d.k[1] && d.w !== b.id && b.t() < from + (end - from) * .6) { cur = -1; when = b.t() + .7; b.cast({ o: -1 }); } } },
    tick(t) {
      if (!b.live() || w < 0) return; if (cur < 0) { if (t < when || !own.includes(null)) return; cur = pickOne(); W = w; from = t; end = t + 1 + pace * LONG[plan(G, b.seed, w, z)[cur].d] * (.7 + b.rng() * .6) * (b.rng() < .12 * (1.5 - b.level) ? 1.5 : 1); b.cast({ o: w * 16 + cur }); }
      if (t > said) { said = t + .35; watch(G, b, W, z, cur, clamp((t - from - .5) / (end - from - .5), 0, 1)); } if (t > end) { b.send({ f: [W, cur] }); cur = -1; when = t + 1 + b.rng() * .7; b.cast({ o: -1 }); }
    },
  };
};

const STAR = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const k = i % 2 ? r * .46 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill(); }, BOLT = (c, x, y, r) => { c.beginPath(); for (const [a, b] of [[.25, -1], [-.62, .16], [-.08, .16], [-.28, 1], [.62, -.24], [.06, -.24]]) c.lineTo(x + a * r, y + b * r); c.closePath(); c.fill(); };
/** Le prix d'une grille, dans un rond ; jaune si elle compte double, rouge si elle vole. */
const tagOf = (c, e, x, y, r, low, k = 1) => { const col = e.s === 'or' ? COL[3] : e.s === 'vol' ? COL[1] : low ? COL[5] : T.ink, ink = e.s === 'or' ? '#16181D' : e.s === 'vol' || low ? '#fff' : T.bg; if (e.s) { dot(c, x + r * 1.45, y, r * .86, col); c.fillStyle = ink; (e.s === 'or' ? STAR : BOLT)(c, x + r * 1.55, y, r * .52); } dot(c, x, y, r, col); text(c, String(price(e, low) * k), x, y + r * .06, r * (price(e, low) * k > 9 ? 1 : 1.18), ink, { w: 800 }); };
const wallIcon = c => { for (let i = 0; i < 9; i++) box(c, -11 + i % 3 * 8, -11 + (i / 3 | 0) * 8, 6.4, 6.4, 1.6, T.ink); };
const again = c => { c.strokeStyle = c.fillStyle = T.ink; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 9.5, -.9, 4.1); c.stroke(); c.beginPath(); c.moveTo(1.5, -12.5); c.lineTo(11.5, -10.5); c.lineTo(5, -2.5); c.closePath(); c.fill(); };

class Mur {
  constructor(g, G) { this.g = g; this.G = G; this.z = format(g.ids.length); this.N = this.z ** 2; this.col = SLOT[g.id] ?? 1; this.rush = new Rush(g, g.secs, LAST); this.at = {}; this.cur = -1; this.w = -1; this.stop = 0; this.raise(0); }
  get T() { return performance.now() / 1000; }
  /** Un nouveau mur. La grille en cours, elle, se finit tranquillement. */
  raise(w) { if (w === this.w) return; if (w) this.g.sfx('swish', { vol: .5 }); this.w = w; this.own = Array(this.N).fill(null); this.when = []; this.rows = []; this.kept = {}; this.pics = {}; this.born = performance.now(); if (w && this.cur < 0) this.tell(); }
  /** Les règles rares de ce mur, chacune avec la couleur de son cadre. */
  get odd() { return [...new Set(this.tiles.map(e => e.x).filter(Boolean))]; }
  get tiles() { return plan(this.G, this.g.seed, this.w, this.z); }
  get tile() { return plan(this.G, this.g.seed, this.cw, this.z)[this.cur]; }
  /** Qui a déjà pris la grille où je suis. */
  get gone() { return this.cw < this.w ? this.by ?? null : this.own[this.cur]; }
  get low() { const { g } = this; return g.plays && behind(g.scores, g.ids.filter(i => !g.outs.includes(i)), g.id); }
  tell() { this.g.snap(pack(this.G, this.cur < 0 ? this.w : this.cw, this.cur, this.s)); }
  on(f, d) {
    const g = this.g, n = performance.now(); if (d.o !== undefined) { this.at[f] = d.o; return; } if (d.z !== undefined) this.raise(d.z); if (d.q) { const p = this.heart; g.gain(d.q, p.x, p.y, { size: 32 }); g.note(6, { vol: .6 }); } if (!d.k) return;
    const [w, i] = d.k, mine = d.w === g.id; if (this.cw === w && this.cur === i) this.by = d.w; if (w !== this.w) return; this.own[i] = d.w; this.when[i] = mine && this.cur >= 0 ? this.wonAt * 1000 + 640 : n; const p = this.cur < 0 ? this.mid(i) : this.heart; for (const j of d.l) this.rows.push({ j, id: d.w, t: this.when[i] + 200 });
    if (mine) { g.gain(d.g, p.x, p.y, { size: 40 }); if (d.l.length) { g.fx.text(p.x, p.y + 44, 'Trois à la suite', { size: 26, dur: 1.4 }); chord(5, 5, .8); g.buzz('heavy'); } } else if (this.cur === i && this.cw === w && !this.won) { g.sfx('steal', { vol: .6 }); g.buzz('twice'); this.lostAt = n; } else if (this.cur < 0) { g.fx.burst(p.x, p.y, SLOT[d.w], 8, 200, 8); g.sfx('place', { vol: .3 }); }
    if (d.h === g.id) { g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Volé !', { size: 32, color: COL[1] }); g.buzz('twice'); } if (d.l.length && !mine) g.sfx('flag', { vol: .4 });
  }
  layout() { this.box = this.g.area; this.place(); }
  place() {
    const b = this.box, { z } = this; if (!b) return; const lie = this.lie = b.w > b.h * 1.15, top = 42, gap = z > 3 ? 6 : 8, q = Math.min((b.w - 24 + gap) / z, (b.h - top - 10 + gap) / z, 158) - gap, W = z * (q + gap) - gap; this.M = { x: b.x + (lie ? Math.max(12, (b.w - W) * .2) : (b.w - W) / 2), y: b.y + top + Math.max(0, b.h - top - W) * .36, q, gap, W }; if (this.cur < 0) return;
    // La grille choisie : le petit mur en haut à gauche, la grille au milieu, deux boutons sous le pouce
    const p = 52, redo = !!this.G.redo, m = lie ? 78 : 66; this.m = { x: b.x + 14, y: b.y + (lie ? 2 : 4), q: m / z, gap: 0, W: m }; let R; if (lie) { const x = b.x + b.w - p - 10, y = b.y + b.h / 2; this.pads = [{ x, y: redo ? y - p - 6 : y - p / 2, w: p, h: p }, redo ? { x, y: y + 6, w: p, h: p } : null]; R = { x: b.x + m + 28, y: b.y + 54, w: b.w - m - p - 56, h: b.h - 58 }; this.head = { x: R.x + R.w / 2, y: b.y + 15, w: R.w }; }
    else { const y = b.y + b.h - p - 6, x = b.x + b.w / 2; this.pads = [{ x: redo ? x - p - 8 : x - p / 2, y, w: p, h: p }, redo ? { x: x + 8, y, w: p, h: p } : null]; R = { x: b.x + 16, y: b.y + 86, w: b.w - 32, h: b.h - 86 - p - 24 }; const X = this.m.x + m + 12; this.head = { x: (X + b.x + b.w - 12) / 2, y: b.y + 24, w: b.x + b.w - 12 - X }; }
    const [w, h] = this.G.size(this.q, lie), u = Math.min(R.w / w, R.h / h, this.G.max ?? 106) / 10; this.S = { x: R.x + (R.w - w * u * 10) / 2, y: R.y + (R.h - h * u * 10) / 2, u, w, h };
  }
  rect(i, M = this.M) { const { z } = this; return { x: M.x + i % z * (M.q + M.gap), y: M.y + (i / z | 0) * (M.q + M.gap), w: M.q, h: M.q }; }
  mid(i) { const r = this.rect(i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
  get heart() { const { S, M } = this; return this.cur < 0 || !S ? { x: M.x + M.W / 2, y: M.y + M.W / 2 } : { x: S.x + S.w * S.u * 5, y: S.y + S.h * S.u * 5 }; }
  spot(p) { return [(p.x - this.S.x) / this.S.u / 10, (p.y - this.S.y) / this.S.u / 10]; }
  // --- Entrer dans une grille, en sortir ---
  enter(i) { const g = this.g; this.cur = i; this.cw = this.w; this.by = null; this.q = ask(this.G, g.seed, this.w, this.z, i); this.s = this.kept[i] ?? this.G.start(this.q); this.won = 0; this.wonAt = 0; this.held = false; this.t0 = performance.now(); this.lostAt = 0; this.stop = 0; this.script = null; this.place(); g.cast({ o: this.w * 16 + i }); g.sfx('pick'); g.buzz('click'); this.tell(); }
  back() { const { g } = this; if (!this.won && this.cw === this.w) { this.kept[this.cur] = this.s; delete this.pics[this.cur]; } this.out = { i: this.cur, t: performance.now() }; this.cur = -1; this.won = 0; this.held = false; this.free = performance.now(); g.cast({ o: -1 }); g.sfx('swish', { vol: .35 }); this.tell(); }
  get busy() { return !!this.won || performance.now() < this.stop; }
  down(p) {
    const g = this.g; if (this.cur < 0) { const i = [...this.own.keys()].find(i => { const r = this.rect(i); return p.x > r.x - 3 && p.x < r.x + r.w + 3 && p.y > r.y - 3 && p.y < r.y + r.h + 3; }); if (i === undefined) return; if (this.own[i] !== null) { this.no = { i, t: performance.now() }; g.sfx('tap', { vol: .5, rate: .7 }); return; } this.enter(i); return; }
    const [home, redo] = this.pads, m = this.m; if (press([home], p, 6) || p.x < m.x + m.W + 6 && p.y < m.y + m.W + 6 && p.y > m.y - 6) { if (!this.won) this.back(); return; } if (this.busy) return; if (redo && press([redo], p, 6)) { this.s = this.G.start(this.q); g.sfx('swish', { vol: .5 }); g.buzz('click'); this.tell(); return; }
    this.held = true; this.from = p; this.gest = false; this.G.down?.(this, ...this.spot(p)); this.check();
  }
  move(p) { if (this.cur < 0 || !this.held || this.busy) return; const { G } = this; G.move?.(this, ...this.spot(p)); if (G.swipe && !this.gest) { const X = p.x - this.from.x, Y = p.y - this.from.y; if (Math.hypot(X, Y) > 20) { this.gest = true; G.swipe(this, Math.abs(X) > Math.abs(Y) ? X > 0 ? 1 : 3 : Y > 0 ? 2 : 0); } } this.check(); }
  up(p) { if (this.cur < 0 || !this.held) return; this.held = false; if (this.busy) return; this.G.up?.(this, ...p ? this.spot(p) : [-9, -9]); this.check(); }
  cancel() { this.up(); }
  key(e) { if (this.cur < 0) { const i = +e.key - 1; if (i >= 0 && i < this.N && this.own[i] === null) this.enter(i); return; } if (e.key === 'Escape') return void (this.won || this.back()); const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key), { G } = this; if (d < 0 || this.busy) return; if (G.swipe) G.swipe(this, d); else G.arrow?.(this, d); this.check(); }
  /** Grille finie : l'arbitre dit si je suis le premier. */
  check() { if (this.cur < 0) return; this.tell(); if (this.won || !this.G.done(this)) return; const { g } = this, p = this.heart; this.held = false; this.won = performance.now(); this.wonAt = this.T; g.send({ f: [this.cw, this.cur] }); g.fx.burst(p.x, p.y, this.col, 18, 320, 12); chord(3, 4, .8); g.sfx('place', { vol: .5 }); g.buzz('heavy'); }
  /** Le geste était mauvais : on attend un peu. */
  oops(ms = 900) { this.held = false; this.long = ms; this.stop = performance.now() + ms; this.g.sfx('bad'); this.g.buzz('twice'); this.g.fx.shake(9); }
  // --- Dessin ---
  draw(c, dt, t) {
    const n = performance.now(); this.rush.look(t); if (this.won && n - this.won > 640) this.back(); if (this.pilot && this.g.live()) this.auto(n); if (this.cur < 0) this.wall(c, n, t); else this.puzzle(c, n);
    // On prépare le mur suivant une grille à la fois, pour ne jamais faire attendre
    const i = this.ready ??= 0; if (i < this.N * 2) { const w = this.w + (i / this.N | 0); ask(this.G, this.g.seed, w, this.z, i % this.N); this.ready++; } if (this.warm !== this.w) { this.warm = this.w; this.ready = 0; }
  }
  /** Une grille en petit, dans l'état où je l'ai laissée. */
  pic(c, i, x, y, s) {
    const { G } = this, z = Math.ceil(s * c.getTransform().a), o = this.pics[i] ??= { cv: document.createElement('canvas') }; if (z < 2) return;
    if (o.z !== z || o.dark !== T.dark) { Object.assign(o, { z, dark: T.dark }); o.cv.width = o.cv.height = z; const e = o.cv.getContext('2d'), q = ask(G, this.g.seed, this.w, this.z, i), [w, h] = G.size(q, false), u = z / Math.max(w, h) / 10; e.translate((z - w * u * 10) / 2, (z - h * u * 10) / 2); e.scale(u, u); G.play(e, q, this.kept[i] ?? G.start(q), still(G, q, null, this.col)); }
    c.drawImage(o.cv, x, y, s, s);
  }
  wall(c, n, t) {
    const { g, M, z, tiles, low } = this, k0 = this.rush.k, r0 = Math.max(9, M.q * .125); text(c, this.own.includes(null) ? 'Choisis une grille' : 'Au suivant', this.lie ? M.x + M.W / 2 : this.box.x + this.box.w / 2, M.y - 22, 22, T.ink, { w: 800 }); if (this.rush.on) this.rush.draw(c, this.box.x + this.box.w - 30, M.y - 22);
    for (let i = 0; i < this.N; i++) {
      const r = this.rect(i), k = ease.back(clamp((n - this.born - (i % z + (i / z | 0)) * 45) / 260, 0, 1)), by = this.own[i], a = clamp((n - (this.when[i] ?? 0)) / 260, 0, 1); if (k <= .02) continue; const no = this.no?.i === i ? Math.sin((n - this.no.t) / 18) * Math.max(0, 1 - (n - this.no.t) / 260) * 4 : 0; c.save(); c.translate(r.x + r.w / 2 + no, r.y + r.h / 2); c.scale(k, k); const s = r.w, h = -s / 2;
      if (by !== null && a > 0) block(c, h, h, s, SLOT[by], .82 + .18 * ease.back(a));
      else {
        box(c, h, h + 3, s, s - 1, s * .11, T.dark ? '#0C0E11' : T.line); box(c, h, h, s, s - 1, s * .11, T.panel); const e = tiles[i], y = s * .11; if (e.x) { c.strokeStyle = COL[RARE[this.odd.indexOf(e.x)]]; c.lineWidth = Math.max(2.5, s * .035); rrect(c, h + 1.2, h + 1.2, s - 2.4, s - 3.4, s * .1); c.stroke(); } this.pic(c, i, h + s * .09 + y / 2, h + s * .09 + y * 1.1, s * .82 - y); tagOf(c, e, h + r0 + 3, h + r0 + 3, r0, low, k0);
        const on = g.others.filter(o => this.at[o] === this.w * 16 + i), w = Math.min(20, s * .19); on.forEach((o, j) => { box(c, -h - (j + 1) * (w + 2) - 3, -h - w - 7, w + 3, w + 3, 4, T.panel); block(c, -h - (j + 1) * (w + 2) - 1.5, -h - w - 5.5, w, SLOT[o], 1 + Math.sin(n / 170 + o) * .06); });
      }
      c.restore();
    }
    // Sous le mur, ou à sa droite : ce que veulent dire les cadres de couleur
    const lie = this.lie, X0 = lie ? M.x + M.W + 26 : this.box.x + this.box.w / 2; this.odd.forEach((x, j) => { const v = this.G.twist[x], say = typeof v === 'function' ? v({}, { left: 0, about: true }) : v, y = lie ? M.y + M.W / 2 + (j - (this.odd.length - 1) / 2) * 52 : M.y + M.W + 30 + j * 30; if (y > this.box.y + this.box.h - 8) return; const W = lie ? this.box.x + this.box.w - X0 - 34 : this.box.w - 60; c.font = '600 16px Lexend, sans-serif'; const l = ['']; for (const w of say.split(' ')) { const e = l.at(-1) ? l.at(-1) + ' ' + w : w; if (lie && c.measureText(e).width > W && l.at(-1)) l.push(w); else l[l.length - 1] = e; } const L = Math.min(W, c.measureText(l[0]).width), x0 = lie ? X0 : X0 - (L + 24) / 2; c.strokeStyle = COL[RARE[j]]; c.lineWidth = 3; rrect(c, x0 + 1.5, y - 7.5, 15, 15, 4); c.stroke(); l.forEach((e, i) => text(c, e, x0 + 25, y + 1 + i * 20, 16, T.ink, { w: 600, al: 'left', max: W })); });
    for (const { j, id, t: a } of this.rows) { const k = ease.out(clamp((n - a) / 320, 0, 1)); if (k <= 0) continue; const [p, , q] = ROWS[z][j].map(i => this.mid(i)); c.strokeStyle = SLOT[id] === 3 || SLOT[id] === 4 ? '#16181D' : '#fff'; c.lineCap = 'round'; c.lineWidth = M.q * .07 * (1 + .8 * (1 - clamp((n - a - 320) / 300, 0, 1))); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(lerp(p.x, q.x, k), lerp(p.y, q.y, k)); c.stroke(); }
  }
  /** Le mur en tout petit, pendant qu'on cherche. */
  tiny(c) { const { m } = this; box(c, m.x - 4, m.y - 4, m.W + 8, m.W + 8, 8, T.cell); for (let i = 0; i < this.N; i++) { const r = this.rect(i, m), by = this.own[i], here = i === this.cur && this.cw === this.w; if (by !== null) block(c, r.x + 1, r.y + 1, r.w - 2, SLOT[by]); else box(c, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 3, here ? T.ink : T.panel); if (by === null) { const o = this.g.others.find(o => this.at[o] === this.w * 16 + i); if (o !== undefined) block(c, r.x + r.w * .28, r.y + r.h * .28, r.w * .44, SLOT[o]); } if (here && by !== null) { c.strokeStyle = T.ink; c.lineWidth = 2.4; rrect(c, r.x + .5, r.y + .5, r.w - 1, r.h - 1, 4); c.stroke(); } } }
  puzzle(c, n) {
    const { G, S, g, q, head: H, tile: e, gone } = this, k = ease.out(clamp((n - this.t0) / 220, 0, 1)), w = this.won ? Math.min(1, (n - this.won) / 640) : 0, low = this.low, k0 = this.rush.k, taken = gone !== null && gone !== g.id; this.tiny(c);
    const title = q.x ? G.twist[q.x] : G.title; text(c, typeof title === 'function' ? title(q, this.s) : title, H.x, H.y, 21, T.ink, { w: 800, max: H.w }); const mate = g.others.find(o => this.at[o] === this.cw * 16 + this.cur), say = taken ? `Pris par ${g.name(gone)}, finis pour ${half(price(e, low)) * k0}` : e.s === 'or' ? 'Compte double' : e.s === 'vol' ? 'Et trois pris au premier' : mate !== undefined ? `${g.name(mate)} est dessus` : ''; const r = 11, y = H.y + (this.lie ? 24 : 28), gap = (e.s ? r * 2.9 : r) + 16; c.font = '700 15px Lexend, sans-serif'; const L = say ? Math.min(c.measureText(say).width, H.w - gap - 8) : 0, x = H.x - (gap + L) / 2 + (say ? 0 : gap / 2 - r / 2); if (!taken) tagOf(c, e, x + (say ? r : 0), y, r, low, k0); if (say) { const f = clamp(1 - (n - (this.lostAt ?? -1e6)) / 400, 0, 1); text(c, say, taken ? H.x : x + gap, y + 1, 15 + (taken ? f * 5 : 0), taken ? g.color(gone) : T.sub, { w: 700, al: taken ? 'center' : 'left', max: H.w }); }
    c.save(); const out = w > .7 ? (w - .7) / .3 : 0, zoom = (.8 + .2 * k) * (1 + Math.sin(Math.min(1, w * 3) * Math.PI) * .035); c.globalAlpha = Math.max(0, Math.min(k, 1 - out)); c.translate(S.x + S.w * S.u * 5, S.y + S.h * S.u * 5); c.scale(S.u * zoom, S.u * zoom); c.translate(-S.w * 5, -S.h * 5); G.play(c, q, this.s, this); c.restore();
    key(c, this.pads[0], wallIcon); if (this.pads[1]) key(c, this.pads[1], again); if (n < this.stop) { const l = Math.min(200, this.box.w * .5) * (this.stop - n) / this.long; box(c, H.x - l / 2, this.box.y + (this.lie ? 50 : 76), l, 5, 2.5, COL[1]); }
  }
  /** Le robot des photos : il choisit une grille et la résout au doigt. */
  auto(n) {
    if (this.cur < 0) { if (n < (this.pn ??= n + 900) || !this.own.includes(null)) return; const l = [...this.own.keys()].filter(i => this.own[i] === null), i = l.sort((a, b) => this.tiles[a].d - this.tiles[b].d)[0]; this.enter(i); this.pn = null; return; } if (this.won) { this.pn = null; return; }
    if (!this.script) { const { q } = this; q.lie = this.lie; this.script = { ev: gestures(this.G, q)[0], i: 0, t: n + 200 }; delete q.lie; this.s = this.G.start(q); } const o = this.script; while (o.i < o.ev.length && o.ev[o.i][0] * 1000 < n - o.t && this.cur >= 0 && !this.won) { const [, a, x, y] = o.ev[o.i++]; if (a === 'swipe') this.G.swipe(this, x); else { this.held = a !== 'up'; this.G[a]?.(this, x, y); } this.check(); } if (o.i >= o.ev.length && !this.won && n - o.t > o.ev.at(-1)[0] * 1000 + 600) this.back();
  }
}
Object.assign(Mur.prototype, clock);

/** L'aperçu d'un autre : la grille où il est, ou le mur qu'il regarde. */
const peek = G => (c, m, x, y, s, g, id) => {
  const all = g.peeks ??= {}, z = Math.ceil(s * c.getTransform().a), o = all[id] ??= { cv: document.createElement('canvas') };
  if (o.m !== m || o.z !== z || o.dark !== T.dark || !o.on) {
    Object.assign(o, { m, z, dark: T.dark, on: true }); o.cv.width = o.cv.height = z; const e = o.cv.getContext('2d'); e.scale(z, z); e.fillStyle = T.panel; rrect(e, 0, 0, 1, 1, .08); e.fill();
    if (!m || m[1] < 0) { const n = format(g.ids.length); for (let i = 0; i < n * n; i++) box(e, .1 + i % n * .8 / n + .02, .1 + (i / n | 0) * .8 / n + .02, .8 / n - .04, .8 / n - .04, .03, T.cell); }
    else { const q = ask(G, g.seed, m[0], format(g.ids.length), m[1]), st = G.start(q); G.keep.forEach((k, i) => { st[k] = m[i + 2]; }); G.see?.(q, st); const [X, Y, w, h] = G.crop?.(q) ?? [0, 0, ...G.size(q, false)], u = Math.min(1 / w, 1 / h) * .92 / 10; if (G.flip) { e.translate(1, 0); e.scale(-1, 1); } e.translate(.5 - w * u * 5, .5 - h * u * 5); e.scale(u, u); if (G.crop) { e.beginPath(); e.rect(0, 0, w * 10, h * 10); e.clip(); } e.translate(-X * 10, -Y * 10); G.play(e, q, st, still(G, q, st, SLOT[id] ?? 1)); }
  }
  c.drawImage(o.cv, x, y, s, s);
};

/** La vignette : on touche une grille du mur, on la résout, et trois blocs s'alignent. */
const film = G => {
  const D = 6.4, OWN = [2, 1, null, null, null, 1, 3, 2, null], AIM = 4, z = 30, at = i => [5 + i % 3 * z, 5 + (i / 3 | 0) * z]; let q, qs, ev, P; OWN[0] = 1; OWN[1] = 2; OWN[8] = 1; OWN[5] = 2;
  return [D, (c, t) => {
    if (!q) { q = G.make(rng(G.seed ?? 7), G.level ?? 0, null); qs = [3, 4, 5].map(s => G.make(rng(s * 31), 2, null)); let L; [ev, L] = gestures(G, q); const k = Math.min(1, 2.6 / L); ev.forEach(e => { e[0] = .35 + (e[0] - .4) * k; }); P = .35 + (L - .4) * k; }
    const small = (q, s, x, y, S) => { const [w, h] = G.size(q, false), u = S / Math.max(w, h) / 10; c.save(); c.translate(x + (S - w * u * 10) / 2, y + (S - h * u * 10) / 2); c.scale(u, u); G.play(c, q, s, still(G, q, s, 1)); c.restore(); }, a = 1.05, b = a + .3 + P + .55, play = t > a && t < b;
    if (!play) { for (let i = 0; i < 9; i++) { const [x, y] = at(i), own = i === AIM && t >= b ? 1 : OWN[i], k = i === AIM && t >= b ? ease.back(k01(t, b, b + .3)) : 1; if (own) { block(c, x + 1, y + 1, 28, own, k); continue; } box(c, x + 1, y + 1, 28, 28, 4, T.cell); box(c, x + 2.4, y + 2.4, 25.2, 25.2, 3, T.panel); const p = i === AIM ? q : qs[i % 3]; small(p, G.start(p), x + 5, y + 5, 20); } if (t < a) tip(c, 50 + (1 - io(t, .2, .8)) * 26, 50 + (1 - io(t, .2, .8)) * 34, k01(t, .8, .95)); else { const k = k01(t, b + .3, b + .6), [x, y] = at(0); if (k > 0) { c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 15, y + 15); c.lineTo(x + 15 + 60 * k, y + 15 + 60 * k); c.stroke(); } } return; }
    const u = ease.out(k01(t, a, a + .25)), [v, p] = replay(G, q, ev, Math.min(P + .3, t - a - .2)), [w, h] = G.size(q, false), S = Math.min(92 / w, 92 / h) / 10 * (.4 + .6 * u); c.save(); c.globalAlpha = u; c.translate(50 - w * S * 5, 50 - h * S * 5); c.scale(S, S); v.col = 1; G.play(c, q, v.s, v); c.restore(); if (p && !v.won) tip(c, 50 - w * S * 5 + p[0] * S * 10, 50 - h * S * 5 + p[1] * S * 10, v.held ? 1 : 0);
  }];
};

/** Un casse-tête sur le mur. make(r, lv, x) : la grille de niveau lv, avec la règle rare x ou aucune ; twist : le titre de chaque règle rare.
 * Le reste comme dans core/casse.js : start, size, play, down, move, up, swipe, done, solve, keep, see, crop, flip, redo. */
export const mur = G => ({ id: G.id, name: G.name, cat: 'tete', secs: SECS, referee: true, trio: true, rule: G.rule, how: G.how + MUR, art: G.art, demo: film(G), client: g => new Mur(g, G), server: referee(G), bot: robot(G), mini: [1, 1], peek: peek(G), wall: G });
