import { T, COL, SLOT, block, text } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { dot, eyes } from '../core/mini.js';
import { Ghosts } from '../core/kit.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';
import { pioche, star } from './epreuve.js';

/* ---------- Saute-mouton ----------
 * Un troupeau court. On rebondit de dos en dos sans toucher terre, et les têtes des autres joueurs comptent aussi.
 * Deux tirages se mêlent : la sorte de moutons (tous les 34 pas du troupeau) et le terrain (tous les 100 pas du pré). */
const DT = 1 / 120, G = 36, PIC = 78, SAUT = 19, BOND = 17.5, SECS = 60, FIN = 12, HERD = 34, SOL = 100, CAP = 5, HERBE = '#8DB52B';
const HERDS = { simple: 'Le troupeau', saut: 'Moutons à ressort', belier: 'Béliers', gros: 'Gros moutons', vole: 'Moutons volants', pile: 'Moutons empilés' };
const LANDS = { pre: '', mare: 'La mare', haie: 'Les barrières', butte: 'Les buttes', vent: 'Le vent pousse' };
/** Où en est le troupeau dans le pré, et où en est le peloton dans le troupeau. */
const herd = t => 9 * t + .05 * t * t, pack = t => 3.6 * t + .0125 * t * t;

/** Chacun a sa place dans le peloton, pour ne pas courir les uns sur les autres. */
const place = g => (g.ids.indexOf(g.id) - (g.ids.length - 1) / 2) * (g.ids.length > 4 ? 1.3 : 1.9);

class Pre {
  constructor(seed) {
    this.r = rng(mix(seed, 9100)); this.m = rng(mix(seed, 9101)); this.s = []; this.Z = []; this.S = []; this.kind = pioche(this.r, Object.keys(HERDS)); this.soil = pioche(this.m, Object.keys(LANDS)); this.p = 5; this.n = 0; const g = rng(mix(seed, 9102)); this.or = [11, 26, 40, 51].map(t => ({ t: t + g() * 5, w: 1.25, h: 1.9, f: g() * 6 })); this.gone = new Set();
  }
  herd(p) { const k = Math.floor(Math.max(0, p) / HERD); while (this.Z.length <= k) this.Z.push(this.Z.length ? this.kind() : 'simple'); return this.Z[k]; }
  /** Le terrain : une nouvelle sorte tous les cent pas, avec ses mares ou ses barrières. */
  zone(x) { const k = Math.floor(Math.max(0, x) / SOL), m = this.m; while (this.S.length <= k) { const i = this.S.length, z = i ? this.soil() : 'pre', o = { z, l: [] }, a = i * SOL; for (let j = 0; j < 3; j++) { const u = m(), v = m(); if (z === 'mare' && j < 2) o.l.push({ a: a + 12 + j * 44 + u * 8, b: a + 34 + j * 44 + v * 9 }); if (z === 'haie') o.l.push({ x: a + 16 + j * 30 + u * 12, h: 2 + v * .5 }); } this.S.push(o); } return this.S[k]; }
  sol(x) { const o = this.zone(x); return o.z === 'butte' ? (1 - Math.cos((x % SOL) * Math.PI * 2 / 25)) * .95 : 0; }
  eau(x) { const o = this.zone(x); return o.z === 'mare' && o.l.some(e => x > e.a && x < e.b); }
  /** Les moutons, dans l'ordre. p : leur rang dans le troupeau ; w, h : demi-longueur et hauteur du dos. */
  more(p) {
    const r = this.r; while (this.p < p) {
      const k = this.herd(this.p), n = this.n++, lv = Math.min(1, this.p / 250), a = r(), b = r(), c = r(), d = r(), s = { p: this.p, k: 'simple', w: 1.15, h: 1.9, f: c * 6, i: n, m: d * .5 }; if (k === 'saut' && a < .7) Object.assign(s, { k, hop: 2.2 + b * 1.4 }); if (k === 'belier' && a < .5 && this.s.at(-1)?.k !== 'belier') s.k = k; if (k === 'gros' && a < .55) Object.assign(s, { k, w: 2.1, h: 3.5 }); if (k === 'vole' && a < .65) Object.assign(s, { k, up: 3 + b * 1.6 }); if (k === 'pile' && a < .7) Object.assign(s, { k, e: b < .6 ? 2 : 3 }); if (s.e) s.h = 1.9 + (s.e - 1) * 1.45;
      this.s.push(s); this.p += lerp(3.3, 5.1, r()) * (1 + lv * .3) + (s.k === 'gros' ? 1.1 : 0);
    }
  }
  /** Les moutons autour de p, à partir du rang i. */
  near(p, i = 0) { this.more(p + 40); let j = i; while (this.s[j].p < p - 12) j++; return j; }
  /** Le dos d'un mouton à l'instant t : sa place, et sa hauteur au-dessus du zéro. */
  spot(s, t) {
    const p = s.k === undefined ? pack(t) - 13 + (t - s.t) * 3.3 : s.p + Math.sin(t * 1.3 + s.f) * s.m, x = p + herd(t); let y = this.sol(x), hop = 0; if (this.eau(x)) y -= .75; const o = this.zone(x + 4), q = this.zone(x - 4); for (const l of o === q ? [o] : [o, q]) if (l.z === 'haie') for (const e of l.l) { const d = (x - e.x) / 4.2; if (Math.abs(d) < 1) hop = Math.max(hop, (e.h + .9) * (1 - d * d)); }
    if (s.hop) { const u = ((t + s.f) % s.hop) / .75; if (u < 1) hop = Math.max(hop, 11 * u * (1 - u)); } if (s.up) hop = s.up + Math.sin(t * 2 + s.f) * .35; if (s.k === undefined) hop = Math.max(hop, Math.abs(Math.sin(t * 4.4 + s.f)) * 1.1); return { p, x, y: y + hop, top: y + hop + s.h };
  }
  gold(t) { return this.or.find(e => t > e.t && t < e.t + 9 && !this.gone.has(e)); }
}

