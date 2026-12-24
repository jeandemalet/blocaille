import { T, COL, SLOT, BOMB, block, rrect, text, shade } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { clamp, ease, lerp } from '../core/util.js';
import { chord, sfx } from '../core/audio.js';

// Des jeux pensés pour trois : terrains à trois côtés égaux, rôles en boucle, alliances d'un instant. Jouables de deux à six.
const TAU = Math.PI * 2;
const turnTo = (ids, id) => Math.max(0, ids.indexOf(id));

/* ---------- Remparts ----------
 * Le trajet d'une balle est calculé d'avance jusqu'au prochain rempart défendu : tous les téléphones voient la même chose.
 * Le défenseur juge chez lui, au moment du contact, si sa raquette y était. */
const GAP = .17, BR = .075, THICK = .16, FAST = 2.6;
/** Un côté par joueur. À deux, un couloir. */
export function arena(n) {
  const two = n < 3, S = two ? 4 : n, side = [], tan = Math.tan(Math.PI / S), inner = two ? .64 - GAP : (1 - GAP) * tan;
  for (let i = 0; i < S; i++) { const a = Math.PI / 2 + i * TAU / S, nx = Math.cos(a), ny = Math.sin(a), wall = two && i % 2; side.push({ a, nx, ny, tx: ny, ty: -nx, d: wall ? .64 : 1, half: two ? (wall ? 1 : .64) : tan, p: two ? (wall ? -1 : i / 2) : i }); }
  return { n, S, two, K: two ? 5 : [6, 5, 4, 3][n - 3], amp: two ? .6 : n === 3 ? .72 : .95, side, inner, pad: inner * (two ? .32 : .29), of: p => side.find(s => s.p === p) };
}
const aimAt = (s, x, y) => Math.atan2(s.ny * (s.d - GAP) - y, s.nx * (s.d - GAP) - x);
export function route(ar, up, x, y, a, v, t, q) {
  const path = [[x, y, t]]; let dx = Math.cos(a), dy = Math.sin(a); if (!up.length) return { path, p: -1, s: 0, v, q };
  for (let i = 0; ; i++) {
    let z = null, m = 1e9;
    for (const s of ar.side) { const k = s.nx * dx + s.ny * dy; if (k < 1e-6) continue; const l = (s.d - GAP - s.nx * x - s.ny * y) / k; if (l > 1e-6 && l < m) { m = l; z = s; } }
    if (!z) { const b = aimAt(ar.of(up[q % up.length]), x, y); dx = Math.cos(b); dy = Math.sin(b); if (i > 20) return { path, p: -1, s: 0, v, q }; continue; }
    x += dx * m; y += dy * m; t += m / v * 1000; path.push([+x.toFixed(4), +y.toFixed(4), Math.round(t)]);
    if (up.includes(z.p)) return { path, p: z.p, s: x * z.tx + y * z.ty, v, q };
    if (i >= 3) { const b = aimAt(ar.of(up[(q + i) % up.length]), x, y); dx = Math.cos(b); dy = Math.sin(b); } else { const k = 2 * (dx * z.nx + dy * z.ny); dx -= k * z.nx; dy -= k * z.ny; }
  }
}
const bounce = (ar, up, b, h) => { const [x, y, t] = b.path.at(-1); return route(ar, up, x, y, Math.atan2(-y, -x) + h * ar.amp, Math.min(FAST, b.v * 1.045), t, b.q + 1); };
export const remparts = {
  id: 'remparts', name: 'Remparts', rule: 'Garde ton mur avec la raquette. Une balle passe par un trou : tu sors.', secs: 100, last: true, referee: true, trio: true,
  server(s) {
    const ar = arena(s.ids.length), wall = Object.fromEntries(s.ids.map(i => [i, Array(ar.K).fill(1)])), B = [], run = {}, up = () => s.alive().map(i => s.ids.indexOf(i));
    const say = (b, x) => s.all({ b: b.i, q: b.q, path: b.path, p: b.p, s: b.s, v: b.v, ...x });
    const serve = (i, at) => { const l = up(); if (!l.length) return; const z = ar.of(s.rng.pick(l)); B[i] = { i, ...route(ar, l, 0, 0, z.a + (s.rng() - .5) * .8, 1.2, at, (B[i]?.q ?? 0) + 1) }; say(B[i], { fresh: 1 }); };
    const play = (b, id, h) => {
      if (h !== undefined) { Object.assign(b, bounce(ar, up(), b, clamp(+h || 0, -1, 1))); run[id] = (run[id] ?? 0) + 1; const u = run[id] >= 5 ? wall[id].indexOf(0) : -1;
        if (u < 0) return say(b, { by: id }); run[id] = 0; wall[id][u] = 1; s.set(id, wall[id].filter(Boolean).length); return say(b, { by: id, fix: [id, u] }); // cinq renvois de suite : un bloc revient
      }
      run[id] = 0;
      const [x, y, t] = b.path.at(-1), [X, Y] = b.path.at(-2), z = ar.of(b.p), l = Math.hypot(x - X, y - Y) || 1, dx = (x - X) / l, dy = (y - Y) / l, m = Math.min(GAP * 2.5, GAP / Math.max(.1, dx * z.nx + dy * z.ny)), wx = x + dx * m, wy = y + dy * m, at = Math.round(t + m / b.v * 1000);
      const u = clamp(Math.floor(((wx * z.tx + wy * z.ty) / z.half + 1) / 2 * ar.K), 0, ar.K - 1);
      if (wall[id][u]) { wall[id][u] = 0; s.set(id, wall[id].filter(Boolean).length); const r = route(ar, up(), wx, wy, Math.atan2(-wy, -wx) + (s.rng() - .5) * .7, b.v, at, b.q + 1); r.path.unshift([x, y, t]); Object.assign(b, r); return say(b, { w: [id, u, at] }); }
      Object.assign(b, { q: b.q + 1, p: -1, path: [[x, y, t], [x + dx * m * 5, y + dy * m * 5, Math.round(t + m * 5 / b.v * 1000)]] }); say(b, { o: [id, at] });
      s.after(Math.max(0, (at - s.now()) / 1000), () => { s.set(id, 0); s.out(id); }); s.after(1.5, () => serve(b.i, s.now() + 900));
    };
    return {
      init() { for (const i of s.ids) s.set(i, ar.K); serve(0, s.at + 300); },
      on(id, d) { const b = B[d.b]; if (b && d.q === b.q && s.ids[b.p] === id) play(b, id, d.h); },
      lost(id) { // son côté devient un mur plein, les balles qui y allaient rebondissent
        const p = s.ids.indexOf(id), l = up(); if (!l.length) return; for (const b of B) if (b.p === p) { const [x, y, t] = b.path.at(-1), r = route(ar, l, x, y, Math.atan2(-y, -x) + .3, b.v, t, b.q + 1); r.path = [...b.path, ...r.path.slice(1)]; Object.assign(b, r); say(b); }
      },
      tick(t) {
        const now = s.now(); for (const b of B) if (b.p >= 0 && now > b.path.at(-1)[2] + 700) play(b, s.ids[b.p]);
        if (B.length < Math.min(3, (s.ids.length > 3 ? 2 : 1) + (t > 16) + (t > 42))) serve(B.length, now + 900);
      },
    };
  },
  client: g => new Walls(g),
  bot(b) {
    const ar = arena(b.ids.length), me = b.ids.indexOf(b.id), B = {}; let x = 0, was = 0, said = 0; const reach = ar.inner - ar.pad;
    return {
      on(_, d) { if (d.b !== undefined) B[d.b] = d.p === me ? { b: d.b, q: d.q, s: d.s, at: d.path.at(-1)[2], off: (b.rng() - .5) * 1.8, slip: b.rng() < (.36 - b.level * .3) * clamp(d.v / 1.5, .7, 1.5) ? (b.rng() < .5 ? 2 : -2) : 0 } : null; },
      tick() {
        const now = b.now(), l = Object.values(B).filter(Boolean).sort((p, q) => p.at - q.at), e = l[0], to = e ? clamp(e.s - (e.off + e.slip) * ar.pad, -reach, reach) : 0; x += clamp(to - x, -.075, .075);
        if (Math.abs(x - was) > .004 && now - said > 66) { was = x; said = now; b.cast({ x: +x.toFixed(3) }); }
        for (const e of l) if (now >= e.at) { B[e.b] = null; const d = e.s - x; b.send(Math.abs(d) <= ar.pad + BR ? { b: e.b, q: e.q, h: clamp(d / ar.pad, -1, 1) } : { b: e.b, q: e.q }); }
      },
    };
  },
};
class Walls {
  constructor(g) { this.g = g; this.ar = arena(g.ids.length); this.me = turnTo(g.ids, g.id); this.rot = -(this.ar.two ? this.me * Math.PI : this.me * TAU / this.ar.S); this.B = new Map(); this.wall = Object.fromEntries(g.ids.map(i => [i, Array(this.ar.K).fill(1)])); this.pad = Object.fromEntries(g.ids.map(i => [i, { x: 0, to: 0 }])); this.ev = []; this.tail = {}; this.hits = 0; this.layout(); }
  layout() {
    const A = this.g.area, { S, two } = this.ar, e = 1 + THICK; let x = .64 + THICK, y0 = -e, y1 = e;
    if (!two) { const r = e / Math.cos(Math.PI / S), v = Array.from({ length: S }, (_, i) => Math.PI / 2 + (i + .5) * TAU / S); x = Math.max(...v.map(a => Math.cos(a) * r)); y0 = Math.min(...v.map(a => Math.sin(a) * r)); }
    this.R = Math.min((A.w - 18) / (2 * x), (A.h - 62) / (y1 - y0)); this.cx = A.w / 2; this.cy = A.y + 26 - y0 * this.R + Math.max(0, A.h - 62 - (y1 - y0) * this.R) * .4;
  }
  at(x, y) { const k = Math.cos(this.rot), s = Math.sin(this.rot); return { x: this.cx + (x * k - y * s) * this.R, y: this.cy + (x * s + y * k) * this.R }; }
  down(p) { this.want = (p.x - this.cx) / this.R; } move(p) { this.down(p); }
  key(e) { const me = this.pad[this.g.id].x; if (e.key === 'ArrowLeft') this.want = me - .35; if (e.key === 'ArrowRight') this.want = me + .35; }
  standing() { return this.g.ids.map((_, i) => i).filter(i => !this.g.outs.includes(this.g.ids[i])); }
  on(f, d) {
    const g = this.g; if (d.x !== undefined) { if (this.pad[f]) this.pad[f].to = d.x; return; } if (d.b === undefined) return;
    const o = this.B.get(d.b); if (o && o.q > d.q) return; this.B.set(d.b, { ...d, done: false }); if (d.fresh) g.sfx('swish', { vol: .4 });
    if (d.by !== undefined && d.by !== g.id) { const p = this.at(...d.path[0]); g.note(this.hits++ % 8, { vol: .35 }); g.fx.ring(p.x, p.y, 22, SLOT[d.by]); }
    if (d.fix) { const [id, u] = d.fix; this.wall[id][u] = 1; this.made = { id, u, t: performance.now() }; if (id === g.id) { g.sfx('done', { vol: .8 }); g.buzz('heavy'); } }
    if (d.w) this.ev.push({ at: d.w[2], id: d.w[0], u: d.w[1] }); if (d.o) this.ev.push({ at: d.o[1], id: d.o[0], out: true });
  }
  where(b, now) {
    const l = b.path; if (now <= l[0][2]) return l[0]; for (let i = 1; i < l.length; i++) if (now < l[i][2]) { const [x, y, t] = l[i - 1], k = (now - t) / (l[i][2] - t); return [lerp(x, l[i][0], k), lerp(y, l[i][1], k)]; }
    const [X, Y, T1] = l.at(-1), [x, y] = l.at(-2) ?? l[0], n = Math.hypot(X - x, Y - y) || 1, m = Math.min(GAP, (now - T1) / 1000 * b.v); return [X + (X - x) / n * m, Y + (Y - y) / n * m];
  }
  judge(now) {
    const g = this.g, me = this.pad[g.id]; for (const [i, b] of this.B) {
      if (b.done || g.ids[b.p] !== g.id || now < b.path.at(-1)[2]) continue; b.done = true; const d = b.s - me.x, p = this.at(...b.path.at(-1));
      if (Math.abs(d) > this.ar.pad + BR) { g.send({ b: i, q: b.q }); continue; }
      const h = clamp(d / this.ar.pad, -1, 1); g.send({ b: i, q: b.q, h }); this.B.set(i, { ...bounce(this.ar, this.standing(), b, h), done: false }); g.note(3 + this.hits++ % 8, { vol: .9 }); g.buzz('click'); g.fx.ring(p.x, p.y, 34, SLOT[g.id]); this.kick = performance.now();
    }
  }
  draw(c, dt) {
    const g = this.g, { ar, R } = this, now = g.now(), reach = ar.inner - ar.pad;
    if (g.live()) { const m = this.pad[g.id]; if (this.want !== undefined) m.x += clamp(clamp(this.want, -reach, reach) - m.x, -dt * 5.5, dt * 5.5); if (now - (this.said ?? 0) > 50 && Math.abs(m.x - (this.told ?? 0)) > .004) { this.said = now; this.told = m.x; g.cast({ x: +m.x.toFixed(3) }); } this.judge(now); }
    for (const id of g.others) { const p = this.pad[id]; p.x += (p.to - p.x) * Math.min(1, dt * 18); }
    this.ev = this.ev.filter(e => {
      if (now < e.at) return true; const z = ar.of(g.ids.indexOf(e.id)), s = (e.u === undefined ? 0 : (-1 + (2 * e.u + 1) / ar.K) * z.half), p = this.at(z.nx * z.d + z.tx * s, z.ny * z.d + z.ty * s), mine = e.id === g.id;
      if (e.out) { g.sfx('boom', { vol: mine ? 1 : .6 }); for (let i = -2; i < 3; i++) { const o = this.at(z.nx * z.d + z.tx * i * z.half * .4, z.ny * z.d + z.ty * i * z.half * .4); g.fx.burst(o.x, o.y, SLOT[e.id], 8, 300, 11); } g.fx.shake(mine ? 22 : 9); return false; }
      this.wall[e.id][e.u] = 0; g.fx.burst(p.x, p.y, SLOT[e.id], 16, 280, R * .07); g.sfx('crash', { vol: mine ? .9 : .4, rate: 1.15 }); if (mine) { g.buzz('heavy'); g.fx.shake(12); } return false;
    });
    c.fillStyle = T.panel; c.beginPath(); for (let i = 0; i < ar.S; i++) { const s = ar.side[i], n = ar.side[(i + 1) % ar.S], x = ar.two ? s.nx * s.d + n.nx * n.d : Math.cos(s.a + Math.PI / ar.S) / Math.cos(Math.PI / ar.S), y = ar.two ? s.ny * s.d + n.ny * n.d : Math.sin(s.a + Math.PI / ar.S) / Math.cos(Math.PI / ar.S), p = this.at(x, y); c.lineTo(p.x, p.y); } c.fill();
    for (const z of ar.side) {
      const id = g.ids[z.p], on = id !== undefined && !g.outs.includes(id); c.save(); c.translate(this.cx, this.cy); c.rotate(z.a - Math.PI / 2 + this.rot);
      if (!on) { c.fillStyle = T.cell; rrect(c, -z.half * R, (z.d - GAP) * R, 2 * z.half * R, (GAP + THICK) * R, 5); c.fill(); }
      else {
        const w = 2 * z.half / ar.K * R; for (let u = 0; u < ar.K; u++) { if (!this.wall[id][u]) continue; const x = -z.half * R + u * w; c.fillStyle = COL[SLOT[id]]; { const m = this.made, k = m?.id === id && m.u === u ? ease.back(clamp((performance.now() - m.t) / 260, 0, 1)) : 1; rrect(c, x + 1.2 + (w - 2.4) * (1 - k) / 2, z.d * R, (w - 2.4) * k, THICK * R, 5); c.fill(); if (k < .9) continue; } c.fillStyle = shade(COL[SLOT[id]], -.15); c.fillRect(x + 6, (z.d + THICK * .62) * R, w - 12, THICK * .16 * R); }
        const k = id === g.id && this.kick ? Math.max(0, 1 - (performance.now() - this.kick) / 140) : 0, x = (this.pad[id].x - ar.pad) * R; c.fillStyle = id === g.id ? T.ink : COL[SLOT[id]]; rrect(c, x, (z.d - GAP) * R + 2 + k * 5, 2 * ar.pad * R, Math.max(7, .075 * R), 4); c.fill();
      }
      c.restore(); if (id === undefined) continue; const q = this.at(z.nx, z.ny), flat = Math.abs(q.x - this.cx) < R * .3, p = flat ? this.at(z.nx * (z.d + THICK), z.ny * (z.d + THICK)) : this.at(z.nx * (z.d - GAP - .2), z.ny * (z.d - GAP - .2)); if (on && (flat || g.t() < 4)) text(c, id === g.id ? 'Toi' : g.name(id), p.x, p.y + (flat ? Math.sign(p.y - this.cy) * 14 : 0), 13, id === g.id ? T.ink : COL[SLOT[id]], { w: 700, max: 84 });
    }
    for (const [i, b] of this.B) {
      const [x, y] = this.where(b, now), p = this.at(x, y), s = BR * 2 * R, w = b.path[0][2] - now, l = this.tail[i] ??= []; if (b.p < 0 && now > b.path.at(-1)[2]) continue; l.push(p); if (l.length > 7) l.shift();
      l.forEach((o, k) => { c.globalAlpha = k * .035; c.fillStyle = T.ink; c.beginPath(); c.arc(o.x, o.y, s * (.2 + k * .04), 0, 7); c.fill(); }); c.globalAlpha = 1;
      if (w > 0 && b.path[1]) { const n = this.at(b.path[1][0], b.path[1][1]), a = Math.atan2(n.y - p.y, n.x - p.x), r = s * (1.3 + Math.sin(now / 90) * .15); c.fillStyle = COL[1]; c.beginPath(); c.moveTo(p.x + Math.cos(a) * (r + 11), p.y + Math.sin(a) * (r + 11)); c.lineTo(p.x + Math.cos(a + .5) * r, p.y + Math.sin(a + .5) * r); c.lineTo(p.x + Math.cos(a - .5) * r, p.y + Math.sin(a - .5) * r); c.fill(); }
      c.save(); c.translate(p.x, p.y); c.rotate(now / 170 * (i % 2 ? -1 : 1)); block(c, -s / 2, -s / 2, s, BOMB); c.restore();
    }
  }
}

