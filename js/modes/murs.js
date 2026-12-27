// Les casse-tête du mur : la même course pour tous, et des règles rares qui changent d'une grille à l'autre.
import { T, COL, text, shade } from '../core/theme.js';
import { clamp, lerp, ease } from '../core/util.js';
import { bk } from '../core/turns.js';
import { box, dot, inkOn } from '../core/kit.js';
import { q as Q, o as O, l as L } from '../core/art.js';
import { mur } from './mur.js';

export const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], HUES = [2, 1, 3, 6, 7, 5, 4], inside = (x, y, w, h = w) => x >= 0 && y >= 0 && x < w && y < h;
export const path = (c, l, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); l.forEach(([x, y]) => c.lineTo(x, y)); if (l.length === 1) c.lineTo(l[0][0] + .01, l[0][1]); c.stroke(); };
/** Le fond d'une case : la vignette est déjà posée sur un panneau. */
export const face = v => v.demo ? T.cell : T.panel;
export const mid = (i, n) => [(i % n + .5) * 10, ((i / n | 0) + .5) * 10], ctr = (i, n) => [i % n + .5, (i / n | 0) + .5];
/** Un chemin qui passe par toutes les cases, tiré au hasard. */
const tourOf = (r, n) => { let l = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) l.push([y % 2 ? n - 1 - x : x, y]); for (let k = 0; k < n * n * 12; k++) { if (r() < .5) l.reverse(); const [x, y] = l[0], [dx, dy] = r.pick(DIR), X = x + dx, Y = y + dy; if (!inside(X, Y, n)) continue; const j = l.findIndex(p => p[0] === X && p[1] === Y); if (j < 2) continue; l = [...l.slice(0, j).reverse(), ...l.slice(j)]; } return l.map(([x, y]) => y * n + x); };
/** La taille d'une grille : 0 facile, 1 moyenne, 2 difficile. */
const rank = lv => Math.min(2, lv / 3 | 0), near = (i, n) => DIR.map(([dx, dy]) => inside(i % n + dx, (i / n | 0) + dy, n) ? i + dx + dy * n : -1);
const star = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const k = i % 2 ? r * .46 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill(); };

/* ---------- Tuyaux ---------- */
const turnM = (m, k) => { for (; k--;) m = (m << 1 & 15) | m >> 3; return m; };
/** Quelle eau arrive dans chaque case : 1, 2, ou 3 quand elles se mélangent. Rien ne doit être sec, rien ne doit se mélanger. */
const wet = (q, s) => { const n = q.n, w = Array(n * n).fill(0); q.src.forEach((a, k) => { const l = [a], on = new Set(l); while (l.length) { const i = l.pop(), m = turnM(q.m[i], s.r[i] % 4); w[i] |= 1 << k; near(i, n).forEach((j, d) => { if (m >> d & 1 && j >= 0 && !on.has(j) && turnM(q.m[j], s.r[j] % 4) >> (d + 2) % 4 & 1) { on.add(j); l.push(j); } }); } }); return w; };
const lit = (q, w, was = []) => { const s = new Set(was); w.forEach((on, i) => { if (on) { s.add(i); for (const j of near(i, q.n)) if (j >= 0) s.add(j); } }); return s; };
export const tuyaux = mur({
  id: 'tuyaux', keep: ['r'], see: (q, s) => { s.w = wet(q, s); s.lit = lit(q, s.w); }, flip: true, name: 'Tuyaux', rule: 'Tourne les tuyaux pour que l\'eau arrive partout. Le premier prend la grille.', slow: 19, fast: 8, title: 'De l\'eau partout',
  twist: { deux: 'Deux eaux, sans les mélanger', twins: 'Les jumeaux tournent ensemble', noir: 'Dans le noir' },
  how: 'Touche un tuyau pour le tourner d\'un quart de tour. Quand l\'eau du réservoir arrive à tous les bouts, la grille est finie. Des grilles rares changent la règle : deux eaux qui ne se mélangent pas, des tuyaux jumeaux, ou le noir complet.',
  art: L('M3 6H11V18H21', 'B', 4.4) + O(3.5, 6, 3.3, 'R') + O(20.5, 18, 3.3, 'B') + L('M18 3V9', 'G', 4.4),
  make(r, lv, x = null) {
    const n = 3 + rank(lv); for (; ;) {
      const m = Array(n * n).fill(0), own = Array(n * n).fill(-1), a = x === 'deux' ? r.int(n) : (n >> 1) * n + (n >> 1), src = x === 'deux' ? [a, n * n - 1 - r.int(n)] : [a]; src.forEach((i, k) => { own[i] = k; }); let left = n * n - src.length, k = 0;
      for (let z = 0; left && z < 6000; z++) { if (z % 9 === 0) k = r.int(src.length); const i = r.int(n * n), d = r.int(4), j = near(i, n)[d]; if (own[i] !== k || j < 0 || own[j] >= 0 || [1, 2, 4, 8].filter(b => m[i] & b).length > 2) continue; m[i] |= 1 << d; m[j] |= 1 << (d + 2) % 4; own[j] = k; left--; } if (left || src.some((i, k) => own.filter(o => o === k).length < n)) continue;
      const q = { n, m, src, x, r: m.map(() => r.int(4)), tw: Array(n * n).fill(-1) }; if (x === 'twins') { const l = r.shuffle([...Array(n * n).keys()]); q.pairs = []; for (let i = 0; i < n + 1; i++) { const [a, b] = [l.pop(), l.pop()]; if (b === undefined) break; q.tw[a] = b; q.tw[b] = a; q.r[b] = q.r[a]; q.pairs.push([a, b]); } } if (!this.fine(q, wet(q, q))) return q;
    }
  },
  fine: (q, w) => w.every(k => k === 1 || k === 2), start: q => { const w = wet(q, q); return { r: [...q.r], t: [], w, lit: lit(q, w) }; }, size: q => [q.n, q.n], done(v) { return this.fine(v.q, v.s.w); },
  down(v, x, y) { const { q, s, g } = v, n = q.n; if (!inside(x, y, n)) return; const i = (y | 0) * n + (x | 0); if (q.x === 'noir' && !s.lit.has(i)) { g.sfx('pass', { vol: .4 }); return; } for (const j of [i, q.tw[i]]) if (j >= 0) { s.r[j]++; s.t[j] = v.T; } const a = s.w.filter(Boolean).length; s.w = wet(q, s); s.lit = lit(q, s.w, s.lit); const b = s.w.filter(Boolean).length; g.sfx('tap', { rate: 1.1 }); g.buzz('click'); if (b > a) g.sfx('drop', { vol: .5, rate: .8 + b * .04 }); },
  /** On suit l'eau depuis le réservoir : dans le noir, on ne voit pas plus loin. */
  solve(q) { const l = [], seen = [...q.src], gone = new Set(); for (const i of seen) { near(i, q.n).forEach((j, d) => { if (q.m[i] >> d & 1 && !seen.includes(j)) seen.push(j); }); if (gone.has(i)) continue; const G = [i, q.tw[i]].filter(j => j >= 0); let k = 0; while (G.some(j => turnM(q.m[j], (q.r[j] + k) % 4) !== q.m[j])) k++; for (const j of G) gone.add(j); for (; k--;) l.push([ctr(i, q.n)]); } return l; },
  play(c, q, s, v) {
    const n = q.n, WET = [null, COL[2], COL[7], COL[6]]; for (let i = 0; i < n * n; i++) {
      const [x, y] = mid(i, n), hid = q.x === 'noir' && !s.lit.has(i), on = s.w[i], col = on ? WET[on] : T.dark ? '#4A515C' : '#B4BAC4', m = q.m[i], leaf = [1, 2, 4, 8].includes(m); box(c, x - 4.7, y - 4.7, 9.4, 9.4, 1.6, hid ? T.dark ? '#08090B' : '#3A404B' : face(v)); if (hid) { dot(c, x, y, .8, T.sub); continue; }
      if (q.tw[i] >= 0) { const k = q.pairs.findIndex(p => p.includes(i)); for (const [a, b] of [[-1, -1], [1, 1]]) dot(c, x + a * 3.4, y + b * 3.4, .95, COL[[1, 3, 6, 5, 4, 7][k]]); }
      c.save(); c.translate(x, y); c.rotate((s.r[i] - 1 + ease.out(v.k(s.t[i], .14))) * Math.PI / 2); c.fillStyle = col; DIR.forEach((_, d) => { if (m >> d & 1) { c.save(); c.rotate(d * Math.PI / 2); c.fillRect(-1.35, -4.72, 2.7, 4.72); c.restore(); } }); dot(c, 0, 0, leaf ? 2.6 : 1.35, col); if (leaf) dot(c, 0, 0, 1.3, on ? shade(on === 1 ? COL[2] : on === 2 ? COL[7] : COL[6], .45) : face(v)); c.restore();
      const k = q.src.indexOf(i); if (k >= 0) bk(c, x - 2.8, y - 2.8, 5.6, q.src.length > 1 ? [2, 7][k] : v.col === 2 ? 2 : v.col);
    }
  },
});

