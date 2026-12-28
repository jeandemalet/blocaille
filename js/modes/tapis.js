// Les tapis : un sol pour tous, et des commandes à dérouler. Un tapis de douze carreaux, c'est trois sur quatre, ou deux sur six : à chacun de voir où ça passe.
// On peut recouvrir les tapis des autres. Au gong, on compte les carreaux qu'on voit encore, puis on change de sol.
import { T, COL, SLOT, onColor, block, rrect, text, shade } from '../core/theme.js';
import { rng, mix, sac, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, o as O, p as P } from '../core/art.js';
import { box, dot, line, k01 } from '../core/mini.js';

const FLOORS = 4, OPEN = 18, TURN = 22, SECS = FLOORS * TURN, HAND = 4, REST = .45, OUPS = 1, GOLD = 3;
const RULE = { fixe: 'Interdit de recouvrir', grands: 'Que des grands tapis', petits: 'Que des petits tapis', or: 'Des pièces partout', couloirs: 'Tout en couloirs' };
const small = [2, 3, 4, 5, 6, 8], big = [18, 20, 21, 24, 25, 27, 28, 30], SIZES = [[4, 6, 8, 9, 10, 12], [6, 8, 9, 10, 12, 14, 15, 16], [8, 10, 12, 14, 15, 16, 18, 20], [6, 9, 12, 14, 16, 18, 20, 21, 24]];
const orders = (k, rule) => rule === 'grands' ? big : rule === 'petits' ? small : rule === 'fixe' || rule === 'couloirs' ? [...small, 9, 10, 12, 14, 15] : SIZES[k];
/** La règle de chaque sol : jamais au premier, et trois différentes ensuite. */
const rulesOf = seed => [null, ...sac(seed, Object.keys(RULE), FLOORS - 1, 61)];
/** Le k-ième sol : sa taille, ses meubles, ses pièces. a vaut -2 sous un meuble, -1 sur un carreau libre, sinon le joueur qu'on y voit. */
export const floorOf = (seed, k, n) => {
  const r = rng(mix(seed, 9500 + k)), rule = rulesOf(seed)[k], W = n > 4 ? 10 : 9, H = n > 4 ? 12 : 11, a = Array(W * H).fill(-1), put = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H) a[j * W + i] = -2; };
  if (rule === 'couloirs') { for (let y = 2; y < H - 1; y += 3) { const gap = r.int(W - 2), g2 = (gap + 3 + r.int(W - 5)) % (W - 1); for (let x = 0; x < W; x++) if (x !== gap && x !== gap + 1 && x !== g2 && x !== g2 + 1) put(x, y, 1, 1); } }
  else { const cut = r.int(4); if (cut === 1) for (const [x, y] of [[0, 0], [W - 2, 0], [0, H - 2], [W - 2, H - 2]]) put(x, y, 2, 2); if (cut === 2) { put(0, 0, 3, 3); put(W - 3, H - 3, 3, 3); } if (cut === 3) { put(0, (H >> 1) - 1, 2, 2); put(W - 2, H >> 1, 2, 2); } const m = rule === 'grands' ? 1 : 2 + r.int(3); for (let i = 0; i < m; i++) { const w = 1 + r.int(2), h = 1 + r.int(2); put(1 + r.int(W - w - 1), 1 + r.int(H - h - 1), w, h); } }
  const free = r.shuffle([...a.keys()].filter(i => a[i] === -1)), gold = free.slice(0, rule === 'or' ? 9 : 3); return { W, H, a, gold: new Set(gold), rule, rugs: [] };
};
const deal = (r, hand, k, rule) => { const l = orders(k, rule).filter(v => !hand.includes(v)); return r.pick(l); };
/** Ce qui empêche de poser : rien, un meuble, ou un tapis qu'on n'a pas le droit de couvrir. */
const jam = (F, x, y, w, h) => { let v = 0; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const e = F.a[j * F.W + i]; if (e === -2) return 'Un meuble gêne'; if (e >= 0 && F.rule === 'fixe') v = 1; } return v ? 'Déjà couvert' : null; };
const lay = (F, x, y, w, h, id) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) F.a[j * F.W + i] = id; F.rugs.push({ x, y, w, h, id }); };
const seen = (F, id) => { let n = 0, g = 0; for (let i = 0; i < F.a.length; i++) if (F.a[i] === id) { n++; if (F.gold.has(i)) g++; } return [n, g]; };
const pay = (F, id, k) => { const [n, g] = seen(F, id); return (n + g * GOLD) * (k === FLOORS - 1 ? 2 : 1); };
/** Où en est la partie : le numéro du sol, et le temps qu'il lui reste. */
const phase = t => { const k = clamp(Math.floor(t / TURN), 0, FLOORS - 1); return { k, left: k * TURN + OPEN - t }; };

