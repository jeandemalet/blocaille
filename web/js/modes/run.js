import { T, COL, SLOT, text, rrect } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { clamp, lerp, rng, mix, sac } from '../core/util.js';
import { rgb } from '../core/gl.js';
import { Arena, reel, craft, turn, tint } from '../core/ring.js';
import { fine } from './arena.js';
import { gift, tone as giftTone } from './surprises.js';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

/* ---------- Traînées ----------
 * Chaque téléphone avance le sien sur l'horloge commune : aucun retard sous le doigt.
 * L'hôte tranche : une case appartient à qui y est entré le premier. */
const TW = 24, TH = 36, ROUNDS = 4, SPEED = [116, 102, 90, 80];
/** Longueur d'une trace au pas k : elle s'efface par la queue, mais s'allonge, puis de plus en plus vite, pour que la manche finisse. */
const len = k => 18 + k / 6 + Math.max(0, k - 50) * .8, life = k => len(k) | 0, tail = k => Math.max(0, k - len(k) - 1);
function starts(ids, k) {
  const n = ids.length; return ids.map((id, i) => { const a = (i + (k % n)) * 2 * Math.PI / n + (n === 2 ? 0 : -Math.PI / 2), tx = -Math.sin(a), ty = Math.cos(a); return { id, x: Math.round(TW / 2 + Math.cos(a) * TW * .34), y: Math.round(TH / 2 + Math.sin(a) * TH * .34), d: Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 1 : 3) : (ty > 0 ? 2 : 0) }; });
}
/** Les terrains, un par manche. Des blocs [x, y, largeur, hauteur], posés deux fois en se faisant face. bord : on sort d'un côté, on rentre de l'autre. */
const FIELDS = [
  ['Terrain nu', () => []],
  ['Piliers', r => { const l = []; for (let i = 0, n = 3 + r.int(3); i < 40 && l.length < n; i++) { const e = [r.int(20) + 1, r.int(14) + 2, 2, 2]; if (l.every(o => Math.abs(o[0] - e[0]) + Math.abs(o[1] - e[1]) > 6)) l.push(e); } return l; }],
  ['Croix', r => { const a = 5 + r.int(4); return [[11, 17 - a - 3, 2, a], [2 + r.int(3), 17, 5, 2]]; }],
  ['Couloirs', r => { const a = 12 + r.int(4); return r() < .5 ? [[0, 8, a, 1], [24 - a, 14, a, 1]] : [[5, 4, 1, 13], [11, 0, 1, 9]]; }],
  ['Enceinte', r => { const x = 6 + r.int(2), y = 9 + r.int(3), g = 2 + r.int(2); return [[x, y, 12 - x - g, 1], [12 + g, y, 12 - x - g, 1], [x, y, 1, 18 - y - g], [23 - x, y, 1, 18 - y - g]]; }],
  ['Quatre forts', r => { const q = 3 + r.int(2), x = 3 + r.int(3), y = 5 + r.int(4); return [[x, y, q, q], [24 - x - q, y, q, q]]; }],
  ['Cailloux', r => Array.from({ length: 9 }, () => [1 + r.int(22), 1 + r.int(17), 1, 1])],
  ['Escalier', r => { const x = 2 + r.int(3), f = r() < .5; return Array.from({ length: 5 }, (_, i) => [f ? x + i * 2 : 21 - x - i * 2, 5 + i * 2, 2, 1]); }],
  ['Bords ouverts', r => r() < .5 ? [] : [[11, 9 + r.int(4), 2, 2]], true],
  ['Bords ouverts', r => { const a = 5 + r.int(5); return [[a, 6 + r.int(4), 24 - 2 * a, 1]]; }, true],
];
/** Le terrain de la manche k : ses blocs, en laissant de l'air devant chaque départ. */
const terrain = (seed, k, p) => {
  const [name, make, open] = sac(seed, FIELDS, ROUNDS, 23)[k], g = new Uint8Array(TW * TH), r = rng(mix(seed, 5800 + k)), put = (x, y) => { if (x >= 0 && y >= 0 && x < TW && y < TH) g[y * TW + x] = 1; };
  for (const [x, y, w, h] of make(r)) for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) { put(x + a, y + b); put(TW - 1 - x - a, TH - 1 - y - b); }
  for (const e of p) for (let i = -1; i < 8; i++) for (const q of [-1, 0, 1]) { const x = e.x + DX[e.d] * i + DY[e.d] * q, y = e.y + DY[e.d] * i + DX[e.d] * q; if (x >= 0 && y >= 0 && x < TW && y < TH) g[y * TW + x] = 0; } return { name, open: !!open, g };
};
/** La case d'à côté ; -1 pour un bord ou un bloc. */
const step = (c, d, F) => { let x = c % TW + DX[d], y = (c / TW | 0) + DY[d]; if (F.open) { x = (x + TW) % TW; y = (y + TH) % TH; } return x < 0 || y < 0 || x >= TW || y >= TH || F.g[y * TW + x] ? -1 : y * TW + x; };
const GIFT = ['etoile', 'gomme', 'fantome'], PASS = 20;

