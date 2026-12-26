// Qui suis-je ? Quatre indices, du plus vague au plus clair. Celui qui ose le premier gagne gros.
import { T, COL, text } from '../core/theme.js';
import { clamp, ease } from '../core/util.js';
import { box, inkOn } from '../core/kit.js';
import { k01, tip } from '../core/mini.js';
import { q as Q, p as P, o as O } from '../core/art.js';
import { RIDDLES } from '../core/enigmes.js';
import { vif } from './vif.js';
import { lab, say } from './savoir.js';

const STEP = 3.4, ALL = RIDDLES.flatMap((l, f) => l.map(e => ({ ...e, f })));
/** Combien d'indices sont tombés, et ce que vaut une réponse à cet instant. */
const shown = t => clamp(1 + Math.floor(t / STEP), 1, 4), worth = t => 5 - shown(t);
const make = r => { const e = r.sac(ALL, 0, 5), l = r.shuffle(RIDDLES[e.f].filter(o => o.n !== e.n)).slice(0, 5).map(o => o.n), o = r.shuffle([e.n, ...l]); return { e, o, k: o.indexOf(e.n) }; };
/** Les quatre lignes : l'indice arrive en glissant, la valeur au bout. */
const lines = (c, q, t, end, W, H, col = COL[3]) => {
  const n = end ? 4 : shown(t), h = (H - 12) / 4; for (let i = 0; i < 4; i++) {
    const y = i * (h + 4), on = i < n, k = end ? 1 : ease.out(clamp((t - i * STEP) / .35, 0, 1)), now = on && i === n - 1 && !end; c.globalAlpha = on ? 1 : .5; box(c, 0, y, W, h, 6, now ? T.panel : T.cell); c.globalAlpha = 1; if (now) { const u = i < 3 ? 1 - (t / STEP) % 1 : 1; box(c, 0, y + h - 2.6, W * u, 2.6, 1.3, col); }
    if (on) { c.save(); c.globalAlpha = k; c.translate(W / 2 + (1 - k) * 14 - (end ? 0 : 5), y + h / 2 - (now ? 1 : 0)); say(c, q.e.c[i], W - 34, h - 6, 9, i === n - 1 ? T.ink : T.sub); c.restore(); c.globalAlpha = 1; } if (!end && i >= n - 1) { box(c, W - 15, y + h / 2 - 5.5, 11, 11, 3.6, now ? col : T.panel); text(c, String(4 - i), W - 9.5, y + h / 2 + .5, 7.4, now ? '#16181D' : T.sub, { w: 800 }); }
  }
};
const G = {
  id: 'indices', name: 'Qui suis-je ?', cat: 'culture', trio: true, secs: 100, gap: 2.4, max: STEP * 4 + 5, slow: 12, fast: 5.5, make, n: q => q.o.length, good: (q, a) => a === q.k, solve: q => q.k, pts: (q, a, from, t) => worth(t - from), stun: 3400, wide: true, size: lie => lie ? [150, 112] : [150, 104],
  lab, title: () => 'Qui suis-je ?', rule: 'Quatre indices, du plus vague au plus clair. Réponds tôt pour gagner plus.',
  how: 'Au premier indice, la bonne réponse vaut quatre points ; au dernier, un seul. Une erreur te bloque le temps d\'un indice. Animaux, personnages, objets, métiers, plats, monuments : plus de deux cents énigmes, jamais les mêmes d\'une partie à l\'autre.',
  play: (c, q, t, v) => lines(c, q, t, !!v.end, 150, v.S.h),
  art: Q(2, 3, 20, 'V', 5) + P('M12 6.4c-2.7 0-4.4 1.6-4.6 3.9h2.7c.1-1 .8-1.6 1.8-1.6s1.7.6 1.7 1.5c0 .8-.4 1.2-1.4 1.9-1.2.8-1.7 1.6-1.6 3.1v.5h2.6v-.4c0-.9.3-1.3 1.4-2 1.2-.8 1.9-1.7 1.9-3.2 0-2.2-1.8-3.7-4.5-3.7z', 'W') + O(11.9, 18.3, 1.6, 'Y'),
};
export const indices = vif(G);
const SHOW = { e: RIDDLES[0].find(e => e.n === 'Le hérisson'), o: ['Le castor', 'Le hérisson'], k: 1 };
indices.demo = [7, (c, t) => { const s = t * 2.2, won = t > 4.6; c.save(); c.translate(3, 4); c.scale(.627, .627); lines(c, SHOW, Math.min(s, 9), false, 150, 100, COL[3]); c.restore(); SHOW.o.forEach((n, i) => { const on = won && i === 1, x = 3 + i * 48; box(c, x, 74, 46, 20, 5, on ? COL[2] : T.cell); c.save(); c.translate(x + 23, 84); say(c, n, 41, 16, 8.4, on ? inkOn(2) : T.ink); c.restore(); }); if (t > 3.7 && t < 5.2) tip(c, 74, 88, k01(t, 4.3, 4.6)); if (won) text(c, '+2', 74, 68 - Math.min(1, (t - 4.6) * 3) * 4, 11, COL[2], { w: 800 }); }];
export { make as riddle, ALL };
