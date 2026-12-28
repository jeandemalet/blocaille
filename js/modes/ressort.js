import { T, COL, SLOT, text, rrect } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { q as Q, l as L } from '../core/art.js';
import { chord } from '../core/audio.js';
import { PAL, fine } from './arena.js';
import { aide } from './aide.js';

/* ---------- Le ressort ----------
 * Un ressort descend un escalier : le doigt étire sa tête jusqu'à une marche, on lâche, et la queue suit.
 * Le geste suivant se prépare en vol : enchaîner sans attendre donne de l'élan, donc des bonds plus vifs et plus longs. */
const N = 400, RUSH = N - 75, SECS = 100, C = 3, STEP = 1.1, DEEP = 1.25, TALL = .62, BACK = 5, key = (i, c) => i * 7 + c + C;
/** L'escalier : une suite de tronçons tirés au sort. Chaque marche a sept places. */
export class Stairs {
  constructor(seed) {
    const r = rng(mix(seed, 25220)), kinds = ['trous', 'vide', 'verre', 'meubles', 'fourche', 'palier', 'billes', 'rampe', 'etroit']; this.map = new Map(); this.cats = []; this.flat = new Set(); this.spans = []; let i = 6, bag = [], was = '';
    const set = (a, c, k) => { if (a > 3 && a < N && Math.abs(c) <= C) this.map.set(key(a, c), k); }, row = (a, k) => { for (let c = -C; c <= C; c++) set(a, c, k); };
    while (i < N - 12) {
      if (!bag.length) { bag = r.shuffle([...kinds, 'trous', 'meubles']); if (bag.at(-1) === was) bag.unshift(bag.pop()); } const k = was || i > 6 ? bag.pop() : r.pick(['meubles', 'palier', 'rampe']), hard = i / N, n = 9 + r.int(6), b = Math.min(N - 8, i + n), side = r() < .5 ? -1 : 1; was = k; this.spans.push({ a: i, b, k });
      if (k === 'trous') { let c = r.int(5) - 2; for (let j = i; j < b; j++) { c = clamp(c + r.int(3) - 1, -C, C); for (let q = -C; q <= C; q++) if (Math.abs(q - c) > 1 && r() < .45 + hard * .3) set(j, q, 'x'); } }
      else if (k === 'vide') { for (let j = i + 1; j < b; j += 3 + r.int(3)) { const w = 1 + (r() < .3 + hard * .4 ? 1 : 0); for (let q = 0; q < w; q++) row(j + q, 'x'); if (r() < .5) set(j + w, r.int(7) - C, 'c'); j += w - 1; } }
      else if (k === 'verre') { for (let j = i; j < b; j++) { row(j, 'v'); if ((j - i) % 2) set(j, r.int(7) - C, ''); } }
      else if (k === 'meubles') { for (let j = i; j < b; j += 1 + r.int(2)) { const c = r.int(7) - C; set(j, c, 'm'); set(j, clamp(c + 1, -C, C), 'm'); if (r() < .5) set(j, clamp(c - 3, -C, C), 'm'); } this.cats.push({ i: i + (n >> 1), T: r.range(3, 4.6), ph: r() }); for (let q = -C; q <= C; q++) this.map.delete(key(i + (n >> 1), q)); }
      else if (k === 'fourche') { for (let j = i; j < b; j++) { set(j, 0, 'x'); if (j % 2) set(j, side, 'x'); if (r() < .55) set(j, side * (2 + r.int(2)), 'x'); if (r() < .3) set(j, -side * (1 + r.int(3)), 'm'); } for (let j = i + 1; j < b - 6; j += 6) { set(j, side * 2, 'c'); set(j + 6, side * 2, ''); } }
      else if (k === 'palier') { for (let j = i; j < b; j++) this.flat.add(j); for (let j = i + 1; j < b; j += 3) this.cats.push({ i: j, T: r.range(2.6, 4.4), ph: r() }); if (r() < .6) set(i + 4, r.int(7) - C, 'c'); }
      else if (k === 'billes') { for (let j = i; j < b; j++) for (let q = -C; q <= C; q++) { const u = r(); if (u < .3) set(j, q, 'b'); else if (u < .36 + hard * .1) set(j, q, 'x'); } }
      else if (k === 'rampe') { for (let j = i; j < b; j++) for (let q = -C; q <= C; q++) if (q * side < 2 && r() < .3 + hard * .15) set(j, q, r() < .5 ? 'm' : 'x'); const a = i + 1; for (let j = a; j < a + 12; j++) set(j, side * C, j === a ? 'r' : j === a + 11 ? '' : 's'); }
      else { const c = r.int(3) - 1; for (let j = i; j < b; j++) for (let q = -C; q <= C; q++) if (Math.abs(q - c - Math.round(Math.sin(j * .6) * 1.4)) > 1) set(j, q, 'x'); }
      i = b + 2 + r.int(2);
    }
    // Un élan finit toujours sur une place libre, sinon on y rebondirait sans fin
    for (const [k, v] of [...this.map]) { const a = Math.floor(k / 7), c = k % 7 - C, n = v === 'c' ? 6 : v === 'r' ? 11 : v === 'b' ? 3 : 0; if (n) { const q = v === 'b' ? clamp(c + (a * 7 + c * 3) % 3 - 1, -C, C) : c; if ('mxs'.includes(this.at(a + n, q) || '-')) this.map.delete(key(a + n, q)); } }
    // Un passage existe toujours, sans verre, sans billes et sans élan : là où il manque, une marche entière revient
    let open = new Set([key(0, 0)]); const at = []; at[0] = open; for (let j = 1; j <= N; j++) { const l = at[j] = new Set(), go = () => { for (let c = -C; c <= C; c++) if (this.clean(j, c)) for (let n = 1; n <= 3; n++) for (let d = -2; d <= 2; d++) if (at[j - n]?.has(c + d) || j - n === 0 && c + d === 0) l.add(c); }; go(); if (!l.size && !at[j - 1].size && !at[j - 2]?.size) { this.fixed = (this.fixed ?? 0) + 1; for (let c = -C; c <= C; c++) this.map.delete(key(j, c)); go(); } } this.ways = at; this.prune();
    this.x = new Float32Array(N + 30); this.y = new Float32Array(N + 30); let v = 0; for (let j = 1; j < N + 30; j++) { if (r() < .12) v = r.range(-.42, .42); this.x[j] = this.x[j - 1] + v; this.y[j] = this.y[j - 1] - (this.flat.has(j) ? .1 : TALL); }
    this.balls = [r.range(17, 32), r.range(42, 58)].filter(() => r() < .8).map(T => ({ T, v: 8.5, c: Array.from({ length: 50 }, () => r.int(7) - C) }));
  }
  /** Une place d'où l'on ne peut plus descendre devient un trou : personne ne reste coincé. */
  prune() { const live = []; for (let j = N; j >= 0; j--) { const l = live[j] = new Set(); if (j === N) for (let c = -C; c <= C; c++) l.add(c); else for (let c = -C; c <= C; c++) for (let n = 1; n <= 3; n++) for (let d = -2; d <= 2; d++) if (j + n <= N && live[j + n].has(c + d) && (j + n === N || this.clean(j + n, c + d))) l.add(c); for (let c = -C; c <= C; c++) if (!l.has(c)) { for (let d = -2; d <= 2; d++) if (l.has(c + d) && this.clean(j, c + d)) { l.add(c); break; } if (!l.has(c)) { const k = this.at(j, c); if (k !== 'm' && k !== 's') this.map.set(key(j, c), 'x'); this.ways[j].delete(c); } } } }
  at(i, c) { return this.map.get(key(i, c)) ?? ''; }
  clean(i, c) { const k = this.at(i, c); return k === '' || k === 'c' || k === 'r'; }
  walk(e, t) { return Math.sin((t / e.T + e.ph) * Math.PI * 2) * C; }
  ball(b, t) { const s = (t - b.T) * b.v - 8, u = Math.max(0, s) / 9, k = Math.min(48, u | 0), f = clamp((u - k) * 2.2 - .6, 0, 1); return { s, c: lerp(b.c[k], b.c[k + 1], f) }; }
  safe(i) { for (let j = Math.min(N, Math.max(0, i)); j > 0; j--) for (const c of this.ways[j]) return [j, c]; return [0, 0]; }
}
/** Un ressort : mêmes règles pour le doigt et pour les robots. */
export class Coil {
  constructor(K, c = 0) { Object.assign(this, { K, t: 0, i: 0, c, go: null, next: null, combo: 0, land: -9, stun: 0, broke: new Map(), sit: 0, ev: [], pull: 1, done: 0, last: [0, c], hit: new Set() }); }
  get reach() { return 3 + (this.combo > 2 ? 1 : 0) + (this.combo > 5 ? 1 : 0); }
  kind(i, c) { const k = this.K.at(i, c); return k === 'v' && this.t < (this.broke.get(key(i, c)) ?? -1) ? 'x' : k; }
  /** Le geste : n marches plus bas, d places de côté. Pendant un bond, il attend l'arrivée. */
  fire(n, d) { if (this.done) return; if (!n && !d) n = 1; this.next = [clamp(n, 0, 5), clamp(d, -2, 2)]; this.told = this.t; }
  start(i, c, dur, k) { this.go = { i: this.i, c: this.c, I: Math.min(N, i), Q: clamp(c, -C, C), t0: this.t, dur, k }; this.ev.push(['part', k]); }
  smash(i, c) { this.broke.set(key(i, c), this.t + BACK); }
  crush(why = 'aplati') { if (this.done || this.go && this.go.k !== 'saut') return; this.go = null; this.stun = this.t + .75; this.combo = 0; this.next = null; this.ev.push([why]); }
  step(dt) {
    this.t += dt; if (this.done) return; const t = this.t, K = this.K, g = this.go;
    if (g) { if (t < g.t0 + g.dur) return; this.go = null; this.land = t; if (g.k === 'chute') { [this.i, this.c] = this.last; this.stun = t + .2; this.ev.push(['pose']); return; } this.i = g.I; this.c = g.Q; this.touch(g.k); return; }
    for (const [j, b] of K.balls.entries()) { const q = K.ball(b, t); if (!this.hit.has(j) && Math.abs(q.s - this.i) < .7 && Math.abs(q.c - this.c) < .95) { this.hit.add(j); this.crush('boule'); return; } }
    if (this.kind(this.i, this.c) === 'v' && t - this.land > 1.3) { this.smash(this.i, this.c); this.ev.push(['verre', key(this.i, this.c)]); return this.fall(); }
    if (t < this.stun || !this.next) return; const [n, d] = this.next, quick = t - this.land < .2; this.next = null; const k = Math.min(n, this.reach); this.combo = quick ? Math.min(8, this.combo + 1) : t - this.land < .45 ? this.combo : 0;
    if (this.K.at(this.i, this.c) === 'v') { this.smash(this.i, this.c); this.ev.push(['verre', key(this.i, this.c)]); } this.start(this.i + k, this.c + d, (.39 + .045 * k + (d && !k ? .02 : 0)) * (1 - .045 * this.combo) * (this.i > RUSH ? .82 : 1) / this.pull, 'saut');
  }
  fall() { this.combo = 0; this.next = null; this.go = { i: this.i, c: this.c, I: this.i, Q: this.c, t0: this.t, dur: .85, k: 'chute' }; this.ev.push(['chute']); }
  /** L'arrivée sur une marche. */
  touch(how) {
    const { i, c, K } = this, k = this.kind(i, c); if (i >= N) { this.done = this.t; this.ev.push(['fin']); return; } if (i > RUSH && !this.rush) { this.rush = true; this.ev.push(['ligne']); }
    if (k === 'x' || k === 's' && how !== 'rampe') return this.fall();
    if (k === 'm') { this.combo = 0; this.next = null; const [a, b] = this.last; this.ev.push(['cogne']); return this.start(a, b, .4, 'recul'); }
    if (K.cats.some(e => e.i === i && Math.abs(K.walk(e, this.t) - c) < .85)) { this.combo = 0; this.next = null; this.ev.push(['chat']); const [a, b] = K.safe(i - 2); return this.start(a, b, .5, 'recul'); }
    this.last = [i, c]; if (k === 'c') { this.ev.push(['coussin']); return this.start(i + 6, c, .5, 'coussin'); } if (k === 'r') { this.ev.push(['rampe']); return this.start(i + 11, c, .85, 'rampe'); }
    if (k === 'b') { this.combo = 0; this.next = null; this.ev.push(['billes']); return this.start(i + 3, c + (i * 7 + c * 3) % 3 - 1, .75, 'billes'); }
    this.ev.push(['touche', this.combo]);
  }
  to(t) { while (this.t < t - 1e-6) this.step(Math.min(t - this.t, 1 / 60)); }
}
/** Un robot : il compare les marches à portée, regarde un bond plus loin, et enchaîne plus ou moins vite. */
export function think(m, lv, r, st) {
  if (m.done || m.next || m.t < m.stun) return; const g = m.go, i = g ? g.I : m.i, c = g ? g.Q : m.c; if (g && (g.k === 'chute' || g.k === 'coussin' && m.kind(i, c) === 'x')) return; const id = g ? g.t0 : m.land; if (st.id !== id) { st.id = id; st.at = m.t + (g ? g.dur * lerp(.95, .8, lv) : 0) + lerp(.25, .15, lv) * (.5 + r()); if (m.stun > m.t) st.at = m.stun + .1; } if (m.t < st.at) return;
  let best = -99, pick = [1, 0]; const K = m.K, val = (a, b, t) => { if (a >= N) return 3; const k = m.kind(a, b); if (Math.abs(b) > C || k === 'x' || k === 'm' || k === 's') return -9; if (K.cats.some(e => e.i === a && Math.abs(K.walk(e, t) - b) < 1.2)) return -6; if (K.balls.some(q => { const w = K.ball(q, t + .15); return Math.abs(w.s - a) < 2 && Math.abs(w.c - b) < 1.3; })) return -5; return k === 'c' ? 2 + lv * 3 : k === 'r' ? 3 + lv * 5 : k === 'b' ? -1.5 : 0; };
  for (let n = 0; n <= m.reach; n++) for (let d = -2; d <= 2; d++) { if (!n && !d) continue; let v = val(i + n, c + d, m.t + .4); if (v > -4) { let f = -9; for (let p = 1; p <= 3; p++) for (let e = -2; e <= 2; e++) f = Math.max(f, val(i + n + p, c + d + e, m.t + .9) + p * .6); v += f * .7; } v += n * (n > 2 + lv * 2.5 ? .4 : 1) - Math.abs(d) * .12 + r() * (1.3 - lv); if (v > best) { best = v; pick = [n, d]; } }
  if (r() < (1 - lv) * .1 + .012) pick = [Math.max(1, pick[0] + (r() < .5 ? 1 : -1)), pick[1] + r.int(3) - 1]; m.fire(...pick);
}
const tow = (lead, s) => 1 + clamp((lead - s - 8) / 70, 0, 1) * .16, seat = (g, id) => { const i = g.ids.indexOf(id), n = g.ids.length; return Math.round((i - (n - 1) / 2) * (n > 5 ? 1.2 : 1)); };
/** Ce que les autres reçoivent : un départ de bond, ou une place. */
const KIND = ['pose', 'saut', 'chute', 'recul', 'coussin', 'rampe', 'billes', 'fin'], pack = m => { const g = m.go; return m.done ? [N, m.c, N, m.c, 0, 7] : g ? [g.i, g.c, g.I, g.Q, Math.round(g.dur * 100) / 100, KIND.indexOf(g.k)] : [m.i, m.c, m.i, m.c, 0, 0]; };
export const ressort = {
  id: 'ressort', name: 'Le ressort', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Glisse vers une marche pour étirer ton ressort, lâche : il bascule dessus.',
  how: 'Glisse vers le bas : plus tu vas loin, plus tu sautes de marches. De côté, tu changes de place. Prépare le geste suivant pendant le bond : enchaîner donne de l\'élan, et des bonds plus longs. Les coussins et la rampe dorée font gagner du terrain. Les trous, les meubles, les billes et le chat en font perdre. Le verre casse derrière toi. Tombe sur un autre ressort pour l\'aplatir.',
  art: L('M4 19V13H10V7H16', 'K', 2.4) + Q(12.5, 1.2, 7, 'R', 1.2).replace(/height="[^"]*"/, 'height="1.7"') + Q(12.5, 3.6, 7, 'R', 1.2).replace(/height="[^"]*"/, 'height="1.7"') + L('M19 5C24 8 23 14 20 19', 'R', 2) + L('M4 20H22', 'G', 2),
  server(s) { const fin = new Set(); let stop = 0; return { on(id, d) { if (d.f && !fin.has(id)) { fin.add(id); s.all({ p: id, n: fin.size }); if (fin.size === 1) stop = s.now() + 13000; } }, tick() { if (fin.size && (s.alive().every(i => fin.has(i)) || s.now() > stop)) s.end(1.6); }, lost(id) { fin.delete(id); } }; },
  client: g => new Slide(g),
  bot(b) {
    const m = new Coil(new Stairs(b.seed), seat(b, b.id)), st = {}, gh = {}, hit = {}; let said = -1, end = false; return {
      on(f, d) { if (Array.isArray(d)) gh[f] = d; else if (d?.e) m.crush(); else if (d?.k) m.broke.set(d.k, m.t + BACK); },
      tick(t) {
        if (t <= 0 || !b.live()) return; m.pull = tow(Math.max(0, ...Object.values(gh).map(q => q[2])), m.i) * lerp(.94, 1, b.level); while (m.t < t - 1e-6) { think(m, b.level, b.rng, st); m.step(Math.min(t - m.t, 1 / 60)); }
        let tell = t - said > .6; for (const [e, k] of m.ev) { tell = true; if (e === 'verre') b.cast({ k }); if (e === 'touche' && t > 3) for (const id of b.foes()) { const q = gh[id]; if (q && q[2] === m.i && q[3] === m.c && q[5] < 2 && t > (hit[id] ?? 0)) { hit[id] = t + 3; b.to(id, { e: 1 }); m.combo++; } } } m.ev.length = 0;
        if (!end && m.done) { end = true; b.score(1000 + Math.round((SECS - m.done) * 10)); b.send({ f: 1 }); } else if (!end) b.score(Math.floor(m.i / N * 999)); if (tell) { said = t; b.cast(pack(m)); }
      },
    };
  },
};
ressort.demo = (() => { let v = null, was = 1e9; return [8, (c, t) => { if (t < was) { was = t; v?.close(); const none = () => { }; v = new Slide({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 8, plays: true, demo: true, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, now: () => t * 1000, live: () => true, foes: () => [], name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, cast: none, send: none, to: none, score: none, fx: new Proxy({}, { get: () => none }) }); v.rob = rng(4); } if (t - was > .3) v.cam = null; was = t; v.q_ = c.getTransform().a; v.draw(c, .033, t + 1); }]; })();

