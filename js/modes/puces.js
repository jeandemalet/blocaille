// Les puces : un plateau de cases numérotées, et des cartes pour sauter. Il faut calculer le saut qui tombe pile, sur un trésor ou sur la tête d'un autre.
import { T, COL, SLOT, onColor, block, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, o as O, p as P } from '../core/art.js';
import { box, dot, line, eyes, k01 } from '../core/mini.js';
import { Theatre } from './theatre.js';

const SECS = 80, C = 10, HAND = 5, LAST = 15, FLAT = 1.3, PRE = 3.2, SAFE = 1.4, CARD = [5, 7], SHOW = { peigne: ['Un coup de peigne', 1, 2.2], pluie: ['Pluie de pièces', 3], moins: ['Que des moins', 7, 9], etoile: ['L\'étoile vaut le triple', 3, 9] };
/** Cinq rangées à deux ou trois, six au-delà. Après la dernière case, on repart à la première. */
const size = n => C * (n > 3 ? 6 : 5), wrap = (v, N) => ((v % N) + N) % N, signed = v => (v < 0 ? '\u2212' : '+') + Math.abs(v);
/** Les bonds d'un saut : d'abord les dizaines, une rangée à la fois, puis les unités. */
const path = (a, v, N) => { const l = [a], d = Math.sign(v); let r = Math.abs(v); while (r) { const k = r >= 10 ? 10 : 1; l.push(wrap(l.at(-1) + d * k, N)); r -= k; } return l; };
const airtime = v => .3 + .045 * (Math.floor(Math.abs(v) / 10) + Math.abs(v) % 10);
/** Une carte neuve : ni en double dans la main, ni une main sans plus ou sans moins. */
const card = (r, hand, minus) => { const up = hand.some(v => v > 0), dn = hand.some(v => v < 0), full = hand.length >= HAND - 1; let v = 1; for (let i = 0; i < 24; i++) { const u = r(), k = u < .74 ? 1 + r.int(9) : u < .9 ? 10 + r.int(5) : [15, 20, 25][r.int(3)], s = minus ? -1 : full && !up ? 1 : full && !dn ? -1 : r() < .6 ? 1 : -1; v = k * s; if (!hand.includes(v)) break; } return v; };
const theatre = seed => new Theatre(seed, SHOW, { first: 15, gap: 14, n: 4, until: SECS - 8, salt: 7911 });
/** Les deux rangées que le peigne va ratisser la k-ième fois. */
const rows = (seed, k, N) => rng(mix(seed, 9300 + k)).shuffle(Array.from({ length: N / C }, (_, i) => i)).slice(0, 2);
const start = (seed, ids, N) => { const l = rng(mix(seed, 9200)).shuffle(Array.from({ length: N }, (_, i) => i)); return Object.fromEntries(ids.map((id, i) => [id, l[i]])); };
const starry = t => 4 + 2 * Math.min(3, t / 20 | 0);

