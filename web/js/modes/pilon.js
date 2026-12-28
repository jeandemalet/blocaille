import { T, COL, SLOT, text } from '../core/theme.js';
import { Scene, rgb, tint } from '../core/gl.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { chord } from '../core/audio.js';
import { q as Q, p as P, l as L } from '../core/art.js';
import { box } from '../core/mini.js';
import { aide, doigt } from './aide.js';
import { hero } from '../core/ring.js';
import { PAL, fine } from './arena.js';
import { programme, full, soon, chip } from './tumulte.js';

/* ---------- Pilon ----------
 * Une colonne de disques qui tourne, la même pour tous. Doigt posé, on traverse ; sur du noir, on s'assomme. */
const SECS = 75, N = 12, TAU = Math.PI * 2, FRONT = Math.PI / 2, PER = 28, HD = .42, R = 1.5, BEAT = .088, STUN = 1.5, BURN = 2.6, HOP = .5, DT = 1 / 120, GOLD = 5, UP = 30, BLACK = [.085, .09, .11], mod = (a, n) => ((a % n) + n) % n;
/** Les moments, les mêmes pour tous : l'heure suffit à savoir lequel court. */
const EVENTS = { or: ['De l\'or partout', 3, 9], valse: ['La colonne change de sens', 6, 11], brume: ['La brume cache la suite', 2, 11], plomb: ['On tombe deux fois plus vite', 1, 9] }, FAT = 14, SHAKE = 4.5;
/** Ce qu'un disque doré envoie à celui qui est juste devant : sa colonne s'emballe, ou son noir s'étale. */
const DIRTY = ['vite', 'noir'], prey = (id, k, l) => { const up = l.filter(o => o.id !== id && o.k > k).sort((a, b) => a.k - b.k)[0], down = l.filter(o => o.id !== id && o.k <= k).sort((a, b) => b.k - a.k)[0]; return up ?? down ?? null; };
/** Le disque i : sa section donne la forme, la couleur, le sens et la vitesse. */
class Column {
  constructor(seed) { this.seed = seed; this.S = []; }
  sec(s) {
    return this.S[s] ??= (() => { const r = rng(mix(this.seed, 9500 + s)), hard = Math.min(1, s / 9), two = s > 1 && r() < .45, n = s ? two ? 2 + Math.round(hard * 2) : 2 + r.int(2) + Math.round(hard * 2) : 2, g = Array(N).fill(1), a = r.int(N); for (let i = 0; i < n; i++) g[mod(two && i % 2 ? a + N / 2 + (i >> 1) : a + (two ? i >> 1 : i), N)] = 2; const way = r() < .5 ? -1 : 1; return { g, col: [6, 7, 5, 4, 2, 1][s % 6], way, v: r.range(1.5, 2) + hard * 1.1, wave: r.range(.3, .8), ph: r() * TAU, twist: r.range(.05, .15) * (r() < .5 ? -1 : 1), jump: s && r() < .5 ? 7 + r.int(4) : 0, round: r.int(3) }; })();
  }
  gold(i) { return i % PER === PER - 1 || this.rich && i % 5 === 2; }
  /** L'angle du disque i à l'instant t. */
  turn(i, t) { const o = this.sec(i / PER | 0), k = i % PER; return o.way * (o.v * t + o.wave * Math.sin(t * 1.3 + o.ph)) + o.twist * k + (o.jump ? Math.floor(k / o.jump) * 2.2 : 0); }
  /** Du noir à la place j du disque i ; to : jusqu'où le noir s'est étalé. */
  dark(i, j, to = 0) { const g = this.sec(i / PER | 0).g; return !this.gold(i) && (g[mod(j, N)] === 2 || i < to && (g[mod(j + 1, N)] === 2 || g[mod(j - 1, N)] === 2)); }
  black(i, t, m = 0, to = 0) { return this.dark(i, Math.floor(mod(FRONT - this.turn(i, t) + m, TAU) / TAU * N), to); }
}
/** k : le disque sous les pieds. hold : le doigt est posé. */
class Dive {
  constructor(seed, secs = 0) { this.C = new Column(seed); this.plan = secs ? programme(seed, EVENTS, secs) : []; this.dbl = full({}, secs); this.t = 0; this.w = 0; this.rate = 1; this.fast = 0; this.fat = 0; this.k = 0; this.score = 0; this.hold = false; this.p = 0; this.heat = 0; this.burn = 0; this.stun = 0; this.next = 0; this.y = 0; this.ev = []; this.run = 0; }
  step(dt) {
    this.t += dt; const now = this.now = this.plan.find(e => this.t > e[1] && this.t < e[2])?.[0] ?? null; this.C.rich = now === 'or'; const way = now === 'valse' ? Math.cos((this.t - this.plan.find(e => e[0] === 'valse')[1]) * 1.9) * 1.35 : 1; this.rate = way * (this.fast > this.t ? 1.9 : 1); this.w += dt * this.rate; const beat = now === 'plomb' ? BEAT * .55 : BEAT; if (this.burn > 0) { this.burn -= dt; if (this.burn <= 0) { this.burn = 0; this.heat = 0; this.ev.push('froid'); } }
    if (this.stun > 0) { this.stun -= dt; this.y = Math.max(0, this.y - 6 * dt); if (this.stun <= 0) { this.stun = 0; this.p = 0; } return; }
    if (this.hold) { if (this.y > 0) { this.y = Math.max(0, this.y - 15 * dt); this.next = 0; return; } this.next -= dt; if (this.next > 0) return; this.next += beat; this.last = this.t; if (this.C.black(this.k, this.w, 0, this.fat) && !this.burn) { this.stun = STUN; this.heat = 0; this.run = 0; this.ev.push('noir'); return; } const gold = this.C.gold(this.k); if (this.k % PER === PER - 1) this.ev.push('envoi'); this.k++; this.run++; this.score += (1 + (gold ? GOLD : 0)) * (this.t > this.dbl ? 2 : 1); if (!this.burn) { this.heat = Math.min(1, this.heat + .036); if (this.heat >= 1) { this.burn = BURN; this.ev.push('feu'); } } this.ev.push(gold ? 'or' : 'casse'); return; }
    this.run = 0; if (!this.burn) this.heat = Math.max(0, this.heat - .3 * dt); this.next = 0; if (this.y > 0 && this.p === 0) { this.y = Math.max(0, this.y - 8 * dt); return; } this.p += dt / HOP; if (this.p >= 1) { this.p = 0; this.ev.push('pose'); } this.y = 4 * this.p * (1 - this.p) * .95;
  }
  /** Reçu d'un autre. */
  take(k) { if (k === 'vite') this.fast = this.t + SHAKE; else this.fat = this.k + FAT + 3; }
  /** Bien joué : on lâche dès que du noir arrive dans les prochains disques. */
  wise(look = 2.2) { if (this.stun) return false; if (this.burn > .12) return true; const d = this.y / 15, far = this.hold ? look : Math.max(0, look + 2 - (this.t - (this.last ?? 0)) * 1.2); for (let j = 0; j <= far; j++) { const t = this.w + (d + Math.max(0, this.next) + j * (this.now === 'plomb' ? BEAT * .55 : BEAT)) * this.rate, q = this.fat; if (this.C.black(this.k + j, t, 0, q) || this.C.black(this.k + j, t, .1, q) || this.C.black(this.k + j, t, -.1, q)) return false; } return true; }
}
export const pilon = {
  id: 'pilon', name: 'Pilon', cat: 'adresse', secs: SECS, wide: true, trio: true, rule: 'Garde le doigt posé pour traverser les disques. Lâche avant le noir.',
  how: 'La même colonne pour tous. Un segment noir assomme une seconde et demie. Sans t\'arrêter, tu chauffes : en feu, tu casses tout, même le noir. Un disque doré vaut cinq de plus. Celui du bout d\'un étage frappe en plus celui qui est juste devant toi : sa colonne s\'emballe, ou son noir s\'étale. Deux moments par partie : de l\'or partout, une colonne qui change de sens, la brume, ou une chute deux fois plus rapide. Les quinze dernières secondes comptent double.',
  art: Q(8, 1.500, 8, 'R', 2) + P('M2 12H22V15H2Z', 'V') + P('M2 16H9V19H2ZM15 16H22V19H15Z', 'V') + P('M9 16H15V19H9Z', 'K') + P('M2 20H22V23H2Z', 'V') + L('M4 3V8M20 3V8', 'G', 1.800),
  client: g => new Pestle(g),
  bot(b) {
    const s = new Dive(b.seed, b.secs), O = new Map(); let slip = 3 + b.rng() * 5, till = 0, said = -1, rest = 0; return { on(f, d) { if (d.a) { if (d.a[0] === b.id) s.take(d.a[1]); } else if (f !== b.id && Array.isArray(d)) O.set(f, { id: f, k: d[0] }); }, tick(t) {
      while (s.t < t) { if (s.t > slip) { till = s.t + .12 + b.rng() * .22; slip = s.t + lerp(2.4, 8, b.level) * (.5 + b.rng()); } if (s.t > rest && s.hold === false && b.rng() < .004 * (1.1 - b.level)) rest = s.t + .5 + b.rng(); const w = s.wise(lerp(1.4, 3, b.level) * (s.now === 'brume' ? .75 : 1)); s.hold = s.t < till ? s.hold : s.t < rest ? false : w; s.step(DT * 2); } for (const e of s.ev.splice(0)) if (e === 'envoi') { const o = prey(b.id, s.k, [...O.values()].filter(o => b.foes().includes(o.id))); if (o) b.cast({ a: [o.id, DIRTY[(s.k / PER | 0) % 2]] }); } b.score(s.score); if (t - said > .12) { said = t; b.cast([s.k, s.burn ? 1 : 0, s.stun ? 1 : 0]); }
    } };
  },
};
class Pestle {
  constructor(g) { this.g = g; this.s = new Dive(g.seed, g.secs); this.sc = new Scene(); this.sc.ground.mode = 3; this.e = 0; this.f = new Map(); this.gone = []; this.bits = []; this.said = -1; this.sq = 0; this.lag = 0; }
  close() { this.sc.close(); }
  on(f, d) {
    if (d.a) { const [id, k] = d.a, { g } = this, o = this.f.get(id); if (o) o.hurt = performance.now(); if (id === g.id && g.plays) { this.s.take(k); g.sfx('warn', { vol: .7 }); g.buzz('twice'); g.fx.shake(9); g.fx.text(g.W / 2, g.area.y + g.area.h * .2, g.name(f) + (k === 'vite' ? ' emballe ta colonne' : ' étale ton noir'), { size: 22, color: COL[1], dur: 1.3 }); } return; }
    const o = this.f.get(f) ?? { e: d[0] }; o.k = d[0]; o.burn = d[1]; o.stun = d[2]; this.f.set(f, o); }
  /** Le disque doré du bout : une tuile pour celui qui est juste devant. */
  strike() { const { g, s } = this, o = prey(g.id, s.k, [...this.f].map(([id, o]) => ({ id, k: o.k })).filter(o => !g.outs.includes(o.id))); if (!o || !g.plays) return; const k = DIRTY[(s.k / PER | 0) % 2]; g.cast({ a: [o.id, k] }); const f = this.f.get(o.id); f.hurt = performance.now(); g.sfx('steal', { vol: .6 }); g.fx.text(g.W / 2, g.area.y + g.area.h * .315, (k === 'vite' ? 'Tu emballes la colonne de ' : 'Tu étales le noir de ') + g.name(o.id), { size: 20, color: g.color(o.id), dur: 1 }); }
  down(p) { if (this.pid !== undefined) return; this.pid = p.id; this.s.hold = true; }
  up(p) { if (p.id === this.pid) { this.pid = undefined; this.s.hold = false; } }
  cancel() { this.pid = undefined; this.s.hold = false; }
  key(e) { if (e.key === ' ' || e.key === 'ArrowDown') { this.s.hold = true; clearTimeout(this.kt); this.kt = setTimeout(() => { if (this.pid === undefined) this.s.hold = false; }, 140); } }
  ev(e) {
    const g = this.g, s = this.s, now = this.now; if (e === 'envoi') { if (!this.demo) this.strike(); return; } if (e === 'casse' || e === 'or') { const i = s.k - 1; this.gone.push({ i, t: now, A: s.C.turn(i, s.w), to: s.fat, hot: !!s.burn }); this.sq = 1; if (e === 'or') { chord(4, 4, .7); g.buzz('heavy'); if (!this.demo) g.gain((1 + GOLD) * (s.t > s.dbl ? 2 : 1), g.W / 2, g.area.y + g.area.h * .24, { size: 38 }); this.boom(16, PAL[3]); } else { g.sfx('pick', { vol: s.burn ? .55 : .4, rate: .75 + Math.min(28, s.run) * .035 }); g.buzz('tick'); } }
    else if (e === 'noir') { g.sfx('crash', { vol: .7 }); g.buzz('fall'); g.fx.shake(15); this.sq = 1.6; this.boom(18, this.demo ? PAL[SLOT[1]] : PAL[SLOT[g.id]]); this.crack = now; }
    else if (e === 'feu') { g.sfx('zap', { vol: .7 }); g.sfx('go', { vol: .4 }); g.buzz('twice'); if (!this.demo) g.fx.text(g.W / 2, g.area.y + g.area.h * .24, 'En feu !', { size: 32, dur: .9, color: COL[7] }); }
    else if (e === 'pose') { this.sq = .7; if (!this.demo) g.sfx('tap', { vol: .16, rate: .7 }); }
  }
  boom(n, col) { for (let i = 0; i < n; i++) this.bits.push({ x: (Math.random() - .5) * .5, y: -this.s.k * HD + .3, z: R * .72, vx: (Math.random() - .5) * 6, vy: 2 + Math.random() * 4, vz: Math.random() * 4, t: 0, s: .1 + Math.random() * .13, col }); }
  sim(t) { const g = this.g, s = this.s; if (!this.demo && !g.live()) return; if (t - s.t > 1) { s.w += t - .1 - s.t; s.t = t - .1; } while (s.t + DT <= t) { if (this.demo || this.pilot) s.hold = s.wise(); s.step(DT); for (const e of s.ev.splice(0)) this.ev(e); } if (this.demo) return; g.score(s.score); if (t - this.said > .12) { this.said = t; g.cast([s.k, s.burn ? 1 : 0, s.stun ? 1 : 0]); } }
  draw(c, dt, t) {
    const { g, sc, s } = this, { W, H } = g, now = this.now = performance.now(), D = T.dark, C = s.C; if (!this.demo) fine.feel(dt); if (g.plays || this.demo) this.sim(t); const n = Math.max(0, g.plays || this.demo ? s.w : t);
    const best = g.plays || this.demo ? s.k : Math.max(0, ...[...this.f.values()].map(o => o.k)); if (!g.plays && !this.demo) s.k = best; this.e = Math.abs(best - this.e) > 40 ? best : lerp(this.e, best, 1 - Math.exp(-dt * 13)); const e0 = -this.e * HD - UP, tall = W / H < 1; if (this.demo) sc.view(0, UP - .55, 0, 7.4, .5, W, H, .84); else sc.view(tall ? .5 : 0, UP - (tall ? 1.7 : .8), 0, tall ? 15.5 : 10.4, tall ? .52 : .46, W, H, tall ? .8 : .78); sc.far = 60; sc.span = 6; sc.at = [0, UP - 1.5, 0]; sc.clear();
    const bg = rgb(T.bg), pole = rgb(D ? '#4A5160' : '#D3D8E0'), seg = TAU * (R * .8) / N * 1.12, col = i => { const o = C.sec(i / PER | 0), k = i % PER; return tint(PAL[o.col], (k % 2 ? .1 : 0) + (k / PER - .5) * .22 + (D ? .06 : .08)); };
    sc.put('cyl', 0, UP - 15, 0, .62, 15 + (tall ? 2.6 : 1.9), .62, pole, { b: .02 }); const from = s.k, fog = s.now === 'brume' && !this.demo; this.fog = lerp(this.fog ?? 0, fog ? 1 : 0, Math.min(1, dt * 5)); const to = from + Math.round(lerp(tall ? 30 : 20, 4, this.fog)), soft = lerp(9, 2, this.fog);
    for (let i = from; i < to; i++) { const y = -i * HD - e0 - HD, o = C.sec(i / PER | 0), A = C.turn(i, n), gold = C.gold(i), fade = clamp((i - to + soft) / soft, 0, 1), press = i === from ? -this.sq * .05 : 0, cc = col(i); for (let j = 0; j < N; j++) { const a = A + (j + .5) * TAU / N, K = C.dark(i, j, s.fat); if (Math.sin(a) < -.5 && i > from + 3) continue; let q = gold ? PAL[3] : K ? BLACK : cc; if (K && D) q = [.62, .64, .7]; if (fade) q = q.map((v, z) => lerp(v, bg[z], fade * .92)); const r = R * (o.round === 1 && !gold ? .74 + (j % 2) * .05 : .76), w = (o.round === 2 && !gold && j % 2 ? 1.02 : 1.14) * (gold ? 1.12 : 1); sc.put('box', Math.cos(a) * r, y + press, Math.sin(a) * r, w, HD * .86, seg * (gold ? 1.08 : 1), q, { yaw: -a, b: .07 }); } }
    this.gone = this.gone.filter(b => now - b.t < 620); for (const b of this.gone) { const q = (now - b.t) / 620, o = C.sec(b.i / PER | 0), gold = C.gold(b.i), y = -b.i * HD - e0 - HD, cc = col(b.i); for (let j = 0; j < N; j += 1) { const a = b.A + (j + .5) * TAU / N, z = Math.sin(a), near = Math.max(0, z), out = R * .76 + q * (3.6 + (j * 7 % 5) * .4), k = (1 - q * q) * (1 - near * .7 * Math.min(1, q * 5)), side = Math.cos(a) + (Math.cos(a) < 0 ? -1 : 1) * near * q * 1.3, up = 1.9 * q - 4.6 * q * q + (j * 5 % 7) * .1 * q, K = C.dark(b.i, j, b.to), l = q * 5 * (j % 2 ? 1 : -1) / 2; sc.put('box', side * out, y + up, z * lerp(R * .76, out * .8, z > 0 ? .3 : 1), 1.1 * k, HD * .84 * k, seg * k, gold ? PAL[3] : K ? D ? [.62, .64, .7] : BLACK : cc, { b: .06, q: [Math.sin(l) * Math.cos(a), Math.cos(l) * Math.sin(-a / 2), Math.sin(l) * Math.sin(a), Math.cos(l) * Math.cos(a / 2)] }); } }
    // Les autres : un jeton à leur étage, le long de la colonne
    const hi = tall ? 2.1 : 1.6, lo = tall ? -7.2 : -3.6, X0 = tall ? 2.3 : 3, l = []; for (const id of g.others ?? []) { const o = this.f.get(id); if (!o || g.outs.includes(id)) continue; o.e = lerp(o.e, o.k, Math.min(1, dt * 10)); l.push([id, X0, clamp((this.e - o.e) * HD, lo, hi), Math.round(o.k - s.k), o]); } l.sort((a, b) => a[3] - b[3] || a[0] - b[0]); for (let i = 1; i < l.length; i++) l[i][2] = Math.min(l[i][2], l[i - 1][2] - .74); for (let i = l.length - 1, m = lo; i >= 0; i--, m += .74) l[i][2] = Math.max(l[i][2], m); this.marks = l; for (const [id, x, y, , o] of l) { o.y = o.y === undefined ? y : lerp(o.y, y, Math.min(1, dt * 12)); if (o.burn) for (let i = 1; i < 4; i++) sc.put('box', x + Math.sin(now / 60 + i * 2 + id) * .05 * i, UP + o.y + .26 + i * .15, .6, .4 - i * .08, .2, .4 - i * .08, i % 2 ? PAL[7] : PAL[3], { b: .05, a: .8 - i * .12 }); hero(sc, x, UP + o.y, .6, Math.PI / 2, PAL[SLOT[id]], { s: .5, t: now / 1000, squash: o.stun ? 1 : 0 }); const hu = 1 - (now - (o.hurt ?? -9e9)) / 1300; if (hu > 0) for (let i = 0; i < 4; i++) { const a = now / 110 + i * TAU / 4; sc.put('box', x + Math.cos(a) * .5, UP + o.y + .25, .6 + Math.sin(a) * .5, .16 * hu, .16 * hu, .16 * hu, PAL[1], { b: 0, yaw: a }); } }
    this.sq = Math.max(0, this.sq - dt * 7); const id = this.demo ? 1 : g.id, y = -s.k * HD - e0 + s.y, hot = s.burn > 0, z = R * .74; if (g.plays || this.demo) { const flash = hot && s.burn < .7 && s.burn % .16 < .08, body = hot && !flash ? rgb('#F08A2C') : PAL[SLOT[id]]; if (hot || s.hold && !s.stun && !s.y) for (let i = 1; i < 7; i++) sc.put('box', Math.sin(now / 60 + i * 1.7) * .09 * i * (hot ? 1 : .3), y + .35 + i * .34, z, .82 - i * .1, .4, .82 - i * .1, hot ? i % 2 ? PAL[3] : PAL[7] : body, { b: .1, a: (hot ? .75 : .34) - i * .05 }); const st = s.stun > 0; hero(sc, st ? Math.sin(now / 38) * .06 * s.stun : 0, y + .06, z, Math.PI / 2 + (st ? Math.sin(now / 130) * .4 : 0), body, { s: .8, t: now / 1000, squash: Math.min(1.5, this.sq) }); if (st) for (let i = 0; i < 3; i++) { const a = now / 170 + i * TAU / 3; sc.put('ball', Math.cos(a) * .6, y + 1.1, z + Math.sin(a) * .4, .17, .17, .17, PAL[3], { b: 0 }); } }
    this.bits = this.bits.filter(b => (b.t += dt) < .8); for (const b of this.bits) { b.vy -= 13 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = b.s * (1 - b.t / .8); sc.put('box', b.x, b.y - e0, b.z, k, k, k, b.col, { b: 0, yaw: b.t * 9 }); }
    if (!sc.render(c, this.demo ? this.q : fine.q)) text(c, 'Ce téléphone n\'affiche pas la 3D', W / 2, H / 2, 18, T.ink, { max: W - 40 }); if (!this.demo) this.hud(c, t);
  }
  hud(c, t) {
    const { g, s } = this, A = g.area, x = g.W / 2, Y = A.y + A.h - (g.land ? 14 : 26); for (const [id, X, , d, o] of this.marks) { const p = this.sc.spot(X + .36, UP + o.y + .24, .6); if (g.plays) text(c, d > 0 ? '+' + d : String(d), p.x, p.y, 14, g.color(id), { w: 800, al: 'left' }); else text(c, g.name(id), p.x, p.y, 12, g.color(id), { w: 700, al: 'left', max: g.W - p.x - 4 }); }
    if (s.fast > s.t && g.plays) for (const d of [-1, 1]) { const X = x + d * Math.min(118, g.W * .31), Y0 = A.y + A.h * .5; c.strokeStyle = COL[1]; c.lineWidth = 5; c.lineCap = 'round'; const q = this.now / 90 % 6.283; c.beginPath(); c.arc(X, Y0, 15, q, q + 4.2); c.stroke(); }
    const y = A.y + 10; let busy = false; for (const [e, a, z] of s.plan) { const [w, col] = EVENTS[e]; soon(c, g, w, a - t, y, col); if (t > a && t < z && g.live()) { chip(c, g, w, clamp((z - t) / (z - a), 0, 1), y, col); busy = true; if (this.said2 !== e) { this.said2 = e; g.sfx('boom', { vol: .5, rate: .7 }); g.buzz('click'); } } else if (a - t < 3.6 && a > t) busy = true; } if (!busy) { soon(c, g, 'Points doubles', s.dbl - t, y); if (t > s.dbl && g.live()) chip(c, g, 'Points doubles', clamp((g.secs - t) / (g.secs - s.dbl), 0, 1), y, 3); }
    if (!g.plays) return; const u = s.burn ? s.burn / BURN : s.heat; box(c, x - 60, Y, 120, 8, 4, T.line); if (u > .02) box(c, x - 60, Y, Math.max(8, 120 * u), 8, 4, s.burn ? COL[1] : COL[7]); if (t > .2 && t < 7 && s.k < 6 && !s.hold) { aide(c, 'Garde le doigt posé', x, Y - 26); doigt(c, x, Y - 76, t, 20, t % 2.2 < 1.7 ? 1 : 0); }
  }
}
{ let v = null, was = 1e9; pilon.demo = [7, (c, t) => { const none = () => { }; if (t < was) { v?.close(); v = new Pestle({ id: 1, ids: [1], others: [], outs: [], seed: 12, plays: false, W: 100, H: 100, area: { x: 0, y: 0, w: 100, h: 100 }, live: () => true, sfx: none, note: none, buzz: none, gain: none, cast: none, fx: new Proxy({}, { get: () => none }) }); v.demo = true; while (v.s.t < 2) { v.s.hold = v.s.wise(); v.s.step(DT); } v.s.ev.length = 0; v.e = v.s.k; } const dt = clamp(t - was, 0, .1); was = t; v.q = c.getTransform().a; v.draw(c, dt || .016, t + 2); }]; }
