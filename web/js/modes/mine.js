// La mine : un seul filon pour tous. Chaque grappin se balance, un toucher le lance, et ce qu'il remonte peut être volé en route.
import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease, sac } from '../core/util.js';
import { Scene, rgb, tint, tilt } from '../core/gl.js';
import { PAL, fine } from './arena.js';
import { l as L, p as P } from '../core/art.js';
import { Show, programme, full, chief } from './tumulte.js';

const W2 = 7, DEEP = 17, OUT = 14, HOME = 18, FAR = 20, TOP = 1.05, SWING = 1.22, COUNT = n => n > 4 ? 24 : 20, FAST = 1.6, BIG = 5;
/** Quatre mines : ce qu'on y trouve, et la couleur de la terre. */
const MINES = [{ name: 'La mine d\'or', c: '#D08A5A', b: .05, s: .07, d: [0, .14], k: .2, t: .06, n: 1 }, { name: 'La mine aux diamants', c: '#8F86C9', b: .04, s: .05, d: [.1, .24], k: .3, t: .05, n: 1 }, { name: 'La mine de poudre', c: '#C9705F', b: .18, s: .06, d: [0, .16], k: .12, t: .04, n: 1 }, { name: 'La mine aux taupes', c: '#6FA3B5', b: .04, s: .06, d: [0, .1], k: .15, t: .22, n: 4 }], RICH = { b: .04, s: .12, d: [.3, .1], k: .05, t: 0, n: 0 };
const EVENTS = { pepite: ['Pépite géante', 3, 18], train: ['Le petit train', 1, 14], treuil: ['Treuils turbo', 5, 12], tremble: ['La terre tremble', 7, 7] }, minerOf = seed => sac(seed, MINES, 1, 76)[0];
/** Ce qu'on trouve : rayon, valeur, poids. */
const KIND = { p: { r: .4, v: 1, w: .25 }, m: { r: .62, v: 3, w: .95 }, g: { r: 1, v: 7, w: 2.5 }, d: { r: .4, v: 6, w: .05 }, c: { r: .78, v: 1, w: 2.9 }, b: { r: .5, v: 0, w: 0 }, s: { r: .52, v: 0, w: .5 }, t: { r: .56, v: 5, w: .2 }, h: { r: 1.9, v: 0, w: 2 }, w: { r: .72, v: 5, w: .5 } };
const spot = (o, t) => o.k === 'w' ? [o.d * ((((t - o.t) * 2.7 - o.ph) % 25 + 25) % 25 - 12.5), o.y] : o.k === 't' ? [Math.sin(t * .55 + o.ph) * (W2 - 1), o.y] : [o.x, o.y];
const seatX = (i, n) => n < 2 ? 0 : lerp(-W2 + 1.1, W2 - 1.1, i / (n - 1)) * (n < 4 ? .72 : 1);
/** L'angle du grappin au repos, d'un côté puis de l'autre. */
const sway = (h, t) => SWING * Math.sin((t - h.t) * 2.3 + (h.ph ?? 0));
const tipOf = (x, a, l) => [x + Math.sin(a) * l, TOP - Math.cos(a) * l], len = (h, t) => h.st === 'out' ? Math.min(FAR, .7 + (t - h.t) * OUT * (h.q ?? 1)) : h.st === 'back' ? Math.max(.7, h.l - (t - h.t) * h.v) : .7;
/** Une trouvaille de plus, là où il y a la place. Le plus beau est au fond. */
const fresh = (r, i, l, M, first) => { for (let n = 0; ; n++) { const y = -1.8 - Math.pow(r(), .85) * (DEEP - 2.5), f = -y / DEEP; let u = r(); const hit = p => (u -= p) < 0, k = first ? 't' : hit(M.b) ? 'b' : hit(M.s) ? 's' : hit(M.d[0] + f * M.d[1]) ? 'd' : hit(M.k) ? 'c' : hit(M.t) && f > .2 && l.filter(o => o.k === 't').length < M.n ? 't' : r() < .3 + f * .25 ? 'g' : r() < .5 ? 'm' : 'p', K = KIND[k], x = (r() * 2 - 1) * (W2 - K.r - .1); if (n < 60 && l.some(o => Math.hypot(o.x - x, o.y - y) < KIND[o.k].r + K.r + .35 || (o.k === 'w' || o.k === 't' && 'gct'.includes(k) || k === 't' && 'gc'.includes(o.k)) && Math.abs(o.y - y) < KIND[o.k].r + K.r + .1)) continue; return { i, k, x: +x.toFixed(2), y: +y.toFixed(2), ph: +(r() * 6).toFixed(2), v: k === 's' ? 2 + r.int(8) : K.v }; } };
const field = (seed, n) => { const r = rng(mix(seed, 9500)), l = [], M = minerOf(seed); for (let i = 0; i < COUNT(n); i++) l.push(fresh(r, i, l, M, i < M.n - 1)); return l; };
const slow = o => o ? 12.5 / (1 + KIND[o.k].w) : HOME;

