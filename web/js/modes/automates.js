// Les automates : des jouets mécaniques marchent tous selon le même programme, et chacun de vous est caché dans l'un d'eux.
// Pour rester invisible, il faut appliquer la règle de tête, au bon pas. Pour marquer, il faut la trahir et aller chercher les écrous.
import { T, COL, SLOT, block, rrect, text, shade } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L, o as O, p as P } from '../core/art.js';
import { box, dot, line, eyes, k01 } from '../core/mini.js';

const W = 8, H = 11, SECS = 90, ACT = 30, PAUSE = 2.8, BEAT = [.62, .56, .5], LOAD = 2.6, GONE = 2.4, LAST = 15, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], ADD = { d: 1, g: 3, u: 2 }, SAY = { d: 'à droite', g: 'à gauche', u: 'demi-tour' };
const crew = n => n < 4 ? 14 : n < 6 ? 16 : 18, ahead = (c, d) => { const x = c % W + DX[d], y = (c / W | 0) + DY[d]; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
/** L'atelier de la partie : des caisses, puis trois programmes, chacun avec ses carreaux bleus. */
const plan = seed => {
  const r = rng(mix(seed, 9700)), wall = new Set(); for (let i = 0; i < 200 && wall.size < 7; i++) { const c = (1 + r.int(H - 2)) * W + 1 + r.int(W - 2), l = r() < .4 ? [c, c + (r() < .5 ? 1 : W)] : [c]; if (l.some(e => wall.has(e) || e % W === W - 1 || e >= (H - 1) * W || e % W === 0)) continue; for (const e of l) wall.add(e); let bad = false; for (let k = 0; k < W * H && !bad; k++) if (!wall.has(k)) { let n = 0; for (let d = 0; d < 4; d++) { const a = ahead(k, d); if (a >= 0 && !wall.has(a)) n++; } bad = n < 2; } if (bad) for (const e of l) wall.delete(e); }
  const w = r.shuffle(['d', 'g', 'u']), free = Array.from({ length: W * H }, (_, i) => i).filter(i => !wall.has(i)); const acts = w.map((m, i) => { const l = r.shuffle([...free]), tile = i ? r.pick(['d', 'g', 'u'].filter(e => e !== m)) : null; return { m, tile, on: new Set(tile ? l.slice(0, 11) : []) }; }); return { wall, acts, free };
};
const act = t => clamp(Math.floor(t / ACT), 0, 2);
/** Un pas de tout l'atelier. order(i) donne la direction voulue par une personne ; slip(i) une panne de jouet. */
const step = (toys, S, a, order, slip) => {
  const { m, tile, on } = S.acts[a], busy = new Set(toys.map(e => e.c)), left = new Set(), go = (e, c) => { busy.delete(e.c); busy.add(c); e.c = c; e.on = true; e.go = true; }, open = c => c >= 0 && !S.wall.has(c) && !busy.has(c);
  toys.forEach((e, i) => { e.go = false; const o = order?.(i); e.man = o !== undefined; const g = e.man ? 0 : slip?.(i) ?? 0; if (e.man) { if (o !== null) e.d = o; } else if (g === 1) e.d = (e.d + 1 + (i & 1) * 2) % 4; else if (e.on && on.has(e.c)) e.d = (e.d + ADD[tile]) % 4; e.on = false; if (g !== 2) left.add(e); });
  for (let k = 0, more = true; more && k < toys.length; k++) { more = false; for (const e of left) { const c = ahead(e.c, e.d); if (open(c)) { go(e, c); left.delete(e); more = true; } } }
  for (const e of left) if (!e.man) for (let k = 0; k < 3; k++) { e.d = (e.d + (k && m === 'u' ? 1 : ADD[m])) % 4; const c = ahead(e.c, e.d); if (open(c)) { go(e, c); break; } }
};
const born = (seed, n, S) => { const r = rng(mix(seed, 9750)), l = r.shuffle([...S.free]); return Array.from({ length: crew(n) }, (_, i) => ({ c: l[i], d: r.int(4), on: false })); };
const read = (toys, m) => toys.forEach((e, i) => { const c = m[i] >> 2, d = m[i] & 3; e.go = c !== e.c; e.on = e.go; e.c = c; e.d = d; });

export const automates = {
  id: 'automates', name: 'Les automates', cat: 'nous', secs: SECS, referee: true, trio: true, wide: true, min: 2,
  rule: 'Tu es caché dans un jouet. Marche comme une machine, vole les écrous, et touche le jouet qui se trompe.',
  how: 'Tous les jouets suivent le même programme, écrit en haut : par exemple, tourner à droite devant un mur ou un autre jouet. Toi, tu dois le faire toi-même : glisse le doigt pendant ton pas vers le mur, ni avant, ni après. Aller chercher un écrou t\'oblige souvent à tricher. Un écrou vaut un point, un ressort doré trois. Touche un jouet louche : si c\'est un joueur, tu gagnes cinq points et il en perd deux. Sinon tu en perds un, et ton propre jouet sursaute. Les jouets ont aussi des ratés, mais rarement. Le programme change deux fois, et les quinze dernières secondes comptent double.',
  art: P('M6 7.500Q6 5 8.500 5H15.500Q18 5 18 7.500V17Q18 19.500 15.500 19.500H8.500Q6 19.500 6 17Z', 'G') + O(9.500, 9.500, 2, 'W') + O(14.500, 9.500, 2, 'W') + O(9.700, 9.200, .9, 'K') + O(14.700, 9.200, .9, 'K') + L('M9 15H15', 'K', 1.800) + L('M12 19.500V21.500M9 22H15', 'Y', 2.200) + L('M3.500 11V15M20.500 11V15', 'K', 2) + Q(10, 1, 4, 'R', 1),
  demo: [5.2, (c, t) => {
    const q = 19, X = 2.5, Y = 2.5, B = .55; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) box(c, X + x * q + .8, Y + y * q + .8, q - 1.6, q - 1.6, 3, T.cell); const run = (l, m) => { const u = Math.min(l.length - 1.001, t / B), i = Math.floor(u), a = l[i], b = l[i + 1], f = Math.min(1, (u - i) * 1.15), d = (Math.atan2(b[1] - a[1], b[0] - a[0]) || 0) + Math.PI / 2; toy(c, X + (lerp(a[0], b[0], f) + .5) * q, Y + (lerp(a[1], b[1], f) + .5) * q, q, d, m, t, 1); return [X + (lerp(a[0], b[0], f) + .5) * q, Y + (lerp(a[1], b[1], f) + .5) * q]; };
    nut(c, X + 2.5 * q, Y + 2.5 * q, q * .22, t < B * 4.2 ? 1 : 0); run([[0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3]], 0); run([[4, 4], [3, 4], [2, 4], [1, 4], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0]], 1); const p = run([[3, 0], [3, 1], [3, 2], [3, 2.01], [2, 2], [1, 2], [1, 2.01], [1, 2.02], [1, 2.03], [1, 2.04], [1, 2.05]], 2);
    if (t > 2.6 && t < 3.3) { const k = 1 - k01(t, 2.6, 2.9) * .4; c.globalAlpha = .35; dot(c, p[0] + 3, p[1] + 3, 11 * k, T.ink); c.globalAlpha = 1; } if (t > 3.1) { const u = ease.back(k01(t, 3.1, 3.4)), s = 15 * u; block(c, p[0] - s / 2, p[1] - s / 2 - 13 * u, s, 1); eyes(c, p[0], p[1] - 13 * u, 2.6 * u, 0, 1); for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 13 + 9 * k01(t, 3.1, 3.6); if (t < 3.6) dot(c, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 2, COL[1]); } }
  }],
  server(s) {
    const n = s.ids.length, S = plan(s.seed), r = s.rng, toys = born(s.seed, n, S), me = {}, ord = {}, gate = {}, back = {}, nuts = new Map(); let a = 0, next = .9, more = 0, gold = 9;
    const who = i => s.ids.find(id => me[id] === i), twice = t => t > SECS - LAST ? 2 : 1, hide = id => { const l = toys.map((_, i) => i).filter(i => who(i) === undefined); me[id] = r.pick(l); ord[id] = null; s.to(id, { me: me[id] }); };
    const seed = (k, m) => { const l = [], busy = new Set([...toys.map(e => e.c), ...nuts.keys()]), f = r.shuffle(S.free.filter(c => !busy.has(c))); for (let i = 0; i < m && f.length; i++) { const c = f.pop(); nuts.set(c, k); l.push([c, k]); } if (l.length) s.all({ e: l }); };
    return {
      init() { const l = r.shuffle(toys.map((_, i) => i)); s.ids.forEach((id, i) => { me[id] = l[i]; ord[id] = null; s.to(id, { me: l[i] }); }); seed(1, 4 + n); },
      on(id, d) {
        const t = s.t(); if (t < 0) return; if (d.o !== undefined && [0, 1, 2, 3].includes(d.o) && me[id] >= 0) { ord[id] = d.o; return; }
        if (Number.isInteger(d.a) && toys[d.a] && d.a !== me[id] && t > (gate[id] ?? 0) && me[id] >= 0) {
          gate[id] = t + LOAD - .15; const o = who(d.a); if (o !== undefined) { const v = 5 * twice(t), m = Math.min(s.score[o], 2 * twice(t)); s.add(id, v); if (m) s.add(o, -m); me[o] = -1; back[o] = t + GONE; s.all({ x: [id, d.a, o, v, m] }); } else { if (s.score[id] > 0) s.add(id, -1); s.all({ x: [id, d.a, -1], h: me[id] }); }
        }
      },
      lost(id) { me[id] = -1; delete back[id]; },
      tick(t) {
        const k = act(t); if (k !== a) { a = k; next = k * ACT + PAUSE; s.all({ pg: a }); }
        for (const id of s.alive()) if (back[id] && t > back[id]) { delete back[id]; hide(id); }
        while (t >= next) {
          next += BEAT[a]; const hand = {}; for (const id of s.alive()) if (me[id] >= 0) { hand[me[id]] = ord[id]; ord[id] = null; } step(toys, S, a, i => hand[i], () => { const u = r(); return u < .011 ? 1 : u < .024 ? 2 : 0; }); s.all({ m: toys.map(e => e.c * 4 + e.d) });
          for (const id of s.alive()) { const e = toys[me[id]], v = e && nuts.get(e.c); if (v) { nuts.delete(e.c); s.add(id, v * twice(t)); s.all({ g: e.c }); s.to(id, { v: v * twice(t), c: e.c }); } }
        }
        if (t > more) { more = t + .8; const l = [...nuts.values()]; if (l.filter(v => v === 1).length < 4 + n) seed(1, 1); if (t > gold) { gold = t + 11; if (l.filter(v => v > 1).length < 2) seed(3, 1); } }
      },
      bell() { s.all({ fin: toys.map((_, i) => who(i) ?? -1) }); },
    };
  },
  client: g => new Toys(g),
  bot(b) {
    const S = plan(b.seed), toys = born(b.seed, b.ids.length, S), nuts = new Map(), Lv = b.level, sus = toys.map(() => 0), see = lerp(.05, .34, Lv), need = lerp(1.7, 1.45, Lv); let me = -1, gate = 5 + b.rng() * 4, a = 0, still = 0, lure = 0;
    return {
      on(_, d) {
        if (d.me !== undefined) { me = d.me; still = 2; } if (d.e) for (const [c, k] of d.e) nuts.set(c, k); if (d.pg !== undefined) { a = d.pg; still = Lv < .4 ? 2 : 0; }
        if (d.x) { sus[d.x[1]] = 0; if (d.x[2] === b.id) me = -1; } if (d.h !== undefined && d.h !== me && b.rng() < see * 1.6) sus[d.h] += 1.6; if (d.g !== undefined) { nuts.delete(d.g); const i = toys.findIndex(e => e.c === d.g); if (i >= 0 && i !== me && b.rng() < see) sus[i] += 1.3; }
        if (d.m) {
          const guess = toys.map(e => ({ ...e })); step(guess, S, a); read(toys, d.m); toys.forEach((e, i) => { sus[i] *= .975; if (i !== me && (e.d !== guess[i].d || e.c !== guess[i].c) && b.rng() < see) sus[i] += 1; }); const M = toys[me]; if (!M || !b.live()) return; const t = b.t();
          const plan = toys.map(e => ({ ...e })); step(plan, S, a); let o = plan[me].d; if (still-- > 0) return; if (b.rng() < lerp(.14, .012, Lv)) return;
          if (lure-- <= 0) for (const k of [1, 3, 2]) { const D = (M.d + k) % 4; let c = M.c, v = 0; for (let i = 1; i < 6 && !v; i++) { c = ahead(c, D); if (c < 0 || S.wall.has(c)) break; if (nuts.has(c)) v = nuts.get(c) / i; } if (v && b.rng() < v * lerp(.35, .62, Lv)) { o = D; lure = 3; break; } }
          if (o !== M.d) b.send({ o });
          let w = -1; sus.forEach((v, i) => { if (i !== me && v > need && (w < 0 || v > sus[w])) w = i; }); if (w < 0 && t > gate + lerp(16, 9, Lv) && b.rng() < .1) w = b.rng.pick(toys.map((_, i) => i).filter(i => i !== me)); if (w >= 0 && t > gate) { gate = t + LOAD + lerp(6, 2, Lv) * b.rng(); sus[w] = 0; b.send({ a: w }); }
        }
      },
      tick() { },
    };
  },
};

