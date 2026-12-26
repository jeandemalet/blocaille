// Culture, au plus vite : six jeux de questions, la même pour tous, le premier qui sait marque.
import { T, COL, text } from '../core/theme.js';
import { vif } from './vif.js';
import { k01, tip } from '../core/mini.js';
import { box } from '../core/kit.js';
import { DATES } from '../core/dates.js';
import { THEMES, PROV, EXPR, ORTHO, OPP, NEAR, BABY, FEMALE, CRIES, HOME, TWINS } from '../core/savoirs.js';
import { q as Q, o as O, p as P, l as L } from '../core/art.js';

/** Un texte sur autant de lignes qu'il faut, centré en (0, y), aussi gros que possible. */
const memo = new Map(), FONT = (w, s) => `${w} ${s}px Lexend, sans-serif`;
export function lines(c, s, w, h, max) {
  const id = s + '|' + Math.round(w) + '|' + Math.round(h) + '|' + max; if (memo.has(id)) return memo.get(id); if (memo.size > 400) memo.clear(); const W = s.split(' '); let out = null; c.save();
  for (let z = max; z >= 6; z--) { c.font = FONT(700, z); const l = []; let a = ''; for (const m of W) { const b = a ? a + ' ' + m : m; if (a && c.measureText(b).width > w) { l.push(a); a = m; } else a = b; } l.push(a); if (l.length * z * 1.16 <= h && l.every(e => c.measureText(e).width <= w)) { if (l.length > 1) { const all = c.measureText(s).width / l.length; let k = [], b = ''; for (const m of W) { const d = b ? b + ' ' + m : m; if (b && k.length < l.length - 1 && c.measureText(d).width > Math.min(w, all * 1.12)) { k.push(b); b = m; } else b = d; } k.push(b); if (k.length === l.length && k.every(e => c.measureText(e).width <= w)) { out = { z, l: k }; break; } } out = { z, l }; break; } }
  c.restore(); out ??= { z: 6, l: [s] }; memo.set(id, out); return out;
}
export const say = (c, s, w, h, max, ink, y = 0) => { const { z, l } = lines(c, s, w, h, max); l.forEach((e, i) => text(c, e, 0, y + (i - (l.length - 1) / 2) * z * 1.16 + 1, z, ink, { w: 700 })); };
export const lab = (c, q, i, s, ink, b) => say(c, q.o[i], b.w - 24, b.h - 16, Math.min(24, b.h * .4), ink);
/** Une bonne réponse, trois fausses. */
const quiz = m => vif({ cat: 'culture', flat: true, wide: true, gap: 1.6, n: q => q.o.length, good: (q, a) => a === q.k, solve: q => q.k, slow: 6.5, fast: 2.1, lab, play() { }, ...m });
const pack = (r, v, l) => { const o = r.shuffle([v, ...l]); return { o, k: o.indexOf(v) }; };
/** Vignette : une question, des réponses, un doigt qui trouve. */
const film = (ask, l, ok, C = 2) => [3.4, (c, t) => { text(c, ask, 50, 15, ask.length > 15 ? 9.5 : 12, T.ink, { w: 800 }); const N = Math.ceil(l.length / C), w = (94 - (C - 1) * 4) / C, h = (68 - (N - 1) * 4) / N; l.forEach((s, i) => { const x = 3 + i % C * (w + 4), y = 28 + (i / C | 0) * (h + 4), on = i === ok && t > 1.9; box(c, x, y, w, h, 5, on ? COL[2] : T.cell); c.save(); c.translate(x + w / 2, y + h / 2); say(c, s, w - 6, h - 4, C > 1 ? 10 : 11, on ? '#fff' : T.ink); c.restore(); }); const X = 3 + ok % C * (w + 4) + w / 2, Y = 28 + (ok / C | 0) * (h + 4) + h * .62; if (t > 1 && t < 2.5) tip(c, X, Y, k01(t, 1.6, 1.85)); }];