/* ---------- Tout éteindre ---------- */
/** Les lampes que change une touche ; les ampoules grillées ne répondent plus. */
const touch = (q, i) => { const { n, x } = q, X = i % n, Y = i / n | 0, l = []; for (let j = 0; j < n * n; j++) { const a = Math.abs(j % n - X), b = Math.abs((j / n | 0) - Y); if (!q.dead.includes(j) && (x === 'ligne' ? !a || !b : x === 'croix' ? a === b && a < 2 : a + b < 2)) l.push(j); } return l; };
export const lumieres = mur({
  id: 'lumieres', keep: ['on'], flip: true, name: 'Tout éteindre', rule: 'Une touche change la lampe et ses voisines. Éteins tout, avant les autres.', slow: 16, fast: 6.5, redo: true, title: 'Éteins tout',
  twist: { croix: 'La touche fait une croix', ligne: 'Toute la ligne et la colonne', dead: 'Deux ampoules grillées', motif: 'Allume les ronds, rien d\'autre' },
  how: 'Toucher une case l\'allume ou l\'éteint, et ses quatre voisines aussi. Il faut tout éteindre. Coincé ? La flèche remet la grille au départ. Des grilles rares changent la forme de la touche, ou le dessin à obtenir.',
  art: Q(8.7, 1.5, 6.4, 'Y') + Q(1.5, 8.7, 6.4, 'Y') + Q(8.7, 8.7, 6.4, 'O') + Q(16, 8.7, 6.4, 'Y') + Q(8.7, 16, 6.4, 'Y') + Q(1.5, 1.5, 6.4, 'G') + Q(16, 16, 6.4, 'G') + Q(16, 1.5, 6.4, 'G') + Q(1.5, 16, 6.4, 'G'),
  make(r, lv, x = null) { const k = rank(lv), n = k > 1 ? 4 : 3, N = n * n; for (; ;) { const q = { n, x, dead: x === 'dead' ? r.shuffle([...Array(N).keys()]).slice(0, 2) : [] }; q.goal = Array.from({ length: N }, () => x === 'motif' && r() < .4); q.a = r.shuffle([...Array(N).keys()].filter(i => !q.dead.includes(i))).slice(0, [2, 4, 4][k] + (lv % 3 ? 1 : 0)); q.on = [...q.goal]; for (const i of q.a) for (const j of touch(q, i)) q.on[j] = !q.on[j]; if (q.on.filter((o, i) => o !== q.goal[i]).length > 2 && (x !== 'motif' || q.goal.filter(Boolean).length > 1)) return q; } },
  start: q => ({ on: [...q.on], t: [] }), size: q => [q.n, q.n], done: v => v.s.on.every((o, i) => o === v.q.goal[i]), solve: q => q.a.map(i => [ctr(i, q.n)]), level: 1,
  down(v, x, y) { const { q, s, g } = v; if (!inside(x, y, q.n)) return; const i = (y | 0) * q.n + (x | 0); if (q.dead.includes(i)) { g.sfx('pass', { vol: .4 }); return; } for (const j of touch(q, i)) { s.on[j] = !s.on[j]; s.t[j] = v.T + (j === i ? 0 : .05); } const n = s.on.filter((o, j) => o !== q.goal[j]).length; g.note(14 - Math.min(12, n), { vol: .5 }); g.buzz('click'); },
  play(c, q, s, v) { s.on.forEach((on, i) => { const [x, y] = mid(i, q.n), k = v.k(s.t[i], .2), e = 4.6 * (1 - Math.sin(k * Math.PI) * .12); if (q.dead.includes(i)) { box(c, x - 3, y - 3, 6, 6, 3, T.dark ? '#0C0E11' : T.line); return; } box(c, x - e, y - e, e * 2, e * 2, 1.5, on ? COL[3] : T.dark || !v.demo ? T.cell : T.line); if (on) box(c, x - e + 1, y - e + 1, e * 2 - 2, 2.2, 1, shade(COL[3], .45)); if (q.goal[i]) dot(c, x, y + .8, 1.8, on ? '#16181D' : T.sub); }); },
});