/** Un sauteur. p : sa place dans le troupeau, y : la hauteur de ses pieds. */
class Bond {
  constructor(K, off = 0) { this.K = K; this.off = off; this.t = 0; this.p = off; this.y = 0; this.vy = 0; this.air = false; this.dive = false; this.n = 0; this.score = 0; this.i = 0; this.trip = 0; this.flat = 0; this.imm = 0; this.wet = false; this.foes = []; this.no = {}; this.ev = []; this.best = 0; }
  copy() { return Object.assign(Object.create(Bond.prototype), this, { ev: [], no: { ...this.no }, fake: true }); }
  get x() { return this.p + herd(this.t); }
  to_(t) { while (this.t < t - 1e-6) this.step(DT); }
  press() { if (this.flat > 0) return; if (this.air) { this.dive = !this.ko; return; } this.jump(this.wet ? 16 : SAUT); }
  jump(v) { this.air = true; this.vy = v; this.dive = false; this.ev.push([this.wet ? 'sort' : 'saute']); this.wet = false; this.y += .02; }
  /** Une tête de plus sans toucher terre : elle vaut son rang, cinq au plus. */
  hit(top, s, plus = 0) { const fall = -this.vy; this.y = top; this.vy = BOND + Math.max(0, fall - BOND) * .24 + (s.k === 'gros' ? 4 : 0) + (s.rise > 3 ? 4.5 : 0); this.dive = false; this.n++; this.best = Math.max(this.best, this.n); const v = (Math.min(CAP, this.n) + plus) * (this.t > SECS - FIN ? 2 : 1); this.score += v; return v; }
  lose() { if (this.n > 1) this.ev.push(['fini', this.n]); this.n = 0; }
  recv() { this.flat = .5; this.imm = this.t + 7; this.n = Math.floor(this.n / 2); if (this.air) this.vy = -16; this.dive = false; }
  step(dt) {
    this.t += dt; const K = this.K, t = this.t, y0 = this.y; this.flat = Math.max(0, this.flat - dt); this.trip = Math.max(0, this.trip - dt); this.i = K.near(this.p, this.i); const z = K.zone(this.x), late = pack(t) + this.off - this.p, run = this.air ? 4.3 + t * .024 + clamp(late * .4, -1.4, 2.2) + (z.z === 'vent' ? 1.5 : 0) : clamp(3.4 + late * .9, 2.2, 9.5);
    let v = this.trip > 0 ? -2.6 : this.flat > 0 || this.wet ? 0 : this.dive ? run * .5 : run; const x0 = this.x; this.p += v * dt; const x = this.x;
    if (this.air) { this.vy -= (G + (this.dive ? PIC : 0)) * dt; this.y += this.vy * dt; }
    for (const e of z.l) if (e.x !== undefined && this.bar !== e && x0 + .8 < e.x && x + .8 >= e.x && this.y < e.h - .3) { this.bar = e; this.trip = .5; this.lose(); this.air = true; this.vy = 9; this.dive = false; this.ev.push(['barriere']); }
    if (this.air && this.vy < 0 && !this.ko) this.heads(y0); const sol = K.sol(this.x), eau = K.eau(this.x), low = eau ? -.9 : sol;
    if (this.air && this.y <= low) { const f = -this.vy; this.air = this.ko = false; this.vy = 0; this.y = low; this.dive = false; this.lose(); this.wet = eau; this.ev.push([eau ? 'plouf' : 'sol', f]); } else if (!this.air) { if (eau && !this.wet) { this.wet = true; this.ev.push(['plouf', 5]); } else if (!eau) this.wet = false; this.y = low; }
  }
  /** Tout ce sur quoi on peut retomber : les moutons, celui en or, et les autres joueurs. */
  heads(y0) {
    const K = this.K, t = this.t; for (let i = this.i; i < K.s.length; i++) {
      const s = K.s[i]; if (s.p > this.p + 7) break; const q = K.spot(s, t), d = Math.abs(q.p - this.p); if (d > s.w * .8 + .36 || this.y > q.top || y0 < q.top - .7) continue; s.rise = s.hop ? (q.top - K.spot(s, t - .02).top) / .02 : 0;
      if (s.k === 'belier') { this.y = q.top; this.vy = 13; this.ko = true; this.lose(); this.dive = false; this.ev.push(['cornes', s]); return; } const mid = d < .42; this.ev.push(['dos', this.hit(q.top, s, mid ? 1 : 0), mid, s, this.n]); return;
    }
    const o = K.gold(t); if (o) { const q = K.spot(o, t); if (Math.abs(q.p - this.p) < o.w + .7 && this.y <= q.top && y0 > q.top - .8) { if (!this.fake) K.gone.add(o); this.ev.push(['or', this.hit(q.top, o, 10), o, K.or.indexOf(o)]); return; } }
    for (const [id, p, y, king] of this.foes) if (!(this.no[id] > t) && Math.abs(p - this.p) < 1.5 && this.y < y + 1.9 && this.y > y + .8) { this.no[id] = t + 6; this.ev.push(['tete', this.hit(this.y, {}, king ? 6 : 3), id, king]); return; }
  }
}

