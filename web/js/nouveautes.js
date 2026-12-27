// Les nouveautés entre deux versions, à partir de data/nouveautes.json (même historique dans l'application et sur le site).
export const TYPES = [['nouveau', 'Nouveau'], ['ameliore', 'Amélioré'], ['corrige', 'Corrigé']];
/** a est-elle plus récente que b ? Négatif, nul ou positif. */
export const versus = (a, b) => { const p = a.split('.').map(Number), q = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((p[i] ?? 0) !== (q[i] ?? 0)) return (p[i] ?? 0) - (q[i] ?? 0); return 0; };
const games = (n, l) => `${n} nouveau${n > 1 ? 'x jeux' : ' jeu'}` + (l.length ? n > l.length ? ', dont ' + l.join(', ') : ' : ' + l.join(', ') : '');
const live = (l, from, to) => !(l.annule && versus(l.annule, to) <= 0) && !(l.depuis && versus(l.depuis, from) > 0);
/** Versions parues après `from`, jusqu'à `to` ; `from` inconnue : la version installée seulement. */
export const between = (all, from, to) => all.filter(e => from ? versus(e.version, from) > 0 && versus(e.version, to) <= 0 : e.version === to);
/** Un seul résumé pour toutes ces versions : huit lignes au plus, les plus importantes d'abord. */
export function digest(all, from, to, max = 8) {
  const l = between(all, from, to), n = l.reduce((a, e) => a + (e.jeux ?? 0), 0), names = [];
  for (let i = 0; i < 5 && names.length < 4; i++) for (const e of l) if (e.dont?.[i] && names.length < 4) names.push(e.dont[i]);
  const rows = l.flatMap((e, i) => e.lignes.filter(x => live(x, from ?? to, to)).map((x, j) => ({ ...x, i, j }))).sort((a, b) => b.importance - a.importance || a.i - b.i || a.j - b.j).slice(0, max - (n ? 1 : 0));
  if (n) rows.unshift({ type: 'nouveau', texte: games(n, names) });
  return { all: l, tous: l.some(e => e.tous), groups: TYPES.map(([k, s]) => [s, rows.filter(r => r.type === k).map(r => r.texte)]).filter(g => g[1].length) };
}
export const detail = e => [...e.jeux ? [games(e.jeux, e.dont ?? [])] : [], ...e.lignes.map(l => l.texte)];
export const load = () => fetch('data/nouveautes.json').then(r => r.json());