export const trainees = {
  id: 'trainees', name: 'Traînées', rule: 'Glisse pour tourner. Évite les murs et les traces, et tiens plus longtemps que les autres.', secs: 0, referee: true, rounds: true, demo: reel(() => trainees, { secs: 9, seed: 6 }),
  how: 'Glisse pour tourner. Chaque adversaire éliminé rapporte un point à tous ceux qui roulent encore. Chaque manche a son terrain, et quand les bords sont ouverts, on ressort de l\'autre côté. L\'étoile vaut un point, la gomme efface toutes les traces, le fantôme les traverse un court moment. À la dernière manche, tout compte double.',
  server(s) {
    let k = -1, R = null;
    const begin = () => {
      if (++k >= ROUNDS || !s.alive().length) return s.end(.3); const p = starts(s.alive(), k), t0 = k ? s.now() + 2400 : s.at + 250;
      R = { t0, dt: SPEED[k], F: terrain(s.seed, k, p), own: new Int8Array(TW * TH).fill(-1), tk: new Int32Array(TW * TH), p: new Map(p.map(e => [e.id, { k: 0, on: true, gh: -1, c: e.y * TW + e.x }])), n: p.length, G: new Map(), next: t0 + 3200, bag: s.rng.shuffle([0, 0, 1, 2]) };
      for (const [id, e] of R.p) R.own[e.c] = id; s.all({ r: k, t0, dt: R.dt, p });
    };
    const worth = () => k === ROUNDS - 1 ? 2 : 1;
    const kill = ids => {
      ids = ids.filter(i => R.p.get(i)?.on); if (!ids.length) return; for (const i of ids) { R.p.get(i).on = false; for (let c = 0; c < R.own.length; c++) if (R.own[c] === i) R.own[c] = -1; }
      s.all({ x: ids }); const live = [...R.p].filter(([, e]) => e.on).map(([i]) => i); for (const i of live) s.add(i, ids.length * worth());
      if (live.length <= (R.n > 1 ? 1 : 0)) { if (live.length) s.all({ win: live[0] }); R.over = true; s.after(1, begin); }
    };
    /** Un bonus : le premier au milieu, les autres là où il y a de la place. */
    const drop = () => { let best = -1, top = -1e9; for (let i = 0; i < 40; i++) { const x = 1 + s.rng.int(TW - 2), y = 1 + s.rng.int(TH - 2), c = y * TW + x; if (R.F.g[c] || R.own[c] >= 0 || R.G.has(c)) continue; const q = Math.min(9, ...[...R.p.values()].filter(e => e.on).map(e => Math.abs(e.c % TW - x) + Math.abs((e.c / TW | 0) - y))) - (R.G.size || R.bag.length < 4 ? 0 : Math.hypot(x - TW / 2, y - TH / 2)); if (q > top) { top = q; best = c; } } if (best < 0) return; const q = R.bag.pop() ?? s.rng.int(3); R.G.set(best, q); s.all({ b: [best, q] }); };
    const take = (id, p, c) => { const q = R.G.get(c); if (q === undefined) return; R.G.delete(c); if (q === 0) s.add(id, worth()); else if (q === 1) { R.own.fill(-1); for (const [i, e] of R.p) if (e.on) R.own[e.c] = i; } else p.gh = p.k + PASS; s.all({ u: [c, id, q, p.k] }); };
    return {
      init: begin, lost: id => R && !R.over && kill([id]),
      on(id, d) {
        const p = R?.p.get(id); if (d.k === undefined || d.r !== k || !p?.on || R.over || d.k !== p.k + 1) return; const c = d.c; p.k = d.k;
        if (c < 0 || c >= TW * TH || R.F.g[c]) return kill([id]);
        const o = R.own[c]; if (o >= 0 && d.k - R.tk[c] <= life(d.k)) { const t = R.tk[c]; if (p.gh >= d.k) s.to(id, { ok: 1 }); else { if (o === id || t < d.k) { s.all({ c: [id, d.k, c] }); return kill([id]); } if (t === d.k) { s.all({ c: [id, d.k, c] }); return kill([id, o]); } kill([o]); s.to(id, { ok: 1 }); if (R.over) return; } }
        R.own[c] = id; R.tk[c] = d.k; p.c = c; s.all({ c: [id, d.k, c] }); take(id, p, c);
      },
      tick() { if (!R || R.over) return; const now = s.now(); for (const [id, p] of R.p) if (p.on && now > R.t0 + (p.k + 1) * R.dt + 1100) kill([id]); if (now > R.next && !R.over) { R.next = now + 4200; if (R.G.size < 2 && now < R.t0 + 21000) drop(); } },
    };
  },
  client: g => new Trails(g),
  bot(b) {
    let R = null; const own = new Int8Array(TW * TH), tk = new Int32Array(TW * TH), G = new Map(), busy = n => own[n] && R.k - tk[n] <= life(R.k);
    const room = c => { const seen = new Set([c]), q = [c]; while (q.length && seen.size < 90) { const x = q.shift(); for (let d = 0; d < 4; d++) { const n = step(x, d, R.F); if (n >= 0 && !busy(n) && !seen.has(n)) { seen.add(n); q.push(n); } } } return seen.size; }, gap = (c, e) => Math.abs(c % TW - e % TW) + Math.abs((c / TW | 0) - (e / TW | 0));
    return {
      on(_, d) {
        if (d.r !== undefined) { own.fill(0); G.clear(); const me = d.p.find(e => e.id === b.id); R = { ...d, F: terrain(b.seed, d.r, d.p), k: 0, on: !!me, gh: -1, c: me && me.y * TW + me.x, d: me?.d }; for (const e of d.p) { own[e.y * TW + e.x] = e.id + 1; tk[e.y * TW + e.x] = 0; } }
        else if (d.c) { own[d.c[2]] = d.c[0] + 1; tk[d.c[2]] = d.c[1]; } else if (d.b) G.set(d.b[0], d.b[1]); else if (d.u) { G.delete(d.u[0]); if (d.u[2] === 1) { own.fill(0); if (R?.on) own[R.c] = b.id + 1; } if (d.u[2] === 2 && d.u[1] === b.id && R) R.gh = d.u[3] + PASS - 2; }
        else if (d.x) { for (const i of d.x) { if (i === b.id && R) R.on = false; for (let c = 0; c < own.length; c++) if (own[c] === i + 1) own[c] = 0; } }
      },
      tick() {
        if (!R?.on) return; const now = b.now(); while (R.on && now >= R.t0 + R.k * R.dt) {
          let to = null, near = 14; for (const c of G.keys()) { const q = gap(R.c, c); if (q < near) { near = q; to = c; } } const pass = R.gh > R.k;
          const l = [R.d, (R.d + 1) % 4, (R.d + 3) % 4].map((d, i) => { const n = step(R.c, d, R.F); return { d, n, v: n < 0 || busy(n) && !pass ? -1 : room(n) - (busy(n) ? 30 : 0) + (i ? 0 : 3) + (to !== null && gap(n, to) < near ? 6 : 0) + b.rng() * (i ? 4 : 0) + (b.rng() < .02 * (1.2 - b.level) ? 60 : 0) }; }).sort((x, y) => y.v - x.v)[0];
          R.d = l.d; R.k++; R.c = l.n; if (l.n < 0) R.on = false; else if (!busy(l.n) || pass) { own[l.n] = b.id + 1; tk[l.n] = R.k; } b.send({ r: R.r, k: R.k, c: l.n });
        }
      },
    };
  },
};