const server = s => {
  const n = s.ids.length, M = minerOf(s.seed), it = new Map(field(s.seed, n).map(o => [o.i, o])), hook = Object.fromEntries(s.ids.map((id, i) => [id, { st: 'swing', t: 0, ph: i * 1.3, x: seatX(i, n) }])), r = rng(mix(s.seed, 9501)), plan = programme(s.seed, EVENTS, s.secs), dbl = full({ fast: 1 }, s.secs), st = {}; let next = COUNT(n), now = null;
  const free = () => [...it.values()].filter(o => o.by === undefined), grow = () => s.after(1 + r() * 1.6, () => { const o = fresh(r, next++, [...it.values()], M); it.set(o.i, o); s.all({ n: o }); }), king = () => chief(s.ids, s.score ?? {}, 10);
  /** Un treuil plus vif pour tous pendant le moment, et toujours un peu pour le dernier. */
  const gear = id => { const v = s.ids.map(i => s.score?.[i] ?? 0), low = s.t() > 12 && n > 1 && (s.score?.[id] ?? 0) === Math.min(...v) && Math.max(...v) > (s.score?.[id] ?? 0) + 5; return (now === 'treuil' ? FAST : 1) * (low ? 1.25 : 1); };
  const pull = (id, t, l, o) => { const h = hook[id]; Object.assign(h, { st: 'back', t, l, v: slow(o) * (h.q ?? 1), o: o ?? null }); if (o) o.by = id; };
  const clear = f => { const l = free().filter(f); for (const o of l) { it.delete(o.i); if (!o.x2) grow(); } return l.map(o => o.i); }, add = (l, z) => { for (const o of l) it.set(o.i, o); s.all({ m: l, z }); };
  const START = {
    pepite() { const x = +((r() * 2 - 1) * 3.4).toFixed(2), y = +(-7.5 - r() * 3).toFixed(2), z = clear(o => { const [X, Y] = spot(o, s.t()); return o.k === 't' ? Math.abs(Y - y) < 2.5 : Math.hypot(X - x, Y - y) < 1.95 + KIND[o.k].r; }); add([{ i: next++, k: 'h', x, y, ph: 1, v: 0, hp: BIG, x2: 1 }], z); },
    train() { const y = +(-4.2 - r() * 4).toFixed(2), d = r() < .5 ? 1 : -1, t = +s.t().toFixed(2), z = clear(o => Math.abs(o.y - y) < .9 + KIND[o.k].r); add(Array.from({ length: 5 }, (_, j) => ({ i: next++, k: 'w', x: 0, y, d, t, ph: +(j * 1.75).toFixed(2), v: j ? 5 : 10, x2: 1 })), z); },
    tremble() { const old = free().filter(o => !o.x2), l = [...it.values()].filter(o => !old.includes(o)), out = []; for (const o of old) it.delete(o.i); for (let j = 0; j < old.length; j++) { const o = fresh(r, next++, l, RICH); l.push(o); out.push(o); } add(out, old.map(o => o.i)); },
  };
  return {
    on(id, d) {
      const h = hook[id], t = s.t(); if (!h || !s.alive().includes(id)) return;
      // Lâcher sa prise en route : elle reste là, pour soi ou pour les autres
      if (d.r) { const l = len(h, t), o = h.o; if (h.st !== 'back' || !o || l < 1.6 || o.k === 't' || o.k === 'w') return; const [x, y] = tipOf(h.x, h.a, l); if (y > -1.4) return; o.by = undefined; o.x = +clamp(x, -W2 + .5, W2 - .5).toFixed(2); o.y = +y.toFixed(2); h.o = null; pull(id, t, l); s.all({ r: id, i: o.i, x: o.x, y: o.y, t: +t.toFixed(3) }); return; }
      if (d.a === undefined || h.st !== 'swing') return; Object.assign(h, { st: 'out', t: +clamp(d.t, t - .35, t).toFixed(3), a: clamp(+d.a || 0, -SWING, SWING), was: .7, q: gear(id) }); s.all({ o: id, a: h.a, t: h.t, q: h.q });
    },
    tick(t) {
      for (const [i, e] of plan.entries()) { if (t > e[1] && !st[i]) { st[i] = 1; now = e[0]; s.all({ en: [i, 1] }); START[now]?.(); } if (st[i] === 1 && t > e[2]) { st[i] = 2; if (now === e[0]) now = null; s.all({ en: [i, 0] }); if (e[0] === 'train') s.all({ m: [], z: clear(o => o.k === 'w') }); } }
      for (const id of s.alive()) {
        const h = hook[id], l = len(h, t);
        if (h.st === 'out') for (let u = h.was; ; u += .2) {
          u = Math.min(u, l); const [x, y] = tipOf(h.x, h.a, u), at = +(h.t + (u - .7) / OUT / h.q).toFixed(3); let done = false;
          for (const o of free()) {
            const [X, Y] = spot(o, at), K = KIND[o.k]; if (Math.hypot(X - x, Y - y) > K.r + .3) continue; done = true;
            if (o.k === 'b') {
              // De proche en proche, et ce que les autres remontent tout près retombe
              const gone = new Set([o]), xs = []; for (const e of gone) { if (e.k !== 'b') continue; const [a, b] = spot(e, at); xs.push([+a.toFixed(2), +b.toFixed(2)]); for (const c of free()) { if (c.k === 'h') continue; const [p, q] = spot(c, at); if (Math.hypot(p - a, q - b) < 3) gone.add(c); } }
              for (const e of gone) { it.delete(e.i); if (!e.x2) grow(); } pull(id, at, u); const f = s.alive().filter(i => { const e = hook[i]; if (i === id || e.st !== 'back' || !e.o) return false; const [p, q] = tipOf(e.x, e.a, len(e, at)); return xs.some(([a, b]) => Math.hypot(p - a, q - b) < 2.6); });
              for (const i of f) { const e = hook[i], L = len(e, at); it.delete(e.o.i); if (!e.o.x2) grow(); pull(i, at, L); } s.all({ b: id, xs, l: +u.toFixed(2), t: at, gone: [...gone].map(e => e.i), f });
            } else if (o.k === 'h') { o.hp--; const c = { i: next++, k: o.hp ? 'g' : 'd', x: +x.toFixed(2), y: +y.toFixed(2), ph: 1, v: o.hp ? 6 : 15, x2: 1 }; it.set(c.i, c); if (!o.hp) it.delete(o.i); s.all({ m: [c], z: o.hp ? [] : [o.i], hp: [o.i, o.hp] }); pull(id, at, u, c); s.all({ g: id, i: c.i, l: +u.toFixed(2), t: at }); }
            else { pull(id, at, u, o); s.all({ g: id, i: o.i, l: +u.toFixed(2), t: at }); } break;
          }
          // Une prise qui remonte se vole au passage, le double si c'est celle du meneur
          if (!done) for (const f of s.alive()) { const e = hook[f]; if (f === id || e.st !== 'back' || !e.o) continue; const [X, Y] = tipOf(e.x, e.a, len(e, at)); if (Y > -.8 || Math.hypot(X - x, Y - y) > KIND[e.o.k].r + .34) continue; const o = e.o, x2 = f === king() && !o.up; if (x2) { o.v *= 2; o.up = 1; } pull(f, at, len(e, at)); pull(id, at, u, o); s.all({ g: id, i: o.i, l: +u.toFixed(2), t: at, f, ...x2 && { x2: 1 } }); done = true; break; }
          if (done) break; if (u >= FAR - .01 || Math.abs(x) > W2 + .3 || y < -DEEP - .3) { pull(id, at, u); s.all({ g: id, i: -1, l: +u.toFixed(2), t: at }); break; } h.was = u; if (u >= l) break;
        }
        else if (h.st === 'back' && l <= .7) { const o = h.o, v = o ? o.v * (t > dbl ? 2 : 1) : 0; Object.assign(h, { st: 'swing', t: +t.toFixed(3), o: null, ph: h.a > 0 ? 0 : Math.PI }); if (o) { it.delete(o.i); s.add(id, v); if (!o.x2) grow(); } s.all({ d: id, t: h.t, ph: h.ph, v, i: o ? o.i : -1 }); }
      }
    },
  };
};
/** Ce que tout le monde sait du filon : pour l'écran comme pour les robots. */
class View {
  constructor(seed, ids, secs) { this.it = new Map(field(seed, ids.length).map(o => [o.i, o])); this.plan = programme(seed, EVENTS, secs); this.now = null; this.hook = Object.fromEntries(ids.map((id, i) => [id, { st: 'swing', t: 0, ph: i * 1.3, x: seatX(i, ids.length), a: 0, o: null }])); }
  on(d) {
    if (d.en) { this.now = d.en[1] ? this.plan[d.en[0]][0] : null; return; } if (d.m) { for (const i of d.z) this.it.delete(i); for (const o of d.m) this.it.set(o.i, { ...o }); if (d.hp) { const o = this.it.get(d.hp[0]); if (o) o.hp = d.hp[1]; } return; }
    if (d.r !== undefined) { const h = this.hook[d.r], o = this.it.get(d.i); Object.assign(h, { l: len(h, d.t), t: d.t, v: HOME * (h.q ?? 1), o: null }); if (o) Object.assign(o, { by: undefined, x: d.x, y: d.y }); return; }
    if (d.o !== undefined) Object.assign(this.hook[d.o], { st: 'out', t: d.t, a: d.a, q: d.q, o: null }); else if (d.n) { this.it.set(d.n.i, { ...d.n, born: true }); }
    else if (d.g !== undefined) { if (d.f !== undefined) { const e = this.hook[d.f]; Object.assign(e, { l: len(e, d.t), t: d.t, v: HOME * (e.q ?? 1), o: null }); } const o = this.it.get(d.i); if (o) o.by = d.g; Object.assign(this.hook[d.g], { st: 'back', t: d.t, l: d.l, v: slow(o) * (this.hook[d.g].q ?? 1), o: o ?? null }); }
    else if (d.b !== undefined) { for (const i of d.gone) this.it.delete(i); for (const i of d.f) { const e = this.hook[i]; Object.assign(e, { l: len(e, d.t), t: d.t, v: HOME, o: null }); } Object.assign(this.hook[d.b], { st: 'back', t: d.t, l: d.l, v: HOME * (this.hook[d.b].q ?? 1), o: null }); } else if (d.d !== undefined) { this.it.delete(d.i); Object.assign(this.hook[d.d], { st: 'swing', t: d.t, ph: d.ph, o: null }); }
  }
  free() { return [...this.it.values()].filter(o => o.by === undefined); }
  /** Jusqu'où va ce grappin avant de toucher quelque chose. */
  reach(h, l) { for (let u = .9; u < l; u += .2) { const [x, y] = tipOf(h.x, h.a, u); if (this.free().some(o => { const [X, Y] = spot(o, h.t + (u - .7) / OUT / (h.q ?? 1)); return Math.hypot(X - x, Y - y) < KIND[o.k].r + .3; })) return u; if (Math.abs(x) > W2 + .3 || y < -DEEP - .3) return u; } return l; }
}
export const mine = {
  id: 'mine', name: 'La mine', cat: 'arenes', rule: 'Le grappin se balance. Touche pour le lancer, et touche encore pour lâcher ta prise.', secs: 75, wide: true, referee: true,
  how: 'Un seul filon pour tous. Plus une pépite est grosse, plus elle rapporte et plus elle est lente à remonter ; touche encore pour la lâcher en route. Les diamants sont légers mais au fond, les sacs sont des surprises, la dynamite fait tout sauter, même ce que remontent les voisins. Une prise se vole d\'un coup de grappin, et vaut double si c\'est celle du meneur. Il y a quatre mines, et deux moments annoncés par partie : une pépite géante à casser, un petit train plein d\'or, des treuils turbo, ou la terre qui tremble. Les quinze dernières secondes comptent double.',
  art: L('M12 1.500V8', 'K', 1.8) + L('M8 12.500C7 9 9.500 8 12 8S17 9 16 12.500', 'K', 2) + P('M6 19L8.500 13.500L15 13L18.500 18L15.500 22.300H8.500Z', 'Y'),
  server, client: g => new Mine(g),
  bot(b) {
    const v = new View(b.seed, b.ids, b.secs), h = v.hook[b.id]; let aim = null, wait = .8 + b.rng(), drop = 0;
    return { on(f, d) { v.on(d); if (d.d === b.id) { aim = null; wait = b.t() + lerp(.7, .12, b.level) + b.rng() * .3; } }, tick(t) {
      if (h.st === 'back' && h.o?.k === 'c' && !drop) { drop = 1; if (h.l > 5 && b.rng() < b.level * .8) drop = t + .35 + b.rng() * .5; } if (h.st === 'back' && drop > 1 && t > drop) { drop = 1; b.send({ r: 1 }); return; } if (h.st !== 'swing') return; drop = 0; if (t < wait) return; const Q = v.now === 'treuil' ? OUT * FAST : OUT; if (!aim || !v.it.has(aim.i) || v.it.get(aim.i).by !== undefined || t > aim.end) { let best = 0; aim = null; for (const o of v.free()) { const [x, y] = spot(o, t), d = Math.hypot(x - h.x, y - TOP), a = Math.atan2(x - h.x, TOP - y); if (Math.abs(a) > SWING - .05 || d > FAR || o.k === 'b') continue; const w = o.k === 'h' ? 8 : o.v || 4; if (Math.abs(x) > W2 - .4 && o.k === 'w') continue; const val = (o.k === 'c' ? .4 : w) / (d / Q + d / slow(o) + 1) * (.6 + b.rng() * lerp(1.6, .5, b.level)); if (val > best) { best = val; aim = { i: o.i, end: t + 4, e: (b.rng() + b.rng() - 1) * lerp(.16, .035, b.level) }; } } if (!aim) return; }
      const o = v.it.get(aim.i); let [x, y] = spot(o, t); const d = Math.hypot(x - h.x, y - TOP); [x, y] = spot(o, t + d / Q * lerp(.4, 1, b.level)); const a = Math.atan2(x - h.x, TOP - y) + aim.e, s = sway(h, t), n = sway(h, t + .034); if ((s - a) * (n - a) <= 0 || Math.abs(s - a) < .012) { b.send({ a: +s.toFixed(3), t: +t.toFixed(3) }); wait = t + .6; }
    } };
  },
};
const GOLD = rgb('#E9B437'), ROCK = rgb('#8B94A3'), INK = rgb('#22262E'), STEEL = rgb('#C4CBD7'), WHITE = [1, 1, 1], GEM = rgb('#5FC4DB'), TNT = rgb('#C5402D'), BAG = rgb('#B98A5E');
class Mine {
  constructor(g) { this.g = g; this.v = new View(g.seed, g.ids, g.secs); this.M = minerOf(g.seed); this.demo = g.demo; this.W = { l: [], b: new Map(), t: 0 }; this.S = new Show(this, EVENTS, { fast: 1 }); this.hits = {}; this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.bits = []; this.born = new Map(); this.cheer = {}; const r = rng(mix(g.seed, 9502)); this.dirt = Array.from({ length: 40 }, () => [(r() * 2 - 1) * (W2 + 4), -1 - r() * (DEEP + 1), .3 + r() * .8, r() * 3]); }
  close() { this.sc.close(); }
  down() { const g = this.g, h = this.v.hook[g.id], t = g.t(); if (!g.live() || !h) return; if (h.st === 'back' && h.o && !this.let) { this.let = true; g.send({ r: 1 }); g.buzz('click'); return; } if (h.st !== 'swing') { g.sfx('tap', { vol: .3 }); return; } this.let = false; const a = +sway(h, t).toFixed(3); this.moved = true; Object.assign(h, { st: 'out', t, a, o: null, q: this.v.now === 'treuil' ? FAST : 1 }); g.send({ a, t: +t.toFixed(3) }); g.sfx('swish', { vol: .5, rate: 1.1 }); g.buzz('click'); }
  key(e) { if (e.key === ' ' || e.key === 'ArrowDown') this.down(); }
  bit(x, y, col, n, v, s) { for (let i = 0; i < n; i++) this.bits.push({ x, y, z: .6, vx: (Math.random() - .5) * v, vy: (Math.random() - .3) * v, vz: Math.random() * v * .3, t: 0, col, s: s * (.6 + Math.random() * .7) }); if (this.bits.length > 160) this.bits.splice(0, 50); }
  on(f, d) {
    const g = this.g, v = this.v, me = g.id, o = d.i !== undefined ? v.it.get(d.i) : null, near = this.sc.vp ? (x, y) => this.sc.spot(x, y, .5) : () => ({ x: g.W / 2, y: g.H / 2 }); const old = d.z ? d.z.map(i => v.it.get(i)).filter(Boolean) : []; v.on(d); this.S.hear(d, performance.now()); if (d.n) this.born.set(d.n.i, performance.now());
    if (d.m) { for (const [i, o] of d.m.entries()) if (!d.hp) this.born.set(o.i, performance.now() + (o.k === 'w' ? 0 : i * 30)); for (const o of old.slice(0, 14)) { const [x, y] = spot(o, g.t()); this.bit(x, y, this.earth(), o.k === 'h' ? 26 : 4, 6, .3); } if (d.hp) { this.hits[d.hp[0]] = performance.now(); if (!d.hp[1]) { g.sfx('boom', { vol: .5 }); g.fx.shake(8); } } return; }
    if (d.r !== undefined) { this.bit(d.x, d.y, this.earth(), 5, 4, .2); if (d.r === me) g.sfx('drop', { vol: .5 }); return; }
    if (d.g !== undefined && o) { const h = v.hook[d.g], [x, y] = tipOf(h.x, h.a, d.l), p = near(x, y); this.bit(x, y, o.k === 'c' ? ROCK : o.k === 'd' ? GEM : GOLD, d.g === me ? 8 : 4, 5, .18); if (d.g === me) { g.sfx(o.k === 'c' ? 'hit' : 'pick', { vol: .7, rate: o.k === 'g' ? .7 : o.k === 'm' ? .9 : 1.2 }); g.buzz(o.k === 'g' || o.k === 'c' ? 'heavy' : 'click'); if (d.f !== undefined) { g.sfx('steal'); g.fx.text(p.x, p.y, d.x2 ? 'Volé au meneur, double' : 'Volé', { size: 26, color: g.color(me) }); } } else if (d.f === me) { g.sfx('lose', { vol: .6 }); g.buzz('fall'); g.fx.text(p.x, p.y, `${g.name(d.g)} te le vole`, { size: 21, color: g.color(d.g) }); g.fx.shake(8); } }
    else if (d.g === me) g.sfx('pass', { vol: .3 }); else if (d.b !== undefined) { for (const [x, y] of d.xs) { this.bit(x, y, TNT, 12, 11, .35); this.bit(x, y, GOLD, 10, 9, .25); const p = near(x, y); g.fx.ring(p.x, p.y, 130, 7); } if (d.f.includes(me)) { const h = v.hook[me], [x, y] = tipOf(h.x, h.a, h.l), p = near(x, y); g.fx.text(p.x, p.y, 'Tout a sauté', { size: 21, color: g.color(d.b) }); g.buzz('fall'); } g.sfx('boom', { vol: d.b === me ? .9 : .5 }); g.fx.shake(d.b === me ? 14 : 7); if (d.b === me) g.buzz('fall'); }
    else if (d.d !== undefined && d.v) { this.cheer[d.d] = performance.now(); const h = v.hook[d.d], p = near(h.x, TOP + 1.4); if (d.d === me) { g.gain(d.v, p.x, p.y, { size: 24 + Math.min(18, d.v * 2) }); g.note(Math.min(15, 2 + d.v), { vol: .8 }); g.sfx(d.v > 5 ? 'win' : 'place', { vol: .4 }); g.buzz(d.v > 2 ? 'heavy' : 'click'); } else if (d.v > 4) g.fx.text(p.x, p.y, `+${d.v}`, { size: 17, color: g.color(d.d) }); }
  }
  earth() { return T.dark ? tint(rgb(this.M.c), -.4) : rgb(this.M.c); }
  moment(k, on) { if (k === 'tremble' && on) { this.g.fx.shake(20); this.g.sfx('crash', { vol: .6 }); this.g.buzz('fall'); } if (k === 'train' && on) this.g.sfx('cloche4', { vol: .5 }); }
  /** Une trouvaille, posée autour de (x, y). */
  thing(o, x, y, k, t, z = 0) {
    const sc = this.sc, D = T.dark, r = KIND[o.k].r * k, f = c => D ? tint(c, -.06) : c; if (r <= .02) return;
    if (o.k === 'd') { const s = 1 + Math.sin(t * 4 + o.ph) * .04; sc.put('cone', x, y - r * .05, z, r * 2.1 * s, r * .8, r * 1.5, tint(GEM, .3), { b: .03, pat: 5, yaw: t }); sc.put('cone', x, y, z, r * 2.1 * s, r * 1.5, r * 1.5, GEM, { b: .03, pat: 5, q: tilt(0, 1, Math.PI) }); }
    else if (o.k === 'h') { const q = clamp(1 - (performance.now() - (this.hits[o.i] ?? -1e6)) / 260, 0, 1), R = r * (.62 + .38 * (o.hp ?? BIG) / BIG) * (1 + q * .12); sc.put('box', x, y - R * .75, z - .2, R * 1.6, R * 1.5, R * .9, q > .5 ? tint(GOLD, .5) : f(GOLD), { b: .3 * R, yaw: .3 }); for (let i = 0; i < 7; i++) { const a = i * 2.4 + 1, u = R * (.42 + (i % 3) * .12); sc.put('box', x + Math.cos(a) * u, y - R * .4 + Math.sin(a) * u * .85, z + .1, R * .75, R * .7, R * .7, f(tint(GOLD, i % 2 ? .18 : -.1)), { b: .16 * R, yaw: a }); } sc.put('cone', x + R * .2, y - R * .1, z + R * .45, R * .4, R * .4, R * .3, GEM, { b: .02, pat: 5 }); }
    else if (o.k === 'w') { const lead = !o.ph && o.v > 5, d = o.d ?? 1; for (const a of [-.42, .42]) sc.put('cyl', x + a * k, y - .5 * k, z + .42, .4 * k, .16, .4 * k, INK, { b: .03, q: tilt(1, 0, Math.PI / 2) }); if (lead) { sc.put('box', x, y - .4 * k, z, 1.4 * k, .62 * k, .8, PAL[1], { b: .1 }); sc.put('box', x - d * .36 * k, y + .15 * k, z, .62 * k, .66 * k, .8, tint(PAL[1], -.15), { b: .08 }); sc.put('cyl', x + d * .42 * k, y + .2 * k, z, .26 * k, .5 * k, .26 * k, INK, { b: .03 }); sc.put('ball', x + d * .72 * k, y - .22 * k, z + .1, .24 * k, .24 * k, .24 * k, GOLD, { b: 0, pat: 5 }); } else { sc.put('box', x, y - .4 * k, z, 1.3 * k, .62 * k, .8, D ? tint(BAG, -.3) : tint(BAG, -.1), { b: .08 }); for (const a of [-.36, 0, .36]) sc.put('ball', x + a * k, y + .02 * k, z + .05, .52 * k, .5 * k, .5 * k, f(tint(GOLD, a ? 0 : .15)), { b: 0 }); } }
    else if (o.k === 'c') { sc.put('box', x, y - r * .8, z, r * 1.8, r * 1.5, r * 1.3, f(ROCK), { b: .28 * k, yaw: o.ph }); sc.put('box', x + r * .34, y - r * .7, z + r * .3, r * 1.1, r, r, f(tint(ROCK, -.12)), { b: .2 * k, yaw: o.ph + 1 }); }
    else if (o.k === 'b') { for (const [a, b] of [[-.3, 0], [.3, 0], [0, .1]]) sc.put('cyl', x + a * k, y - r * .9, z + b + (a ? 0 : .2), .36 * k, 1 * k, .36 * k, TNT, { b: .04 }); sc.put('box', x, y - .12 * k, z + .06, 1.02 * k, .2 * k, .66 * k, INK, { b: .04 }); sc.put('box', x + .1 * k, y + r * .95, z, .07 * k, .34 * k, .07 * k, INK, { b: .02, q: tilt(0, 1, -.4) }); if (t % .5 < .3) sc.put('ball', x + .25 * k, y + r * 1.5, z, .2 * k, .2 * k, .2 * k, GOLD, { b: 0, pat: 5 }); }
    else if (o.k === 's') { sc.put('ball', x, y - r, z, r * 2, r * 1.75, r * 1.6, f(BAG), { b: 0 }); sc.put('cyl', x, y + r * .55, z, r * .8, r * .5, r * .8, f(tint(BAG, -.2)), { b: .06 }); sc.put('box', x, y - r * .45, z + r * .78, r * .3, r * .75, r * .1, WHITE, { b: .03 }); }
    else if (o.k === 't') { const d = Math.cos(t * .55 + o.ph) > 0 ? 1 : -1; sc.put('ball', x, y - r * .9, z, r * 2.3, r * 1.7, r * 1.7, f(tint(ROCK, -.4)), { b: 0 }); sc.put('ball', x + d * r * 1.05, y - r * .35, z, r * .5, r * .5, r * .5, PAL[4], { b: 0 }); sc.put('ball', x + d * r * .55, y + r * .15, z + r * .6, r * .28, r * .3, r * .2, WHITE, { b: 0 }); sc.put('ball', x + d * r * .62, y + r * .2, z + r * .72, r * .14, r * .16, r * .12, INK, { b: 0 }); sc.put('cone', x - d * r * .1, y + r * .72, z, r * .75, r * .75, r * .6, GEM, { b: .02, pat: 5 }); }
    else { const n = o.k === 'g' ? 5 : o.k === 'm' ? 3 : 1; sc.put('box', x, y - r * .78, z, r * 1.6, r * 1.45, r * 1.3, f(GOLD), { b: .3 * r, yaw: o.ph }); for (let i = 0; i < n; i++) { const a = o.ph + i * 2.4, u = r * .5; sc.put('box', x + Math.cos(a) * u, y - r * .5 + Math.sin(a) * u * .8, z + r * .25, r * .85, r * .8, r * .8, f(tint(GOLD, i % 2 ? .16 : -.1)), { b: .22 * r, yaw: a }); } }
  }
  draw(c, dt, t) {
    const g = this.g, v = this.v, sc = this.sc, { W, H } = g, D = T.dark, A = g.area, n = performance.now(); if (!g.demo) fine.feel(dt);
    const pad = g.demo ? 0 : g.land ? 54 : 44, F = .5, hw = Math.tan(F / 2) * 2, tall = DEEP + 4.6, d = Math.max((W2 * 2 + .7) / (hw * W / H), tall * H / ((A.h - pad) * hw)), ppu = H / (hw * d); sc.view(0, -(DEEP - 3.4) / 2 + (A.y + pad + (A.h - pad) / 2 - H / 2) / ppu, 0, d, .06, W, H, F); sc.far = 200; sc.span = 13; sc.at = [0, -DEEP / 2, 0]; sc.clear();
    // La terre, en couches, et les joueurs dessus
    const earth = rgb(this.M.c), k = i => D ? tint(earth, -.5 - i * .07) : tint(earth, .5 - i * .085), wide = W2 * 2 + 40; for (let i = 0; i < 5; i++) sc.put('box', 0, -(i + 1) * 3.6, -2.2, wide, 3.62, 2, k(i), { b: 0, pat: 4 }); sc.put('box', 0, -18 - 14, -2.2, wide, 14, 2, k(5), { b: 0, pat: 4 }); sc.put('box', 0, -.02, -1.2, wide, .3, 4.6, D ? tint(PAL[3], -.45) : tint(PAL[3], .25), { b: .08 });
    for (const [x, y, s, a] of this.dirt) sc.put('box', x, y, -1.2, s * 1.6, s * .55, .14, D ? tint(earth, -.42) : tint(earth, .62), { b: .1, yaw: a * .1, pat: 4 });
    const rail = [...v.it.values()].find(o => o.k === 'w'); if (rail) { sc.put('box', 0, rail.y - .86, -.9, wide, .12, .3, D ? STEEL : INK, { b: .02 }); sc.put('box', 0, rail.y - .76, -1.16, wide, 1.75, .1, D ? tint(earth, -.76) : tint(earth, -.16), { b: 0, pat: 4 }); }
    for (const o of v.it.values()) { if (o.by !== undefined) continue; if (o.k === 'w') { const [x, y] = spot(o, Math.max(0, t)); if (Math.abs(x) < 11) this.thing(o, x, y, 1, t); continue; } const b = this.born.get(o.i), u = b ? ease.back(clamp((n - b) / 420, 0, 1)) : 1, [x, y] = spot(o, Math.max(0, t)), r = KIND[o.k].r + .3; sc.put('ball', x, y - r * u, -1.15, r * 2 * u, r * 2 * u, .2, D ? tint(earth, -.74) : tint(earth, -.12), { b: 0, pat: 4 }); this.thing(o, x, y, u, Math.max(0, t), o.k === 't' ? .4 : 0); }
    const tags = []; g.ids.forEach(id => {
      const h = v.hook[id], col = PAL[SLOT[id]], T0 = Math.max(0, t), a = h.st === 'swing' ? sway(h, T0) : h.a; let l = len(h, T0); if (h.st === 'out') l = v.reach(h, l); const [x, y] = tipOf(h.x, a, l), up = clamp((n - (this.cheer[id] ?? -1e6)) / 380, 0, 1), hop = Math.sin(up * Math.PI) * .5, pull = h.st === 'back' && h.o ? Math.sin(T0 * 16) * .05 * KIND[h.o.k].w : 0;
      for (const s of [-.62, .62]) sc.put('box', h.x + s, .28, 0, .16, .9, .5, INK, { b: .04 }); sc.put('box', h.x, 1.1, 0, 1.5, .2, .9, rgb('#B98A5E'), { b: .05 }); sc.put('cyl', h.x, TOP - .12, .5, .42, .24, .42, STEEL, { b: .05, q: tilt(1, 0, Math.PI / 2) });
      const Y = 1.3 + hop; sc.put('box', h.x + pull, Y, -.05, .98, .96, .84, col, { b: .17 }); for (const s of [-.19, .19]) { sc.put('ball', h.x + s + pull, Y + .42, .37, .27, .32, .12, WHITE, { b: 0 }); sc.put('ball', h.x + s + pull + Math.sin(a) * .06, Y + .44 - .04 * Math.cos(a), .43, .13, .16, .1, INK, { b: 0 }); }
      const dx = x - h.x, dy = y - TOP, q = tilt(0, 1, a); sc.put('box', x, y, .5, .09, Math.hypot(dx, dy), .09, (h.q ?? 1) > 1.1 && h.st !== 'swing' ? PAL[7] : D ? STEEL : INK, { b: .02, q }); const open = h.o ? .75 : .42; for (const s of [-1, 1]) { const e = tilt(0, 1, a + Math.PI - s * open), ux = -Math.sin(a + Math.PI - s * open), uy = Math.cos(a + Math.PI - s * open); sc.put('box', x, y, .5, .15, .5, .24, STEEL, { b: .05, q: e }); sc.put('box', x + ux * .46, y + uy * .46, .5, .14, .36, .22, STEEL, { b: .05, q: tilt(0, 1, a + Math.PI + s * .35) }); } sc.put('ball', x, y - .14, .5, .28, .28, .28, col, { b: 0 });
      if (h.o) { const r = KIND[h.o.k].r * .85; this.thing(h.o, x + Math.sin(a) * r, y - Math.cos(a) * r, 1, T0, .45); } tags.push([id, h.x, Y + 1.35]);
    });
    this.bits = this.bits.filter(b => (b.t += dt) < .8); for (const b of this.bits) { b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const s = b.s * (1 - (b.t / .8) ** 3); sc.put('box', b.x, b.y, b.z, s, s, s, b.col, { b: .03, yaw: b.t * 9 }); }
    if (!sc.render(c, g.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (g.demo) return;
    const y = A.y - (g.land ? 8 : 12), f = g.land ? 10 : 16, gr = c.createLinearGradient(0, y, 0, y + f); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, W + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, W + 40, f);
    const each = (seatX(1, g.ids.length) - seatX(0, g.ids.length) || 9) * ppu; const top = chief(g.ids, g.scores ?? {}, 10); for (const [id, x, h] of tags) { const q = sc.spot(x, h, 0); if (id === top) { const Y = q.y - 13; c.fillStyle = COL[3]; c.beginPath(); c.moveTo(q.x - 8, Y + 4); c.lineTo(q.x - 9, Y - 6); c.lineTo(q.x - 4, Y - 1); c.lineTo(q.x, Y - 8); c.lineTo(q.x + 4, Y - 1); c.lineTo(q.x + 9, Y - 6); c.lineTo(q.x + 8, Y + 4); c.fill(); } text(c, id === g.id ? 'Toi' : g.name(id), q.x, q.y, 12.5, g.color(id), { w: 700, max: each - 4 }); }
    this.S.top(c, t); if (t < 4 && !(this.moved && t > 3)) text(c, this.M.name, W / 2, A.y + 22, 20, T.ink, { w: 800 }); const mine = v.hook[g.id];
    const say = !g.plays ? null : t < 6 && !this.moved ? 'Touche pour lancer' : mine?.st === 'back' && mine.o?.k === 'c' && len(mine, t) > 3 && !this.let ? 'Touche pour lâcher' : null; if (say) { const y = A.y + A.h - 26; c.lineJoin = 'round'; c.strokeStyle = T.bg; c.lineWidth = 6; c.font = '700 18px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(say, W / 2, y); text(c, say, W / 2, y, 18, T.ink, { w: 700 }); }
  }
}
/** Vignette : un vrai filon, joué par deux robots. */
const film = () => { let v = null, was = 1e9, bots, sv, clock = 0; return [8, (c, t) => {
  if (t < was) { v?.close(); const none = () => { }, ids = [0, 1], jobs = []; clock = 0; const seed = 12, all = d => { for (const b of bots) b.on(-1, d); v.on(-1, d); }; v = new Mine({ id: 9, ids, others: [], outs: [], scores: {}, seed, plays: false, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => clock, live: () => true, name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, score: none, out: none, fx: new Proxy({}, { get: () => none }) });
    const s = { seed, ids, t: () => clock, alive: () => ids, all, add: none, after: (d, f) => jobs.push([clock + d, f]) }; s.jobs = jobs; sv = server(s); sv.jobs = jobs; bots = ids.map(id => mine.bot({ id, ids, seed, level: .9, rng: rng(id + 3), t: () => clock, send: d => sv.on(id, d) })); }
  was = t; while (clock < t) { clock += .033; for (const j of [...sv.jobs]) if (clock >= j[0]) { sv.jobs.splice(sv.jobs.indexOf(j), 1); j[1](); } for (const b of bots) b.tick(clock); sv.tick(clock); } v.q = c.getTransform().a; v.draw(c, .033, clock);
}]; };
mine.demo = film();
