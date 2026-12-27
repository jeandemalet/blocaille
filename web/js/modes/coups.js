// Ce que partagent quelques jeux de calcul : le mauvais coup envoyé à un autre, et la fin qui compte double.
import { COL, SLOT, text } from '../core/theme.js';
import { ease } from '../core/util.js';

/** Un mauvais coup part de p et file chez l'adversaire du moment. */
export const shot = (g, p, d = { a: 1 }) => { const id = g.foe(); if (id === null) return null; const q = g.foeAt(id); g.to(id, d); g.fx.fly(p.x, p.y, q.x, q.y, SLOT[g.id], 5, 20); g.sfx('swish', { vol: .7 }); return id; };
/** Il arrive : on voit d'où il vient et où il tombe. */
export const struck = (g, from, p, say) => { const q = g.foeAt(from); g.fx.fly(q.x, q.y, p.x, p.y, SLOT[from], 5, 20); g.sfx('warn', { vol: .6 }); g.buzz('twice'); if (say) g.fx.text(p.x, p.y, say, { size: 22, dur: 1.1, color: g.color(from) }); };
/** Les dernières secondes comptent double : dit une fois, puis rappelé par un petit x2. */
export class Rush {
  constructor(g, secs, last = 15) { this.g = g; this.at = secs - last; this.on = false; }
  get k() { return this.on ? 2 : 1; }
  look(t) { if (this.on || t < this.at || !this.g.live()) return; const { g } = this; this.on = true; this.t = performance.now(); g.fx.text(g.W / 2, g.area.y + g.area.h * .42, 'Tout compte double', { size: 30, dur: 1.5, color: COL[1] }); g.sfx('go', { vol: .5 }); g.buzz('heavy'); }
  draw(c, x, y, s = 24) { if (this.on) text(c, 'x2', x, y, s * ease.back(Math.min(1, (performance.now() - this.t) / 300)), COL[1], { w: 800 }); }
}
