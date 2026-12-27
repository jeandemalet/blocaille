// Racines : un seul terrain. On tire une racine d'un bulbe à l'autre, elle nourrit les siens et vide les autres, et on la tranche quand il faut.
import { T, COL, SLOT, text, shade, onColor } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { reel } from '../core/ring.js';
import { box, dot, line } from '../core/mini.js';
import { q as Q, l as L } from '../core/art.js';

const W0 = 100, H0 = 146, SECS = 80, GROW = 34, COST = .2, REACH = 56, BACK = 2.5, SCISSORS = 7, RUSH = 60, hyp = Math.hypot;
/** Trois tailles : largeur, plein, pousse par seconde, racines à la fois, points. */
const TAILLE = [{ z: 9.5, cap: 40, pousse: .95, bras: 1, pts: 8 }, { z: 12.5, cap: 60, pousse: 1.35, bras: 2, pts: 14 }, { z: 16, cap: 90, pousse: 2, bras: 3, pts: 24 }];
/** Le trait a-b passe-t-il à moins de m du trait c-d ? */
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const near = (a, b, p) => { const x = b[0] - a[0], y = b[1] - a[1], k = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1), 0, 1); return [hyp(a[0] + x * k - p[0], a[1] + y * k - p[1]), k]; };

/** Le terrain, le même pour tous : des bulbes écartés, trois tailles, et des rochers qu'aucune racine ne traverse. */
class Terrain {
  constructor(seed, ids) {
    const r = rng(mix(seed, 9700)), n = ids.length, N = Math.min(22, 9 + n * 2 + r.int(3)), way = r.int(5), l = []; let gap = 25;
    const spot = () => { const x = 10 + r() * 80, y = 11 + r() * 124, dx = (x - 50) / 50, dy = (y - 73) / 73, d = hyp(dx, dy); if (way === 1 && d < .42) return null; if (way === 2 && Math.abs(dy) < .16 && Math.abs(dx) > .3) return null; if (way === 3 && Math.abs(Math.abs(dy) - .5) < .13 && Math.abs(dx) < .45) return null; return [x, y]; };
    for (let i = 0; i < 1400 && l.length < N; i++) { if (i % 90 === 89) gap *= .94; const p = spot(); if (p && l.every(q => hyp(q[0] - p[0], q[1] - p[1]) > gap)) l.push(p); } this.l = l.map(([x, y], i) => ({ i, x, y, z: r() < .5 ? 0 : 1, o: null, n: 5 + r.int(9) })); const far = (a, b) => hyp(a.x - b.x, a.y - b.y), mid = { x: 50, y: 73 };
    const S = [[...this.l].sort((a, b) => far(b, mid) - far(a, mid))[r.int(3)]]; while (S.length < n) S.push(this.l.filter(c => !S.includes(c)).reduce((a, c) => { const d = Math.min(...S.map(s => far(s, c))) + far(c, mid) * .15; return d > a[0] ? [d, c] : a; }, [-1])[1]); r.shuffle(S).forEach((c, i) => { c.o = ids[i]; c.n = 22; c.z = 1; });
    const free = this.l.filter(c => c.o === null).sort((a, b) => far(a, mid) - far(b, mid)); for (const c of free.slice(0, 1 + (n > 3) + (n > 5))) { c.z = 2; c.n = 20 + r.int(6); }
    this.rocks = []; for (let i = 0; i < 60 && this.rocks.length < 2 + r.int(3); i++) { const x = 14 + r() * 72, y = 16 + r() * 114, a = r() * Math.PI, d = 5 + r() * 7, A = [x - Math.cos(a) * d, y - Math.sin(a) * d], B = [x + Math.cos(a) * d, y + Math.sin(a) * d]; if (this.l.some(c => near(A, B, [c.x, c.y])[0] < 12) || this.rocks.some(o => near(...o, [x, y])[0] < 18)) continue; this.rocks.push([A, B]); if (this.l.some(c => this.voisins(c).length < 2)) this.rocks.pop(); }
    this.roots = new Map();
  }
  open(a, b) { const d = hyp(a.x - b.x, a.y - b.y); return a !== b && d <= REACH && !this.rocks.some(([p, q]) => cross([a.x, a.y], [b.x, b.y], p, q)) && !this.l.some(c => c !== a && c !== b && near([a.x, a.y], [b.x, b.y], [c.x, c.y])[0] < TAILLE[c.z].z * .62); }
  voisins(a) { return this.l.filter(b => this.open(a, b)); }
  from(i) { return [...this.roots.values()].filter(r => r.a === i); }
  len(a, b) { return hyp(a.x - b.x, a.y - b.y); }
  cost(a, b) { return Math.ceil(this.len(a, b) * COST); }
  /** De b, en suivant les racines de cette couleur, retombe-t-on sur a ? Pas de ronds : la sève tournerait sans fin. */
  loops(a, b, o) { const seen = new Set([b]), q = [b]; for (let h = 0; h < q.length; h++) for (const r of this.roots.values()) if (r.a === q[h] && r.o === o && !seen.has(r.b)) { if (r.b === a) return true; seen.add(r.b); q.push(r.b); } return false; }
  /** Peut-on tirer cette racine ? */
  may(a, b, o) { return a && b && a.o === o && this.open(a, b) && a.n > this.cost(a, b) + 1 && !this.from(a.i).some(r => r.b === b.i) && this.from(a.i).length < TAILLE[a.z].bras; }
  add(id, a, b, t) { const A = this.l[a], B = this.l[b], r = { id, a, b, o: A.o, t, L: this.len(A, B), m: this.cost(A, B) }; this.roots.set(id, r); return r; }
  grown(r, t) { return clamp((t - r.t) * GROW / r.L, 0, 1); }
  /** Un grand réseau pousse moins vite, bulbe par bulbe. */
  pousse(c, own, t) { return TAILLE[c.z].pousse * Math.min(1, (3.2 / own) ** .7) * (t > RUSH ? 1.5 : 1); }
  /** Ce qui coule : la pousse et ce qu'on reçoit partent dans les racines, ou restent dans le bulbe s'il n'en a pas. */
  flow(t) {
    const own = {}, out = new Map(), into = new Map(); for (const c of this.l) if (c.o !== null) own[c.o] = (own[c.o] ?? 0) + 1; for (const r of this.roots.values()) { (out.get(r.a) ?? out.set(r.a, []).get(r.a)).push(r); if (this.l[r.b].o === r.o && this.grown(r, t) >= 1) into.set(r.b, (into.get(r.b) ?? 0) + 1); }
    const got = new Map(), rate = new Map(), hit = new Map(), left = new Map(into), q = this.l.filter(c => c.o !== null && !into.get(c.i)); for (let h = 0; h < q.length; h++) { const c = q[h], f = this.pousse(c, own[c.o], t) + (got.get(c.i) ?? 0), l = (out.get(c.i) ?? []).filter(r => this.grown(r, t) >= 1); if (!l.length) { rate.set(c.i, f); continue; } for (const r of l) { const v = f / l.length, b = this.l[r.b]; r.v = v; if (b.o === r.o) { got.set(b.i, (got.get(b.i) ?? 0) + v); left.set(b.i, left.get(b.i) - 1); if (left.get(b.i) === 0) q.push(b); } else (hit.get(b.i) ?? hit.set(b.i, []).get(b.i)).push(r); } }
    return { rate, hit };
  }
  score(id) { let v = 0; for (const c of this.l) if (c.o === id) v += TAILLE[c.z].pts + c.n; return Math.floor(v); }
  /** Ce que l'hôte annonce. */
  hear(d) {
    if (d.r) { const [id, a, b, t] = d.r; this.l[a].n -= this.cost(this.l[a], this.l[b]); return this.add(id, a, b, t); } if (d.x) { const r = this.roots.get(d.x[0]); this.roots.delete(d.x[0]); return r; } if (d.o) { const [i, o, n] = d.o; Object.assign(this.l[i], { o, n }); } if (d.n) d.n.forEach((v, i) => { this.l[i].n = v; }); return null;
  }
}

