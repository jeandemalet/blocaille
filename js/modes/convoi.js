import { chord } from '../core/audio.js';
import { q as Q, o as O } from '../core/art.js';
import { onColor } from '../core/theme.js';
import { World, Ring, judge, pilot, reel, craft, aim, dist, tint, TAU, T, COL, SLOT, text, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, fence, stone } from './cogne.js';

/* ---------- Le convoi ----------
 * Une file de cubes chiffrés. On avale ce qui n'est pas plus grand que sa tête, et deux cubes pareils n'en font plus qu'un, double.
 * Toute la file tient dans un seul nombre : son total, écrit en puissances de deux. */
const SECS = 90, HUES = [2, 5, 3, 7, 1, 4, 6], WHITE = [1, 1, 1], INK = [.09, .095, .115], GAP = .1, r2 = v => Math.round(v * 100) / 100, many = n => 62 + n * 16;
const pow = v => Math.log2(v), chain = n => { const l = []; for (let v = 2 ** Math.floor(Math.log2(Math.max(2, n))); v >= 2; v /= 2) if (n & v) l.push(v); return l; }, size = v => .74 + .095 * pow(v), tone = v => HUES[(pow(v) - 1) % 7];
class Road extends World {
  constructor(o) { super(o); this.L = new Map(); }
  pace(b) { return (8.3 - .2 * pow(b.v ?? 2)) * (b.hot > 0 ? 1.6 : 1); }
  press(b) { b.cd = this.cool; b.hot = .7; this.ev.push(['dash', b]); }
  step(dt) { super.step(dt); for (const b of this.l) { for (const o of this.L.values()) if (o.v > b.v) this.wall(b, o); trail(b); } }
}
const road = n => new Road({ R: 14.5 + n * 1.7, fix: true, acc: 60, bump: .5, dash: 1, cool: 3.4 });
/** Le total change : la tête, sa taille et la file suivent. */
const load = (b, n) => { b.n = n; b.l = chain(n); b.v = b.l[0] ?? 2; b.r = size(b.v) * .5; };
/** Le chemin de la tête, que la file reprend. */
const trail = b => { const p = b.path ??= []; if (!p.length || Math.hypot(p[0][0] - b.x, p[0][1] - b.z) > .14) { p.unshift([b.x, b.z]); if (p.length > 130) p.pop(); } };
/** Où est chaque cube de la file, derrière la tête. */
const places = b => {
  const out = [], p = b.path ?? []; let need = 0, i = 0, x = b.x, z = b.z, run = 0; for (let k = 1; k < (b.l?.length ?? 0); k++) { const s = size(b.l[k]); need += size(b.l[k - 1]) / 2 + s / 2 + GAP; let done = false; while (i < p.length) { const d = Math.hypot(p[i][0] - x, p[i][1] - z); if (run + d >= need) { const u = (need - run) / d, X = lerp(x, p[i][0], u), Z = lerp(z, p[i][1], u); out.push({ x: X, z: Z, v: b.l[k], s, a: Math.atan2(z - p[i][1], x - p[i][0]) }); done = true; break; } run += d; x = p[i][0]; z = p[i][1]; i++; } if (!done) { const a = out.at(-1)?.a ?? b.dir, e = need - run; out.push({ x: x - Math.cos(a) * e, z: z - Math.sin(a) * e, v: b.l[k], s, a }); } } return out;
};
export const convoi = solo({
  id: 'convoi', name: 'Le convoi', secs: SECS, rule: 'Avale les cubes qui ne dépassent pas ta tête. Deux pareils en font un double.',
  how: 'Ta tête porte ton plus grand nombre, les autres cubes suivent. Les cubes gris sont trop gros pour toi. Croque la file des autres avec ta tête, ou avale une tête plus petite que la tienne : elle est à toi et le reste de sa file tombe par terre. Avalé, tu repars avec la moitié de ton total. L\'éclair donne un élan.',
  art: Q(12.500, 7, 10.500, 'R', 2.600) + Q(5.500, 9.500, 6.800, 'O', 1.800) + Q(.8, 11.800, 4.400, 'Y', 1.200) + O(16, 11, 1.700, 'W') + O(20.200, 11, 1.700, 'W') + O(16.400, 11.200, .8, 'K') + O(20.600, 11.200, .8, 'K'), demo: reel(() => convoi, { n: 4, span: 11, seed: 5, from: 9, secs: 9 }),
  server(s, k) {
    const W = road(s.ids.length), M = many(s.ids.length); let key = 0, next = 0, tidy = 6; const cap = t => Math.min(7.6, 1.7 + t / 15);
    const drop = (m, t) => { const l = []; for (let i = 0; i < m; i++) { let x, z, c = 0; do { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - .9); x = Math.cos(a) * d; z = Math.sin(a) * d; } while (++c < 16 && (W.l.some(b => Math.hypot(b.x - x, b.z - z) < 2.6) || c < 14 && [...W.L.values()].some(o => Math.hypot(o.x - x, o.z - z) < 1.5))); lay(l, x, z, 2 ** clamp(1 + Math.floor(cap(t) * s.rng() ** 1.8), 1, 10)); } if (l.length) s.all({ c: l }); }, lay = (l, x, z, v) => { const o = { id: key++, x: r2(x), z: r2(z), v, r: size(v) / 2 }; W.L.set(o.id, o); l.push([o.id, o.x, o.z, v]); };
    const gain = (b, v) => { load(b, b.n + v); s.set(b.id, b.n); }, best = () => Math.max(2, ...W.l.map(b => b.v));
    const J = judge(s, k, W, {
      body: () => ({ path: [] }), fresh(b) { const n = b.n ? Math.max(Math.floor(b.n / 4) * 2, best() / 8, 2) : 2; load(b, n); b.path = []; b.bite = 0; s.set(b.id, n); return {}; }, born: b => ({ n: b.n }), init() { for (let i = 0; i < 4; i++) drop(M >> 2, 0); },
      dead(id, by, b) { const l = []; for (const c of places(b)) if (Math.hypot(c.x, c.z) < W.R - .5) lay(l, c.x, c.z, c.v); if (l.length) s.all({ c: l }); const w = by === null ? null : W.b.get(by); if (w?.on) { gain(w, b.v); s.all({ n: [w.id, w.n], h: b.v }); } },
      tick(t) {
        for (const b of W.l) for (const o of W.L.values()) if (o.v <= b.v && Math.hypot(o.x - b.x, o.z - b.z) < b.r + o.r) { W.L.delete(o.id); gain(b, o.v); s.all({ e: [b.id, o.id, b.n] }); }
        const l = W.l, free = b => b.safe > W.t; for (const o of l) { if (free(o)) continue; const tail = places(o); for (const b of l) { if (b === o || free(b)) continue; for (const c of tail) { if (Math.hypot(c.x - b.x, c.z - b.z) > b.r + c.s * .45) continue; if (c.v > b.v) { W.wall(b, { x: c.x, z: c.z, r: c.s * .45 }); continue; } if (b.bite > t) continue; b.bite = t + .3; load(o, o.n - c.v); s.set(o.id, o.n); gain(b, c.v); s.all({ t: [b.id, o.id, c.v, b.n, o.n] }); tail.splice(tail.indexOf(c), 1); break; } } }
        for (const a of l) for (const b of l) if (a.on && b.on && a.v > b.v && !free(a) && !free(b) && dist(a, b) < (a.r + b.r) * 1.08) J.kill(b.id, a.id);
        if (t > next) { next = t + .25; const m = M - W.L.size; if (m > 0) drop(Math.min(6, m), t); } if (t > tidy) { tidy = t + .4; const old = [...W.L.values()].filter(o => pow(o.v) < cap(t) - 4.1).slice(0, 4); for (const o of old) W.L.delete(o.id); if (old.length) s.all({ g: old.map(o => o.id) }); }
      },
    }); return J;
  },
  client: (g, k) => new Track(g, k),
  bot(b, k) {
    const W = road(b.ids.length); let tg = null, until = 0; return pilot(b, k, W, (me, l, t) => {
      if (!me.v) return [null, 0]; const safe = o => o.born !== undefined && t - o.born < 1.7, big = l.filter(o => o.v > me.v && !safe(o)).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (big) { const d = dist(me, big); if (d < 3 + b.level * 3) { let a = aim(big, me); const R = Math.hypot(me.x, me.z); if (R > W.R - 3) a = Math.atan2(-me.z, -me.x) + (Math.sin(a - Math.atan2(me.z, me.x)) > 0 ? -1 : 1) * 1.2; return [a, d < 3 && b.rng() < b.level * .6 ? 1 : 0]; } }
      const prey = l.filter(o => o.v < me.v && !safe(o)).sort((x, y) => dist(me, x) - dist(me, y))[0]; if (prey) { const d = dist(me, prey); if (d < 3.5 + b.level * 3) return [aim(me, prey, d / 11), d < 3.6 && b.rng() < .15 + b.level * .5 ? 1 : 0]; }
      if (!tg || t > until || (tg.id !== undefined && !W.L.has(tg.id))) { let top = -1; tg = null; until = t + 1.2 + b.rng(); for (const o of W.L.values()) { if (o.v > me.v) continue; const q = (o.v ** .6) / (dist(me, o) + 1.4) * (1 + b.rng() * (1.3 - b.level)); if (q > top) { top = q; tg = o; } } if (b.rng() < .25 + b.level * .5) for (const o of l) if (!safe(o)) for (const c of places(o)) { const d = dist(me, c); if (c.v <= me.v && d < 6 && (c.v * 2) ** .6 / (d + 1.4) > top && (o.v <= me.v || dist(me, o) > 3.5)) { tg = { x: c.x, z: c.z }; until = t + .5; top = 99; } } }
      if (!tg) return [Math.atan2(-me.z, -me.x) + .8, 0]; let a = aim(me, tg); for (const o of W.L.values()) { if (o.v <= me.v) continue; const d = dist(me, o); if (d > 2.4) continue; let u = aim(me, o) - a; u = Math.atan2(Math.sin(u), Math.cos(u)); if (Math.abs(u) < .8) a -= Math.sign(u || 1) * (.95 - Math.abs(u)); } if (dist(me, tg) < .5) tg = null; return [a, 0];
    }, { on(d) { hearRoad(W, d); if (d.s) for (const o of W.l) trail(o); if (d.b) { const o = W.b.get(d.b[0]); o.path = []; if (d.n && !Array.isArray(d.n)) load(o, d.n); } } });
  },
});
/** Ce que raconte l'hôte, rangé dans le monde : les cubes par terre et les totaux. */
function hearRoad(W, d) { if (d.c) for (const [id, x, z, v] of d.c) W.L.set(id, { id, x, z, v, r: size(v) / 2, t: performance.now() }); if (d.g) for (const i of d.g) W.L.delete(i); if (d.e) { W.L.delete(d.e[1]); const b = W.b.get(d.e[0]); if (b) load(b, d.e[2]); } if (d.t) { const [a, o, , n, m] = d.t, A = W.b.get(a), B = W.b.get(o); if (A) load(A, n); if (B) load(B, m); } if (Array.isArray(d.n)) { const b = W.b.get(d.n[0]); if (b) load(b, d.n[1]); } }

