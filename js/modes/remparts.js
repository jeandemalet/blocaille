import { INK, T, COL, SLOT, rrect, text, shade } from '../core/theme.js';
import { clamp, ease, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';

/* ---------- Remparts ----------
 * Le trajet d'une balle est calculé d'avance jusqu'au prochain rempart défendu : tous les téléphones voient la même chose.
 * Le défenseur juge chez lui, au moment du contact, si sa raquette y était. L'hôte tient les murs, les bonus et leurs effets. */
const TAU = Math.PI * 2;
const GAP = .12, BR = .038, THICK = .095, V0 = 1.45, FAST = 3.3, PICK = .15;
/** Bonus : bon pour soi ou mauvais pour les autres, durée en millisecondes. */
export const POWER = {
  eclair: { ms: 1050, col: 3, foe: true, say: 'Électrocuté' }, triple: { ms: 8000, col: 1 }, ralenti: { ms: 7500, col: 5 }, large: { ms: 9000, col: 2 },
  mini: { ms: 7000, col: 6, foe: true, say: 'Rétréci' }, fusee: { ms: 0, col: 7 }, mur: { ms: 0, col: 8 }, bouclier: { ms: 0, col: 4 },
};
const KINDS = ['eclair', 'triple', 'ralenti', 'large', 'mini', 'fusee', 'mur', 'bouclier'];

/** Un côté par joueur. À deux, un couloir ; à trois, un triangle aux coins coupés, pour avoir plus de place. */
export function arena(n) {
  const two = n < 3, S = two ? 4 : n === 3 ? 6 : n, step = S / (two ? 2 : n), D = two ? [1, .7] : n === 3 ? [1, 1.44] : [1], w = TAU / S;
  const side = Array.from({ length: S }, (_, i) => { const a = Math.PI / 2 + i * w, nx = Math.cos(a), ny = Math.sin(a), play = i % step === 0, d = D[i % D.length]; return { a, nx, ny, tx: ny, ty: -nx, d, l: d - (play ? GAP : BR + .01), p: play ? i / step : -1 }; });
  side.forEach((s, i) => { const o = side[(i + 1) % S]; s.half = (o.d - s.d * Math.cos(w)) / Math.sin(w); s.in = (o.l - s.l * Math.cos(w)) / Math.sin(w); });
  return { n, S, two, turn: step * w, K: two ? 5 : [6, 5, 4, 3][n - 3], hp: n < 5 ? 2 : 1, amp: two ? .68 : n === 3 ? .78 : .95, side, inner: side[0].in, pad: side[0].in * (two ? .27 : n === 3 ? .24 : .27), of: p => side.find(s => s.p === p) };
}
const aimAt = (s, x, y) => Math.atan2(s.ny * s.l - y, s.nx * s.l - x);
/** Trajet jusqu'au prochain côté défendu. pace(p) : ce que la balle garde de sa vitesse en allant chez p. */
export function route(ar, up, x, y, a, v, t, q, pace = () => 1) {
  const pts = [[x, y]]; let dx = Math.cos(a), dy = Math.sin(a), p = -1, s = 0; if (!up.length) return { path: [[x, y, t]], p, s, v, q };
  for (let i = 0; i < 24; i++) {
    let z = null, m = 1e9; for (const o of ar.side) { const k = o.nx * dx + o.ny * dy; if (k < 1e-6) continue; const l = (o.l - o.nx * x - o.ny * y) / k; if (l > 1e-6 && l < m) { m = l; z = o; } }
    if (!z) { const b = aimAt(ar.of(up[q % up.length]), x, y); dx = Math.cos(b); dy = Math.sin(b); continue; }
    x += dx * m; y += dy * m; pts.push([+x.toFixed(4), +y.toFixed(4)]);
    if (up.includes(z.p)) { p = z.p; s = x * z.tx + y * z.ty; break; }
    if (i >= 3) { const b = aimAt(ar.of(up[(q + i) % up.length]), x, y); dx = Math.cos(b); dy = Math.sin(b); } else { const k = 2 * (dx * z.nx + dy * z.ny); dx -= k * z.nx; dy -= k * z.ny; }
  }
  return { path: timed(pts, v * pace(p), t), p, s, v, q };
}
/** Les points d'un trajet, avec l'heure de passage à chacun. */
function timed(pts, v, t) { let [x, y] = pts[0]; return pts.map(([X, Y]) => { t += Math.hypot(X - x, Y - y) / v * 1000; x = X; y = Y; return [X, Y, Math.round(t)]; }); }
export function where(path, now, v = 1) {
  if (now <= path[0][2]) return path[0]; for (let i = 1; i < path.length; i++) if (now < path[i][2]) { const [x, y, t] = path[i - 1], k = (now - t) / (path[i][2] - t); return [lerp(x, path[i][0], k), lerp(y, path[i][1], k)]; }
  const [X, Y, E] = path.at(-1), [x, y] = path.at(-2) ?? path[0], n = Math.hypot(X - x, Y - y) || 1, m = Math.min(GAP, (now - E) / 1000 * v); return [X + (X - x) / n * m, Y + (Y - y) / n * m];
}
/** Ce qui agit sur chacun, tenu à l'identique par l'hôte, les téléphones et les robots. */
class Effects {
  constructor(ids, ar) { this.ids = ids; this.ar = ar; this.at = {}; this.shield = new Set(); }
  on(id, k, now) { return (this.at[k]?.[id] ?? 0) > now; }
  left(id, k, now) { return Math.max(0, ((this.at[k]?.[id] ?? 0) - now) / POWER[k].ms); }
  /** Un bonus pris par id à now. */
  take(k, id, now, foes) { const P = POWER[k]; if (k === 'bouclier') this.shield.add(id); else if (P.ms) for (const i of P.foe ? foes : [id]) (this.at[k] ??= {})[i] = now + P.ms; }
  pad(id, now) { return this.ar.pad * (this.on(id, 'large', now) ? 1.65 : 1) * (this.on(id, 'mini', now) ? .58 : 1); }
  pace(p, now) { return p >= 0 && this.on(this.ids[p], 'ralenti', now) ? .55 : 1; }
}
const bounce = (ar, up, b, h, fx) => { const [x, y, t] = b.path.at(-1); return route(ar, up, x, y, Math.atan2(-y, -x) + h * ar.amp, Math.min(FAST, b.v * 1.05), t, b.q + 1, p => fx.pace(p, t)); };
const REPAIR = 6;

export const remparts = {
  id: 'remparts', name: 'Remparts', rule: 'Garde ton mur. Renvoie la balle dans les bonus pour les prendre.', secs: 120, last: true, referee: true, trio: true,
  server(s) {
    const ar = arena(s.ids.length), fx = new Effects(s.ids, ar), wall = Object.fromEntries(s.ids.map(i => [i, Array(ar.K).fill(ar.hp)])), B = new Map(), run = {}, G = new Map(); let nb = 0, ng = 0, main = 0, drop = 3.2, past = [];
    const up = () => s.alive().map(i => s.ids.indexOf(i)), pace = p => fx.pace(p, s.now()), foes = id => s.alive().filter(i => i !== id), count = id => s.set(id, wall[id].reduce((a, b) => a + b));
    const say = (b, x) => s.all({ b: b.i, q: b.q, path: b.path, p: b.p, s: b.s, v: b.v, w0: b.by, u: b.until, ...x });
    const serve = (at, i = nb++) => { const l = up(); if (!l.length) return; const z = ar.of(s.rng.pick(l)), b = { i, ...route(ar, l, 0, 0, z.a + (s.rng() - .5) * .8, V0 * .85, at, (B.get(i)?.q ?? 0) + 1, pace) }; B.set(i, b); say(b, { fresh: 1 }); };
    const vanish = b => { B.delete(b.i); s.all({ b: b.i, q: b.q + 1, gone: 1 }); };
    /** Le bloc le plus abîmé regagne une épaisseur. */
    const fix = id => { const l = wall[id], m = Math.min(...l), u = m < ar.hp ? l.indexOf(m) : -1; if (u >= 0) { l[u]++; count(id); } return u; };
    const play = (b, id, h) => {
      const [x, y, t] = b.path.at(-1); b.hot = 0;
      if (h !== undefined) {
        Object.assign(b, bounce(ar, up(), b, clamp(+h || 0, -1, 1), fx), { by: id }); run[id] = (run[id] ?? 0) + 1; let u = -1; if (run[id] >= REPAIR) { run[id] = 0; u = fix(id); }
        return say(b, u < 0 ? {} : { fix: [id, u] }); // assez de renvois de suite : un bloc revient
      }
      run[id] = 0;
      const [X, Y] = b.path.at(-2) ?? [0, 0], z = ar.of(b.p), l = Math.hypot(x - X, y - Y) || 1, dx = (x - X) / l, dy = (y - Y) / l, m = Math.min(GAP * 2.5, GAP / Math.max(.1, dx * z.nx + dy * z.ny)), wx = x + dx * m, wy = y + dy * m, at = Math.round(t + m / b.v * 1000);
      const u = clamp(Math.floor(((wx * z.tx + wy * z.ty) / z.half + 1) / 2 * ar.K), 0, ar.K - 1), held = fx.shield.delete(id);
      if (held || wall[id][u]) {
        if (!held) { wall[id][u]--; count(id); }
        const r = route(ar, up(), wx, wy, Math.atan2(-wy, -wx) + (s.rng() - .5) * .7, Math.max(V0, b.v * .9), at, b.q + 1, pace); r.path.unshift([x, y, t]); Object.assign(b, r, { by: undefined }); return say(b, held ? { sh: [id, at] } : { w: [id, u, at] });
      }
      Object.assign(b, { q: b.q + 1, p: -1, by: undefined, path: [[x, y, t], [x + dx * m * 5, y + dy * m * 5, Math.round(t + m * 5 / b.v * 1000)]] }); say(b, { o: [id, at] });
      s.after(Math.max(0, (at - s.now()) / 1000), () => { s.set(id, 0); s.out(id); }); if (b.until) B.delete(b.i); else s.after(1.5, () => serve(s.now() + 900, b.i));
    };
    /** La balle change d'allure en plein vol : même trajet, autres heures. */
    const retime = (b, k, now) => { const i = b.path.findIndex(p => p[2] > now); if (i < 1) return; const at = where(b.path, now), l = [[+at[0].toFixed(4), +at[1].toFixed(4)], ...b.path.slice(i).map(p => [p[0], p[1]])]; b.path = timed(l, b.v * k, Math.round(now)); b.q++; say(b, { hot: b.hot ? 1 : undefined }); };
    const catches = (g, b, now) => {
      const id = b.by, k = g.k; G.delete(g.i); let u; if (k === 'mur') { u = fix(id); if (u < 0) fx.shield.add(id); } else fx.take(k, id, now, foes(id)); s.all({ g: g.i, k, by: id, at: Math.round(now), u });
      if (k === 'fusee') { b.hot = 1; retime(b, 1.75, now); }
      if (k === 'ralenti') for (const o of B.values()) if (s.ids[o.p] === id) retime(o, .55, now);
      if (k === 'triple') { const [x, y] = where(b.path, now), [X, Y] = b.path.find(p => p[2] > now) ?? b.path.at(-1), a = Math.atan2(Y - y, X - x); for (const e of [-.5, .5]) { const i = nb++, o = { i, by: id, until: Math.round(now + POWER.triple.ms), ...route(ar, up(), x, y, a + e, b.v, Math.round(now), 1, pace) }; B.set(i, o); say(o, { split: 1 }); } }
    };
    /** Un bonus apparaît au milieu du terrain, à l'écart des autres. */
    const put = now => {
      const hurt = s.alive().some(i => wall[i].some(v => v < ar.hp)), L = KINDS.filter(k => !past.includes(k) && (k !== 'mur' || hurt)), k = s.rng.pick(L); past = [...past, k].slice(-3); let x, y, n = 0;
      do { const a = s.rng() * TAU, r = Math.sqrt(s.rng()); x = Math.cos(a) * r * (ar.two ? .42 : .5); y = Math.sin(a) * r * .5; } while (n++ < 20 && [...G.values()].some(g => Math.hypot(g.x - x, g.y - y) < .36)); const g = { i: ng++, k, x: +x.toFixed(3), y: +y.toFixed(3), end: now + 11000 }; G.set(g.i, g); s.all({ n: g.i, k, x: g.x, y: g.y });
    };
    return {
      init() { for (const i of s.ids) count(i); main = 1; serve(s.at + 300); },
      on(id, d) { const b = B.get(d.b); if (b && d.q === b.q && s.ids[b.p] === id) play(b, id, d.h); },
      lost(id) { // son côté devient un mur plein, les balles qui y allaient rebondissent
        const p = s.ids.indexOf(id), l = up(); if (!l.length) return; for (const b of B.values()) if (b.p === p) { const [x, y, t] = b.path.at(-1), r = route(ar, l, x, y, Math.atan2(-y, -x) + .3, b.v, t, b.q + 1, pace); r.path = [...b.path, ...r.path.slice(1)]; Object.assign(b, r); say(b); }
      },
      tick(t) {
        const now = s.now();
        for (const b of [...B.values()]) {
          if (b.until && now > b.until) { vanish(b); continue; }
          if (b.by !== undefined && s.alive().includes(b.by)) { const [x, y] = where(b.path, now), [X, Y] = where(b.path, now - 16); for (const g of [...G.values()]) if (Math.min(Math.hypot(x - g.x, y - g.y), Math.hypot(X - g.x, Y - g.y)) < PICK) { catches(g, b, now); break; } }
          if (b.p >= 0 && now > b.path.at(-1)[2] + 700) play(b, s.ids[b.p]);
        }
        for (const g of [...G.values()]) if (now > g.end) { G.delete(g.i); s.all({ x: g.i }); }
        if (t > drop) { drop = t + (s.ids.length > 2 ? 2.6 : 3.4) + s.rng() * 1.6; if (G.size < (s.ids.length > 2 ? 3 : 2)) put(now); }
        if (main < Math.min(3, (s.ids.length > 3 ? 2 : 1) + (t > 24) + (t > 60))) { main++; serve(now + 900); }
      },
    };
  },
  client: g => new Walls(g),
  bot(b) {
    const ar = arena(b.ids.length), fx = new Effects(b.ids, ar), me = b.ids.indexOf(b.id), B = {}; let x = 0, was = 0, said = 0;
    return {
      on(_, d) {
        if (d.g !== undefined) { if (d.k === 'mur') { if (d.u < 0) fx.shield.add(d.by); } else fx.take(d.k, d.by, d.at, b.ids.filter(i => i !== d.by)); }
        if (d.b === undefined) return; if (d.gone) { B[d.b] = null; return; }
        B[d.b] = d.p === me ? { b: d.b, q: d.q, s: d.s, at: d.path.at(-1)[2], off: (b.rng() - .5) * 1.7, slip: b.rng() < (.27 - b.level * .22) * clamp(d.v / 1.9, .7, 1.6) ? (b.rng() < .5 ? 2 : -2) : 0 } : null;
      },
      tick() {
        const now = b.now(), w = fx.pad(b.id, now), reach = ar.inner - w, l = Object.values(B).filter(Boolean).sort((p, q) => p.at - q.at), e = l[0], to = e ? clamp(e.s - (e.off + e.slip) * w, -reach, reach) : 0; if (!fx.on(b.id, 'eclair', now)) x += clamp(to - x, -.085, .085);
        if (Math.abs(x - was) > .004 && now - said > 66) { was = x; said = now; b.cast({ x: +x.toFixed(3) }); }
        for (const e of l) if (now >= e.at) { B[e.b] = null; const d = e.s - x; b.send(Math.abs(d) <= w + BR ? { b: e.b, q: e.q, h: clamp(d / w, -1, 1) } : { b: e.b, q: e.q }); }
      },
    };
  },
};

/** Pictogrammes des bonus, dans un carré de -1 à 1. */
export function power(c, k, x, y, r, col = '#fff') {
  c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = c.strokeStyle = col; c.lineWidth = .24; c.lineCap = c.lineJoin = 'round'; const L = (...p) => { c.beginPath(); p.forEach(([a, b]) => c.lineTo(a, b)); }, O = (a, b, s) => { c.beginPath(); c.arc(a, b, s, 0, 7); c.fill(); };
  if (k === 'eclair') { L([.18, -.8], [-.52, .12], [-.04, .12], [-.2, .8], [.54, -.18], [.04, -.18]); c.closePath(); c.fill(); }
  if (k === 'triple') { O(0, -.42, .3); O(-.44, .34, .3); O(.44, .34, .3); }
  if (k === 'ralenti') { L([-.5, -.66], [.5, -.66], [-.5, .66], [.5, .66]); c.closePath(); c.fill(); c.stroke(); }
  if (k === 'large') { L([-.72, 0], [.72, 0]); c.stroke(); L([-.42, -.34], [-.76, 0], [-.42, .34]); c.stroke(); L([.42, -.34], [.76, 0], [.42, .34]); c.stroke(); }
  if (k === 'mini') { L([-.8, -.32], [-.46, 0], [-.8, .32]); c.stroke(); L([.8, -.32], [.46, 0], [.8, .32]); c.stroke(); L([-.16, 0], [.16, 0]); c.lineWidth = .34; c.stroke(); }
  if (k === 'fusee') { c.beginPath(); c.moveTo(0, -.82); c.bezierCurveTo(.16, -.3, .62, -.1, .62, .3); c.arc(0, .28, .6, 0, Math.PI); c.bezierCurveTo(-.62, -.02, -.3, -.12, -.24, -.4); c.bezierCurveTo(-.06, -.3, .02, -.5, 0, -.82); c.fill(); }
  if (k === 'mur') { for (const [a, b, w] of [[-.72, -.5, .84], [.24, -.5, .48], [-.72, .08, .48], [-.12, .08, .84]]) { c.beginPath(); c.roundRect(a, b, w, .46, .08); c.fill(); } }
  if (k === 'bouclier') { c.beginPath(); c.moveTo(0, -.78); c.lineTo(.64, -.5); c.bezierCurveTo(.66, .2, .4, .6, 0, .82); c.bezierCurveTo(-.4, .6, -.66, .2, -.64, -.5); c.closePath(); c.fill(); }
  c.restore();
}
const on3 = k => '#fff';

class Walls {
  constructor(g) {
    this.g = g; this.ar = arena(g.ids.length); this.fx = new Effects(g.ids, this.ar); this.me = Math.max(0, g.ids.indexOf(g.id)); this.rot = -this.me * this.ar.turn; this.B = new Map(); this.G = new Map(); this.wall = Object.fromEntries(g.ids.map(i => [i, Array(this.ar.K).fill(this.ar.hp)])); this.pad = Object.fromEntries(g.ids.map(i => [i, { x: 0, to: 0, w: this.ar.pad }])); this.ev = []; this.hits = 0; this.zap = {}; this.layout();
  }
  layout() {
    const A = this.g.area, e = THICK, P = []; for (const s of this.ar.side) { const d = s.d + (s.p < 0 ? .03 : e), h = s.half * d / s.d; for (const u of [-h, h]) P.push([s.nx * d + s.tx * u, s.ny * d + s.ty * u]); }
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); // de quoi écrire les noms au-dessus et au-dessous
    this.R = Math.min((A.w - 12) / (x1 - x0), (A.h - 52) / (y1 - y0)); this.cx = A.w / 2 - (x0 + x1) / 2 * this.R; this.cy = A.y + 26 - y0 * this.R + Math.max(0, A.h - 52 - (y1 - y0) * this.R) * .4;
  }
  at(x, y) { const k = Math.cos(this.rot), s = Math.sin(this.rot); return { x: this.cx + (x * k - y * s) * this.R, y: this.cy + (x * s + y * k) * this.R }; }
  down(p) { this.want = (p.x - this.cx) / this.R; } move(p) { this.down(p); }
  key(e) { const me = this.pad[this.g.id].x; if (e.key === 'ArrowLeft') this.want = me - .35; if (e.key === 'ArrowRight') this.want = me + .35; }
  standing() { return this.g.ids.map((_, i) => i).filter(i => !this.g.outs.includes(this.g.ids[i])); }
  on(f, d) {
    const g = this.g; if (d.g !== undefined) return this.got(d); if (d.n !== undefined) { this.G.set(d.n, { k: d.k, x: d.x, y: d.y, t: performance.now() }); return; }
    if (d.b === undefined) { if (d.x !== undefined) { if (this.pad[f]) this.pad[f].to = d.x; else this.G.delete(d.x); } return; }
    const o = this.B.get(d.b); if (o && o.q > d.q) return; if (d.gone) { if (o) { const p = this.at(...where(o.path, g.now(), o.v)); g.fx.ring(p.x, p.y, 22, SLOT[o.w0] ?? 8); this.B.delete(d.b); } return; }
    this.B.set(d.b, { ...d, done: false, tail: o?.tail ?? [], born: o?.born ?? performance.now() }); if (d.fresh) g.sfx('swish', { vol: .4 });
    if (!d.fresh && !d.split && !d.hot && d.w0 !== undefined && d.w0 !== g.id && o?.w0 !== d.w0) { const p = this.at(...d.path[0]); g.note(this.hits++ % 8, { vol: .35 }); g.fx.ring(p.x, p.y, 20, SLOT[d.w0]); }
    if (d.fix) this.mend(...d.fix); if (d.w) this.ev.push({ at: d.w[2], id: d.w[0], u: d.w[1] }); if (d.sh) this.ev.push({ at: d.sh[1], id: d.sh[0], sh: 1 }); if (d.o) this.ev.push({ at: d.o[1], id: d.o[0], out: true });
  }
  mend(id, u) { const g = this.g; if (u < 0) return; this.wall[id][u] = Math.min(this.ar.hp, this.wall[id][u] + 1); this.made = { id, u, t: performance.now() }; if (id === g.id) { g.sfx('done', { vol: .8 }); g.buzz('heavy'); } }
  /** Un bonus est pris : à qui il sert, ou qui il gêne. */
  got(d) {
    const g = this.g, e = this.G.get(d.g), P = POWER[d.k], mine = d.by === g.id, foes = g.ids.filter(i => i !== d.by && !g.outs.includes(i)), hurt = P.foe && foes.includes(g.id); this.G.delete(d.g);
    if (d.k === 'mur') { if (d.u < 0) this.fx.shield.add(d.by); else this.mend(d.by, d.u); } else this.fx.take(d.k, d.by, d.at, foes);
    if (e) { const p = this.at(e.x, e.y); g.fx.burst(p.x, p.y, P.col, 12, 240, this.R * .05); g.fx.ring(p.x, p.y, this.R * .3, P.col); if (d.k === 'eclair') for (const i of foes) this.zap[i] = { x: e.x, y: e.y, t: performance.now() }; if (P.foe) for (const i of foes) { const z = this.ar.of(g.ids.indexOf(i)), q = this.at(z.nx * z.l + z.tx * this.pad[i].x, z.ny * z.l + z.ty * this.pad[i].x); g.fx.ring(q.x, q.y, this.R * .28, P.col); } }
    if (d.k === 'eclair') g.sfx('zap', { vol: hurt ? 1 : .6 }); if (mine) { chord(3, 3, .8); g.buzz('heavy'); } else if (hurt) { g.buzz('twice'); g.fx.shake(d.k === 'eclair' ? 12 : 6); if (d.k !== 'eclair') g.sfx('steal', { vol: .7 }); } else g.sfx('pick', { vol: .5 });
    if (hurt) { const z = this.ar.of(this.me), q = this.at(z.nx * z.l * .72, z.ny * z.l * .72); g.fx.text(q.x, q.y, P.say, { size: 24 }); }
  }
  judge(now) {
    const g = this.g, me = this.pad[g.id]; for (const [i, b] of this.B) {
      if (b.done || g.ids[b.p] !== g.id || now < b.path.at(-1)[2]) continue; b.done = true; const w = this.fx.pad(g.id, now), d = b.s - me.x, p = this.at(...b.path.at(-1));
      if (Math.abs(d) > w + BR) { g.send({ b: i, q: b.q }); continue; }
      const h = clamp(d / w, -1, 1); g.send({ b: i, q: b.q, h }); this.B.set(i, { ...b, ...bounce(this.ar, this.standing(), b, h, this.fx), w0: g.id, hot: 0, done: false }); g.note(3 + this.hits++ % 8, { vol: .9 }); g.buzz('click'); g.fx.ring(p.x, p.y, 30, SLOT[g.id]); this.kick = performance.now();
    }
  }
  /** Filet électrique entre deux points. */
  arc(c, a, b, amp, n = 9) { c.beginPath(); c.moveTo(a.x, a.y); const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; for (let i = 1; i < n; i++) { const k = i / n, o = (Math.random() - .5) * amp; c.lineTo(a.x + dx * k - dy / l * o, a.y + dy * k + dx / l * o); } c.lineTo(b.x, b.y); c.stroke(); }
  draw(c, dt) {
    const g = this.g, { ar, R, fx } = this, now = g.now(), pn = performance.now();
    for (const id of g.ids) { const p = this.pad[id]; p.w += (fx.pad(id, now) - p.w) * Math.min(1, dt * 12); if (id !== g.id) p.x += (p.to - p.x) * Math.min(1, dt * 18); }
    if (g.live()) { const m = this.pad[g.id], reach = ar.inner - fx.pad(g.id, now); if (this.want !== undefined && !fx.on(g.id, 'eclair', now)) m.x += clamp(clamp(this.want, -reach, reach) - m.x, -dt * 6.5, dt * 6.5); if (now - (this.said ?? 0) > 50 && Math.abs(m.x - (this.told ?? 0)) > .004) { this.said = now; this.told = m.x; g.cast({ x: +m.x.toFixed(3) }); } this.judge(now); }
    this.ev = this.ev.filter(e => {
      if (now < e.at) return true; const z = ar.of(g.ids.indexOf(e.id)), s = e.u === undefined ? 0 : (-1 + (2 * e.u + 1) / ar.K) * z.half, p = this.at(z.nx * z.d + z.tx * s, z.ny * z.d + z.ty * s), mine = e.id === g.id;
      if (e.sh) { fx.shield.delete(e.id); for (let i = -2; i < 3; i++) { const o = this.at(z.nx * z.d + z.tx * i * z.half * .4, z.ny * z.d + z.ty * i * z.half * .4); g.fx.burst(o.x, o.y, 4, 5, 200, 8); } g.sfx('splash', { vol: mine ? .9 : .4 }); if (mine) g.buzz('heavy'); return false; }
      if (e.out) { g.sfx('boom', { vol: mine ? 1 : .6 }); for (let i = -2; i < 3; i++) { const o = this.at(z.nx * z.d + z.tx * i * z.half * .4, z.ny * z.d + z.ty * i * z.half * .4); g.fx.burst(o.x, o.y, SLOT[e.id], 8, 300, 11); } g.fx.shake(mine ? 22 : 9); return false; }
      const left = this.wall[e.id][e.u] = Math.max(0, this.wall[e.id][e.u] - 1); g.fx.burst(p.x, p.y, SLOT[e.id], left ? 7 : 16, 280, R * .06); g.sfx(left ? 'hit' : 'crash', { vol: mine ? .9 : .4, rate: 1.15 }); if (mine) { g.buzz('heavy'); g.fx.shake(12); } return false;
    });
    const shape = d => { c.beginPath(); for (const s of ar.side) { const p = this.at(s.nx * s.d - s.tx * s.half, s.ny * s.d - s.ty * s.half); c.lineTo(p.x, p.y + d); } c.closePath(); }; c.lineJoin = 'round'; shape(7); c.fillStyle = c.strokeStyle = 'rgba(14,8,46,.26)'; c.lineWidth = THICK * R * 2 + 8; c.stroke(); c.fill(); shape(0); c.strokeStyle = INK; c.lineWidth = THICK * R * 2 + 9; c.stroke(); c.strokeStyle = T.cell; c.lineWidth = THICK * R * 2 + 3; c.stroke(); c.fillStyle = T.panel; c.fill();
    for (const z of ar.side) {
      const id = g.ids[z.p], on = id !== undefined && !g.outs.includes(id); c.save(); c.translate(this.cx, this.cy); c.rotate(z.a - Math.PI / 2 + this.rot);
      if (id === undefined) { c.fillStyle = T.cell; c.fillRect(-z.half * R, z.d * R - 1, 2 * z.half * R, .03 * R + 1); }
      else if (!on) { c.fillStyle = T.cell; rrect(c, -z.half * R, z.l * R, 2 * z.half * R, (GAP + THICK) * R, 5); c.fill(); }
      else {
        const slow = fx.left(id, 'ralenti', now); if (slow > 0) { c.fillStyle = COL[5]; for (let i = 0; i < 4; i++) { const k = (i + (pn / 1400) % 1) / 4; c.globalAlpha = .2 * k * Math.min(1, slow * 6); c.fillRect(-z.in * R, (z.l - .5 + k * .5 - .06) * R, 2 * z.in * R, .06 * R); } c.globalAlpha = 1; }
        const w = 2 * z.half / ar.K * R; for (let u = 0; u < ar.K; u++) { const x = -z.half * R + u * w; if (!this.wall[id][u]) { c.fillStyle = T.cell; c.fillRect(x + 3, (z.d + THICK * .42) * R, w - 6, THICK * .16 * R); continue; } c.fillStyle = COL[SLOT[id]]; const m = this.made, k = m?.id === id && m.u === u ? ease.back(clamp((pn - m.t) / 260, 0, 1)) : 1; const thin = this.wall[id][u] < ar.hp ? .5 : 1; rrect(c, x + 1.2 + (w - 2.4) * (1 - k) / 2, (z.d + THICK * (1 - thin)) * R, (w - 2.4) * k, THICK * thin * R, 4); c.fill(); if (k > .9 && thin === 1) { c.fillStyle = shade(COL[SLOT[id]], -.15); c.fillRect(x + 6, (z.d + THICK * .62) * R, w - 12, THICK * .16 * R); } }
        if (fx.shield.has(id)) { c.strokeStyle = COL[4]; c.lineWidth = 4 + Math.sin(pn / 160) * 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-z.half * R + 6, z.d * R - 5); c.lineTo(z.half * R - 6, z.d * R - 5); c.stroke(); }
        const p = this.pad[id], k = id === g.id && this.kick ? Math.max(0, 1 - (pn - this.kick) / 140) : 0, shock = fx.on(id, 'eclair', now), j = shock ? (Math.random() - .5) * 5 : 0, h = Math.max(8, .062 * R), py = z.l * R + 2 + k * 5; c.fillStyle = INK; rrect(c, (p.x - p.w) * R + j - 2.5, py - 2.5, 2 * p.w * R + 5, h + 5, h / 2 + 2.5); c.fill(); c.fillStyle = shock ? COL[8] : COL[SLOT[id]]; rrect(c, (p.x - p.w) * R + j, py, 2 * p.w * R, h, h / 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; rrect(c, (p.x - p.w * .8) * R + j, py + h * .62, p.w * .8 * R, h * .18, h * .09); c.fill();
        for (const [k, col] of [['large', 2], ['mini', 6]]) { const q = fx.left(id, k, now); if (q > 0) { c.fillStyle = COL[col]; rrect(c, (p.x - p.w * .6 * q) * R + j, py + h * .32, 2 * p.w * .6 * q * R, h * .36, 2); c.fill(); } }
        if (shock) { c.strokeStyle = COL[3]; c.lineWidth = 2.4; c.lineJoin = 'round'; for (let i = 0; i < 3; i++) this.arc(c, { x: (p.x - p.w * 1.2) * R, y: py + h / 2 + (Math.random() - .5) * 16 }, { x: (p.x + p.w * 1.2) * R, y: py + h / 2 + (Math.random() - .5) * 16 }, 26, 7); }
      }
      c.restore(); if (id === undefined) continue; const q = this.at(z.nx, z.ny), flat = Math.abs(q.x - this.cx) < R * .3, p = flat ? this.at(z.nx * (z.d + THICK), z.ny * (z.d + THICK)) : this.at(z.nx * (z.l - .2), z.ny * (z.l - .2)); if (on && (flat || g.t() < 4)) text(c, id === g.id ? 'Toi' : g.name(id), p.x, p.y + (flat ? Math.sign(p.y - this.cy) * 13 : 0), 17, '#fff', { w: 700, max: 90 });
    }
    for (const e of this.G.values()) {
      const p = this.at(e.x, e.y), age = pn - e.t, k = ease.back(clamp(age / 320, 0, 1)) * (1 + Math.sin(age / 240) * .05), r = .098 * R * k, last = age > 9000 && age / 160 % 2 < 1, col = POWER[e.k].col; if (r < 1) continue; c.globalAlpha = last ? .45 : 1;
      c.fillStyle = INK; rrect(c, p.x - r - 3, p.y - r - 3, r * 2 + 6, r * 2.2 + 6, r * .5 + 3); c.fill(); c.fillStyle = shade(COL[col], -.28); rrect(c, p.x - r, p.y - r + r * .2, r * 2, r * 2, r * .5); c.fill(); c.fillStyle = COL[col]; rrect(c, p.x - r, p.y - r, r * 2, r * 2, r * .5); c.fill(); power(c, e.k, p.x, p.y, r * .66, on3(col)); c.globalAlpha = 1;
    }
    for (const [id, z] of Object.entries(this.zap)) { const u = (pn - z.t) / 420; if (u >= 1) { delete this.zap[id]; continue; } const s = ar.of(g.ids.indexOf(+id)), a = this.at(z.x, z.y), b = this.at(s.nx * s.l + s.tx * this.pad[id].x, s.ny * s.l + s.ty * this.pad[id].x); c.strokeStyle = COL[3]; c.lineJoin = 'round'; for (const [w, o] of [[9, .28], [3.4, 1]]) { c.globalAlpha = o * (1 - u); c.lineWidth = w; this.arc(c, a, b, 34, 11); } c.globalAlpha = 1; }
    for (const [i, b] of this.B) {
      const [x, y] = where(b.path, now, b.v), p = this.at(x, y), r = Math.max(5, BR * R), w = b.path[0][2] - now, l = b.tail; if (b.p < 0 && now > b.path.at(-1)[2]) continue; l.push({ ...p, t: pn }); while (l.length && pn - l[0].t > (b.hot ? 260 : 170)) l.shift();
      const col = b.hot ? COL[7] : COL[SLOT[b.w0]] ?? T.sub, n = l.length; for (let k = 1; k < n; k++) { c.globalAlpha = k / n * .55; c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = r * (b.hot ? 2.6 : 1.8) * k / n; c.beginPath(); c.moveTo(l[k - 1].x, l[k - 1].y); c.lineTo(l[k].x, l[k].y); c.stroke(); } c.globalAlpha = 1;
      if (w > 0 && b.path[1]) { const n = this.at(b.path[1][0], b.path[1][1]), a = Math.atan2(n.y - p.y, n.x - p.x), q = r * (2.4 + Math.sin(now / 90) * .3); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(p.x + Math.cos(a) * (q + 12), p.y + Math.sin(a) * (q + 12)); c.lineTo(p.x + Math.cos(a + .5) * q, p.y + Math.sin(a + .5) * q); c.lineTo(p.x + Math.cos(a - .5) * q, p.y + Math.sin(a - .5) * q); c.fill(); }
      if (b.u) { const k = clamp((b.u - now) / POWER.triple.ms, 0, 1); c.strokeStyle = COL[1]; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, r + 3.5, -Math.PI / 2, -Math.PI / 2 + k * TAU); c.stroke(); }
      c.fillStyle = INK; c.beginPath(); c.arc(p.x, p.y, r + 2.6, 0, 7); c.fill(); c.fillStyle = b.w0 === undefined && !b.hot ? '#fff' : col; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(p.x - r * .3, p.y - r * .35, r * .26, 0, 7); c.fill();
    }
  }
}
