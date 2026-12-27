// Radeaux : chaque caisse qui flotte se colle là où elle touche. Ta proue arrache, tes flancs cèdent, et un radeau coupé perd tout ce qui ne tient plus au cœur.
import { rng, mix, sac } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, l as L } from '../core/art.js';
import { World, Ring, judge, pilot, reel, hero, craft, aim, dist, seat, turn, tint, TAU, T, COL, clamp, lerp } from '../core/ring.js';
import { rgb } from '../core/gl.js';
import { solo, seatsOf } from './cogne.js';
import { soon } from './surprises.js';

const SECS = 100, LAST = 15, S = .94, HUGE = 34, WOOD = 0, CANON = 1, MOTOR = 2, STEEL = 3, SPIKE = 4, RANGE = 8.5, SHOT = 13, RELOAD = 2.2, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, WHITE = [1, 1, 1], IRON = rgb('#4A505C'), PLANK = rgb('#C49A6C'), GOLD = rgb(COL[3]);
const HEART = 16 * 33 + 16, STEP = [33, -33, 1, -1], START = [HEART, ...STEP.map(d => HEART + d)], li = k => (k / 33 | 0) - 16, lj = k => k % 33 - 16, key = (i, j) => (i + 16) * 33 + j + 16;
/** Deux ou trois sortes de caisses spéciales par partie. */
const STOCK = [[CANON, SPIKE], [MOTOR, STEEL, CANON], [SPIKE, MOTOR], [STEEL, SPIKE, CANON], [CANON, MOTOR], [SPIKE, STEEL]], EVENTS = { epave: ['Une épave arrive au centre', 3], courant: ['Le courant tourne', 5] };

