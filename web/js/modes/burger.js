// La commande : on voit le burger deux secondes, puis il faut le refaire de mémoire. Et des chaussettes tombent dans l'assiette.
import { stand, Stand, Play, booth, rng, mix, clamp, lerp, T, COL, text, box, dot, rrect } from '../core/stand.js';
import { ease } from '../core/util.js';
import { p as P, l as L } from '../core/art.js';

const KINDS = 8, BUN = '#DE9A4B', PLATE = 107, WIDE = 50, H = [6.4, 3, 4.6, 4.2, 3, 4.4, 3.4, 4.2], PALE = '#F7F8FA', GREEN = '#8DB52B';
/** La commande k, la même pour tous : de trois à sept étages. */
const order = (seed, k) => { const r = rng(mix(seed, 9900 + k)), n = Math.min(7, 3 + (k + 1 >> 1)), kinds = k < 2 ? 5 : k < 4 ? 6 : KINDS, l = []; while (l.length < n) { const v = r.int(kinds); if (v !== l.at(-1)) l.push(v); } return l; };
const round = (c, x, y, w, h, r, col) => { c.fillStyle = col; rrect(c, x, y, w, h, r); c.fill(); };
/** Un étage, posé sur sa base y, centré en x. s : l'échelle. */
const layer = (c, k, x, y, s = 1, sy = s) => {
  c.save(); c.translate(x, y); c.scale(s, sy); const h = H[k], w = WIDE; if (k === 0) { round(c, -w / 2, -h, w, h, 3, '#7A4A32'); round(c, -w / 2 + 3, -h + 1, w - 6, 1.5, .8, '#96603F'); for (const a of [-15, -4, 9]) round(c, a, -2.8, 5, 1.2, .6, '#633A27'); }
  else if (k === 1) { c.fillStyle = '#E4AF33'; c.beginPath(); c.moveTo(-w / 2 - 1, -h); c.lineTo(w / 2 + 1, -h); c.lineTo(w / 2 + 1, -h + 1.8); c.lineTo(17, -h + 1.8); c.lineTo(11, 1.6); c.lineTo(5, -h + 1.8); c.lineTo(-7, -h + 1.8); c.lineTo(-14, 2.4); c.lineTo(-21, -h + 1.8); c.lineTo(-w / 2 - 1, -h + 1.8); c.fill(); round(c, -w / 2 - 1, -h, w + 2, 1, .5, '#F1CB67'); }
  else if (k === 2) { c.fillStyle = GREEN; c.beginPath(); c.moveTo(-w / 2 - 2, -h + 1.6); for (let i = 0; i < 9; i++) { const a = -w / 2 - 2 + i * 6; c.quadraticCurveTo(a + 1.5, .9 + (i % 2) * .6, a + 3, -.6); c.quadraticCurveTo(a + 4.5, -2.4, a + 6, -h + 2.2 + (i % 2) * .5); } c.lineTo(w / 2, -h); c.lineTo(-w / 2, -h); c.fill(); round(c, -w / 2, -h, w, 1.2, .6, '#B2D163'); }
  else if (k === 3) { for (const a of [-16, 0, 16]) { round(c, a - 8, -h, 15.6, h, 2, '#C5402D'); round(c, a - 5.6, -h + 1.2, 10.8, 1.3, .6, '#E58B78'); } }
  else if (k === 4) { for (const a of [-14, 2, 15]) { round(c, a - 10, -h, 20, h, 1.5, '#6A5196'); round(c, a - 8.8, -h + .8, 17.600, h - 1.6, .7, '#D9CCE8'); } }
  else if (k === 5) { c.fillStyle = T.dark ? '#E8EAEE' : PALE; c.strokeStyle = T.line; c.lineWidth = .7; rrect(c, -w / 2 + 1, -2.6, w - 2, 2.6, 1.3); c.fill(); c.stroke(); c.fillStyle = '#F0A92C'; c.beginPath(); c.arc(-3, -2.2, 6, Math.PI, 0); c.fill(); c.fillStyle = '#F8CF75'; c.beginPath(); c.arc(-5, -4.6, 1.2, 0, 7); c.fill(); }
  else if (k === 6) { for (const [col, d, lw] of [['#A83A2B', 0, h], ['#EFA08E', -.2, 1.1]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 24; i++) c.lineTo(-w / 2 + i * w / 24, -h / 2 + d + Math.sin(i * .8) * .9); c.stroke(); } }
  else { for (const a of [-15, 1, 16]) { round(c, a - 8.5, -h, 17, h, 2.1, '#A9BE3C'); round(c, a - 6.8, -h + .9, 13.600, h - 1.8, 1.2, '#E6EDB0'); round(c, a - 2.4, -h + 1.1, 4.800, h - 2.2, 1, '#8C5B3E'); } }
  c.restore();
};
const base = (c, x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = BUN; c.beginPath(); c.roundRect(-WIDE / 2, -6.5, WIDE, 6.5, [1.5, 1.5, 5, 5]); c.fill(); round(c, -WIDE / 2 + 1, -6.5, WIDE - 2, 1.4, .7, '#F3CE97'); c.restore(); };
const lid = (c, x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = BUN; c.beginPath(); c.moveTo(-WIDE / 2, 0); c.bezierCurveTo(-WIDE / 2, -17, WIDE / 2, -17, WIDE / 2, 0); c.closePath(); c.fill(); c.fillStyle = '#F3CE97'; for (const [a, b, r] of [[-12, -8, .5], [-3, -10.500, -.3], [7, -10, .4], [15, -6.500, -.5], [1, -6.500, .1]]) { c.save(); c.translate(a, b); c.rotate(r); c.beginPath(); c.ellipse(0, 0, 1.7, .9, 0, 0, 7); c.fill(); c.restore(); } c.restore(); };
/** Un burger entier ou en cours. Rend la hauteur atteinte. */
const burger = (c, l, x, y, s, closed) => { base(c, x, y, s); let h = 6.5; for (const k of l) { layer(c, k, x, y - h * s, s); h += H[k]; } if (closed) lid(c, x, y - h * s, s); return h * s; };
/** La chaussette. */
const sock = (c, x, y, s, a) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = COL[2]; c.beginPath(); c.moveTo(-5, -11); c.lineTo(3, -11); c.lineTo(3, -1); c.quadraticCurveTo(3, 1, 6, 2.500); c.quadraticCurveTo(12, 5, 9.500, 8.500); c.quadraticCurveTo(7, 11, 1, 8.800); c.quadraticCurveTo(-5, 6.500, -5, 1); c.closePath(); c.fill(); c.fillStyle = PALE; c.fillRect(-5, -8, 8, 2); c.fillRect(-5, -4.400, 8, 2); round(c, -5.800, -12.500, 9.600, 3.200, 1.2, COL[1]); c.restore(); };
const pad = i => ({ x: 4 + (i % 4) * 23.4, y: 113.5 + (i >> 2) * 22, w: 21.8, h: 20.4 });