/* ---------- Les tubes ---------- */
const H4 = 4, full = t => t.length === H4 && t.every(x => x === t[0]), pour = (a, b) => { if (!a.length || a === b || b.length === H4 || b.length && b.at(-1) !== a.at(-1)) return 0; let k = 0; const h = a.at(-1); while (a.length && a.at(-1) === h && b.length < H4) { b.push(a.pop()); k++; } return k; };
/** Le tube au cadenas ne s'ouvre qu'une fois une couleur rangée. */
const shut = (q, t, i) => i === q.lock && !t.some(full);
const drain = q => { const seen = new Set(); let left = 4000; const go = (t, m) => { if (t.every(e => !e.length || full(e))) return m; if (m.length > 34 || --left < 0) return null; const id = t.map((e, i) => (i === q.lock ? '*' : '') + e.join('')).sort().join('|'); if (seen.has(id)) return null; seen.add(id); for (let a = 0; a < t.length; a++) { if (!t[a].length || full(t[a])) continue; let hole = false; for (let b = 0; b < t.length; b++) { if (a === b || shut(q, t, b)) continue; if (!t[b].length) { if (hole || t[a].every(x => x === t[a][0])) continue; hole = true; } const n = t.map(e => [...e]); if (!pour(n[a], n[b])) continue; const o = go(n, [...m, [a, b]]); if (o) return o; } } return null; }; return go(q.t, []); };
const rows = (n, lie) => lie || n < 6 ? [n, 1] : [Math.ceil(n / 2), 2], tubeAt = (i, n, lie) => { const [C, R] = rows(n, lie), r = i / C | 0, m = r === R - 1 ? n - C * (R - 1) : C; return [(C - m) * .8 + i % C * 1.6 + .2, r * 5.5 + .8]; };
export const tubes = mur({
  id: 'tubes', keep: ['t', 'sel', 'hid'], name: 'Les tubes', rule: 'Verse les couleurs d\'un tube à l\'autre, jusqu\'à les trier. Le premier prend la grille.', slow: 21, fast: 9.5, redo: true, title: 'Une couleur par tube',
  twist: { cache: 'Le dessous est caché', lock: 'Trie une couleur, le cadenas s\'ouvre', seul: 'Un seul tube vide' },
  how: 'Touche un tube, puis celui où le verser. On ne verse que sur la même couleur, ou dans un tube vide. Quand chaque tube n\'a plus qu\'une couleur, c\'est gagné. Des grilles rares cachent le dessous, ferment un tube au cadenas ou n\'en laissent qu\'un vide.',
  art: '<path d="M3 2V18A3.5 3.5 0 0 0 10 18V2" fill="#D9DCE1"/><path d="M3 9H10V18A3.5 3.5 0 0 1 3 18Z" fill="#2C54A6"/><path d="M3 5H10V11H3Z" fill="#C5402D"/><path d="M14 2V18A3.5 3.5 0 0 0 21 18V2" fill="#D9DCE1"/><path d="M14 8H21V18A3.5 3.5 0 0 1 14 18Z" fill="#E4AE33"/>',
  make(r, lv, x = null) { const k = 3 + rank(lv), h = r.shuffle([...HUES]).slice(0, k); for (; ;) { const l = r.shuffle(h.flatMap(c => Array(H4).fill(c))), t = Array.from({ length: k }, (_, j) => l.slice(j * H4, j * H4 + H4)); if (t.some(full)) continue; t.push([]); if (x !== 'seul') t.push([]); const q = { t, x, lock: x === 'lock' ? k + 1 : -1 }; q.sol = drain(q); if (q.sol) return q; } },
  start: q => ({ t: q.t.map(e => [...e]), hid: q.t.map(e => q.x === 'cache' ? Math.max(0, e.length - 1) : 0), sel: -1, at: [], pour: null }), size: (q, lie) => { const [C, R] = rows(q.t.length, lie); return [C * 1.6, R * 5.5 - .3]; }, done: v => v.s.t.every(e => !e.length || full(e)), solve: q => q.sol.flatMap(p => p.map(i => { const [x, y] = tubeAt(i, q.t.length, q.lie); return [[x + .6, y + 2]]; })), max: 62,
  down(v, x, y) {
    const { q, s, g } = v, n = q.t.length; let i = -1; for (let j = 0; j < n; j++) { const [X, Y] = tubeAt(j, n, v.lie); if (x > X - .2 && x < X + 1.4 && y > Y - .9 && y < Y + 4.6) i = j; } if (i < 0) { s.sel = -1; return; } if (shut(q, s.t, i)) { s.no = v.T; g.sfx('pass', { vol: .6 }); return; } if (s.sel < 0) { if (!s.t[i].length || full(s.t[i])) return; s.sel = i; s.at[i] = v.T; g.sfx('pick'); g.buzz('click'); return; }
    const a = s.sel, was = s.t.some(full); s.sel = -1; s.at[a] = v.T; if (a === i) return; const h = s.t[a].at(-1), k = pour(s.t[a], s.t[i]); if (k) { s.hid[a] = Math.min(s.hid[a], Math.max(0, s.t[a].length - 1)); s.pour = { a, i, k, h, t: v.T }; g.sfx('drop', { rate: .8 + k * .1 }); g.buzz('click'); if (full(s.t[i])) { g.note(9); if (!was && q.lock >= 0) { s.open = v.T; g.sfx('zap', { vol: .5 }); } } } else if (s.t[i].length && !full(s.t[i])) { s.sel = i; s.at[i] = v.T; g.sfx('pick'); } else g.sfx('pass', { vol: .6 });
  },
  play(c, q, s, v) {
    const n = q.t.length; s.t.forEach((t, i) => {
      let [x, y] = tubeAt(i, n, v.lie); x *= 10; y *= 10; const no = shut(q, s.t, i), k = ease.out(v.k(s.at[i], .13)), up = (s.sel === i ? k : s.at[i] ? 1 - k : 0) * 6, P = s.pour, f = P && P.i === i ? ease.out(v.k(P.t, .22)) : 1; y -= up; if (no && s.no) x += Math.sin(v.k(s.no, .3) * 18) * (1 - v.k(s.no, .3));
      c.save(); c.beginPath(); c.roundRect(x, y - 1, 12, 41.5, [2, 2, 6, 6]); c.fillStyle = no ? T.cell : T.panel; c.fill(); c.clip(); t.forEach((h, j) => { const late = f < 1 && j >= t.length - P.k, z = late ? clamp(f * P.k - (j - t.length + P.k), 0, 1) : 1, hid = j < s.hid[i]; if (z > 0) { c.fillStyle = hid ? T.dark ? '#4A515C' : '#A9AFBA' : COL[h]; c.fillRect(x, y + 40.5 - j * 9.6 - 9.6 * z, 12, 9.6 * z + .2); if (hid) text(c, '?', x + 6, y + 40.5 - j * 9.6 - 4.6, 6, T.dark ? T.sub : '#fff', { w: 800 }); } }); if (t.length) { c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + 1.8, y + 40.5 - t.length * 9.6, 1.8, t.length * 9.6 - 6); } c.restore();
      c.strokeStyle = s.sel === i ? T.ink : full(t) ? COL[t[0]] : T.line; c.lineWidth = 1; c.beginPath(); c.roundRect(x, y - 1, 12, 41.5, [2, 2, 6, 6]); c.stroke(); if (no) { c.strokeStyle = T.sub; c.lineWidth = 1.5; c.beginPath(); c.arc(x + 6, y + 18, 2.4, Math.PI, 0); c.stroke(); box(c, x + 2.4, y + 18, 7.2, 6, 1.4, T.sub); }
    });
  },
});