/** Le coup d'un robot : tirer, trancher, ou rien. */
const think = (M, id, r, lv, t, can) => {
  const mine = M.l.filter(c => c.o === id); if (!mine.length) return null; const { hit } = M.flow(t);
  // Une racine tendue vers un bulbe presque vide : la trancher près de chez soi le fait tomber
  if (r() < lv) for (const e of M.roots.values()) if (e.o === id && M.grown(e, t) >= 1 && M.l[e.b].o !== id && M.l[e.b].n < e.m * .9) return { x: e.id, k: .08 };
  // Quelqu'un vide un de mes bulbes : les ciseaux
  if (can && r() < lv * .8) for (const c of mine) { const l = hit.get(c.i); if (l && c.n < 14) return { x: l.sort((a, b) => b.v - a.v)[0].id, k: .5 }; }
  let top = .15, best = null; for (const a of mine) { const danger = (hit.get(a.i)?.length ?? 0) * 8; for (const b of M.l) { if (!M.may(a, b, id) || a.n - M.cost(a, b) < 3 + danger) continue; let v; if (b.o === id) { if (M.loops(a.i, b.i, id)) continue; const front = M.voisins(b).some(c => c.o !== id && c.o !== null), back = !M.voisins(a).some(c => c.o !== id); if (!back && !hit.get(b.i)) continue; v = (hit.get(b.i) ? 1.2 : 0) + (front ? .7 : .2); } else v = TAILLE[b.z].pts / (6 + b.n * (b.o === null ? .9 : 1.05) + M.cost(a, b)) * (b.o === null ? 1 : 1.25) * (hit.get(b.i)?.some(e => e.o === id) ? 1.6 : 1); v += (r() - .5) * (1 - lv) * .9; if (v > top) { top = v; best = { a: a.i, b: b.i }; } } }
  if (best) return best; // Tout est pris : on relâche une racine qui ne sert plus
  for (const e of M.roots.values()) if (e.o === id && M.l[e.b].o === id && M.l[e.b].n > TAILLE[M.l[e.b].z].cap * .85 && r() < .4) return { x: e.id, k: .1 }; return null;
};