/* ---------- Ruche ---------- */
const HD = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], SEATS = [[0], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]];
/** Une case prise tient au moins ce temps-là. */
const HARD = 1500;
/** Plateau hexagonal, départ dans les coins : à trois, tout le monde est à égale distance de tout. */
export function hive(ids) {
  const R = ids.length < 3 ? 4 : 5, cells = [], ix = new Map(); for (let r = -R; r <= R; r++) for (let q = -R; q <= R; q++) if (Math.abs(q + r) <= R) { ix.set(q + '|' + r, cells.length); cells.push({ q, r, x: q + r / 2, y: r * .866 }); }
  const near = cells.map(e => HD.map(([a, b]) => ix.get((e.q + a) + '|' + (e.r + b))).filter(i => i !== undefined)), corner = [[0, R], [-R, R], [-R, 0], [0, -R], [R, -R], [R, 0]].map(([q, r]) => ix.get(q + '|' + r)), seat = SEATS[ids.length];
  const base = new Map(ids.map((id, i) => [id, corner[seat[i]]])), gold = new Set([ix.get('0|0'), ...corner.filter((_, i) => !seat.includes(i))]), own = new Int8Array(cells.length).fill(-1), lock = new Float64Array(cells.length); for (const [id, c] of base) own[c] = id; const bases = new Set(base.values());
  return {
    R, cells, near, base, bases, gold, own, lock, price: c => own[c] < 0 ? 1 : 2,
    /** Toute case voisine des miennes se prend, même à un autre, sauf sa base et ce qu'il vient de poser. */
    can(id, c, now = 1e15) { const o = own[c]; return o !== id && !bases.has(c) && !(o >= 0 && now < lock[c]) && near[c].some(n => own[n] === id); },
    /** La case passe à id. Ce que les autres n'ont plus relié à leur base tombe, puis les poches se remplissent. */
    take(id, c, now) { const was = own[c]; own[c] = id; lock[c] = now + HARD; const x = was < 0 ? [] : this.loose(was); for (const i of x) own[i] = -1; return { x, f: this.fill(id) }; },
    loose(id) { const seen = new Set([base.get(id)]), q = [...seen]; while (q.length) for (const n of near[q.pop()]) if (own[n] === id && !seen.has(n)) { seen.add(n); q.push(n); } const l = []; own.forEach((o, i) => { if (o === id && !seen.has(i)) l.push(i); }); return l; },
    /** Poches vides que seul ce joueur touche : elles sont à lui. */
    fill(id) {
      if (ids.length < 2) return []; const seen = new Set(), all = []; for (let i = 0; i < cells.length; i++) { if (own[i] >= 0 || seen.has(i)) continue; const l = [], q = [i]; let mine = true; seen.add(i); while (q.length) { const x = q.pop(); l.push(x); for (const n of near[x]) if (own[n] < 0) { if (!seen.has(n)) { seen.add(n); q.push(n); } } else if (own[n] !== id) mine = false; } if (mine) all.push(...l); }
      for (const c of all) own[c] = id; return all;
    },
    count() { const n = {}; own.forEach((o, i) => { if (o >= 0) n[o] = (n[o] ?? 0) + (gold.has(i) ? 3 : 1); }); return n; },
  };
}
export const ruche = {
  id: 'ruche', name: 'Ruche', rule: 'Prends les cases à côté des tiennes, même celles des autres. Coupées de leur base, elles tombent.', secs: 50, referee: true, trio: true,
  server(s) {
    const h = hive(s.ids), tally = () => { const n = h.count(); for (const i of s.ids) s.set(i, n[i] ?? 0); };
    return { init: tally, on(id, d) { const c = d.c; if (!Number.isInteger(c) || c < 0 || c >= h.cells.length) return; const now = s.now(); if (!h.can(id, c, now + 60)) { if (h.own[c] !== id) s.to(id, { no: c, w: h.own[c] }); return; } s.all({ c, w: id, t: Math.round(now), ...h.take(id, c, now) }); tally(); }, lost(id) { const x = []; h.own.forEach((o, i) => { if (o === id && !h.bases.has(i)) { h.own[i] = -1; x.push(i); } }); s.all({ x }); } };
  },
  client: g => new Hive(g),
  bot(b) {
    const h = hive(b.ids); let next = .6 + b.rng();
    return {
      on(_, d) { if (d.c !== undefined) { h.own[d.c] = d.w; h.lock[d.c] = d.t + HARD; } if (d.x) for (const c of d.x) h.own[c] = -1; if (d.f) for (const c of d.f) h.own[c] = d.w; },
      tick(t) {
        if (t < next || !b.live()) return; let best = -1, top = -1e9; const now = b.now();
        /** Combien de cases tomberaient si je prenais celle-ci. */
        const cut = c => { const o = h.own[c]; if (o < 0) return 0; h.own[c] = b.id; const n = h.loose(o).length; h.own[c] = o; return n; };
        for (let c = 0; c < h.cells.length; c++) { if (!h.can(b.id, c, now)) continue; const e = h.cells[c], v = (h.gold.has(c) ? 5 : 0) + (h.own[c] < 0 ? 2 : Math.min(8, cut(c)) * b.level * 1.3) + (h.R - Math.hypot(e.x, e.y)) * .3 + b.rng() * (5 - b.level * 3); if (v > top) { top = v; best = c; } }
        if (best < 0) { next = t + .4; return; } next = t + (1 - b.level * .42) * (.85 + b.rng() * .4) * (h.own[best] < 0 ? 1 : 1.7); b.send({ c: best });
      },
    };
  },
};
const hex = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };
class Hive {
  constructor(g) { this.g = g; this.h = hive(g.ids); this.pop = new Float64Array(this.h.cells.length); this.e = 3; this.gone = new Map(); this.hold = null; this.layout(); }
  layout() { const A = this.g.area, R = this.h.R, side = this.side = !!this.g.bar; this.w = Math.min((A.w - (side ? 90 : 16)) / (2 * R + 1), (A.h - (side ? 14 : 64)) / (R * 1.732 + 1.2)); this.cx = A.w / 2 - (side ? 24 : 0); this.cy = side ? A.y + A.h / 2 : A.y + (A.h - 54) * .47; }
  /** Réserve d'énergie : cinq alvéoles sous le plateau, ou debout à sa droite. */
  cellAt(i) { const R = this.h.R; return this.side ? { x: this.cx + (R + .5) * this.w + 40, y: this.cy + (2 - i) * 32 } : { x: this.g.W / 2 + (i - 2) * 31, y: this.cy + (R * .866 + 1.05) * this.w + 12 }; }
  at(i) { const e = this.h.cells[i]; return { x: this.cx + e.x * this.w, y: this.cy + e.y * this.w }; }
  pick(p) { let best = -1, top = this.w * .62; for (let i = 0; i < this.h.cells.length; i++) { const q = this.at(i), d = Math.hypot(p.x - q.x, p.y - q.y); if (d < top) { top = d; best = i; } } return best; }
  down(p) { this.hold = this.pick(p); this.first = true; this.grab(); } move(p) { if (this.hold === null) return; const c = this.pick(p); if (c !== this.hold) { this.hold = c; this.first = true; this.grab(); } } up() { this.hold = null; } cancel() { this.hold = null; }
  grab() {
    const { g, h, hold: c } = this; if (c === null || c < 0) return; if (!h.can(g.id, c, g.now())) { if (this.first && h.own[c] !== g.id) { g.sfx('tap', { rate: .7, vol: .5 }); this.no = { c, t: performance.now() }; } this.first = false; return; } // sinon la prise attend sous le doigt
    const k = h.price(c); if (this.e < k) { if (this.first) this.dry = performance.now(); this.first = false; return; } this.e -= k; const p = this.at(c), was = h.own[c]; h.own[c] = g.id; this.pop[c] = performance.now(); g.send({ c }); g.sfx('pop', { rate: 1 + (5 - this.e) * .08, vol: .8 }); g.buzz('click');
    if (was >= 0) { g.fx.burst(p.x, p.y, SLOT[was], 9, 210, this.w * .2); g.sfx('hit', { vol: .5 }); } if (h.gold.has(c)) { chord(3, 3, .8); g.gain(3, p.x, p.y - 14); }
  }
  on(_, d) {
    const { g, h } = this, now = performance.now(); if (d.x) for (const c of d.x) this.drop(c, now); if (d.no !== undefined) { h.own[d.no] = d.w; this.e = Math.min(5, this.e + (d.w < 0 ? 1 : 2)); this.pop[d.no] = now; g.sfx('bad', { vol: .6 }); return; } if (d.c === undefined) return;
    const mine = d.w === g.id, p = this.at(d.c); if (h.own[d.c] !== d.w) { if (h.own[d.c] === g.id) { g.sfx('steal', { vol: .7 }); g.buzz('twice'); g.fx.burst(p.x, p.y, SLOT[g.id], 9, 210, this.w * .2); } h.own[d.c] = d.w; this.pop[d.c] = now; } h.lock[d.c] = d.t + HARD;
    if (d.x.length) { g.sfx('drop', { vol: .8 }); if (mine) { g.buzz('heavy'); g.fx.text(p.x, p.y - 40, 'Coupé', { size: 28 }); } }
    if (d.f.length) { const o = h.cells[d.c]; for (const c of d.f) { h.own[c] = d.w; this.pop[c] = now + Math.hypot(h.cells[c].x - o.x, h.cells[c].y - o.y) * 45; } if (mine) { chord(2, Math.min(6, 2 + d.f.length), .9); g.buzz('heavy'); g.fx.shake(5); g.gain(d.f.length, p.x, p.y - 20, { size: 34 }); } else g.sfx('splash', { vol: .4 }); }
  }
  /** Une case coupée de sa base se décroche et tombe. */
  drop(c, now) { const { g, h } = this, o = h.own[c]; if (o < 0) return; const p = this.at(c); h.own[c] = -1; this.pop[c] = now; this.gone.set(c, { o, t: now + Math.random() * 160, x: p.x, y: p.y, v: (Math.random() - .5) * 120, a: (Math.random() - .5) * 5 }); if (o === g.id) { g.buzz('twice'); g.fx.shake(6); } }
  draw(c, dt) {
    const { g, h, w } = this, now = performance.now(), gn = g.now(), r = w / 1.732; if (g.live()) { this.e = Math.min(5, this.e + dt * 1.7); if (this.hold !== null) this.grab(); }
    h.cells.forEach((_, i) => {
      const p = this.at(i), o = h.own[i], k = clamp((now - this.pop[i]) / 190, 0, 1), dx = this.no?.c === i && now - this.no.t < 240 ? Math.sin((now - this.no.t) / 17) * 3 : 0, can = g.live() && h.can(g.id, i, gn), hard = o >= 0 && !h.bases.has(i) && h.near[i].some(n => h.own[n] >= 0 && h.own[n] !== o) ? clamp((h.lock[i] - gn) / HARD, 0, 1) : 0;
      if (o < 0 || k < 1) { c.fillStyle = can && o < 0 ? T.line : T.cell; hex(c, p.x + dx, p.y, r * .94); c.fill(); }
      if (o >= 0 && k > 0) { c.fillStyle = COL[SLOT[o]]; hex(c, p.x + dx, p.y, r * .94 * ease.back(k)); c.fill(); if (can && this.e >= 2) { c.fillStyle = T.bg; c.beginPath(); c.arc(p.x, p.y, r * .17, 0, 7); c.fill(); } if (hard > 0 && k >= 1) { c.globalAlpha = .75; c.strokeStyle = SLOT[o] === 3 || SLOT[o] === 4 ? '#16181D' : '#fff'; c.lineWidth = Math.max(1.5, r * .11); c.lineCap = 'round'; c.beginPath(); c.arc(p.x, p.y, r * .42, -Math.PI / 2, -Math.PI / 2 + hard * TAU); c.stroke(); c.globalAlpha = 1; } }
      if (h.gold.has(i)) { const s = r * (o < 0 ? .5 + Math.sin(now / 260) * .05 : .42); c.fillStyle = o < 0 ? COL[3] : SLOT[o] === 3 ? T.ink : '#fff'; c.beginPath(); c.moveTo(p.x, p.y - s); c.lineTo(p.x + s, p.y); c.lineTo(p.x, p.y + s); c.lineTo(p.x - s, p.y); c.fill(); }
      if (h.bases.has(i)) { c.lineWidth = Math.max(2, r * .16); c.strokeStyle = SLOT[o] === 3 || SLOT[o] === 4 ? '#16181D' : '#fff'; hex(c, p.x, p.y, r * .5); c.stroke(); }
    });
    for (const [i, e] of this.gone) { const u = (now - e.t) / 620; if (u >= 1) { this.gone.delete(i); continue; } const q = Math.max(0, u); c.save(); c.translate(e.x + e.v * q, e.y - 60 * q + 420 * q * q); c.rotate(e.a * q); c.globalAlpha = q > .6 ? (1 - q) / .4 : 1; c.fillStyle = COL[SLOT[e.o]]; hex(c, 0, 0, r * .94 * (1 - q * .3)); c.fill(); c.restore(); }
    if (g.t() < 1) for (const [id, i] of h.base) { const p = this.at(i); text(c, id === g.id ? 'Toi' : g.name(id), clamp(p.x, 34, g.W - 34), p.y + (p.y > this.cy ? 1 : -1) * r * 1.6, 14, COL[SLOT[id]], { w: 700 }); }
    const dry = this.dry && now - this.dry < 260 ? Math.sin((now - this.dry) / 17) * 4 : 0; for (let i = 0; i < 5; i++) { const e = this.cellAt(i), x = e.x + dry, y = e.y, k = clamp(this.e - i, 0, 1); c.fillStyle = T.cell; hex(c, x, y, 13); c.fill(); if (k > 0) { c.fillStyle = COL[SLOT[g.id]]; c.globalAlpha = k < 1 ? .45 : 1; hex(c, x, y, 13 * k); c.fill(); c.globalAlpha = 1; } }
  }
}