/* ---------- Les liens ---------- */
const linked = (q, k, p) => { const a = q.s[k][0], b = q.s[k].at(-1); return p.length > 1 && (p[0] === a && p.at(-1) === b || p[0] === b && p.at(-1) === a) && q.stars.every(([i, o]) => o !== k || p.includes(i)); };
/** Dans quel sens un trait passe sur le pont : 1 à plat, 0 debout. */
const flat = (p, j, n) => Math.abs(p[j] - p[j - 1]) < n;
export const liens = mur({
  id: 'liens', keep: ['p'], flip: true, name: 'Les liens', rule: 'Relie les points de même couleur sans croiser les traits. Le premier prend la grille.', slow: 20, fast: 9, title: 'Deux par deux, sans croiser', max: 74,
  twist: { pont: 'Deux traits se croisent sur le pont', stars: 'Ramasse les étoiles en route', plein: 'Remplis aussi toutes les cases' },
  how: 'Pars d\'un point et glisse jusqu\'à l\'autre point de la même couleur. Deux traits ne se croisent jamais : passer sur un trait le coupe. Les pierres grises barrent la route. Des grilles rares ajoutent un pont, des étoiles à ramasser, ou demandent de tout remplir.',
  art: O(4, 4, 3, 'R') + O(20, 11, 3, 'R') + O(4, 20, 3, 'B') + O(20, 20, 3, 'B') + L('M4 4H12V11H20', 'R', 2.6) + L('M4 20V13H6.5V20H20', 'B', 2.6),
  make(r, lv, x = null) {
    const d = rank(lv), n = 4 + d; for (let turn = 0; ; turn++) {
      const pont = x === 'pont' && turn < 900, k = 3 + d + (pont ? 1 : 0), m = [0, 1, 3][d]; if (pont && n < 5 && turn > 700) x = null; const l = tourOf(r, n), cut = [], w = []; let left = n * n - m; for (let j = 0; j < k; j++) { const rest = (k - j - 1) * 3, z = j === k - 1 ? left : clamp(3 + r.int(Math.max(1, Math.round(left / (k - j) * 1.7) - 2)), 3, Math.max(3, left - rest)); cut.push(z); left -= z; } if (left) continue;
      const gap = Array(k + 1).fill(0); for (let j = 0; j < m; j++) gap[r.int(k + 1)]++; let a = 0; let s = cut.map((z, j) => { w.push(...l.slice(a, a += gap[j])); return l.slice(a, a += z); }); w.push(...l.slice(a)); if (Math.max(...gap) > 2) continue; let bridge = -1;
      // Le pont : deux traits qui s'arrêtent de part et d'autre d'un troisième n'en font plus qu'un, qui passe dessus.
      if (pont) { const o = []; s.forEach((p, a) => p.forEach((c, j) => { if (!j || j === p.length - 1 || p[j + 1] - c !== c - p[j - 1]) return; const v = flat(p, j, n) ? n : 1; if (v === 1 && (c % n === 0 || c % n === n - 1)) return; const e = i => s.findIndex((t, b) => b !== a && (t[0] === i || t.at(-1) === i)), A = e(c - v), B = e(c + v); if (c - v >= 0 && c + v < n * n && A >= 0 && B >= 0 && A !== B) o.push([c, v, A, B]); })); if (!o.length) continue; const [c, v, A, B] = r.pick(o), h = s[A].at(-1) === c - v ? s[A] : [...s[A]].reverse(), t = s[B][0] === c + v ? s[B] : [...s[B]].reverse(); if (h.at(-1) !== c - v || t[0] !== c + v) continue; s = [...s.filter((_, i) => i !== A && i !== B), [...h, c, ...t]]; bridge = c; }
      if (!s.every(p => { const [X, Y] = [p[0] % n, p[0] / n | 0], b = p.at(-1); return Math.abs(b % n - X) + Math.abs((b / n | 0) - Y) > 1; })) continue; const stars = [];
      if (x === 'stars') { s.forEach((p, k) => { if (p.length > 4 && stars.length < 2 + d) stars.push([p[1 + r.int(p.length - 2)], k]); }); if (stars.length < 2) continue; } return { n, s, w, x: x === 'pont' && bridge < 0 ? null : x, bridge, stars, h: [...r.shuffle(HUES.slice(0, 6)), HUES[6]].slice(0, s.length) };
    }
  },
  start: q => ({ p: q.s.map(() => []), on: -1 }), size: q => [q.n, q.n], done: v => v.s.p.every((p, k) => linked(v.q, k, p)) && (v.q.x !== 'plein' || new Set(v.s.p.flat()).size === v.q.n ** 2 - v.q.w.length), solve: q => q.s.map(p => p.map(i => ctr(i, q.n))),
  down(v, x, y) { const { q, s, g } = v; if (!inside(x, y, q.n)) return; const i = (y | 0) * q.n + (x | 0), e = q.s.findIndex(p => p[0] === i || p.at(-1) === i); if (e >= 0) { s.p[e] = [i]; s.on = e; } else { const k = s.p.findIndex(p => p.includes(i)); if (k < 0) return; s.p[k].length = s.p[k].indexOf(i) + 1; s.on = k; } g.sfx('pick'); g.buzz('click'); },
  move(v, x, y) {
    const { q, s, g } = v, { n } = q; if (s.on < 0) return; x = clamp(x, 0, n - .01); y = clamp(y, 0, n - .01); const p = s.p[s.on], ends = [q.s[s.on][0], q.s[s.on].at(-1)]; for (let z = 0; z < 12; z++) {
      const a = p.at(-1), X = (x | 0) - a % n, Y = (y | 0) - (a / n | 0); if (!X && !Y) return;
      const go = (dx, dy) => {
        const b = a + dx + dy * n; if (p.at(-2) === b) { p.pop(); return true; } if (p.length > 1 && ends.includes(a)) return false; if (a === q.bridge && (p.length < 2 || b - a !== a - p.at(-2))) return false; if (p.includes(b)) { p.length = p.indexOf(b) + 1; return true; } if (q.w.includes(b) || q.s.some((o, k) => k !== s.on && (o[0] === b || o.at(-1) === b))) return false;
        const k = s.p.findIndex((o, k) => k !== s.on && o.includes(b) && !(b === q.bridge && flat(o, o.indexOf(b), n) !== !!dx)); if (k >= 0) { s.p[k].length = s.p[k].indexOf(b); if (s.p[k].length < 2) s.p[k] = []; g.sfx('slice', { vol: .4 }); } p.push(b); if (ends.includes(b)) { g.note(5 + s.on, { vol: .8 }); g.buzz('heavy'); } else if (q.stars.some(e => e[0] === b && e[1] === s.on)) { g.note(8, { vol: .7 }); g.buzz('click'); } else { g.sfx('tick', { vol: .4, rate: 1 + p.length * .03 }); g.buzz('tick'); } return true;
      }; const h = Math.abs(X) >= Math.abs(Y); if (!(h ? go(Math.sign(X), 0) || Y && go(0, Math.sign(Y)) : go(0, Math.sign(Y)) || X && go(Math.sign(X), 0))) return;
    }
  },
  up(v) { v.s.on = -1; },
  play(c, q, s, v) {
    const n = q.n; for (let i = 0; i < n * n; i++) { const [x, y] = mid(i, n), k = s.p.findIndex(p => p.length > 1 && p.includes(i)); if (q.w.includes(i)) { bk(c, x - 4.4, y - 4.4, 8.8, 8); continue; } box(c, x - 4.7, y - 4.7, 9.4, 9.4, 1.5, face(v)); if (i === q.bridge) { for (const [a, b] of [[0, 1], [1, 0]]) for (const e of [-1, 1]) path(c, [[x + (a ? -4.2 : 2.5 * e), y + (b ? -4.2 : 2.5 * e)], [x + (a ? 4.2 : 2.5 * e), y + (b ? 4.2 : 2.5 * e)]], T.sub, .7); continue; } if (k >= 0) { const a = c.globalAlpha; c.globalAlpha = a * .22; box(c, x - 4.7, y - 4.7, 9.4, 9.4, 1.5, COL[q.h[k]]); c.globalAlpha = a; } }
    s.p.forEach((p, k) => p.length > 1 && path(c, p.map(i => mid(i, n)), COL[q.h[k]], 3.2)); for (const [i, k] of q.stars) { const [x, y] = mid(i, n), on = s.p[k].includes(i); star(c, x, y, on ? 2.3 : 3, on ? inkOn(q.h[k]) : COL[q.h[k]]); }
    q.s.forEach((p, k) => { const ok = linked(q, k, s.p[k]); for (const i of [p[0], p.at(-1)]) { const [x, y] = mid(i, n); dot(c, x, y, ok ? 3.5 : 3.1, COL[q.h[k]]); if (!ok) dot(c, x, y, 1.1, inkOn(q.h[k])); } });
  },
});