/* ---------- Avant, après ---------- */
const year = v => v < 0 ? `${-v} avant J.-C.` : String(v);
/** Deux grandes touches, et la valeur de chacune une fois la réponse donnée. */
const duel = m => quiz({ duo: true, slow: 6, fast: 2.2, gap: 2.4, lab: (c, q, i, s, ink, b, v) => { const on = v.end, h = b.h * (on ? .56 : .8); say(c, q.o[i], b.w - 28, h, Math.min(30, b.h * .3), ink, on ? -b.h * .13 : 0); if (on) text(c, q.v[i], 0, b.h * .3, Math.min(22, b.h * .22), ink, { w: 800 }); }, ...m });
export const avant = duel({
  id: 'avant', name: 'Avant, après', rule: 'Deux événements. Touche celui qui est arrivé en premier.',
  how: 'Pas besoin de connaître les dates par cœur, il suffit de savoir lequel est le plus ancien. Les années s\'affichent ensuite. Une erreur te bloque un instant.',
  art: L('M2 17.500H22', 'K', 2.400) + O(6, 17.500, 3, 'R') + O(18, 17.500, 3, 'B') + L('M6 11V4M3.200 6.500L6 3.500L8.800 6.500', 'R', 2.200),
  make(r) { let a, b; const near = r.range(8, 160); a = r.sac(DATES); for (let i = 0; i < 300; i++) { b = r.pick(DATES); const d = Math.abs(a[1] - b[1]); if (d >= 8 && (d < near + (a[1] < 1400 || b[1] < 1400 ? 900 : 0))) break; } if (a === b) b = DATES[(DATES.indexOf(a) + 9) % DATES.length]; return { o: [a[0], b[0]], v: [year(a[1]), year(b[1])], k: a[1] < b[1] ? 0 : 1 }; },
  title: () => 'Lequel en premier ?', demo: film('En premier ?', ['La tour Eiffel', 'La Bastille'], 1, 1),
});

/* ---------- Plus ou moins ---------- */
export const plusmoins = duel({
  id: 'plusmoins', name: 'Plus ou moins', rule: 'Le plus haut, le plus lourd, le plus peuplé : touche le bon des deux.',
  how: 'Un pays, une bête, une montagne ou un fleuve face à un autre. Les vrais chiffres s\'affichent ensuite. Une erreur te bloque un instant.',
  art: Q(2.500, 12, 8, 'B', 1.500) + Q(13.500, 4, 8, 'R', 1.500) + L('M3.500 5.500H9.500', 'K', 2.400) + L('M14.500 18H20.500M17.500 15V21', 'K', 2.400),
  make(r) { const [ask, gap, say, E] = r.sac(THEMES); let a = E[0], b = E[1], top = 1e9; for (let i = 0; i < 60; i++) { const x = r.pick(E), y = r.pick(E), d = Math.max(x[1], y[1]) / Math.min(x[1], y[1]); if (x !== y && d >= gap && (d < top || i < 1)) { const go = top < 1e9 && r() < .5; a = x; b = y; top = d; if (go) break; } } return { ask, o: [a[0], b[0]], v: [say(a[1]), say(b[1])], k: a[1] > b[1] ? 0 : 1 }; },
  title: q => q.ask, demo: film('Le plus lourd ?', ['Le rhinocéros', 'La girafe'], 0, 1),
});

/* ---------- Proverbes ---------- */
/** Un proverbe, ou une expression une fois sur trois. */
const head = v => v.split(' ')[0];
export const proverbes = quiz({
  id: 'proverbes', name: 'Proverbes', rule: 'Le début d\'un proverbe ou d\'une expression. Trouve la fin avant les autres.', col: true, slow: 5.5, fast: 1.9,
  how: 'Trois fins possibles, une seule est la vraie. Le premier qui la touche marque un point, une erreur te bloque un instant.',
  art: P('M2 4.500a2 2 0 0 1 2 -2H20a2 2 0 0 1 2 2V14a2 2 0 0 1 -2 2H12L7 21V16H4a2 2 0 0 1 -2 -2Z', 'B') + L('M6.500 7.500H17.500M6.500 11.500H13', 'P', 1.900),
  make(r) { if (r() < .36) { const [a, v] = r.sac(EXPR, 1), l = r.shuffle(EXPR.filter(e => e[1] !== v)), like = l.filter(e => head(e[1]) === head(v)); return { a, ...pack(r, v, [...like, ...l].filter((e, i, L) => L.indexOf(e) === i).slice(0, 2).map(e => e[1])) }; } const [a, v] = r.sac(PROV), neg = /^(ne |n')/.test(v), l = r.shuffle(PROV.filter(e => e[1] !== v && !(a === 'La nuit' && e[0].startsWith('La nuit')))), like = l.filter(e => /^(ne |n')/.test(e[1]) === neg); return { a, ...pack(r, v, [like[0][1], l.find(e => e !== like[0])[1]]) }; },
  title: q => q.a + '\u2026', demo: film('Pierre qui roule\u2026', ['vole un bœuf', 'n\'amasse pas mousse', 'fait son nid'], 1, 1),
});