export const racines = {
  id: 'racines', name: 'Racines', cat: 'arenes', trio: true, referee: true, wide: true, secs: SECS, rule: 'Tire une racine de ton bulbe vers un autre : elle nourrit les tiens et vide les autres.',
  how: 'Tire une racine d\'un de tes bulbes vers un autre : elle coûte selon sa longueur, puis tout ce que ton bulbe produit part dedans. Un bulbe vidé passe à celui qui le vidait. Passe le doigt en travers d\'une de tes racines pour la trancher : ce qui est après la coupure part d\'un coup dans la cible, ce qui est avant te revient. Tes ciseaux tranchent aussi une racine d\'un autre, puis se rechargent en sept secondes. Le score, c\'est la taille de tes bulbes et leurs nombres, et tout pousse plus vite à la fin.',
  art: Q(2, 13, 8.5, 'B', 2.2) + Q(14, 2, 8, 'R', 2.2) + Q(15.6, 16, 6, 'G', 1.6) + L('M8 13C8 9 10.5 7 14 6.5', 'B', 2.4) + L('M10.5 18H15', 'B', 2.4), demo: reel(() => racines, { n: 3, secs: 9, seed: 21, from: 13 }),
  server(s) {
    const M = new Terrain(s.seed, s.ids), cool = {}, gone = {}; let no = 0, was = 0, say = 0;
    const cut = (r, extra = {}) => { M.roots.delete(r.id); s.all({ x: [r.id], ...extra }); }, take = (c, id, n) => { const old = c.o; c.o = id; c.n = n; for (const r of M.from(c.i)) cut(r); s.all({ o: [c.i, id, Math.round(n)], was: old }); };
    /** Des coups d'un trait, ou goutte à goutte. */
    const blow = (c, v, id) => { if (c.o === id) { c.n = Math.min(TAILLE[c.z].cap, c.n + v); return; } c.n -= v; if (c.n < 0) take(c, id, Math.max(3, -c.n)); };
    const home = id => { const free = M.l.filter(c => c.o === null), boss = [...s.alive()].sort((a, b) => M.score(b) - M.score(a))[0], l = free.length ? free : M.l.filter(c => c.o === boss); if (!l.length) return; gone[id] = 0; take(l.reduce((a, b) => b.n < a.n ? b : a), id, 26); s.all({ back: id }); };
    return {
      on(id, d) {
        const t = s.t(); if (!s.alive().includes(id)) return; if (d.x !== undefined) { const r = M.roots.get(d.x); if (!r) return; if (r.o !== id) { if (t < (cool[id] ?? 0)) return; cool[id] = t + SCISSORS; cut(r, { by: id, k: d.k, sn: 1 }); return; } const k = clamp(+d.k || 0, 0, 1), g = M.grown(r, t); cut(r, { by: id, k }); if (g < 1) { blow(M.l[r.a], r.m * g * .9, id); return; } blow(M.l[r.a], r.m * k, id); blow(M.l[r.b], r.m * (1 - k) * 1.15, id); return; }
        const a = M.l[d.a], b = M.l[d.b]; if (!M.may(a, b, id)) return; if (b.o === id) { const back = M.from(b.i).find(r => r.b === a.i); if (back) cut(back); if (M.loops(a.i, b.i, id)) return; } a.n -= M.cost(a, b); const r = M.add(++no, a.i, b.i, +t.toFixed(3)); s.all({ r: [r.id, r.a, r.b, r.t] });
      },
      lost(id) { for (const r of [...M.roots.values()]) if (r.o === id) cut(r); for (const c of M.l) if (c.o === id) { c.o = null; s.all({ o: [c.i, null, Math.round(c.n)], was: id }); } },
      tick(t) {
        const dt = Math.min(.1, t - was); was = t; const { rate, hit } = M.flow(t); for (const [i, v] of rate) { const c = M.l[i]; c.n = Math.min(TAILLE[c.z].cap, c.n + v * dt); } for (const [i, l] of hit) { const c = M.l[i], top = l.reduce((a, b) => b.v > a.v ? b : a); c.n -= l.reduce((a, r) => a + r.v, 0) * dt; if (c.n < 0) take(c, top.o, 3); }
        if (t > say) { say = t + .25; s.all({ n: M.l.map(c => Math.round(Math.max(0, c.n))) }); const live = s.alive(); for (const id of live) { s.set(id, M.score(id)); if (!gone[id] && !M.l.some(c => c.o === id)) { gone[id] = 1; s.all({ out: id, at: +(t + BACK).toFixed(2) }); s.after(BACK, () => s.alive().includes(id) && home(id)); } } }
      },
    };
  },
  client: g => new Jardin(g),
  bot(b) { const M = new Terrain(b.seed, b.ids); let next = .8 + b.rng(), cool = 0; return { on(f, d) { M.hear(d); if (d.sn && d.by === b.id) cool = b.t() + SCISSORS; }, tick(t) { if (t < next || !b.live()) return; next = t + lerp(2.3, .65, b.level) * (.7 + b.rng() * .6); const e = think(M, b.id, b.rng, b.level, t, t > cool); if (e) b.send(e); } }; },
};

