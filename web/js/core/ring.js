// Arènes où l'on se cogne : des corps ronds qui glissent, se heurtent, tombent.
// L'hôte tient le vrai monde ; chaque téléphone fait tourner le même et se recale en douceur, si bien qu'un choc se sent tout de suite.
import { T, COL, SLOT, text, rrect } from './theme.js';
import { clamp, lerp, rng, mix, sac, ease } from './util.js';
import { Arena, kinds, radius, seat, turn, tint, TAU } from '../modes/arena.js';
import { spots } from './sol.js';

export class World {
  /** v : vitesse, acc : reprise, bump : rebond d'un choc, dash : élan du bouton, fall : on tombe au bord au lieu de buter. */
  constructor(o) { Object.assign(this, { R: 14, fall: false, walls: [], pads: [], acc: 34, v: 8, bump: .6, dash: 0, cool: 1.6, t: 0 }, o); if (o.sol) { this.pads = o.sol.pads; this.walls = [...this.walls, ...o.sol.walls]; } this.b = new Map(); this.ev = []; }
  add(id, x, z, o) { const b = { id, x, z, vx: 0, vz: 0, r: .8, m: 1, a: null, f: 0, dir: 0, on: true, cd: 0, hot: 0, safe: 0, by: null, byT: -9, ...o }; this.b.set(id, b); return b; }
  get l() { return [...this.b.values()].filter(b => b.on); }
  pace() { return this.v; }
  drive(b, dt) {
    let slow = 1, acc = this.acc; for (const p of this.pads) if ((p.k === 'glace' || p.k === 'boue') && !b.fly && Math.hypot(b.x - p.x, b.z - p.z) < p.r) p.k === 'glace' ? acc *= .26 : slow = .52;
    if (b.free) { const k = Math.exp(-b.free * (slow < 1 ? 7 : 1) * dt); b.vx *= k; b.vz *= k; return; } const v = b.a === null ? 0 : this.pace(b) * slow, dx = (v && Math.cos(b.a) * v) - b.vx, dz = (v && Math.sin(b.a) * v) - b.vz, d = Math.hypot(dx, dz), m = acc * dt, k = d > m ? m / d : 1; b.vx += dx * k; b.vz += dz * k;
    if (b.a !== null) b.dir += turn(b.dir, b.a) * Math.min(1, dt * 14);
  }
  step(dt) {
    this.t += dt; const l = this.l; for (const b of l) {
      if (b.f && (this.auto || !b.was) && b.cd <= 0) this.press(b); b.was = b.f; b.cd -= dt; b.hot -= dt; this.drive(b, dt); b.x += b.vx * dt; b.z += b.vz * dt; for (const w of this.walls) this.wall(b, w); if (this.pads.length && !b.fly) this.feet(b);
      const d = Math.hypot(b.x, b.z); if (this.fall) { if (d > this.R + b.r * .3) this.ev.push(['out', b]); } else if (d > this.R - b.r) { const x = b.x / d, z = b.z / d, v = b.vx * x + b.vz * z; b.x = x * (this.R - b.r); b.z = z * (this.R - b.r); if (v > 0) { const e = 1 + (b.free ? .85 : 0); b.vx -= x * v * e; b.vz -= z * v * e; if (b.free && v > 2) this.ev.push(['rim', b, v]); } }
    }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) this.pair(l[i], l[j]);
  }
  /** Ce que le sol fait à celui qui passe : le trou l'avale, le tapis l'élance. */
  feet(b) { for (const p of this.pads) { if (p.k !== 'trou' && p.k !== 'elan') continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (p.k === 'trou') { if (this.fall && d < p.r - b.r * .12) this.ev.push(['out', b]); } else if (d < p.r + b.r * .2 && !(b.el > this.t)) { const v = Math.max(this.v * 1.9, 13); b.el = this.t + .8; b.vx = Math.cos(p.a) * v; b.vz = Math.sin(p.a) * v; p.hit = this.t; this.ev.push(['elan', b, p]); } } }
  /** Rien dessous, rien dessus : ni mur ni trou à moins de m. */
  open(x, z, m = .6) { return !this.walls.some(w => !w.off && (w.r ? Math.hypot(x - w.x, z - w.z) < w.r + m : Math.abs(x - w.x) < w.w / 2 + m && Math.abs(z - w.z) < w.h / 2 + m)) && !this.pads.some(p => p.k === 'trou' && Math.hypot(x - p.x, z - p.z) < p.r + m); }
  press(b) { if (!this.dash) return; b.cd = this.cool; b.hot = .38; const a = b.a ?? b.dir; b.vx += Math.cos(a) * this.dash; b.vz += Math.sin(a) * this.dash; this.ev.push(['dash', b]); }
  pair(a, b) {
    if (a.ghost || b.ghost || (a.lv ?? 0) !== (b.lv ?? 0)) return; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, q = a.r + b.r - d; if (q <= 0) return; const x = dx / d, z = dz / d, M = a.m + b.m; a.x -= x * q * b.m / M; a.z -= z * q * b.m / M; b.x += x * q * a.m / M; b.z += z * q * a.m / M;
    const v = (a.vx - b.vx) * x + (a.vz - b.vz) * z; if (v <= 0) return; const J = (1 + this.bump) * v * a.m * b.m / M, ka = b.hot > 0 ? 1.35 : 1, kb = a.hot > 0 ? 1.35 : 1; a.vx -= x * J / a.m * ka; a.vz -= z * J / a.m * ka; b.vx += x * J / b.m * kb; b.vz += z * J / b.m * kb; this.ev.push(['hit', a, b, v, a.x + x * a.r, a.z + z * a.r]);
  }
  /** Mur : un pilier { x, z, r } ou un bloc { x, z, w, h }. */
  wall(b, w) {
    if (w.off || b.fly) return; if (w.k && Math.hypot(w.x, w.z) > this.R - w.r * .6) { w.off = true; return; } let x, z, d; if (w.r) { x = b.x - w.x; z = b.z - w.z; d = Math.hypot(x, z) || .01; const q = b.r + w.r - d; if (q <= 0) return; x /= d; z /= d; b.x += x * q; b.z += z * q; }
    else { const u = clamp(b.x, w.x - w.w / 2, w.x + w.w / 2), v = clamp(b.z, w.z - w.h / 2, w.z + w.h / 2); x = b.x - u; z = b.z - v; d = Math.hypot(x, z); if (d >= b.r) return; if (d < .001) { const p = [[b.x - w.x + w.w / 2, -1, 0], [w.x + w.w / 2 - b.x, 1, 0], [b.z - w.z + w.h / 2, 0, -1], [w.z + w.h / 2 - b.z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; x = p[1]; z = p[2]; d = -p[0]; } else { x /= d; z /= d; } b.x += x * (b.r - d); b.z += z * (b.r - d); }
    const v = b.vx * x + b.vz * z; if (w.kick) { if (v < w.kick) { b.vx += x * (w.kick - v); b.vz += z * (w.kick - v); } w.hit = this.t; if (b.id !== undefined) this.ev.push(['plot', b, w]); return; } if (v < 0) { const e = 1 + (b.free ? .8 : 0); b.vx -= x * v * e; b.vz -= z * v * e; if (b.free && v < -2) this.ev.push(['rim', b, -v]); }
  }
  /** Rien ne barre la vue entre deux points. */
  clear(x, z, X, Z, m = .1) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / .4); for (let i = 1; i < n; i++) { const u = lerp(x, X, i / n), v = lerp(z, Z, i / n); if (this.walls.some(w => !w.off && (w.r ? Math.hypot(u - w.x, v - w.z) < w.r + m : Math.abs(u - w.x) < w.w / 2 + m && Math.abs(v - w.z) < w.h / 2 + m))) return false; } return true; }
  /** Un endroit libre, loin des autres. */
  spot(r, m = 1.2, R = this.R - m) { let best = [0, 0], top = -1; const l = this.l; for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!this.open(x, z, m)) continue; const q = Math.min(20, ...l.map(b => Math.hypot(b.x - x, b.z - z))); if (q > top) { top = q; best = [x, z]; } } return best; }
}
/* ---------- L'humeur ----------
 * Une manche sur deux, quelque chose change dans l'arène. Jamais la première fois qu'on y joue. */