/* ---------- Ronde ---------- */
const RW = 11, RH = 15, TURN = 10, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const go = (c, d) => { if (d < 0) return -1; const x = c % RW + DX[d], y = (c / RW | 0) + DY[d]; return x < 0 || y < 0 || x >= RW || y >= RH || (x % 2 && y % 2) ? -1 : y * RW + x; };
const far = (a, b) => Math.abs(a % RW - b % RW) + Math.abs((a / RW | 0) - (b / RW | 0));
/** Pas d'un poursuivant : il accélère quand sa proie est toute proche, sinon personne n'attrape personne. */
const PACE = 140, HOT = 114, close = (c, p) => p !== undefined && far(c, p) <= 5;
/** Qui je poursuis, qui me poursuit. Le sens s'inverse toutes les dix secondes ; à deux, on échange les rôles. */
export function roles(ids, id, t) {
  const n = ids.length, i = ids.indexOf(id), k = Math.max(0, Math.floor(t / TURN)); if (n < 2 || i < 0) return { prey: null, wolf: null }; if (n === 2) return k % 2 === i ? { prey: ids[1 - i], wolf: null } : { prey: null, wolf: ids[1 - i] };
  const d = k % 2 ? n - 1 : 1; return { prey: ids[(i + d) % n], wolf: ids[(i + n - d) % n] };
}
const seats = ids => ids.map((id, i) => { const n = ids.length, a = i * TAU / n - (n === 2 ? 0 : Math.PI / 2), e = (v, m) => clamp(Math.round(v / 2) * 2, 0, m); return [id, e((RH - 1) / 2 + Math.sin(a) * RH * .42, RH - 1) * RW + e((RW - 1) / 2 + Math.cos(a) * RW * .42, RW - 1)]; });
export const ronde = {
  id: 'ronde', name: 'Ronde', rule: 'Attrape celui que tu poursuis, fuis celui qui te suit. Puis tout s\'inverse.', secs: 60, referee: true, trio: true,
  server(s) {
    const pos = new Map(seats(s.ids)), safe = {}; let gifts = [], next = 4; const say = () => s.all({ b: gifts });
    return {
      on(id, d) {
        if (d.x !== undefined) {
          const p = d.x, now = s.now(); if (roles(s.alive(), id, s.t()).prey !== p || now < (safe[p] ?? 0) || far(pos.get(id), pos.get(p)) > 2) return; s.add(id, 3); if (s.score[p] > 0) s.add(p, -1);
          let best = 0, top = -1; for (let y = 0; y < RH; y += 2) for (let x = 0; x < RW; x += 2) { const c = y * RW + x, q = Math.min(...[...pos].filter(([i]) => i !== p).map(([, o]) => far(c, o))) + s.rng(); if (q > top) { top = q; best = c; } }
          pos.set(p, best); safe[p] = now + 2200; s.all({ k: id, x: p, at: best, safe: safe[p] }); return;
        }
        const c = d.c; if (!Number.isInteger(c) || c < 0 || c >= RW * RH) return; pos.set(id, c); s.all({ c, w: id }); const i = gifts.indexOf(c); if (i >= 0) { gifts.splice(i, 1); if (s.ids.length < 2) s.add(id, 1); s.all({ z: id }); say(); }
      },
      tick(t) { if (t > next && gifts.length < (s.ids.length > 3 ? 3 : 2)) { next = t + 3; let c; do c = s.rng.int(RW * RH); while ((c % RW) % 2 && (c / RW | 0) % 2 || gifts.includes(c)); gifts.push(c); say(); } },
    };
  },
  client: g => new Chase(g),
  bot(b) {
    const pos = new Map(seats(b.ids)); let c = pos.get(b.id), d = -1, at = 0, gifts = [], fast = 0, safe = {}, ask = 0;
    const map = from => { const m = new Int16Array(RW * RH).fill(99), q = [from]; m[from] = 0; for (let i = 0; i < q.length; i++) for (let k = 0; k < 4; k++) { const n = go(q[i], k); if (n >= 0 && m[n] === 99) { m[n] = m[q[i]] + 1; q.push(n); } } return m; };
    return {
      on(_, m) { if (m.c !== undefined) pos.set(m.w, m.c); if (m.b) gifts = m.b; if (m.z === b.id) fast = b.now() + 2600; if (m.k !== undefined) { pos.set(m.x, m.at); safe[m.x] = m.safe; if (m.x === b.id) { c = m.at; d = -1; at = b.t() + .7; } } },
      tick(t) {
        if (!b.live()) return; const { prey, wolf } = roles([b.id, ...b.foes()].sort((x, y) => b.ids.indexOf(x) - b.ids.indexOf(y)), b.id, t), now = b.now(); if (prey !== null && far(c, pos.get(prey)) <= 1 && now > (safe[prey] ?? 0) && now > ask) { ask = now + 300; b.send({ x: prey }); } at ||= t;
        while (t >= at) {
          const P = prey !== null ? map(pos.get(prey)) : null, V = wolf !== null ? map(pos.get(wolf)) : null, G = gifts.length ? map(gifts[0]) : null; let best = -1, top = -1e9;
          for (let k = 0; k < 4; k++) { const n = go(c, k); if (n < 0) continue; const v = (P ? -P[n] * 1.2 : 0) + (V && V[n] < 7 ? V[n] * 2.2 : 0) - (G && G[n] < 8 ? G[n] * .6 : 0) + (k === d ? .5 : 0) - (k === (d + 2) % 4 && d >= 0 ? .8 : 0) + b.rng() * (3.4 - b.level * 3); if (v > top) { top = v; best = k; } }
          at += (now < fast ? .1 : prey !== null && close(c, pos.get(prey)) ? .122 : .148) * (1.25 - b.level * .25); if (best < 0) continue; d = best; c = go(c, d); pos.set(b.id, c); b.send({ c });
        }
      },
    };
  },
};
class Chase {
  constructor(g) { this.g = g; this.p = new Map(seats(g.ids).map(([id, c]) => [id, { a: c, c, t: 0, ms: 140, safe: 0 }])); this.want = -1; this.d = -1; this.b = []; this.k = 0; this.sw = new Swipe(d => { this.want = this.lie ? 3 - d : d; g.buzz('tick'); }, 13); this.layout(); }
  /** En largeur, le plateau se couche et les deux étiquettes passent à droite. */
  layout() {
    const A = this.g.area, lie = this.lie = !!this.g.bar; this.nx = lie ? RH : RW; this.ny = lie ? RW : RH;
    if (lie) { this.q = Math.min((A.w - 158) / RH, (A.h - 10) / RW); this.x = (A.w - this.q * RH - 144) / 2; this.y = A.y + (A.h - this.q * RW) / 2; return; }
    this.q = Math.min((A.w - 18) / RW, (A.h - 50) / RH); this.x = (A.w - this.q * RW) / 2; this.y = A.y + 42 + (A.h - 50 - this.q * RH) * .4;
  }
  /** Centre d'une case, colonnes et lignes fractionnaires admises. */
  pt(x, y) { return { x: this.x + ((this.lie ? y : x) + .5) * this.q, y: this.y + ((this.lie ? x : y) + .5) * this.q }; }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up() { this.sw.up(); } key(e) { this.sw.key(e); } cancel() { this.sw.up(); }
  who() { const g = this.g; return roles(g.ids.filter(i => !g.outs.includes(i)), g.id, g.t()); }
  spot(p, now) { const f = p.t ? clamp((now - p.t) / p.ms, 0, 1) : 1; return this.pt(lerp(p.a % RW, p.c % RW, f), lerp(p.a / RW | 0, p.c / RW | 0, f)); }
  on(_, d) {
    const g = this.g, now = performance.now();
    if (d.b) { if (d.b.length > this.b.length) g.sfx('pop', { rate: 1.3, vol: .4 }); this.b = d.b; } if (d.z !== undefined) { const p = this.p.get(d.z); p.fast = now + 2600; if (d.z === g.id) { g.sfx('done', { rate: 1.3, vol: .7 }); g.buzz('heavy'); } }
    if (d.c !== undefined && d.w !== g.id) { const p = this.p.get(d.w); if (p) { p.a = p.c; p.c = d.c; p.ms = clamp(p.t ? now - p.t : 148, 90, 160); p.t = now; } }
    if (d.k !== undefined) {
      const p = this.p.get(d.x), o = this.spot(p, now); g.fx.burst(o.x, o.y, SLOT[d.x], 24, 320, 11); g.fx.ring(o.x, o.y, this.q * 3, SLOT[d.k]); Object.assign(p, { a: d.at, c: d.at, t: 0, safe: d.safe }); if (d.x === g.id) { this.want = this.d = -1; this.wait = now + 500; g.sfx('crash'); g.buzz('fall'); g.fx.shake(16); }
      else if (d.k === g.id) { chord(4, 4, .9); g.buzz('heavy'); g.gain(3, o.x, o.y - 10, { size: 36 }); } else g.sfx('hit', { vol: .4 });
    }
  }
  walk(now) {
    const g = this.g, me = this.p.get(g.id); if (!me || now < (this.wait ?? 0)) return; let n = 0;
    while (now >= me.t + me.ms && n++ < 6) { let d = this.want, c = go(me.c, d); if (c < 0) { d = this.d; c = go(me.c, d); } if (c < 0) { me.a = me.c; return; } this.d = d; const late = me.t && now - me.t - me.ms < 40 ? me.t + me.ms : now; me.a = me.c; me.c = c; const { prey } = this.who(); this.hot = prey !== null && g.now() > this.p.get(prey).safe && close(c, this.p.get(prey).c); me.ms = now < (me.fast ?? 0) ? 96 : this.hot ? HOT : PACE; me.t = late; g.send({ c }); }
  }
  draw(c) {
    const g = this.g, q = this.q, now = performance.now(), t = g.t(), { prey, wolf } = this.who(), k = Math.max(0, Math.floor(t / TURN)); if (g.live()) {
      this.walk(now); const a = this.p.get(g.id), b = prey !== null && this.p.get(prey); if (b && g.now() > b.safe && now > (this.ask ?? 0)) { const m = this.spot(a, now), o = this.spot(b, now); if (Math.hypot(m.x - o.x, m.y - o.y) < q * .8) { this.ask = now + 220; g.send({ x: prey }); } }
      if (k !== this.k) { this.k = k; g.sfx('warn'); g.buzz('heavy'); g.fx.text(this.x + q * this.nx / 2, this.y + q * this.ny * .4, g.ids.length === 2 ? (prey !== null ? 'Attrape' : 'Fuis') : 'Demi-tour', { size: 42, dur: 1.2 }); }
    }
    const soon = g.live() && TURN - t % TURN < 2 && t < 60 - TURN && t * 5 % 1 < .5, chip = (x, w, s, id, y = this.y - 40) => { c.fillStyle = soon ? COL[3] : T.panel; rrect(c, x, y, w, 32, 9); c.fill(); block(c, x + 5, y + 5, 22, SLOT[id]); text(c, `${s} ${g.name(id)}`, x + 34, y + 17, 15, soon ? '#16181D' : T.ink, { w: 700, al: 'left', max: w - 42 }); };
    if (this.lie) { const x = this.x + q * RH + 14, m = this.y + q * RW / 2; if (prey !== null) chip(x, 130, 'Attrape', prey, wolf === null ? m - 16 : m - 38); if (wolf !== null) chip(x, 130, 'Fuis', wolf, prey === null ? m - 16 : m + 6); } else if (prey !== null || wolf !== null) { const w = (q * RW - 8) / 2; if (prey !== null) chip(this.x, wolf === null ? w * 2 + 8 : w, 'Attrape', prey); if (wolf !== null) chip(prey === null ? this.x : this.x + w + 8, prey === null ? w * 2 + 8 : w, 'Fuis', wolf); }
    c.fillStyle = T.panel; rrect(c, this.x - 4, this.y - 4, q * this.nx + 8, q * this.ny + 8, 10); c.fill(); c.fillStyle = T.line; for (let y = 1; y < RH; y += 2) for (let x = 1; x < RW; x += 2) { const p = this.pt(x, y); rrect(c, p.x - q / 2 + 1, p.y - q / 2 + 1, q - 2, q - 2, q * .18); c.fill(); }
    for (const b of this.b) { const { x, y } = this.pt(b % RW, b / RW | 0), s = q * (.36 + Math.sin(now / 150) * .03); c.fillStyle = COL[3]; c.beginPath(); c.moveTo(x + s * .25, y - s); c.lineTo(x - s * .7, y + s * .15); c.lineTo(x - s * .05, y + s * .15); c.lineTo(x - s * .25, y + s); c.lineTo(x + s * .7, y - s * .15); c.lineTo(x + s * .05, y - s * .15); c.fill(); }
    for (const [id, p] of [...this.p].sort(([a]) => a === g.id ? 1 : -1)) {
      if (g.outs.includes(id)) continue; const o = this.spot(p, now), sf = g.now() < p.safe; if (p.t && p.ms < 128 && now - p.t < 260) { const a = this.pt(p.a % RW, p.a / RW | 0), b = this.pt(p.c % RW, p.c / RW | 0), dx = o.x - (b.x - a.x) * .9, dy = o.y - (b.y - a.y) * .9; c.globalAlpha = .4; c.strokeStyle = COL[SLOT[id]]; c.lineCap = 'round'; c.lineWidth = q * .62; c.beginPath(); c.moveTo(dx, dy); c.lineTo(o.x, o.y); c.stroke(); } // élan
      c.globalAlpha = sf && now / 110 % 2 < 1 ? .35 : 1;
      if (id === wolf) { c.fillStyle = COL[1]; c.beginPath(); for (let i = 0; i < 18; i++) { const a = i * TAU / 18 + now / 500, r = q * (i % 2 ? .52 : .74); c.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); } c.fill(); }
      if (id === prey) { c.strokeStyle = T.ink; c.lineWidth = q * .09; const r = q * (.7 + Math.sin(now / 120) * .06); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(o.x, o.y, r, i * TAU / 4 + .3 + now / 700, (i + 1) * TAU / 4 - .3 + now / 700); c.stroke(); } }
      c.fillStyle = T.ink; c.beginPath(); c.arc(o.x, o.y, q * .5, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(o.x, o.y, q * .39, 0, 7); c.fill(); if (now < (p.fast ?? 0)) { c.strokeStyle = COL[3]; c.lineWidth = q * .1; c.beginPath(); c.arc(o.x, o.y, q * .5, 0, 7); c.stroke(); }
      if (t < 2 || id === g.id && this.want < 0) text(c, id === g.id ? 'Toi' : g.name(id), clamp(o.x, 30, g.W - 30), o.y - q * .95, 14, T.ink, { w: 700 }); c.globalAlpha = 1;
    }
  }
}