/* ---------- Le chemin ---------- */
export const chemin = mur({
  id: 'chemin', keep: ['l'], flip: true, name: 'Le chemin', rule: 'Passe par toutes les cases, d\'un seul trait, avant les autres.', slow: 13, fast: 5.5, title: 'Partout, une seule fois', max: 74,
  twist: { steps: 'Les nombres dans l\'ordre', turns: 'Sors dans le sens des flèches', doors: 'Une porte mène à l\'autre' },
  how: 'Pars de ton bloc et glisse de case en case. Il faut toutes les remplir sans repasser deux fois. Reviens sur tes pas pour corriger. Des grilles rares ajoutent des nombres à prendre dans l\'ordre, des flèches qui imposent la sortie, ou deux portes reliées.',
  art: Q(1.5, 1.5, 6.4, 'R') + Q(8.8, 1.5, 6.4, 'P') + Q(16, 1.5, 6.4, 'P') + Q(16, 8.8, 6.4, 'P') + Q(8.8, 8.8, 6.4, 'P') + Q(8.8, 16, 6.4, 'G') + Q(16, 16, 6.4, 'G') + L('M4.7 4.7H19.2V12H12', 'K', 2),
  make(r, lv, x = null) {
    const d = rank(lv), n = 4 + d; for (; ;) {
      let l = tourOf(r, n); if (r() < .5) l.reverse(); const q = { n, x, num: [], way: {}, door: [] }, k = Math.round(n * n * r.range(.74, .92)); if (x === 'doors') { const z = n * n - k + 1, i = 3 + r.int(k - 7), j = i + z, [a, b] = [l[i], l[j]]; if (b === undefined || Math.abs(a % n - b % n) + Math.abs((a / n | 0) - (b / n | 0)) < 2) continue; l = [...l.slice(0, i + 1), ...l.slice(j)]; q.door = [a, b]; } else l = l.slice(0, k); q.l = l;
      if (x === 'steps') { const m = 3 + d; q.num = Array.from({ length: m }, (_, j) => l[Math.min(l.length - 1, Math.max(1, Math.round((j + .5 + r.range(-.25, .25)) * (l.length - 1) / m)))]); if (new Set(q.num).size < m) continue; } if (x === 'turns') for (const j of r.shuffle([...Array(l.length - 2).keys()]).slice(0, 3 + d)) q.way[l[j + 1]] = near(l[j + 1], n).indexOf(l[j + 2]); return q;
    }
  },
  start: q => ({ l: [q.l[0]], t: [], off: false }), size: q => [q.n, q.n], done: v => v.s.l.length === v.q.l.length, solve(q) { const j = q.door.length ? q.l.indexOf(q.door[1]) : 0; return (j ? [q.l.slice(0, j), q.l.slice(j)] : [q.l]).map(l => l.map(i => ctr(i, q.n))); },
  down(v, x, y) { const { q, s, g } = v; s.off = false; if (!inside(x, y, q.n)) return; const i = (y | 0) * q.n + (x | 0), j = s.l.indexOf(i); if (j >= 0) { if (j < s.l.length - 1) g.sfx('swish', { vol: .4 }); s.l.length = j + 1; if (q.door.includes(i) && !q.door.includes(s.l.at(-2))) this.jump(v, i); } else this.move(v, x, y); },
  /** Une porte : on ressort par l'autre, et le doigt repart de là. */
  jump(v, i) { const { q, s, g } = v, o = q.door[1 - q.door.indexOf(i)]; if (s.l.includes(o)) return; s.l.push(o); s.t[o] = v.T; s.off = true; g.sfx('zap', { vol: .5 }); g.buzz('click'); },
  move(v, x, y) {
    const { q, s, g } = v; if (s.off) return; x = clamp(x, 0, q.n - .01); y = clamp(y, 0, q.n - .01); for (let z = 0; z < 8; z++) {
      const a = s.l.at(-1), X = (x | 0) - a % q.n, Y = (y | 0) - (a / q.n | 0); if (!X && !Y) return;
      const go = (dx, dy) => { const b = a + dx + dy * q.n; if (s.l.at(-2) === b) { s.l.pop(); g.sfx('tap', { vol: .4, rate: .8 }); return true; } if (!q.l.includes(b) || s.l.includes(b)) return false; const m = q.num.indexOf(b); if (q.way[a] !== undefined && near(a, q.n)[q.way[a]] !== b || m > 0 && !s.l.includes(q.num[m - 1])) { if (v.T - (s.no ?? -9) > .5) { g.sfx('pass', { vol: .5 }); g.buzz('tick'); } s.no = v.T; s.bad = m > 0 ? b : a; return false; } s.l.push(b); s.t[b] = v.T; g.note(Math.min(14, Math.round(s.l.length * 14 / q.l.length)), { vol: .45 }); g.buzz('tick'); if (q.door.includes(b)) this.jump(v, b); return true; };
      const h = Math.abs(X) >= Math.abs(Y); if (!(h ? X && go(Math.sign(X), 0) || Y && go(0, Math.sign(Y)) : go(0, Math.sign(Y)) || X && go(Math.sign(X), 0)) || s.off) return;
    }
  },
  arrow(v, d) { v.s.off = false; const i = v.s.l.at(-1); this.move(v, i % v.q.n + DIR[d][0] + .5, (i / v.q.n | 0) + DIR[d][1] + .5); },
  play(c, q, s, v) {
    const n = q.n, INK = inkOn(v.col); for (const i of q.l) { const [x, y] = mid(i, n), on = s.l.includes(i), z = 4.65 * (on ? .8 + .2 * v.pop(s.t[i]) : 1); box(c, x - z, y - z, z * 2, z * 2, 1.6, on ? COL[v.col] : face(v)); }
    const cut = q.door.length ? s.l.findIndex((i, j) => j && q.door.includes(i) && q.door.includes(s.l[j - 1])) : -1; for (const l of cut < 0 ? [s.l] : [s.l.slice(0, cut), s.l.slice(cut)]) path(c, l.map(i => mid(i, n)), INK, 1.7); const [a, b] = mid(s.l[0], n); dot(c, a, b, 2, INK); const [x, y] = mid(s.l.at(-1), n); if (s.l.length < q.l.length) { dot(c, x, y, 2.6, INK); dot(c, x, y, 1.5, COL[v.col]); }
    for (const i of q.door) { const [x, y] = mid(i, n); c.strokeStyle = COL[v.col === 6 ? 7 : 6]; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 3.3, 0, 7); c.stroke(); } const no = v.k(s.no, .35); q.num.forEach((i, j) => { let [x, y] = mid(i, n); const on = s.l.includes(i); if (s.bad === i) x += Math.sin(no * 18) * (1 - no); dot(c, x, y, 3.1, on ? COL[v.col] : T.ink); text(c, String(j + 1), x, y + .2, 4.4, on ? INK : T.bg, { w: 800 }); });
    for (const i in q.way) { let [x, y] = mid(+i, n); const on = s.l.includes(+i), z = s.bad === +i ? 1 + .3 * (1 - no) : 1; c.save(); c.translate(x, y); c.rotate(q.way[i] * Math.PI / 2); c.scale(z, z); c.fillStyle = on ? INK : T.ink; c.beginPath(); c.moveTo(0, -4); c.lineTo(2.6, -.6); c.lineTo(-2.6, -.6); c.closePath(); c.fill(); if (!on) c.fillRect(-.8, -.8, 1.6, 4); c.restore(); }
  },
});