class Deck extends World {
  constructor(seed, n) {
    const R = 17 + n * 1.7, r = rng(mix(seed, 9630)); super({ R, v: 5.6 }); this.rocks = []; const want = r.pick([0, 3 + n, 5 + n, 8 + n]); for (let i = 0; i < 90 && this.rocks.length < want; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 3), e = { x: Math.cos(a) * d, z: Math.sin(a) * d, r: r.range(.55, 1.25) }; if (d > 4.5 && this.rocks.every(o => Math.hypot(o.x - e.x, o.z - e.z) > 5) && seatsOf(n, R * .66).every(([X, Z]) => Math.hypot(X - e.x, Z - e.z) > 4)) this.rocks.push(e); }
    this.stock = sac(seed, STOCK, 1, 81)[0]; const e = sac(seed, Object.keys(EVENTS), 2, 82); this.plan = [[e[0], r.range(22, 28)], [e[1], r.range(54, 62)]]; this.flow = r() < .5 ? -1 : 1; this.tide = null;
  }
  /** Rien n'est posé là ? */
  open(x, z, m = .6) { return !this.rocks.some(w => Math.hypot(x - w.x, z - w.z) < w.r + m); }
  shape(b, cells = new Map(START.map(k => [k, WOOD]))) { b.cells = cells; this.fit(b); }
  /** Taille, poids, vitesse, d'après les caisses. */
  fit(b) { let far = 0, m = 0; for (const [k, q] of b.cells) { far = Math.max(far, Math.hypot(li(k), lj(k))); if (q === MOTOR) m++; } b.far = far * S; b.m = b.cells.size; b.r = clamp(b.far * .8, .8, 4); b.pw = Math.min(4, m); }
  /** Chaque caisse dans le monde : [clé, x, z]. */
  spread(b) { const c = Math.cos(b.dir), s = Math.sin(b.dir), l = []; for (const k of b.cells.keys()) { const i = li(k) * S, j = lj(k) * S; l.push([k, b.x + i * c - j * s, b.z + i * s + j * c]); } return b.pts = l; }
  drive(b, dt) {
    b.rate ??= 0; const n = b.m, d = b.a === null ? 0 : turn(b.dir, b.a), top = 3.6 / (1 + n * .035), want = clamp(d * 4, -top, top); b.rate += (want - b.rate) * Math.min(1, dt * 7); b.dir += b.rate * dt; const v = (this.v - n * .045 + b.pw * .55) * (b.a === null ? .3 : 1) * (b.hot > 0 ? 2.2 : 1), k = Math.min(1, dt * (b.hot > 0 ? 6 : 2.8)); b.vx += (Math.cos(b.dir) * v - b.vx) * k; b.vz += (Math.sin(b.dir) * v - b.vz) * k;
    if (this.tide > this.t) { const q = Math.hypot(b.x, b.z) || 1; b.vx += -b.z / q * this.flow * 5 * dt; b.vz += b.x / q * this.flow * 5 * dt; }
  }
  press(b) { b.cd = 3.2; b.hot = .55; b.vx += Math.cos(b.dir) * 4; b.vz += Math.sin(b.dir) * 4; this.ev.push(['dash', b]); }
  pair() { }
  step(dt) {
    super.step(dt); const l = this.l.filter(b => b.cells); for (const b of l) { this.spread(b); this.keep(b); } for (const b of l) for (const w of this.rocks) { if (Math.hypot(b.x - w.x, b.z - w.z) > b.far + w.r + 1) continue; let q = .06, o = null; for (const p of b.pts) { const d = w.r + S * .48 - Math.hypot(p[1] - w.x, p[2] - w.z); if (d > q) { q = d; o = p; } } if (!o) continue; const x = o[1] - w.x, z = o[2] - w.z, d = Math.hypot(x, z) || .1, v = -(b.vx * x + b.vz * z) / d; b.x += x / d * q; b.z += z / d * q; if (v > 0) { b.vx += x / d * v * 1.4; b.vz += z / d * v * 1.4; if (v > 3.4 && !(b.hurt > this.t)) { b.hurt = this.t + .5; this.ev.push(['tear', b, o[0], null, 1, v]); } } }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) this.clash(l[i], l[j]);
  }
  /** Aucune caisse ne passe la ligne de bouées. */
  keep(b) { if (Math.hypot(b.x, b.z) + b.far < this.R - .5) return; let q = 0, X = 0, Z = 0; for (const p of b.pts) { const d = Math.hypot(p[1], p[2]), e = d - this.R + .5; if (e > q) { q = e; X = p[1] / d; Z = p[2] / d; } } if (!q) return; b.x -= X * q; b.z -= Z * q; const v = b.vx * X + b.vz * Z; if (v > 0) { b.vx -= X * v; b.vz -= Z * v; } }
  /** Le courant fait tourner ce qui flotte autour du centre. */
  sweep(e, dt) { const a = this.flow * 1.8 * dt / Math.max(2, Math.hypot(e.x, e.z)), c = Math.cos(a), s = Math.sin(a), x = e.x; e.x = x * c - e.z * s; e.z = x * s + e.z * c; }
  /** Deux radeaux se touchent : on repousse, et la proue l'emporte sur le flanc. */
  clash(a, b) {
    if (Math.hypot(a.x - b.x, a.z - b.z) > a.far + b.far + 1.2) return; let q = S * .97, A = null, B = null; for (const p of a.pts) for (const o of b.pts) { const X = p[1] - o[1], Z = p[2] - o[2]; if (X > q || X < -q || Z > q || Z < -q) continue; const d = Math.hypot(X, Z); if (d < q) { q = d; A = p; B = o; } } if (!A) return;
    let x = B[1] - A[1], z = B[2] - A[2], d = Math.hypot(x, z); if (d < .05) { x = b.x - a.x; z = b.z - a.z; d = Math.hypot(x, z) || 1; } x /= d; z /= d; const M = a.m + b.m, p = S * .97 - q; a.x -= x * p * b.m / M; a.z -= z * p * b.m / M; b.x += x * p * a.m / M; b.z += z * p * a.m / M; const v = (a.vx - b.vx) * x + (a.vz - b.vz) * z; if (v <= 0) return; const J = 1.7 * v * a.m * b.m / M; a.vx -= x * J / a.m; a.vz -= z * J / a.m; b.vx += x * J / b.m; b.vz += z * J / b.m;
    if (v < 2.2 || a.safe > this.t || b.safe > this.t) return; const fa = Math.cos(a.dir) * x + Math.sin(a.dir) * z, fb = -Math.cos(b.dir) * x - Math.sin(b.dir) * z, hit = (w, k, o, K) => { if (w.hurt > this.t) return; w.hurt = this.t + .35; this.ev.push(['tear', w, k, o.id, 1 + (o.hot > 0) + (o.cells.get(K) === SPIKE), v]); };
    if (fa > fb - .3) hit(b, B[0], a, A[0]); if (fb > fa - .3) hit(a, A[0], b, B[0]);
  }
  /** Ce qui ne tient plus au cœur une fois ces caisses parties. */
  cut(b, gone) { const left = new Set([...b.cells.keys()].filter(k => !gone.includes(k))), seen = new Set(), q = left.has(HEART) ? [HEART] : []; for (const k of q) seen.add(k); while (q.length) { const k = q.pop(); for (const d of STEP) if (left.has(k + d) && !seen.has(k + d)) { seen.add(k + d); q.push(k + d); } } return [...b.cells.keys()].filter(k => !seen.has(k)); }
  /** Où une caisse qui touche là vient se coller. */
  slot(b, x, z) { const c = Math.cos(b.dir), s = Math.sin(b.dir), X = x - b.x, Z = z - b.z, u = (X * c + Z * s) / S, v = (Z * c - X * s) / S; let top = 1.6, o = null; for (const k of b.cells.keys()) for (const d of STEP) { const n = k + d; if (b.cells.has(n)) continue; const i = li(n), j = lj(n); if (Math.abs(i) > 9 || Math.abs(j) > 9) continue; const q = Math.hypot(i - u, j - v); if (q < top) { top = q; o = n; } } return o; }
}