export const tapis = {
  id: 'tapis', name: 'Les tapis', cat: 'calcul', secs: SECS, referee: true, trio: true, wide: true,
  rule: 'Glisse le doigt pour dérouler un tapis qui a juste le nombre de carreaux commandé.',
  how: 'Un tapis de douze carreaux, c\'est trois sur quatre, ou deux sur six. Tu as quatre commandes, prends celle que tu veux. Tu peux recouvrir les tapis des autres, jamais les meubles. Au gong, chaque carreau de toi qu\'on voit encore vaut un point, et chaque pièce trois de plus. Il y a quatre sols, chacun a sa règle à partir du deuxième, et le dernier compte double. Un compte faux te fait perdre une seconde.',
  art: P('M4 6H14V18H4Z', 'R') + P('M6 8H12V16H6Z', 'Y') + P('M8 10.500H10V13.500H8Z', 'R') + L('M4.500 3.500V6M7.500 3.500V6M10.500 3.500V6M13.500 3.500V6', 'R', 1.400) + P('M10 13H22V21H10Z', 'B') + P('M12 15H20V19H12Z', 'L') + L('M22 14H23.300M22 17H23.300M22 20H23.300', 'B', 1.400),
  demo: [5, (c, t) => {
    const q = 14, X = 8, Y = 5, cell = (x, y) => box(c, X + x * q + .7, Y + y * q + .7, q - 1.4, q - 1.4, 2.5, T.cell); for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) cell(x, y); rug(c, X + 2 * q, Y + 2 * q, 4 * q, 2 * q, 1, 1, q); plant(c, X + .5 * q, Y + 4.5 * q, q);
    const u = ease.io(k01(t, .6, 1.6)), w = 1 + Math.floor(u * 2.99), h = 1 + Math.floor(u * 3.99), fx = X + (.5 + u * 2) * q, fy = Y + (.5 + u * 3) * q; if (t > .6 && t < 1.9) { c.strokeStyle = T.ink; c.lineWidth = 2; rrect(c, X + 1, Y + 1, w * q - 2, h * q - 2, 3); c.stroke(); c.globalAlpha = .35; dot(c, fx, fy, 7, T.ink); c.globalAlpha = 1; box(c, X + 4.3 * q, Y + .3 * q, 27, 14, 5, T.ink); text(c, `${w} × ${h}`, X + 4.3 * q + 13.5, Y + .3 * q + 7.5, 9.5, T.bg, { w: 800 }); }
    if (t > 1.9) rug(c, X, Y, 3 * q, 4 * q, 2, ease.out(k01(t, 1.9, 2.3)), q); if (t > 2.3 && t < 3.6) text(c, '12', X + 1.5 * q, Y + 2 * q, 20 * ease.back(k01(t, 2.3, 2.5)), '#fff', { w: 800 });
    [8, 12, 15, 20].forEach((v, i) => { const on = v === 12 && t > 1.9, k = on ? 1 - k01(t, 1.9, 2.1) + ease.back(k01(t, 2.7, 3)) : 1; box(c, 6 + i * 22.5, 79, 20.500, 17, 4, T.cell); if (k > 0) { const s = Math.min(1.05, k); box(c, 6 + i * 22.5 + 10.250 * (1 - s), 79 + 8.5 * (1 - s), 20.500 * s, 17 * s, 4, COL[2]); text(c, String(on && t > 2.6 ? 6 : v), 16.250 + i * 22.5, 88, 10.500 * s, '#fff', { w: 800 }); } });
  }],
  server(s) {
    const n = s.ids.length, r = s.rng, R = rulesOf(s.seed); let F = floorOf(s.seed, 0, n), k = 0, closed = false; const h = {}, gate = {};
    const hands = () => { for (const id of s.ids) { h[id] = []; for (let i = 0; i < HAND; i++) h[id].push(deal(r, h[id], k, R[k])); s.to(id, { h: h[id], k }); } };
    return {
      init: hands,
      on(id, d) {
        const t = s.t(), p = phase(t); if (!h[id] || !Array.isArray(d.r) || d.k !== k || p.k !== k || closed || p.left < -.15 || t < (gate[id] ?? 0) || t < 0) return s.to(id, { no: 1 }); const [x, y, w, b] = d.r.map(Number); if (![x, y, w, b].every(Number.isInteger) || x < 0 || y < 0 || w < 1 || b < 1 || x + w > F.W || y + b > F.H) return s.to(id, { no: 1 });
        const i = h[id].indexOf(w * b); if (i < 0) return s.to(id, { no: 1 }); if (jam(F, x, y, w, b)) return s.to(id, { no: 2 }); gate[id] = t + REST - .1; lay(F, x, y, w, b, id); s.all({ r: [x, y, w, b], w: id, k }); h[id][i] = deal(r, h[id], k, R[k]); s.to(id, { h: h[id], c: i, k });
      },
      tick(t) {
        const p = phase(t); if (!closed && p.k === k && p.left <= -.15) { closed = true; const l = {}; for (const id of s.ids) l[id] = [...seen(F, id), pay(F, id, k)]; s.all({ f: k, p: l }); for (const id of s.alive()) s.add(id, l[id][2]); }
        if (closed && k < FLOORS - 1 && t >= (k + 1) * TURN - 1.5) { k++; closed = true; F = floorOf(s.seed, k, n); hands(); } if (closed && p.k === k && p.left > 0) closed = false;
      },
    };
  },
  client: g => new Rugs(g),
  bot(b) {
    const n = b.ids.length, Lv = b.level, slow = () => lerp(4.4, 2.7, Lv) * (.7 + b.rng() * .6); let F = floorOf(b.seed, 0, n), k = 0, h = [], at = slow() * .8;
    return {
      on(_, d) { if (d.k !== undefined && d.k !== k) { k = d.k; F = floorOf(b.seed, k, n); at = k * TURN + slow() * .7; } if (d.r) lay(F, ...d.r, d.w); if (d.h) h = d.h; },
      tick(t) {
        const p = phase(t); if (t < at || !h.length || !b.live() || p.k !== k || p.left < .1) return; at = t + slow(); if (b.rng() < lerp(.3, 0, Lv)) return; let best = null, top = 0;
        for (const v of b.rng() < lerp(.6, 0, Lv) ? [b.rng.pick(h)] : h) for (let w = 1; w <= F.W; w++) { if (v % w || v / w > F.H) continue; const e = v / w; for (let y = 0; y + e <= F.H; y++) for (let x = 0; x + w <= F.W; x++) { let g = b.rng() * lerp(7, 3.5, Lv); for (let j = y; j < y + e && g > -99; j++) for (let i = x; i < x + w; i++) { const c = j * F.W + i, a = F.a[c]; if (a === -2 || a >= 0 && F.rule === 'fixe') { g = -999; break; } if (a !== b.id) g += (a >= 0 ? 1.35 : 1) + (F.gold.has(c) ? 3 : 0); } if (g > top) { top = g; best = [x, y, w, e]; } } }
        if (best) b.send({ r: best, k });
      },
    };
  },
};