/* ---------- Le taquin ---------- */
const swapT = (g, i) => { const z = g.indexOf(0), a = i % 3, b = i / 3 | 0, x = z % 3, y = z / 3 | 0; if (i === z || a !== x && b !== y) return null; const o = [...g], d = a === x ? Math.sign(b - y) * 3 : Math.sign(a - x), l = []; for (let k = z; k !== i; k += d) { o[k] = o[k + d]; l.push(k); } o[i] = 0; return [o, l, d]; };
const GOALS = { snail: [1, 2, 3, 8, 0, 4, 7, 6, 5], back: [8, 7, 6, 5, 4, 3, 2, 1, 0], hues: [1, 1, 1, 2, 2, 2, 3, 3, 0] }, TINT = [null, 1, 3, 2];
export const taquin = mur({
  id: 'taquin', keep: ['g'], name: 'Le taquin', rule: 'Glisse les pièces pour refaire le modèle, avant les autres.', slow: 21, fast: 9, redo: true, title: 'De un à huit',
  twist: { snail: 'En escargot', hues: 'Chaque ligne a sa couleur', back: 'De huit à un' },
  how: 'Une case est vide : touche une pièce de sa ligne ou de sa colonne et elle glisse. Remets les nombres dans l\'ordre, de un à huit, avec le trou en bas à droite. Des grilles rares changent le modèle, dessiné à côté : en escargot, à l\'envers, ou une couleur par ligne.',
  art: Q(1.5, 1.5, 6.4, 'B') + Q(8.8, 1.5, 6.4, 'B') + Q(16, 1.5, 6.4, 'B') + Q(1.5, 8.8, 6.4, 'B') + Q(16, 8.8, 6.4, 'R') + Q(8.8, 8.8, 6.4, 'B') + Q(1.5, 16, 6.4, 'B') + Q(8.8, 16, 6.4, 'B'),
  make(r, lv, x = null) { const goal = GOALS[x] ?? [1, 2, 3, 4, 5, 6, 7, 8, 0]; for (; ;) { let g = [...goal], was = -1; const sol = []; for (let k = [5, 9, 14][rank(lv)] + lv % 3 * 2; k;) { const z = g.indexOf(0), j = z + r.pick([1, -1, 3, -3]); if (j < 0 || j > 8 || j === was || Math.abs(j % 3 - z % 3) + Math.abs((j / 3 | 0) - (z / 3 | 0)) !== 1) continue; g = swapT(g, j)[0]; sol.unshift(z); was = z; k--; } if (g.filter((n, i) => n && n !== goal[i]).length > 2) return { g, sol, goal, x }; } },
  start: q => ({ g: [...q.g], mv: [], d: 0, t: -9 }), size: (q, lie) => q.x ? lie ? [4.5, 3] : [3, 4.35] : [3, 3], crop: () => [0, 0, 3, 3], done: v => v.s.g.every((n, i) => n === v.q.goal[i]), solve: q => q.sol.map(i => [ctr(i, 3)]), level: 1, max: 96,
  down(v, x, y) { const { s, g } = v; if (!inside(x, y, 3)) return; const o = swapT(s.g, (y | 0) * 3 + (x | 0)); if (!o) return; [s.g, s.mv, s.d] = o; s.t = v.T; g.sfx('place', { vol: .5 }); g.buzz('click'); }, arrow(v, d) { const z = v.s.g.indexOf(0), x = z % 3 - DIR[d][0], y = (z / 3 | 0) - DIR[d][1]; this.down(v, x + .1, y + .1); },
  play(c, q, s, v) {
    box(c, -.9, -.9, 31.8, 31.8, 3.2, T.cell); const k = 1 - ease.out(v.k(s.t, .11)), col = n => q.x === 'hues' ? TINT[n] : v.col; s.g.forEach((n, i) => { if (!n) return; let [x, y] = mid(i, 3); if (s.mv.includes(i)) { x += (s.d % 3 ? Math.sign(s.d) : 0) * 10 * k; y += (s.d % 3 ? 0 : Math.sign(s.d)) * 10 * k; } if (q.x === 'hues') { bk(c, x - 4.6, y - 4.6, 9.2, TINT[n]); return; } const ok = n === q.goal[i]; box(c, x - 4.6, y - 4.6, 9.2, 9.2, 1.8, ok ? COL[v.col] : T.panel); text(c, String(n), x, y + .3, 5, ok ? inkOn(v.col) : T.ink, { w: 800 }); });
    if (!q.x) return; const [X, Y] = v.lie ? [33.4, 9.2] : [9, 33.2], z = 3.7; q.goal.forEach((n, i) => { const x = X + i % 3 * 4, y = Y + (i / 3 | 0) * 4; box(c, x, y, z, z, .8, n ? q.x === 'hues' ? COL[col(n)] : T.sub : T.line); if (n && q.x !== 'hues') text(c, String(n), x + z / 2, y + z / 2 + .1, 2.4, T.bg, { w: 800 }); });
  },
});

/* ---------- Bouchon ----------
 * Niveaux du plus facile au plus dur : pour chaque bloc, colonne, ligne, longueur, sens ; puis une solution. */