class Track extends Ring {
  constructor(g, k) { super(g, k, road(g.ids.length), true); this.fly = []; }
  body() { return { path: [], n: 2, l: [2], v: 2, r: size(2) / 2 }; } born(b, d) { load(b, d.n); b.path = []; b.up = performance.now(); }
  hear(d, now) {
    const { g, W } = this, id = d.e?.[0] ?? d.t?.[0] ?? (Array.isArray(d.n) ? d.n[0] : undefined), b = id === undefined ? null : W.b.get(id), was = b?.v ?? 2, y = g.area.y + g.area.h * .34, me = id === g.id;
    if (d.e) { const o = W.L.get(d.e[1]); if (o) { this.fly.push({ x: o.x, z: o.z, v: o.v, id, t: now }); if (me) g.sfx('pick', { vol: .35, rate: 1 + Math.min(1, pow(o.v) * .08) }); } }
    if (d.t) { const [a, o, v] = d.t, B = W.b.get(o), p = B && places(B).find(c => c.v === v); if (p) { this.fly.push({ x: p.x, z: p.z, v, id: a, t: now, col: this.col(o) }); this.boom(p.x, .5, p.z, this.col(o), 9, 5, .24); } if (a === g.id) { g.sfx('slice', { vol: .7 }); g.buzz('click'); g.gain(v, g.W / 2, y, { size: 30 }); } else if (o === g.id) { g.sfx('steal', { vol: .7 }); g.buzz('twice'); g.fx.shake(6); g.gain(-v, g.W / 2, y, { size: 30, color: COL[1] }); } }
    hearRoad(W, d); if (b) { b.pop = now; if (d.h && me) { g.gain(d.h, g.W / 2, y, { size: 44 }); chord(2, 6, .8); g.buzz('heavy'); } if (b.v > was) { b.up = now; if (me) { g.note(Math.min(15, pow(b.v) + 2), { vol: .8 }); g.buzz('heavy'); if (b.v >= 16) g.fx.text(g.W / 2, y - 40, String(b.v), { size: 44, color: COL[tone(b.v)] }); this.boom(b.x, .8, b.z, this.col(id), 14, 6, .22); } } }
  }
  fell(b) { this.boom(b.x, .7, b.z, this.col(b.id), 24, 7, .34); }
  /** Les nombres, posés sur le dessus des cubes. */
  finish(c) {
    super.finish(c); const { sc, g } = this, top = g.area.y - 4; for (const e of this.nums.sort((a, b) => a.z - b.z)) { const p = sc.spot(e.x, e.y, e.z), q = sc.spot(e.x + 1, e.y, e.z), s = (q.x - p.x) * e.s, t = String(e.v); if (!this.demo && (p.y < top || s < 7)) continue; c.globalAlpha = e.a ?? 1; text(c, t, p.x, p.y + s * .02, s * [.72, .62, .48, .38][t.length - 1], e.ink, { w: 800 }); } c.globalAlpha = 1;
  }
  cube(x, z, v, a, col, ink, { s = size(v), y = 0, al = 1 } = {}) { this.sc.put('box', x, y, z, s, s, s, col, { b: s * .13, yaw: -a, a: al }); this.nums.push({ x, y: y + s, z, v, s, ink, a: al }); }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), D = T.dark, big = pow(w.v ?? 2); this.nums = []; this.shoot(w.x, w.z, 12.4 + big * .35, dt); fence(sc, this.R, (a, i) => [i % 2 ? rgb(COL[6]) : tint(stone(), .3)]); const dull = rgb(D ? '#4A515D' : '#9AA1AD');
    const my = this.me; for (const o of W.L.values()) { if (!this.seen(o.x, o.z, 1)) continue; const ok = o.v <= (w.v ?? 2), hit = ok && my?.on && !this.demo && Math.hypot(o.x - my.x, o.z - my.z) < my.r + o.r; if (hit) o.ate ??= now; if (o.ate && now - o.ate < 450) continue; const u = clamp((now - (o.t ?? 0)) / 260, 0, 1), k = tone(o.v), a = o.id * 1.7; this.cube(o.x, o.z, o.v, a, ok ? rgb(COL[k]) : dull, ok ? k === 3 || k === 4 ? '#16181D' : '#fff' : D ? '#C9CED7' : '#fff', { s: size(o.v) * (.4 + .6 * u) * .94 }); }
    for (const b of W.l) {
      const col = this.col(b.id), ink = onColor(b.id), dim = this.dim(b), pop = clamp(1 - (now - (b.pop ?? 0)) / 220, 0, 1), up = clamp(1 - (now - (b.up ?? 0)) / 380, 0, 1), run = Math.min(1, Math.hypot(b.vx, b.vz) / 7), hop = i => Math.abs(Math.sin(W.t * 9 - i * .9 + b.id)) * .12 * run;
      places(b).forEach((p, i) => { if (this.seen(p.x, p.z, 1)) this.cube(p.x, p.z, p.v, p.a, tint(col, i % 2 ? 0 : .16), ink, { s: p.s * (1 + pop * .12), y: hop(i + 1), al: dim }); });
      const s = size(b.v) * (1 + Math.sin(up * Math.PI) * .35 + pop * .06), y = hop(0); this.cube(b.x, b.z, b.v, b.dir, col, ink, { s, y, al: dim }); const put = craft(sc, b.x, y, b.z, b.dir, s); for (const d of [-.25, .25]) { put('ball', .4, .5, d, .3, .36, .3, WHITE, { b: 0, a: dim }); put('ball', .52, .58, d * .96, .14, .2, .15, INK, { b: 0, a: dim }); } if (b.hot > 0) for (const d of [-.3, .3]) put('ball', -.75, .2, d, .3, .3, .3, tint(col, .4), { b: 0, a: .5 }); this.name(b.id, b.x, y + s + .85, b.z);
    }
    this.fly = this.fly.filter(e => { const u = (now - e.t) / 200, b = W.b.get(e.id); if (u > 1 || !b?.on) return false; const s = size(e.v) * (1 - u * .5), x = lerp(e.x, b.x, u), z = lerp(e.z, b.z, u); sc.put('box', x, Math.sin(u * Math.PI) * 1.1, z, s, s, s, e.col ?? rgb(COL[tone(e.v)]), { b: s * .13, yaw: u * 4 }); return true; });
    this.gone.length = 0; this.shards(dt); this.end(c, W.l.map(b => [b.id, b.x, b.z, 3 + pow(b.v ?? 2) * .35]));
  }
}