/** Des motos qui laissent un mur derrière elles, vues de haut sur un plateau penché. */
const WALL = .95, TILT = 1.2, INK = [.09, .095, .115];
class Trails extends Arena {
  constructor(g) { super(g, { fast: 1 }, 60); this.want = []; this.sw = new Swipe(d => this.turn(this.lie ? 3 - d : d)); this.layout(); }
  /** En largeur, lignes et colonnes s'échangent : même terrain pour tous, couché sur cet écran. La caméra se place pour que tout le plateau tienne. */
  layout() {
    const { W, H, area: A } = this.g, lie = this.lie = !!this.g.bar || this.g.land, X = (lie ? TH : TW) / 2 + .7, Z = (lie ? TW : TH) / 2 + .7; let d = 60, z = 0; if (!W) return;
    for (let i = 0; i < 14; i++) { this.sc.view(0, 0, z, d, TILT, W, H); const l = [[-X, 0, -Z], [X, 0, -Z], [-X, 0, Z], [X, 0, Z], [-X, 1.2, -Z], [X, 1.2, -Z]].map(p => this.sc.spot(...p)), x0 = Math.min(...l.map(p => p.x)), x1 = Math.max(...l.map(p => p.x)), y0 = Math.min(...l.map(p => p.y)), y1 = Math.max(...l.map(p => p.y)); z += ((y0 + y1) / 2 - A.y - A.h / 2) / (y1 - y0) * Z * 2; d *= Math.max((x1 - x0) / (A.w - 10), (y1 - y0) / (A.h - 6)); }
    this.eye = [z, d]; this.X = X - .7; this.Z = Z - .7;
  }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up() { this.sw.up(); } key(e) { this.sw.key(e); } cancel() { this.sw.up(); }
  turn(d) { const me = this.R1?.p.get(this.g.id); if (!me?.on) return; const last = this.want.at(-1) ?? me.d; if (d === last || d === (last + 2) % 4) return; if (this.want.length < 3) { this.want.push(d); this.g.sfx('tick', { vol: .5 }); this.g.buzz('tick'); } }
  on(_, d) {
    const g = this.g, R = this.R1;
    if (d.r !== undefined) { this.want = []; this.F = terrain(g.seed, d.r, d.p); this.G = new Map(); this.own = new Int8Array(TW * TH).fill(-1); this.tk = new Int32Array(TW * TH); if (d.r === ROUNDS - 1 && !this.demo) g.sfx('warn'); this.R1 = { ...d, p: new Map(d.p.map(e => { const c = e.y * TW + e.x; this.own[c] = e.id; return [e.id, { on: true, d: e.d, a: null, k: 0, gh: -1, from: 0, l: [c] }]; })) }; this.win = null; if (d.r) g.sfx('count'); return; }
    if (!R) return;
    if (d.c) { const [id, k, c] = d.c, p = R.p.get(id); if ((id !== g.id || this.demo) && p) { p.k = k; if (c >= 0) p.l.push(c); else p.wall = true; this.mark(c, id, k, p.gh >= k); } }
    if (d.b) { this.G.set(d.b[0], { q: d.b[1], t: performance.now() }); g.sfx('pop', { rate: 1.3, vol: .4 }); }
    if (d.u) this.take(...d.u);
    if (d.ok) { const p = R.p.get(g.id); if (p) { p.crash = false; const c = p.l.at(-1); this.own[c] = g.id; this.tk[c] = p.k; } }
    if (d.x) for (const i of d.x) {
      const p = R.p.get(i); if (!p?.on) continue; p.on = false; p.dead = performance.now(); for (let c = 0; c < this.own.length; c++) if (this.own[c] === i) this.own[c] = -1;
      const h = this.at(p.l.at(-1)), col = this.col(i); this.boom(h.x, .5, h.z, col, 26, 8, .55); for (let j = Math.max(0, p.l.length - life(p.k)); j < p.l.length; j += 3) { const o = this.at(p.l[j]); this.boom(o.x, .5, o.z, col, 2, 3, .34); } if (this.sc.vp) { const o = this.sc.spot(h.x, .4, h.z); g.fx.ring(o.x, o.y, 90, SLOT[i]); } g.sfx('crash', { vol: i === g.id ? 1 : .6 }); if (i === g.id) { g.buzz('fall'); g.fx.shake(14); }
    }
    if (d.win !== undefined) { this.win = d.win; if (d.win === g.id) { g.sfx('done'); g.buzz('heavy'); } }
  }
  /** Un bonus ramassé : l'étoile, la gomme qui vide le plateau, le fantôme. */
  take(c, id, q, k) {
    const { g, R1: R } = this, p = R.p.get(id), o = this.at(c), mine = id === g.id, col = giftTone(GIFT[q]); this.G.delete(c); this.boom(o.x, .6, o.z, col, 14, 6, .34); if (q === 2 && p) p.gh = k + PASS; const w = R.r === ROUNDS - 1 ? 2 : 1;
    if (q === 1) { for (const [i, e] of R.p) { if (!e.on) continue; for (let j = Math.max(e.from, tail(e.k) | 0); j < e.l.length - 1; j += 2) { const u = this.at(e.l[j]); this.boom(u.x, .4, u.z, this.col(i), 1, 3, .32); } e.from = e.l.length - 1; } this.own.fill(-1); for (const [i, e] of R.p) if (e.on) this.own[e.l.at(-1)] = i; g.sfx('zap', { vol: .7 }); if (!this.demo) g.fx.text(g.W / 2, g.area.y + g.area.h * .4, 'Tout est effacé', { size: 28 }); }
    if (mine) { g.sfx(q ? 'join' : 'done', { vol: .8 }); g.buzz('heavy'); if (!q && this.sc.vp) { const u = this.sc.spot(o.x, 1, o.z); g.gain(w, u.x, u.y, { size: 34 }); } } else if (q !== 1) g.sfx('pick', { vol: .35 });
  }
  busy(c, k) { return this.own[c] >= 0 && k - this.tk[c] <= life(k); }
  mark(c, id, k, force) { if (c >= 0 && (force || !this.busy(c, k))) { this.own[c] = id; this.tk[c] = k; } }
  /** Centre d'une case, dans le monde. */
  at(c) { const a = c % TW + .5 - TW / 2, b = (c / TW | 0) + .5 - TH / 2; return this.lie ? { x: b, z: a } : { x: a, z: b }; }
  walk() {
    const R = this.R1, me = R?.p.get(this.g.id); if (!me?.on || me.crash) return; const now = this.g.now(); let guard = 0;
    while (now >= R.t0 + me.k * R.dt && !me.crash && guard++ < 40) {
      if (this.want.length) me.d = this.want.shift(); const c = step(me.l.at(-1), me.d, this.F); me.k++; this.g.send({ r: R.r, k: me.k, c }); const free = me.gh >= me.k;
      if (c < 0 || this.busy(c, me.k) && !free) me.crash = true; if (c < 0) me.wall = true; if (c >= 0) { me.l.push(c); this.mark(c, this.g.id, me.k, free); }
    }
  }
  /** Un pan de mur entre deux points alignés. */
  pan(a, b, h, col, hi) { const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, w = Math.abs(a.x - b.x), d = Math.abs(a.z - b.z); if (h < .04) return; this.sc.put('box', x, 0, z, w + .46, h, d + .46, col, { b: .1 }); if (hi) this.sc.put('box', x, h - .03, z, w + .18, .07, d + .18, hi, { b: .02 }); }
  /** Deux cases qui se suivent, mais d'un bord à l'autre. */
  jump(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 1.6; }
  /** La case d'avant e, en venant de b : de l'autre côté du bord, elle est dehors. */
  back1(e, b) { return this.jump(e, b) ? { x: e.x + (Math.abs(e.x - b.x) > 1 ? Math.sign(e.x - b.x) : 0), z: e.z + (Math.abs(e.z - b.z) > 1 ? Math.sign(e.z - b.z) : 0) } : b; }
  floor() {
    const { sc, X, Z, F } = this, open = F?.open, a = rgb(T.dark ? '#262A31' : '#F7F8F9'), l = rgb(T.dark ? '#333944' : '#DDE1E6'), e = rgb(T.dark ? '#4A515D' : '#B9BFC9'); sc.put('box', 0, -1.022, 0, X * 2 + .4, 1, Z * 2 + .4, a, { b: 0 }); for (let x = -X + 2; x < X; x += 2) sc.put('box', x, -.022, 0, .07, .011, Z * 2, l, { b: 0 }); for (let z = -Z + 2; z < Z; z += 2) sc.put('box', 0, -.022, z, X * 2, .011, .07, l, { b: 0 });
    // Un bord ouvert est plat et turquoise ; les blocs du terrain sont gris, jamais de la couleur de quelqu'un
    const w = open ? 1.06 : 1.7, q = open ? rgb(COL[5]) : e; for (const s of [-1, 1]) { sc.put('box', s * (X + .35), -1, 0, .7, w, Z * 2 + 1.4, q, { b: .14 }); sc.put('box', 0, -1, s * (Z + .35), X * 2 + 1.4, w, .7, q, { b: .14 }); }
    if (F) { const u = tint(e, .3); for (let c = 0; c < TW * TH; c++) if (F.g[c]) { const o = this.at(c); sc.put('box', o.x, 0, o.z, .97, .8, .97, e, { b: .1 }); sc.put('box', o.x, .78, o.z, .66, .06, .66, u, { b: .03 }); } } if (this.G) for (const [c, o] of this.G) { const v = this.at(c); gift(sc, GIFT[o.q], v.x, v.z, o.t); }
  }
  bike(x, z, a, col, s, lean) {
    const put = craft(this.sc, x, 0, z, a, s), dk = tint(col, -.35); put('box', -.05, .2, 0, 1.75, .42, .62, col, { b: .16 }); put('box', .5, .42, 0, .62, .3, .52, tint(col, .25), { b: .12 }); for (const f of [-.62, .62]) put('box', f, 0, 0, .56, .5, .4, INK, { b: .2 });
    put('box', -.22, .58, lean * .16, .62, .66, .66, dk, { b: .16 }); put('box', -.16, 1.02, lean * .24, .66, .56, .68, col, { b: .18 }); for (const d of [-.17, .17]) { put('ball', .13, 1.14, d + lean * .24, .22, .28, .24, [1, 1, 1], { b: 0 }); put('ball', .21, 1.2, d + lean * .24, .11, .16, .13, INK, { b: 0 }); }
  }
  draw(c, dt) {
    const { g, sc, R1: R } = this; if (!this.eye) this.layout(); if (!this.demo) fine.feel(dt); if (g.live()) this.walk();
    sc.view(0, 0, this.eye[0], this.eye[1], TILT, g.W, g.H); sc.clear(); Object.assign(sc.ground, { R: 0, a: INK, b: INK }); this.tag = []; this.floor(); if (!this.demo) g.side = R ? `${R.r + 1} sur ${ROUNDS}` : ''; const now = g.now(), pn = performance.now();
    if (R) for (const [id, p] of R.p) {
      const gone = p.dead ? clamp((pn - p.dead) / 380, 0, 1) : 0; if (gone >= 1) continue; const col = this.col(id), hi = tint(col, .45), H = WALL * (1 - gone), l = p.l, f = p.wall ? 1 : clamp((now - (R.t0 + (p.k - 1) * R.dt)) / R.dt, 0, 1), e = this.at(l.at(-1)), b = this.back1(e, this.at(l.at(-2) ?? l[0])), h = { x: lerp(b.x, e.x, f), z: lerp(b.z, e.z, f) };
      // La queue s'enfonce dans le sol sans à-coup, sur ses dernières cases
      const from = Math.min(Math.max(p.from, tail(p.k - 1) + (tail(p.k) - tail(p.k - 1)) * f), l.length - 1), s0 = Math.floor(from), u = from - s0, A1 = this.at(l[Math.min(s0 + 1, l.length - 1)]), A0 = this.back1(A1, this.at(l[s0])), thin = from > 0 ? 7 : 0; let o = { x: lerp(A0.x, A1.x, u), z: lerp(A0.z, A1.z, u) }, i = s0 + 1;
      for (; i < l.length - 1 && i <= s0 + thin; i++) { const z = this.at(l[i]); if (this.jump(o, z)) o = this.back1(z, o); this.pan(o, z, H * clamp((i - s0 - u) / thin, 0, 1), col); o = z; }
      for (; i <= l.length - 1; i++) { const n = i === l.length - 1, z = n ? h : this.at(l[i]), v = this.at(l[i]), q = this.at(l[i - 1]); if (this.jump(q, v)) o = this.back1(v, q); const w = n ? null : this.at(l[i + 1]); if (!w || this.jump(v, w) || Math.abs(w.x - o.x) > .01 && Math.abs(w.z - o.z) > .01) { this.pan(o, z, H, col, hi); o = z; } }
      const d = this.lie ? [DY[p.d], DX[p.d]] : [DX[p.d], DY[p.d]], go = l.length > 1 ? Math.atan2(e.z - b.z, e.x - b.x) : Math.atan2(d[1], d[0]); p.a ??= go; const q = turn(p.a, go); p.a += q * Math.min(1, dt * 22); if (!p.dead) { const gh = p.gh >= p.k; this.bike(h.x, h.z, p.a, gh ? tint(giftTone('fantome'), pn % 260 < 130 ? .5 : 0) : col, 1.5, clamp(q * 1.4, -1, 1)); if (gh) sc.put('ball', h.x, -.4, h.z, 3.4, 3, 3.4, giftTone('fantome'), { b: 0, a: .3, pat: 5 }); }
      const w = (R.t0 - now) / 1000; if (w > 0 && p.on) { this.name(id, h.x, 2.6, h.z); for (let j = 0; j < 3; j++) { const m = 1.7 + j * .9 + Math.sin(pn / 130) * .15; sc.put('cyl', h.x + d[0] * m, 0, h.z + d[1] * m, .56 - j * .12, .1, .56 - j * .12, col, { b: .03 }); } }
    }
    this.R = 60; this.shards(dt); this.finish(c); if (this.demo) return;
    if (R && R.t0 - now > 0 && this.F) { const s = this.F.name, last = R.r === ROUNDS - 1, y = g.area.y + g.area.h * (g.land ? .82 : .63); c.font = '800 26px Lexend, sans-serif'; const m = Math.max(c.measureText(s).width, last ? 150 : 0) + 40, h = last ? 72 : 48; c.fillStyle = last ? COL[3] : T.ink; rrect(c, g.W / 2 - m / 2, y - h / 2, m, h, 14); c.fill(); const ink = last ? '#16181D' : T.bg; text(c, s, g.W / 2, y + (last ? -10 : 1), 25, ink, { w: 800 }); if (last) text(c, 'Points doubles', g.W / 2, y + 18, 15, ink, { w: 700 }); }
    if (this.win != null) text(c, this.win === g.id ? 'Gagné' : g.name(this.win), g.W / 2, g.area.y + g.area.h * .46, 40, COL[SLOT[this.win]], { w: 800 });
  }
}