const JAMS = '02202420103031213320 243409|022020213021452034203221 435609|22200421332010204031 244807|022014203131422104210020 273309|02203420413101202131 12274709|0220423103311321322151314021 16435709|0220212110203530043051210520 24145409|02202221303151210120 13283409|222014203520503140214231 24385607|02203221222152210421413113313020 1623335709|02205131303121213520 1734432809|02203520222152214231313020200021 1426364609|02200320202125301420412132315121 3354667409|0220413133215231352015200420 3654441709|1220132124215031312105203530 2444643808|022020305231033042210421243021213120 162664467409|022044214121302000211020 064654342408|22201321513101204131342144200321 045163274708|022022215131242025202130052032210321 273456137609|02203121222103210021052030302430 230634731708|02201520542131314121132135205221 447324663709|22201031142125203320403145204420 24334463735807|022031312021412014213420532140200020 64561734746309|1220343040313221242101215021 33540441132809|22201120522124214420033140310020 03142331436809|222024212020132040313420 03233411544809|122052213131253014210320 13245944332808|0220242043212530313004205321002120213221 8743226217869609|2220232152214131032001200020352034302030 0374961283263709|022000204420342150214131302024211421 3371234857663309|02200421243015300021522123203031 0613233453647808|122041312020133123205121003134303121 2454840633731707|0220412153214020322111202221433130211430 549446863114638409|02204021212034200321513132210021142035204221 06244457638434a608|1220302124204031232002210421133144200020 067396536323833807|02203121042100205231342020201420232040310130 062346745498671408|12202420442030201320023114214120422132211021 36549306466313238607|02201321303151312420 47280712042342273708|022044204131202113210520322145202421 63074203831173278609|122040312421442021200021522123201321 04638673233318462309|0220412114213121203125205131243013200120 1434567684480843746706|022053313221242003202031253014214221 1423366658830854641606|022024203131202114214231 5417270741042312275708|022053314020253033201420512121313121 225464143677840874341606|12202421352031201321322142213430013105201021 143653968704120744736607'.split('|').map(s => { const [a, b] = s.split(' '); return { l: a.match(/..../g).map(c => c.split('').map(Number)), sol: b.match(/../g).map(m => [parseInt(m[0], 36), +m[1] - 5]) }; });
const taken = (q, s, no) => { const g = new Uint8Array(36); q.l.forEach(([x, y, n, d], i) => { if (i === no) return; for (let k = 0; k < n; k++) { const X = d ? x : Math.round(s.p[i]) + k, Y = d ? Math.round(s.p[i]) + k : y; if (X < 6) g[Y * 6 + X] = 1; } }); return g; }, room = (q, s, i) => { const [x, y, n, d] = q.l[i], g = taken(q, s, i), p = Math.round(s.p[i]), free = k => d ? !g[k * 6 + x] : !g[y * 6 + k]; let a = p, b = p; while (a > 0 && free(a - 1)) a--; while (b + n < 6 && free(b + n)) b++; return [a, b]; };
const first = q => q.l.map(c => c[3] ? c[1] : c[0]);
/** Quand un bloc poussé file jusqu'au bout, la solution n'est plus la même : on la cherche, ou on prend un autre bouchon. */
const rush = q => { const a = first(q), from = new Map([[a.join(''), null]]), l = [a]; for (const p of l) { if (l.length > 1200) return null; if (p[0] >= 4) { const o = []; let k = p.join(''); while (from.get(k)) { const [w, i, m] = from.get(k); o.unshift([i, m]); k = w; } return o; } const g = new Uint8Array(36); q.l.forEach(([x, y, n, d], i) => { for (let k = 0; k < n; k++) g[d ? (p[i] + k) * 6 + x : y * 6 + p[i] + k] = 1; }); for (let i = 0; i < p.length; i++) { const [x, y, n, d] = q.l[i], on = k => k >= 0 && k < 6 && !g[d ? k * 6 + x : y * 6 + k]; let a = p[i], b = p[i]; while (on(a - 1)) a--; while (on(b + n)) b++; for (const e of [a, b]) if (e !== p[i]) { const n = [...p]; n[i] = e; const k = n.join(''); if (!from.has(k)) { from.set(k, [p.join(''), i, e - p[i]]); l.push(n); } } } } return null; };
export const bouchon = mur({
  id: 'bouchon', keep: ['p'], name: 'Bouchon', rule: 'Pousse les blocs pour ouvrir la sortie au tien. Le premier sorti prend la grille.', slow: 21, fast: 9.5, redo: true, title: 'Fais sortir ton bloc', max: 62,
  twist: { count: (q, s) => s.about ? 'Tes coups sont comptés' : s.left > 0 ? `Encore ${s.left} coup${s.left > 1 ? 's' : ''}` : 'Plus de coups', ice: 'Un bloc poussé file au bout' },
  how: 'Les blocs glissent, chacun dans son sens. Fais de la place pour que le tien, celui qui a deux yeux, sorte par la flèche. Des grilles rares comptent tes coups, ou posent les blocs sur la glace : poussés, ils filent jusqu\'au bout.',
  art: '<rect x="1.500" y="9" width="12" height="6" rx="1.600" fill="#C5402D"/><rect x="15" y="2" width="6.500" height="13.500" rx="1.600" fill="#2C54A6"/><rect x="2" y="17" width="13" height="5.500" rx="1.600" fill="#E4AE33"/><rect x="2" y="1.500" width="11" height="5.500" rx="1.600" fill="#8D9299"/>' + O(8.6, 11.6, 1.2, 'K') + O(11.4, 11.6, 1.2, 'K'),
  make(r, lv, x = null) { const [a, b] = [[0, 13], [11, 29], [27, 48]][rank(lv)]; for (let z = 0; ; z++) { const J = JAMS[a + r.int(Math.min(b, JAMS.length) - a)], q = { l: J.l, sol: J.sol, x, mir: r() < .5 }; if (x === 'ice') { J.ice ??= [rush(q)]; [q.sol] = J.ice; if (!q.sol) continue; } return q; } },
  start: q => ({ p: first(q), on: -1, t: -9, i: -1, left: q.sol.length + 2 }), size: () => [6.5, 6], done: v => v.s.p[0] >= 4, X: (q, x) => q.mir ? 6.5 - x : x,
  solve(q) { const p = first(q); return q.sol.map(([i, m]) => { const [x, y, n, d] = q.l[i], a = p[i] + n / 2; p[i] += m; return (d ? [[x + .5, a], [x + .5, a + m]] : [[a, y + .5], [a + m, y + .5]]).map(([x, y]) => [this.X(q, x), y]); }); },
  down(v, x, y) { const { q, s, g } = v; x = this.X(q, x); if (!inside(x, y, 6)) return; const G = [...q.l.keys()].find(i => { const [X, Y, n, d] = q.l[i], p = s.p[i]; return d ? (x | 0) === X && y >= p && y < p + n : (y | 0) === Y && x >= p && x < p + n; }); if (G === undefined) return; s.on = G; s.was = s.p[G]; s.by = (q.l[G][3] ? y : x) - s.p[G]; s.room = room(q, s, G); g.sfx('pick', { vol: .5 }); g.buzz('tick'); },
  move(v, x, y) { const { q, s, g } = v; if (s.on < 0) return; x = this.X(q, x); const p = (q.l[s.on][3] ? y : x) - s.by, a = Math.round(s.p[s.on]); if (q.x === 'ice') { const m = p - s.p[s.on]; if (Math.abs(m) < .3) return; const e = s.room[m > 0 ? 1 : 0]; if (e === s.p[s.on]) return; s.i = s.on; s.from = s.p[s.on]; s.t = v.T; s.p[s.on] = e; s.on = -1; g.sfx('swish', { vol: .5 }); g.buzz('click'); return; } s.p[s.on] = clamp(p, ...s.room); if (Math.round(s.p[s.on]) !== a) g.buzz('tick'); },
  up(v) { const { s, q } = v; if (s.on < 0) return; const p = s.p[s.on] = Math.round(s.p[s.on]); s.on = -1; v.g.sfx('place', { vol: .4 }); if (p !== s.was && q.x === 'count' && !--s.left && !this.done(v)) { v.oops(1300); v.s = this.start(q); } },
  play(c, q, s, v) {
    c.save(); if (q.mir) { c.translate(65, 0); c.scale(-1, 1); } box(c, -.8, -.8, 61.6, 61.6, 3, q.x === 'ice' ? T.dark ? '#22323A' : '#CFDDE3' : T.cell); c.fillStyle = T.bg; c.fillRect(59.5, 20.6, 6, 8.8); c.fillStyle = T.sub; c.beginPath(); c.moveTo(61, 21.8); c.lineTo(64.5, 25); c.lineTo(61, 28.2); c.closePath(); c.fill(); for (let i = 0; i < 36; i++) { const [x, y] = mid(i, 6); dot(c, x, y, .55, T.line); } const out = v.won ? ease.io(clamp((v.T - (v.wonAt ?? v.T - 1)) / .6, 0, 1)) : 0;
    q.l.forEach(([x, y, n, d], i) => { const p = (s.i === i ? lerp(s.from, s.p[i], ease.out(v.k(s.t, .16))) : s.p[i]) * 10, X = d ? x * 10 : p, Y = d ? p : y * 10, W = d ? 10 : n * 10, H = d ? n * 10 : 10, h = i ? [8, 5, 3, 7, 6][i % 5] : v.col, col = COL[i && h === v.col ? 4 : h]; c.save(); if (!i && out) { c.globalAlpha *= 1 - out; c.translate(out * 14, 0); } box(c, X + .5, Y + .5, W - 1, H - 1, 2, shade(col, -.2)); box(c, X + .5, Y + .5, W - 1, H - 2, 2, col); if (!i) for (const e of [11.5, 15.8]) { dot(c, X + e, Y + 4.3, 1.7, '#fff'); dot(c, X + e + .5, Y + 4.3, .85, '#16181D'); } c.restore(); }); c.restore();
  },
});

