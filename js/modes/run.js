import { INK, T, COL, SLOT, face, rrect, text, board } from '../core/theme.js';
import { Swipe } from '../core/stage.js';
import { clamp } from '../core/util.js';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

/* ---------- Traînées ----------
 * Chaque téléphone avance le sien sur l'horloge commune : aucun retard sous le doigt.
 * L'hôte tranche : une case appartient à qui y est entré le premier. */
const TW = 24, TH = 32, ROUNDS = 4, SPEED = [116, 102, 90, 80];
/** Longueur d'une trace au pas k : elle s'efface par la queue, mais s'allonge, puis de plus en plus vite, pour que la manche finisse. */
const len = k => 18 + k / 6 + Math.max(0, k - 50) * .6, life = k => len(k) | 0, tail = k => Math.max(0, k - len(k) - 1);
function starts(ids, k) {
  const n = ids.length; return ids.map((id, i) => { const a = (i + (k % n)) * 2 * Math.PI / n + (n === 2 ? 0 : -Math.PI / 2), tx = -Math.sin(a), ty = Math.cos(a); return { id, x: Math.round(TW / 2 + Math.cos(a) * TW * .34), y: Math.round(TH / 2 + Math.sin(a) * TH * .34), d: Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 1 : 3) : (ty > 0 ? 2 : 0) }; });
}
const step = (c, d, W, H) => { const x = c % W + DX[d], y = (c / W | 0) + DY[d]; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };

export const trainees = {
  id: 'trainees', name: 'Traînées', rule: 'Glisse pour tourner. Ni murs ni traces : elles s\'effacent, mais s\'allongent.', secs: 0, referee: true, rounds: true,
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

class Trails {
  constructor(g) { this.g = g; this.want = []; this.sw = new Swipe(d => this.turn(this.lie ? 3 - d : d)); this.layout(); }
  /** En largeur, lignes et colonnes s'échangent : même terrain pour tous, couché sur cet écran. */
  layout() { const A = this.g.area, lie = this.lie = !!this.g.bar, w = this.nx = lie ? TH : TW, h = this.ny = lie ? TW : TH; this.q = Math.min((A.w - 20) / w, (A.h - 8) / h); this.x = (A.w - this.q * w) / 2; this.y = A.y + (A.h - this.q * h) / 2; }
  down(p) { this.sw.down(p); } move(p) { this.sw.move(p); } up() { this.sw.up(); } key(e) { this.sw.key(e); } cancel() { this.sw.up(); }
  turn(d) { const me = this.R?.p.get(this.g.id); if (!me?.on) return; const last = this.want.at(-1) ?? me.d; if (d === last || d === (last + 2) % 4) return; if (this.want.length < 3) { this.want.push(d); this.g.sfx('tick', { vol: .5 }); this.g.buzz('tick'); } }
  on(_, d) {
    const g = this.g, R = this.R;
    if (d.r !== undefined) { this.want = []; this.own = new Int8Array(TW * TH).fill(-1); this.tk = new Int32Array(TW * TH); this.R = { ...d, p: new Map(d.p.map(e => { const c = e.y * TW + e.x; this.own[c] = e.id; return [e.id, { on: true, d: e.d, k: 0, l: [c] }]; })) }; this.win = null; if (d.r) g.sfx('count'); return; }
    if (!R) return;
    if (d.c) { const [id, k, c] = d.c, p = R.p.get(id); if (id !== g.id && p) { p.k = k; p.l.push(c); this.mark(c, id, k); } }
    if (d.ok) { const p = R.p.get(g.id); if (p) p.crash = false; }
    if (d.x) for (const i of d.x) {
      const p = R.p.get(i); if (!p?.on) continue; p.on = false; p.dead = performance.now(); for (let c = 0; c < this.own.length; c++) if (this.own[c] === i) this.own[c] = -1;
      const h = this.pos(p.l.at(-1)); g.fx.burst(h.x, h.y, SLOT[i], 26, 330, 10); g.fx.ring(h.x, h.y, this.q * 5, SLOT[i]); g.sfx('crash', { vol: i === g.id ? 1 : .6 }); if (i === g.id) { g.buzz('fall'); g.fx.shake(14); }
    }
    if (d.win !== undefined) { this.win = d.win; if (d.win === g.id) { g.sfx('done'); g.buzz('heavy'); } }
  }
  busy(c, k) { return this.own[c] >= 0 && k - this.tk[c] <= life(k); }
  mark(c, id, k) { if (!this.busy(c, k)) { this.own[c] = id; this.tk[c] = k; } }
  pos(c) { const a = (c % TW + .5) * this.q, b = ((c / TW | 0) + .5) * this.q; return { x: this.x + (this.lie ? b : a), y: this.y + (this.lie ? a : b) }; }
  walk() {
    const R = this.R, me = R?.p.get(this.g.id); if (!me?.on || me.crash) return; const now = this.g.now(); let guard = 0;
    while (now >= R.t0 + me.k * R.dt && !me.crash && guard++ < 40) {
      if (this.want.length) me.d = this.want.shift(); const c = step(me.l.at(-1), me.d, TW, TH); me.k++; this.g.send({ r: R.r, k: me.k, c });
      if (c < 0 || this.busy(c, me.k)) me.crash = true; if (c < 0) me.wall = true; if (c >= 0) { me.l.push(c); this.mark(c, this.g.id, me.k); }
    }
  }
  draw(c) {
    const g = this.g, q = this.q, R = this.R; if (g.live()) this.walk();
    board(c, this.x - 4, this.y - 4, q * this.nx + 8, q * this.ny + 8, 10); if (!R) return; g.side = `${R.r + 1} sur ${ROUNDS}`; const now = g.now();
    for (const [id, p] of R.p) {
      const gone = p.dead ? clamp((performance.now() - p.dead) / 450, 0, 1) : 0; if (gone >= 1) continue; c.globalAlpha = 1 - gone; c.strokeStyle = COL[SLOT[id]]; c.lineCap = 'round'; c.lineJoin = 'round';
      const l = p.l, f = p.wall ? 1 : clamp((now - (R.t0 + (p.k - 1) * R.dt)) / R.dt, 0, 1), e = this.pos(l.at(-1)), b = this.pos(l.at(-2) ?? l[0]), hx = b.x + (e.x - b.x) * f, hy = b.y + (e.y - b.y) * f;
      // La queue glisse sans à-coup et s'affine sur ses dernières cases
      const from = Math.min(tail(p.k - 1) + (tail(p.k) - tail(p.k - 1)) * f, l.length - 1), s0 = Math.floor(from), A0 = this.pos(l[s0]), A1 = this.pos(l[Math.min(s0 + 1, l.length - 1)]), u = from - s0, thin = from > 0 ? 7 : 0; for (const pass of [2, 1]) { c.strokeStyle = pass > 1 ? INK : COL[SLOT[id]]; let ox = A0.x + (A1.x - A0.x) * u, oy = A0.y + (A1.y - A0.y) * u, i = s0 + 1;
      for (; i < l.length - 1 && i <= s0 + thin; i++) { const z = this.pos(l[i]); if (pass) { c.lineWidth = q * (.12 + .62 * clamp((i - s0 - u) / thin, 0, 1)) + (pass > 1 ? q * .3 : 0); c.beginPath(); c.moveTo(ox, oy); c.lineTo(z.x, z.y); c.stroke(); } ox = z.x; oy = z.y; }
      c.lineWidth = q * (pass > 1 ? 1.04 : .74); c.beginPath(); c.moveTo(ox, oy); for (; i < l.length - 1; i++) { const z = this.pos(l[i]); c.lineTo(z.x, z.y); } c.lineTo(hx + .01, hy); c.stroke(); }
      const hs = Math.max(q * 1.9, 22); face(c, id, hx - hs / 2, hy - hs / 2, hs, 1 - gone); c.globalAlpha = 1;
      const w = (R.t0 - now) / 1000; if (w > 0 && p.on) { text(c, id === g.id ? 'Toi' : g.name(id), hx, hy - hs / 2 - 12, 17, '#fff', { w: 700 }); const s = this.pos(l[0]), z = q * (1.8 + Math.sin(now / 130) * .3), e = this.lie ? 3 - p.d : p.d; c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(s.x + DX[e] * z, s.y + DY[e] * z, q * .22, 0, 7); c.arc(s.x + DX[e] * z * 1.5, s.y + DY[e] * z * 1.5, q * .16, 0, 7); c.fill(); }
    }
    if (this.win != null) text(c, this.win === g.id ? 'Gagné' : g.name(this.win), g.W / 2, this.y + q * this.ny / 2, 46, COL[SLOT[this.win]], { w: 800, line: true });
  }
}
