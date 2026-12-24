import { course, noir, attaque, bombes, melee, pioche } from './blocs.js';
import { silhouette } from './silhouette.js';
import { trainees } from './run.js';
import { tour, dix, memoire } from './solo.js';
import { cascade } from './cascade.js';
import { pianos } from './piano.js';
import { remparts } from './remparts.js';
import { ruche, ronde, bluff } from './trio.js';
import { cible, balance } from './chiffres.js';
import { passe, fusion, sprint, sursis, pif } from './plus.js';
import { reflexe, demineur, patate } from './share.js';
import { serpents } from './serpents.js';
import { territoire } from './territoire.js';
import { trou } from './trou.js';
import { surf } from './surf.js';
import { chute } from './chute.js';
import { briques } from './briques.js';
import { compte, serpentin, signe, vrai, ordre, monnaie, ratures } from './calcul.js';

/** Un jeu et ses façons de jouer. at : ses variantes, la première par défaut. */
const game = (id, name, ...at) => { const f = { id, name, at, trio: at.some(m => m.trio) }; for (const m of at) { m.fam = f; m.label ??= m.name; } return f; };
const one = m => game(m.id, m.name, m);
export const GAMES = [
  game('serpents', 'Serpents', ...serpents), game('territoire', 'Territoire', ...territoire), game('trou', 'Trou noir', ...trou),
  one(surf), one(chute), one(briques), game('blocs', 'Blocs', course, attaque, bombes, noir), game('partage', 'Blocs partagés', melee, pioche, passe), game('fusion', 'Fusion', fusion, sprint, sursis), game('dix', 'Dix pile', dix, cible, balance),
  one(compte), one(serpentin), one(signe), one(vrai), one(ordre), one(monnaie), one(ratures),
  game('piano', 'Piano', ...pianos), one(cascade), one(remparts), one(ronde), one(ruche), one(bluff), one(trainees), one(tour), one(silhouette), one(pif), one(reflexe), one(memoire), one(demineur), one(patate),
];
export const MODES = GAMES.flatMap(f => f.at);
export const byId = id => MODES.find(m => m.id === id);
/** Nom complet : le jeu, et sa façon de jouer quand elle ne le dit pas déjà. */
export const full = m => m.fam.at.length < 2 || m.label === m.name ? m.name : `${m.name}, ${m.label.toLowerCase()}`;
/** Score tel qu'on le lit. */
export const say = (m, v) => m.unit === '%' ? v.toFixed(1).replace('.0', '').replace('.', ',') + ' %' : String(Math.round(v));
