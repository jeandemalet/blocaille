// Culture, au plus vite : six jeux de questions, la même pour tous, le premier qui sait marque.
import { T, COL, text } from '../core/theme.js';
import { vif } from './vif.js';
import { k01, tip } from '../core/mini.js';
import { box } from '../core/kit.js';
import { DATES } from '../core/dates.js';
import { OEUVRES } from '../core/oeuvres.js';
import { THEMES, PROV, EXPR, ORTHO, OPP, NEAR, BABY, FEMALE, MALE, GROUP, KIN, CRIES, HOME, TWINS } from '../core/savoirs.js';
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
  art: L('M2 17.5H22', 'K', 2.4) + O(6, 17.5, 3, 'R') + O(18, 17.5, 3, 'B') + L('M6 11V4M3.2 6.5L6 3.5L8.8 6.5', 'R', 2.2),
  make(r) { let a, b; const near = r.range(8, 160); a = r.sac(DATES); for (let i = 0; i < 300; i++) { b = r.pick(DATES); const d = Math.abs(a[1] - b[1]); if (d >= 8 && (d < near + (a[1] < 1400 || b[1] < 1400 ? 900 : 0))) break; } if (a === b) b = DATES[(DATES.indexOf(a) + 9) % DATES.length]; return { o: [a[0], b[0]], v: [year(a[1]), year(b[1])], k: a[1] < b[1] ? 0 : 1 }; },
  title: () => 'Lequel en premier ?', demo: film('En premier ?', ['La tour Eiffel', 'La Bastille'], 1, 1),
});

/* ---------- Plus ou moins ---------- */
export const plusmoins = duel({
  id: 'plusmoins', name: 'Plus ou moins', rule: 'Le plus haut, le plus lourd, le plus peuplé : touche le bon des deux.',
  how: 'Un pays, une bête, une montagne ou un fleuve face à un autre. Les vrais chiffres s\'affichent ensuite. Une erreur te bloque un instant.',
  art: Q(2.5, 12, 8, 'B', 1.5) + Q(13.5, 4, 8, 'R', 1.5) + L('M3.5 5.5H9.5', 'K', 2.4) + L('M14.5 18H20.5M17.5 15V21', 'K', 2.4),
  make(r) { const [ask, gap, say, E] = r.sac(THEMES); let a = E[0], b = E[1], top = 1e9; for (let i = 0; i < 60; i++) { const x = r.pick(E), y = r.pick(E), d = Math.max(x[1], y[1]) / Math.min(x[1], y[1]); if (x !== y && d >= gap && (d < top || i < 1)) { const go = top < 1e9 && r() < .5; a = x; b = y; top = d; if (go) break; } } return { ask, o: [a[0], b[0]], v: [say(a[1]), say(b[1])], k: a[1] > b[1] ? 0 : 1 }; },
  title: q => q.ask, demo: film('Le plus lourd ?', ['Le rhinocéros', 'La girafe'], 0, 1),
});

/* ---------- Proverbes ---------- */
/** Un proverbe, ou une expression une fois sur trois. */
const head = v => v.split(' ')[0];
export const proverbes = quiz({
  id: 'proverbes', name: 'Proverbes', rule: 'Le début d\'un proverbe ou d\'une expression. Trouve la fin avant les autres.', col: true, slow: 5.5, fast: 1.9,
  how: 'Trois fins possibles, une seule est la vraie. Le premier qui la touche marque un point, une erreur te bloque un instant.',
  art: P('M2 4.5a2 2 0 0 1 2 -2H20a2 2 0 0 1 2 2V14a2 2 0 0 1 -2 2H12L7 21V16H4a2 2 0 0 1 -2 -2Z', 'B') + L('M6.5 7.5H17.5M6.5 11.5H13', 'P', 1.9),
  make(r) { if (r() < .36) { const [a, v] = r.sac(EXPR, 1), l = r.shuffle(EXPR.filter(e => e[1] !== v && e[0] !== a)), like = l.filter(e => head(e[1]) === head(v)); return { a, ...pack(r, v, [...like, ...l].filter((e, i, L) => L.indexOf(e) === i).slice(0, 2).map(e => e[1])) }; } const [a, v] = r.sac(PROV), neg = /^(ne |n')/.test(v), l = r.shuffle(PROV.filter(e => e[1] !== v && !(a === 'La nuit' && e[0].startsWith('La nuit')))), like = l.filter(e => /^(ne |n')/.test(e[1]) === neg); return { a, ...pack(r, v, [like[0][1], l.find(e => e !== like[0])[1]]) }; },
  title: q => q.a + '\u2026', demo: film('Pierre qui roule\u2026', ['vole un bœuf', 'n\'amasse pas mousse', 'fait son nid'], 1, 1),
});

