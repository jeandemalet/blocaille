// Les questions de culture : pas de doublon, une seule bonne réponse, des accents, et rien de trop long pour l'écran.
//   node tests/savoirs.mjs
globalThis.matchMedia = () => ({ matches: false, addEventListener() { } }); globalThis.document = { documentElement: { dataset: {} }, querySelectorAll: () => [] }; globalThis.Path2D = class { };
const S = await import('../web/js/core/savoirs.js'), { DATES } = await import('../web/js/core/dates.js'), { PAYS, FORMES } = await import('../web/js/core/pays.js'), { SAVOIR } = await import('../web/js/modes/savoir.js'), { draw, rng } = await import('../web/js/core/util.js'), { grid } = await import('../web/js/modes/familles.js'), { tours, grade, shaky } = await import('../web/js/modes/contour.js');
const errors = [], bad = (...a) => errors.push(a.join(' ')), twice = (name, l) => { const seen = new Set(); for (const e of l) { if (seen.has(e)) bad(name, 'en double :', e); seen.add(e); } }, clean = (name, l, max) => { for (const s of l) { if (s !== s.trim() || !s || /\s\s|[—·�]|\u0020[;:]$/.test(s)) bad(name, 'mal écrit :', s); if (s.length > max) bad(name, 'trop long :', s); } };
// Les listes
twice('sens', S.SENS.map(e => e[0])); twice('sens', S.SENS.map(e => e[1])); clean('sens', S.SENS.flat(), 48); for (const g of S.SENSBAN) for (const w of g) if (!S.SENS.some(e => e[1].includes(w))) bad('sens inconnu :', w);
S.SYN.forEach((l, i) => { twice('synonymes ' + i, l.flat()); clean('synonymes', l.flat(), 16); }); const all = S.SYN.flat(2).flatMap(w => w.split(' ')); for (const g of S.SYNBAN) for (const w of g) if (!all.includes(w)) bad('synonyme inconnu :', w);
twice('genre', [...S.MASC, ...S.FEM]); for (const [t, a, b] of S.PLUR) twice(t, [...a, ...b]);
twice('à peu près', S.GUESS.map(e => e.q)); for (const e of S.GUESS) if (!Number.isInteger(e.v) || e.v <= 0 || !e.u || !e.q.endsWith(' ?')) bad('à peu près :', e.q); clean('à peu près', S.GUESS.map(e => e.q), 74);
twice('dates', DATES.map(e => e[0])); clean('dates', DATES.map(e => e[0]), 48);
// Les pays : un nom une seule fois par carte, des voisins réciproques, un contour fermé
for (const k in PAYS) { const M = PAYS[k], n = M.pays.filter(p => p.n); twice(k, n.map(p => p.n)); clean(k, n.map(p => p.n), 26); for (const d of [0, 1, 2]) console.log(k, 'difficulté', d, n.filter(p => p.d === d).length, 'pays'); for (const p of n) if (!p.r.length || p.r.some(r => r.length < 3 || r.flat().some(v => !Number.isFinite(v)))) bad(k, 'contour :', p.n); }
twice('silhouettes', FORMES.map(f => f.n)); for (const f of FORMES) if (f.p.length < 12 || f.p.flat().some(v => v < 0 || v > 200)) bad('silhouette :', f.n);
// Les questions, telles qu'elles sont tirées
const value = m => ({ avant: (q, i) => +q.v[i].replace(/^(\d+) avant.*/, '-$1'), }[m]);
for (const m of SAVOIR) {
  let n = 0; for (let s = 0; s < 400; s++) for (let k = 0; k < 16; k++) {
    const q = m.make(draw(s * 256 + s % 11, 8000, k), k); n++; if (q.o.some(o => !o) || new Set(q.o).size !== q.o.length) bad(m.id, 'réponses en double :', q.o.join(' / ')); const need = { deux: 2, ordre: 3, juste: 3, vrai: 3, fin: 3, debut: 3, suite: 3, couple: 6 }[q.m] ?? 4; if (q.o.length < need) bad(m.id, 'pas assez de réponses :', q.ti, q.o.join(' / ')); if (q.take ? new Set(q.k).size !== q.take || q.k.some(i => !(i in q.o)) : !(q.k in q.o)) bad(m.id, 'sans bonne réponse :', q.ti);
    for (const o of q.o) if (o.length > 60) bad(m.id, 'trop long :', o); if (m.id === 'avant') { const y = q.v.map((_, i) => value('avant')(q, i)); if (q.order && q.k.some((a, i) => i && y[a] <= y[q.k[i - 1]])) bad('avant, mauvais ordre :', q.o.join(' / ')); if (q.m === 'tot' && Math.min(...y) !== y[q.k] || q.m === 'tard' && Math.max(...y) !== y[q.k]) bad('avant, mauvaise réponse :', q.o.join(' / ')); if (q.m === 'siecle' && new Set(y.map(v => Math.ceil(v / 100))).size > 1 && y.filter(v => Math.ceil(v / 100) === Math.ceil(y[q.k] / 100)).length > 1) bad('deux dans le siècle :', q.o.join(' / ')); }
  } console.log(m.id, n, 'questions tirées');
}
let g = 0; for (let s = 1; s < 1500; s++) { const G = grid(rng(s * 7919), s % 4); if (!G) { bad('grille impossible', s); continue; } g++; if (new Set(G.words.map(e => e.w)).size !== 16 || [0, 1, 2, 3].some(f => G.words.filter(e => e.f === f).length !== 4)) bad('grille fausse', s); } console.log('familles', g, 'grilles tirées');
let c = 0; for (let s = 1; s < 250; s++) for (const R of tours(s * 977)) { c++; if (!R.p?.length) bad('épreuve sans pays', s); const l = R.half ? R.half.o : R.goal, a = grade(R, l), b = grade(R, shaky(l, rng(s), 30)); if (a < .86 || a <= b) bad('dessin mal noté', R.n, R.k, a.toFixed(2), b.toFixed(2)); } console.log('d\'un trait', c, 'épreuves tirées');
for (const e of errors.slice(0, 40)) console.log('  ', e); console.log('problèmes', errors.length); process.exit(errors.length ? 1 : 0);
