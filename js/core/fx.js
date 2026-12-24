import { block, text, T, COL } from './theme.js';
import { ease } from './util.js';

/** Éclats, textes qui montent, secousses. */
export class Fx {
  constructor() { this.p = []; this.t = []; this.r = []; this.f = []; this.amp = 0; }
  burst(x, y, col, n = 6, v = 190, s = 8) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, k = v * (.35 + Math.random() * .8); this.p.push({ x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k - v * .45, s: s * (.5 + Math.random() * .8), col, a: Math.random() * 6, w: (Math.random() - .5) * 14, l: 0, m: .45 + Math.random() * .4 }); }
    if (this.p.length > 420) this.p.splice(0, this.p.length - 420);
  }
  /** Bloc entier qui tombe hors de l'écran. */
  fall(x, y, s, col, wait = 0) { this.p.push({ x: x + s / 2, y: y + s / 2, vx: (Math.random() - .5) * 130, vy: -80 - Math.random() * 190, s, col, a: 0, w: (Math.random() - .5) * 7, l: -wait, m: 1.4, whole: true }); }
  text(x, y, s, { size = 26, color, dur = .95, rise = 46 } = {}) { this.t.push({ x, y, s, size, color, dur, rise, l: 0 }); if (this.t.length > 14) this.t.shift(); }
  ring(x, y, r, col) { this.r.push({ x, y, r, col, l: 0 }); }
  /** Blocs lancés d'un point à un autre. */
  fly(x, y, X, Y, col, n = 1, s = 16) { for (let i = 0; i < Math.min(n, 9); i++) this.f.push({ x: x + (Math.random() - .5) * 60, y: y + (Math.random() - .5) * 40, X, Y, col, s, l: -i * .035, b: (Math.random() - .5) * 160 }); }
  shake(a) { this.amp = Math.max(this.amp, a); }
  before(c, dt) { if (this.amp > .2) { c.translate((Math.random() - .5) * this.amp, (Math.random() - .5) * this.amp); this.amp *= Math.exp(-dt * 11); } else this.amp = 0; }
  draw(c, dt, W) {
    for (const p of this.p) {
      p.l += dt; if (p.l < 0) { block(c, p.x - p.s / 2, p.y - p.s / 2, p.s, p.col); continue; }
      p.vy += 1150 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt;
      const k = p.whole ? 1 : 1 - (p.l / p.m) ** 2; if (k <= 0) continue;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a);
      if (p.whole) block(c, -p.s / 2, -p.s / 2, p.s, p.col); else { c.fillStyle = COL[p.col] ?? T.ink; c.fillRect(-p.s * k / 2, -p.s * k / 2, p.s * k, p.s * k); }
      c.restore();
    }
    this.p = this.p.filter(p => p.l < p.m);
    for (const r of this.r) { r.l += dt * 2.4; const k = ease.out(Math.min(1, r.l)); c.globalAlpha = 1 - k; c.strokeStyle = COL[r.col] ?? T.ink; c.lineWidth = 7 * (1 - k) + 1; c.beginPath(); c.arc(r.x, r.y, r.r * k, 0, 7); c.stroke(); c.globalAlpha = 1; }
    this.r = this.r.filter(r => r.l < 1);
    for (const f of this.f) { f.l += dt / .42; const k = ease.io(Math.max(0, Math.min(1, f.l))), q = f.s * (1 - k * .5); block(c, f.x + (f.X - f.x) * k + Math.sin(k * 3.14) * f.b - q / 2, f.y + (f.Y - f.y) * k - q / 2, q, f.col); }
    this.f = this.f.filter(f => f.l < 1);
    for (const t of this.t) {
      t.l += dt / t.dur; const k = Math.min(1, t.l), pop = ease.back(Math.min(1, k * 5));
      c.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
      c.font = `800 ${t.size * pop}px Lexend, sans-serif`; const w = c.measureText(t.s).width / 2 + 8, x = Math.max(w, Math.min(W - w, t.x)), y = Math.max(t.size * .62, t.y - t.rise * ease.out(k));
      c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = T.bg; c.lineWidth = t.size * .28; c.strokeText(t.s, x, y);
      text(c, t.s, x, y, t.size * pop, t.color ?? T.ink, { w: 800 }); c.globalAlpha = 1;
    }
    this.t = this.t.filter(t => t.l < 1);
  }
}