/** Un tapis de couleur slot, déroulé à u : une bordure, des losanges, et des franges aux deux bouts. */
function rug(c, x, y, w, h, slot, u, q) {
  const tall = h > w, L = tall ? h : w, B = tall ? w : h, col = COL[slot], light = shade(col, slot === 3 || slot === 4 ? -.24 : .3), e = q * .1; c.save(); c.translate(x, y); if (tall) { c.translate(w, 0); c.rotate(Math.PI / 2); }
  const l = Math.max(.01, L * u); c.save(); c.beginPath(); c.rect(-1, -1, l + 1, B + 2); c.clip(); const m = Math.max(2, Math.round(B / q * 2.4)); for (const X of [e * .55, L - e * .55]) for (let i = 0; i < m; i++) box(c, X - e * .5, (i + .5) * B / m - B / m * .28, e, B / m * .56, .5, light);
  box(c, e, e * .4, L - e * 2, B - e * .8, q * .12, col); if (B > q * 1.4) { c.strokeStyle = light; c.lineWidth = q * .07; rrect(c, e + q * .2, e * .4 + q * .2, L - e * 2 - q * .4, B - e * .8 - q * .4, q * .1); c.stroke(); }
  const z = Math.max(1, Math.round((L - q * .6) / q)), r = Math.min(q * .3, B * .24); c.fillStyle = light; for (let i = 0; i < z; i++) { const X = L / 2 + (i - (z - 1) / 2) * q; c.beginPath(); c.moveTo(X - r, B / 2); c.lineTo(X, B / 2 - r * 1.25); c.lineTo(X + r, B / 2); c.lineTo(X, B / 2 + r * 1.25); c.fill(); } c.restore();
  if (u < 1) { box(c, l - q * .16, -q * .04, q * .34, B + q * .08, q * .14, shade(col, -.25)); box(c, l - q * .06, -q * .04, q * .1, B + q * .08, q * .05, light); } c.restore();
}
/** Une plante en pot, vue d'en haut : là, on ne pose rien. */
function plant(c, x, y, q) { dot(c, x, y, q * .36, T.dark ? '#565E6C' : '#9AA1AE'); c.fillStyle = '#8DB52B'; for (let i = 0; i < 5; i++) { c.save(); c.translate(x, y); c.rotate(i * Math.PI * .4 + x); c.beginPath(); c.ellipse(0, -q * .2, q * .12, q * .22, 0, 0, 7); c.fill(); c.restore(); } }