export const puces = {
  id: 'puces', name: 'Les puces', cat: 'calcul', secs: SECS, referee: true, trio: true, wide: true,
  rule: 'Touche une carte : tu sautes d\'autant de cases. Tombe pile sur les trésors, ou sur la tête des autres.',
  how: 'Tu es sur une case numérotée. Un +7 t\'avance de sept, un −3 te recule de trois, et chaque carte jouée est remplacée. Après la dernière case, on repart à un. Une pièce vaut deux points, l\'étoile de plus en plus. Tomber sur un joueur l\'aplatit : quatre points pour toi, deux de moins pour lui, et trois de mieux si c\'est le premier. Quand le peigne arrive, quitte les rangées rayées. Les quinze dernières secondes comptent double.',
  art: Q(2, 14.500, 5.500, 'G') + Q(9.200, 14.500, 5.500, 'G') + Q(16.500, 14.500, 5.500, 'Y') + L('M4.800 11.500Q6 5 12 4.500Q18 4.800 19.200 9', 'K', 1.800) + Q(1.800, 7.500, 6, 'R', 1.500) + O(3.700, 9.800, .9, 'W') + O(6, 9.800, .9, 'W') + L('M17 7.200L19.300 9.800L21.200 7', 'K', 1.800),
  demo: [4.4, (c, t) => {
    const q = 18, X = 5, Y = 33, at = i => [X + (i % 5 + .5) * q, Y + (i / 5 | 0) * 25]; for (let i = 0; i < 10; i++) { const [x, y] = at(i), n = 21 + i; box(c, x - q / 2 + 1, y, q - 2, 23, 3, T.cell); text(c, String(n), x, y + 6, 7.5, T.sub, { w: 700 }); }
    const u = k01(t, 1, 1.9) * 7, i = Math.min(6, Math.floor(u)), f = u - i, a = at(1 + i), b = at(Math.min(8, 2 + i)), done = t > 1.9; if (!done) { const [x, y] = at(8); block(c, x - 5.5, y + 10.500, 11, 1); eyes(c, x, y + 15, 2, -.3, -.4); } else { const [x, y] = at(8), k = 1 - k01(t, 3.6, 4); if (k > 0) { c.globalAlpha = k; box(c, x - 9, y + 20, 18, 3.500, 1.500, COL[1]); c.globalAlpha = 1; } }
    const x = u >= 7 ? at(8)[0] : lerp(a[0], b[0], f), y = (u >= 7 ? at(8)[1] : lerp(a[1], b[1], f)) - (u > 0 && u < 7 ? Math.sin(f * Math.PI) * 9 : 0); block(c, x - 6, y + (done ? 5.5 : 9), 12, 2); eyes(c, x, y + (done ? 10 : 14), 2.1, .3, 0, done && t < 2.3); if (t > 2 && t < 3.2) text(c, '22 + 7 = 29', 50, 18, 13, T.ink, { w: 800 });
    [[-3, 20], [7, 50], [12, 80]].forEach(([v, x]) => { const p = v === 7 && t > .75 && t < 1.05 ? .88 : 1; box(c, x - 12 * p, 87 - 8 * p, 24 * p, 17 * p, 4, COL[CARD[v < 0 ? 1 : 0]]); text(c, signed(v), x, 88, 10 * p, '#fff', { w: 800 }); }); if (t > .5 && t < 1.2) { c.globalAlpha = .4; dot(c, 53, 92, 7, T.ink); c.globalAlpha = 1; }
  }],
  server(s) {
    const n = s.ids.length, N = size(n), r = s.rng, th = theatre(s.seed), pos = start(s.seed, s.ids, N), P = {}, items = new Map(); let comb = 0, more = 2;
    for (const id of s.ids) P[id] = { h: [], fly: null, out: 0, safe: 0 };
    const free = () => { const u = new Set([...items.keys(), ...s.ids.map(i => P[i].fly?.to ?? pos[i])]), l = []; for (let i = 0; i < N; i++) if (!u.has(i)) l.push(i); return l.length ? r.pick(l) : -1; };
    const drop = (k, m = 1) => { const a = []; for (let i = 0; i < m; i++) { const p = free(); if (p < 0) break; items.set(p, k); a.push([p, k]); } if (a.length) s.all({ a }); };
    const deal = (id, slot) => { const p = P[id], m = th.has('moins'), rest = p.h.filter((_, i) => i !== slot); p.h[slot] = card(r, rest, m); }, twice = t => t > SECS - LAST ? 2 : 1, first = () => { const l = s.alive(), m = Math.max(0, ...l.map(i => s.score[i])); return m > 0 ? l.filter(i => s.score[i] === m) : []; };
    /** Aplati : il perd un peu, et repart d'une case tirée au sort. */
    const squash = (id, t, lose) => { const p = P[id], v = Math.min(s.score[id], lose); if (v) s.add(id, -v); p.fly = null; p.out = t + FLAT; p.safe = t + FLAT + SAFE; const to = free(); if (to >= 0) pos[id] = to; return [pos[id], v]; };
    const land = (id, t) => {
      const p = P[id], to = p.fly.to; p.fly = null; pos[id] = to; const d = { l: id, n: to }, o = s.alive().find(i => i !== id && !P[i].fly && pos[i] === to && P[i].out <= t && P[i].safe <= t); let v = 0;
      const k = items.get(to); if (k) { items.delete(to); v += k > 1 ? starry(t) * (th.has('etoile') ? 3 : 1) : 2; d.k = k; if (k > 1) more = Math.min(more, t + .8); } if (o !== undefined) { v += 4 + (first().includes(o) ? 3 : 0); d.x = [o, ...squash(o, t, 2 * twice(t))]; } if (v) { d.g = v * twice(t); s.add(id, d.g); } s.all(d);
    };
    return {
      init() { for (const id of s.ids) { for (let i = 0; i < HAND; i++) P[id].h.push(card(r, P[id].h, false)); s.to(id, { h: P[id].h }); } drop(1, 5 + n); drop(2); },
      on(id, { c }) {
        const p = P[id], t = s.t(); if (!p || t < 0 || p.fly || p.out > t || !Number.isInteger(c) || c < 0 || c >= HAND) return; const v = p.h[c], to = wrap(pos[id] + v, N); p.fly = { to, at: t + airtime(v) }; p.safe = 0; s.all({ j: id, f: pos[id], v }); deal(id, c); s.to(id, { h: p.h, c });
      },
      tick(t) {
        for (const id of s.alive()) if (P[id].fly && t >= P[id].fly.at) land(id, t);
        const e = th.tick(t); if (e === 'pluie') drop(1, 8); if (e === 'moins') for (const id of s.ids) { P[id].h = []; for (let i = 0; i < HAND; i++) P[id].h.push(card(r, P[id].h, true)); s.to(id, { h: P[id].h }); }
        if (e === 'peigne') { const R = rows(s.seed, th.i - 1, N), z = []; for (const id of s.alive()) if (!P[id].fly && P[id].out <= t && R.includes(pos[id] / C | 0)) { const from = pos[id]; z.push([id, from, ...squash(id, t, 3)]); } s.all({ z, r: R }); }
        if (t > more) { more = t + 1; const c = [...items.values()]; if (!c.includes(2)) drop(2); if (c.filter(k => k < 2).length < 5 + n) drop(1); }
      },
    };
  },
  client: g => new Fleas(g),
  bot(b) {
    const N = size(b.ids.length), pos = start(b.seed, b.ids, N), items = new Map(), th = theatre(b.seed), Lv = b.level, busy = {}; let h = [], at = 1.2 + b.rng() * 1.5, out = 0;
    const slow = () => lerp(3.3, 1.75, Lv) * (.7 + b.rng() * .6);
    return {
      on(_, d) {
        if (d.h) h = d.h; if (d.a) for (const [p, k] of d.a) items.set(p, k); if (d.j !== undefined) { busy[d.j] = true; pos[d.j] = wrap(d.f + d.v, N); }
        if (d.l !== undefined) { busy[d.l] = false; pos[d.l] = d.n; if (d.k) items.delete(d.n); if (d.x) { pos[d.x[0]] = d.x[1]; if (d.x[0] === b.id) out = b.t() + FLAT; } if (d.l === b.id) at = b.t() + slow(); } if (d.z) for (const [id, , to] of d.z) { pos[id] = to; if (id === b.id) out = b.t() + FLAT; }
      },
      tick(t) {
        const e = th.l[th.i], fear = e?.k === 'peigne' && e.at - t < 3 && Lv > .3 ? rows(b.seed, th.i, N) : []; th.tick(t); if (t < at || t < out || !h.length || !b.live() || busy[b.id]) return; const me = pos[b.id], foe = new Set(b.foes().filter(i => !busy[i]).map(i => pos[i])), worth = p => (items.get(p) === 2 ? starry(t) + 1 : items.get(p) ? 2 : 0) + (foe.has(p) ? 4 : 0) - (fear.includes(p / C | 0) ? 5 : 0); let c = 0, top = -1e9;
        h.forEach((v, i) => { const p = wrap(me + v, N); let q = worth(p) * 2 + b.rng() * lerp(5, 1.4, Lv); if (Lv > .5) q += Math.max(...h.filter((_, j) => j !== i).map(w => worth(wrap(p + w, N)))) * lerp(.4, 1.1, Lv); if (q > top) { top = q; c = i; } });
        if (b.rng() < lerp(.45, 0, Math.min(1, Lv * 1.15))) c = b.rng.int(h.length); at = t + 1.6; b.send({ c });
      },
    };
  },
};

