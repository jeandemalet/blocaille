// Un coffre à combinaison : des anneaux de chiffres qu'on tourne jusqu'à ce que chaque rayon tombe juste.
import { T, COL, text, shade } from '../core/theme.js';
import { clamp, ease } from '../core/util.js';
import { casse } from '../core/casse.js';
import { dot } from '../core/mini.js';
import { o as O, l as L } from '../core/art.js';

const TAU = Math.PI * 2, mod = (a, n) => (a % n + n) % n, RIM = 44.5, HUB = 11.5;
/** Anneaux et rayons, grille après grille. */
const LEVELS = [[2, 5], [2, 7], [3, 4], [3, 5], [3, 6], [4, 4], [3, 7], [4, 5], [4, 6]];
const band = q => (RIM - HUB) / q.R, digit = (q, k, r, s) => q.v[r][mod(s - k[r], q.S)];
const sums = (q, k) => Array.from({ length: q.S }, (_, s) => q.v.reduce((a, _, r) => a + digit(q, k, r, s), 0)), lit = (q, k) => sums(q, k).map(v => v === q.to);
/** Combien de façons d'ouvrir, anneau du dehors immobile. */
const keys = q => { let n = 0; const k = Array(q.R).fill(0), go = r => { if (r === q.R) { if (lit(q, k).every(Boolean)) n++; return; } for (let i = 0; i < q.S; i++) { k[r] = i; go(r + 1); } k[r] = 0; }; go(1); return n; };
const polar = (x, y) => [Math.hypot(x * 10 - 50, y * 10 - 50), Math.atan2(y * 10 - 50, x * 10 - 50)], turnTo = a => mod(a + Math.PI, TAU) - Math.PI;
/** La couronne sous le doigt : 0 au bord, qui ne tourne pas. */
const ringAt = (q, d) => d > RIM + 9 || d < HUB * .6 ? -1 : clamp(Math.floor((RIM - d) / band(q)), 0, q.R - 1);
const wedge = (c, r0, r1, a, b) => { c.beginPath(); c.arc(50, 50, r1, a, b); c.arc(50, 50, r0, b, a, true); c.closePath(); };