class Rugs {
  constructor(g) { this.g = g; this.k = 0; this.F = floorOf(g.seed, 0, g.ids.length); this.R = rulesOf(g.seed); this.h = []; this.fresh = Array(HAND).fill(-9); this.done = 0; this.wait = 0; this.share = Object.fromEntries(g.ids.map(i => [i, 0])); this.born = -9; }
  layout() {
    const A = this.g.area, lie = this.lie = A.w > A.h, { W, H } = this.F, cols = lie ? H : W, rows = lie ? W : H; this.drag = null;
    if (lie) { this.kw = clamp(A.w * .24, 120, 190); this.q = Math.min((A.w - this.kw - 24) / cols, (A.h - 34) / rows, 58); this.X = A.x + Math.max(6, (A.w - this.kw - 18 - this.q * cols) / 2); this.Y = A.y + 32 + Math.max(0, (A.h - 34 - this.q * rows) / 2); this.kX = this.X + this.q * cols + 14; const s = Math.min((this.kw - 8) / 2, (A.h - 90) / 2, 86); this.ks = [s, s]; this.kY = A.y + 34; this.mX = this.kX + s + 4; this.mY = this.kY + s * 2 + 34; this.mid = this.X + this.q * cols / 2; this.tY = A.y + 9; }
    else { const kh = clamp(A.h * .12, 48, 84), top = 40; this.q = Math.min((A.w - 12) / cols, (A.h - kh - top - 48) / rows, 62); const used = this.q * rows + kh + top + 48, off = Math.max(0, A.h - used); this.X = A.x + (A.w - this.q * cols) / 2; this.Y = A.y + top + off * .35; const w = Math.min(A.w - 12, 480); this.ks = [(w - 24) / 4, kh]; this.kX = A.x + (A.w - w) / 2; this.kY = this.Y + this.q * rows + 44 + off * .25; this.mX = this.mid = A.x + A.w / 2; this.mY = this.Y + this.q * rows + 26; this.tY = this.Y - 26; }
    this.bw = this.q * cols; this.bh = this.q * rows;
  }
  /** Lu par le contrôle de coupure : le terrain doit être le même partout. */
  get cells() { return this.F.a; }
  /** Un rectangle du sol, à l'écran. Couché, le sol est tourné. */
  px(x, y, w = 1, h = 1) { const q = this.q; return this.lie ? [this.X + y * q, this.Y + x * q, h * q, w * q] : [this.X + x * q, this.Y + y * q, w * q, h * q]; }
  cell(p) { const a = Math.floor((p.x - this.X) / this.q), b = Math.floor((p.y - this.Y) / this.q), [x, y] = this.lie ? [b, a] : [a, b]; return [clamp(x, 0, this.F.W - 1), clamp(y, 0, this.F.H - 1), p.x > this.X - 18 && p.x < this.X + this.bw + 18 && p.y > this.Y - 18 && p.y < this.Y + this.bh + 14]; }
  get open() { const t = this.g.t(), p = phase(t); return this.g.live() && p.k === this.k && p.left > 0 && !this.count; }
  get rect() { const d = this.drag; if (!d) return null; return [Math.min(d.a[0], d.b[0]), Math.min(d.a[1], d.b[1]), Math.abs(d.a[0] - d.b[0]) + 1, Math.abs(d.a[1] - d.b[1]) + 1]; }
  down(p) { if (this.drag || !this.open) return; const c = this.cell(p); if (!c[2]) return; if (this.g.t() < this.wait) { this.g.sfx('tap', { vol: .3, rate: .7 }); return; } this.drag = { id: p.id, a: c, b: c }; this.g.sfx('tap', { vol: .5 }); }
  move(p) { const d = this.drag; if (!d || d.id !== p.id) return; const c = this.cell(p); if (c[0] === d.b[0] && c[1] === d.b[1]) return; d.b = c; this.g.buzz('tick'); this.g.sfx('tick', { vol: .25, rate: 1.2 }); }
  up(p) { const d = this.drag; if (!d || d.id !== p.id) return; const r = this.rect; this.drag = null; this.place(r); } cancel() { this.drag = null; }
  place(r) {
    const g = this.g, t = g.t(), [x, y, w, h] = r, n = w * h; if (!this.open || n < 2 || t < this.wait) return; const why = jam(this.F, x, y, w, h), m = this.lie ? [h, w] : [w, h], [X, Y, W, H] = this.px(...r);
    if (why || !this.h.includes(n)) { this.bad = { r, at: t }; this.wait = t + (why ? .3 : OUPS); g.sfx('bad'); g.buzz('twice'); g.fx.text(X + W / 2, Math.max(this.Y + 20, Y + H / 2), why ?? `${m[0]} × ${m[1]} = ${n}`, { size: 25, color: COL[1], dur: 1.1 }); return; } this.wait = t + REST; this.mine = this.h.indexOf(n); g.send({ r, k: this.k });
  }
  on(_, d) {
    const g = this.g, t = g.t(), me = g.id;
    if (d.k !== undefined && d.k !== this.k) { this.k = d.k; this.F = floorOf(g.seed, d.k, g.ids.length); this.count = null; this.born = t; this.drag = null; this.layout(); g.sfx('swish', { rate: .8 }); }
    if (d.h) { d.h.forEach((v, i) => { if (d.c === undefined || i === d.c) this.fresh[i] = t + (d.c === undefined ? .1 + i * .06 : .15); }); this.h = d.h; }
    if (d.no) { this.wait = t + .2; g.sfx('tap', { rate: .7 }); }
    if (d.r) {
      const [x, y, w, h] = d.r, mine = d.w === me, lost = this.F.a.filter((e, i) => e === me && !mine && i % this.F.W >= x && i % this.F.W < x + w && (i / this.F.W | 0) >= y && (i / this.F.W | 0) < y + h).length; lay(this.F, x, y, w, h, d.w); this.F.rugs.at(-1).at = t; const [X, Y, W, H] = this.px(x, y, w, h), cx = X + W / 2, cy = Y + H / 2; g.sfx('place', { vol: mine ? .9 : .25, rate: 1.2 - w * h * .012 });
      if (mine) { this.done++; g.buzz('heavy'); chord(Math.min(9, w * h / 3 | 0), 3, .55); g.fx.text(cx, cy, String(w * h), { size: 24 + Math.min(26, w * h), dur: .9 }); g.fx.burst(cx, cy, SLOT[me], 6 + (w * h >> 1), 240, this.q * .16); } if (lost) { g.sfx('steal', { vol: .5 }); g.buzz('twice'); g.fx.text(cx, cy, '\u2212' + lost, { size: 20 + Math.min(14, lost), color: g.color(d.w) }); }
    }
    if (d.f !== undefined) { this.count = { p: d.p, at: t, k: d.f }; this.drag = null; g.sfx('done'); g.sfx('flag', { vol: .7 }); g.buzz('heavy'); g.fx.shake(6); }
  }
  draw(c, dt, t) {
    const { g, F, X, Y, q } = this, ph = phase(Math.max(0, t)), left = clamp(ph.left, 0, OPEN), me = g.id; if (this.pilot && this.open) this.robot(t);
    // La part de chacun, et le temps qu'il reste sur ce sol
    const own = g.ids.map(i => seen(F, i)[0]), sum = own.reduce((a, b) => a + b, 0) || 1, rule = this.k ? RULE[this.R[this.k]] : 'Le plus de carreaux au gong', last = this.k === FLOORS - 1; let bx = X; g.side = last ? 'Compte double' : `Sol ${this.k + 1} sur ${FLOORS}`; text(c, rule, this.mid, this.tY + (this.lie ? 0 : -2), this.lie ? 14 : 16, this.k ? COL[1] : T.sub, { w: 700, max: this.bw });
    const by = Y - 13; box(c, X, by, this.bw, 8, 4, T.cell); c.save(); rrect(c, X, by, this.bw, 8, 4); c.clip(); g.ids.forEach((id, i) => { this.share[id] = lerp(this.share[id], own[i] / sum, Math.min(1, dt * 8)); c.fillStyle = COL[SLOT[id]]; c.fillRect(bx, by, this.bw * this.share[id] + .5, 8); bx += this.bw * this.share[id]; }); c.restore();
    // Le sol, les meubles, les tapis dans l'ordre où ils sont posés
    box(c, X - 4, Y - 3, this.bw + 8, this.bh + 6, 10, T.panel); const pop = clamp((t - this.born) / .5, 0, 1); for (let i = 0; i < F.a.length; i++) if (F.a[i] !== -2) { const [x, y] = this.px(i % F.W, i / F.W | 0), k = ease.out(clamp(pop * 2 - (i % F.W + (i / F.W | 0)) / (F.W + F.H), 0, 1)); box(c, x + 1.2 + q * (1 - k) / 2, y + 1.2 + q * (1 - k) / 2, (q - 2.4) * k, (q - 2.4) * k, q * .12, T.cell); }
    for (const e of F.rugs) { const [x, y, w, h] = this.px(e.x, e.y, e.w, e.h); rug(c, x, y, w, h, SLOT[e.id], e.at === undefined ? 1 : ease.out(clamp((t - e.at) / .3, 0, 1)), q); }
    for (let i = 0; i < F.a.length; i++) if (F.a[i] === -2) { const [x, y] = this.px(i % F.W, i / F.W | 0); box(c, x + 1, y + 1, q - 2, q - 2, q * .16, T.dark ? '#3D434F' : '#C2C7CF'); plant(c, x + q / 2, y + q / 2, q); }
    for (const i of F.gold) { const [x, y] = this.px(i % F.W, i / F.W | 0), r = q * .27; dot(c, x + q / 2, y + q / 2, r + 1.5, '#16181D'); dot(c, x + q / 2, y + q / 2, r, COL[3]); text(c, '+3', x + q / 2, y + q / 2 + 1, r * .95, '#16181D', { w: 800 }); }
    // Le tapis que je suis en train de tirer
    const r = this.rect; if (r) { const [x, y, w, h] = this.px(...r), no = jam(F, ...r), col = no ? COL[1] : T.ink; c.globalAlpha = .3; box(c, x, y, w, h, q * .14, no ? COL[1] : COL[SLOT[me]]); c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = 4; rrect(c, x + 1, y + 1, w - 2, h - 2, q * .14); c.stroke(); c.lineWidth = 1.5; c.globalAlpha = .5; c.beginPath(); for (let i = 1; i < w / q - .1; i++) { c.moveTo(x + i * q, y + 2); c.lineTo(x + i * q, y + h - 2); } for (let i = 1; i < h / q - .1; i++) { c.moveTo(x + 2, y + i * q); c.lineTo(x + w - 2, y + i * q); } c.stroke(); c.globalAlpha = 1; const s = this.lie ? `${r[3]} × ${r[2]}` : `${r[2]} × ${r[3]}`, X2 = clamp(x + w / 2, X + 44, X + this.bw - 44), up = y - 30 > g.area.y - 6; box(c, X2 - 42, up ? y - 42 : y + h + 8, 84, 36, 11, T.ink); text(c, s, X2, (up ? y - 42 : y + h + 8) + 19, 22, T.bg, { w: 800 }); }
    if (this.bad && t < this.bad.at + .5) { const [x, y, w, h] = this.px(...this.bad.r), z = Math.sin((t - this.bad.at) * 50) * 4; c.strokeStyle = COL[1]; c.lineWidth = 4; c.globalAlpha = 1 - (t - this.bad.at) * 2; rrect(c, x + z, y, w, h, q * .14); c.stroke(); c.globalAlpha = 1; }
    // Mes commandes, et mes carreaux
    const [kw, kh] = this.ks, off = !this.open || t < this.wait; if (g.plays) { const [n, z] = seen(F, me); text(c, !this.done && t > 0 && !this.count ? 'Glisse le doigt sur le sol' : `${n + z * GOLD} ${n + z * GOLD > 1 ? 'carreaux' : 'carreau'}`, this.mX, this.mY, this.lie ? 15 : 18, T.ink, { w: 700, max: this.lie ? this.kw : this.bw }); for (let i = 0; i < HAND; i++) { const x = this.lie ? this.kX + i % 2 * (kw + 8) : this.kX + i * (kw + 8), y = this.lie ? this.kY + (i >> 1) * (kh + 8) : this.kY, v = this.h[i], hot = r && r[2] * r[3] === v && !jam(F, ...r), k = ease.back(clamp((t - this.fresh[i]) / .2, 0, 1)) * (hot ? 1.06 : 1); box(c, x, y, kw, kh, 12, T.cell); if (!v || k <= 0) continue; c.save(); c.translate(x + kw / 2, y + kh / 2); c.scale(k, k); if (off && !r) c.globalAlpha = .6; box(c, -kw / 2, -kh / 2, kw, kh, 12, COL[SLOT[me]]); text(c, String(v), 0, 2, Math.min(kw, kh) * .5, onColor(me), { w: 800 }); c.restore(); c.globalAlpha = 1; } }
    // Le gong approche
    if (this.open || t >= 0 && left > 0 && !this.count) { const L = this.bw, k = left / OPEN; box(c, X, Y + this.bh + 5, L, 5, 2.5, T.cell); box(c, X, Y + this.bh + 5, L * k, 5, 2.5, left < 5 ? COL[1] : T.ink); const n = Math.ceil(left); if (left < 4 && n !== this.beep) { this.beep = n; if (n) { g.sfx('tick', { rate: 1.3 }); g.buzz('click'); } } }
    // La démonstration : une main qui tire un rectangle
    if (g.live() && !this.done && !r && t < 9 && this.h.length) { const e = this.show ??= this.easy(); const [a, b, w, h] = this.px(...e), u = ease.io(clamp(((t * .55) % 1) * 1.6, 0, 1)); c.globalAlpha = .55; c.strokeStyle = T.ink; c.lineWidth = 3; rrect(c, a, b, q + (w - q) * u, q + (h - q) * u, 6); c.stroke(); c.globalAlpha = .4; dot(c, a + q / 2 + (w - q) * u, b + q / 2 + (h - q) * u, 14, T.ink); c.globalAlpha = 1; }
    if (this.count) this.tally(c, t); else if (this.k && t < this.k * TURN + .5) this.title(c, t);
  }
  /** Un rectangle facile à montrer : une de mes commandes, là où rien ne gêne. */
  easy() { const { F } = this; for (const n of [...this.h].sort((a, b) => Math.abs(a - 8) - Math.abs(b - 8))) for (const w of [2, 3, 4]) { if (n % w || n / w < 2 || n / w > 6) continue; const h = n / w; for (let y = 3; y + h <= F.H; y++) for (let x = 2; x + w <= F.W; x++) if (!jam(F, x, y, w, h) && F.a[y * F.W + x] === -1) return [x, y, w, h]; } return [3, 3, 2, 2]; }
  /** La règle du sol qui commence. */
  title(c, t) { const k = ease.back(clamp((t - this.born - .15) / .25, 0, 1)) * (1 - clamp((t - this.k * TURN - .25) / .25, 0, 1)); if (k <= .02) return; const s = RULE[this.R[this.k]]; c.save(); c.translate(this.mid, this.Y + this.bh * .45); c.scale(k, k); c.font = '800 22px Lexend, sans-serif'; const w = Math.min(this.bw - 8, c.measureText(s).width + 44); box(c, -w / 2, -40, w, 80, 18, T.ink); text(c, `Sol ${this.k + 1} sur ${FLOORS}`, 0, -16, 14, T.bg, { w: 600 }); text(c, s, 0, 11, 22, T.bg, { w: 800, max: w - 24 }); c.restore(); }
  /** Au gong : les carreaux de chacun, comptés sous les yeux de tous. */
  tally(c, t) {
    const { g, count: { p, at, k } } = this, a = t - at, l = [...g.ids].sort((x, y) => p[y][2] - p[x][2]), rh = Math.min(46, (this.bh - 60) / l.length), w = Math.min(this.bw - 8, 330), h = l.length * rh + 52, x = this.mid - w / 2, y = this.Y + (this.bh - h) / 2, z = ease.back(clamp((a - .25) / .25, 0, 1)); if (z <= 0) return; const u = ease.out(clamp((a - .5) / 1.1, 0, 1)), top = Math.max(1, p[l[0]][2]);
    if (a > .5 && a < 1.6) { const n = Math.floor(u * 10); if (n !== this.cnt) { this.cnt = n; g.note(n, { vol: .3 }); } } c.save(); c.translate(this.mid, y + h / 2); c.scale(z, z); c.translate(-this.mid, -y - h / 2); box(c, x - 4, y - 4, w + 8, h + 8, 20, T.bg); box(c, x, y, w, h, 17, T.panel); text(c, k === FLOORS - 1 ? 'Au gong, compte double' : 'Au gong', this.mid, y + 24, 18, T.ink, { w: 800 });
    l.forEach((id, i) => { const Y = y + 44 + i * rh, s = Math.min(28, rh - 8), v = Math.round(p[id][2] * u), L = (w - s - 90) * p[id][2] / top * u; block(c, x + 14, Y + (rh - s) / 2, s, SLOT[id]); box(c, x + s + 24, Y + rh * .28, Math.max(8, L), rh * .44, 6, COL[SLOT[id]]); text(c, String(v), x + w - 16, Y + rh / 2 + 1, id === g.id ? 24 : 19, T.ink, { w: 800, al: 'right' }); }); c.restore();
  }
  /** Pour les photos : un placement convenable, au rythme d'une personne. */
  robot(t) { if (t < (this.next ?? 1.6)) return; this.next = t + 2.3; const { F, h } = this; let best = null, top = 0; for (const v of h) for (let w = 1; w <= F.W; w++) if (v % w === 0 && v / w <= F.H) for (let i = 0; i < 40; i++) { const e = v / w, x = Math.floor(Math.random() * (F.W - w + 1)), y = Math.floor(Math.random() * (F.H - e + 1)); if (jam(F, x, y, w, e)) continue; let n = 0; for (let a = x; a < x + w; a++) for (let b = y; b < y + e; b++) if (F.a[b * F.W + a] !== this.g.id) n++; if (n > top) { top = n; best = [x, y, w, e]; } } if (best) this.place(best); }
}
