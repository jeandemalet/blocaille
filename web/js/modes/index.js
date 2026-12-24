import { course, noir, attaque, bombes, melee, pioche } from './blocs.js';
import { silhouette } from './silhouette.js';
import { trainees, peinture } from './run.js';
import { tour, eclats, dix, memoire } from './solo.js';
import { reflexe, demineur, patate } from './share.js';

export const MODES = [course, attaque, melee, pioche, bombes, noir, silhouette, trainees, peinture, tour, eclats, dix, reflexe, memoire, demineur, patate];
export const byId = id => MODES.find(m => m.id === id);
