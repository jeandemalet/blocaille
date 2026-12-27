// Les coups de théâtre : la même chose arrive à tout le monde en même temps, annoncée trois secondes avant.
import { T, COL, rrect, text } from '../core/theme.js';
import { rng, mix, clamp, ease, drawn } from '../core/util.js';
import { soon } from './surprises.js';

/** kinds : { nom: [annonce, couleur, durée en secondes s'il dure] }. L'ordre change d'une partie à l'autre, et reste le même pour tous. */
export class Theatre {
  constructor(seed, kinds, { first = 15, gap = 14, n = 9, salt = 7790, until = 1e9 } = {}) {
    this.K = kinds; const l = Object.keys(kinds), r = rng(mix(seed, salt)), head = drawn(seed, l.length, l.length, salt); this.l = []; let t = first; for (let i = 0; i < n; i++) { const j = r(); if (t < until) this.l.push({ k: l[head[i % head.length]], at: t + (j - .5) * 3 }); t += gap; } this.i = 0; this.on = null;
  }
  /** Ce qui se déclenche à l'instant t, une seule fois. */
  tick(t) { const e = this.l[this.i]; if (this.on && t > this.on.end) this.on = null; if (!e || t < e.at) return null; this.i++; const d = this.K[e.k][2]; if (d) this.on = { k: e.k, end: t + d, d }; return e.k; }
  /** Un effet qui dure est-il en cours ? */
  has(k) { return this.on?.k === k; }
  /** L'annonce, puis ce qu'il reste de l'effet en cours. y : le haut du bandeau, haut de 32. Rend vrai s'il occupe le bandeau. */
  draw(c, g, t, y, x = g.W / 2) {
    const e = this.l[this.i], left = e ? e.at - t : 99; if (left <= 3.6 && left > 0 && g.live()) { if (this.said !== this.i) { this.said = this.i; g.sfx('flag', { vol: .5 }); g.buzz('click'); } c.save(); c.translate(x - g.W / 2, 0); soon(c, g, this.K[e.k][0], left, y, this.K[e.k][1]); c.restore(); return true; }
    const o = this.on; if (!o || !g.live()) return false; const [s, col] = this.K[o.k], k = clamp((o.end - t) / o.d, 0, 1), ink = col === 3 || col === 4 ? '#16181D' : '#fff'; c.font = '700 14px Lexend, sans-serif'; const w = Math.min(g.W - 40, c.measureText(s).width + 26), z = ease.back(clamp((o.d - (o.end - t)) * 5, 0, 1)); c.save(); c.translate(x, y + 16); c.scale(z, z); c.globalAlpha *= .4; c.fillStyle = COL[col]; rrect(c, -w / 2, -14, w, 28, 9); c.fill(); c.globalAlpha /= .4; c.save(); c.beginPath(); c.rect(-w / 2, -14, w * k, 28); c.clip(); rrect(c, -w / 2, -14, w, 28, 9); c.fill(); c.restore(); text(c, s, 0, 1, 14, k > .5 ? ink : T.ink, { w: 700, max: w - 16 }); c.restore(); return true;
  }
}