/* ---------- Qui a fait ça ? ---------- */
const WORKS = OEUVRES.flatMap(f => f.l.map(([v, w]) => ({ v, w, f })));
/** Un petit dessin par famille, sur une grille de 24. */
const SHAPE = {
  livre: 'M12 6C9.5 4 6 4 3 5V19C6 18 9.5 18 12 20C14.5 18 18 18 21 19V5C18 4 14.5 4 12 6ZM12 6V20', masque: 'M4 5C9 7 15 7 20 5V11C20 17 16 20 12 21C8 20 4 17 4 11ZM8 11H9.5M14.5 11H16M8 15C10 17 14 17 16 15', tableau: 'M3 4H21V20H3ZM3 16L9 10L13.5 14.5L16.5 12L21 16', statue: 'M12 3A3 3 0 1 0 12 9A3 3 0 1 0 12 3M7 16C7 11 17 11 17 16M5 16H19V21H5Z', film: 'M3 9H21V20H3ZM3 9L4 5L20 3L21 7M8 9L10 4.5M14 9L16 4', chanson: 'M12 3A3.5 3.5 0 0 1 15.5 6.5V11A3.5 3.5 0 0 1 8.5 11V6.5A3.5 3.5 0 0 1 12 3ZM5 11A7 7 0 0 0 19 11M12 18V21M8.5 21H15.5', note: 'M9 18A3 2.5 0 1 1 9 17.9V5L20 3V16A3 2.5 0 1 1 20 15.9', idee: 'M9 17C9 14 6 13 6 9A6 6 0 0 1 18 9C18 13 15 14 15 17ZM9.5 21H14.5', heros: 'M12 3L14.8 8.7L21 9.6L16.5 14L17.6 20.2L12 17.3L6.4 20.2L7.5 14L3 9.6L9.2 8.7Z', bulle: 'M3 4H21V16H12L7 21V16H3Z', maison: 'M3 21H21M5 21V10M10 21V10M14 21V10M19 21V10M3 10L12 3L21 10Z',
}, PATHS = {};
const sketch = (c, k, x, y, z, col) => { c.save(); c.translate(x, y); c.scale(z / 24, z / 24); c.translate(-12, -12); c.strokeStyle = col; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round'; c.stroke(PATHS[k] ??= new Path2D(SHAPE[k])); c.restore(); };
const card = (c, q, t, W, H) => { const u = Math.min(1, t / .22), k = .9 + .1 * u; c.save(); c.globalAlpha *= u; c.translate(W / 2, H / 2); c.scale(k, k); box(c, -W / 2, -H / 2, W, H, 7, T.panel); sketch(c, q.p, 0, -H / 2 + H * .24, H * .27, T.sub); c.translate(0, H * .16); say(c, q.v, W - 14, H * .52, 13, T.ink); c.restore(); };
export const auteur = quiz({
  id: 'auteur', name: 'Qui a fait ça ?', rule: 'Un livre, un tableau, une chanson, une invention. Trouve qui l\'a fait.', flat: false, slow: 6.5, fast: 2, size: lie => lie ? [110, 84] : [130, 74],
  how: 'Livres, films, chansons, tableaux, inventions, personnages, phrases célèbres : plus de trois cents œuvres, jamais les mêmes d\'une partie à l\'autre. Le premier qui touche le bon nom marque un point. Une erreur te bloque un instant.',
  art: Q(2, 3, 14, 'B', 2) + L('M5 13L8 9L10.5 11.5L13 8.5', 'P', 1.9) + P('M13 21C13 17 22 17 22 21Z', 'R') + O(17.5, 14.5, 3, 'R'),
  make(r) { const e = r.sac(WORKS, 0, 24), l = r.shuffle([...new Set(e.f.l.map(o => o[1]))].filter(w => w !== e.w)).slice(0, 3); return { ask: e.f.ask, p: e.f.k, v: e.v, ...pack(r, e.w, l) }; },
  title: q => q.ask, play: (c, q, t, v) => card(c, q, t, v.S.w, v.S.h),
});
const LOOK = { p: 'tableau', v: 'La Nuit étoilée' };
auteur.demo = [3.4, (c, t) => { c.save(); c.translate(3, 3); c.scale(.723, .723); card(c, LOOK, t + .1, 130, 64); c.restore(); ['Claude Monet', 'Vincent van Gogh', 'Pablo Picasso', 'Paul Cézanne'].forEach((s, i) => { const x = 3 + i % 2 * 48, y = 54 + (i >> 1) * 22, on = i === 1 && t > 1.9; box(c, x, y, 46, 20, 4.5, on ? COL[2] : T.cell); c.save(); c.translate(x + 23, y + 10); say(c, s, 41, 17, 8, on ? '#fff' : T.ink); c.restore(); }); if (t > 1 && t < 2.5) tip(c, 74, 68, k01(t, 1.6, 1.85)); }];

/* ---------- Orthographe ---------- */
export const ortho = quiz({
  id: 'ortho', name: 'Orthographe', rule: 'Trois façons de l\'écrire, une seule est juste.', col: true, slow: 5, fast: 1.8,
  how: 'Un mot courant écrit de trois façons. Touche la bonne avant les autres. Une erreur te bloque un instant.',
  art: Q(2, 3, 20, 'P', 3) + L('M6 17L10.5 6.5L15 17M7.6 13.5H13.4', 'K', 2.2) + L('M14 19.5L16.5 21.8L22 15', 'R', 2.6),
  make(r) { const [v, a, b] = r.sac(ORTHO); return pack(r, v, [a, b]); }, title: () => 'Comment ça s\'écrit ?', demo: film('Lequel est juste ?', ['acceuil', 'accueil', 'acueil'], 1, 1),
});

/* ---------- Contraires ---------- */
const close = (a, b) => NEAR.some(g => g.some(w => a.includes(w)) && g.some(w => b.includes(w)));
export const contraires = quiz({
  id: 'contraires', name: 'Contraires', rule: 'Un mot s\'affiche. Trouve son contraire parmi les quatre.', slow: 5, fast: 1.7,
  how: 'Le premier qui touche le contraire marque un point. Une erreur te bloque un instant.',
  art: P('M12 2.5A9.5 9.5 0 0 0 12 21.5Z', 'K') + P('M12 2.5A9.5 9.5 0 0 1 12 21.5Z', 'Y'),
  make(r) { const z = r.int(3), l = OPP[z], p = r.sac(l, z), i = r.int(2), v = p[1 - i]; return { a: p[i], ...pack(r, v, r.shuffle(l.filter(e => e !== p && !close(e, p))).slice(0, 3).map(e => e[r.int(2)])) }; },
  title: q => q.a[0].toUpperCase() + q.a.slice(1), demo: film('Rapide', ['clair', 'lent', 'lourd', 'gai'], 1),
});

/* ---------- Animaux ---------- */
const KINDS = [[BABY, a => `Le petit ${a}`], [FEMALE, a => `La femelle ${a}`], [CRIES, a => `${a[0].toUpperCase() + a.slice(1)}\u2026`], [HOME, a => `La maison ${a}`], [MALE, a => `Le mâle ${a}`], [GROUP, a => `Un groupe ${a}`], [KIN, a => `${a}, c'est un\u2026`]], twin = (a, b) => a === b || TWINS.some(l => l.includes(a) && l.includes(b));
export const animaux = quiz({
  id: 'animaux', name: 'Animaux', rule: 'Le petit de la laie, le cri du cerf, la femelle du lièvre : trouve le mot juste.', slow: 5.5, fast: 1.9,
  how: 'Le petit, la femelle, le mâle, le cri, la maison, le groupe ou la famille. Le premier qui touche le bon mot marque un point, une erreur te bloque un instant.',
  art: O(6, 8.5, 2.6, 'O') + O(12, 5.5, 2.8, 'O') + O(18, 8.5, 2.6, 'O') + P('M12 10.5C16 10.5 19 15 18 18.5C17 21.5 14.5 20 12 20S7 21.5 6 18.5C5 15 8 10.5 12 10.5Z', 'O'),
  make(r) { const z = r.pick([0, 0, 1, 2, 2, 3, 4, 5, 6, 6]), l = KINDS[z][0], p = r.sac(l, z), o = []; for (const e of r.shuffle([...l])) if (o.length < 3 && !twin(e[1], p[1]) && !o.some(x => twin(x, e[1])) && e[1] !== p[1]) o.push(e[1]); return { ask: KINDS[z][1](p[0]), ...pack(r, p[1], o) }; },
  title: q => q.ask, demo: film('Le petit de la laie', ['faon', 'marcassin', 'poulain', 'agneau'], 1),
});
export const SAVOIR = [auteur, avant, plusmoins, proverbes, ortho, contraires, animaux];