const BODY = ['#B07B4E', '#7E8896', '#5E7F8C'];
/** Un jouet vu d'en haut, tourné de a : deux pieds, des yeux devant, une clé qui tourne derrière. */
function toy(c, x, y, q, a, m, t, walk) {
  const s = q * .6, f = walk ? Math.sin(t * 13) * q * .07 : 0, col = BODY[m % 3]; c.save(); c.translate(x, y); c.rotate(a); for (const d of [-1, 1]) box(c, d * s * .36 - s * .14, -s * .3 + d * f, s * .28, s * .74, s * .12, T.dark ? '#0B0D10' : '#16181D');
  const k = Math.cos(t * 5); line(c, COL[3], s * .1, [0, s * .4], [0, s * .74]); for (const d of [-1, 1]) dot(c, d * k * s * .2, s * .76, s * .15, COL[3]); box(c, -s * .5, -s * .46, s, s * .92, s * .26, shade(col, -.2)); box(c, -s * .42, -s * .4, s * .84, s * .72, s * .2, col); for (const d of [-1, 1]) { dot(c, d * s * .21, -s * .22, s * .17, '#fff'); dot(c, d * s * .21, -s * .27, s * .085, '#16181D'); } for (const d of [-1, 0, 1]) box(c, d * s * .17 - s * .045, s * .08, s * .09, s * .16, 1, shade(col, -.35)); c.restore();
}
/** Un écrou, ou le ressort doré qui en vaut trois. */
function nut(c, x, y, r, k, gold) { if (k <= 0) return; if (gold) { c.strokeStyle = COL[3]; c.lineWidth = r * .42; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + (i % 2 ? 1 : -1) * r * .85 * k, y + (i / 2.5 - 1) * r * k); c.stroke(); return; } c.fillStyle = T.dark ? '#B9C0CB' : '#5C6470'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } c.fill(); dot(c, x, y, r * .42 * k, T.cell); }
/** La flèche d'une règle, dans un carré de côté s : tout droit, puis d. */
function bend(c, x, y, s, d, col) { c.save(); c.translate(x, y); if (d === 'g') c.scale(-1, 1); const w = s * .15; if (d === 'u') { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s * .24, s * .38); c.lineTo(-s * .24, -s * .1); c.arc(0, -s * .1, s * .24, Math.PI, 0); c.lineTo(s * .24, s * .3); c.stroke(); line(c, col, w, [s * .04, s * .14], [s * .24, s * .36], [s * .44, s * .14]); } else { line(c, col, w, [-s * .28, s * .38], [-s * .28, -s * .16], [s * .3, -s * .16]); line(c, col, w, [s * .1, -s * .38], [s * .34, -s * .16], [s * .1, s * .06]); } c.restore(); }