export const radeau = solo({
  id: 'radeau', name: 'Radeaux', secs: SECS, rule: 'Ramasse les caisses pour agrandir ton radeau, et arrache celles des autres avec ta proue.',
  how: 'Chaque caisse vaut un point et se colle à l\'endroit où elle te touche : à toi de choisir la forme du radeau. Un gros radeau est lourd et tourne mal. Fonce dans un flanc : ta proue arrache des caisses, encore plus avec l\'éclair, et tout ce qui ne tient plus au pilote part à la dérive. Touche un pilote à découvert, et il coule pour cinq points. Selon la partie, tu trouves des canons, des moteurs, de l\'acier ou des éperons. Prendre au meneur vaut double, tout comme les quinze dernières secondes.',
  art: Q(2, 9, 6, 'O', 1.2) + Q(9, 9, 6, 'R', 1.2) + Q(16, 9, 6, 'O', 1.2) + Q(9, 2, 6, 'O', 1.2) + L('M2 20C5 18 7 22 10 20S16 18 22 20', 'L', 2.2), demo: reel(() => radeau, { n: 4, secs: 10, seed: 8, span: 15, from: 14 }),
  server(s, k) {
    const n = s.ids.length, W = new Deck(s.seed, n), F = new Map(), B = []; let no = 0, bn = 0, next = 0, fire = 0; const FULL = 34 + n * 9, two = () => s.t() > SECS - LAST ? 2 : 1, top = () => { const l = [...s.ids].sort((a, b) => s.score[b] - s.score[a]); return s.score[l[0]] > 15 && s.score[l[0]] > s.score[l[1]] ? l[0] : null; }, float = (x, z, q) => { const d = Math.hypot(x, z), m = W.R - .8; if (d > m) { x *= m / d; z *= m / d; } F.set(++no, { x, z, q, t: W.t + .5 }); return [no, r2(x), r2(z), q]; };
    const wild = () => { for (let i = 0; i < 12; i++) { const a = s.rng() * TAU, d = Math.sqrt(s.rng()) * (W.R - 1.2), x = Math.cos(a) * d, z = Math.sin(a) * d; if (W.open(x, z, .8) && W.l.every(b => dist(b, { x, z }) > (b.far ?? 1) + 1.6)) return float(x, z, s.rng() < .2 ? s.rng.pick(W.stock) : WOOD); } };
    /** Une ou plusieurs caisses arrachées, et tout ce qui tombe avec. */
    const tear = (b, at, by, power, n1) => {
      if (!b.on || !b.cells.has(at)) return; if (b.cells.get(at) === STEEL && at !== HEART) { b.cells.set(at, WOOD); s.all({ dent: b.id, k: at, n: n1 }); return; } const gone = [at]; if (power > 1) for (const k of [...b.cells.keys()].filter(k => k !== at && k !== HEART).sort((x, y) => Math.hypot(li(x) - li(at), lj(x) - lj(at)) - Math.hypot(li(y) - li(at), lj(y) - lj(at))).slice(0, power - 1)) gone.push(k);
      const sunk = at === HEART, off = sunk ? [...b.cells.keys()] : W.cut(b, gone), pts = new Map(W.spread(b).map(p => [p[0], p])), fl = []; for (const k of off) { const p = pts.get(k); if (k !== HEART && (!gone.includes(k) || s.rng() < .5) && F.size < FULL * 1.7) { const a = Math.atan2(p[2] - b.z, p[1] - b.x), d = s.rng.range(.8, 2); fl.push(float(p[1] + Math.cos(a) * d, p[2] + Math.sin(a) * d, b.cells.get(k))); } b.cells.delete(k); }
      const kk = two() * (by !== null && top() === b.id ? 2 : 1), p = by === null ? 0 : (Math.min(10, off.filter(k => k !== HEART).length) + (sunk ? 5 : 0)) * kk; if (p) s.add(by, p); s.all({ tr: b.id, k: off, f: fl, w: by, p, n: n1 }); if (sunk) J.kill(b.id, by); else W.fit(b);
    };
    const J = judge(s, k, W, {
      seat: (_, j, i) => seat(n, i, W.R * .66), spot: () => W.spot(s.rng, 2), body: () => ({ m: 5 }), fresh: b => { W.shape(b); return { rate: 0, hurt: 0, hot: 0 }; }, more: b => [r3(b.dir)],
      init() { s.all({ f: Array.from({ length: FULL }, wild).filter(Boolean) }); }, ev(e) { if (e[0] === 'tear') tear(e[1], e[2], e[3], e[4]); }, gone(id) { const b = W.b.get(id); if (b?.cells) b.cells.clear(); },
      tick(t, dt) {
        const out = []; if (t > next && F.size < FULL) { next = t + .22; const e = wild(); if (e) out.push(e); } if (out.length) s.all({ f: out });
        for (const b of W.l) { if (!b.pts || b.cells.size >= HUGE) continue; for (const [i, e] of F) { if (e.t > W.t || Math.hypot(e.x - b.x, e.z - b.z) > b.far + 1.2) continue; if (!b.pts.some(p => Math.hypot(p[1] - e.x, p[2] - e.z) < S * 1.02)) continue; const at = W.slot(b, e.x, e.z); if (at === null) continue; F.delete(i); b.cells.set(at, e.q); W.fit(b); W.spread(b); s.add(b.id, two()); s.all({ ad: [b.id, at, e.q, i] }); if (b.cells.size >= HUGE) break; } }
        // Les canons tirent seuls sur ce qui passe à portée
        if (t > fire) { fire = t + .1; for (const b of W.l) { if (b.safe > W.t || !b.pts) continue; const guns = b.pts.filter(p => b.cells.get(p[0]) === CANON).slice(0, 6); if (!guns.length || (b.gun ?? 0) > t) continue; const g = guns[(b.turn = (b.turn ?? 0) + 1) % guns.length]; let o = null, q = RANGE; for (const e of W.l) if (e !== b && e.pts && !(e.safe > W.t)) for (const p of e.pts) { const d = Math.hypot(p[1] - g[1], p[2] - g[2]); if (d < q) { q = d; o = [p, e]; } } if (!o) continue; b.gun = t + RELOAD / Math.sqrt(guns.length); const T1 = q / SHOT, a = Math.atan2(o[0][2] + o[1].vz * T1 - g[2], o[0][1] + o[1].vx * T1 - g[1]); B.push({ i: ++bn, w: b.id, x: g[1], z: g[2], a, t: 0 }); s.all({ sh: [bn, b.id, g[0], r2(g[1]), r2(g[2]), r3(a)] }); } }
        for (let i = B.length - 1; i >= 0; i--) { const e = B[i]; let off = false; for (let j = 0; j < 3 && !off; j++) { e.t += dt / 3; e.x += Math.cos(e.a) * SHOT * dt / 3; e.z += Math.sin(e.a) * SHOT * dt / 3; if (e.t > RANGE / SHOT + .1 || !W.open(e.x, e.z, 0)) { off = true; break; } for (const b of W.l) { if (b.id === e.w || b.safe > W.t || !b.pts || Math.hypot(b.x - e.x, b.z - e.z) > b.far + 1) continue; const p = b.pts.find(p => Math.hypot(p[1] - e.x, p[2] - e.z) < S * .56); if (p) { off = true; tear(b, p[0], e.w, 1, e.i); break; } } } if (off) { B.splice(i, 1); s.all({ no: e.i }); } }
        for (const e of W.plan) if (t > e[1] && !e[2]) { e[2] = true; if (e[0] === 'epave') { const l = []; for (let i = 0; i < 20; i++) { const a = i * 2.4, d = Math.sqrt(i) * .85; l.push(float(Math.cos(a) * d, Math.sin(a) * d, i % 4 === 1 ? s.rng.pick(W.stock) : WOOD)); } s.all({ f: l, ep: 1 }); } else { W.tide = W.t + 12; s.all({ cu: 12 }); } }
        if (W.tide > W.t) for (const e of F.values()) W.sweep(e, dt);
      },
    }); return J;
  },
  client: (g, k) => new Raft(g, k),
  bot(b, k) {
    const W = new Deck(b.seed, b.ids.length), F = new Map(), size = new Map(); let wait = 0; return pilot(b, k, W, (me, l, t) => {
      const mine = size.get(me.id) ?? 5, d0 = Math.hypot(me.x, me.z); if (d0 > W.R - 2.2) return [Math.atan2(-me.z, -me.x) + .4, 0]; for (const w of W.rocks) { const d = dist(me, w), a = aim(me, w); if (d < w.r + 2.8 + mine * .05 && Math.abs(turn(me.dir, a)) < .8) return [a + (turn(a, me.dir) > 0 ? 1.4 : -1.4), 0]; }
      // Quelqu'un me présente son flanc : j'y vais. Quelqu'un me fonce dessus : je vire face à lui.
      let o = null, top = 0; for (const e of l) { if (e.safe > t) continue; const d = dist(me, e); if (d > 11) continue; const side = 1 - Math.max(0, Math.cos(turn(e.dir, aim(e, me)))), q = (side + .15) * (1.4 - d / 11) * (mine > 7 ? 1 : .35) * ((size.get(e.id) ?? 5) > 6 ? 1.2 : .7); if (q > top) { top = q; o = e; } }
      const foe = l.find(e => dist(e, me) < 6 && Math.abs(turn(e.dir, aim(e, me))) < .4); if (foe && b.rng() < b.level) return [aim(me, foe, .2), dist(me, foe) < 4.5 && t > wait && (wait = t + 3.4) > 0]; if (o && top > lerp(1.1, .55, b.level)) { const a = aim(me, o, dist(me, o) / 8); return [a, dist(me, o) < 5.5 && Math.abs(turn(me.dir, a)) < .3 && t > wait && b.rng() < b.level && (wait = t + 3.4) > 0]; }
      let best = 1e9, go = null; for (const e of F.values()) { const d = Math.hypot(e.x - me.x, e.z - me.z), q = d + Math.abs(turn(me.dir, Math.atan2(e.z - me.z, e.x - me.x))) * 1.6 - (e.q ? 2 : 0); if (q < best) { best = q; go = e; } } return go ? [aim(me, go), 0] : [Math.atan2(-me.z, -me.x), 0];
    }, { more(o, [dir]) { o.dir = dir; }, on(d) { if (d.b) { const o = W.b.get(d.b[0]); if (o) { o.safe = b.t() + 1.6; size.set(d.b[0], 5); } } if (d.f) for (const [i, x, z, q] of d.f) F.set(i, { x, z, q }); if (d.ad) { F.delete(d.ad[3]); size.set(d.ad[0], (size.get(d.ad[0]) ?? 5) + 1); } if (d.tr !== undefined) size.set(d.tr, Math.max(1, (size.get(d.tr) ?? 5) - d.k.length)); } });
  },
});