/* ---------- Orthographe ---------- */
export const ortho = quiz({
  id: 'ortho', name: 'Orthographe', rule: 'Trois façons de l\'écrire, une seule est juste.', col: true, slow: 5, fast: 1.8,
  how: 'Un mot courant écrit de trois façons. Touche la bonne avant les autres. Une erreur te bloque un instant.',
  art: Q(2, 3, 20, 'P', 3) + L('M6 17L10.500 6.500L15 17M7.600 13.500H13.400', 'K', 2.200) + L('M14 19.500L16.500 21.800L22 15', 'R', 2.600),
  make(r) { const [v, a, b] = r.sac(ORTHO); return pack(r, v, [a, b]); }, title: () => 'Comment ça s\'écrit ?', demo: film('Lequel est juste ?', ['acceuil', 'accueil', 'acueil'], 1, 1),
});

/* ---------- Contraires ---------- */
const close = (a, b) => NEAR.some(g => g.some(w => a.includes(w)) && g.some(w => b.includes(w)));
export const contraires = quiz({
  id: 'contraires', name: 'Contraires', rule: 'Un mot s\'affiche. Trouve son contraire parmi les quatre.', slow: 5, fast: 1.7,
  how: 'Le premier qui touche le contraire marque un point. Une erreur te bloque un instant.',
  art: P('M12 2.500A9.500 9.500 0 0 0 12 21.500Z', 'K') + P('M12 2.500A9.500 9.500 0 0 1 12 21.500Z', 'Y'),
  make(r) { const z = r.int(3), l = OPP[z], p = r.sac(l, z), i = r.int(2), v = p[1 - i]; return { a: p[i], ...pack(r, v, r.shuffle(l.filter(e => e !== p && !close(e, p))).slice(0, 3).map(e => e[r.int(2)])) }; },
  title: q => q.a[0].toUpperCase() + q.a.slice(1), demo: film('Rapide', ['clair', 'lent', 'lourd', 'gai'], 1),
});

/* ---------- Animaux ---------- */
const KINDS = [[BABY, a => `Le petit ${a}`], [FEMALE, a => `La femelle ${a}`], [CRIES, a => `${a[0].toUpperCase() + a.slice(1)}\u2026`], [HOME, a => `La maison ${a}`]], twin = (a, b) => a === b || TWINS.some(l => l.includes(a) && l.includes(b));
export const animaux = quiz({
  id: 'animaux', name: 'Animaux', rule: 'Le petit de la laie, le cri du cerf, la femelle du lièvre : trouve le mot juste.', slow: 5.5, fast: 1.9,
  how: 'Le nom du petit, celui de la femelle, le verbe du cri ou la maison. Le premier qui touche le bon mot marque un point, une erreur te bloque un instant.',
  art: O(6, 8.500, 2.600, 'O') + O(12, 5.500, 2.800, 'O') + O(18, 8.500, 2.600, 'O') + P('M12 10.500C16 10.500 19 15 18 18.500C17 21.500 14.500 20 12 20S7 21.500 6 18.500C5 15 8 10.500 12 10.500Z', 'O'),
  make(r) { const z = [0, 0, 1, 2, 2, 3][r.int(6)], l = KINDS[z][0], p = r.sac(l, z), o = []; for (const e of r.shuffle([...l])) if (o.length < 3 && !twin(e[1], p[1]) && !o.some(x => twin(x, e[1])) && e[1] !== p[1]) o.push(e[1]); return { ask: KINDS[z][1](p[0]), ...pack(r, p[1], o) }; },
  title: q => q.ask, demo: film('Le petit de la laie', ['faon', 'marcassin', 'poulain', 'agneau'], 1),
});
export const SAVOIR = [avant, plusmoins, proverbes, ortho, contraires, animaux];
