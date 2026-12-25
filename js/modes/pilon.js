import { T, COL, SLOT, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, p as P, l as L } from '../core/art.js';
import { box } from '../core/mini.js';
import { hero } from '../core/ring.js';
import { PAL, fine } from './arena.js';

/* ---------- Pilon ----------
 * Une colonne de disques qui tourne, la même pour tous. Doigt posé, on traverse ; sur du noir, on s'assomme. */
const SECS = 75, N = 12, TAU = Math.PI * 2, FRONT = Math.PI / 2, PER = 28, HD = .42, R = 1.5, BEAT = .088, STUN = 1.5, BURN = 2.6, HOP = .5, DT = 1 / 120, GOLD = 5, UP = 30, BLACK = [.085, .09, .11], mod = (a, n) => ((a % n) + n) % n;
/** Le disque i : sa section donne la forme, la couleur, le sens et la vitesse. */
class Column {
  constructor(seed) { this.seed = seed; this.S = []; }
  sec(s) {
    return this.S[s] ??= (() => { const r = rng(mix(this.seed, 9500 + s)), hard = Math.min(1, s / 9), two = s > 1 && r() < .45, n = s ? two ? 2 + Math.round(hard * 2) : 2 + r.int(2) + Math.round(hard * 2) : 2, g = Array(N).fill(1), a = r.int(N); for (let i = 0; i < n; i++) g[mod(two && i % 2 ? a + N / 2 + (i >> 1) : a + (two ? i >> 1 : i), N)] = 2; const way = r() < .5 ? -1 : 1; return { g, col: [6, 7, 5, 4, 2, 1][s % 6], way, v: r.range(1.5, 2) + hard * 1.1, wave: r.range(.3, .8), ph: r() * TAU, twist: r.range(.05, .15) * (r() < .5 ? -1 : 1), jump: s && r() < .5 ? 7 + r.int(4) : 0, round: r.int(3) }; })();
  }
  gold(i) { return i % PER === PER - 1; }
  /** L'angle du disque i à l'instant t. */
  turn(i, t) { const o = this.sec(i / PER | 0), k = i % PER; return o.way * (o.v * t + o.wave * Math.sin(t * 1.3 + o.ph)) + o.twist * k + (o.jump ? Math.floor(k / o.jump) * 2.2 : 0); }
  black(i, t, m = 0) { if (this.gold(i)) return false; const u = mod(FRONT - this.turn(i, t) + m, TAU) / TAU * N; return this.sec(i / PER | 0).g[Math.floor(u) % N] === 2; }
}
/** k : le disque sous les pieds. hold : le doigt est posé. */
class Dive {
  constructor(seed) { this.C = new Column(seed); this.t = 0; this.k = 0; this.score = 0; this.hold = false; this.p = 0; this.heat = 0; this.burn = 0; this.stun = 0; this.next = 0; this.y = 0; this.ev = []; this.run = 0; }
  step(dt) {
    this.t += dt; if (this.burn > 0) { this.burn -= dt; if (this.burn <= 0) { this.burn = 0; this.heat = 0; this.ev.push('froid'); } }
    if (this.stun > 0) { this.stun -= dt; this.y = Math.max(0, this.y - 6 * dt); if (this.stun <= 0) { this.stun = 0; this.p = 0; } return; }
    if (this.hold) { if (this.y > 0) { this.y = Math.max(0, this.y - 15 * dt); this.next = 0; return; } this.next -= dt; if (this.next > 0) return; this.next += BEAT; this.last = this.t; if (this.C.black(this.k, this.t) && !this.burn) { this.stun = STUN; this.heat = 0; this.run = 0; this.ev.push('noir'); return; } const gold = this.C.gold(this.k); this.k++; this.run++; this.score += 1 + (gold ? GOLD : 0); if (!this.burn) { this.heat = Math.min(1, this.heat + .036); if (this.heat >= 1) { this.burn = BURN; this.ev.push('feu'); } } this.ev.push(gold ? 'or' : 'casse'); return; }
    this.run = 0; if (!this.burn) this.heat = Math.max(0, this.heat - .3 * dt); this.next = 0; if (this.y > 0 && this.p === 0) { this.y = Math.max(0, this.y - 8 * dt); return; } this.p += dt / HOP; if (this.p >= 1) { this.p = 0; this.ev.push('pose'); } this.y = 4 * this.p * (1 - this.p) * .95;
  }
  /** Bien joué : on lâche dès que du noir arrive dans les prochains disques. */
  wise(look = 2.2) { if (this.stun) return false; if (this.burn > .12) return true; const d = this.y / 15, far = this.hold ? look : look + 2 - Math.min(3, (this.t - (this.last ?? 0)) * 1.2); for (let j = 0; j <= far; j++) { const t = this.t + d + Math.max(0, this.next) + j * BEAT; if (this.C.black(this.k + j, t) || this.C.black(this.k + j, t, .1) || this.C.black(this.k + j, t, -.1)) return false; } return true; }
}
export const pilon = {
  id: 'pilon', name: 'Pilon', cat: 'adresse', secs: SECS, wide: true, trio: true, rule: 'Garde le doigt posé pour traverser les disques. Lâche avant le noir.',
  how: 'La même colonne pour tous. Un segment noir assomme une seconde et demie. Sans t\'arrêter, tu chauffes : en feu, tu casses tout, même le noir. Un disque doré vaut cinq de plus.',
  art: Q(8, 1.500, 8, 'R', 2) + P('M2 12H22V15H2Z', 'V') + P('M2 16H9V19H2ZM15 16H22V19H15Z', 'V') + P('M9 16H15V19H9Z', 'K') + P('M2 20H22V23H2Z', 'V') + L('M4 3V8M20 3V8', 'G', 1.800),
  client: g => new Pestle(g),
  bot(b) {
    const s = new Dive(b.seed); let slip = 3 + b.rng() * 5, till = 0, said = -1, rest = 0; return { tick(t) {
      while (s.t < t) { if (s.t > slip) { till = s.t + .12 + b.rng() * .22; slip = s.t + lerp(2.4, 8, b.level) * (.5 + b.rng()); } if (s.t > rest && s.hold === false && b.rng() < .004 * (1.1 - b.level)) rest = s.t + .5 + b.rng(); const w = s.wise(lerp(1.4, 3, b.level)); s.hold = s.t < till ? s.hold : s.t < rest ? false : w; s.step(DT * 2); } s.ev.length = 0; b.score(s.score); if (t - said > .12) { said = t; b.cast([s.k, s.burn ? 1 : 0, s.stun ? 1 : 0]); }
    } };
  },
};
class Pestle {
  constructor(g) { this.g = g; this.s = new Dive(g.seed); this.sc = new Scene(); this.sc.ground.mode = 3; this.e = 0; this.f = new Map(); this.gone = []; this.bits = []; this.said = -1; this.sq = 0; this.lag = 0; }
  close() { this.sc.close(); }
  on(f, d) { const o = this.f.get(f) ?? { e: d[0] }; o.k = d[0]; o.burn = d[1]; o.stun = d[2]; this.f.set(f, o); }
  down(p) { if (this.pid !== undefined) return; this.pid = p.id; this.s.hold = true; }
  up(p) { if (p.id === this.pid) { this.pid = undefined; this.s.hold = false; } }
  cancel() { this.pid = undefined; this.s.hold = false; }
  key(e) { if (e.key === ' ' || e.key === 'ArrowDown') { this.s.hold = true; clearTimeout(this.kt); this.kt = setTimeout(() => { if (this.pid === undefined) this.s.hold = false; }, 140); } }
  ev(e) {
    const g = this.g, s = this.s, now = this.now; if (e === 'casse' || e === 'or') { const i = s.k - 1; this.gone.push({ i, t: now, A: s.C.turn(i, s.t), hot: !!s.burn }); this.sq = 1; if (e === 'or') { chord(4, 4, .7); g.buzz('heavy'); if (!this.demo) g.gain(1 + GOLD, g.W / 2, g.area.y + g.area.h * .24, { size: 38 }); this.boom(16, PAL[3]); } else { g.sfx('pick', { vol: s.burn ? .55 : .4, rate: .75 + Math.min(28, s.run) * .035 }); g.buzz('tick'); } }
    else if (e === 'noir') { g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(15); this.sq = 1.6; this.boom(18, this.demo ? PAL[SLOT[1]] : PAL[SLOT[g.id]]); this.crack = now; }
    else if (e === 'feu') { g.sfx('zap', { vol: .7 }); g.sfx('go', { vol: .4 }); g.buzz('twice'); if (!this.demo) g.fx.text(g.W / 2, g.area.y + g.area.h * .24, 'En feu !', { size: 32, dur: .9, color: COL[7] }); }
    else if (e === 'pose') { this.sq = .7; if (!this.demo) g.sfx('tap', { vol: .16, rate: .7 }); }
  }
  boom(n, col) { for (let i = 0; i < n; i++) this.bits.push({ x: (Math.random() - .5) * .5, y: -this.s.k * HD + .3, z: R * .72, vx: (Math.random() - .5) * 6, vy: 2 + Math.random() * 4, vz: Math.random() * 4, t: 0, s: .1 + Math.random() * .13, col }); }
  sim(t) { const g = this.g, s = this.s; if (!this.demo && !g.live()) return; if (t - s.t > 1) s.t = t - .1; while (s.t + DT <= t) { if (this.demo || this.pilot) s.hold = s.wise(); s.step(DT); for (const e of s.ev.splice(0)) this.ev(e); } if (this.demo) return; g.score(s.score); if (t - this.said > .12) { this.said = t; g.cast([s.k, s.burn ? 1 : 0, s.stun ? 1 : 0]); } }
  draw(c, dt, t) {
    const { g, sc, s } = this, { W, H } = g, now = this.now = performance.now(), D = T.dark, C = s.C; if (!this.demo) fine.feel(dt); if (g.plays || this.demo) this.sim(t); const n = Math.max(0, g.plays || this.demo ? s.t : t);
    const best = g.plays || this.demo ? s.k : Math.max(0, ...[...this.f.values()].map(o => o.k)); if (!g.plays && !this.demo) s.k = best; this.e = Math.abs(best - this.e) > 40 ? best : lerp(this.e, best, 1 - Math.exp(-dt * 13)); const e0 = -this.e * HD - UP, tall = W / H < 1; if (this.demo) sc.view(0, UP - .55, 0, 7.4, .5, W, H, .84); else sc.view(tall ? .5 : 0, UP - (tall ? 1.7 : .8), 0, tall ? 15.5 : 10.4, tall ? .52 : .46, W, H, tall ? .8 : .78); sc.far = 60; sc.span = 6; sc.at = [0, UP - 1.5, 0]; sc.clear();
    const bg = rgb(T.bg), pole = rgb(D ? '#4A5160' : '#D3D8E0'), seg = TAU * (R * .8) / N * 1.12, col = i => { const o = C.sec(i / PER | 0), k = i % PER; return tint(PAL[o.col], (k % 2 ? .1 : 0) + (k / PER - .5) * .22 + (D ? .06 : .08)); };
    sc.put('cyl', 0, UP - 15, 0, .62, 15 + (tall ? 2.6 : 1.9), .62, pole, { b: .02 }); const from = s.k, to = from + (tall ? 30 : 20);
    for (let i = from; i < to; i++) { const y = -i * HD - e0 - HD, o = C.sec(i / PER | 0), A = C.turn(i, n), gold = C.gold(i), fade = clamp((i - to + 9) / 9, 0, 1), press = i === from ? -this.sq * .05 : 0, cc = col(i); for (let j = 0; j < N; j++) { const a = A + (j + .5) * TAU / N, K = o.g[j] === 2 && !gold; if (Math.sin(a) < -.5 && i > from + 3) continue; let q = gold ? PAL[3] : K ? BLACK : cc; if (K && D) q = [.62, .64, .7]; if (fade) q = q.map((v, z) => lerp(v, bg[z], fade * .92)); const r = R * (o.round === 1 && !gold ? .74 + (j % 2) * .05 : .76), w = (o.round === 2 && !gold && j % 2 ? 1.02 : 1.14) * (gold ? 1.12 : 1); sc.put('box', Math.cos(a) * r, y + press, Math.sin(a) * r, w, HD * .86, seg * (gold ? 1.08 : 1), q, { yaw: -a, b: .07 }); } }
    this.gone = this.gone.filter(b => now - b.t < 620); for (const b of this.gone) { const q = (now - b.t) / 620, o = C.sec(b.i / PER | 0), gold = C.gold(b.i), y = -b.i * HD - e0 - HD, cc = col(b.i); for (let j = 0; j < N; j += 1) { const a = b.A + (j + .5) * TAU / N, z = Math.sin(a), near = Math.max(0, z), out = R * .76 + q * (3.6 + (j * 7 % 5) * .4), k = (1 - q * q) * (1 - near * .7 * Math.min(1, q * 5)), side = Math.cos(a) + (Math.cos(a) < 0 ? -1 : 1) * near * q * 1.3, up = 1.9 * q - 4.6 * q * q + (j * 5 % 7) * .1 * q, K = o.g[j] === 2 && !gold, l = q * 5 * (j % 2 ? 1 : -1) / 2; sc.put('box', side * out, y + up, z * lerp(R * .76, out * .8, z > 0 ? .3 : 1), 1.1 * k, HD * .84 * k, seg * k, gold ? PAL[3] : K ? D ? [.62, .64, .7] : BLACK : cc, { b: .06, q: [Math.sin(l) * Math.cos(a), Math.cos(l) * Math.sin(-a / 2), Math.sin(l) * Math.sin(a), Math.cos(l) * Math.cos(a / 2)] }); } }
    // Les autres : un jeton à leur étage, le long de la colonne
    const hi = tall ? 2.1 : 1.6, lo = tall ? -7.2 : -3.6, X0 = tall ? 2.3 : 3, l = []; for (const id of g.others ?? []) { const o = this.f.get(id); if (!o || g.outs.includes(id)) continue; o.e = lerp(o.e, o.k, Math.min(1, dt * 10)); l.push([id, X0, clamp((this.e - o.e) * HD, lo, hi), Math.round(o.k - s.k), o]); } l.sort((a, b) => a[3] - b[3] || a[0] - b[0]); for (let i = 1; i < l.length; i++) l[i][2] = Math.min(l[i][2], l[i - 1][2] - .74); for (let i = l.length - 1, m = lo; i >= 0; i--, m += .74) l[i][2] = Math.max(l[i][2], m); this.marks = l; for (const [id, x, y, , o] of l) { o.y = o.y === undefined ? y : lerp(o.y, y, Math.min(1, dt * 12)); if (o.burn) for (let i = 1; i < 4; i++) sc.put('box', x + Math.sin(now / 60 + i * 2 + id) * .05 * i, UP + o.y + .26 + i * .15, .6, .4 - i * .08, .2, .4 - i * .08, i % 2 ? PAL[7] : PAL[3], { b: .05, a: .8 - i * .12 }); hero(sc, x, UP + o.y, .6, Math.PI / 2, PAL[SLOT[id]], { s: .5, t: now / 1000, squash: o.stun ? 1 : 0 }); }
    this.sq = Math.max(0, this.sq - dt * 7); const id = this.demo ? 1 : g.id, y = -s.k * HD - e0 + s.y, hot = s.burn > 0, z = R * .74; if (g.plays || this.demo) { const flash = hot && s.burn < .7 && s.burn % .16 < .08, body = hot && !flash ? rgb('#F08A2C') : PAL[SLOT[id]]; if (hot || s.hold && !s.stun && !s.y) for (let i = 1; i < 7; i++) sc.put('box', Math.sin(now / 60 + i * 1.7) * .09 * i * (hot ? 1 : .3), y + .35 + i * .34, z, .82 - i * .1, .4, .82 - i * .1, hot ? i % 2 ? PAL[3] : PAL[7] : body, { b: .1, a: (hot ? .75 : .34) - i * .05 }); const st = s.stun > 0; hero(sc, st ? Math.sin(now / 38) * .06 * s.stun : 0, y + .06, z, Math.PI / 2 + (st ? Math.sin(now / 130) * .4 : 0), body, { s: .8, t: now / 1000, squash: Math.min(1.5, this.sq) }); if (st) for (let i = 0; i < 3; i++) { const a = now / 170 + i * TAU / 3; sc.put('ball', Math.cos(a) * .6, y + 1.1, z + Math.sin(a) * .4, .17, .17, .17, PAL[3], { b: 0 }); } }
    this.bits = this.bits.filter(b => (b.t += dt) < .8); for (const b of this.bits) { b.vy -= 13 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = b.s * (1 - b.t / .8); sc.put('box', b.x, b.y - e0, b.z, k, k, k, b.col, { b: 0, yaw: b.t * 9 }); }
    if (!sc.render(c, this.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (!this.demo) this.hud(c, t);
  }
  hud(c, t) {
    const { g, s } = this, A = g.area, x = g.W / 2, Y = A.y + A.h - (g.land ? 14 : 26); for (const [id, X, , d, o] of this.marks) { const p = this.sc.spot(X + .36, UP + o.y + .24, .6); if (g.plays) text(c, d > 0 ? '+' + d : String(d), p.x, p.y, 14, g.color(id), { w: 800, al: 'left' }); else text(c, g.name(id), p.x, p.y, 12, g.color(id), { w: 700, al: 'left', max: g.W - p.x - 4 }); }
    if (!g.plays) return; const u = s.burn ? s.burn / BURN : s.heat; box(c, x - 60, Y, 120, 8, 4, T.line); if (u > .02) box(c, x - 60, Y, Math.max(8, 120 * u), 8, 4, s.burn ? COL[1] : COL[7]); if (t > .2 && t < 7 && s.k < 6 && !s.hold) text(c, 'Garde le doigt posé', x, Y - 20, 17, T.ink, { w: 700, max: g.W - 24 });
  }
}
{ let v = null, was = 1e9; pilon.demo = [7, (c, t) => { const none = () => { }; if (t < was) { v?.close(); v = new Pestle({ id: 1, ids: [1], others: [], outs: [], seed: 12, plays: false, W: 100, H: 100, area: { x: 0, y: 0, w: 100, h: 100 }, live: () => true, sfx: none, note: none, buzz: none, gain: none, cast: none, fx: new Proxy({}, { get: () => none }) }); v.demo = true; while (v.s.t < 2) { v.s.hold = v.s.wise(); v.s.step(DT); } v.s.ev.length = 0; v.e = v.s.k; } const dt = clamp(t - was, 0, .1); was = t; v.q = c.getTransform().a; v.draw(c, dt || .016, t + 2); }]; }