class Kitchen extends Play {
  constructor(seed) { super(seed, 990); this.seed = seed; this.H = 158; this.k = -1; this.done = 0; this.socks = []; this.fly = null; this.next(); }
  next() { this.k++; this.o = order(this.seed, this.k); this.l = []; this.at = []; this.peeks = 0; this.miss = 0; this.t0 = this.t + (this.k ? .35 : 0); this.show = this.t0 + 1.5 + this.o.length * .32; }
  get seen() { return this.t < this.show; }
  tap(i) {
    if (this.fly || this.t < this.t0) return; if (this.socks.length) { this.ev.push(['sfx', 'bad', { vol: .5 }, 'tick']); this.shy = this.t; return; } const n = this.l.length; if (this.o[n] !== i) { this.miss++; this.add(-1, 50, 80); this.wrong = { i, t: this.t }; this.hurt(.8); this.show = Math.max(this.show, this.t + 1.2); return; }
    this.l.push(i); this.at.push(this.t); this.show = Math.min(this.show, this.t + .15); this.ev.push(['note', 2 + n, .6]); if (this.l.length === this.o.length) { const v = this.o.length + (this.peeks || this.miss ? 0 : 2); this.fly = { t: this.t + .32, v }; }
  }
  step(dt) {
    this.t += dt; const f = this.fly; if (f && this.t > f.t && !f.paid) { f.paid = true; this.add(f.v, 50, 58); this.done++; this.ev.push(['sfx', 'done', { vol: .7 }, 'heavy'], ['burst', 7, 50, 70, 14]); if (this.done % 2 === 0) this.ev.push(['send', 1]); } if (f && this.t > f.t + .55) { this.fly = null; this.next(); }
  }
  /** Une chaussette tombe dans l'assiette. */
  recv() { if (this.socks.length > 2) return; const i = this.socks.length; this.socks.push({ x: 50 + [-9, 10, 0][i] + this.r.range(-3, 3), a: this.r.range(-.7, .7), t: this.t }); }
  peep() { if (this.seen || this.fly) return; this.peeks++; this.show = this.t + 1.3; this.ev.push(['sfx', 'swish', { vol: .5 }, 'tick']); }
  down(x, y) {
    for (let i = 0; i < KINDS; i++) { const b = pad(i); if (x > b.x - .8 && x < b.x + b.w + .8 && y > b.y - .8 && y < b.y + b.h + .8) { this.hit = { i, t: this.t }; return this.tap(i); } } if (this.socks.length && y > 48) { this.gone = { ...this.socks.pop(), t: this.t, x0: x }; this.ev.push(['sfx', 'pop', { vol: .8 }, 'click']); return; } if (y < 48) this.peep();
  }
  auto() {
    this.wait ??= this.t + 1.2; if (this.t < this.wait || this.fly) return; const L = this.lv, b = this.rb; if (this.socks.length) { this.down(50, 70); this.wait = this.t + lerp(.8, .3, L); return; } if (this.k !== this.was) { this.was = this.k; this.wait = Math.max(this.t, this.t0) + lerp(2.6, 1.3, L) + this.o.length * lerp(.32, .16, L); return; }
    const n = this.l.length; if (n > 2 && !this.seen && b() < lerp(.2, .02, L)) { this.peep(); this.wait = this.t + 1; return; } this.tap(b() < lerp(.09, .012, L) ? (this.o[n] + 1) % 5 : this.o[n]); this.wait = this.t + lerp(1, .42, L) * (.7 + b() * .6);
  }
  look() { return [this.fly ? 1 : 0, this.socks.length, ...this.l]; }
}
class Diner extends Stand {
  world(c, s, t, dt) {
    // Le bon de commande : il se retourne tout seul
    if (s.seen !== this.sw) { this.sw = s.seen; this.sf = s.t; } const q = clamp((s.t - (this.sf ?? -9)) / .2, 0, 1), face = s.seen ? q > .5 : q < .5, k = Math.abs(1 - 2 * q), sx = Math.max(.03, q >= 1 ? 1 : k), come = ease.back(clamp((s.t - s.t0 + .25) / .3, 0, 1)); c.save(); c.translate(50, 25 - (1 - come) * 54); c.scale(sx, 1); box(c, -36, -20, 72, 40, 4, face ? T.bg : T.cell); c.fillStyle = COL[1]; rrect(c, -9, -22.500, 18, 5, 1.6); c.fill();
    if (face) { const l = s.o, h = l.reduce((a, i) => a + H[i], 6.5) + 13, z = Math.min(.86, 32 / h); burger(c, l, 0, 17.500, z, true); } else { c.strokeStyle = T.sub; c.lineWidth = 2; c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(0, -13, 13, 0); c.quadraticCurveTo(0, 13, -13, 0); c.stroke(); dot(c, 0, 0, 4, T.sub); } c.restore();
    // L'assiette et le burger en cours
    const f = s.fly, u = f ? clamp((s.t - f.t - .12) / .4, 0, 1) : 0, X = 50 + ease.io(u) * 90, bad = s.wrong && s.t - s.wrong.t < .45 ? Math.sin((s.t - s.wrong.t) * 46) * 2.2 * (1 - (s.t - s.wrong.t) / .45) : 0; c.fillStyle = T.cell; c.beginPath(); c.ellipse(X, PLATE + .5, 34, 3.6, 0, 0, 7); c.fill(); c.fillStyle = T.line; c.beginPath(); c.ellipse(X, PLATE - .4, 25, 2, 0, 0, 7); c.fill(); base(c, X + bad, PLATE - .5, 1); let h = 7; s.l.forEach((i, n) => { const e = clamp((s.t - s.at[n]) / .13, 0, 1), sq = clamp((s.t - s.at[n] - .13) / .16, 0, 1); c.save(); c.translate(X + bad * (1 + n * .2), PLATE - h - (1 - e * e) * 26); c.scale(1 + Math.sin(sq * Math.PI) * .07, 1 - Math.sin(sq * Math.PI) * .18); layer(c, i, 0, 0, 1); c.restore(); h += H[i]; });
    if (f) { const e = clamp((s.t - f.t + .16) / .16, 0, 1); if (e > 0) lid(c, X, PLATE - h - (1 - e * e) * 24, 1); } if (s.wrong && s.t - s.wrong.t < .5) { const e = (s.t - s.wrong.t) / .5; c.save(); c.translate(50 + e * 40, PLATE - h - 16 * Math.sin(e * 3) + e * 12); c.rotate(e * 3); c.globalAlpha = 1 - e * e; layer(c, s.wrong.i, 0, 0, .8); c.restore(); c.globalAlpha = 1; }
    for (const [i, o] of s.socks.entries()) { const e = clamp((s.t - o.t) / .25, 0, 1), sh = s.shy && s.t - s.shy < .3 ? Math.sin((s.t - s.shy) * 60) * 1.5 : 0; sock(c, o.x + sh, PLATE - h - 5 - i * 3 - (1 - e * e) * 60, 1.15, o.a + (1 - e) * 3); } if (s.gone && s.t - s.gone.t < .5) { const e = (s.t - s.gone.t) / .5, d = s.gone.x < 50 ? -1 : 1; sock(c, s.gone.x + d * e * 60, PLATE - h - 8 - Math.sin(e * 2.6) * 26, 1.15, s.gone.a + d * e * 6); }
    for (let i = 0; i < KINDS; i++) { const b = pad(i), on = s.hit?.i === i && s.t - s.hit.t < .11; box(c, b.x, b.y + (on ? .8 : 0), b.w, b.h, 4, on ? T.line : T.cell); layer(c, i, b.x + b.w / 2, b.y + b.h / 2 + H[i] * .36 + (on ? .8 : 0), .39, .72); }
  }
  after(c, t) { const s = this.s, g = this.g; if (this.demo || !g.plays) return; const p = this.px(50, 54); if (t < 5 && s.k === 0 && !s.l.length) text(c, s.seen ? 'Retiens la commande' : 'Refais-la, en partant du bas', p.x, p.y, Math.min(18, this.u * 5), T.ink, { w: 700, max: this.F.w - 20 }); else if (s.socks.length && s.t - s.socks.at(-1).t > .3) text(c, 'Touche la chaussette', p.x, p.y, Math.min(18, this.u * 5), COL[1], { w: 800 }); }
}
const peek = (c, m, x, y, s) => { box(c, x, y, s, s, 4, T.cell); if (!m) return; const [, fly, n, ...l] = m, z = s / 66; c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip(); const h = burger(c, l, x + s / 2, y + s - 4 * z, z, fly); if (n) sock(c, x + s / 2, y + s - h - 9 * z, z * 1.1, .3); c.restore(); };

export const commande = stand({
  id: 'commande', name: 'La commande', cat: 'tete', secs: 80, peek, rule: 'Regarde le burger, il disparaît. Refais-le de mémoire, en partant du bas.',
  how: 'Les mêmes commandes pour tous, de plus en plus hautes. Chaque étage rapporte un point, plus deux si tu n\'as ni revu la commande ni fait d\'erreur. Touche le bon pour le revoir un instant. Un burger sur deux, une chaussette part dans l\'assiette d\'un autre : il doit l\'enlever avant de continuer.',
  art: P('M3 10Q3 3 12 3Q21 3 21 10Z', 'O') + L('M8 7.200H8.600M12 5.800H12.600M15.600 7.200H16.200', 'W', 1.4) + P('M2 11H22L20 13.500H15L13 15.500L11 13.500H2Z', 'Y') + P('M3 14.800H21V18H3Z', 'R') + P('M3 19H21V20Q21 22.500 18 22.500H6Q3 22.500 3 20Z', 'O'),
  demo: booth(Kitchen, Diner, { seed: 4, from: .2, secs: 8, top: 0, zoom: .93, left: -3.5 }),
}, Kitchen, Diner);
