// Récrit la partie « Les jeux » du README d'après le code : node tools/jeux.mjs
import { readFileSync, writeFileSync } from 'node:fs';
globalThis.Image = class { }; globalThis.matchMedia = () => ({ matches: false, addEventListener() { } }); globalThis.document = { documentElement: { dataset: {} }, querySelectorAll: () => [] };
const { CATS, GAMES } = await import('../web/js/modes/index.js'), f = new URL('../README.md', import.meta.url), old = readFileSync(f, 'utf8'), clean = s => s.replace(/\|/g, '/').replace(/\u00a0/g, ' ');
const row = g => `| ${clean(g.name)} | ${clean(g.at[0].rule)}${g.at.length > 1 ? ` Aussi : ${g.at.slice(1).map(m => m.label).join(', ')}.` : ''} |`;
const list = CATS.map(([id, name, say]) => { const l = GAMES.filter(g => g.cat === id); return `<details>\n<summary><b>${name}</b>, ${l.length} jeux. ${clean(say)}</summary>\n\n| Jeu | Règle |\n| --- | --- |\n${l.map(row).join('\n')}\n\n</details>`; }).join('\n\n');
const a = old.indexOf('## Les jeux\n') + '## Les jeux\n'.length, b = old.indexOf('Quand chacun a sa grille,'); if (a < 20 || b < a) throw new Error('README : repères introuvables');
writeFileSync(f, old.slice(0, a).replace(/^\S+ petits jeux/m, `${GAMES.length} petits jeux`) + '\n' + list + '\n\n' + old.slice(b)); console.log(GAMES.length, 'jeux dans le README');