/* ---------- Bluff ---------- */
const BLUFFS = 9;
export const bluff = {
  id: 'bluff', name: 'Bluff', rule: 'Choisis un nombre en secret. À deux dessus, personne ne l\'a.', secs: 0, referee: true, rounds: true, trio: true,
  server(s) {
    const m = s.ids.length + 2; let r = -1, v = [], pick = {}, open = false, end = 0; const fresh = () => { let x; do x = 1 + s.rng.int(8); while (v.includes(x)); return x; }; for (let i = 0; i < m; i++) v[i] = fresh();
    const begin = () => { if (++r >= BLUFFS || !s.alive().length) return s.end(.2); pick = {}; open = true; end = Math.max(s.now(), s.at) + (r ? 7000 : 9000); s.all({ r, v, end }); };
    const show = () => {
      if (!open) return; open = false; const by = v.map((_, i) => s.ids.filter(id => pick[id] === i)); s.all({ rev: pick, v }); s.after(.75, () => by.forEach((l, i) => l.length === 1 && s.add(l[0], v[i])));
      s.after(2.5, () => { v = v.map((x, i) => by[i].length ? 0 : Math.min(15, x + 2)); for (let i = 0; i < m; i++) if (!v[i]) v[i] = fresh(); begin(); });
    };
    const all = () => open && s.alive().every(i => pick[i] !== undefined) && s.after(.3, show);
    return { init: begin, lost: all, on(id, d) { if (!open || d.r !== r || pick[id] !== undefined || !Number.isInteger(d.p) || d.p < 0 || d.p >= m) return; pick[id] = d.p; s.all({ in: id }); all(); }, tick() { if (open && s.now() > end + 250) show(); } };
  },
  client: g => new Bluff(g),
  bot(b) { let r = -1, v = [], at = 1e15; return { on(_, d) { if (d.r !== undefined) { r = d.r; v = d.v; at = Math.max(b.now(), b.at) + 900 + b.rng() * 2600; } }, tick() { if (b.now() < at) return; at = 1e15; const w = v.map(x => x ** (1.3 - b.level * .5)), t = w.reduce((p, q) => p + q, 0); let k = b.rng() * t, i = 0; while (i < v.length - 1 && (k -= w[i]) > 0) i++; b.send({ r, p: i }); } }; },
};
class Bluff {
  constructor(g) { this.g = g; this.v = []; this.r = -1; this.in = new Set(); }
  layout() { const A = this.g.area, m = this.g.ids.length + 2, cols = this.g.bar ? m < 6 ? m : Math.ceil(m / 2) : m < 5 ? 2 : 3, rows = Math.ceil(m / cols); this.cols = cols; this.q = Math.min((A.w - 32) / cols, (A.h - 96) / rows, 150); this.y = A.y + 62 + Math.max(0, A.h - 96 - this.q * rows) * .35; this.rows = rows; }
  box(i) { const n = this.v.length || this.g.ids.length + 2, row = i / this.cols | 0, k = Math.min(this.cols, n - row * this.cols), x = (this.g.W - k * this.q) / 2 + (i % this.cols) * this.q; return { x, y: this.y + row * this.q, cx: x + this.q / 2, cy: this.y + (row + .5) * this.q }; }
  seat(id) { const g = this.g, n = g.ids.length, w = Math.min(64, (g.W - 24) / n); return { x: g.W / 2 + (g.ids.indexOf(id) - (n - 1) / 2) * w, y: g.area.y + 22 }; }
  on(_, d) {
    const g = this.g, now = performance.now(); if (d.r !== undefined) { this.old = this.v; Object.assign(this, { r: d.r, v: d.v, end: d.end, in: new Set(), mine: null, rev: null, born: now, done: false }); this.layout(); if (d.r) g.sfx('swish', { vol: .5 }); g.side = `${d.r + 1} sur ${BLUFFS}`; }
    if (d.in !== undefined) { this.in.add(d.in); if (d.in !== g.id) g.sfx('tick', { vol: .6 }); } if (d.rev) { this.rev = d.rev; this.rt = now; this.done = false; g.sfx('swish'); }
  }
  down(p) {
    const g = this.g; if (this.rev || this.mine !== null || this.r < 0) return; const i = this.v.findIndex((_, i) => { const b = this.box(i); return p.x >= b.x && p.x < b.x + this.q && p.y >= b.y && p.y < b.y + this.q; }); if (i < 0) return;
    this.mine = i; this.mt = performance.now(); g.send({ r: this.r, p: i }); g.sfx('place'); g.buzz('click');
  }
  draw(c) {
    const { g, q } = this, now = performance.now(); if (this.r < 0) return; const e = this.rev ? now - this.rt : -1, on = i => g.ids.filter(id => this.rev?.[id] === i), hit = e > 700;
    if (hit && !this.done) { this.done = true; let good = 0, bad = 0; this.v.forEach((x, i) => { const l = on(i), b = this.box(i); if (l.length === 1) { g.gain(x, b.cx, b.cy - q * .2, { size: l[0] === g.id ? 44 : 26, color: g.color(l[0]) }); if (l[0] === g.id) good = x; } if (l.length > 1) { bad = 1; for (const id of l) g.fx.burst(b.cx, b.cy, SLOT[id], 12, 280, 12); if (l.includes(g.id)) bad = 2; } }); if (bad) { g.sfx('crash', { vol: bad > 1 ? 1 : .5 }); g.fx.shake(bad > 1 ? 14 : 5); if (bad > 1) g.buzz('fall'); } if (good) { chord(2, Math.min(6, 2 + (good / 3 | 0)), .9); g.buzz('heavy'); } }
    this.v.forEach((x, i) => {
      const b = this.box(i), k = ease.back(clamp((now - this.born - i * 45) / 260, 0, 1)), l = hit ? on(i) : [], up = this.old?.[i] && x === Math.min(15, this.old[i] + 2), z = q * k * (this.mine === i && !this.rev ? .94 : 1), dx = l.length > 1 && e < 1000 ? Math.sin(e / 16) * 6 : 0; if (k <= 0) return;
      const own = l.length === 1 ? SLOT[l[0]] : 0; c.fillStyle = own ? COL[own] : this.mine === i ? T.ink : T.panel; c.globalAlpha = l.length > 1 ? .4 : 1; rrect(c, b.cx - z / 2 + 5 + dx, b.cy - z / 2 + 5, z - 10, z - 10, q * .14); c.fill();
      text(c, String(x), b.cx + dx, b.cy + (this.rev ? -q * .1 : 2), q * .42 * k, own ? (own === 3 || own === 4 ? '#16181D' : '#fff') : this.mine === i ? T.bg : T.ink, { w: 800 }); if (up && !this.rev && now - this.born < 1500) text(c, '+2', b.cx + q * .3, b.cy - q * .3, q * .14, COL[1], { w: 800 }); c.globalAlpha = 1;
    });
    for (const id of g.ids) {
      if (g.outs.includes(id)) continue; const s = this.seat(id), i = this.rev?.[id], z = 30; if (i === undefined) { const k = this.in.has(id) || id === g.id && this.mine !== null; block(c, s.x - z / 2, s.y - z / 2, z, SLOT[id], k ? 1 : .8, k ? 1 : .35); if (k) { c.strokeStyle = SLOT[id] === 3 || SLOT[id] === 4 ? '#16181D' : '#fff'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x - 6, s.y); c.lineTo(s.x - 1, s.y + 5); c.lineTo(s.x + 7, s.y - 5); c.stroke(); } continue; }
      const l = on(i), b = this.box(i), j = l.indexOf(id), f = ease.io(clamp((e - 80 - j * 60) / 480, 0, 1)), w = Math.min(34, (q - 16) / l.length), x = lerp(s.x, b.cx + (j - (l.length - 1) / 2) * w, f), y = lerp(s.y, b.cy + q * .26, f) - Math.sin(f * 3.14) * 24; block(c, x - z / 2, y - z / 2, z, SLOT[id]);
    }
    if (!this.rev) { const k = clamp((this.end - g.now()) / 7000, 0, 1), w = Math.min(g.W - 60, 300), y = this.y + this.rows * q + 14; c.fillStyle = T.cell; rrect(c, (g.W - w) / 2, y, w, 8, 4); c.fill(); if (k > .01) { c.fillStyle = k < .3 ? COL[1] : T.ink; rrect(c, (g.W - w * k) / 2, y, w * k, 8, 4); c.fill(); } }
  }
}