const star = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.lineJoin = 'round'; c.fill(); };
const crown = (c, x, y, a) => { c.fillStyle = COL[3]; c.beginPath(); for (const [u, v] of [[-1, 0], [-1.1, -.9], [-.45, -.4], [0, -1], [.45, -.4], [1.1, -.9], [1, 0]]) c.lineTo(x + u * a, y + v * a); c.fill(); };
/** La puce : son bloc, deux pattes pliées ou tendues, des yeux vers là où elle va. */
const flea = (c, x, y, s, slot, up, look, shut) => { const l = s * (.18 + up * .3); for (const d of [-1, 1]) line(c, T.ink, s * .11, [x + d * s * .3, y - s * .1], [x + d * s * (.62 - up * .2), y + l * .1], [x + d * s * .42, y + l]); block(c, x - s / 2, y - s, s, slot); eyes(c, x, y - s * .56, s * .17, look, up ? -.4 : .2, shut); };

class Fleas {
  constructor(g) { this.g = g; this.N = size(g.ids.length); this.th = theatre(g.seed); this.items = new Map(); this.h = []; this.fresh = Array(HAND).fill(-9); this.jumped = 0; this.sum = null; const p = start(g.seed, g.ids, this.N); this.F = Object.fromEntries(g.ids.map(i => [i, { n: p[i], hop: null, flat: -9, back: -9 }])); }
  layout() {
    const A = this.g.area, R = this.N / C, lie = A.w > A.h, kh = this.kh = clamp(A.h * .14, 52, 84), top = lie ? 34 : 40, eq = this.eq = lie ? 34 : 54, cw = this.cw = Math.min((A.w - 12) / C, 62), ch = this.ch = Math.min(cw * 1.85, (A.h - kh - top - eq - 14) / R), used = top + ch * R + eq + kh; this.X = A.x + (A.w - cw * C) / 2; this.top = A.y + Math.max(0, (A.h - used) * .3); this.Y = this.top + top; this.eY = this.Y + ch * R + eq / 2 + 2; const w = Math.min(A.w - 12, 520), k = this.k = (w - (HAND - 1) * 8) / HAND; this.kX = A.x + (A.w - w) / 2; this.kY = Math.min(A.y + A.h - kh - 4, this.Y + ch * R + eq + Math.max(0, (A.h - used) * .35));
  }
  /** Lu par le contrôle de coupure : le terrain doit être le même partout. */
  get food() { return this.items; } get cells() { return this.g.ids.map(i => this.F[i].n); }
  mid(n) { return { x: this.X + (n % C + .5) * this.cw, y: this.Y + ((n / C | 0) + .5) * this.ch }; }
  /** Où est une puce à l'instant t, et la hauteur de son bond. */
  where(id, t) {
    const f = this.F[id], q = this.ch; if (!f.hop) { const p = this.mid(f.n); return { x: p.x, y: p.y, z: 0, a: 1, d: 0 }; } const { l, at, v } = f.hop, m = l.length - 1, u = clamp((t - at) / airtime(v), 0, 1) * m, i = Math.min(m - 1, Math.floor(u)), k = u - i, a = this.mid(l[i]), b = this.mid(l[i + 1]), far = Math.abs(a.y - b.y) > q * 1.5, big = Math.abs(l[i + 1] - l[i]) > 1;
    return { x: far ? k < .5 ? a.x : b.x : lerp(a.x, b.x, k), y: far ? k < .5 ? a.y : b.y : lerp(a.y, b.y, k), z: Math.sin(k * Math.PI) * q * (big ? .75 : .5), a: far ? Math.abs(1 - 2 * k) : 1, d: Math.sign(v), i };
  }
  on(_, d) {
    const g = this.g, t = g.t(), me = g.id, q = this.cw;
    if (d.h) { const all = d.c === undefined; d.h.forEach((v, i) => { if (all || i === d.c) this.fresh[i] = t + (all ? i * .05 : .12); }); this.h = d.h; this.wait = 0; if (all && t > 1) { g.sfx('swish'); g.buzz('click'); } }
    if (d.a) for (const [p, k] of d.a) this.items.set(p, { k, at: t });
    if (d.j !== undefined) { this.F[d.j].hop = { l: path(d.f, d.v, this.N), at: t, v: d.v }; this.F[d.j].n = d.f; g.sfx('swish', { vol: d.j === me ? .5 : .12, rate: 1.4 }); if (d.j === me) { this.jumped++; this.sum = { a: d.f + 1, v: d.v, at: t }; this.tock = 0; } }
    if (d.l !== undefined) {
      const f = this.F[d.l], mine = d.l === me; f.hop = null; f.n = d.n; f.down = t; const p = this.mid(d.n); if (mine) g.buzz('tick'); if (d.k) { this.items.delete(d.n); g.fx.burst(p.x, p.y, 3, d.k > 1 ? 22 : 8, d.k > 1 ? 340 : 200, q * .2); if (mine) d.k > 1 ? chord(5, 5, .8) : g.sfx('pick'); else g.sfx('pick', { vol: .2 }); }
      if (d.x) { const [o, to, v] = d.x, e = this.F[o]; e.flat = t; e.at = d.n; e.back = t + FLAT; e.hop = null; e.n = to; g.fx.burst(p.x, p.y, SLOT[o], 16, 300, q * .2); g.fx.ring(p.x, p.y, q * 1.6, SLOT[d.l]); g.sfx('hit', { vol: mine || o === me ? 1 : .4 }); if (o === me) { g.buzz('fall'); g.fx.shake(10); this.sum = null; if (v) g.gain(-v, p.x, p.y + q, { color: COL[1] }); g.fx.text(g.W / 2, this.eY, `${g.name(d.l)} t'aplatit`, { size: 22, dur: 1.2, color: g.color(d.l) }); } if (mine) { g.buzz('heavy'); g.fx.shake(6); } }
      if (d.g) g.fx.text(p.x, p.y - q * .5, '+' + d.g, { size: mine ? 24 + Math.min(14, d.g) : 16, color: mine ? undefined : g.color(d.l) });
    }
    if (d.z) { this.sweep = { r: d.r, at: t }; g.sfx('slice'); g.sfx('swish', { rate: .7 }); for (const [id, from, to, v] of d.z) { const e = this.F[id], p = this.mid(from); e.flat = t; e.at = from; e.back = t + FLAT; e.n = to; e.hop = null; g.fx.burst(p.x, p.y, SLOT[id], 14, 300, q * .2); if (id === me) { g.buzz('fall'); g.fx.shake(10); this.sum = null; if (v) g.gain(-v, p.x, p.y, { color: COL[1] }); } } }
  }
  at(p) { const i = Math.floor((p.x - this.kX) / (this.k + 8)); return p.y > this.kY - 14 && i >= 0 && i < HAND ? i : -1; }
  down(p) { const i = this.at(p); if (i >= 0) this.play(i); } key(e) { if (e.key >= '1' && e.key <= '5') this.play(+e.key - 1); }
  play(i) { const g = this.g, t = g.t(), f = this.F[g.id]; if (!g.live() || !this.h.length) return; if (f.hop || t < f.back || this.wait && t < this.wait) { g.sfx('tap', { vol: .25, rate: .8 }); return; } this.wait = t + .8; this.hit = { i, at: t }; g.buzz('click'); g.sfx('tap', { rate: 1.2 }); g.send({ c: i }); }
  draw(c, dt, t) {
    const { g, N, cw, ch } = this, R = N / C, lone = this.F[g.id], next = this.th.l[this.th.i], fear = next?.k === 'peigne' && next.at - t < PRE && next.at > t ? rows(g.seed, this.th.i, N) : [], blink = Math.sin(t * 9) > 0; this.th.tick(t); g.side = t > SECS - LAST ? 'Compte double' : ''; if (this.pilot && g.live()) this.robot(t);
    // Le plateau : le numéro en haut de la case, ce qu'elle porte dessous
    box(c, this.X - 5, this.Y - 5, cw * C + 10, ch * R + 10, 12, T.panel); const home = g.plays && !lone.hop && t > lone.back ? lone.n : -1, z = clamp(ch * .27, 10, 15);
    for (let i = 0; i < N; i++) { const x = this.X + i % C * cw, y = this.Y + (i / C | 0) * ch, hot = fear.includes(i / C | 0); box(c, x + 1.5, y + 1.5, cw - 3, ch - 3, 6, hot && blink ? COL[1] : i === home ? T.ink : T.cell); text(c, String(i + 1), x + cw / 2, y + z * .78 + 2, z, hot && blink ? '#fff' : i === home ? T.bg : T.sub, { w: 700 }); }
    for (const [p, e] of this.items) { const m = this.mid(p), k = ease.back(clamp((t - e.at) / .25, 0, 1)), y = m.y + ch * .16; if (e.k > 1) { const big = this.th.has('etoile') ? 1.25 : 1; star(c, m.x, y, Math.min(cw * .46, ch * .32) * k * big * (1 + Math.sin(t * 5) * .06), COL[3]); text(c, String(starry(t) * (big > 1 ? 3 : 1)), m.x, y + 1.5, Math.min(cw * .36, 13) * k, '#16181D', { w: 800 }); } else { const r = Math.min(cw * .26, ch * .19) * k; dot(c, m.x, y, r, COL[3]); dot(c, m.x, y, r * .55, '#F5D98A'); } }
    // Les puces : la mienne par-dessus, cerclée
    const s = Math.min(cw * .62, ch * .48), top = Math.max(0, ...g.ids.map(i => g.scores[i] ?? 0)), order = [...g.ids].sort((a, b) => (a === g.id) - (b === g.id));
    for (const id of order) {
      const f = this.F[id]; if (g.outs.includes(id)) continue; if (t < f.back) { const m = this.mid(f.at), k = clamp((f.back - t) * 4, 0, 1); c.globalAlpha = k; box(c, m.x - s * .75, m.y + ch * .3, s * 1.5, s * .3, 3, COL[SLOT[id]]); eyes(c, m.x, m.y + ch * .3, s * .14, 0, 0, true); c.globalAlpha = 1; continue; }
      const p = this.where(id, t), born = clamp((t - f.back) / .25, 0, 1), y = p.y + ch * .36, land = clamp((t - (f.down ?? -9)) / .16, 0, 1), k = ease.back(born); c.globalAlpha = p.a; if (p.z) { c.globalAlpha = p.a * .18; dot(c, p.x, y + 2, s * .34, T.ink); c.globalAlpha = p.a; } if (id === g.id) { const r = s * .5 + 4; c.strokeStyle = T.ink; c.lineWidth = 2.5; rrect(c, p.x - r, y - p.z - s * .5 - r, r * 2, r * 2, 6); if (p.z) c.stroke(); } c.save(); c.translate(p.x, y - p.z); c.scale(k * (1 + (1 - land) * .22), k * (1 - (1 - land) * .22)); flea(c, 0, 0, s, SLOT[id], p.z ? 1 : 0, p.d); c.restore(); if (g.scores[id] === top && top > 0) crown(c, p.x + s * .5, y - p.z - s * .84, s * .3); c.globalAlpha = 1;
      if (id === g.id && p.i !== undefined && p.i !== this.tock) { this.tock = p.i; g.note(Math.min(15, p.i), { vol: .35 }); }
    }
    // Le peigne passe
    if (this.sweep && t < this.sweep.at + .55) { const u = ease.io((t - this.sweep.at) / .55), x = this.X + u * cw * C; for (const r of this.sweep.r) { const y = this.Y + r * ch; box(c, x - 13, y - 5, 12, ch + 10, 5, T.ink); for (let i = 0; i < 7; i++) box(c, x - 3, y - 2 + i * (ch + 2) / 7, 16, 3.5, 1.5, T.ink); } }
    this.th.draw(c, g, t, this.top);
    // Mon calcul, en grand
    const S = this.sum, e = this.eY, big = this.eq > 40 ? 27 : 21; if (g.plays) { if (S && t < S.at + 2.2) { const done = !lone.hop, all = S.a + S.v, over = all > N || all < 1, r = wrap(all - 1, N) + 1; text(c, `${S.a} ${S.v < 0 ? '\u2212' : '+'} ${Math.abs(S.v)}${done ? ' = ' + (over ? `${String(all).replace('-', '\u2212')}, donc ${r}` : r) : ''}`, g.W / 2, e, big, T.ink, { w: 800, max: g.W - 24 }); } else if (t < lone.back) text(c, 'Aplati', g.W / 2, e, big, COL[1], { w: 800 }); else if (!this.jumped && t > 0) text(c, 'Touche une carte pour sauter', g.W / 2, e, Math.min(big, 19), T.ink, { w: 700, max: g.W - 20 }); else text(c, `Tu es sur ${lone.n + 1}`, g.W / 2, e, big, T.ink, { w: 800 }); }
    // La main
    if (g.plays) for (let i = 0; i < HAND; i++) { const v = this.h[i], x = this.kX + i * (this.k + 8), born = clamp((t - this.fresh[i]) / .2, 0, 1), hit = this.hit?.i === i && t < this.hit.at + .12 ? .9 : 1, k = ease.back(born) * hit, off = lone.hop || t < lone.back; box(c, x, this.kY, this.k, this.kh, 14, T.cell); if (!v || k <= 0) continue; c.save(); c.translate(x + this.k / 2, this.kY + this.kh / 2); c.scale(k, k); if (off) c.globalAlpha = .55; box(c, -this.k / 2, -this.kh / 2, this.k, this.kh, 14, COL[CARD[v < 0 ? 1 : 0]]); text(c, signed(v), 0, 2, Math.min(this.k * .42, this.kh * .46), '#fff', { w: 800 }); c.restore(); c.globalAlpha = 1; }
    if (g.live() && !this.jumped && this.h.length) { const u = (t * .9) % 1, x = this.kX + this.k * 1.5 + 8, y = this.kY + this.kh * .7; c.globalAlpha = .45 * (1 - u * .6); dot(c, x, y + (1 - Math.min(1, u * 3)) * 12, 15, T.ink); c.globalAlpha = 1; }
  }
  /** Pour les photos : la meilleure carte, à un rythme humain. */
  robot(t) { const f = this.F[this.g.id]; if (t < (this.next ?? 1.5) || f.hop || t < f.back) return; this.next = t + 1.5; const w = this.h.map(v => { const p = wrap(f.n + v, this.N); return (this.items.get(p)?.k ?? 0) * 2 + (this.g.foes().some(i => this.F[i].n === p) ? 3 : 0); }); this.play(w.indexOf(Math.max(...w))); }
}