class Raft extends Ring {
  constructor(g, k) { super(g, k, new Deck(g.seed, g.ids.length), true); this.F = new Map(); this.B = new Map(); this.foam = []; this.fly = []; }
  body() { return { m: 5 }; } born(b) { this.W.shape(b); Object.assign(b, { rate: 0, hurt: 0, when: new Map() }); }
  more(b, [dir]) { b.dir += turn(b.dir, dir) * (b.id === this.g.id ? .15 : .45); }
  ev() { }
  hear(d, now) {
    const { g, W } = this;
    if (d.f) for (const [i, x, z, q] of d.f) this.F.set(i, { x, z, q, t: this.demo && d.tr === undefined ? 0 : now + (d.f.length > 25 ? Math.random() * 400 : 0), from: d.tr !== undefined ? W.b.get(d.tr) && [W.b.get(d.tr).x, W.b.get(d.tr).z] : null }); if (d.ep) { g.sfx('splash', { vol: .8 }); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Épave au centre', { size: 30, color: COL[3] }); } if (d.cu) { W.tide = W.t + d.cu; g.sfx('swish', { vol: .7, rate: .6 }); }
    if (d.ad) { const [i, k, q, f] = d.ad, b = W.b.get(i), e = this.F.get(f); this.F.delete(f); if (b?.cells) { b.cells.set(k, q); W.fit(b); (b.when ??= new Map()).set(k, now); if (i === g.id) { this.run_ = now - (this.ate ?? 0) < 1500 ? Math.min(14, this.run_ + 1) : 0; this.ate = now; g.sfx('place', { rate: .9 + this.run_ * .05, vol: .7 }); g.buzz('tick'); if (e && q && this.sc.vp) { const p = this.sc.spot(e.x, 1, e.z); g.fx.text(p.x, p.y, ['', 'Canon', 'Moteur', 'Acier', 'Éperon'][q], { size: 20 }); } } } }
    if (d.dent !== undefined) { const b = W.b.get(d.dent); if (b?.cells) { b.cells.set(d.k, WOOD); this.boom(b.x, .6, b.z, IRON, 8, 5, .22); } if (d.n) this.B.delete(d.n); g.sfx('tap', { vol: d.dent === g.id ? .9 : .3, rate: .7 }); }
    if (d.tr !== undefined) { const b = W.b.get(d.tr), me = d.tr === g.id; if (d.n) this.B.delete(d.n); if (b?.cells) { W.spread(b); const at = new Map(b.pts.map(p => [p[0], p])); for (const k of d.k) { const p = at.get(k); if (p) this.boom(p[1], .4, p[2], Math.random() < .5 ? PLANK : this.col(d.tr), 4, 6, .28); b.cells.delete(k); } W.fit(b); } if (me) { g.sfx('crash', { vol: .8 }); g.buzz('fall'); g.fx.shake(6 + Math.min(14, d.k.length * 2)); } else if (d.w === g.id) { g.sfx('boom', { vol: .6, rate: 1.2 }); g.buzz('heavy'); g.fx.shake(6); if (d.p) g.gain(d.p, g.W / 2, g.area.y + g.area.h * .32, { size: Math.min(52, 26 + d.p * 3) }); if (d.k.length > 4) chord(3, 6, .8); } else g.sfx('hit', { vol: .25 }); }
    if (d.sh) { const [i, w, k, x, z, a] = d.sh, b = W.b.get(w); this.B.set(i, { x, z, a, w, t: 0 }); if (b) (b.kick ??= new Map()).set(k, [now, a]); g.sfx('boom', { vol: w === g.id ? .3 : .1, rate: 1.7 }); } if (d.no) this.B.delete(d.no);
  }
  fell(b) { this.boom(b.x, .6, b.z, PLANK, 20, 8, .4); this.boom(b.x, .6, b.z, this.col(b.id), 12, 7, .36); }
  /** Une caisse et ce qu'elle porte. put : l'assemblage du radeau. */
  crate(put, i, j, y, q, col, a = 1, s = 1, gun = 0, back = 0) {
    const x = i * S, z = j * S, w = S * .95 * s, c = q === STEEL ? rgb(T.dark ? '#8D95A2' : '#A9B0BC') : (i + j) % 2 ? col : tint(col, .13); put('box', x, y, z, w, .42 * s, w, c, { b: .08, a }); if (q === WOOD) { for (const d of [-.24, .24]) put('box', x, y + .4 * s, z + d * s, w * .82, .04, .06, tint(c, -.22), { b: 0, a }); return; }
    if (q === STEEL) for (const [u, v] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) put('cyl', x + u * .28 * s, y + .4 * s, z + v * .28 * s, .13, .08, .13, IRON, { b: .02, a });
    else if (q === MOTOR) { put('cyl', x, y + .4 * s, z, .56 * s, .24 * s, .56 * s, IRON, { b: .05, a }); const u = performance.now() / 60; for (const e of [0, 1]) put('box', x, y + .66 * s, z, e ? .12 : .78 * s, .07, e ? .78 * s : .12, WHITE, { b: .02, a, spin: u }); }
    else if (q === SPIKE) { put('cone', x, y + .38 * s, z, .66 * s, .74 * s, .66 * s, rgb(T.dark ? '#C3C9D2' : '#8D95A2'), { b: 0, a }); }
    else { put('cyl', x, y + .4 * s, z, .56 * s, .26 * s, .56 * s, IRON, { b: .05, a }); const c1 = Math.cos(gun), s1 = Math.sin(gun); for (const d of [.22, .42, .6]) put('box', x + c1 * (d - back) * s, y + .5 * s, z + s1 * (d - back) * s, .24 * s, .24 * s, .24 * s, IRON, { b: .08, a, turn: gun }); }
  }
  raft(b, now, y = 0, sink = 0) {
    const { sc, W } = this, t = W.t, a = sink ? 1 : this.dim(b), col = this.col(b.id), base = craft(sc, b.x, 0, b.z, b.dir, 1), hurt = b.hurt > t, put = (mesh, x, h, z, w, H, d, c, { spin, turn: g, ...o } = {}) => { if (spin === undefined && g === undefined) return base(mesh, x, h, z, w, H, d, c, o); const C = Math.cos(b.dir), Z = Math.sin(b.dir); sc.put(mesh, b.x + C * x - Z * z, h, b.z + Z * x + C * z, w, H, d, c, { yaw: -b.dir - (g ?? spin), ...o }); };
    for (const [k, q] of b.cells) { const i = li(k), j = lj(k), u = clamp((now - (b.when?.get(k) ?? 0)) / 220, 0, 1), s = u < 1 ? 1 + Math.sin(u * Math.PI) * .28 : 1, h = y - .08 + Math.sin(t * 2 + i * .7 + j * .9 + b.id) * .035, e = b.kick?.get(k), gun = e ? turn(b.dir, e[1]) : 0; this.crate(put, i, j, h, q, hurt && now % 90 < 45 ? tint(col, .4) : col, a, s, gun, e ? Math.max(0, 1 - (now - e[0]) / 200) * .16 : 0); }
    // La proue, pour savoir où l'on frappe
    let nose = 0; for (const k of b.cells.keys()) if (lj(k) === 0) nose = Math.max(nose, li(k)); if (!sink) for (const [u, w] of [[.62, .5], [.8, .28]]) put('box', (nose + u) * S, y, 0, .22, .26, w, WHITE, { b: .05, a }); hero(sc, b.x, y + .34, b.z, b.dir, tint(col, -.12), { s: .74, t: t + b.id, dim: a });
  }
  draw(c, dt, t) {
    this.run(dt, t); const w = this.view, { sc, W, g } = this, now = performance.now(), D = T.dark, m = this.me; this.shoot(w.x, w.z, 13.6 + Math.min(4.5, (w.far ?? 0) * 1.1), dt); const G = sc.ground; G.a = rgb(D ? '#1D2A38' : '#C9E1EC'); G.b = rgb(D ? '#22313F' : '#BFD9E6'); const foam = D ? [.36, .47, .58] : [.95, .98, 1], tide = W.tide > W.t, step = W.t - (this.was ?? W.t); this.was = W.t;
    this.waves ??= Array.from({ length: 120 }, (_, i) => { const a = i * 2.39996, d = Math.sqrt((i + .5) / 120) * (this.R0 - .8); return [a, d, i * 1.7]; }); for (const [a, d, p] of this.waves) { const u = (W.t * (tide ? .5 : .22) + p) % 1, l = Math.sin(u * Math.PI), A = tide ? a + W.flow * u * 3 / Math.max(3, d) : a, X = Math.cos(A) * d + (tide ? 0 : u * 1.6), Z = Math.sin(A) * d; if (l > .1 && Math.hypot(X, Z) < this.R - .8 && this.seen(X, Z, 1)) sc.put('box', X, -.005, Z, (tide ? 1.6 : .95) * l, .025, .1, foam, { b: 0, a: tide ? 1 : .7, yaw: tide ? -A - Math.PI / 2 : 0 }); }
    const n = Math.round(this.R * 1.5); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * this.R, z = Math.sin(a) * this.R; if (this.seen(x, z, 1)) sc.put('ball', x, Math.sin(W.t * 2 + i) * .06 - .2, z, .72, .72, .72, i % 2 ? rgb(COL[7]) : WHITE, { b: 0 }); }
    for (const e of W.rocks) if (this.seen(e.x, e.z, 2)) { const h = rgb(D ? '#5C6470' : '#A9B0BC'), r = e.r; sc.put('cyl', e.x, -.02, e.z, r * 2.5, .04, r * 2.5, foam, { b: 0, a: .8 }); sc.put('box', e.x, -.1, e.z, r * 1.55, r * .9 + .3, r * 1.4, h, { b: .2, yaw: e.x }); sc.put('box', e.x + r * .3, -.1, e.z + r * .3, r, r * .5 + .3, r * .95, tint(h, .18), { b: .16, yaw: e.z }); }
    for (const [i, e] of this.F) { if (tide) W.sweep(e, step); if (!this.seen(e.x, e.z)) continue; const u = clamp((now - e.t) / 320, 0, 1); if (u <= 0) continue; const X = e.from ? lerp(e.from[0], e.x, u) : e.x, Z = e.from ? lerp(e.from[1], e.z, u) : e.z, y = -.12 + Math.sin(W.t * 2.2 + i) * .05 + (e.from ? Math.sin(u * Math.PI) * 1.6 : 0); if (e.q) sc.put('cyl', X, -.005, Z, 1.5, .03, 1.5, tint(GOLD, D ? -.45 : .5), { b: 0, a: .9, pat: 4 }); this.crate(craft(sc, X, 0, Z, i + Math.sin(W.t + i) * .1, 1), 0, 0, y, e.q, PLANK, 1, e.from ? .9 : .9 * (.3 + .7 * u)); }
    for (const b of W.l) { if (!b.cells) continue; b.wake = (b.wake ?? 0) + dt; if (b.wake > .1 && Math.hypot(b.vx, b.vz) > 1.5) { b.wake = 0; for (const s of [-1, 1]) this.foam.push({ x: b.x - Math.cos(b.dir) * (b.far ?? 1) * .8 - Math.sin(b.dir) * s * .5, z: b.z - Math.sin(b.dir) * (b.far ?? 1) * .8 + Math.cos(b.dir) * s * .5, a: b.dir, t: now, h: b.hot > 0 }); } if (this.seen(b.x, b.z, (b.far ?? 0) + 1)) { this.raft(b, now); this.name(b.id, b.x, 2.1, b.z); } }
    if (this.foam.length > 160) this.foam.splice(0, 40); this.foam = this.foam.filter(f => now - f.t < 1100); for (const f of this.foam) { const u = (now - f.t) / 1100; sc.put('box', f.x, -.004, f.z, (f.h ? .9 : .5) * (1 - u) + .06, .03, .16 * (1 - u) + .05, foam, { b: 0, yaw: -f.a, a: .8 }); }
    for (const [i, e] of this.B) { const f = Math.min(.05, dt); e.t += f; e.x += Math.cos(e.a) * SHOT * f; e.z += Math.sin(e.a) * SHOT * f; if (e.t > RANGE / SHOT + .2) { this.B.delete(i); continue; } sc.put('ball', e.x, .5, e.z, .36, .36, .36, IRON, { b: 0 }); for (let j = 1; j < 4; j++) sc.put('ball', e.x - Math.cos(e.a) * j * .2, .53, e.z - Math.sin(e.a) * j * .2, .26 - j * .06, .26 - j * .06, .26 - j * .06, tint(this.col(e.w), .3), { b: 0, a: .7 }); }
    this.falls(dt, (b, y, u) => { b.cells = new Map(); hero(sc, b.x, -u * 2, b.z, b.dir + u * 4, this.col(b.id), { s: .74 }); }); this.shards(dt); this.end(c, this.dots().map(([id, x, z]) => [id, x, z, 3 + Math.min(5, (W.b.get(id).m ?? 5) * .16)]), (x, y, r) => { const q = r / this.R0; c.fillStyle = T.sub; for (const e of W.rocks) { c.beginPath(); c.arc(x + e.x * q, y + e.z * q, Math.max(2, e.r * q), 0, 7); c.fill(); } }); if (this.demo) return;
    const y = g.area.y + 10; for (const [e, at] of W.plan) soon(c, g, EVENTS[e][0], at - t, y, EVENTS[e][1]); soon(c, g, 'Points doubles', SECS - LAST - t, y); if (!this.dbl && t > SECS - LAST && g.live()) { this.dbl = true; g.sfx('warn'); g.fx.text(g.W / 2, g.area.y + g.area.h * .3, 'Points doubles', { size: 32, color: COL[3], dur: 1.2 }); }
  }
}