const MOODS = {
  glisse: ['Cette fois, ça glisse', 5, W => { W.acc *= .36; }, W => W.acc > 25],
  vite: ['Cette fois, tout va plus vite', 1, W => { W.v *= 1.24; W.acc *= 1.2; }, (W, k) => !(k?.fast > 1)],
  choc: ['Cette fois, les chocs envoient loin', 7, W => { W.bump = W.bump * 1.5 + .5; }, W => W.dash > 1],
  eclair: ['Cette fois, l\'éclair revient tout de suite', 3, W => { W.cool *= .42; }, W => W.dash > 1],
  nuit: ['Cette fois, il fait nuit', 6, () => { }, () => true],
};
/** W.moods : ce que cette arène accepte. Le même tirage sur tous les téléphones, puisqu'il vient de la graine. */
export function mood(W, seed, k) {
  const ok = Object.keys(MOODS).filter(m => (W.moods ?? (W.dash > 1 ? Object.keys(MOODS) : [])).includes(m) && MOODS[m][3](W, k)); if (!ok.length || seed < 256 || !(seed & 255)) return;
  const m = sac(seed, [...ok, ...ok.map(() => null)], 1, 91)[0]; if (m) { W.mood = m; MOODS[m][2](W); }
}
const r2 = v => Math.round(v * 100) / 100;
export const SAFE = 1.6, WAIT = 2.2, LIVES = 3;
/** L'arbitre d'une arène. h : seat(id), body(id), dead(id, by), hit(a, b, v), tick(t, dt), on(id, d), more(b) ajouté à l'état. */
export function judge(s, k, W, h = {}) {
  mood(W, s.seed, k); const n = s.ids.length, R0 = W.R, seats = s.rng.shuffle(s.ids.map((_, i) => i)); let old = 0, say = 0;
  const J = {
    birth(id, first) { const i = s.ids.indexOf(id), [x, z] = first ? h.seat?.(id, i, seats[i]) ?? seat(n, seats[i], W.R * .62) : h.spot?.(id) ?? W.spot(s.rng), a = Math.atan2(-z, -x), b = W.b.get(id) ?? W.add(id, x, z, h.body?.(id)); Object.assign(b, { x, z, vx: 0, vz: 0, dir: a, on: true, cd: 0, hot: 0, by: null, safe: W.t + SAFE, ...h.fresh?.(b) }); s.all({ b: [id, r2(x), r2(z), r2(a)], ...h.born?.(b) }); },
    kill(id, by = null, why) { const b = W.b.get(id); if (!b?.on) return; b.on = false; const at = Math.round(s.now() + WAIT * 1000), left = k.one ? b.left = (b.left ?? W.lives ?? LIVES) - 1 : 9; s.all({ x: id, by, at, why, left }); h.dead?.(id, by, b); if (!left) s.out(id); else s.after(WAIT, () => s.alive().includes(id) && J.birth(id)); },
    init() { for (const i of s.ids) J.birth(i, true); h.init?.(); },
    on(id, d) { const b = W.b.get(id); if (d.i) { b.a = d.i[0]; b.f = d.i[1]; if (d.i[2] !== undefined) b.push = d.i[2]; } else h.on?.(id, d); },
    lost(id) { const b = W.b.get(id); if (b?.on) { b.on = false; s.all({ x: id, by: null, at: 0 }); } h.gone?.(id); },
    tick(t) {
      const now = s.now(), dt = Math.min(.12, old ? (now - old) / 1000 : .03), c = Math.max(1, Math.round(dt * 60)); old = now; if (!W.fix) W.R = radius(k, R0, t); for (let i = 0; i < c; i++) W.step(dt / c);
      for (const e of W.ev.splice(0)) { if (e[0] === 'hit') { const [, a, b] = e; a.by = b.id; b.by = a.id; a.byT = b.byT = W.t; h.hit?.(a, b, e[3]); } else if (e[0] === 'out' && e[1].on) h.out ? h.out(e[1]) : J.kill(e[1].id, W.t - e[1].byT < 3.5 ? e[1].by : null); else h.ev?.(e); }
      h.tick?.(t, dt); if (say++ % 2 === 0) s.all({ s: [Math.round(now), ...W.l.map(b => [b.id, r2(b.x), r2(b.z), r2(b.vx), r2(b.vz), b.a === null ? null : r2(b.a), b.f ? 1 : 0, ...(h.more?.(b) ?? [])])] });
    },
  };
  return J;
}
/** Un robot d'arène : il voit les états de l'hôte et rend [cap ou null, bouton]. think(me, autres, t, b). */
export const pilot = (b, k, W, think, h = {}) => {
  mood(W, b.seed, k); let next = 0, last = ''; const R0 = W.R; return {
    on(_, d) { if (d.b) { const [id, x, z, a] = d.b, o = W.b.get(id) ?? W.add(id, x, z); Object.assign(o, { x, z, dir: a, vx: 0, vz: 0, on: true, born: b.t() }); } if (d.s) for (const [id, x, z, vx, vz, a, f, ...m] of d.s.slice(1)) { const o = W.b.get(id) ?? W.add(id, x, z); Object.assign(o, { x, z, vx, vz, f, on: true }); if (a !== null) o.dir = a; h.more?.(o, m); } if (d.x !== undefined && W.b.has(d.x)) W.b.get(d.x).on = false; h.on?.(d, W); },
    tick(t) { const me = W.b.get(b.id); if (!W.fix) W.R = radius(k, R0, t); if (t < next || !b.live() || !me?.on) return; next = t + (h.pace ?? .11 + (1 - b.level) * .16); const l = think(me, W.l.filter(o => o !== me), t, b); if (!l) return; let [a, f] = l; if (!h.raw && !f && b.rng() < (.9 - b.level) * .22) a = null; if (a !== null) { if (!h.raw) { a = avoid(W, me, a); a += (b.rng() - .5) * (1 - b.level) * .5; } a = r2(a); } const s = a + '|' + (f ? 1 : 0); if (s !== last) { last = s; b.send({ i: [a, f ? 1 : 0] }); } },
  };
};
export const aim = (a, b, k = 0) => Math.atan2(b.z + (b.vz ?? 0) * k - a.z, b.x + (b.vx ?? 0) * k - a.x);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Contourne un mur droit devant. */
function avoid(W, me, a) {
  const pits = W.fall ? W.pads.filter(p => p.k === 'trou') : []; if (!W.walls.length && !pits.length) return a; const far = 2.6 + Math.hypot(me.vx, me.vz) * .2, dry = q => pits.every(p => { const x = p.x - me.x, z = p.z - me.z, u = clamp(x * Math.cos(q) + z * Math.sin(q), 0, far); return Math.hypot(Math.cos(q) * u - x, Math.sin(q) * u - z) > p.r + .25; });
  const ok = q => W.clear(me.x, me.z, me.x + Math.cos(q) * 2.6, me.z + Math.sin(q) * 2.6, me.r * .8) && dry(q); if (ok(a)) { me.side = 0; return a; } for (let i = 1; i < 7; i++) for (const s of me.side ? [me.side] : [1, -1]) if (ok(a + s * i * .42)) { me.side = s; return a + s * i * .42; } me.side = 0; return a; }