/** Le robot essaie de piquer plus ou moins tôt, et regarde aussi le rebond d'après. */
const flight = (m, d, end = 1.7) => { const q = m.copy(), a = q.t, S = q.score; while (q.t < a + end) { if (d !== null && !q.dive && q.t >= a + d) q.dive = true; q.step(1 / 40); if (q.ev.length) { const e = q.ev[0][0]; if (e === 'dos' || e === 'or' || e === 'tete' || e === 'cornes' || e === 'sol' || e === 'plouf' || e === 'barriere') { q.gain = q.score - S; return q; } q.ev.length = 0; } } q.gain = 0; return q; };
const TRY = [null, .5, .4, .3, .22, .14, .06, 0];
const pilot = (m, level, r) => { let when = 1e9, seen = -1, next = 0; return () => {
  if (m.t < next) return; if (!m.air) { when = 1e9; seen = -1; next = m.t + .06; if (m.flat > 0) return; const q = m.copy(); q.jump(q.wet ? 16 : SAUT); q.ev.length = 0; const e = flight(q, null), good = e.gain > 0 || flight(q, .3).gain > 0; if (good && r() < .4 + level * .6 || r() < .08) { m.press(); next = m.t + .05; } return; }
  if (m.t >= when) { if (!m.dive) m.press(); when = 1e9; return; } if (seen === m.n * 10 + (m.vy < 0 ? 1 : 0) || m.dive) return; seen = m.n * 10 + (m.vy < 0 ? 1 : 0); let best = -1, pick = null;
  for (const d of TRY) { const e = flight(m, d); let v = e.ev[0]?.[0] === 'cornes' ? -.5 : e.gain; if (v > 0 && level > .3) { e.ev.length = 0; v += .6 * Math.max(flight(e, null).gain, flight(e, .3).gain, flight(e, .12).gain); } if (v > best + .01) { best = v; pick = d; } } when = pick === null ? 1e9 : m.t + Math.max(0, pick + (r() - .4) * (1 - level) * .5); if (r() < (1 - level) * .5) when = m.t + r() * .5;
}; };

