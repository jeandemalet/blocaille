// Culture, au plus vite : sept jeux de questions, la même pour tous, le premier qui sait marque. Dans une même partie, la question change de nature : trouver, démasquer, apparier, ranger.
import { T, COL, SLOT, text } from '../core/theme.js';
import { vif, Vif } from './vif.js';
import { k01, tip, dot, line } from '../core/mini.js';
import { box, key, press, inkOn } from '../core/kit.js';
import { clamp, ease } from '../core/util.js';
import { DATES } from '../core/dates.js';
import { OEUVRES } from '../core/oeuvres.js';
import { THEMES, PROV, EXPR, ORTHO, OPP, NEAR, BABY, FEMALE, MALE, GROUP, KIN, CRIES, HOME, TWINS, SENS, SENSBAN, SYN, SYNBAN, MASC, FEM, PLUR } from '../core/savoirs.js';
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
/** Une question sur une ou deux lignes, puis deux à six réponses. On en touche une ; ou deux, si q.take ; ou toutes dans l'ordre, si q.order.
 * q : o les réponses, k la bonne (ou la liste), v ce qu'on écrit sous chacune à la fin, sub une ligne d'aide. */
class Quiz extends Vif {
  /** Le titre, en une ligne ou deux. */
  ask() { const s = this.G.title(this.q, this.age, this); return Array.isArray(s) ? s : [s]; }
  place() {
    const q = this.q; if (!q) return; const A = this.g.area, n = q.o.length, lie = this.lie = A.w > A.h * 1.15, s = this.ask(), W = Math.min(A.w - 28, lie ? 640 : 460), C = n === 2 ? lie ? 2 : 1 : n === 3 || !lie && (this.G.col || q.col) ? 1 : 2, N = Math.ceil(n / C), gap = 11;
    this.two = s.length > 1 || s[0].length > (lie ? 46 : 25); this.head = (this.two ? 72 : 46) + (q.sub ? 20 : 0); const top = this.head + (this.extra ? 34 : 4), H = A.h - top - 16, w = (W + gap) / C - gap, h = Math.min((H + gap) / N - gap, n === 2 ? 190 : C > 1 ? 136 : 96), y = A.y + top + (H - N * (h + gap) + gap) * (lie ? .5 : .55), x = A.x + (A.w - W) / 2;
    this.but = Array.from({ length: n }, (_, i) => ({ x: x + i % C * (w + gap), y: y + (i / C | 0) * (h + gap), w, h })); this.S = { x: 0, y: 0, u: 1, w: 1, h: 1 };
  }
  spot(a) { const b = this.but?.[Array.isArray(a) ? a.at(-1) : a]; return b && { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  down(p) { if (this.busy) return; const b = press(this.but, p); if (b) this.choose(this.but.indexOf(b)); }
  key(e) { const i = +e.key - 1; if (this.but?.[i] && !this.busy) this.choose(i); }
  choose(i) {
    const { q, g, pick: l } = this; if (!q.take) return this.try(i); const j = l.indexOf(i); if (j >= 0) { if (q.order) l.length = j; else l.splice(j, 1); g.sfx('tap', { rate: .8 }); return; } l.push(i); g.note(2 + l.length * 2, { vol: .6 }); g.buzz('click');
    if (q.order && l.length === q.o.length - 1) l.push(q.o.findIndex((_, k) => !l.includes(k))); if (l.length >= q.take) this.try([...l]);
  }
  ribbon(c, n) { c.save(); c.translate(0, this.head - 45); super.ribbon(c, n); c.restore(); }
  paint(c, b, dt, n) {
    const { q, g, end } = this, t = this.age, s = this.ask(), W = Math.min(g.W - 28, this.lie ? 640 : 460), X = g.W / 2, y0 = b.y + 2, h = this.two ? 66 : 40; if (this.pilot && !this.busy && t > 3.2) this.try(q.k);
    if (s.length > 1) s.forEach((e, i) => text(c, e, X, y0 + 18 + i * 32, 23, T.ink, { w: 800, max: W })); else { const { z, l } = lines(c, s[0], W, h, 25); l.forEach((e, i) => text(c, e, X, y0 + h / 2 + (i - (l.length - 1) / 2) * z * 1.16 + 1, z, T.ink, { w: 800, max: W })); } if (q.sub) text(c, q.sub, X, y0 + h + 10, 15, T.sub, { w: 700, max: W });
    const has = (a, i) => Array.isArray(a) ? a.includes(i) : a === i, wrong = this.no && performance.now() < this.stop ? this.no.a : null, over = end !== null, won = over && end.by !== null, col = won ? SLOT[end.by] : 0;
    this.but.forEach((o, i) => {
      const k = over ? 1 : ease.back(clamp((t - i * .05) / .25, 0, 1)); if (k <= 0) return; const ok = over && has(q.k, i), no = wrong !== null && has(wrong, i) && (!q.order || wrong.indexOf(i) !== q.k.indexOf(i)), at = q.take ? over ? q.order ? q.k.indexOf(i) : -1 : this.pick.indexOf(i) : -1, fill = ok ? won ? COL[col] : T.ink : at >= 0 && !over ? T.line : T.panel, ink = ok ? won ? inkOn(col) : T.bg : T.ink;
      c.save(); c.translate(o.x + o.w / 2, o.y + o.h / 2); c.scale(k, k); c.translate(-o.x - o.w / 2, -o.y - o.h / 2); if (no || over && !ok) c.globalAlpha = no ? .4 : .62; key(c, o, c => this.lab(c, q, i, o, ink, at), { col: fill }); c.globalAlpha = 1;
      if (at >= 0) { dot(c, o.x + 24, o.y + o.h / 2 - 1, 14, ok ? ink : COL[SLOT[g.id]]); text(c, String(at + 1), o.x + 24, o.y + o.h / 2, 17, ok ? fill : inkOn(SLOT[g.id]), { w: 800 }); } if (no) { const X = o.x + o.w - 8, Y = o.y + 8; dot(c, X, Y, 13, COL[1]); for (const d of [-5, 5]) line(c, '#fff', 3.6, [X - 5, Y - d], [X + 5, Y + d]); } c.restore();
    });
  }
  /** Une réponse, et dessous sa valeur quand la question est finie. */
  lab(c, q, i, b, ink, at) { const v = this.end && q.v?.[i], pad = at >= 0 || q.order ? 84 : 24, H = b.h - 14; say(c, q.o[i], b.w - pad, v ? H * .58 : H, Math.min(q.o.length < 3 ? 30 : 24, b.h * .42), ink, v ? -H * .19 : 0); if (v) text(c, v, 0, H * .32, Math.min(20, H * .32), ink, { w: 800, max: b.w - pad }); }
}
const same = (q, a) => q.take ? Array.isArray(a) && a.length === q.k.length && (q.order ? a : [...a].sort((x, y) => x - y)).every((v, i) => v === q.k[i]) : a === q.k;
const quiz = m => { const G = { cat: 'culture', flat: true, wide: true, gap: 1.8, n: q => q.o.length, good: same, solve: q => q.k, slow: 6.5, fast: 2.1, lab, play() { }, ...m, hard: q => (q.order ? 1.7 : q.take ? 1.5 : q.o.length < 3 ? .85 : 1.1) }; return { ...vif(G), make: G.make, client: g => new Quiz(g, G) }; };
/** La question où l'on montre une carte, dessinée à part. */
const card4 = m => ({ ...vif({ cat: 'culture', wide: true, gap: 1.6, n: q => q.o.length, good: (q, a) => a === q.k, solve: q => q.k, slow: 6.5, fast: 2, lab, ...m }), make: m.make });
/** La nature de la question : la première est simple, puis on passe par toutes celles de la liste avant d'en revoir une. */
const kind = (r, k, l) => k ? r.sac(l, 7, l.length) : l[0];
/** n éléments proches du premier, mais assez loin les uns des autres pour que la réponse ne se discute pas. */
const near = (r, l, a, n, apart, dist) => { const o = [a]; for (const [, e] of l.filter(e => e !== a).map(e => [dist(e, a) * r.range(.35, 1.7), e]).sort((x, y) => x[0] - y[0])) if (o.length < n && o.every(x => apart(x, e))) o.push(e); return r.shuffle(o); };
const best = (l, f) => l.indexOf(l.reduce((a, b) => f(b) > f(a) ? b : a)), rank = (l, f) => l.map((_, i) => i).sort((a, b) => f(l[a]) - f(l[b]));
const pack = (r, v, l) => { const o = r.shuffle([v, ...l]); return { o, k: o.indexOf(v) }; };
/** Vignette : une question, des réponses, un doigt qui trouve. */
const film = (ask, l, ok, C = 2) => [3.4, (c, t) => { text(c, ask, 50, 15, ask.length > 15 ? 9.5 : 12, T.ink, { w: 800 }); const N = Math.ceil(l.length / C), w = (94 - (C - 1) * 4) / C, h = (68 - (N - 1) * 4) / N; l.forEach((s, i) => { const x = 3 + i % C * (w + 4), y = 28 + (i / C | 0) * (h + 4), on = i === ok && t > 1.9; box(c, x, y, w, h, 5, on ? COL[2] : T.cell); c.save(); c.translate(x + w / 2, y + h / 2); say(c, s, w - 6, h - 4, C > 1 ? 10 : 11, on ? '#fff' : T.ink); c.restore(); }); const X = 3 + ok % C * (w + 4) + w / 2, Y = 28 + (ok / C | 0) * (h + 4) + h * .62; if (t > 1 && t < 2.5) tip(c, X, Y, k01(t, 1.6, 1.85)); }];

/* ---------- Avant, après ---------- */
const year = v => v < 0 ? `${-v} avant J.-C.` : String(v), ROMAN = ['', 'Ier', 'IIe', 'IIIe', 'IVe', 'Ve', 'VIe', 'VIIe', 'VIIIe', 'IXe', 'Xe', 'XIe', 'XIIe', 'XIIIe', 'XIVe', 'XVe', 'XVIe', 'XVIIe', 'XVIIIe', 'XIXe', 'XXe', 'XXIe'], century = y => Math.ceil(y / 100);
/** Moins on remonte, plus deux dates peuvent être proches. */
const slack = y => y < 500 ? 120 : y < 1400 ? 50 : y < 1800 ? 20 : 8, apart = (a, b) => Math.abs(a[1] - b[1]) >= Math.max(slack(a[1]), slack(b[1])), old = y => Math.log(2060 - y), when = (a, b) => Math.abs(old(a[1]) - old(b[1]));
export const avant = quiz({
  id: 'avant', name: 'Avant, après', rule: 'Des événements dans le désordre. Trouve le plus ancien, ou remets-les dans l\'ordre.', col: true, secs: 85,
  how: 'La question change sans cesse : lequel en premier, le plus ancien ou le plus récent de quatre, lequel dans ce siècle, lequel à la même époque, ou trois événements à toucher dans l\'ordre. Les années s\'affichent ensuite. Une erreur te bloque un instant.',
  art: L('M2 17.5H22', 'K', 2.4) + O(6, 17.5, 3, 'R') + O(18, 17.5, 3, 'B') + L('M6 11V4M3.2 6.5L6 3.5L8.8 6.5', 'R', 2.2),
  make(r, k) {
    let m = kind(r, k, ['deux', 'ordre', 'tot', 'siecle', 'epoque', 'tard', 'ordre', 'siecle', 'epoque', 'tot', 'tard']); const a = r.sac(DATES), y = a[1], out = (l, e) => ({ m, o: l.map(e => e[0]), v: l.map(e => year(e[1])), ...e }), few = n => near(r, DATES, a, n, apart, when);
    if (m === 'siecle' && y > 1000 && y % 100) { const s = century(y), l = r.shuffle([a, ...near(r, DATES.filter(e => century(e[1]) !== s && e[1] % 100), a, 4, apart, when).filter(e => e !== a).slice(0, 3)]); return out(l, { k: l.indexOf(a), ti: `Lequel au ${ROMAN[s]} siècle ?` }); }
    if (m === 'epoque' && y > 1450) { const w = y > 1750 ? 6 : 14, t = r.shuffle(DATES.filter(e => e !== a && Math.abs(e[1] - y) <= w))[0]; if (t) { const l = r.shuffle([t, ...near(r, DATES.filter(e => Math.abs(e[1] - y) > w * 5), a, 5, apart, when).filter(e => e !== a).slice(0, 3)]); return out(l, { k: l.indexOf(t), ti: a[0] + '. À la même époque ?', end: `${a[0]}, ${year(y)}` }); } }
    if (m === 'siecle' || m === 'epoque') m = 'tot'; if (m === 'ordre') { const l = few(3); return out(l, { take: 3, order: 1, k: rank(l, e => e[1]), ti: 'Du plus ancien au plus récent', sub: 'Touche-les dans l\'ordre' }); }
    const l = few(m === 'deux' ? 2 : 4); return out(l, { k: best(l, e => m === 'tard' ? e[1] : -e[1]), ti: m === 'deux' ? 'Lequel en premier ?' : m === 'tard' ? 'Le plus récent ?' : 'Le plus ancien ?' });
  },
  title: (q, t, v) => v?.end && q.end || q.ti, demo: film('En premier ?', ['La tour Eiffel', 'La Bastille'], 1, 1),
});

/* ---------- Plus ou moins ---------- */
/** Pour chaque thème : la question à l'envers, et le rangement. */
const TURNED = ['Le moins peuplé ?|Du moins peuplé au plus peuplé', 'Le plus petit pays ?|Du plus petit au plus grand', 'Le moins haut ?|Du moins haut au plus haut', 'La montagne la moins haute ?|De la moins haute à la plus haute', 'Le plus court ?|Du plus court au plus long', 'Le plus lent ?|Du plus lent au plus rapide', 'Le plus léger ?|Du plus léger au plus lourd', 'Le plus petit dans le ciel ?|Du plus petit au plus gros', 'La ville la moins peuplée ?|De la moins peuplée à la plus peuplée', 'Le plus près de Paris ?|Du plus près au plus loin de Paris', 'Qui est mort le plus jeune ?|Du plus jeune au plus vieux à sa mort', 'La grossesse la plus courte ?|De la plus courte à la plus longue grossesse', 'Le moins chaud ?|Du moins chaud au plus chaud', 'Le moins profond ?|Du moins profond au plus profond', 'Le moins calorique ?|Du moins calorique au plus calorique', 'Le plus court, d\'un bout à l\'autre ?|Du plus court au plus long', 'Les moins nombreux ?|Des moins nombreux aux plus nombreux', 'Qui vit le moins longtemps ?|De la vie la plus courte à la plus longue', 'La plus petite île ?|De la plus petite à la plus grande île', 'Resté le moins longtemps au pouvoir ?|Du règne le plus court au plus long', 'Le film le plus court ?|Du film le plus court au plus long', 'Le moins bruyant ?|Du moins bruyant au plus bruyant', 'La plus petite région ?|De la plus petite à la plus grande région'].map(s => s.split('|'));
export const plusmoins = quiz({
  id: 'plusmoins', name: 'Plus ou moins', rule: 'Le plus haut, le plus léger, le moins peuplé : trouve le bon, ou range-les.', col: true, secs: 85,
  how: 'Un pays, une bête, une montagne ou un fleuve face à d\'autres. Lis bien : c\'est tantôt le plus, tantôt le moins, et parfois il faut toucher les trois dans l\'ordre. Les vrais chiffres s\'affichent ensuite. Une erreur te bloque un instant.',
  art: Q(2.5, 12, 8, 'B', 1.5) + Q(13.5, 4, 8, 'R', 1.5) + L('M3.5 5.5H9.5', 'K', 2.4) + L('M14.5 18H20.5M17.5 15V21', 'K', 2.4),
  make(r, k) {
    const m = kind(r, k, ['deux', 'plus', 'ordre', 'moins', 'plus', 'ordre', 'moins', 'deux', 'ordre']), th = r.sac(THEMES), [ask, gap, say, E] = th, [low, sort] = TURNED[THEMES.indexOf(th)], a = r.pick(E), l = near(r, E, a, m === 'deux' ? 2 : m === 'ordre' ? 3 : 4, (x, y) => Math.max(x[1], y[1]) / Math.min(x[1], y[1]) >= gap, (x, y) => Math.abs(Math.log(x[1] / y[1]))), q = { m, o: l.map(e => e[0]), v: l.map(e => say(e[1])) };
    return m === 'ordre' ? { ...q, take: l.length, order: 1, k: rank(l, e => e[1]), ti: sort, sub: 'Touche-les dans l\'ordre' } : { ...q, k: best(l, e => m === 'moins' ? -e[1] : e[1]), ti: m === 'moins' ? low : ask };
  },
  title: q => q.ti, demo: film('Le plus lourd ?', ['Le rhinocéros', 'La girafe'], 0, 1),
});

/* ---------- Proverbes ---------- */
const head = v => v.split(' ')[0], NEG = /^(ne |n')/, LITTLE = /^(autres?|auras|beau|boire|grande?s?|petits|meilleures?|bons|premier|dernier|fois|plus|moins|mieux|uns?|seul|peu|tout|on|avoir|même|bien|mal|deux)$/;
/** Les noms d'un proverbe, avec le petit mot qui les précède. */
const nouns = e => [...e.join(' ').matchAll(/(?:^|[\s,])(?:(le|la|les|un|une|des|du|sa|son|ses) |([ld]'))([a-zà-ÿœ]{3,})/gi)].map(m => [(m[1] ?? m[2]).toLowerCase(), m[3]]).filter(m => !LITTLE.test(m[1])), WORDS = PROV.map(nouns), ALLN = WORDS.flat();
/** Les petits mots qui s'échangent sans faute : même genre, même nombre. */
const SWAP = { une: ['une', 'la', 'sa'], la: ['la', 'sa', 'une'], sa: ['sa', 'la', 'une'], un: ['un', 'le'], le: ['le', 'un'], son: ['son', 'le', 'un'], ses: ['ses', 'les', 'des'], les: ['les', 'ses', 'des'], des: ['des', 'les', 'ses'], du: ['du', 'le'], 'd\'': ['d\'', 'l\''], 'l\'': ['l\''] }, HARD = /^(le|la|sa|du)$/;
/** Ceux dont les moitiés se mélangent sans faute de grammaire. */
const HALF = [PROV.filter(e => /^Qui /.test(e[0]) && /^[a-zà-ÿ']+/.test(e[1]) && !/^(que|qu'|c'est|il)/.test(e[1])), PROV.filter(e => NEG.test(e[1]) && !/^(Qui|Quand|Il|On|Ne|Un sou|Mieux|À|Au|En|Si|Tout) /.test(e[0]))], REAL = new Set(PROV.map(e => e.join(' ')));
export const proverbes = quiz({
  id: 'proverbes', name: 'Proverbes', rule: 'Un proverbe coupé, troué ou mélangé, une expression à expliquer. Trouve avant les autres.', col: true, slow: 6, fast: 2, secs: 80,
  how: 'Trouver la fin, le début ou le mot qui manque, reconnaître le vrai proverbe parmi trois mélanges, dire ce que veut dire une expression : la question change à chaque fois. Le premier qui touche la bonne réponse marque, une erreur te bloque un instant.',
  art: P('M2 4.5a2 2 0 0 1 2 -2H20a2 2 0 0 1 2 2V14a2 2 0 0 1 -2 2H12L7 21V16H4a2 2 0 0 1 -2 -2Z', 'B') + L('M6.5 7.5H17.5M6.5 11.5H13', 'P', 1.9),
  make(r, k) {
    const m = kind(r, k, ['fin', 'sens', 'trou', 'vrai', 'suite', 'debut', 'sens', 'trou', 'vrai', 'sens', 'suite', 'trou']);
    if (m === 'sens') { const e = r.sac(SENS, 2), far = v => !SENSBAN.some(g => g.some(w => e[1].includes(w)) && g.some(w => v.includes(w))), l = r.shuffle(SENS.filter(o => o !== e && far(o[1]))).slice(0, 3).map(o => o[1]); return { m, ti: e[0], sub: 'Ça veut dire\u2026', ...pack(r, e[1], l) }; }
    if (m === 'suite') { const [a, v] = r.sac(EXPR, 1), l = r.shuffle(EXPR.filter(e => e[1] !== v && e[0] !== a)), like = l.filter(e => head(e[1]) === head(v)); return { m, ti: a + '\u2026', ...pack(r, v, [...like, ...l].filter((e, i, L) => L.findIndex(o => o[1] === e[1]) === i).slice(0, 2).map(e => e[1])) }; }
    if (m === 'vrai') { const H = r.pick(HALF), e = r.pick(H), l = [], S = r.shuffle(H.filter(o => o !== e)); for (let i = 0; i + 1 < S.length && l.length < 2; i += 2) { const s = S[i][0] + ' ' + S[i + 1][1]; if (!REAL.has(s)) l.push(s); } return { m, ti: 'Un seul est vrai', ...pack(r, e.join(' '), l) }; }
    let e = r.sac(PROV, 0); if (m === 'trou') { let W = WORDS[PROV.indexOf(e)]; for (let i = 0; i < 30 && !W.length; i++) { e = r.pick(PROV); W = WORDS[PROV.indexOf(e)]; } const [d, w] = r.pick(W), full = e.join(' ').toLowerCase(), l = [...new Set(r.shuffle(ALLN.filter(o => SWAP[d].includes(o[0]) && !(HARD.test(d) && /^[aeéèêiouyhâîôûœ]/i.test(o[1])) && !full.includes(o[1].toLowerCase()))).map(o => o[1]))].slice(0, 3), hole = s => s.replace(new RegExp(`(^|[^a-zà-ÿœ])${w}(?![a-zà-ÿœ])`), '$1_____'), t = [hole(e[0]), e[1]]; if (t[0] === e[0]) t[1] = hole(e[1]); return { m, ti: t, ...pack(r, w, l) }; }
    const [a, v] = e, neg = NEG.test(v), l = r.shuffle(PROV.filter(o => o[1] !== v && o[0] !== a && !(a === 'La nuit' && o[0].startsWith('La nuit')))); if (m === 'debut' && PROV.filter(o => o[1] === v).length < 2) { const like = l.filter(o => /^Qui /.test(o[0]) === /^Qui /.test(a) && (NEG.test(o[1]) === neg)); return { m, ti: '\u2026 ' + v, ...pack(r, a, [...like, ...l].filter((o, i, L) => L.indexOf(o) === i).slice(0, 2).map(o => o[0])) }; }
    const like = l.filter(o => NEG.test(o[1]) === neg); return { m, ti: a + '\u2026', ...pack(r, v, [like[0][1], l.find(o => o !== like[0])[1]]) };
  },
  title: (q, t, v) => v?.end && q.m === 'trou' ? q.ti.map(e => e.replace('_____', q.o[q.k])) : q.ti, demo: film('Pierre qui roule\u2026', ['vole un bœuf', 'n\'amasse pas mousse', 'fait son nid'], 1, 1),
});

/* ---------- Qui a fait ça ? ---------- */
const WORKS = OEUVRES.flatMap(f => f.l.map(([v, w]) => ({ v, w, f })));
/** Un petit dessin par famille, sur une grille de 24. */
const SHAPE = {
  livre: 'M12 6C9.5 4 6 4 3 5V19C6 18 9.5 18 12 20C14.5 18 18 18 21 19V5C18 4 14.5 4 12 6ZM12 6V20', masque: 'M4 5C9 7 15 7 20 5V11C20 17 16 20 12 21C8 20 4 17 4 11ZM8 11H9.5M14.5 11H16M8 15C10 17 14 17 16 15', tableau: 'M3 4H21V20H3ZM3 16L9 10L13.5 14.5L16.5 12L21 16', statue: 'M12 3A3 3 0 1 0 12 9A3 3 0 1 0 12 3M7 16C7 11 17 11 17 16M5 16H19V21H5Z', film: 'M3 9H21V20H3ZM3 9L4 5L20 3L21 7M8 9L10 4.5M14 9L16 4', chanson: 'M12 3A3.5 3.5 0 0 1 15.5 6.5V11A3.5 3.5 0 0 1 8.5 11V6.5A3.5 3.5 0 0 1 12 3ZM5 11A7 7 0 0 0 19 11M12 18V21M8.5 21H15.5', note: 'M9 18A3 2.5 0 1 1 9 17.9V5L20 3V16A3 2.5 0 1 1 20 15.9', idee: 'M9 17C9 14 6 13 6 9A6 6 0 0 1 18 9C18 13 15 14 15 17ZM9.5 21H14.5', heros: 'M12 3L14.8 8.7L21 9.6L16.5 14L17.6 20.2L12 17.3L6.4 20.2L7.5 14L3 9.6L9.2 8.7Z', bulle: 'M3 4H21V16H12L7 21V16H3Z', maison: 'M3 21H21M5 21V10M10 21V10M14 21V10M19 21V10M3 10L12 3L21 10Z',
}, PATHS = {};
const sketch = (c, k, x, y, z, col) => { c.save(); c.translate(x, y); c.scale(z / 24, z / 24); c.translate(-12, -12); c.strokeStyle = col; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round'; c.stroke(PATHS[k] ??= new Path2D(SHAPE[k])); c.restore(); };
const card = (c, q, t, W, H) => { const u = Math.min(1, t / .22), k = .9 + .1 * u; c.save(); c.globalAlpha *= u; c.translate(W / 2, H / 2); c.scale(k, k); box(c, -W / 2, -H / 2, W, H, 7, T.panel); sketch(c, q.p, 0, -H / 2 + H * .24, H * .27, T.sub); c.translate(0, H * .16); say(c, q.v, W - 14, H * .52, 13, T.ink); c.restore(); };
/** La question retournée : un nom, et l'une de ses œuvres à trouver. */
const BACK = { 'Qui a écrit ?': 'Qu\'a écrit\u2026', 'Qui a écrit cette pièce ?': 'Quelle pièce a écrit\u2026', 'Qui a peint ?': 'Qu\'a peint\u2026', 'Qui a sculpté ?': 'Qu\'a sculpté\u2026', 'Qui a réalisé ?': 'Qu\'a réalisé\u2026', 'Qui chante ?': 'Que chante\u2026', 'Qui a composé ?': 'Qu\'a composé\u2026', 'Qui a inventé ou découvert ?': 'Qu\'a inventé ou découvert\u2026', 'Qui a créé ce personnage ?': 'Quel personnage a créé\u2026', 'Qui a dit ?': 'Qu\'a dit\u2026', 'Qui a dessiné ce monument ?': 'Quel monument a dessiné\u2026' };
export const auteur = card4({
  id: 'auteur', name: 'Qui a fait ça ?', rule: 'Une œuvre et quatre noms, ou un nom et quatre œuvres. Relie-les avant les autres.', size: lie => lie ? [110, 84] : [130, 74], secs: 80,
  how: 'Livres, films, chansons, tableaux, inventions, personnages, phrases célèbres : plus de trois cents œuvres, jamais les mêmes d\'une partie à l\'autre. Une fois sur trois, la question se retourne : on te donne l\'auteur, à toi de trouver ce qu\'il a fait. Une erreur te bloque un instant.',
  art: Q(2, 3, 14, 'B', 2) + L('M5 13L8 9L10.5 11.5L13 8.5', 'P', 1.9) + P('M13 21C13 17 22 17 22 21Z', 'R') + O(17.5, 14.5, 3, 'R'),
  make(r, k) { const e = r.sac(WORKS, 0, 24), turn = k && r() < .38 && BACK[e.f.ask]; if (turn) return { ask: turn, p: e.f.k, v: e.w, ...pack(r, e.v, r.shuffle(e.f.l.filter(o => o[1] !== e.w)).slice(0, 3).map(o => o[0])) }; const l = r.shuffle([...new Set(e.f.l.map(o => o[1]))].filter(w => w !== e.w)).slice(0, 3); return { ask: e.f.ask, p: e.f.k, v: e.v, ...pack(r, e.w, l) }; },
  title: q => q.ask, play: (c, q, t, v) => card(c, q, t, v.S.w, v.S.h),
});
const LOOK = { p: 'tableau', v: 'La Nuit étoilée' };
auteur.demo = [3.4, (c, t) => { c.save(); c.translate(3, 3); c.scale(.723, .723); card(c, LOOK, t + .1, 130, 64); c.restore(); ['Claude Monet', 'Vincent van Gogh', 'Pablo Picasso', 'Paul Cézanne'].forEach((s, i) => { const x = 3 + i % 2 * 48, y = 54 + (i >> 1) * 22, on = i === 1 && t > 1.9; box(c, x, y, 46, 20, 4.5, on ? COL[2] : T.cell); c.save(); c.translate(x + 23, y + 10); say(c, s, 41, 17, 8, on ? '#fff' : T.ink); c.restore(); }); if (t > 1 && t < 2.5) tip(c, 74, 68, k01(t, 1.6, 1.85)); }];

/* ---------- Orthographe ---------- */
const PLURAL = (w, x) => x === 'x' ? w + 'x' : w.replace(/a[li]l?$/, '') + 'aux';
export const ortho = quiz({
  id: 'ortho', name: 'Orthographe', rule: 'Le mot bien écrit, la faute qui se cache, le genre ou le pluriel : trouve avant les autres.', col: false, slow: 5.5, fast: 1.9, secs: 80,
  how: 'Tantôt un mot écrit de trois façons, dont une seule est juste. Tantôt quatre mots, dont un seul est mal écrit. Et des pièges : un seul est masculin, un seul prend un x au pluriel. Une erreur te bloque un instant.',
  art: Q(2, 3, 20, 'P', 3) + L('M6 17L10.5 6.5L15 17M7.6 13.5H13.4', 'K', 2.2) + L('M14 19.5L16.5 21.8L22 15', 'R', 2.6),
  make(r, k) {
    const m = kind(r, k, ['juste', 'faute', 'genre', 'juste', 'faute', 'pluriel', 'juste', 'faute', 'genre', 'juste', 'faute']);
    if (m === 'genre') { const i = r.int(2), [A, B] = i ? [FEM, MASC] : [MASC, FEM], w = r.sac(A, 3 + i), p = pack(r, w, r.shuffle([...B]).slice(0, 3)); return { m, ti: i ? 'Un seul mot est féminin' : 'Un seul mot est masculin', ...p, v: p.o.map(o => (MASC.includes(o) ? 'un ' : 'une ') + o) }; }
    if (m === 'pluriel') { const i = r.int(3), [ti, A, B] = PLUR[i], w = r.pick(A), p = pack(r, w, r.shuffle([...B]).slice(0, 3)); return { m, ti, ...p, v: p.o.map(o => i === 0 ? o + (A.includes(o) ? 'x' : 's') : i === 1 === A.includes(o) ? o + 's' : PLURAL(o)) }; }
    const [v, a, b] = r.sac(ORTHO); if (m === 'juste') return { m, ti: 'Comment ça s\'écrit ?', ...pack(r, v, [a, b]) }; const x = r.pick([a, b]), p = pack(r, x, r.shuffle(ORTHO.filter(e => e[0] !== v)).slice(0, 3).map(e => e[0])); return { m, ti: 'Un seul est mal écrit', ...p, v: p.o.map(o => o === x ? v : '') };
  },
  title: q => q.ti, demo: film('Lequel est juste ?', ['acceuil', 'accueil', 'acueil'], 1, 1),
});

/* ---------- Contraires ---------- */
const close = (a, b) => NEAR.some(g => g.some(w => a.includes(w)) && g.some(w => b.includes(w)));
const likes = (a, b) => SYNBAN.some(g => g.some(w => a.some(x => x.split(' ').includes(w))) && g.some(w => b.some(x => x.split(' ').includes(w)))), vowel = s => /^[aeéèêiouyhâîôûœ]/i.test(s);
export const contraires = quiz({
  id: 'contraires', name: 'Contraires', rule: 'Le contraire, le même sens, ou les deux mots qui s\'opposent : lis bien la question.', slow: 5.4, fast: 1.8, secs: 80,
  how: 'Trois sortes de questions se mélangent : trouver le contraire d\'un mot, trouver celui qui veut dire la même chose, ou toucher les deux mots contraires cachés parmi six. Une erreur te bloque un instant.',
  art: P('M12 2.5A9.5 9.5 0 0 0 12 21.5Z', 'K') + P('M12 2.5A9.5 9.5 0 0 1 12 21.5Z', 'Y'),
  make(r, k) {
    const m = kind(r, k, ['contraire', 'pareil', 'couple', 'contraire', 'pareil', 'couple', 'contraire', 'pareil']), z = r.int(3), i = r.int(2);
    if (m === 'pareil') { const l = SYN[z], p = r.sac(l, 4 + z), a = p[i], v = p[1 - i], o = r.shuffle(l.filter(e => e !== p && !likes(e, p))).slice(0, 3).map(e => e[r.int(2)]); return { m, ti: `Le même sens ${vowel(a) ? 'qu\'' : 'que '}${a} ?`, ...pack(r, v, o) }; }
    const l = OPP[z], p = r.sac(l, z); if (m === 'couple') { const P = [p]; for (const e of r.shuffle([...l])) if (P.length < 5 && e !== p && P.every(x => !close(x, e))) P.push(e); const o = r.shuffle([...p, ...P.slice(1).map(e => e[r.int(2)])]); return { m, take: 2, ti: 'Touche les deux contraires', o, k: p.map(w => o.indexOf(w)).sort((a, b) => a - b) }; }
    return { m, ti: `Le contraire ${vowel(p[i]) ? 'd\'' : 'de '}${p[i]} ?`, ...pack(r, p[1 - i], r.shuffle(l.filter(e => e !== p && !close(e, p))).slice(0, 3).map(e => e[r.int(2)])) };
  },
  title: q => q.ti, demo: film('Rapide', ['clair', 'lent', 'lourd', 'gai'], 1),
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