/** Assemblage qui penche d'un bloc : q s'applique aux places comme aux formes. */
export const group = (sc, x, y, z, q, s = 1) => (mesh, X, Y, Z, w, h, d, col, o) => { X *= s; Y *= s; Z *= s; const a = 2 * (q[1] * Z - q[2] * Y), b = 2 * (q[2] * X - q[0] * Z), e = 2 * (q[0] * Y - q[1] * X); sc.put(mesh, x + X + q[3] * a + q[1] * e - q[2] * b, y + Y + q[3] * b + q[2] * a - q[0] * e, z + Z + q[3] * e + q[0] * b - q[1] * a, w * s, h * s, d * s, col, { q, ...o }); };
/** Assemblage de formes autour d'un corps : l'avant vers x, la droite vers z. */
export const craft = (sc, x, y, z, a, s = 1, q0 = null) => { const ca = Math.cos(a), sa = Math.sin(a); return (mesh, f, h, d, w, H, D, col, o) => sc.put(mesh, x + (ca * f - sa * d) * s, y + h * s, z + (sa * f + ca * d) * s, w * s, H * s, D * s, col, { yaw: -a, q: q0, ...o }); };
const WHITE = [1, 1, 1], INK = [.09, .095, .115];
/** Le personnage des arènes : un bloc, deux yeux, qui sautille en marchant. */
export function hero(sc, x, y, z, a, col, { s = 1, run = 0, t = 0, dim = 1, squash = 0 } = {}) {
  const p = t * 13, k = Math.min(1, run), up = Math.abs(Math.sin(p)) * .2 * k, q = 1 - squash * .3 + Math.sin(p * 2) * .05 * k, put = craft(sc, x, y + up * s, z, a, s), o = { a: dim }; put('box', 0, 0, 0, 1.02 / Math.sqrt(q), .98 * q, 1.02 / Math.sqrt(q), col, { b: .17 * s, ...o });
  for (const d of [-.22, .22]) { put('ball', .37, .6 * q, d, .36, .42, .34, WHITE, { b: 0, ...o }); put('ball', .5, .7 * q, d * .95, .17, .24, .19, INK, { b: 0, ...o }); } for (const d of [-.27, .27]) put('box', Math.sin(p + (d > 0 ? 0 : Math.PI)) * .2 * k, -up - .06, d, .34, .16, .26, tint(col, -.32), { b: .06 * s, ...o });
}