class Toys {
  constructor(g) { this.g = g; this.S = plan(g.seed); this.toys = born(g.seed, g.ids.length, this.S).map((e, i) => ({ ...e, p: e.c, a: e.d, b: e.d, m: i % 3 })); this.a = 0; this.me = -1; this.nuts = new Map(); this.at = -9; this.load = 0; this.turns = 0; this.pops = []; this.shut = -9; this.sw = new Swipe(d => this.order(d), 16); }
  layout() { const A = this.g.area, lie = this.lie = A.w > A.h, cols = lie ? H : W, rows = lie ? W : H, q = this.q = Math.min((A.w - 10) / cols, (A.h - (lie ? 40 : 92)) / rows, 66), used = q * rows + (lie ? 40 : 92); this.X = A.x + (A.w - q * cols) / 2; this.Y = A.y + (lie ? 38 : 48) + Math.max(0, A.h - used) * .3; this.bw = q * cols; this.bh = q * rows; }
  /** Lu par le contrôle de coupure : le terrain doit être le même partout. */
  get food() { return this.nuts; } get cells() { return this.toys.map(e => e.c * 4 + ((e.b % 4) + 4) % 4); }
  /** Le centre d'une case. Couché, l'atelier est tourné d'un quart : la droite reste la droite. */
  mid(c) { const x = c % W, y = c / W | 0, q = this.q; return this.lie ? { x: this.X + (y + .5) * q, y: this.Y + (W - 1 - x + .5) * q } : { x: this.X + (x + .5) * q, y: this.Y + (y + .5) * q }; }
  where(e, t) { const k = clamp((t - this.at) / (BEAT[this.a] * .94), 0, 1), a = this.mid(e.p), b = this.mid(e.c); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; }
  down(p) { this.sw.down(p); this.tap = { ...p, t: this.g.t() }; } move(p) { this.sw.move(p); if (this.tap && Math.hypot(p.x - this.tap.x, p.y - this.tap.y) > 14) this.tap = null; }
  up(p) { this.sw.up(); if (this.tap && this.g.t() - this.tap.t < .45) this.point(p); this.tap = null; } cancel() { this.sw.up(); this.tap = null; } key(e) { this.sw.key(e); }
  /** Ma prochaine direction : elle se prend au pas suivant. */
  order(s) { const g = this.g; if (!g.live() || this.me < 0) return; const d = this.lie ? (s + 1) % 4 : s; this.want = d; this.turns++; g.send({ o: d }); g.buzz('tick'); g.sfx('tick', { vol: .4 }); }
  point(p) { const g = this.g, t = g.t(); if (!g.live() || this.me < 0) return; let i = -1, m = this.q * .85; this.toys.forEach((e, k) => { if (k === this.me) return; const w = this.where(e, t), d = Math.hypot(w.x - p.x, w.y - p.y); if (d < m) { m = d; i = k; } }); if (i < 0) return; if (t < this.load) { g.sfx('tap', { vol: .3, rate: .7 }); return; } this.load = t + LOAD; g.send({ a: i }); g.buzz('click'); g.sfx('tap'); }
  on(_, d) {
    const g = this.g, t = g.t(), me = g.id;
    if (d.me !== undefined) { this.me = d.me; this.shown = t; this.want = null; if (t > 0) { g.sfx('join', { vol: .6 }); g.buzz('click'); } }
    if (d.e) for (const [c, k] of d.e) this.nuts.set(c, { k, at: t }); if (d.g !== undefined) { this.nuts.delete(d.g); g.sfx('pick', { vol: .15 }); }
    if (d.pg !== undefined) { this.a = d.pg; this.turned = t; for (const e of this.toys) { e.p = e.c; e.a = e.b; } g.sfx('zap', { vol: .6 }); g.sfx('flag', { vol: .6 }); g.buzz('heavy'); }
    if (d.m) { this.toys.forEach((e, i) => { const c = d.m[i] >> 2, D = d.m[i] & 3; e.p = e.c; e.c = c; e.a = e.b; let x = D - ((e.b % 4) + 4) % 4; if (x > 2) x -= 4; if (x < -1) x += 4; e.b += x; }); this.at = t; const M = this.toys[this.me]; if (M && this.want != null) this.want = null; g.sfx('tick', { vol: .07, rate: .7 }); }
    if (d.v) { const p = this.mid(d.c); g.gain(d.v, p.x, p.y - this.q * .5, { size: 20 + d.v * 3 }); g.sfx('pick'); g.buzz('click'); g.fx.burst(p.x, p.y, 3, 7, 200, 6); }
    if (d.x) {
      const [by, i, o, v, m] = d.x, e = this.toys[i], p = this.where(e, t); if (o < 0) { e.shake = t; if (by === me) { g.fx.text(p.x, p.y - this.q * .5, 'Un vrai jouet !', { size: 20, color: COL[1] }); g.sfx('bad'); g.buzz('twice'); } else g.sfx('tap', { vol: .3 }); }
      else { this.pops.push({ i, o, at: t }); g.fx.burst(p.x, p.y, SLOT[o], 26, 420, 9); g.fx.burst(p.x, p.y, 3, 8, 300, 7); g.fx.ring(p.x, p.y, this.q * 1.7, SLOT[o]); g.fx.text(p.x, p.y - this.q * 1.25, o === me ? 'Démasqué !' : `C'était ${g.name(o)} !`, { size: 24, dur: 1.4, color: g.color(o) }); g.sfx('pop', { rate: .7 }); g.sfx('crash', { vol: .5 }); g.fx.shake(o === me ? 14 : 7); g.buzz(o === me ? 'fall' : 'heavy'); if (by === me) { chord(5, 5, .9); g.fx.text(p.x, p.y + this.q * .3, '+' + v, { size: 32, dur: 1.2 }); } if (o === me) { this.me = -1; this.lostAt = t; if (m) g.fx.text(p.x, p.y + this.q * .4, '\u2212' + m, { size: 24, color: COL[1] }); } }
    }
    if (d.h !== undefined && this.toys[d.h]) { this.toys[d.h].hop = t; if (d.h === this.me) { g.buzz('fall'); g.sfx('hit', { vol: .5, rate: 1.4 }); } } if (d.fin) this.fin = d.fin;
  }
  draw(c, dt, t) {
    const { g, S, q, X, Y } = this, A = S.acts[this.a], act2 = this.a ? this.a * ACT + PAUSE : 0, frozen = t < act2; if (this.pilot && g.live()) this.robot(t); g.side = t > SECS - LAST ? 'Compte double' : '';
    // L'atelier
    box(c, X - 5, Y - 5, this.bw + 10, this.bh + 10, 12, T.panel); for (let i = 0; i < W * H; i++) { const p = this.mid(i); if (S.wall.has(i)) { box(c, p.x - q / 2 + 1, p.y - q / 2 + 1, q - 2, q - 2, q * .14, T.dark ? '#4A5160' : '#9AA1AE'); box(c, p.x - q * .34, p.y - q * .34, q * .68, q * .68, q * .1, T.dark ? '#5B6373' : '#B4BAC4'); } else { const b = A.on.has(i); box(c, p.x - q / 2 + 1.2, p.y - q / 2 + 1.2, q - 2.4, q - 2.4, q * .14, b ? shade(COL[5], T.dark ? -.35 : .35) : T.cell); } }
    for (const [i, e] of this.nuts) { const p = this.mid(i); nut(c, p.x, p.y, q * (e.k > 1 ? .26 : .2), ease.back(clamp((t - e.at) / .3, 0, 1)), e.k > 1); }
    // Les jouets, et moi cerclé de ma couleur, sur mon écran seulement
    const M = this.toys[this.me]; if (M && g.plays) { const p = this.where(M, t), r = q * .52, z = 1 + Math.max(0, 1 - (t - (this.shown ?? -9)) / .5) * 1.4 + (t < 4 ? Math.sin(t * 7) * .06 : 0); c.strokeStyle = COL[SLOT[g.id]]; c.lineWidth = q * .1; c.beginPath(); c.arc(p.x, p.y, r * z, 0, 7); c.stroke(); c.globalAlpha = .22; dot(c, p.x, p.y, r * z, COL[SLOT[g.id]]); c.globalAlpha = 1; if (t < this.load) { c.strokeStyle = T.ink; c.lineCap = 'round'; c.beginPath(); c.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (this.load - t) / LOAD); c.stroke(); } }
    this.toys.forEach((e, i) => { const p = this.where(e, t), k = clamp((t - this.at) / (BEAT[this.a] * .34), 0, 1), sh = t - (e.shake ?? -9), h = t - (e.hop ?? -9), z = h < .5 ? Math.sin(h / .5 * Math.PI) : 0, out = this.pops.find(o => o.i === i && t < o.at + GONE); toy(c, p.x + (sh < .4 ? Math.sin(sh * 60) * 3 : 0), p.y - z * q * .5, q * (1 + z * .25), (lerp(e.a, e.b, k) + (this.lie ? 3 : 0)) * Math.PI / 2, e.m, frozen ? 0 : t + i, !frozen && t > 0); if (out) { const u = clamp((t - out.at) / .28, 0, 1), f = 1 - clamp((t - out.at - GONE + .3) / .3, 0, 1), s = q * .62 * ease.back(u) * f, y = p.y - q * .55 * ease.back(u); block(c, p.x - s / 2, y - s / 2, s, SLOT[out.o]); eyes(c, p.x, y, s * .17, Math.sin(t * 9), .3); } });
    this.pops = this.pops.filter(o => t < o.at + GONE); if (this.fin) this.fin.forEach((id, i) => { if (id < 0) return; const p = this.where(this.toys[i], t), s = q * .66; block(c, p.x - s / 2, p.y - s / 2, s, SLOT[id]); eyes(c, p.x, p.y, s * .17, 0, .3); });
    if (M && this.want != null) { const p = this.where(M, t), s = this.lie ? (this.want + 3) % 4 : this.want, a = q * .72; c.save(); c.translate(p.x + DX[s] * a, p.y + DY[s] * a); c.rotate(s * Math.PI / 2); line(c, T.ink, q * .1, [-q * .16, q * .08], [0, -q * .1], [q * .16, q * .08]); c.restore(); }
    // Le programme, toujours sous les yeux
    const chips = [['mur', A.m]]; if (A.tile) chips.push(['bleu', A.tile]); const hw = Math.min(this.bw / 2 - 4, 210), hy = Y - 44, wide = chips.length * hw + (chips.length - 1) * 8, zoom = this.turned && t < this.turned + .5 ? 1 + Math.sin((t - this.turned) / .5 * Math.PI) * .08 : 1; chips.forEach(([k, d], i) => { const x = X + (this.bw - wide) / 2 + i * (hw + 8); c.save(); c.translate(x + hw / 2, hy + 17); c.scale(zoom, zoom); box(c, -hw / 2, -17, hw, 34, 10, T.ink); if (k === 'mur') { box(c, -hw / 2 + 9, -10, 20, 20, 4, '#9AA1AE'); box(c, -hw / 2 + 13, -6, 12, 12, 2.5, '#B4BAC4'); } else box(c, -hw / 2 + 9, -10, 20, 20, 4, COL[5]); text(c, SAY[d], -hw / 2 + 38, 1, 15, T.bg, { w: 700, al: 'left', max: hw - 72 }); bend(c, hw / 2 - 19, 0, 21, d, COL[3]); c.restore(); });
    if (this.a && t < act2 - .2) { const k = ease.back(clamp((t - this.turned) / .25, 0, 1)) * (1 - clamp((t - act2 + .5) / .25, 0, 1)); if (k > .02) { c.save(); c.translate(X + this.bw / 2, Y + this.bh / 2); c.scale(k, k); const w = Math.min(this.bw - 10, 326); box(c, -w / 2, -74, w, 148, 22, T.ink); text(c, 'Nouveau programme', 0, -46, 21, T.bg, { w: 800 }); chips.forEach(([k, d], i) => { const y = -4 + i * 42; if (k === 'mur') { box(c, -w / 2 + 20, y - 13, 26, 26, 5, '#9AA1AE'); box(c, -w / 2 + 25, y - 8, 16, 16, 3, '#B4BAC4'); } else box(c, -w / 2 + 20, y - 13, 26, 26, 5, COL[5]); text(c, k === 'mur' ? `Au mur, ${SAY[d]}` : `Carreau bleu, ${SAY[d]}`, -w / 2 + 58, y + 1, 16, T.bg, { w: 600, al: 'left', max: w - 116 }); bend(c, w / 2 - 34, y, 28, d, COL[3]); }); c.restore(); } }
    // En bas : quoi faire, puis la recharge
    const by = Y + this.bh + (this.lie ? 9 : 14); if (g.plays && !this.lie) { const k = clamp(1 - (this.load - t) / LOAD, 0, 1), s = this.me < 0 && t > 0 ? 'Tu te caches ailleurs' : !this.turns && t > -3 ? `Glisse avant le mur : ${SAY[A.m]}` : k < 1 ? '' : 'Touche un jouet louche'; box(c, X, by - 4, this.bw, 7, 3.5, T.cell); if (k > .02) box(c, X, by - 4, this.bw * k, 7, 3.5, COL[SLOT[g.id]]); if (s) text(c, s, X + this.bw / 2, by + 18, 16, this.me < 0 && t > 0 ? COL[1] : T.ink, { w: 700, max: this.bw }); }
    if (this.lie && g.live() && !this.turns) { box(c, X + this.bw / 2 - 150, Y + this.bh - 36, 300, 30, 10, T.ink); text(c, `Glisse avant le mur : ${SAY[A.m]}`, X + this.bw / 2, Y + this.bh - 20, 16, T.bg, { w: 700 }); }
  }
  /** Pour les photos : il suit le programme, avec un écart de temps en temps. */
  robot(t) { if (this.at === this.sent || this.me < 0) return; this.sent = this.at; const l = this.toys.map(e => ({ c: e.c, d: ((e.b % 4) + 4) % 4, on: e.c !== e.p })); const d0 = l[this.me].d; step(l, this.S, this.a); let d = l[this.me].d; const n = this.toys[this.me].c; for (const k of [1, 3]) { const D = (d0 + k) % 4, c = ahead(n, D); if (this.nuts.has(c)) d = D; } if (d !== d0) { this.want = d; this.turns++; this.g.send({ o: d }); } if (t > (this.jab ?? 11)) { this.jab = t + 13; const i = (this.me + 3) % this.toys.length, p = this.where(this.toys[i], t); this.point(p); } }
}