/** Un mouton, dessiné à partir de ses pattes. k : écrasement. */
function sheep(c, x, y, u, s, t, k = 1, swim) {
  const big = s.k === 'gros' ? 1.85 : 1, ram = s.k === 'belier', gold = s.k === undefined, wool = gold ? COL[3] : ram ? '#59606D' : '#FFFFFF', low = gold ? '#C08E1D' : ram ? '#444A55' : '#CDD2DA', dark = '#2B2F37', U = u * big; c.save(); c.translate(x, y); c.scale(1 + (1 - k) * .3, k);
  if (s.k === 'saut') { c.strokeStyle = COL[7]; c.lineWidth = U * .16; c.lineCap = c.lineJoin = 'round'; for (const q of [-.6, .6]) { c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo((q + (i % 2 ? .17 : -.17)) * U, -i * .13 * U); c.stroke(); } } else if (!swim) { c.strokeStyle = dark; c.lineWidth = U * .2; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const q = -.68 + i * .42, a = Math.sin(t * 15 + i * 2.1 + s.f) * .2; c.beginPath(); c.moveTo(q * U, -.5 * U); c.lineTo((q + a) * U, -.08 * U); c.stroke(); } }
  const n = s.e ?? 1; for (let j = 0; j < n; j++) {
    const Y = -(1.12 + j * 1.45) * U, w = Math.sin(t * 7 + s.f + j * 2) * .05 * j * U; if (s.k === 'vole') { c.fillStyle = COL[5]; const f = Math.sin(t * 13 + s.f); for (const q of [-1, 1]) { c.beginPath(); c.ellipse(-.2 * U + q * .3 * U, Y - .5 * U + f * .1 * U, .3 * U, .95 * U, q * (1 + f * .35), 0, 7); c.fill(); } }
    c.fillStyle = low; c.beginPath(); c.roundRect(w - 1.15 * U, Y - .5 * U, 2.1 * U, 1.22 * U, .6 * U); c.fill(); c.fillStyle = wool; c.beginPath(); for (const [a, b, q] of [[-.8, -.05, .42], [-.45, -.38, .42], [0, -.42, .44], [.45, -.34, .42], [.68, .04, .36], [-.1, .1, .56], [-.5, .14, .44], [.35, .14, .44]]) { c.moveTo(w + (a + q) * U, Y + b * U); c.arc(w + a * U, Y + b * U, q * U, 0, 7); } c.fill();
    const hx = w + 1.08 * U, hy = Y - .12 * U; c.fillStyle = ram ? '#23262D' : dark; c.beginPath(); c.roundRect(hx - .34 * U, hy - .4 * U, .8 * U, .78 * U, .3 * U); c.fill(); if (!ram) { c.beginPath(); c.ellipse(hx - .4 * U, hy - .16 * U, .27 * U, .13 * U, -.5 + Math.sin(t * 9 + s.f) * .2, 0, 7); c.fill(); } eyes(c, hx + .16 * U, hy - .08 * U, .17 * U, .7, 0);
    if (ram) { c.fillStyle = COL[1]; for (const q of [-.75, -.2, .35]) { c.beginPath(); c.moveTo((q - .26) * U, Y - .66 * U); c.lineTo(q * U, Y - 1.3 * U); c.lineTo((q + .26) * U, Y - .66 * U); c.fill(); } c.strokeStyle = COL[1]; c.lineWidth = .2 * U; c.beginPath(); c.arc(hx - .3 * U, hy - .22 * U, .34 * U, -.6, 3.6); c.stroke(); }
  }
  c.restore();
}

