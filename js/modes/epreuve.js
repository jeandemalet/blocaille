// Une épreuve : comme dans core/trial.js, chacun court sur le même parcours et le dernier debout gagne.
// En plus, on ramasse : un cœur rend une vie, une bulle encaisse un choc, cinq étoiles jouent un mauvais tour à celui qui mène.
import { T, COL, SLOT, heart, text } from '../core/theme.js';
import { rng, mix, clamp, lerp } from '../core/util.js';
import { Trial, Run, LIVES, DT } from '../core/trial.js';
import { dot } from '../core/kit.js';
import { aide } from './aide.js';

export const NEED = 5;
/** Étoile à cinq branches. */
export const star = (c, x, y, r, col = COL[3], a = 0, edge) => { c.beginPath(); for (let i = 0; i < 10; i++) { const k = i * Math.PI / 5 - Math.PI / 2 + a, q = i % 2 ? r * .52 : r; c.lineTo(x + Math.cos(k) * q, y + Math.sin(k) * q); } c.closePath(); c.lineJoin = 'round'; if (edge) { c.strokeStyle = edge; c.lineWidth = r * .32; c.stroke(); } c.fillStyle = col; c.fill(); };
/** Un cadeau posé sur le parcours, dans une case de rayon r. */
export const gift = (c, k, x, y, r, t = 0) => { y += Math.sin(t * 4 + x) * r * .12; if (k === 'star') star(c, x, y, r, COL[3], Math.sin(t * 3 + x) * .2, '#8A6410'); else if (k === 'coeur') { c.fillStyle = T.panel; c.beginPath(); c.arc(x, y, r * 1.25, 0, 7); c.fill(); c.fillStyle = COL[1]; heart(c, x, y, r * .74); } else if (k === 'bulle') bubble(c, x, y, r * 1.1); };
export const bubble = (c, x, y, r) => { const a = c.globalAlpha; c.globalAlpha = a * .28; dot(c, x, y, r, COL[5]); c.globalAlpha = a; c.strokeStyle = COL[5]; c.lineWidth = r * .16; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = r * .15; c.beginPath(); c.arc(x, y, r * .68, 3.5, 4.5); c.stroke(); };

/** Une partie simulée, avec ses cadeaux. o : le hasard des cadeaux, à part de celui du parcours. */
export class Epreuve extends Run {
  constructor(seed, salt) { super(seed, salt); this.o = rng(mix(seed, salt + 40)); this.stars = 0; this.bulle = false; this.had = new Set(); this.bond = this.surge = 0; }
  die() { if (this.t < this.safe) return false; if (this.bulle) { this.bulle = false; this.safe = this.t + 1.5; this.ev.push(['bulle']); return false; } return this.dead = true; }
  take(e) { if (this.had.has(e)) return; this.had.add(e); if (e.k === 'star') { this.stars++; const n = this.stars % NEED; this.ev.push(['star', n || NEED, e]); if (!n) this.ev.push(['envoi']); } else if (e.k === 'coeur') this.ev.push(['coeur', 0, e]); else { this.bulle = true; this.ev.push(['prise', 0, e]); } }
  /** Le mauvais tour reçu : ici, l'ombre bondit de BOND, puis revient peu à peu. */
  recv() { this.surge = Math.min(this.surge + (this.BOND ?? 0), (this.BOND ?? 0) * 1.6); }
  ombre(dt) { this.surge = Math.max(0, this.surge - dt * (this.BOND ?? 0) / 12); this.bond += (this.surge - this.bond) * Math.min(1, dt * 2.6); }
  /** Un cadeau au plus par place : beaucoup d'étoiles, parfois une bulle, rarement un cœur. */
  lot(p = .3) { const a = this.o(), b = this.o(); return a > p ? null : { k: b < .82 ? 'star' : b < .93 ? 'bulle' : 'coeur' }; }
  state() { return [...this.etat(), this.score]; }
}
/** Celui qui mène parmi les autres. */
const leader = (l, score) => l.length ? l.reduce((a, b) => score(b) > score(a) ? b : a) : null;
/** Le robot joue comme il faut, sauf quand il a la tête ailleurs : de plus en plus souvent. */
const robot = (b, s, calm) => {
  let said = -1, off = 0, next = 3 + b.rng() * 6 * calm, n = LIVES; const at = {}; s.wob = b.rng(); return {
    on(f, d) { if (Array.isArray(d)) at[f] = d.at(-2); else if (d?.a) s.recv(); }, tick(t) {
      while (s.t < t && !s.dead) { if (s.t > next) { off = s.t + .2 + b.rng() * .6; next = s.t + calm * lerp(4, 21, b.level) * (.35 + b.rng() * 1.3) / (1 + s.t / 26); } if (s.t > off) s.auto(); else s.drift?.(); s.step(DT * 2); if (s.dead && --n > 0) s.back(); }
      for (const e of s.ev.splice(0)) if (e[0] === 'coeur') n = Math.min(LIVES, n + 1); else if (e[0] === 'envoi') { const id = leader(b.foes(), i => at[i] ?? 0); if (id !== null) b.to(id, { a: 1 }); }
      b.score(Math.floor(s.score)); if (s.dead) return b.out(); if (t - said > .09) { said = t; b.cast([+s.t.toFixed(2), ...s.state().map(v => +v.toFixed(2)), s.t < s.safe ? 1 : 0]); }
    },
  };
};
/** geste : le mouvement à faire, écrit en bas tant qu'on n'a pas touché l'écran. */
export const epreuve = (m, Sim, View) => ({ secs: 90, last: true, cat: 'courses', ...m, client: g => { const v = new View(g, new Sim(g.seed, g.ids.length)), d = v.down; v.down = function (p) { this.gestu = true; return d.call(this, p); }; return v; }, bot: b => robot(b, new Sim(b.seed, b.ids.length), m.calm ?? 1) });

