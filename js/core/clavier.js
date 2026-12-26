// Un clavier de lettres : trois rangées, effacer, valider. Il se pose dans le rectangle qu'on lui donne.
import { T, COL, rrect, text } from './theme.js';
import { clamp, inRect } from './util.js';

const ROWS = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];
/** Une touche du vrai clavier : une lettre, < pour effacer, > pour valider, ou rien. */
export const typed = (e, all = false) => { const k = e.key === 'Backspace' ? '<' : e.key === 'Enter' ? '>' : e.key.length === 1 ? e.key.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase() : ''; return (all ? /^[A-Z<>' ]$/ : /^[A-Z<>]$/).test(k) ? k : ''; };
export class Clavier {
  constructor(go = 'Valider', space = false) { this.go = go; this.space = space; this.hits = new Map(); this.keys = []; }
  /** Sa taille dans la zone de jeu : en bas, ou à droite quand l'écran est couché. */
  place(A, land, tall = .36) {
    const w = land ? Math.min(A.w * .5, 460) : Math.min(A.w - 8, 480), h = land ? Math.min(A.h - 12, 216) : clamp(A.h * tall, 158, 216), x = land ? A.x + A.w - w - 12 : A.x + (A.w - w) / 2, y = land ? A.y + A.h - h - Math.max(4, (A.h - h) * .3) : A.y + A.h - h - 2, z = w / 10, H = h / (this.space ? 4 : 3); this.box = { x, y, w, h }; this.keys = [];
    ROWS.forEach((l, j) => { const x0 = x + (j === 2 ? z * (this.space ? .5 : 1.5) : 0); [...l].forEach((k, i) => this.keys.push({ k, x: x0 + i * z + 2, y: y + j * H + 2.5, w: z - 4, h: H - 5 })); }); if (this.space) { this.keys.push({ k: '\'', x: x + z * 6.5 + 2, y: y + 2 * H + 2.5, w: z - 4, h: H - 5 }, { k: '<', x: x + z * 7.5 + 2, y: y + 2 * H + 2.5, w: z * 2.5 - 4, h: H - 5 }, { k: ' ', x: x + 2, y: y + 3 * H + 2.5, w: w * .55 - 4, h: H - 5 }, { k: '>', x: x + w * .55 + 2, y: y + 3 * H + 2.5, w: w * .45 - 4, h: H - 5 }); return this.box; }
    this.keys.push({ k: '<', x: x + 2, y: y + 2 * H + 2.5, w: z * 1.5 - 4, h: H - 5 }, { k: '>', x: x + z * 7.5 + 2, y: y + 2 * H + 2.5, w: z * 2.5 - 4, h: H - 5 }); return this.box;
  }
  hit(p) { const b = this.keys.find(b => inRect(p, b, 2)); return b ? this.mark(b.k) : ''; }
  mark(k) { this.hits.set(k, performance.now()); return k; }
  /** full : le mot peut partir ; lit : lettres à montrer. */
  draw(c, { dim = 1, full = false, lit = null } = {}) {
    const now = performance.now(); for (const b of this.keys) { const hit = clamp(1 - (now - (this.hits.get(b.k) ?? 0)) / 130, 0, 1), go = b.k === '>', on = lit?.includes(b.k); c.save(); c.globalAlpha *= dim; c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(1 - hit * .08, 1 - hit * .08); c.fillStyle = go && full ? COL[1] : on ? COL[3] : T.panel; rrect(c, -b.w / 2, -b.h / 2, b.w, b.h, 8); c.fill(); const ink = go && full ? '#fff' : on ? '#16181D' : T.ink;
      if (b.k === '<') { c.strokeStyle = ink; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(9, 0); c.lineTo(-9, 0); c.moveTo(-3, -6); c.lineTo(-9, 0); c.lineTo(-3, 6); c.stroke(); } else if (b.k === ' ') { c.strokeStyle = T.sub; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-20, 0); c.lineTo(-20, 5); c.lineTo(20, 5); c.lineTo(20, 0); c.stroke(); } else text(c, go ? this.go : b.k, 0, 1, go ? Math.min(17, b.w * .22) : Math.min(22, b.w * .62), ink, { w: 700 }); c.restore(); }
  }
}