export class Ring extends Arena {
  constructor(g, k, W, boost) { super(g, k, W.R, boost); this.W = W; mood(W, g.seed, k); if (this.th) this.th.night = W.mood === 'nuit'; this.gone = []; this.last = ''; this.say = 0; this.wait = 0; const v = W.lives ?? LIVES; if (k.one && v > 1) g.lives = { n: v, max: v }; }
  get me() { return this.W.b.get(this.g.id); }
  on(_, d) {
    const { g, W } = this, now = performance.now(); if (d.b) { const [id, x, z, a] = d.b, b = W.b.get(id) ?? W.add(id, x, z, this.body?.(id)); Object.assign(b, { x, z, vx: 0, vz: 0, dir: a, on: true, by: null, cd: 0, hot: 0, birth: now, safe: W.t + SAFE }); this.born?.(b, d); if (id === g.id) { this.last = ''; if (g.t() > 0) { g.sfx('join', { vol: .7 }); this.cam = null; } } }
    if (d.s) { const late = clamp((g.now() - d.s[0]) / 1000, 0, .2); for (const [id, x, z, vx, vz, a, f, ...more] of d.s.slice(1)) { const b = W.b.get(id); if (!b) continue; const me = id === g.id, X = x + vx * late, Z = z + vz * late, e = Math.hypot(X - b.x, Z - b.z), q = e > 3.5 ? 1 : me ? .16 : .34; b.x += (X - b.x) * q; b.z += (Z - b.z) * q; const u = me ? .22 : .55; b.vx += (vx - b.vx) * u; b.vz += (vz - b.vz) * u; if (!me) { b.a = a; b.f = f; } if (more.length) this.more?.(b, more); } }
    if (d.x !== undefined) {
      const b = W.b.get(d.x); if (b?.on) { b.on = false; this.gone.push({ ...b, t: now, why: d.why }); const mine = d.x === g.id; if (mine) { this.by = d.by; this.wait = d.left ? d.at : 0; if (g.lives) g.lives.n = d.left ?? 0; g.sfx('crash'); g.buzz('fall'); g.fx.shake(16); } else if (d.by === g.id) { g.sfx('boom', { vol: .6 }); g.buzz('heavy'); g.fx.shake(9); } else g.sfx('hit', { vol: .45 }); if (this.sc.vp) { const p = this.sc.spot(b.x, .4, b.z); if (p.y > g.area.y - 10) g.fx.ring(p.x, p.y, 110, SLOT[d.x]); } this.fell?.(b, d); }
    }
    this.hear?.(d, now);
  }
  /** Mon pouce, envoyé dès qu'il change. */
  input() { const g = this.g, b = this.me, a = this.th.on && this.th.a !== null ? this.th.a : null, f = this.th.fast ? 1 : 0; if (!b) return; b.a = a; const n = performance.now(), s = (a === null ? 'x' : (a * 14 | 0)) + '|' + f; b.f = f; if (s === this.last || (n - this.say < 45 && s.endsWith('|' + this.last.split('|')[1]))) return; this.last = s; this.say = n; g.send({ i: [a === null ? null : r2(a), f] }); }
  /** Le monde avance ici aussi ; les chocs font du bruit tout de suite. */
  run(dt, t) {
    const { g, W } = this; if (!W.fix) W.R = this.R = radius(this.k, this.R0, t); if (t < 0 || g.over) return; if (!this.demo) this.input(); W.step(Math.min(.05, dt)); for (const e of W.ev.splice(0)) this.feel(e);
  }
  feel(e) {
    const g = this.g; if (e[0] === 'elan') { const [, b, p] = e, me = b.id === g.id; g.sfx('swish', { vol: me ? .8 : .2, rate: 1.5 }); if (me) g.buzz('click'); for (let i = 0; i < 4; i++) this.boom(p.x, .2, p.z, tint([.3, .6, .7], .5), 1, 4, .16); }
    else if (e[0] === 'plot') { const [, b, w] = e, me = b.id === g.id; g.sfx('pop', { vol: me ? .8 : .22, rate: .8 }); if (me) { g.buzz('heavy'); g.fx.shake(5); } this.boom(w.x, .6, w.z, [1, .93, .7], 3, 4, .16); }
    else if (e[0] === 'hit') { const [, a, b, v, x, z] = e, me = a.id === g.id || b.id === g.id; if (v < 2.5) return; g.sfx('hit', { vol: clamp(v / 22, .15, .7) * (me ? 1 : .5), rate: clamp(1.4 - v * .03, .75, 1.3) }); if (me) { g.buzz(v > 9 ? 'heavy' : 'click'); if (v > 9) g.fx.shake(v * .6); } if (v > 5) for (let i = 0; i < Math.min(9, v * .6); i++) this.boom(x, .6, z, i % 2 ? [1, .93, .7] : this.col(a.id), 1, 4 + v * .2, .2); }
    else if (e[0] === 'dash') { const b = e[1]; g.sfx('swish', { vol: b.id === g.id ? .7 : .25, rate: 1.2 }); if (b.id === g.id) g.buzz('click'); } else this.ev?.(e);
  }
  /** Le joueur suivi : moi, sinon quelqu'un encore en jeu. */
  get view() { const m = this.me; return m && (m.on || !this.g.outs.includes(this.g.id)) ? m : this.W.l.find(b => b.id < 90) ?? m ?? { x: 0, z: 0, r: 1 }; }
  dim(b) { return !this.demo && b.safe > this.W.t && this.W.t % .24 < .12 && this.g.t() > 0 ? .5 : 1; }
  /** Ceux qui tombent. draw(corps, hauteur, avance, inclinaison). */
  falls(dt, draw) { const now = performance.now(); this.gone = this.gone.filter(b => now - b.t < 900); for (const b of this.gone) { const u = (now - b.t) / 900; b.x += b.vx * dt; b.z += b.vz * dt; draw(b, -u * u * 14 + u * 1.5, u); } }
  dots() { return this.W.l.filter(b => b.id < 90).map(b => [b.id, b.x, b.z, 4]); }
  /** La nuit : on ne voit que ce qui est près de soi. */
  veil(c) { if (this.W.mood !== 'nuit' || this.demo) return; const g = this.g, w = this.view, p = this.sc.spot(w.x, .4, w.z), q = this.sc.spot(w.x + 5.6, .4, w.z), R = Math.max(90, Math.hypot(q.x - p.x, q.y - p.y)), f = c.createRadialGradient(p.x, p.y, R * .45, p.x, p.y, R), n = T.dark ? '#050608' : '#1B1E26'; f.addColorStop(0, n + '00'); f.addColorStop(.7, n + 'B0'); f.addColorStop(1, n + 'F4'); c.fillStyle = f; c.fillRect(-20, -20, g.W + 40, g.H + 40); }
  unlit(x, z) { return this.W.mood === 'nuit' && !this.demo && Math.hypot(x - this.view.x, z - this.view.z) > 5; }
  /** Ce qui change cette fois, dit au départ. */
  moodily(c) { const m = MOODS[this.W.mood], g = this.g, t = g.t(); if (!m || t > 3.4) return; const u = ease.out(clamp((t + 3.2) / .35, 0, 1)) * clamp((3.4 - t) / .3, 0, 1); if (u <= 0) return; if (!this.told) { this.told = true; g.sfx('join', { vol: .6, rate: .8 }); } c.font = '700 17px Lexend, sans-serif'; const w = Math.min(g.W - 24, c.measureText(m[0]).width + 34), x = g.W / 2, y = g.area.y + g.area.h * (g.land ? .16 : .2) - (1 - u) * 10; c.globalAlpha = u; c.fillStyle = COL[m[1]]; rrect(c, x - w / 2, y - 19, w, 38, 10); c.fill(); text(c, m[0], x, y + 1, 17, m[1] === 3 ? '#16181D' : '#fff', { w: 700, max: w - 20 }); c.globalAlpha = 1; }
  end(c, dots = this.dots(), under) { const g = this.g, m = this.me; this.finish(c); if (this.demo) return; this.moodily(c); const sol = this.W.pads.length || this.W.walls.some(w => w.k); this.map(c, dots, sol ? (x, y, r) => { spots(c, this.W, x, y, r / this.R0); under?.(x, y, r); } : under); this.th.draw(c, !m || m.cd <= 0); if (m && !m.on && this.wait) this.back(c, this.by, this.wait); }
}
/** Vignette d'une arène : le vrai jeu, joué par des robots. mode() rend le jeu, n le nombre de joueurs, me celui qu'on suit. */
export const reel = (mode, { n = 3, secs = 8, seed = 11, span = 0, from = .4 } = {}) => {
  let v = null, X = null, was = 1e9; const none = () => { }, make = () => {
    v?.close?.(); const m = mode(), ids = [...Array(n).keys()], outs = [], jobs = [], bots = {}, score = Object.fromEntries(ids.map(i => [i, 0])); let clock = 0, wall = 0, L; const alive = () => ids.filter(i => !outs.includes(i)), q = [], say = (f, d) => { for (const i of ids) if (i !== f) bots[i].on?.(f, d); if (f !== 1) v.on?.(f, d); };
    const s = { ids, seed, rng: rng(mix(seed, 77)), secs: m.secs, at: 0, now: () => clock, t: () => clock / 1000, all: d => say(-1, d), to: (i, d) => { bots[i].on?.(-1, d); if (i === 1) v.on?.(-1, d); }, set: (i, x) => { score[i] = x; }, add: (i, x) => { score[i] += x; }, score, out: i => { if (!outs.includes(i)) { outs.push(i); L.lost?.(i); } }, alive, after: (e, f) => jobs.push([clock + e * 1000, f]), end: none };
    const g = { id: 1, ids, others: ids.filter(i => i !== 1), outs, scores: score, seed, plays: false, W: 100, H: 100, sl: 0, sr: 0, area: { x: 0, y: 0, w: 100, h: 100 }, rng: rng(seed), now: () => wall, t: () => wall / 1000, live: () => false, foes: () => alive().filter(i => i !== 1), name: () => '', color: i => COL[SLOT[i]], sfx: none, note: none, buzz: none, gain: none, send: none, cast: none, to: none, score: none, out: none, snap: none, lives: null, fx: new Proxy({}, { get: () => none }) };
    for (const i of ids) bots[i] = m.bot({ id: i, level: .8, seed, rng: rng(mix(seed, 100 + i)), secs: m.secs, ids, now: s.now, at: 0, t: s.t, foes: () => alive().filter(j => j !== i), live: () => !outs.includes(i), send: d => q.push([i, d]), cast: d => q.push([i, d, 1]), score: x => { score[i] = x; }, out: () => s.out(i), snap: none, to: none });
    v = m.client(g); v.demo = true; if (span) v.tight = span; v.layout?.(); L = m.server(s); L.init?.();
    X = { to(t) { while (clock + 33 <= t * 1000) { clock += 33; wall = clock; for (const j of jobs.splice(0)) j[0] <= clock ? j[1]() : jobs.push(j); L.tick?.(clock / 1000); for (const i of alive()) bots[i].tick?.(clock / 1000); for (const [i, d, all] of q.splice(0)) all ? say(i, d) : L.on?.(i, d); } wall = t * 1000; } };
  };
  return [secs, (c, t) => { const t1 = t + from; if (t1 < was) { make(); was = 0; } const far = t1 - was > .3; X.to(t1); v.q = c.getTransform().a; if (far) v.cam = null; v.draw(c, far ? .016 : t1 - was, t1); was = t1; }];
};
export { Arena, kinds, radius, seat, turn, tint, TAU, T, COL, SLOT, text, clamp, lerp };