/* ---------- La corde ---------- */
export const BEATS = (() => { const l = []; let t = 1.2, p = .84; while (t < 75) { l.push(t); t += p; p = Math.max(.48, p - .0055); } return l; })();
const beat = t => { let k = 0; while (k < BEATS.length - 1 && Math.abs(BEATS[k + 1] - t) <= Math.abs(BEATS[k] - t)) k++; return k; };
const pull = (n, i) => { const a = Math.PI / 2 + i * TAU / n; return [Math.cos(a), Math.sin(a)]; };
export const corde = {
  id: 'corde', name: 'La corde', rule: 'Touche quand les deux carrés se rejoignent. Le bloc vient vers toi.', secs: 60, referee: true, trio: true,
  server(s) {
    let x = 0, y = 0, hold = false, dirty = false; const last = {}, n = s.ids.length;
    return {
      on(id, d) {
        const k = d.k; if (hold || !Number.isInteger(k) || last[id] >= k) return; last[id] = k; const f = .075 * (1 + clamp(s.t(), 0, 60) / 45) * clamp(+d.q || 0, 0, 5), u = pull(n, s.ids.indexOf(id)); if (!f) return; x += u[0] * f; y += u[1] * f; const r = Math.hypot(x, y); if (r > 1) { x /= r; y /= r; } dirty = true;
        const w = s.ids.find((_, i) => { const v = pull(n, i); return x * v[0] + y * v[1] > .94; }); if (w === undefined) return; hold = true; dirty = false; s.add(w, 1); s.all({ won: w, p: [x, y] }); s.after(1.5, () => { x = y = 0; hold = false; s.all({ p: [0, 0], go: 1 }); });
      },
      tick() { if (dirty) { dirty = false; s.all({ p: [+x.toFixed(3), +y.toFixed(3)] }); } },
      /** Au gong, le point va à celui dont le bloc est le plus près. */
      bell() { if (hold || Math.hypot(x, y) < .08) return; const l = s.alive().map(i => { const v = pull(n, s.ids.indexOf(i)); return [x * v[0] + y * v[1], i]; }).sort((a, b) => b[0] - a[0]); if (l[0] && l[0][0] - (l[1]?.[0] ?? -1) > .04) { s.add(l[0][1], 1); s.all({ won: l[0][1], p: [x, y] }); } },
    };
  },
  client: g => new Rope(g),
  bot(b) { let k = 0, run = 0, late = b.rng() * .1; return { tick(t) { while (k < BEATS.length && t > BEATS[k] + late) { const r = b.rng() + (b.level - .55) * .55, q = r > .72 ? 3 : r > .34 ? 2 : r > .12 ? 1 : 0; run = q === 3 ? run + 1 : 0; b.send({ k, q: q + (q ? Math.min(2, run * .5) : 0) }); k++; late = b.rng() * .08; } } }; },
};
class Rope {
  constructor(g) { this.g = g; this.me = turnTo(g.ids, g.id); this.x = this.y = this.X = this.Y = 0; this.run = 0; this.last = -1; this.k = 0; this.tug = {}; }
  layout() {
    const A = this.g.area; if (this.g.bar) { const P = this.pad = clamp(A.h * .26, 78, 130); this.px = A.w - Math.max(P * .9, A.w * .17); this.py = A.y + A.h / 2; this.r = Math.min((A.h - 92) / 2, (this.px - P * .8 - 90) / 2, 230); this.cx = (this.px - P / 2) / 2; this.cy = A.y + A.h / 2 - (this.g.ids.length % 2 ? this.r * .1 : 0); return; }
    this.px = A.w / 2; this.pad = clamp(A.h * .15, 62, 92); this.py = A.y + A.h - this.pad * 1.25; this.r = Math.min(A.w * .36, (A.h - this.pad * 2.7 - 50) / 2); this.cx = A.w / 2; this.cy = A.y + 26 + this.r + Math.max(0, A.h - this.pad * 2.7 - 50 - 2 * this.r) * .4;
  }
  spin(x, y) { const a = -this.me * TAU / this.g.ids.length, k = Math.cos(a), s = Math.sin(a); return { x: this.cx + (x * k - y * s) * this.r, y: this.cy + (x * s + y * k) * this.r }; }
  key(e) { if (e.key === ' ') this.down(); }
  down() {
    const g = this.g, t = g.t() - .02, k = beat(t); if (k <= this.last) return; this.last = k; const d = Math.abs(t - BEATS[k]), q = d < .055 ? 3 : d < .1 ? 2 : d < .155 ? 1 : 0; this.run = q === 3 ? this.run + 1 : 0; this.res = { q, t: performance.now() };
    if (!q) { g.sfx('bad', { vol: .6 }); g.buzz('twice'); } else { g.note((q - 1) * 2 + Math.min(this.run, 6), { vol: .95 }); g.buzz(q > 2 ? 'heavy' : 'click'); if (q > 2) { g.fx.ring(this.px, this.py, this.pad, SLOT[g.id]); g.fx.text(this.px, this.py - this.pad * .7, this.run > 1 ? 'Parfait x' + this.run : 'Parfait', { size: 20 + Math.min(this.run, 6) * 2 }); } }
    g.send({ k, q: q + (q ? Math.min(2, this.run * .5) : 0) });
  }
  on(_, d) {
    const g = this.g; if (d.p) { this.X = d.p[0]; this.Y = d.p[1]; } if (d.go) this.won = null;
    if (d.won !== undefined) { this.won = d.won; const u = pull(g.ids.length, g.ids.indexOf(d.won)), p = this.spin(u[0], u[1]); g.fx.burst(p.x, p.y, SLOT[d.won], 30, 380, 12); g.fx.ring(p.x, p.y, 120, SLOT[d.won]); if (d.won === g.id) { chord(3, 5, .9); g.buzz('heavy'); g.gain(1, p.x, p.y - 40, { size: 40 }); } else g.sfx('hit', { vol: .7 }); }
  }
  draw(c, dt) {
    const g = this.g, t = g.t(), n = g.ids.length, now = performance.now(), f = Math.min(1, dt * 14); this.x += (this.X - this.x) * f; this.y += (this.Y - this.y) * f; const o = this.spin(this.x, this.y);
    while (this.k < BEATS.length && t > BEATS[this.k] - .05 && !g.over) { if (t < BEATS[this.k] + .1) sfx('tick', { when: Math.max(0, BEATS[this.k] - t) + .0001, rate: this.k % 4 ? .9 : 1.25, vol: .7 }); this.k++; }
    const b = beat(t), near = Math.max(0, 1 - Math.abs(t - BEATS[b]) / .16); c.strokeStyle = T.cell; c.lineWidth = 6 + near * 5; c.beginPath(); c.arc(this.cx, this.cy, this.r, 0, 7); c.stroke();
    g.ids.forEach((id, i) => { const u = pull(n, i), p = this.spin(...u), s = clamp(this.r * .32, 30, 46), dead = g.outs.includes(id); c.globalAlpha = dead ? .3 : 1; c.strokeStyle = COL[SLOT[id]]; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(p.x, p.y); c.stroke(); c.fillStyle = T.bg; rrect(c, p.x - s / 2 - 5, p.y - s / 2 - 5, s + 10, s + 10, 12); c.fill(); block(c, p.x - s / 2, p.y - s / 2, s, SLOT[id]); if (id !== g.id) text(c, g.name(id), clamp(p.x, 38, g.W - 38), p.y + (p.y > this.cy ? 1 : -1) * (s / 2 + 14), 13, T.ink, { max: 90 }); c.globalAlpha = 1; });
    const s = clamp(this.r * .4, 38, 58) * (1 + near * .07); c.save(); c.translate(o.x, o.y); c.rotate(this.x * .5); block(c, -s / 2, -s / 2, s, this.won != null ? SLOT[this.won] : BOMB); c.restore();
    // Le carré qui se referme en mesure
    const P = this.pad, q = this.res && now - this.res.t < 200 ? this.res.q : null, sq = (z, col, w, a) => { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; rrect(c, this.px - z / 2, this.py - z / 2, z, z, 12); c.stroke(); c.globalAlpha = 1; };
    c.fillStyle = q === null ? T.panel : q ? COL[SLOT[g.id]] : T.cell; const z = P * (q ? 1.08 : 1); rrect(c, this.px - z / 2, this.py - z / 2, z, z, 12); c.fill(); sq(P, T.ink, 4, 1);
    for (let i = this.last + 1; i < BEATS.length; i++) { const d = BEATS[i] - t; if (d > 1.25) break; if (d < -.12) continue; sq(P * (1 + Math.max(-.06, d) * 1.9), T.ink, 3.2, clamp(1.15 - d, .1, 1) * (d < 0 ? .4 : 1)); }
    if (t < BEATS[2]) text(c, 'Touche en mesure', this.px, this.py, P * .1 + 5, T.sub, { max: P - 10 });
  }
}