class Champ {
  constructor(g) { this.g = g; this.K = new Pre(g.seed); this.me = new Bond(this.K, place(g)); this.gh = new Ghosts(g); this.bits = []; this.sq = new Map(); this.cp = 0; const t = g.t(); if (t > 1 && g.plays && !g.demo) { const m = this.me; m.t = t; m.p = pack(t) + m.off; m.score = g.scores?.[g.id] || 0; m.air = true; m.y = 7; } }
  down(p) { if (this.f !== undefined) return; this.f = p.id; this.tap(); } up(p) { if (!p || this.f === p.id) { this.f = undefined; this.me.dive = false; } } cancel() { this.up(); } key(e) { if (e.key === ' ') this.tap(); }
  tap() { if (!this.g.live()) return; this.used = true; this.me.press(); this.g.buzz('tick'); }
  on(f, d) { if (this.gh.on(f, d) || !d) return; const g = this.g, m = this.me; if (d.or !== undefined) { this.K.gone.add(this.K.or[d.or]); g.fx.text(g.W / 2, g.area.y + 54, `${g.name(f)} a le mouton d'or`, { size: 20, color: g.color(f), dur: 1.4 }); } if (d.b && g.live() && m.t > m.imm) { m.recv(); const p = this.at(m.p, m.y + 1); g.sfx('hit', { vol: .8 }); g.buzz('heavy'); g.fx.shake(9); g.fx.burst(p.x, p.y, SLOT[f], 12, 260, 9); g.fx.text(p.x, p.y - 40, `Aplati par ${g.name(f)}`, { size: 21, color: g.color(f), dur: 1.3 }); } }
  /** Le joueur en tête porte la couronne. */
  king() { const g = this.g; let id = null, v = 0; for (const i of g.ids) if ((g.scores?.[i] ?? 0) > v) { v = g.scores[i]; id = i; } return id; }
  at(p, y) { return { x: this.ox + (p - this.cp) * this.u, y: this.oy - y * this.u }; }
  poof(p, y, n, col, v = 1) { for (let i = 0; i < n && this.bits.length < 80; i++) this.bits.push({ p, y, col, vx: (Math.random() - .5) * 8 * v - 2, vy: 2 + Math.random() * 7 * v, t: 0, s: .14 + Math.random() * .18 }); }
  events() {
    const g = this.g, m = this.me; for (const e of m.ev) {
      const p = this.at(m.p, m.y), k = e[0]; if (k === 'dos') { this.sq.set(e[3], m.t); g.note(Math.min(15, 2 + e[4] * 2), { vol: .7 }); g.sfx('pop', { vol: .3, rate: e[2] ? 1.4 : 1 }); if (Math.random() < .3) g.sfx('mouton', { vol: .28, rate: .9 + Math.random() * .4 }); g.buzz(e[2] ? 'click' : 'tick'); this.poof(m.p, m.y, e[2] ? 9 : 5, e[3].k === 'gros' ? 8 : 0); g.fx.text(p.x + 34, p.y - 62, '+' + e[1], { size: 19 + Math.min(12, e[4] * 2), color: COL[SLOT[g.id]] }); if (e[2]) g.fx.ring(p.x, p.y, 44, SLOT[g.id]); if (e[4] && e[4] % 10 === 0) { g.fx.text(p.x, p.y - 90, `${e[4]} d'affilée`, { size: 27, dur: 1.4 }); g.sfx('win', { vol: .4 }); } }
      else if (k === 'or') { g.cast({ or: e[3] }); g.sfx('win', { vol: .7 }); g.buzz('twice'); g.fx.shake(6); g.fx.burst(p.x, p.y, 3, 24, 360, 11); g.fx.text(p.x, p.y - 60, '+' + e[1], { size: 40, color: COL[3] }); }
      else if (k === 'tete') { g.to(e[2], { b: 1 }); g.sfx('boom', { vol: .5 }); g.buzz('heavy'); g.fx.shake(6); g.fx.burst(p.x, p.y, SLOT[e[2]], 16, 300, 10); g.fx.text(p.x, p.y - 54, '+' + e[1], { size: 34, color: g.color(e[2]) }); }
      else if (k === 'saute') { g.sfx('swish', { vol: .4 }); this.poof(m.p, m.y, 5, -1); } else if (k === 'sort') { g.sfx('splash', { vol: .4, rate: 1.4 }); this.poof(m.p, 0, 8, 5); } else if (k === 'plouf') { g.sfx('splash', { vol: .8 }); g.buzz('heavy'); this.poof(m.p, 0, 16, 5, 1.3); } else if (k === 'sol') { g.sfx('place', { vol: .4 }); this.poof(m.p, m.y, 6, -1); }
      else if (k === 'cornes') { this.sq.set(e[1], m.t); g.sfx('hit'); g.sfx('mouton', { vol: .6, rate: .6 }); g.buzz('fall'); g.fx.shake(12); g.fx.burst(p.x, p.y, 1, 14, 280, 9); } else if (k === 'barriere') { g.sfx('crash', { vol: .6 }); g.buzz('heavy'); g.fx.shake(9); this.poof(m.p + .8, 1.6, 10, 1); } else if (k === 'fini' && e[1] >= CAP) { g.sfx('lose', { vol: .3 }); }
    } m.ev.length = 0;
  }
  enter(t) {
    const g = this.g, m = this.me, A = g.area, say = (s, y, col) => g.fx.text(g.W / 2, y, s, { size: 25, dur: 1.6, rise: 16, color: col }), k = Math.floor(Math.max(0, pack(t) + 3) / HERD), z = Math.floor(m.x / SOL); if (k !== this.k_) { this.k_ = k; say(HERDS[this.K.herd(k * HERD + 1)], A.y + 92); if (k) g.sfx('pass', { vol: .35 }); }
    if (z !== this.z_) { this.z_ = z; const s = LANDS[this.K.zone(z * SOL + 1).z]; if (s) say(s, A.y + 126, T.sub); } if (t > SECS - FIN && !this.fin_) { this.fin_ = true; say('Points doublés', A.y + 160, COL[1]); g.sfx('warn', { vol: .6 }); } const o = this.K.gold(t); if (o && this.or_ !== o) { this.or_ = o; say('Un mouton d\'or arrive', A.y + 160, COL[3]); g.sfx('mouton', { rate: 1.5, vol: .6 }); }
  }
  draw(c, dt, t) {
    const g = this.g, m = this.me; if (t > 0 && g.live() && g.plays) { const king = this.king(); m.foes = []; this.gh.each((id, a) => { if (!a[4]) m.foes.push([id, a[1], a[2], id === king]); }); if (this.pilot) this.rob ??= pilot(m, .8, g.rng); this.rob?.(); m.to_(t); this.events(); this.enter(t); g.score(m.score); this.gh.tell([t, m.p, m.y, m.n, m.flat > 0 || m.t < m.imm ? 1 : 0]); }
    const W = g.demo ? 100 : g.W, H = g.demo ? 100 : g.H, X0 = g.demo ? 0 : g.area.x, tt = Math.max(0, g.demo ? m.t : t); this.u = g.demo ? 8 : W > H ? Math.min((W - X0) / 27, H / 19.5) : W / 21; this.ox = X0 + (W - X0) * (g.demo ? .36 : .3); this.oy = H * (W > H ? .84 : .75); let f = m.p; if (!g.plays) { f = pack(tt); } this.cp += (f - this.cp) * (Math.abs(f - this.cp) > 20 ? 1 : Math.min(1, dt * 7)); if (g.demo) this.cp = f;
    this.world(c, W, H, tt, dt); if (!this.used && g.plays && !g.demo && t > .2 && t < 8) text(c, m.air ? 'Appuie en l\'air pour piquer' : 'Touche pour sauter', g.W / 2, g.area.y + g.area.h - 26, 17, T.ink, { w: 700, max: g.W - 30 });
  }
  world(c, W, H, t, dt) {
    const K = this.K, g = this.g, u = this.u, F = herd(t), x0 = this.cp + F - this.ox / u - 2, x1 = x0 + W / u + 5, sx = x => this.ox + (x - F - this.cp) * u, sy = y => this.oy - y * u; c.save(); if (g.demo) { c.beginPath(); c.rect(0, 0, 100, 100); c.clip(); }
    c.fillStyle = T.cell; for (let i = Math.floor(x0 * .3 / 11) - 1; i < x0 * .3 / 11 + W / u / 11 + 2; i++) { const h = (((i * 7919) % 7) + 7) % 7, X = (i * 11 + h - x0 * .3) * u, s = (4.4 + h * .5) * u; c.beginPath(); c.roundRect(X, this.oy - s * .72, s * 1.2, s, s * .12); c.fill(); if (h % 2) { c.beginPath(); c.moveTo(X - s * .1, this.oy - s * .66); c.lineTo(X + s * .6, this.oy - s * 1.14); c.lineTo(X + s * 1.3, this.oy - s * .66); c.fill(); } }
    const st = .8, paint = (off, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(-9, H + 40); for (let x = Math.floor(x0 / st) * st; x < x1 + st; x += st) c.lineTo(sx(x), sy(K.sol(x)) + off * u); c.lineTo(W + 9, H + 40); c.fill(); }; paint(0, HERBE); paint(.55, T.dark ? '#7FA327' : '#9CC23F');
    for (let i = Math.floor(x0 / 5); i * 5 < x1; i++) { const x = i * 5 + (((i * 31) % 7) + 7) % 7 * .5; if (K.eau(x)) continue; c.fillStyle = T.dark ? '#94BC34' : '#7FA428'; const X = sx(x), Y = sy(K.sol(x)) + (1.3 + (((i * 17) % 5) + 5) % 5 * .9) * u; c.beginPath(); c.roundRect(X, Y, 1.1 * u, .34 * u, .17 * u); c.fill(); }
    const soils = []; for (let k = Math.floor(Math.max(0, x0) / SOL); k * SOL < x1; k++) soils.push(K.zone(k * SOL)); for (const z of soils) for (const e of z.l) if (e.a !== undefined && e.b > x0 && e.a < x1) { const a = sx(e.a), b = sx(e.b); c.fillStyle = COL[5]; c.beginPath(); c.moveTo(a - .3 * u, sy(0)); for (let i = 0; i <= 24; i++) c.lineTo(lerp(a, b, i / 24), sy(-.5 + Math.sin(t * 4 + i * 1.3) * .1)); c.lineTo(b + .3 * u, sy(0)); c.lineTo(b - .8 * u, sy(-3.2)); c.lineTo(a + .8 * u, sy(-3.2)); c.fill(); c.fillStyle = '#fff'; c.globalAlpha = .45; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(lerp(a, b, .14 + i * .22), sy(-1.2 - (i % 2) * .8), 1.6 * u, .16 * u, .08 * u); c.fill(); } c.globalAlpha = 1; }
    for (const z of soils) for (const e of z.l) if (e.x > x0 - 2 && e.x < x1 + 2) { const X = sx(e.x), h = e.h * u, w = .34 * u; for (let i = 0; i < 2; i++) { const Y = sy(0) - h + (.12 + i * .8) * u; c.fillStyle = '#fff'; c.fillRect(X - .9 * u, Y, 1.8 * u, .42 * u); c.fillStyle = COL[1]; for (const q of [-.9, -.1]) c.fillRect(X + q * u, Y, .45 * u, .42 * u); } c.fillStyle = '#4B3B2E'; for (const q of [-1, 1]) { c.beginPath(); c.roundRect(X + q * .95 * u - w / 2, sy(0) - h - .15 * u, w, h + .2 * u, w * .4); c.fill(); } }
    if (K.zone(this.cp + F).z === 'vent') { c.strokeStyle = T.sub; c.globalAlpha = .45; c.lineCap = 'round'; c.lineWidth = Math.max(1.5, u * .12); for (let i = 0; i < 9; i++) { const q = (i * .37 + t * (1.1 + i % 3 * .3)) % 1, X = W * (q * 1.3 - .2), Y = this.oy - (3 + (i * 5 % 11)) * u; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + (1.6 + i % 3) * u, Y); c.stroke(); } c.globalAlpha = 1; }
    const from = K.near(this.cp - 6, Math.min(this.me.i, this.from ?? 0)); this.from = from; const shadow = (p, y, w) => { const x = p + F; if (K.eau(x)) return; c.globalAlpha = .2; c.fillStyle = '#16181D'; c.beginPath(); c.ellipse(sx(x), sy(K.sol(x)) + .12 * u, w * u * clamp(1 - (y - K.sol(x)) * .07, .3, 1), .16 * u, 0, 0, 7); c.fill(); c.globalAlpha = 1; };
    const one = s => { const e = K.spot(s, t); if (e.x < x0 - 3 || e.x > x1 + 3) return; const a = this.sq.get(s), k = a === undefined ? 1 : 1 - .42 * Math.max(0, 1 - (this.me.t - a) * 5) ; shadow(e.p, e.y, s.w); sheep(c, sx(e.x), sy(e.y), u, s, t, k, K.eau(e.x)); if (s.k === undefined) for (let i = 0; i < 3; i++) star(c, sx(e.x - 1.6 - i * .9), sy(e.y + 1 + Math.sin(t * 9 + i * 2) * .5), u * (.42 - i * .1), COL[3], t * 3 + i); };
    for (let i = from; i < K.s.length && K.s[i].p < this.cp + W / u + 4; i++) one(K.s[i]); const or = K.gold(t); if (or) one(or);
    const king = this.king(), guy = (p, y, id, al, m) => { const s = 1.9 * u, X = sx(p + F), Y = sy(y), v = m ? m.vy : 0, flat = m ? m.flat > 0 : 0, k = flat ? .4 : m?.dive ? 1.18 : clamp(1 + v * .008, .86, 1.16); shadow(p, y, .9); c.save(); c.globalAlpha = al; c.translate(X, Y); c.scale(1 / Math.sqrt(k), k); if (m?.ko) { c.translate(0, -s / 2); c.rotate(this.me.t * 11); c.translate(0, s / 2); } block(c, -s / 2, -s, s, SLOT[id]); eyes(c, s * .14, -s * .62, s * .16, .7, v < -4 ? .8 : v > 4 ? -.6 : 0, flat); if (id === king && !g.demo) { c.fillStyle = COL[3]; c.strokeStyle = '#8A6410'; c.lineWidth = s * .05; c.beginPath(); for (const [a, b] of [[-.36, 0], [-.42, -.42], [-.18, -.2], [0, -.5], [.18, -.2], [.42, -.42], [.36, 0]]) c.lineTo(a * s, -s * .98 + b * s); c.closePath(); c.fill(); c.stroke(); } c.restore(); return [X, Y - s * k]; };
    const far = []; if (!g.demo) this.gh.each((id, a) => { const X = sx(a[1] + F); if (X < 6 || X > W - 6) { far.push([id, X < 6]); return; } const [x, y] = guy(a[1], a[2], id, a[4] ? .5 : .85); if (Math.abs(x - this.mx) > 1.7 * u || Math.abs(y - this.my) > 2.6 * u) text(c, g.name(id), x, y - (id === king ? 26 : 11), 12, g.color(id), { w: 700 }); }); far.forEach(([id, l], i) => { const y = H * .4 + i * 26, x = l ? this.g.area.x + 14 : W - 14; block(c, x - 9, y - 9, 18, SLOT[id]); });
    this.bits = this.bits.filter(b => { b.t += dt; b.vy -= 20 * dt; b.p += b.vx * dt; b.y += b.vy * dt; if (b.t > .55) return false; c.globalAlpha = 1 - b.t / .55; dot(c, sx(b.p + F), sy(b.y), b.s * u, b.col === -1 ? HERBE : b.col ? COL[b.col] : '#FFFFFF'); return true; }); c.globalAlpha = 1;
    if (g.plays) { const m = this.me; if (m.dive) { c.globalAlpha = .4; c.strokeStyle = COL[SLOT[g.id]]; c.lineCap = 'round'; c.lineWidth = u * .18; for (const q of [-.6, 0, .6]) { c.beginPath(); c.moveTo(sx(m.p + F) + q * u, sy(m.y + 2.4)); c.lineTo(sx(m.p + F) + q * u, sy(m.y + 3.6 + Math.abs(q))); c.stroke(); } c.globalAlpha = 1; } const [x, y] = guy(m.p, m.y, g.id, 1, m); this.mx = x; this.my = y; if (m.n > 1 && !g.demo) { const X = x - 1.9 * u, Y = y + .9 * u; c.fillStyle = T.panel; c.globalAlpha = .9; c.beginPath(); c.roundRect(X - 19, Y - 14, 38, 27, 13); c.fill(); c.globalAlpha = 1; text(c, '×' + Math.min(CAP, m.n), X, Y, 18, T.ink, { w: 800 }); } } c.restore();
  }
}
export const sautemouton = {
  id: 'sautemouton', name: 'Saute-mouton', secs: SECS, trio: true, arena: true, cat: 'courses', rule: 'Rebondis de dos en dos sans toucher terre. Les têtes des autres comptent aussi.',
  how: 'Touche pour sauter, puis appuie en l\'air pour piquer sur le bon mouton. Chaque dos sans toucher terre vaut un point de plus que le précédent, jusqu\'à cinq, et le milieu du dos un de plus. Retomber sur un autre joueur l\'aplatit et rapporte trois points de plus, six s\'il porte la couronne. Le mouton d\'or en ajoute dix au premier qui l\'attrape. Les béliers à pointes rouges te renvoient. À la fin, tout compte double.',
  art: O(6.4, 15.5, 4.1, 'G') + O(11, 14, 4.6, 'G') + O(15.4, 15.5, 4.1, 'G') + Q(16.6, 11.6, 5.6, 'K', 2) + L('M7 19.500V22M14 19.500V22', 'K', 2) + Q(4.6, 1.5, 7, 'R', 1.6),
  client: g => new Champ(g),
  bot(b) {
    const m = new Bond(new Pre(b.seed), place(b)), p = pilot(m, b.level, b.rng), at = {}; let said = 0; return {
      on(f, d) { if (Array.isArray(d)) at[f] = d; else if (d?.or !== undefined) m.K.gone.add(m.K.or[d.or]); else if (d?.b && m.t > m.imm) m.recv(); },
      tick(t) { if (t <= 0 || !b.live()) return; m.foes = b.foes().filter(i => at[i] && !at[i][4]).map(i => [i, at[i][1], at[i][2], false]); while (m.t < t) { p(); m.step(DT * 2); } for (const e of m.ev.splice(0)) if (e[0] === 'or') b.cast({ or: e[3] }); else if (e[0] === 'tete') b.to(e[2], { b: 1 }); b.score(m.score); if (t - said > .09) { said = t; b.cast([t, m.p, m.y, m.n, m.flat > 0 || m.t < m.imm ? 1 : 0].map(v => Math.round(v * 100) / 100)); } },
    };
  },
};
sautemouton.demo = (() => { let v = null, was = 1e9; return [7, (c, t) => { if (t < was) { v = new Champ({ id: 1, ids: [1], others: [], outs: [], scores: {}, seed: 21, plays: true, demo: true, area: { x: 0, y: 0, w: 100, h: 100 }, t: () => t, live: () => true, name: () => '', color: i => COL[SLOT[i]] }); const m = v.me; v.rob = pilot(m, 1, rng(3)); while (m.t < 6) { v.rob(); m.step(DT); } } was = t; const m = v.me; while (m.t < 6 + t) { v.rob(); m.step(DT); } m.ev.forEach(e => { if (e[0] === 'dos') v.sq.set(e[3], m.t); }); m.ev.length = 0; v.draw(c, .033, 0); }]; })();
export { Bond, Pre, pilot };