/* ---------- Le logigramme ---------- */
const runs = l => { const o = []; let k = 0; for (const v of [...l, 0]) if (v) k++; else if (k) { o.push(k); k = 0; } return o.length ? o : [0]; }, same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]), seq = n => Array.from({ length: n }, (_, i) => i);
/** Toutes les lignes possibles, rangées par indice : la clé vide les donne toutes. */
const LINES = {}; for (const n of [4, 5, 6]) { const m = LINES[n] = { '': [] }; for (let k = 0; k < 1 << n; k++) { const l = seq(n).map(i => k >> i & 1); m[''].push(l); (m[runs(l)] ??= []).push(l); } } const rowOf = (g, i, n) => g.slice(i * n, i * n + n), colOf = (g, i, n) => seq(n).map(k => g[k * n + i]);
/** Résout ligne par ligne, comme un joueur : une grille qui demande de deviner est refusée. Un indice absent vaut null ; mir : le dessin est symétrique. */
const logic = (n, R, C, mir) => { const g = Array(n * n).fill(-1); for (let more = true; more;) { more = false; for (let z = 0; z < 2 * n; z++) { const at = k => z < n ? z * n + k : k * n + z - n, ok = LINES[n][(z < n ? R[z] : C[z - n]) ?? ''].filter(l => l.every((v, k) => (g[at(k)] < 0 || g[at(k)] === v) && !(mir && z < n && l[n - 1 - k] !== v))); for (let k = 0; k < n; k++) if (g[at(k)] < 0 && ok.every(l => l[k] === ok[0][k])) { g[at(k)] = ok[0][k]; if (mir) g[(at(k) / n | 0) * n + n - 1 - at(k) % n] = ok[0][k]; more = true; } } } return !g.includes(-1); };
const num = (x, y, s, h) => `<text x="${x}" y="${y}" font-size="7.5" font-weight="800" text-anchor="middle" fill="${h}" font-family="Lexend,sans-serif">${s}</text>`;
const right = (q, s, z) => { const l = z < q.n ? q.R[z] : q.C[z - q.n], a = z < q.n ? rowOf(s.g, z, q.n) : colOf(s.g, z - q.n, q.n); return l ? same(l, runs(a)) : false; };
export const logigramme = mur({
  id: 'logigramme', keep: ['g'], flip: true, crop: q => [1.7, 1.7, q.n, q.n], name: 'Logigramme', rule: 'Les nombres disent combien de cases se suivent. Remplis les bonnes, avant les autres.', slow: 25, fast: 12, redo: true, title: 'Remplis les bonnes cases', max: 62,
  twist: { hole: 'Des indices manquent', mirror: 'Le dessin est symétrique' },
  how: 'Au bout de chaque ligne et de chaque colonne, des nombres : deux et un veut dire deux cases qui se suivent, puis une autre plus loin. Touche ou glisse pour remplir. Un nombre pâlit quand sa ligne est bonne. Des grilles rares cachent des indices ; tout se déduit quand même.',
  art: Q(9, 9, 6, 'K', 1) + Q(16, 9, 6, 'K', 1) + Q(9, 16, 6, 'G', 1) + Q(16, 16, 6, 'K', 1) + num(4.5, 14.5, 2, '#C5402D') + num(4.5, 21.5, 1, '#C5402D') + num(12, 6.5, 1, '#2C54A6') + num(19, 6.5, 2, '#2C54A6'),
  make(r, lv, x = null) { const n = 4 + rank(lv), p = n > 5 ? .6 : n > 4 ? .62 : .6; for (; ;) { const g = Array.from({ length: n * n }, () => r() < p ? 1 : 0); if (x === 'mirror') for (let i = 0; i < n * n; i++) if (i % n >= n / 2) g[i] = g[(i / n | 0) * n + n - 1 - i % n]; const R = seq(n).map(k => runs(rowOf(g, k, n))), C = seq(n).map(k => runs(colOf(g, k, n))); if ([...R, ...C].some(l => l.length > 3) || g.every(Boolean)) continue; if (x === 'mirror') for (let k = Math.ceil(n / 2); k < n; k++) C[k] = null; if (!logic(n, R, C, x === 'mirror')) continue; if (x === 'hole') { let k = 0; for (const z of r.shuffle(seq(2 * n))) { if (k > n - 3) break; const l = z < n ? R : C, i = z % n, o = l[i]; l[i] = null; if (logic(n, R, C)) k++; else l[i] = o; } if (!k) continue; } return { n, g, R, C, x }; } },
  start: q => ({ g: Array(q.n ** 2).fill(0), t: [], put: 1 }), size: q => [1.7 + q.n, 1.7 + q.n], done: v => v.s.g.every((o, i) => o === v.q.g[i]),
  solve(q) { const l = [], { n } = q; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (!q.g[y * n + x]) continue; let e = x; while (e < n - 1 && q.g[y * n + e + 1]) e++; l.push(e > x ? [[x + 2.2, y + 2.2], [e + 2.2, y + 2.2]] : [[x + 2.2, y + 2.2]]); x = e; } return l; },
  down(v, x, y) { const X = Math.floor(x - 1.7), Y = Math.floor(y - 1.7), { n } = v.q; v.s.put = -1; if (!inside(X, Y, n)) return; v.s.put = 1 - v.s.g[Y * n + X]; this.move(v, x, y); },
  move(v, x, y) { const { s, g, q } = v, X = Math.floor(x - 1.7), Y = Math.floor(y - 1.7), i = Y * q.n + X; if (s.put < 0 || !inside(X, Y, q.n) || s.g[i] === s.put) return; s.g[i] = s.put; s.t[i] = v.T; g.sfx(s.put ? 'place' : 'tap', { vol: .5 }); g.buzz('click'); },
  play(c, q, s, v) {
    const o = 17, { n } = q, w = n * 10; seq(n).forEach(i => { const a = right(q, s, i), b = right(q, s, n + i), R = q.R[i], C = q.C[i], y = o + i * 10 + 5.3; if (R) R.forEach((k, j) => text(c, String(k), o - 3.5 - (R.length - 1 - j) * 5, y, 6.4, a ? T.line : T.ink, { w: 800 })); else text(c, '?', o - 3.5, y, 6.4, T.sub, { w: 800 }); if (C) C.forEach((k, j) => text(c, String(k), o + i * 10 + 5, o - 3.8 - (C.length - 1 - j) * 5.4, 6.4, b ? T.line : T.ink, { w: 800 })); else if (q.x !== 'mirror') text(c, '?', o + i * 10 + 5, o - 3.8, 6.4, T.sub, { w: 800 }); });
    s.g.forEach((on, i) => { const [x, y] = mid(i, n), z = 4.65; box(c, o + x - z, o + y - z, z * 2, z * 2, 1.4, face(v)); const k = on ? v.pop(s.t[i]) : 0; if (k > 0) box(c, o + x - z * k, o + y - z * k, z * 2 * k, z * 2 * k, 1.4, v.won ? COL[v.col] : T.ink); }); if (q.x === 'mirror') { c.strokeStyle = COL[1]; c.lineWidth = .9; c.setLineDash([2.4, 2]); c.beginPath(); c.moveTo(o + w / 2, o - 12); c.lineTo(o + w / 2, o + w + 1); c.stroke(); c.setLineDash([]); }
  },
});