/** La vue : celle de core/trial.js, plus les cadeaux, les étoiles amassées et les mauvais tours. TOUR : ce que reçoit la victime. */
export class Vue extends Trial {
  /** Tombé, ou arrivé en cours de manche : la vue suit celui qui mène. Chaque jeu dit dans suit(son état, son score) ce que cela déplace. */
  draw(c, dt, t) { const g = this.g; if (!this.demo && this.suit && (this.s.dead || !g.plays) && t > 0) { let a = null; this.gh.each((id, q) => { if (!a || q.at(-2) > a.at(-2)) a = q; }); if (a) this.suit(a.slice(1), Math.floor(a.at(-2))); } super.draw(c, dt, t); }
  on(f, d) { if (this.gh.on(f, d) || !d?.a) return; const g = this.g; if (!g.live()) return; this.s.recv(); g.sfx('warn', { vol: .7 }); g.buzz('twice'); g.fx.shake(6); const p = g.foeAt(f), q = { x: this.F.x + this.F.w / 2, y: this.F.y + 84 }; g.fx.fly(p.x, p.y, q.x, q.y, SLOT[f], 5, 18); g.fx.text(q.x, q.y + 26, this.TOUR ?? 'L\'ombre bondit', { size: 24, dur: 1.5, rise: 14, color: g.color(f) }); }
  ev(e) {
    if (!Array.isArray(e)) return super.ev(e); const g = this.g, s = this.s, [k, n] = e, p = this.spot(s.state(), s.t);
    if (k === 'star') { g.note(4 + n * 2, { vol: .7 }); g.buzz('click'); g.fx.burst(p.x, p.y, 3, 7, 190, 8); this.shine = s.t; }
    else if (k === 'envoi') { const l = g.foes(), id = l.includes(g.lock) ? g.lock : leader(l, i => g.scores[i] ?? 0); if (id !== null) { g.to(id, { a: 1 }); const q = g.foeAt(id); g.fx.fly(p.x, p.y, q.x, q.y, 3, 6, 20); g.fx.text(p.x, p.y - 30, `Pour ${g.name(id)}`, { size: 20, color: g.color(id) }); g.sfx('zap', { vol: .6 }); g.buzz('heavy'); } }
    else if (k === 'coeur') { if (g.lives.n < g.lives.max) g.lives.n++; g.sfx('win', { vol: .5 }); g.buzz('heavy'); g.fx.burst(p.x, p.y, 1, 16, 280, 10); g.fx.text(p.x, p.y - 30, 'Une vie', { size: 26, color: COL[1] }); }
    else if (k === 'prise') { g.sfx('pop', { rate: 1.3 }); g.buzz('click'); g.fx.ring(p.x, p.y, 60, 5); }
    else if (k === 'bulle') { this.runs = -1; g.sfx('pop', { rate: .7 }); g.sfx('hit', { vol: .4 }); g.buzz('fall'); g.fx.shake(9); g.fx.burst(p.x, p.y, 5, 18, 320, 9); g.fx.ring(p.x, p.y, 90, 5); } else this.fait?.(e, p);
  }
  /** Mes étoiles : à côté des vies, ou dans le coin du terrain en largeur. */
  after(c, t) { const g = this.g, s = this.s; if (!g.plays || s.dead) return; if (g.mode?.geste && !this.gestu && t > .2 && t < 6) aide(c, g.mode.geste, this.F.x + this.F.w / 2, this.F.y + this.F.h - 46); if (!s.stars) return; const n = s.stars % NEED, z = 8, x = g.bar ? this.F.x + this.F.w - 18 : g.W - 26, y = g.bar ? this.F.y + 20 : g.area.y - 20, w = NEED * 21 + 10; if (g.bar) { c.globalAlpha = .82; c.fillStyle = T.panel; c.beginPath(); c.roundRect(x - w + 16, y - 14, w, 28, 14); c.fill(); c.globalAlpha = 1; } for (let i = 0; i < NEED; i++) { const on = i < n, k = on && i === n - 1 ? 1 + .5 * clamp(1 - (s.t - (this.shine ?? -9)) * 4, 0, 1) : 1; star(c, x - (NEED - 1 - i) * 21, y, z * k, on ? COL[3] : T.line); } }
  /** La bulle autour d'un joueur. */
  halo(c, x, y, r) { if (this.s.bulle) bubble(c, x, y, r); }
  /** Annonce d'un nouveau passage du parcours. */
  say(k, s) { if (k === this.said_ || this.demo) return; const first = this.said_ === undefined; this.said_ = k; if (this.F) this.g.fx.text(this.F.x + this.F.w / 2, this.F.y + (this.F.y - this.g.area.y > 58 ? -26 : first ? 40 : 62), s, { size: 24, dur: 1.5, rise: 14 }); if (!first) this.g.sfx('pass', { vol: .35 }); }
}
/** Une pioche qui fait passer chaque sorte avant d'en reprendre une. */
export const pioche = (r, l) => { let b = [], was; return () => { if (!b.length) { b = r.shuffle([...l]); if (b.at(-1) === was) b.reverse(); } return was = b.pop(); }; };
export { text };
