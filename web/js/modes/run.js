import { T, COL, SLOT, text } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { clamp, lerp } from '../core/util.js';
import { rgb } from '../core/gl.js';
import { Arena, reel, craft, turn, tint } from '../core/ring.js';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

/* ---------- Traînées ----------
 * Chaque téléphone avance le sien sur l'horloge commune : aucun retard sous le doigt.
 * L'hôte tranche : une case appartient à qui y est entré le premier. */
const TW = 24, TH = 36, ROUNDS = 4, SPEED = [116, 102, 90, 80];
/** Longueur d'une trace au pas k : elle s'efface par la queue, mais s'allonge, puis de plus en plus vite, pour que la manche finisse. */
const len = k => 18 + k / 6 + Math.max(0, k - 50) * .6, life = k => len(k) | 0, tail = k => Math.max(0, k - len(k) - 1);
function starts(ids, k) {
  const n = ids.length; return ids.map((id, i) => { const a = (i + (k % n)) * 2 * Math.PI / n + (n === 2 ? 0 : -Math.PI / 2), tx = -Math.sin(a), ty = Math.cos(a); return { id, x: Math.round(TW / 2 + Math.cos(a) * TW * .34), y: Math.round(TH / 2 + Math.sin(a) * TH * .34), d: Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 1 : 3) : (ty > 0 ? 2 : 0) }; });
}
const step = (c, d, W, H) => { const x = c % W + DX[d], y = (c / W | 0) + DY[d]; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };

export const trainees = {
  id: 'trainees', name: 'Traînées', rule: 'Glisse pour tourner. Ni murs ni traces : elles s\'effacent, mais s\'allongent.', secs: 0, referee: true, rounds: true, demo: reel(() => trainees, { secs: 9, seed: 6 }),
  server(s) {
    let k = -1, R = null;
    const begin = () => {
      if (++k >= ROUNDS || !s.alive().length) return s.end(.3); const p = starts(s.alive(), k), t0 = k ? s.now() + 2100 : s.at + 250;
      R = { t0, dt: SPEED[k], own: new Int8Array(TW * TH).fill(-1), tk: new Int32Array(TW * TH), p: new Map(p.map(e => [e.id, { k: 0, on: true, c: e.y * TW + e.x }])), n: p.length };
      for (const [id, e] of R.p) R.own[e.c] = id; s.all({ r: k, t0, dt: R.dt, p });
    };
    const kill = ids => {
      ids = ids.filter(i => R.p.get(i)?.on); if (!ids.length) return; for (const i of ids) { R.p.get(i).on = false; for (let c = 0; c < R.own.length; c++) if (R.own[c] === i) R.own[c] = -1; }
      s.all({ x: ids }); const live = [...R.p].filter(([, e]) => e.on).map(([i]) => i); for (const i of live) s.add(i, ids.length);
      if (live.length <= (R.n > 1 ? 1 : 0)) { if (live.length) s.all({ win: live[0] }); R.over = true; s.after(1, begin); }
    };
    return {
      init: begin, lost: id => R && !R.over && kill([id]),
      on(id, d) {
        const p = R?.p.get(id); if (d.k === undefined || d.r !== k || !p?.on || R.over || d.k !== p.k + 1) return; const c = d.c; p.k = d.k;
        if (c < 0 || c >= TW * TH) return kill([id]);
        const o = R.own[c]; if (o >= 0 && d.k - R.tk[c] <= life(d.k)) { const t = R.tk[c]; if (o === id || t < d.k) { s.all({ c: [id, d.k, c] }); return kill([id]); } if (t === d.k) { s.all({ c: [id, d.k, c] }); return kill([id, o]); } kill([o]); s.to(id, { ok: 1 }); if (R.over) return; }
        R.own[c] = id; R.tk[c] = d.k; p.c = c; s.all({ c: [id, d.k, c] });
      },
      tick() { if (!R || R.over) return; const now = s.now(); for (const [id, p] of R.p) if (p.on && now > R.t0 + (p.k + 1) * R.dt + 1100) kill([id]); },
    };
  },
  client: g => new Trails(g),
  bot(b) {
    let R = null; const own = new Int8Array(TW * TH), tk = new Int32Array(TW * TH), busy = n => own[n] && R.k - tk[n] <= life(R.k);
    const room = c => { const seen = new Set([c]), q = [c]; while (q.length && seen.size < 90) { const x = q.shift(); for (let d = 0; d < 4; d++) { const n = step(x, d, TW, TH); if (n >= 0 && !busy(n) && !seen.has(n)) { seen.add(n); q.push(n); } } } return seen.size; };
    return {
      on(_, d) { if (d.r !== undefined) { own.fill(0); const me = d.p.find(e => e.id === b.id); R = { ...d, k: 0, on: !!me, c: me && me.y * TW + me.x, d: me?.d, mine: {} }; for (const e of d.p) { own[e.y * TW + e.x] = e.id + 1; tk[e.y * TW + e.x] = 0; } } else if (d.c) { own[d.c[2]] = d.c[0] + 1; tk[d.c[2]] = d.c[1]; } else if (d.x) { for (const i of d.x) { if (i === b.id && R) R.on = false; for (let c = 0; c < own.length; c++) if (own[c] === i + 1) own[c] = 0; } } },
      tick() {
        if (!R?.on) return; const now = b.now(); while (R.on && now >= R.t0 + R.k * R.dt) {
          const l = [R.d, (R.d + 1) % 4, (R.d + 3) % 4].map((d, i) => { const n = step(R.c, d, TW, TH); return { d, n, v: n < 0 || busy(n) ? -1 : room(n) + (i ? 0 : 3) + b.rng() * (i ? 4 : 0) + (b.rng() < .02 * (1.2 - b.level) ? 60 : 0) }; }).sort((x, y) => y.v - x.v)[0];
          R.d = l.d; R.k++; R.c = l.n; if (l.n < 0) R.on = false; else if (!busy(l.n)) { own[l.n] = b.id + 1; tk[l.n] = R.k; } b.send({ r: R.r, k: R.k, c: l.n });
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
    if (d.r !== undefined) { this.want = []; this.own = new Int8Array(TW * TH).fill(-1); this.tk = new Int32Array(TW * TH); this.R1 = { ...d, p: new Map(d.p.map(e => { const c = e.y * TW + e.x; this.own[c] = e.id; return [e.id, { on: true, d: e.d, a: null, k: 0, l: [c] }]; })) }; this.win = null; if (d.r) g.sfx('count'); return; }
    if (!R) return;
    if (d.c) { const [id, k, c] = d.c, p = R.p.get(id); if ((id !== g.id || this.demo) && p) { p.k = k; if (c >= 0) p.l.push(c); else p.wall = true; this.mark(c, id, k); } }
    if (d.ok) { const p = R.p.get(g.id); if (p) p.crash = false; }
    if (d.x) for (const i of d.x) {
      const p = R.p.get(i); if (!p?.on) continue; p.on = false; p.dead = performance.now(); for (let c = 0; c < this.own.length; c++) if (this.own[c] === i) this.own[c] = -1;
      const h = this.at(p.l.at(-1)), col = this.col(i); this.boom(h.x, .5, h.z, col, 26, 8, .55); for (let j = Math.max(0, p.l.length - life(p.k)); j < p.l.length; j += 3) { const o = this.at(p.l[j]); this.boom(o.x, .5, o.z, col, 2, 3, .34); } if (this.sc.vp) { const o = this.sc.spot(h.x, .4, h.z); g.fx.ring(o.x, o.y, 90, SLOT[i]); } g.sfx('crash', { vol: i === g.id ? 1 : .6 }); if (i === g.id) { g.buzz('fall'); g.fx.shake(14); }
    }
    if (d.win !== undefined) { this.win = d.win; if (d.win === g.id) { g.sfx('done'); g.buzz('heavy'); } }
  }
  busy(c, k) { return this.own[c] >= 0 && k - this.tk[c] <= life(k); }
  mark(c, id, k) { if (c >= 0 && !this.busy(c, k)) { this.own[c] = id; this.tk[c] = k; } }
  /** Centre d'une case, dans le monde. */
  at(c) { const a = c % TW + .5 - TW / 2, b = (c / TW | 0) + .5 - TH / 2; return this.lie ? { x: b, z: a } : { x: a, z: b }; }
  walk() {
    const R = this.R1, me = R?.p.get(this.g.id); if (!me?.on || me.crash) return; const now = this.g.now(); let guard = 0;
    while (now >= R.t0 + me.k * R.dt && !me.crash && guard++ < 40) {
      if (this.want.length) me.d = this.want.shift(); const c = step(me.l.at(-1), me.d, TW, TH); me.k++; this.g.send({ r: R.r, k: me.k, c });
      if (c < 0 || this.busy(c, me.k)) me.crash = true; if (c < 0) me.wall = true; if (c >= 0) { me.l.push(c); this.mark(c, this.g.id, me.k); }
    }
  }
  /** Un pan de mur entre deux points alignés. */
  pan(a, b, h, col, hi) { const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, w = Math.abs(a.x - b.x), d = Math.abs(a.z - b.z); if (h < .04) return; this.sc.put('box', x, 0, z, w + .46, h, d + .46, col, { b: .1 }); if (hi) this.sc.put('box', x, h - .03, z, w + .18, .07, d + .18, hi, { b: .02 }); }
  floor() {
    const { sc, X, Z } = this, a = rgb(T.dark ? '#262A31' : '#F7F8F9'), l = rgb(T.dark ? '#333944' : '#DDE1E6'), e = rgb(T.dark ? '#4A515D' : '#B9BFC9'); sc.put('box', 0, -1.022, 0, X * 2 + .4, 1, Z * 2 + .4, a, { b: 0 }); for (let x = -X + 2; x < X; x += 2) sc.put('box', x, -.022, 0, .07, .011, Z * 2, l, { b: 0 }); for (let z = -Z + 2; z < Z; z += 2) sc.put('box', 0, -.022, z, X * 2, .011, .07, l, { b: 0 });
    for (const s of [-1, 1]) { sc.put('box', s * (X + .35), -1, 0, .7, 1.7, Z * 2 + 1.4, e, { b: .14 }); sc.put('box', 0, -1, s * (Z + .35), X * 2 + 1.4, 1.7, .7, e, { b: .14 }); }
  }
  bike(x, z, a, col, s, lean) {
    const put = craft(this.sc, x, 0, z, a, s), dk = tint(col, -.35); put('box', -.05, .2, 0, 1.75, .42, .62, col, { b: .16 }); put('box', .5, .42, 0, .62, .3, .52, tint(col, .25), { b: .12 }); for (const f of [-.62, .62]) put('box', f, 0, 0, .56, .5, .4, INK, { b: .2 });
    put('box', -.22, .58, lean * .16, .62, .66, .66, dk, { b: .16 }); put('box', -.16, 1.02, lean * .24, .66, .56, .68, col, { b: .18 }); for (const d of [-.17, .17]) { put('ball', .13, 1.14, d + lean * .24, .22, .28, .24, [1, 1, 1], { b: 0 }); put('ball', .21, 1.2, d + lean * .24, .11, .16, .13, INK, { b: 0 }); }
  }
  draw(c, dt) {
    const { g, sc, R1: R } = this; if (!this.eye) this.layout(); this.lag = lerp(this.lag, dt, .03); if (!this.demo && this.lag > .0225 && this.q > 1.01) { this.q = Math.max(1, this.q - .3); this.lag = .016; } if (g.live()) this.walk();
    sc.view(0, 0, this.eye[0], this.eye[1], TILT, g.W, g.H); sc.clear(); Object.assign(sc.ground, { R: 0, a: INK, b: INK }); this.tag = []; this.floor(); if (!this.demo) g.side = R ? `${R.r + 1} sur ${ROUNDS}` : ''; const now = g.now(), pn = performance.now();
    if (R) for (const [id, p] of R.p) {
      const gone = p.dead ? clamp((pn - p.dead) / 380, 0, 1) : 0; if (gone >= 1) continue; const col = this.col(id), hi = tint(col, .45), H = WALL * (1 - gone), l = p.l, f = p.wall ? 1 : clamp((now - (R.t0 + (p.k - 1) * R.dt)) / R.dt, 0, 1), e = this.at(l.at(-1)), b = this.at(l.at(-2) ?? l[0]), h = { x: lerp(b.x, e.x, f), z: lerp(b.z, e.z, f) };
      // La queue s'enfonce dans le sol sans à-coup, sur ses dernières cases
      const from = Math.min(tail(p.k - 1) + (tail(p.k) - tail(p.k - 1)) * f, l.length - 1), s0 = Math.floor(from), u = from - s0, A0 = this.at(l[s0]), A1 = this.at(l[Math.min(s0 + 1, l.length - 1)]), thin = from > 0 ? 7 : 0; let o = { x: lerp(A0.x, A1.x, u), z: lerp(A0.z, A1.z, u) }, i = s0 + 1;
      for (; i < l.length - 1 && i <= s0 + thin; i++) { const z = this.at(l[i]); this.pan(o, z, H * clamp((i - s0 - u) / thin, 0, 1), col); o = z; }
      for (let last = null; i <= l.length - 1; i++) { const z = i === l.length - 1 ? h : this.at(l[i]), w = i === l.length - 1 ? null : this.at(l[i + 1]); last = z; if (!w || Math.abs(w.x - o.x) > .01 && Math.abs(w.z - o.z) > .01) { this.pan(o, last, H, col, hi); o = z; } }
      const d = this.lie ? [DY[p.d], DX[p.d]] : [DX[p.d], DY[p.d]], go = l.length > 1 ? Math.atan2(e.z - b.z, e.x - b.x) : Math.atan2(d[1], d[0]); p.a ??= go; const q = turn(p.a, go); p.a += q * Math.min(1, dt * 22); if (!p.dead) this.bike(h.x, h.z, p.a, col, 1.5, clamp(q * 1.4, -1, 1));
      const w = (R.t0 - now) / 1000; if (w > 0 && p.on) { this.name(id, h.x, 2.6, h.z); for (let j = 0; j < 3; j++) { const m = 1.7 + j * .9 + Math.sin(pn / 130) * .15; sc.put('cyl', h.x + d[0] * m, 0, h.z + d[1] * m, .56 - j * .12, .1, .56 - j * .12, col, { b: .03 }); } }
    }
    this.R = 60; this.shards(dt); this.finish(c); if (this.demo) return;
    if (this.win != null) text(c, this.win === g.id ? 'Gagné' : g.name(this.win), g.W / 2, g.area.y + g.area.h * .46, 40, COL[SLOT[this.win]], { w: 800 });
  }
}