class Jardin {
  constructor(g) { this.g = g; this.M = new Terrain(g.seed, g.ids); this.cool = 0; this.pops = new Map(); this.dead = []; this.trail = []; for (const c of this.M.l) { c.s = c.n; c.p = -9; } }
  layout() { if (this.demo) { this.turn = false; this.u = 1; this.x = 0; this.y = -23; this.bas = 200; return; } const A = this.g.area, land = A.w > A.h * 1.1; this.turn = land; const w = land ? H0 : W0, h = land ? W0 : H0, u = this.u = Math.min((A.w - 8) / w, (A.h - 34) / h); this.x = A.x + (A.w - w * u) / 2; this.y = A.y + 2 + (A.h - 34 - h * u) / 2; this.bas = this.y + h * u; }
  px(x, y) { return this.turn ? [this.x + y * this.u, this.y + (W0 - x) * this.u] : [this.x + x * this.u, this.y + y * this.u]; }
  at(p) { const a = (p.x - this.x) / this.u, b = (p.y - this.y) / this.u; return this.turn ? [W0 - b, a] : [a, b]; }
  bulbe(p, m = 1) { const [x, y] = this.at(p); let best = null, top = 1; for (const c of this.M.l) { const d = hyp(c.x - x, c.y - y) / Math.max(TAILLE[c.z].z * .62, 26 / this.u) / m; if (d < top) { top = d; best = c; } } return best; }
  down(p) { if (this.P || !this.g.live()) return; const c = this.bulbe(p); this.P = { id: p.id, x: p.x, y: p.y, c: c?.o === this.g.id ? c : null, sel: c }; if (this.P.c) { this.g.sfx('tap', { vol: .5 }); this.g.buzz('tick'); } else this.trail = [[...this.at(p), performance.now()]]; }
  move(p) {
    const P = this.P; if (!P || P.id !== p.id) return; if (P.c) { P.x = p.x; P.y = p.y; const h = this.bulbe(p, 1.15); if (h !== P.h) { P.h = h; if (h && h !== P.c) this.g.buzz('tick'); } return; }
    // Le doigt part d'un endroit vide : c'est une lame
    const a = this.at(P), b = this.at(p); if (hyp(a[0] - b[0], a[1] - b[1]) < 1.2) return; this.trail.push([...b, performance.now()]); P.x = p.x; P.y = p.y; for (const r of this.M.roots.values()) { if (r.sent) continue; const A = this.M.l[r.a], B = this.M.l[r.b], k = this.M.grown(r, this.g.t()), e = [lerp(A.x, B.x, k), lerp(A.y, B.y, k)]; if (!cross(a, b, [A.x, A.y], e)) continue; const f = near([A.x, A.y], [B.x, B.y], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])[1]; if (r.o !== this.g.id) { if (this.g.t() < this.cool) { if (performance.now() - (this.no ?? 0) > 500) { this.no = performance.now(); this.g.sfx('tap', { rate: .6, vol: .5 }); } continue; } this.cool = this.g.t() + SCISSORS; } r.sent = true; this.g.send({ x: r.id, k: +f.toFixed(2) }); this.g.buzz('click'); }
  }
  up(p) { const P = this.P; if (!P || P.id !== p.id) return; this.P = null; const { g, M } = this, c = P.c, h = c && this.bulbe(p, 1.15); if (!c || !h || h === c) return; if (!M.open(c, h)) { this.non(c, 'Trop loin'); return; } if (M.from(c.i).length >= TAILLE[c.z].bras) { this.non(c, 'Tranche d\'abord'); return; } if (c.n <= M.cost(c, h) + 1) { this.non(c, 'Trop petit'); return; } if (h.o === g.id && M.loops(c.i, h.i, g.id) && !M.from(h.i).some(r => r.b === c.i)) { this.non(c, 'Ça tourne en rond'); return; } this.pulled = true; g.send({ a: c.i, b: h.i }); g.sfx('swish', { vol: .5, rate: 1.1 }); g.buzz('click'); }
  cancel() { this.P = null; }
  non(c, s) { const g = this.g, [x, y] = this.px(c.x, c.y); g.sfx('bad', { vol: .4 }); g.buzz('twice'); g.fx.text(x, y - 26, s, { size: 17 }); }
  on(f, d) {
    const { g, M } = this, r = d.x && M.roots.get(d.x[0]), was = d.o && M.l[d.o[0]].o, e = M.hear(d); if (d.r && e.o === g.id) g.sfx('pick', { vol: .4 }); if (r) { const A = M.l[r.a], B = M.l[r.b], k = d.by === undefined ? null : clamp(d.k ?? .5, 0, 1); this.dead.push({ r, k, t: performance.now(), g: M.grown(r, g.t()), sn: d.sn }); if (k !== null) { const [x, y] = this.px(lerp(A.x, B.x, k), lerp(A.y, B.y, k)); g.fx.burst(x, y, SLOT[r.o], 8, 220, 7); if (d.by === g.id || r.o === g.id) { g.sfx('slice', { vol: .7 }); g.buzz(r.o === g.id && d.sn ? 'twice' : 'click'); if (d.sn && r.o === g.id) g.fx.text(x, y, 'Coupée', { size: 20, color: g.color(d.by) }); } } if (d.sn && d.by === g.id) this.cool = Math.max(this.cool, g.t() + SCISSORS - .3); }
    if (d.o) { const c = M.l[d.o[0]], [x, y] = this.px(c.x, c.y), me = c.o === g.id; c.p = g.t(); c.f = was; c.s = c.n; if (c.o !== null) { g.fx.burst(x, y, SLOT[c.o], me ? 16 : 7, me ? 300 : 180, me ? 10 : 7); if (me) { g.note(4 + Math.min(10, this.row = performance.now() - (this.took ?? 0) < 4000 ? (this.row ?? 0) + 2 : 0), { vol: .8 }); this.took = performance.now(); g.sfx('place', { vol: .5 }); g.buzz('heavy'); g.fx.ring(x, y, 60, SLOT[g.id]); } else if (was === g.id) { g.sfx('steal', { vol: .7 }); g.buzz('twice'); g.fx.shake(6); } } }
    if (d.out === g.id) { this.wait = d.at; g.sfx('lose'); g.fx.shake(12); g.buzz('fall'); } if (d.back === g.id) { this.wait = 0; g.sfx('join', { vol: .6 }); }
  }
  /** Une racine : un ruban qui ondule, et la sève qui avance dedans. */
  ruban(c, A, B, col, k, t, { from = 0, thick = 1, alpha = 1, beads = true, off = 0 } = {}) {
    if (k <= from) return; const { u } = this, dx = B.x - A.x, dy = B.y - A.y, d = hyp(dx, dy) || 1, nx = -dy / d, ny = dx / d, n = Math.max(3, Math.ceil(d * (k - from) / 5)), at = f => { const w = Math.sin(f * d * .16 - t * 2.2 + A.i) * 1.1 * Math.sin(Math.PI * clamp(f, 0, 1)) + off * Math.sin(Math.PI * clamp(f, 0, 1)); return this.px(A.x + dx * f + nx * w, A.y + dy * f + ny * w); }, l = Array.from({ length: n + 1 }, (_, i) => at(from + (k - from) * i / n)); c.globalAlpha = alpha; line(c, shade(col, -.3), (3.6 * thick + .9) * u, ...l); line(c, col, 3.6 * thick * u, ...l); if (beads) { const s = 6.5 / d; for (let f = (t * 9 / d) % s; f < k; f += s) if (f > from) { const [x, y] = at(f); dot(c, x, y, .85 * u, 'rgba(255,255,255,.75)'); } } c.globalAlpha = 1;
  }
  draw(c, dt, t) {
    const { g, M } = this, u = this.u, D = T.dark, now = performance.now(), T0 = Math.max(0, t), grey = D ? '#4C5462' : '#B4BBC6', hue = o => o === null ? grey : COL[SLOT[o]]; if (!u) return this.layout(); if (this.pilot && g.live() && t > (this.beat ?? 1)) { this.beat = t + .8; const e = think(M, g.id, Math.random, .9, t, t > this.cool); if (e) { if (e.x && M.roots.get(e.x)?.o !== g.id) this.cool = t + SCISSORS; g.send(e); } }
    const [x0, y0] = this.px(this.turn ? W0 : 0, 0), w = (this.turn ? H0 : W0) * u, h = (this.turn ? W0 : H0) * u; box(c, x0, y0, w, h, 16, T.panel); for (const [a, b] of M.rocks) { const A = this.px(...a), B = this.px(...b), z = 6 * u; line(c, D ? '#23272F' : '#A9B0BB', z, [A[0], A[1] + u], [B[0], B[1] + u]); line(c, D ? '#3A414D' : '#C6CCD5', z, A, B); }
    // Le bulbe tenu : où il peut aller, et ce que ça coûte
    const P = this.P?.c?.o === g.id ? this.P : null; if (P) { for (const b of M.voisins(P.c)) { const [x, y] = this.px(b.x, b.y), z = TAILLE[b.z].z * u * .5 + 5 + Math.sin(now / 130) * 1.2; c.strokeStyle = hue(g.id); c.globalAlpha = P.h === b ? 1 : .45; c.lineWidth = 3; c.beginPath(); c.roundRect(x - z, y - z, z * 2, z * 2, z * .5); c.stroke(); c.globalAlpha = 1; } }
    for (const r of M.roots.values()) { const A = M.l[r.a], B = M.l[r.b], k = ease.io(M.grown(r, T0)) * .4 + M.grown(r, T0) * .6, face = [...M.roots.values()].some(e => e.a === r.b && e.b === r.a); this.ruban(c, A, B, hue(r.o), k, T0, { off: face ? 2.6 : 0 }); if (B.o !== r.o && k >= 1 && !g.over) { const [x, y] = this.px(B.x, B.y); if (Math.random() < dt * 5) g.fx.burst(x + (Math.random() - .5) * 12, y + (Math.random() - .5) * 12, SLOT[r.o], 1, 130, 5); } }
    this.dead = this.dead.filter(e => { const q = (now - e.t) / 330; if (q >= 1) return false; const A = M.l[e.r.a], B = M.l[e.r.b], k = e.k ?? 1, col = hue(e.r.o); if (e.sn) { this.ruban(c, A, B, col, e.g, T0, { alpha: 1 - q, thick: 1 - q * .7, beads: false }); return true; } this.ruban(c, A, B, col, Math.min(e.g, k) * (1 - q), T0, { beads: false }); if (e.k !== null) this.ruban(c, A, B, col, e.g, T0, { from: lerp(k, 1, q), beads: false, thick: 1.25 }); return true; });
    if (P) { const [x, y] = this.px(P.c.x, P.c.y), ok = P.h && P.h !== P.c && M.open(P.c, P.h), v = ok ? M.cost(P.c, P.h) : 0, to = ok ? this.px(P.h.x, P.h.y) : [P.x, P.y], can = ok && M.from(P.c.i).length < TAILLE[P.c.z].bras && P.c.n > v + 1; c.setLineDash([u * 2.4, u * 2.6]); line(c, ok && !can ? COL[1] : T.ink, 1.3 * u, [x, y], to); c.setLineDash([]); if (ok) { const X = lerp(x, to[0], .5), Y = lerp(y, to[1], .5), s = '−' + v; box(c, X - 19, Y - 14, 38, 28, 9, T.ink); text(c, s, X, Y + .5, 16, T.bg, { w: 800 }); } }
    for (const e of M.l) {
      const z = TAILLE[e.z].z * u, k = clamp((t - e.p) / .42, 0, 1), s = e.p > 0 ? lerp(1.25, 1, ease.back(k)) : 1, [x, y] = this.px(e.x, e.y), col = k < .25 && e.p > 0 ? hue(e.f ?? null) : hue(e.o), q = z * s, full = e.n >= TAILLE[e.z].cap; e.s += (e.n - e.s) * Math.min(1, dt * 9); const me = e.o === g.id, ink = e.o === null ? D ? '#F0F1F3' : '#16181D' : onColor(e.o);
      box(c, x - q / 2, y - q / 2, q, q, q * .27, shade(col, -.28)); box(c, x - q / 2, y - q / 2, q, q * .9, q * .27, col); if (full) { c.strokeStyle = ink; c.lineWidth = 1.8; c.beginPath(); c.roundRect(x - q * .41, y - q * .41, q * .82, q * .73, q * .2); c.stroke(); } const f = Math.min(q * .5, 25); text(c, String(Math.round(e.s)), x, y - q * .03, this.demo ? f : Math.max(12, f), ink, { w: 800, max: q * .86 });
      if (me && e.o !== null) { const n = TAILLE[e.z].bras, used = M.from(e.i).length; for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * 9, Y = y + q * .5 + 6; dot(c, X, Y, 3.2, i < n - used ? col : T.line); } }
    }
    // La lame, puis les ciseaux
    this.trail = this.trail.filter(p => now - p[2] < 180); if (this.P && !this.P.c && this.trail.length > 1) { for (let i = 1; i < this.trail.length; i++) { c.globalAlpha = i / this.trail.length; line(c, T.ink, 1 + 4 * i / this.trail.length, this.px(...this.trail[i - 1]), this.px(...this.trail[i])); } c.globalAlpha = 1; }
    if (g.plays && !g.over && !this.demo) { const k = clamp(1 - (this.cool - T0) / SCISSORS, 0, 1), X = this.x + w / 2, Y = this.bas + 17, on = k >= 1; box(c, X - 76, Y - 13, 152, 26, 13, T.cell); if (!on) { c.save(); c.beginPath(); c.roundRect(X - 76, Y - 13, 152, 26, 13); c.clip(); c.fillStyle = T.line; c.fillRect(X - 76, Y - 13, 152 * k, 26); c.restore(); } ciseaux(c, X - 56, Y, 8, on ? T.ink : T.sub); text(c, on ? 'Ciseaux prêts' : 'Ciseaux', X + 10, Y + .5, 13.5, on ? T.ink : T.sub, { w: 700 }); }
    if (this.wait > T0) text(c, 'Tu repousses', this.x + w / 2, this.y + h * .45, 24, T.ink, { w: 800 }); else if (g.live() && t < 9 && !this.pulled && g.plays) text(c, 'Glisse de ton bulbe vers un autre', this.x + w / 2, this.y + 15, 16, T.ink, { w: 700, max: w - 20 }); if (T0 > RUSH && !this.fast && !this.demo) { this.fast = true; g.fx.text(this.x + w / 2, this.y + h * .3, 'Tout pousse plus vite', { size: 25, dur: 1.5 }); g.sfx('warn', { vol: .5 }); g.buzz('twice'); }
  }
}
const ciseaux = (c, x, y, z, col) => { line(c, col, z * .28, [x - z * .3, y + z * .4], [x + z, y - z * .5]); line(c, col, z * .28, [x - z * .3, y - z * .4], [x + z, y + z * .5]); c.lineWidth = z * .26; for (const k of [-1, 1]) { c.beginPath(); c.arc(x - z * .6, y + k * z * .5, z * .34, 0, 7); c.stroke(); } };
export { Terrain };