export const coffre = casse({
  id: 'coffre', keep: ['k'], name: 'Le coffre', cat: 'calcul', rule: 'Tourne les anneaux : chaque rayon doit faire le nombre du milieu.', slow: 19, fast: 8, first: 9, goal: 7, max: 92, level: 2, seed: 4,
  title: q => q.tie ? `Rayons à ${q.to}, anneaux liés` : `Chaque rayon fait ${q.to}`,
  how: 'Fais glisser un anneau du doigt pour le tourner ; celui du bord ne bouge pas. Un rayon s\'allume quand ses chiffres, du bord au centre, font le nombre du milieu. Quand tous sont allumés, le coffre s\'ouvre et un autre le remplace, avec plus d\'anneaux et un autre nombre. Des billes noires entre deux anneaux les lient : tourner celui du dehors fait tourner l\'autre à l\'envers.',
  art: O(12, 12, 11, 'G') + O(12, 12, 8.4, 'B') + O(12, 12, 5.2, 'Y') + L('M12 7V17M7.700 9.500L16.300 14.500M7.700 14.500L16.300 9.500', 'K', 1.8) + O(12, 12, 1.9, 'R'),
  make(r, i) {
    const [R, S] = LEVELS[Math.min(i, LEVELS.length - 1)], to = i ? r.pick(R > 3 ? [13, 14, 15, 16, 17] : R > 2 ? [10, 11, 12, 13, 14, 15] : [8, 9, 10, 11, 12]) : 10, tie = i > 2 && R > 2 && r() < .55 ? 1 + r.int(R - 2) : 0;
    for (;;) {
      const v = Array.from({ length: R }, () => []); for (let s = 0; s < S; s++) { let l; do { l = Array.from({ length: R - 1 }, () => 1 + r.int(R === 2 ? 9 : 7)); l.push(to - l.reduce((a, b) => a + b, 0)); } while (l[R - 1] < 1 || l[R - 1] > 9); r.shuffle(l).forEach((x, j) => v[j].push(x)); }
      if (v.some(l => new Set(l).size < Math.min(4, S - 1))) continue; const k = v.map((_, j) => j ? 1 + r.int(S - 1) : 0), q = { R, S, to, v, k, tie }; if (keys(q) !== 1 || lit(q, k).filter(Boolean).length > 1) continue; return q;
    }
  },
  start: q => ({ k: [...q.k], o: q.k.map(() => 0), t: [], d: null, on: lit(q, q.k).filter(Boolean).length }), size: () => [10, 10], done: v => !v.s.d && lit(v.q, v.s.k).every(Boolean),
  down(v, x, y) { const { q, s } = v, [d, a] = polar(x, y), r = ringAt(q, d); if (r < 0) return; if (!r) { s.no = v.T; v.g.sfx('tap', { vol: .35, rate: .6 }); v.g.buzz('tick'); return; } s.d = { r, a, u: 0, k: s.k[r], n: 0, r2: q.tie === r ? r + 1 : 0, k2: s.k[r + 1] }; v.g.sfx('pick', { vol: .5 }); },
  move(v, x, y) {
    const { q, s, g } = v, e = s.d; if (!e) return; const [d, a] = polar(x, y); if (d < 3) return; e.u += turnTo(a - e.a); e.a = a; const st = TAU / q.S, n = Math.round(e.u / st); s.o[e.r] = e.u - n * st; if (e.r2) s.o[e.r2] = -s.o[e.r]; if (n === e.n) return; e.n = n; s.k[e.r] = mod(e.k + n, q.S); if (e.r2) s.k[e.r2] = mod(e.k2 - n, q.S); g.sfx('tick', { vol: .6, rate: 1.25 - e.r * .12 }); g.buzz('click');
    const on = lit(q, s.k).filter(Boolean).length; if (on > s.on) g.note(4 + on * 2, { vol: .5 }); s.on = on;
  },
  up(v) { const { s } = v; if (!s.d) return; s.t[s.d.r] = v.T; if (s.d.r2) s.t[s.d.r2] = v.T; s.d = null; v.g.sfx('place', { vol: .3, rate: .9 }); },
  solve(q) { let push = 0; return q.k.flatMap((k, r) => { if (!r) return []; const best = mod(k - push, q.S), n = best > q.S / 2 ? q.S - best : -best, R = (RIM - band(q) * (r + .5)) / 10, m = Math.abs(n) * 3, a0 = -Math.PI / 2; push = q.tie === r ? n : 0; return [Array.from({ length: m + 1 }, (_, i) => { const a = a0 + n * TAU / q.S * i / m; return [5 + Math.cos(a) * R, 5 + Math.sin(a) * R]; })]; }); },
  play(c, q, s, v) {
    const { R, S } = q, st = TAU / S, h = band(q), on = lit(q, s.k), my = COL[v.col], glow = shade(my, T.dark ? -.3 : .52), D = T.dark, w = v.won ? v.demo ? 1 : Math.min(1, (performance.now() - v.won) / 620) : 0, off = r => s.d && (s.d.r === r || s.d.r2 === r) ? s.o[r] : s.o[r] * (1 - ease.out(v.k(s.t[r], .16)));
    // Le cercle d'acier et ses verrous, un par rayon
    dot(c, 50, 50, 49.6, D ? '#3A404B' : '#AEB4BF'); dot(c, 50, 50, RIM + .7, D ? '#0C0E11' : '#8E95A2'); for (let i = 0; i < S; i++) { const a = -Math.PI / 2 + i * st, x = 50 + Math.cos(a) * 47.2, y = 50 + Math.sin(a) * 47.2; dot(c, x, y, 1.9, D ? '#16191E' : '#7D8491'); dot(c, x, y, 1.35, on[i] ? my : D ? '#2C313A' : '#C6CAD2'); }
    for (let r = 0; r < R; r++) {
      const r1 = RIM - h * r, r0 = r1 - h + .5, a0 = -Math.PI / 2 + off(r) - st / 2, held = s.d?.r === r; dot(c, 50, 50, r1, r ? held ? shade(T.panel, D ? .1 : -.02) : r % 2 ? T.panel : D ? '#262A32' : '#ECEEF1' : T.cell);
      for (let i = 0; i < S; i++) if (on[i]) { wedge(c, r0, r1, a0 + i * st, a0 + (i + 1) * st); c.fillStyle = glow; c.fill(); } c.strokeStyle = D ? '#0C0E11' : '#C3C8D0'; c.lineWidth = .5; c.beginPath(); for (let i = 0; i < S; i++) { const a = a0 + i * st; c.moveTo(50 + Math.cos(a) * r0, 50 + Math.sin(a) * r0); c.lineTo(50 + Math.cos(a) * r1, 50 + Math.sin(a) * r1); } c.stroke();
      const z = Math.min(h * .68, (r1 - h / 2) * st * .72, 10.5); for (let i = 0; i < S; i++) { const a = a0 + (i + .5) * st, m = r1 - h / 2 + .2; text(c, String(digit(q, s.k, r, i)), 50 + Math.cos(a) * m, 50 + Math.sin(a) * m + z * .05, z, r || on[i] ? T.ink : T.sub, { w: 800 }); } c.strokeStyle = D ? '#0C0E11' : '#9DA4B0'; c.lineWidth = .9; c.beginPath(); c.arc(50, 50, r0 - .25, 0, 7); c.stroke();
    }
    // Les billes qui lient deux anneaux roulent avec eux
    if (q.tie) { const rr = RIM - h * (q.tie + 1) + .25, a0 = -Math.PI / 2 + off(q.tie) * .5 + s.k[q.tie] * st * .5; for (let i = 0; i < S * 2; i++) { const a = a0 + (i + .5) * st / 2; dot(c, 50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr, 1.5, T.ink); dot(c, 50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr, .6, T.bg); } }
    // Le volant : il tourne un peu à chaque rayon allumé, et d'un bon coup quand tout s'ouvre
    const n = on.filter(Boolean).length / S, a = n * 1.4 + ease.io(w) * TAU; c.save(); c.translate(50, 50); c.rotate(a); for (let i = 0; i < 3; i++) { const b = i * TAU / 3, x = Math.cos(b), y = Math.sin(b); dot(c, x * (HUB - 1.7), y * (HUB - 1.7), 1.7, n === 1 ? my : D ? '#7A8290' : '#4A505C'); } c.restore(); dot(c, 50, 50, 8, n === 1 ? my : T.ink); text(c, String(q.to), 50, 50.6, 8.6, n === 1 ? v.col === 3 || v.col === 4 ? '#16181D' : '#fff' : T.bg, { w: 800 });
  },
});