const PURE = [1, 1, 1], INK = [.09, .095, .115], WOOD = rgb('#C98F52'), ICE = rgb('#A9DCEB'), GOLD = PAL[3], TURNS = 11, ARC = 9, THIN = .118, HIGH = TURNS * THIN, SKIN = [2, 5, 6, 4, 3, 1], PX = 36;
/** Un bout de fil entre deux points. */
const rod = (sc, x, y, z, X, Y, Z, w, col, a) => { const dx = X - x, dy = Y - y, dz = Z - z, n = Math.hypot(dx, dy, dz) || .001, p = Math.asin(-dy / n) / 2, h = Math.atan2(dx, dz) / 2, cp = Math.cos(p), sp = Math.sin(p), cw = Math.cos(h), sw = Math.sin(h); sc.put('box', (x + X) / 2, (y + Y) / 2 - w / 2, (z + Z) / 2, w, w, n + w * .55, col, { b: .03, a, q: [cw * sp, sw * cp, -sw * sp, cw * cp] }); };
class Slide {
  constructor(g) { this.g = g; this.K = new Stairs(g.seed); this.me = new Coil(this.K, seat(g, g.id)); this.sc = new Scene(); this.sc.ground.mode = 3; this.sc.deep = 0; this.gh = {}; this.bits = []; this.said = 0; this.st = {}; this.hurt = {}; this.warn = {}; this.pull = 0; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const n = g.scores?.[g.id] || 0, m = this.me; m.t = t; if (n >= 1000) { m.i = N; m.done = t; } else [m.i, m.c] = m.last = this.K.safe(Math.floor(n / 999 * N)); } }
  close() { this.sc.close(); }
  down(p) { if (this.hold) return; this.hold = { id: p.id, x: p.x, y: p.y, n: 0, d: 0 }; }
  move(p) { const h = this.hold; if (!h || h.id !== p.id) return; h.n = clamp(Math.round((p.y - h.y) / PX), 0, this.me.reach); h.d = clamp(Math.round((p.x - h.x) / PX), -2, 2); const k = h.n * 9 + h.d; if (k !== h.k) { h.k = k; this.g.buzz('tick'); } }
  up(p) { const h = this.hold; if (!h || h.id !== p.id) return; this.move(p); this.hold = null; this.used = true; this.me.fire(h.n, h.d); }
  cancel() { this.hold = null; }
  key(e) { const m = this.me; if (/^[1-5]$/.test(e.key)) { this.used = true; m.fire(+e.key, this.lean ?? 0); this.lean = 0; } else if (e.key === 'ArrowDown' || e.key === ' ') { this.used = true; m.fire(2, this.lean ?? 0); this.lean = 0; } else if (e.key === 'ArrowLeft') this.lean = clamp((this.lean ?? 0) - 1, -2, 2); else if (e.key === 'ArrowRight') this.lean = clamp((this.lean ?? 0) + 1, -2, 2); }
  on(f, d) {
    const g = this.g; if (Array.isArray(d)) { const G = this.gh[f]; if (!G || G.d.some((v, i) => v !== d[i])) this.gh[f] = { d, t: performance.now() }; return; }
    if (d?.k) { this.me.broke.set(d.k, this.me.t + BACK); return; } if (d?.e) { if (g.plays) { this.me.crush(); this.by = f; } return; }
    if (d?.p !== undefined) { const mine = d.p === g.id; g.fx.text(g.W / 2, g.area.y + g.area.h * (mine ? .34 : .14), mine ? (d.n === 1 ? 'Premier' : d.n + 'e') : g.name(d.p) + ' est arrivé', { size: mine ? 46 : 20, color: COL[SLOT[d.p]] }); if (mine) { chord(3, 6, 1); g.buzz('heavy'); } }
  }
  spot(i, c) { const K = this.K, a = clamp(i, 0, N + 28), j = a | 0, u = a - j; return [lerp(K.x[j], K.x[j + 1], u) + c * STEP, lerp(K.y[j], K.y[j + 1], u), a * DEEP]; }
  dust(p, n, col, k = 1) { for (let i = 0; i < n && this.bits.length < 110; i++) this.bits.push({ x: p[0], y: p[1] + .2, z: p[2], vx: (Math.random() - .5) * 6 * k, vy: 2 + Math.random() * 5 * k, vz: (Math.random() - .5) * 6 * k, col, t: 0, s: .09 + Math.random() * .13 }); }
  say(s, size = 26, color) { const g = this.g; g.fx.text(g.W / 2, g.area.y + g.area.h * .2, s, { size, color }); }
  events() {
    const g = this.g, m = this.me; let tell = false; for (const [e, k] of m.ev) {
      tell = true; const p = this.spot(m.i, m.c);
      if (e === 'part') { if (k === 'saut') g.sfx('swish', { vol: .22, rate: 1.5 + m.combo * .05 }); }
      else if (e === 'touche') { g.sfx('tick', { vol: .5 }); g.note(k + 1, { vol: .35 + k * .03 }); g.buzz('click'); this.dust(p, 2 + k, PAL[SLOT[g.id]], .5); if (k === 3 || k === 6) this.say(k === 3 ? 'Bonds de quatre' : 'Bonds de cinq', 24, COL[7]); this.stomp(); }
      else if (e === 'chute') { g.sfx('drop', { vol: .6 }); g.buzz('fall'); g.fx.shake(6); } else if (e === 'pose') g.sfx('pop', { vol: .4 });
      else if (e === 'cogne') { g.sfx('hit', { vol: .7 }); g.buzz('heavy'); g.fx.shake(8); this.dust(p, 8, WOOD); } else if (e === 'chat') { g.sfx('bad', { vol: .4, rate: 1.7 }); g.buzz('heavy'); g.fx.shake(7); this.say('Le chat'); }
      else if (e === 'coussin') { g.sfx('pop', { vol: .7, rate: .7 }); g.buzz('twice'); this.dust(p, 8, PAL[4]); } else if (e === 'rampe') { chord(2, 4, .6); g.sfx('swish', { vol: .7, rate: .8 }); g.buzz('twice'); this.say('La rampe', 26, COL[3]); }
      else if (e === 'billes') { g.sfx('count', { vol: .6, rate: 1.4 }); g.buzz('heavy'); this.dust(p, 9, PAL[5]); } else if (e === 'verre') { g.sfx('slice', { vol: .4, rate: 1.5 }); g.cast({ k }); this.dust(p, 9, ICE); }
      else if (e === 'aplati' || e === 'boule') { g.sfx('crash', { vol: .55 }); g.buzz('fall'); g.fx.shake(12); this.say(e === 'boule' ? 'La boule' : 'Aplati', 30, this.by && e !== 'boule' ? g.color(this.by) : undefined); }
      else if (e === 'ligne') { chord(3, 4, .8); g.sfx('go', { vol: .5 }); g.buzz('twice'); this.say('Dernière volée', 30, COL[7]); }
      else if (e === 'fin') { g.score(1000 + Math.round((SECS - m.done) * 10)); g.send({ f: 1 }); for (const c of [1, 3, 5]) this.dust(p, 14, PAL[c], 1.6); }
    } m.ev.length = 0; return tell;
  }
  /** Atterrir sur un autre ressort l'aplatit. */
  stomp() { const g = this.g, m = this.me; if (m.t < 3) return; for (const id of g.foes()) { const q = this.gh[id]?.d; if (!q || q[2] !== m.i || q[3] !== m.c || q[5] > 1 || m.t < (this.hurt[id] ?? 0)) continue; this.hurt[id] = m.t + 3; g.to(id, { e: 1 }); m.combo = Math.min(8, m.combo + 1); g.sfx('boom', { vol: .4 }); g.buzz('heavy'); this.dust(this.spot(m.i, m.c), 12, PAL[SLOT[id]]); this.say('Aplati', 26, g.color(id)); } }
  draw(c, dt, t) {
    const g = this.g, m = this.me, K = this.K, sc = this.sc, { W: gw, H } = g, now = performance.now(), dark = T.dark; if (!g.demo) fine.feel(dt);
    if (t > 0 && g.live() && g.plays) { m.pull = tow(Math.max(0, ...Object.values(this.gh).map(G => G.d[2])), m.i); if (this.rob || this.pilot) while (m.t < t - 1e-6) { think(m, .92, this.rob ?? g.rng, this.st); m.step(Math.min(t - m.t, 1 / 60)); } else m.to(t); const tell = this.events(); if (tell || now - this.said > 600) { this.said = now; g.cast(pack(m)); if (!m.done) g.score(Math.floor(m.i / N * 999)); } } else if (t > m.t && !g.plays) m.t = t;
    // Celui qu'on suit : soi, ou le premier encore en course
    const pose = (d, u) => { const f = d[5], k = f && d[4] ? clamp(u / d[4], 0, 1) : 1; return { i: d[0], c: d[1], I: d[2], Q: d[3], k: KIND[f], u: k, s: lerp(d[0], d[2], f === 2 ? 0 : k), q: lerp(d[1], d[3], k) }; }, mine = pose(pack(m), m.go ? m.t - m.go.t0 : 0); let w = mine;
    if (!g.plays || m.done && t > m.done + 1.8) { const id = g.foes().filter(i => this.gh[i] && this.gh[i].d[5] !== 7).sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0))[0]; if (id !== undefined) w = pose(this.gh[id].d, (now - this.gh[id].t) / 1000); }
    const A = this.cam ??= { s: w.s, q: w.q }; A.s += (w.s - A.s) * Math.min(1, dt * 7); A.q += (w.q - A.q) * Math.min(1, dt * 3); if (Math.abs(A.s - w.s) > 25) A.s = w.s;
    const tall = gw / H < 1, O = this.spot(Math.max(0, A.s), 0), ahead = g.demo ? 1.6 : tall ? 2.7 : 1.5; { const e = this.spot(Math.max(0, A.s) + ahead, A.q * .3)[0]; A.x = A.x === undefined ? e : A.x + (e - A.x) * Math.min(1, dt * 3); O[0] = A.x; } sc.view(0, -ahead * TALL, ahead * DEEP, g.demo ? 11.5 : tall ? 19.5 : 14.5, .8, gw, H, tall ? .9 : .8); sc.far = 80; sc.span = 17; sc.clear();
    const P = p => [p[0] - O[0], p[1] - O[1], p[2] - O[2]], i0 = Math.max(-3, Math.floor(A.s) - (tall ? 14 : 10)), i1 = Math.min(N + 6, Math.ceil(A.s) + (tall ? 14 : 10)), white = rgb(dark ? '#4A5361' : '#EEF1F5'), wide = 7 * STEP;
    for (let i = i0; i <= i1; i++) {
      const j = Math.max(0, i), up = i < 0 ? -i * TALL : 0, [x, y, z0] = P(this.spot(j, 0)), z = z0 + Math.min(0, i) * DEEP, hot = i >= RUSH && i < N, zone = PAL[SKIN[Math.floor(Math.max(0, i) / 45) % 6]], base = i >= N ? white : hot ? tint(PAL[7], dark ? -.35 : .5) : tint(zone, dark ? -.42 : .62), tone = i & 1 ? base : tint(base, dark ? .07 : -.05);
      for (let a = -C; a <= C;) { const k = i < 0 ? '' : m.kind(i, a); if (k === 'x' || k === 's') { a++; continue; } let b = a; const glass = k === 'v'; while (b < C) { const q = i < 0 ? '' : m.kind(i, b + 1); if (q === 'x' || q === 's' || (q === 'v') !== glass) break; b++; } const n = b - a + 1, X = x + (a + b) / 2 * STEP; if (glass) for (let q = a; q <= b; q++) sc.put('box', x + q * STEP, y + up - .16, z, STEP - .08, .16, DEEP - .08, ICE, { b: .04, a: .8 }); else { sc.put('box', X, y + up - 1.3, z, n * STEP, 1.3, DEEP + .01, tone, { b: .03 }); sc.put('box', X, y + up - .1, z + DEEP / 2 - .05, n * STEP, .115, .16, i >= N ? PURE : hot ? PAL[7] : zone, { b: .02 }); } a = b + 1; }
      if (i >= 0) for (let q = -C; q <= C; q++) { const k = m.kind(i, q); if (k) this.thing(k, x + q * STEP, y, z, i, q, now); } if (i % 3 === 0) for (const e of [-1, 1]) { const X = x + e * (wide / 2 + .3); sc.put('box', X, y + up - 1.2, z, .34, 2.3, .34, white, { b: .06 }); sc.put('ball', X, y + up + 1.02, z, .46, .46, .46, zone, { b: 0 }); }
      if (i === N) for (let q = 0; q < 14; q++) for (const e of [0, 1]) sc.put('box', x + (q - 6.5) * wide / 14, y + .005, z - .28 + e * .5, wide / 14, .02, .5, (q + e) & 1 ? INK : PURE, { b: 0 });
    }
    for (const e of K.cats) if (e.i >= i0 && e.i <= i1) { const T0 = Math.max(0, m.t), q = K.walk(e, T0), way = Math.cos((T0 / e.T + e.ph) * Math.PI * 2) > 0 ? 1 : -1, [x, y, z] = P(this.spot(e.i, q)); this.cat(x, y, z, way, now / 1000 + e.i); }
    for (const [j, b] of K.balls.entries()) { const T0 = Math.max(0, m.t), q = K.ball(b, T0); if (q.s < -6 || q.s > N + 8 || q.s < i0 - 4 || q.s > i1 + 4) continue; const [x, y, z] = P(this.spot(Math.max(0, q.s), q.c)), h = Math.abs(Math.sin(q.s * Math.PI)) * .35, a = q.s * 1.1; sc.put('ball', x, y + h, z, 1.7, 1.7, 1.7, INK, { b: 0, q: [Math.sin(a / 2), 0, 0, Math.cos(a / 2)] }); for (const e of [-.18, .18]) sc.put('ball', x + e, y + h + .85 + Math.cos(a) * .72 - .13, z + Math.sin(a) * .72, .26, .26, .26, PURE, { b: 0 }); const gap = m.i - q.s; if (g.plays && !m.done && gap > 0 && gap < 13 && !this.warn[j]) { this.warn[j] = 1; g.sfx('warn', { vol: .7 }); g.buzz('twice'); this.say('Gare derrière', 30, COL[1]); } }
    const tags = []; for (const id of g.others) { const G = this.gh[id]; if (!G) continue; const q = pose(G.d, (now - G.t) / 1000); if (q.s < i0 - 1 || q.s > i1 + 1) continue; const near = g.plays && (q.s > A.s + .6 && Math.abs(q.q - w.q) < 1.5 || Math.abs(q.s - w.s) < 1 && Math.abs(q.q - w.q) < 1); const p = this.coil(q, id, q.k === 'saut' || q.k === 'recul' || q.k === 'coussin' ? q.u * 2 : 0, P, near ? .5 : 1); tags.push([id, p]); }
    if (g.plays) {
      const h = this.hold; let q = mine, u = q.k === 'saut' || q.k === 'recul' || q.k === 'coussin' ? q.u * 2 : 0; const aim = h ?? (m.next ? { n: m.next[0], d: m.next[1] } : null), here = m.go && m.go.k !== 'chute' ? [m.go.I, m.go.Q] : [m.i, m.c];
      this.pull += ((h && !m.go && (h.n || h.d) ? .9 : 0) - this.pull) * Math.min(1, dt * 16); if (!m.go && this.pull > .02 && h) { q = { i: m.i, c: m.c, I: m.i + h.n, Q: clamp(m.c + h.d, -C, C), k: 'saut', s: m.i, q: m.c }; u = this.pull; this.kept = u; } else if (m.go?.k === 'saut' && this.kept) u = Math.max(u, lerp(this.kept, 2, mine.u)); if (!m.go && !h) this.kept = 0;
      if (aim && !m.done && (aim.n || aim.d)) { const I = Math.min(N, here[0] + Math.min(aim.n, m.reach)), Q0 = clamp(here[1] + aim.d, -C, C), k = m.kind(I, Q0), [x, y, z] = P(this.spot(I, Q0)), bad = k === 'x' || k === 'm' || k === 's', col = bad ? PAL[1] : PURE; for (const [X, Z, a, b] of [[0, -.5, 1.08, .12], [0, .5, 1.08, .12], [-.5, 0, .12, 1.08], [.5, 0, .12, 1.08]]) sc.put('box', x + X, y + .02, z + Z, a, .08, b, bad ? col : INK, { b: .02 }); }
      this.coil(q, g.id, u, P, 1);
    }
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t > .8) return false; const s = b.s * (1 - b.t) * 1.9, p = P([b.x, b.y, b.z]); sc.put('box', ...p, s, s, s, b.col, { b: .02, yaw: b.t * 8 }); return true; });
    if (!sc.render(c, this.q_ ?? fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', gw / 2, H / 2, 18, T.ink, { max: gw - 40 }); if (g.demo) return;
    const R = g.area, y = R.y - (g.land ? 8 : 12), gr = c.createLinearGradient(0, y, 0, y + 26); gr.addColorStop(0, T.bg); gr.addColorStop(1, T.bg + '00'); c.fillStyle = T.bg; c.fillRect(-20, -20, gw + 40, y + 20.5); c.fillStyle = gr; c.fillRect(-20, y, gw + 40, 26);
    for (const [id, p] of tags) { const q = sc.spot(p[0], p[1] + 2, p[2]); if (q.y < R.y + 18 || q.x < 8 || q.x > gw - 8) continue; c.lineWidth = 4; c.strokeStyle = T.bg; c.font = '700 13px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeText(g.name(id), q.x, q.y); text(c, g.name(id), q.x, q.y, 13, g.color(id), { w: 700 }); }
    { const x = R.x + 18, n = R.w - 36, Y = R.y + 8; c.fillStyle = T.line; rrect(c, x, Y - 2.5, n, 5, 2.5); c.fill(); c.fillStyle = COL[7]; rrect(c, x + n * RUSH / N, Y - 2.5, n * (1 - RUSH / N), 5, 2.5); c.fill(); for (const id of [...g.others, ...(g.plays ? [g.id] : [])]) { const me = id === g.id, s = me ? m.i : this.gh[id]?.d[2] ?? 0, X = x + clamp(s / N, 0, 1) * n; c.fillStyle = T.bg; c.beginPath(); c.arc(X, Y, me ? 9 : 7.5, 0, 7); c.fill(); c.fillStyle = COL[SLOT[id]]; c.beginPath(); c.arc(X, Y, me ? 7 : 5.5, 0, 7); c.fill(); } }
    if (g.plays && !m.done) { const w0 = 12, n = 8, x = R.x + R.w / 2 - w0 * n / 2, Y = R.y + R.h - 14; for (let i = 0; i < n; i++) { c.fillStyle = i < m.combo ? (i > 5 || m.combo > 5 ? COL[7] : g.color(g.id)) : T.line; rrect(c, x + i * w0 + 1.5, Y - 5, w0 - 3, 10, 4); c.fill(); } if (!this.used && t < 9) { const k = (now / 1100) % 1, Y0 = R.y + R.h * .66, a = Math.min(1, k * 1.5); c.globalAlpha = k > .8 ? (1 - k) * 5 : 1; c.strokeStyle = T.ink; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(gw / 2, Y0); c.lineTo(gw / 2, Y0 + a * 80 + 1); c.stroke(); c.fillStyle = g.color(g.id); c.beginPath(); c.arc(gw / 2, Y0 + a * 80, 15, 0, 7); c.fill(); c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; aide(c, 'Glisse vers le bas', gw / 2, Y0 - 34); } }
  }
  /** Ce qui traîne sur les marches. */
  thing(k, x, y, z, i, q, now) {
    const sc = this.sc; if (k === 'm') { const v = (i * 5 + q * 3 + 70) % 3; if (v === 0) { sc.put('box', x, y, z, .95, .8, .9, WOOD, { b: .06 }); sc.put('box', x, y + .8, z, .24, .015, .9, tint(WOOD, .45), { b: 0 }); } else if (v === 1) { for (let e = 0; e < 4; e++) sc.put('box', x + (e % 2 - .5) * .1, y + e * .2, z, .85, .19, .75, PAL[[1, 2, 6, 5][(e + i) % 4]], { b: .03, yaw: (e * 1.7 + i) % .5 - .2 }); } else { sc.put('cup', x, y, z, .8, .62, .8, PAL[7], { b: 0 }); for (const [a, b] of [[0, .5], [.22, .3], [-.22, .3]]) sc.put('ball', x + a, y + .5 + b * .5, z, .5, .6, .5, rgb('#8DB52B'), { b: 0 }); } }
    else if (k === 'c') { sc.put('box', x, y, z, .98, .28, .98, PAL[4], { b: .13 }); for (const e of [0, 1]) for (const h of [-1, 1]) sc.put('box', x + h * .15, y + .285, z - .15 + e * .26, .4, .02, .1, PURE, { yaw: -h * .7, b: 0 }); }
    else if (k === 'b') for (let e = 0; e < 5; e++) sc.put('ball', x + Math.cos(e * 1.26 + i) * .3, y, z + Math.sin(e * 1.26 + i) * .3, .26, .26, .26, PAL[[1, 3, 5, 2, 6][e]], { b: 0 });
    else if (k === 'r') { const side = Math.sign(q); sc.put('box', x, y + .01, z, 1, .06, 1.1, GOLD, { b: .02 }); for (let e = 0; e < 11; e++) { const a = this.spot(i + e, q), b = this.spot(i + e + 1, q), o = this.spot(i, q), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], n = Math.hypot(dx, dy, dz), p = Math.asin(-dy / n), w = Math.atan2(dx, dz), cp = Math.cos(p / 2), sp = Math.sin(p / 2), cw = Math.cos(w / 2), sw = Math.sin(w / 2); sc.put('box', x + (a[0] + b[0]) / 2 - o[0], y + (a[1] + b[1]) / 2 - o[1] - .06, z + (a[2] + b[2]) / 2 - o[2], .78, .14, n + .05, (e + (now / 90 | 0)) % 4 ? GOLD : tint(GOLD, .5), { b: .04, q: [cw * sp, sw * cp, -sw * sp, cw * cp] }); } void side; }
  }
  /** Le chat de la maison, qui traverse les marches. */
  cat(x, y, z, w, t) { const sc = this.sc, col = rgb('#E08A3C'), s = Math.abs(Math.sin(t * 7)) * .05; for (const [a, b] of [[-.32, 1], [.3, -1], [-.2, -1], [.42, 1]]) sc.put('box', x + a * w + Math.sin(t * 9 + b * a * 9) * .08, y, z + b * .14, .13, .3, .13, col, { b: .04 }); sc.put('box', x, y + .24 + s, z, 1.05, .42, .46, col, { b: .17 }); for (const e of [-.2, .06]) sc.put('box', x + e, y + .26 + s, z, .1, .42, .48, tint(col, -.3), { b: .04 }); sc.put('box', x + w * .6, y + .42 + s, z, .46, .42, .48, col, { b: .15 }); for (const e of [-1, 1]) { sc.put('cone', x + w * .6, y + .8 + s, z + e * .14, .15, .2, .15, col, { b: 0 }); sc.put('ball', x + w * .8, y + .6 + s, z + e * .11, .07, .09, .07, INK, { b: 0 }); } sc.put('box', x - w * .62, y + .5, z, .12, .6, .12, col, { b: .05, q: [0, 0, Math.sin(w * .25 + Math.sin(t * 3) * .1), Math.cos(w * .25)] }); }
  /** Un ressort : des anneaux répartis le long de l'arc entre deux marches. u : 0 posé, 1 étiré, 2 arrivé. */
  coil(q, id, u, P, dim) {
    const sc = this.sc, col = PAL[SLOT[id]], alt = tint(col, .5), arc = u > 0; let a, b, sink = 0, flat = 1, shake = 0; if (arc) { a = P(this.spot(q.i, q.c)); b = P(this.spot(q.I, q.Q)); } else { a = b = P(this.spot(q.s, q.q)); if (q.k === 'chute') sink = q.u < .5 ? q.u * q.u * 26 : 0; if (q.k === 'chute' && q.u >= .5) flat = (q.u - .5) * 2; if (q.k === 'billes') shake = Math.sin(q.u * 40) * .12; } if (id === this.g.id && this.me.stun > this.me.t && !this.me.go) flat = .35 + .25 * Math.sin((this.me.stun - this.me.t) * 20) ** 2 * .3;
    const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dx || dz ? dz / n : 1, top = .9 + Math.hypot(dx, dz) * .27, R = .4, all = TURNS * ARC; let X = 0, Y = 0, Z = 0;
    for (let k = 0; k <= all; k++) {
      const v = k / all, p = arc ? clamp(u - 1 + v, 0, 1) : 0, e = p * p * (3 - 2 * p) * .4 + p * .6, A = Math.PI * e, h = lerp(v * HIGH * flat, (1 - v) * HIGH, e), w = k / ARC * Math.PI * 2, side = Math.cos(w) * R, along = Math.sin(w) * R, f = along * Math.cos(A);
      const x = lerp(a[0], b[0], e) + shake * v - fz * side + fx * f, y = lerp(a[1], b[1], e) + h + Math.sin(A) * top - along * Math.sin(A) - sink + .08, z = lerp(a[2], b[2], e) + fx * side + fz * f;
      if (k) rod(sc, X, Y, Z, x, y, z, .115, (k / ARC | 0) % 4 === 3 ? alt : col, dim); X = x; Y = y; Z = z;
    }
    return [lerp(a[0], b[0], Math.min(1, u / 2)), lerp(a[1], b[1], Math.min(1, u / 2)) - sink, lerp(a[2], b[2], Math.min(1, u / 2))];
  }
}
