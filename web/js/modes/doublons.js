import { T, COL, SLOT, text } from '../core/theme.js';
import { rng, mix, clamp, lerp, ease } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { box } from '../core/mini.js';

/* ---------- Doublons ----------
 * Cinq colonnes pendent du plafond. On envoie son nombre dans l'une d'elles : deux voisins pareils n'en font qu'un, le double, et ça s'enchaîne. */
const C = 5, R = 7, PASS = .11, hue = v => v < 0 ? 8 : [2, 5, 3, 7, 1, 4, 6][(Math.log2(v) - 1) % 7], ink = v => [3, 4].includes(hue(v)) ? '#16181D' : '#fff', short = v => v < 1e4 ? String(v) : Math.round(v / 1024) + 'k';
export class Drop {
  constructor(seed) { this.seed = seed; this.c = Array.from({ length: C }, () => []); this.k = 0; this.id = 0; this.score = 0; this.hot = []; this.low = 1; this.sr = rng(mix(seed, 9901)); const r = rng(mix(seed, 9900)); for (let i = 0; i < C; i++) this.c[i].push(this.cell([2, 4, 8, 16, 32][(i * 2 + r.int(2)) % 5])); this.cur = this.draw(); this.nxt = this.draw(); }
  cell(v) { return { id: this.id++, v }; }
  draw() { const u = rng(mix(this.seed, 9950 + this.k++))(); let i = 0; for (const w of [.24, .47, .68, .85, .95]) if (u > w) i++; return 2 ** (this.low + i); }
  get top() { return Math.max(2, ...this.c.flat().map(e => e.v)); }
  can(x) { const l = this.c[x]; return !this.hot.length && (l.length < R || l.at(-1).v === this.cur); }
  fire(x) { if (!this.can(x)) return null; const e = this.cell(this.cur); this.c[x].push(e); this.cur = this.nxt; this.nxt = this.draw(); this.hot = [e]; return e; }
  find(e) { for (let x = 0; x < C; x++) { const y = this.c[x].indexOf(e); if (y >= 0) return [x, y]; } return null; }
  /** Une fusion, ou rien s'il n'y en a plus. Tout ce qui a bougé peut fusionner à son tour. */
  step() {
    while (this.hot.length) {
      const e = this.hot[0], at = this.find(e); if (!at) { this.hot.shift(); continue; } const [x, y] = at, near = [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]].map(([u, v]) => this.c[u]?.[v]).filter(o => o && o.v === e.v && e.v > 0); if (!near.length) { this.hot.shift(); continue; }
      e.v *= 2 ** near.length; const eaten = near.map(o => [o, this.find(o)]), stones = [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]].map(([u, v]) => this.c[u]?.[v]).filter(o => o?.v < 0), gone = new Set([...near, ...stones]); this.hot = [e]; for (let u = 0; u < C; u++) { let moved = false; this.c[u] = this.c[u].filter(o => { if (gone.has(o)) { moved = true; return false; } if (moved && o !== e) this.hot.push(o); return true; }); }
      this.score += e.v; let small = []; const low = Math.max(1, Math.log2(this.top) - 7); if (low > this.low) { this.low = low; const m = 2 ** low; small = this.c.flat().filter(o => o.v > 0 && o.v < m); for (let u = 0; u < C; u++) { let moved = false; this.c[u] = this.c[u].filter(o => { if (small.includes(o)) { moved = true; return false; } if (moved && !this.hot.includes(o)) this.hot.push(o); return true; }); } this.cur = Math.max(this.cur, m); this.nxt = Math.max(this.nxt, m); } return { e, eaten, stones, small };
    } return null;
  }
  /** Des pierres arrivent d'en haut, dans les colonnes les plus courtes. */
  stone(n) { const l = []; while (n-- > 0) { const m = Math.min(...this.c.map(e => e.length)); if (m >= R) break; const x = this.sr.pick([...this.c.keys()].filter(i => this.c[i].length === m)), e = this.cell(-1); this.c[x].unshift(e); l.push(e); } return l; }
  get stuck() { return !this.hot.length && ![0, 1, 2, 3, 4].some(x => this.can(x)); }
  /** Plein : il ne reste que les deux plus gros. */
  clear() { const all = this.c.flat(), keep = all.filter(e => e.v > 0).sort((a, b) => b.v - a.v).slice(0, 2); this.c = this.c.map(l => l.filter(e => keep.includes(e))); this.hot = []; return all.filter(e => !keep.includes(e)); }
  str() { let s = ''; for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const v = this.c[x][y]?.v; s += v ? hue(v) : 0; } return s; }
  copy() { const o = Object.create(Drop.prototype); Object.assign(o, this, { c: this.c.map(l => l.map(e => ({ ...e }))), hot: [] }); return o; }
}
const toll = v => v >= 512 ? 2 : v >= 128 ? 1 : 0;
/** Le coup d'un robot : il essaie chaque colonne et regarde ce que ça donne. */
const think = (s, b) => { let best = -1, top = -1e9; for (let x = 0; x < C; x++) { if (!s.can(x)) continue; const o = s.copy(); o.fire(x); let n = 0; while (o.step()) n++; const l = o.c[x], a = l.at(-2)?.v, e = l.at(-1)?.v, h = Math.max(...o.c.map(q => q.length)), w = (o.score - s.score) * .6 + n * 14 - o.c.flat().length * 5 - h * h * 1.3 + (a > 0 && e > 0 ? a === e * 2 ? 16 : a < e ? -14 : 0 : 0) + b.rng() * 46 * (1 - b.level); if (w > top) { top = w; best = x; } } return best; };
export const doublons = {
  id: 'doublons', name: 'Doublons', cat: 'calcul', secs: 90, mini: [C, R], aim: true, rule: 'Envoie ton nombre dans une colonne. Deux voisins pareils font le double.',
  how: 'Les fusions s\'enchaînent toutes seules, de haut en bas et de côté. Un bloc de 128 envoie une pierre chez un autre, un bloc de 512 en envoie deux. Une fusion juste à côté casse la pierre. Si tout est plein, il ne reste que tes deux plus gros blocs.',
  art: Q(2, 2, 6, 'B', 1.4) + Q(9, 2, 6, 'V', 1.4) + Q(16, 2, 6, 'Y', 1.4) + Q(9, 9, 6, 'R', 1.4) + Q(9, 17, 6, 'R', 1.4) + L('M4 21V13M2 15L4 12.500L6 15M20 21V13M18 15L20 12.500L22 15', 'G', 1.8),
  client: g => new Shoot(g),
  bot(b) {
    const s = new Drop(b.seed); let at = 1.2, k = b.id; return { on(_, d) { if (d.a) { s.stone(d.a); b.snap(s.str()); } }, tick(t) {
      if (t < at || !b.live()) return; if (s.stuck) { s.clear(); at = t + 2.6; b.snap(s.str()); return; } const x = think(s, b); if (x < 0) return; s.fire(x); let r, n = 0, m = 0; while (r = s.step()) { n++; m += toll(r.e.v); } at = t + 1.35 - b.level * .62 + b.rng() * .5 + n * PASS; b.score(s.score); b.snap(s.str()); const f = b.foes(); if (m && f.length) b.to(f[k++ % f.length], { a: m });
    } };
  },
};
class Shoot {
  constructor(g) { this.g = g; this.s = new Drop(g.seed); this.P = new Map(); this.ghost = []; this.wait = 0; this.next = 0; this.run = 0; this.stop = 0; this.lane = -1; this.fired = 0; this.late = null; g.snap?.(this.s.str()); }
  layout() { const A = this.g.area, land = this.g.land; this.q = Math.min((A.w - 24) / (land ? C + 2.6 : C), (A.h - 16) / (land ? R + .3 : R + 1.95), 74); this.x = (A.x ?? 0) + (A.w - this.q * C) / 2 - (land ? this.q * 1.1 : 0); const h = this.q * (land ? R + .2 : R + 1.95); this.y = A.y + (A.h - h) * .45; this.gun = land ? [this.x + this.q * (C + 1.3), this.y + this.q * (R / 2 - .2)] : [this.x + this.q * C / 2, this.y + this.q * (R + 1.05)]; }
  at(p) { const x = Math.floor((p.x - this.x) / this.q); return this.g.land && (x < -.5 || x >= C) ? -1 : clamp(x, 0, C - 1); }
  down(p) { if (this.pid !== undefined) return; this.pid = p.id; this.lane = this.at(p); this.g.buzz('tick'); } move(p) { if (p.id !== this.pid) return; const x = this.at(p); if (x !== this.lane) { this.lane = x; this.g.buzz('tick'); } }
  up(p) { if (p.id !== this.pid) return; this.pid = undefined; const x = this.lane; this.lane = -1; if (x >= 0) this.shoot(x); } cancel() { this.pid = undefined; this.lane = -1; } key(e) { const i = +e.key - 1; if (i >= 0 && i < C) this.shoot(i); }
  shoot(x) {
    const g = this.g, s = this.s, n = performance.now(); if (!g.live() || n < this.stop) return; if (s.hot.length) { this.late = x; return; } const e = s.fire(x); if (!e) { g.sfx('tap', { rate: .7, vol: .5 }); this.no = { x, t: n }; return; }
    this.P.set(e.id, { x: (this.gun[0] - this.x) / this.q - .5, y: (this.gun[1] - this.y) / this.q - .5, t: n, fly: 1 }); this.fired = n; this.wait = n + 95; this.run = 0; g.sfx('swish', { vol: .4, rate: 1.4 }); g.buzz('click'); g.snap(s.str());
  }
  on(_, d) { if (!d.a) return; const g = this.g, l = this.s.stone(d.a); if (!l.length) return; for (const e of l) this.P.set(e.id, { x: this.s.find(e)[0], y: -1.4, t: performance.now() }); g.sfx('drop'); g.buzz('heavy'); g.fx.shake(7); g.snap(this.s.str()); }
  pass(n) {
    const g = this.g, s = this.s, r = s.step(); if (!r) { this.wait = 0; if (this.run === 0) g.sfx('place', { vol: .5 }); g.snap(s.str()); const x = this.late; this.late = null; if (s.stuck) this.full(n); else if (x !== null) this.shoot(x); return; }
    const { e, eaten, stones, small } = r, p = this.P.get(e.id), X = this.x + (p.x + .5) * this.q, Y = this.y + (p.y + .5) * this.q; for (const [o] of eaten) { const f = this.P.get(o.id); if (f) this.ghost.push({ ...f, v: o.v, to: e.id, t: n }); this.P.delete(o.id); } for (const o of [...stones, ...small]) { const f = this.P.get(o.id); if (f) g.fx.burst(this.x + (f.x + .5) * this.q, this.y + (f.y + .5) * this.q, hue(o.v), 8, 240, this.q * .15); this.P.delete(o.id); } if (stones.length) g.sfx('crash', { vol: .4, rate: 1.3 }); if (small.length) g.sfx('done', { vol: .5 });
    this.run++; p.pop = n; g.score(s.score); g.note(Math.min(16, this.run * 2 + Math.max(0, Math.log2(e.v) - 5)), { vol: .75 }); g.buzz(this.run > 1 ? 'heavy' : 'click'); const big = e.v >= 128; g.fx.burst(X, Y, hue(e.v), 5 + this.run * 3, 200 + this.run * 40, this.q * .14); if (big || this.run > 2) g.gain(e.v, clamp(X, 64, g.W - 64), Y - this.q * .3, { size: big ? 34 : 24 }); if (big) { chord(2 + this.run, 4, .6); g.fx.ring(X, Y, this.q * 1.6, hue(e.v)); }
    const m = toll(e.v); if (m) { const f = g.foe?.(); if (f !== null && f !== undefined) { g.to(f, { a: m }); const o = g.foeAt?.(f); if (o) g.fx.fly?.(X, Y, o.x, o.y, 8); } } this.wait = n + PASS * 1000 + 40;
  }
  full(n) { const g = this.g, l = this.s.clear(); this.stop = n + 1800; g.sfx('crash'); g.buzz('fall'); g.fx.shake(14); g.fx.text(this.x + this.q * C / 2, this.y + this.q * 3, 'Plein !', { size: 34, dur: 1.3 }); for (const o of l) { const f = this.P.get(o.id); if (f) g.fx.burst(this.x + (f.x + .5) * this.q, this.y + (f.y + .5) * this.q, hue(o.v), 5, 260, this.q * .15); this.P.delete(o.id); } g.snap(this.s.str()); }
  tile(c, x, y, v, k = 1) { const q = this.q, z = (q - 4) * k; box(c, x - z / 2, y - z / 2, z, z, q * .18 * k, COL[hue(v)]); if (v < 0) { c.fillStyle = 'rgba(0,0,0,.18)'; for (const [a, b] of [[-.2, -.18], [.18, .04], [-.1, .2]]) box(c, x + a * z - z * .07, y + b * z - z * .07, z * .14, z * .14, z * .04, 'rgba(0,0,0,.2)'); return; } const t = short(v); text(c, t, x, y + z * .035, z * [0, .52, .5, .42, .34, .3][Math.min(5, t.length)], ink(v), { w: 800 }); }
  draw(c, dt) { const n = performance.now(); if (this.wait && n > this.wait) this.pass(n); this.paint(c, dt, n); }
  paint(c, dt, n) {
    const { q, x, y, s } = this, no = this.no && n - this.no.t < 260 ? this.no : null; for (let i = 0; i < C; i++) { const on = i === this.lane; box(c, x + i * q + 2, y - 4, q - 4, q * R + 8, q * .2, on ? T.line : T.panel); if (on && !this.demo) { const e = Math.min(R - 1, s.c[i].length); c.globalAlpha = .3; if (s.c[i].length < R) this.tile(c, x + (i + .5) * q, y + (e + .5) * q, s.cur); c.globalAlpha = 1; } }
    if (no) { c.globalAlpha = .5 * (1 - (n - no.t) / 260); box(c, x + no.x * q + 2, y - 4, q - 4, q * R + 8, q * .2, COL[1]); c.globalAlpha = 1; }
    s.c.forEach((l, i) => l.forEach((e, j) => { const p = this.P.get(e.id) ?? (this.P.set(e.id, { x: i, y: j, t: n }), this.P.get(e.id)); const k = Math.min(1, dt * (p.fly && n - p.t < 110 ? 34 : 19)); p.x = lerp(p.x, i, k); p.y = lerp(p.y, j, k); }));
    this.ghost = this.ghost.filter(g => n - g.t < 120); for (const o of this.ghost) { const u = ease.out((n - o.t) / 120), e = this.P.get(o.to); if (!e) continue; this.tile(c, x + (lerp(o.x, e.x, u) + .5) * q, y + (lerp(o.y, e.y, u) + .5) * q, o.v, 1 - u * .25); }
    for (const l of s.c) for (const e of l) { const p = this.P.get(e.id), u = p.pop ? clamp((n - p.pop) / 220, 0, 1) : 1; this.tile(c, x + (p.x + .5) * q, y + (p.y + .5) * q, e.v, 1 + Math.sin(u * Math.PI) * .2); }
    if (this.gun) { const [X, Y] = this.gun, k = ease.back(clamp((n - this.fired) / 220, 0, 1)), tx = this.lane >= 0 && !this.g.land ? clamp((x + (this.lane + .5) * q - X) * .16, -q, q) : 0; this.hx = lerp(this.hx ?? 0, tx, Math.min(1, dt * 14)); if (n > this.stop) this.tile(c, X + this.hx, Y, s.cur, 1.08 * Math.max(.05, k)); c.globalAlpha = .8; this.tile(c, X + (this.g.land ? 0 : q * 1.25), Y + (this.g.land ? q * 1.2 : q * .16), s.nxt, .62); c.globalAlpha = 1; } if (this.P.size > 90) { const live = new Set(s.c.flat().map(e => e.id)); for (const i of this.P.keys()) if (!live.has(i)) this.P.delete(i); }
  }
}
{ let v = null, was = 1e9, at = 0; doublons.demo = [7, (c, t) => { const none = () => { }; if (t < was) { v = Object.create(Shoot.prototype); Object.assign(v, { g: { id: 1, score: none, gain: none, note: none, buzz: none, sfx: none, snap: none, live: () => true, area: { x: 0, y: 0, w: 100, h: 100 }, W: 100, fx: { burst: none, text: none, ring: none, shake: none } }, s: new Drop(14), P: new Map(), ghost: [], wait: 0, run: 0, stop: 0, lane: -1, fired: -999, late: null, demo: true, q: 18, x: 5, y: 5 }); v.gun = [50, 86]; at = .5; } const dt = clamp(t - was, 0, .1); was = t; const n = t * 1000 + 1; if (v.wait && n > v.wait) { const r = v.s.step(); if (!r) v.wait = 0; else { const p = v.P.get(r.e.id); for (const [o] of r.eaten) { const f = v.P.get(o.id); if (f && p) v.ghost.push({ ...f, v: o.v, to: r.e.id, t: n }); v.P.delete(o.id); } if (p) p.pop = n; v.wait = n + 160; } } else if (!v.wait && t > at) { at = t + .75; const x = think(v.s, { rng: () => 0, level: 1 }); if (x >= 0) { const e = v.s.fire(x); v.P.set(e.id, { x: 2, y: 4, t: n, fly: 1 }); v.fired = n; v.wait = n + 110; } } c.save(); c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); v.paint(c, dt, n); c.restore(); }]; }
