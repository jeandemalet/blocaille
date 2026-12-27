// Quel air ? Un piano joue un air connu, tous dans le domaine public. Le premier qui le reconnaît marque.
// Une question sur deux joue un tour : à l'envers, rien que le rythme, deux airs mêlés, une fausse note à attraper au vol…
import { T, COL, text } from '../core/theme.js';
import { clamp, inRect } from '../core/util.js';
import { buzzBot } from '../core/kit.js';
import { piano, audioState } from '../core/audio.js';
import { box, line } from '../core/mini.js';
import { o as O, p as P } from '../core/art.js';
import { vif, Vif } from './vif.js';
import { lab } from './savoir.js';

/** Titre | famille | battements par minute | notes : lettre, dièse ou bémol, octave (' ou ,), durée après les deux points. */
const AIRS = `Au clair de la lune|c|130|C C C D E:2 D:2 C E D D C:4
Frère Jacques|c|130|C D E C C D E C E F G:2 E F G:2 G:.5 A:.5 G:.5 F:.5 E C G:.5 A:.5 G:.5 F:.5 E C C G, C:2 C G, C:2
Ah ! vous dirai-je, maman|c|130|C C G G A A G:2 F F E E D D C:2 G G F F E E D:2 G G F F E E D:2
Sur le pont d'Avignon|c|170|C C C:2 D D D:2 E F G C B, C D G, C C C:2 D D D:2 E F G C D B, C:2
J'ai du bon tabac|c|170|C D E C D:2 D E F:2 F:2 E:2 E:2 C D E C D:2 D E F:2 G:2 C:4
Alouette, gentille alouette|c|125|F:1.5 G:.5 A A G:.5 F:.5 G:.5 A:.5 F C F:1.5 G:.5 A A G:.5 F:.5 G:.5 A:.5 F:2
À la claire fontaine|c|150|C:2 C E E D E D C:2 C E E D E:2 E E D C E G E:2 G G E C E D:4
Ce n'est qu'un au revoir|c|105|C F:1.5 F:.5 F A G:1.5 F:.5 G A:.5 G:.5 F:1.5 F:.5 A C' D':3
Joyeux anniversaire|c|115|C:.75 C:.25 D C F E:2 C:.75 C:.25 D C G F:2 C:.75 C:.25 C' A F E D:2 Bb:.75 Bb:.25 A F G F:2
Malbrough s'en va-t-en guerre|c|150|C:.5 E E:.5 E:.5 D:.5 E:.5 F:1.5 E C:.5 D D:.5 D:.5 C:.5 D:.5 E:1.5 C C:.5 E E:.5 E:.5 D:.5 E:.5 F:1.5 A A:.5 G:.5 G:.5 G:.5 F D:.5 C:2
Vive le vent|n|185|E E E:2 E E E:2 E G C:1.5 D:.5 E:4 F F F:1.5 F:.5 F E E E:.5 E:.5 E D D E D:2 G:2
Douce nuit|n|100|G:1.5 A:.5 G E:3 G:1.5 A:.5 G E:3 D':2 D' B:3 C':2 C' G:3
Mon beau sapin|n|100|C F:.75 F:.25 F G A:.75 A:.25 A:1.5 A:.5 G:.5 A:.5 Bb E G F
Les anges dans nos campagnes|n|130|B B B D' D':1.5 C':.5 B:2 B A B D' B:1.5 A:.5 G:2 D':2 E':.5 D':.5 C':.5 B:.5 C':2 D':.5 C':.5 B:.5 A:.5 B:2 C':.5 B:.5 A:.5 G:.5 A:1.5 D:.5 D:2
We Wish You a Merry Christmas|n|165|D G G:.5 A:.5 G:.5 F#:.5 E E E A A:.5 B:.5 A:.5 G:.5 F# D D B B:.5 C':.5 B:.5 A:.5 G E D:.5 D:.5 E A F# G:2
L'Hymne à la joie, Beethoven|k|140|E E F G G F E D C C D E E:1.5 D:.5 D:2 E E F G G F E D C C D E D:1.5 C:.5 C:2
La Lettre à Élise, Beethoven|k|140|E':.5 D#':.5 E':.5 D#':.5 E':.5 B:.5 D':.5 C':.5 A:1.5 C:.5 E:.5 A:.5 B:1.5 E:.5 G#:.5 B:.5 C':1.5 E:.5 E':.5 D#':.5 E':.5 D#':.5 E':.5 B:.5 D':.5 C':.5 A:1.5 C:.5 E:.5 A:.5 B:1.5 E:.5 C':.5 B:.5 A:2
La Cinquième de Beethoven|k|200|r:.5 G:.5 G:.5 G:.5 Eb:3 r:.5 F:.5 F:.5 F:.5 D:4 r:.5 G:.5 G:.5 G:.5 Eb:.5 Ab:.5 Ab:.5 Ab:.5 G:.5 Eb':.5 Eb':.5 Eb':.5 C':2
La Petite Musique de nuit, Mozart|k|140|G r:.5 D:.5 G r:.5 D:.5 G:.5 D:.5 G:.5 B:.5 D' r C' r:.5 A:.5 C' r:.5 A:.5 C':.5 A:.5 F#:.5 A:.5 D r
La Marche turque, Mozart|k|105|B:.25 A:.25 G#:.25 A:.25 C':.5 r:.5 D':.25 C':.25 B:.25 C':.25 E':.5 r:.5 F':.25 E':.25 D#':.25 E':.25 B':.25 A':.25 G#':.25 A':.25 B':.25 A':.25 G#':.25 A':.25 C''
Le Printemps, Vivaldi|k|100|C:.5 E:.5 E:.5 E:.5 D:.25 C:.25 G:1.5 G:.25 F:.25 E:.5 E:.5 E:.5 D:.25 C:.25 G:1.5 G:.25 F:.25 E:.5 F:.25 G:.25 F:.5 E:.5 D
Le Toréador, Carmen de Bizet|k|110|C' D':.75 C':.25 A A A:.75 G:.25 A:.75 Bb:.25 A:2 Bb G:.75 C':.25 A:2 F D:.75 G:.25 C:3
L'amour est un oiseau rebelle, Carmen de Bizet|k|72|D' C#':.5 C':.5 C':.34 B:.33 Bb:.33 A:.5 G#:.5 G:.5 G:.5 F:.34 E:.33 F:.33 G:.5 F:.5 E:.5 E:.5 D:1.5
Le Lac des cygnes, Tchaïkovski|k|95|F#:2 B,:.5 C#:.5 D:.5 E:.5 F#:1.5 D:.5 F#:1.5 D:.5 F#:1.5 B,:.5 D:.5 B,:.5 G,:.5 D:.5 B,:3
La Danse de la fée Dragée, Tchaïkovski|k|115|G:.5 E:.5 G F# D# E D:.5 D:.5 D C#:.5 C#:.5 C# C:.5 C:.5 C B,:.5 E:.5 C:.5 E:.5 B,
Le Beau Danube bleu, Strauss|k|175|C C E G G:2 G' G' r E' E' r C C E G G:2 G' G' r F' F' r B, B, D A A:2 A' A' r F' F' r B, B, D A A:2 A' A' r E' E'
Guillaume Tell, Rossini|k|140|C:.25 C:.25 C:.5 C:.25 C:.25 C:.5 C:.25 C:.25 F:.5 G:.5 A:.5 C:.25 C:.25 C:.5 C:.25 C:.25 F:.5 A:.25 A:.25 G:.5 E:.5 C:.5
Dans l'antre du roi de la montagne, Grieg|k|150|A,:.5 B,:.5 C:.5 D:.5 E:.5 C:.5 E D#:.5 B,:.5 D# D:.5 Bb,:.5 D A,:.5 B,:.5 C:.5 D:.5 E:.5 C:.5 E:.5 A:.5 G:.5 E:.5 C:.5 E:.5 G:2
Au matin, Grieg|k|90|G:.5 E:.5 D:.5 C:.5 D:.5 E:.5 G:.5 E:.5 D:.5 C:.5 D:.25 E:.25 D:.25 E:.25 G:.5 E:.5 G:.5 A:.5 E:.5 A:.5 G:.5 E:.5 D:.5 C:1.5
La Toccata en ré mineur, Bach|k|85|A':.25 G':.25 A':2 r:.5 G':.25 F':.25 E':.25 D':.25 C#':.75 D':2 r A:.25 G:.25 A:2 r:.5 E:.5 F:.5 C#:.5 D:2
La Berceuse de Brahms|k|90|E:.5 E:.5 G:2 E:.5 E:.5 G:2 E:.5 G:.5 C' B:1.5 A:.5 A G D:.5 E:.5 F D D:.5 E:.5 F:2 D:.5 F:.5 B:.5 A:.5 G B C':3
La Symphonie du Nouveau Monde, Dvořák|k|90|E:1.5 G:.5 G:2 E:1.5 D:.5 C:2 D:1.5 E:.5 G:1.5 E:.5 D:4 E:1.5 G:.5 G:2 E:1.5 D:.5 C:2 D:1.5 E:.5 D:1.5 C:.5 C:4
Le French cancan, Offenbach|k|200|C:2 D:.5 F:.5 E:.5 D:.5 G G G:.5 A:.5 E:.5 F:.5 D D D:.5 F:.5 E:.5 D:.5 C:.5 C':.5 B:.5 A:.5 G:.5 F:.5 E:.5 D:.5
La donna è mobile, Verdi|k|85|B:.5 B:.5 B:.5 D':.75 C':.25 A:.5 A:.5 A:.5 A:.5 C':.75 B:.25 G:.5 B:.5 A:.5 G:.5 F#:.75 E:.25 E:.5 D:1.5
La Marche nuptiale, Wagner|k|85|C F:.75 F:.25 F:2 C G:.75 E:.25 F:2 C F:.75 Bb:.25 Bb A:.75 G:.25 F E:.75 F:.25 G:2
La Marche funèbre, Chopin|k|65|A A:.75 A:.25 A:2 A A:.75 A:.25 A C':.75 B:.25 B:.75 A:.25 A:.75 G#:.25 A:2
La Chevauchée des Walkyries, Wagner|k|125|F#:.25 B:.75 F#:.25 B:.5 D':1.5 B:1.5 D':.75 B:.25 D':.5 F#':1.5 D':1.5 F#':.75 D':.25 F#':.5 A':1.5 A:1.5 D':.75 A:.25 D':.5 F#':3
Ainsi parlait Zarathoustra, Strauss|k|105|C:2 G:2 C':4 E':.5 Eb':3.5 r C:2 G:2 C':4 Eb':.5 E':3.5
Le Canon de Pachelbel|k|125|E':2 D':2 C':2 B:2 A:2 G:2 A:2 B:2 C':2 B:2 A:2 G:2 F:2 E:2 F:2 D:2
La Première Gymnopédie, Satie|k|80|F#' A' G' F#' C#' B C#' D' A:3 F#:4 r F#' A' G' F#' C#' B C#' D' A:3
Le Vol du bourdon, Rimski-Korsakov|k|130|E':.25 D#':.25 D':.25 C#':.25 D':.25 C#':.25 C':.25 B:.25 C':.25 B:.25 Bb:.25 A:.25 G#:.25 G:.25 F#:.25 F:.25 E:.25 F:.25 F#:.25 G:.25 G#:.25 G:.25 F#:.25 F:.25 E:.25 F:.25 F#:.25 G:.25 G#:.25 A:.25 Bb:.25 B:.25
Le Boléro, Ravel|k|75|C':1.5 B:.25 C':.25 D':.25 C':.25 B:.25 A:.25 C':.5 C':.25 A:.25 C':1.5 B:.25 C':.25 A:.25 G:.25 E:.25 F:.25 G:2.5
La Marseillaise|h|110|D:.25 D:.5 D:.25 G G A A D':1.5 B:.5 G:.75 G:.25 B:.75 G:.25 E C':2 A:.75 F#:.25 G:2
L'hymne anglais|h|100|G G A F#:1.5 G:.5 A B B C' B:1.5 A:.5 G A G F# G:3
L'hymne américain|h|100|G:.75 E:.25 C E G C':2 E':.75 D':.25 C' E F# G:2 G:.5 G:.5 E':1.5 D':.5 C' B:2 A:.75 B:.25 C' C' G E C
L'hymne allemand|h|100|G:1.5 A:.5 B A C' B A:.5 F#:.5 G E' D' C' B A B:.5 G:.5 D':2
Bella ciao|m|140|E:.5 A:.5 B:.5 C':.5 A:1.5 E:.5 A:.5 B:.5 C':.5 A:1.5 E:.5 A:.5 B:.5 C' B:.5 A:.5 C' B:.5 A:.5 E' E' E':2
Korobeïniki, l'air russe des blocs qui tombent|m|150|E' B:.5 C':.5 D' C':.5 B:.5 A A:.5 C':.5 E' D':.5 C':.5 B:1.5 C':.5 D' E' C' A A:2
La Cucaracha|m|130|C:.5 C:.5 C:.5 F:1.5 A C:.5 C:.5 C:.5 F:1.5 A:2 F F:.5 F:.5 E:.5 E:.5 D:.5 D:.5 C:2
Oh! Susanna|m|150|C:.5 D:.5 E G G A G E C:1.5 D:.5 E E D C D:2
Oh When the Saints|m|180|C E F G:5 C E F G:5 C E F G:2 E:2 C:2 E:2 D:5
Yankee Doodle|m|180|C C D E C E D G, C C D E C:2 B,:2 C C D E F E D C B, G, A, B, C:2 C:2
Greensleeves|m|140|A C':2 D' E':1.5 F':.5 E' D':2 B G:1.5 A:.5 B C':2 A A:1.5 G#:.5 A B:2 G# E:3
Amazing Grace|m|100|C F:2 A:.5 F:.5 A:2 G F:2 D C:2 C F:2 A:.5 F:.5 A:2 G C':4
Hava Nagila|m|130|E E:1.5 G#:.5 F:.5 E:.5 G# G#:1.5 B:.5 A:.5 G#:.5 A A:1.5 C':.5 B:.5 A:.5 G#:.5 F:.5 E:3
Le carillon de Big Ben|m|75|E C D G,:3 G, D E C:3
La Symphonie n° 40, Mozart|k|195|Eb':.5 D':.5 D' Eb':.5 D':.5 D' Eb':.5 D':.5 D' Bb':2 Bb':.5 A':.5 G' G':.5 F':.5 Eb' Eb':.5 D':.5 C' C':2
La Surprise, Haydn|k|150|C C E E G G E:2 F F D D B, B, G,:2 C C E E G G E:2 C' C' F# F# G:2
The Entertainer, Joplin|m|150|D:.5 D#:.5 E:.5 C' E:.5 C' E:.5 C':2.5 C':.5 D':.5 D#':.5 E':.5 C':.5 D':.5 E' B:.5 D' C':2
Drunken Sailor|m|190|A A:.5 A:.5 A A:.5 A:.5 A D F A G G:.5 G:.5 G G:.5 G:.5 G C E G A A:.5 A:.5 A A:.5 A:.5 A B C' D' C' A G E D:2 D:2
Adeste fideles|n|120|G G:2 D G A:2 D:2 B A B C' B:2 A:2 G G:2 F# E F# G A B F#:2 E:1.5 D:.5 D:3
Joy to the World|n|210|C':2 B:1.5 A:.5 G:3 F E:2 D:2 C:3 G A:3 A B:3 B C':3
Deck the Halls|n|170|G:1.5 F:.5 E D C D E C D:.5 E:.5 F:.5 D:.5 E:1.5 D:.5 C B, C:2 D:1.5 E:.5 F D E:1.5 F:.5 G D E:.5 F#:.5 G A:.5 B:.5 C' B A G:2
Carol of the Bells, Leontovytch|n|190|Bb A:.5 Bb:.5 G Bb A:.5 Bb:.5 G Bb A:.5 Bb:.5 G Bb A:.5 Bb:.5 G Bb A:.5 Bb:.5 G Bb A:.5 Bb:.5 G
Jésus que ma joie demeure, Bach|k|270|G A B D' C' C' E' D' D' G' F#' G' D' B G A B C' D' E' D' C' B A B G F# G A D F# A C' B A B
Le Menuet en sol, cahier de Bach|k|150|D' G:.5 A:.5 B:.5 C':.5 D' G G E' C':.5 D':.5 E':.5 F#':.5 G' G G C' D':.5 C':.5 B:.5 A:.5 B C':.5 B:.5 A:.5 G:.5 F# G:.5 A:.5 B:.5 G:.5 A:3
La Sonate au clair de lune, Beethoven|k|58|G#,:.33 C#:.33 E:.34 G#,:.33 C#:.33 E:.34 G#,:.33 C#:.33 E:.34 G#,:.33 C#:.33 E:.34 A,:.33 C#:.33 E:.34 A,:.33 C#:.33 E:.34 A,:.33 D:.33 F#:.34 A,:.33 D:.33 F#:.34 G#,:.33 C:.33 F#:.34 G#,:.33 C#:.33 E:.34 G#,:.33 C#:.33 D#:1.34
Pomp and Circumstance, Elgar|k|95|C':2 B:.5 C':.5 D' A:2 G:2 F:2 E:.5 F:.5 G D:3
La Badinerie, Bach|k|100|D':.5 F':.25 D':.25 A:.5 D':.25 A:.25 F:.5 A:.25 F:.25 D A,:.25 D:.25 F:.25 D:.25 E:.25 D:.25 E:.25 D:.25 C#:.25 E:.25 G:.25 E:.25 F:.5 D:.5
Glory, Glory, Hallelujah|m|120|G:1.5 F:.5 E:.75 G:.25 C':.75 D':.25 E':2 C':2 A:1.5 B:.5 C':.75 B:.25 C':.75 A:.25 G:2 E:2 G:1.5 F:.5 E:.75 G:.25 C':.75 D':.25 E':2 C':2 C' D' D' C' B C':2
Scarborough Fair|m|160|D:2 D A A A E:1.5 F:.5 E D:4 A C' D':2 C' A B G A:4
London Bridge|m|150|G:1.5 A:.5 G F E F G:2 D E F:2 E F G:2 G:1.5 A:.5 G F E F G:2 D:2 G:2 E C:3
L'Alléluia du Messie, Haendel|k|90|C':1.5 G:.5 A:.5 G:.5 r C':1.5 G:.5 A:.5 G:.5 r`.split('\n').map(s => {
  const [name, fam, bpm, l] = s.split('|'), S = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }; let at = 0; const n = []; for (const w of l.split(' ')) { const [, a, x, o, d] = /^([A-Gr])([#b]?)([',]*)(?::([\d.]+))?$/.exec(w), len = +(d ?? 1); if (a !== 'r') n.push({ k: S[a] + (x === '#' ? 1 : x ? -1 : 0) + [...o].reduce((v, c) => v + (c === ',' ? -12 : 12), 0), at: at * 60 / bpm, d: len * 60 / bpm }); at += len; }
  const lo = Math.min(...n.map(e => e.k)); if (lo < -5) for (const e of n) e.k += 12; return { name, fam, bpm: +bpm, n, len: at * 60 / bpm };
});
const LOW = -5, HIGH = 24, BLACK = new Set([1, 3, 6, 8, 10]), mod = k => (k % 12 + 12) % 12, WHITES = []; for (let k = LOW; k <= HIGH; k++) if (!BLACK.has(mod(k))) WHITES.push(k);
/* ---------- Les tours joués à l'air ---------- */
const PLAIN = 0, FAST = 1, BACK = 2, BEAT = 3, SHORT = 4, PAIR = 5, WHO = 6, WRONG = 7, SAD = 8, FX = ['Quel est cet air ?', 'En accéléré !', 'À l\'envers !', 'Rien que le rythme !', 'Six notes, pas une de plus', 'Deux airs mêlés, trouve-en un', 'Qui l\'a composé ?', 'Touche à la fausse note', 'En version triste'];
const maker = a => /, [A-Z][^,]*$/.test(a.name) && !a.name.startsWith('Glory') ? a.name.split(', ').at(-1).replace('Carmen de ', '') : null, MAKERS = [...new Set(AIRS.map(maker).filter(Boolean))], MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Un air en majeur, fini sur sa tonique : on peut l'attrister. */
const tonic = a => { const t = mod(a.n.at(-1).k); return a.n.every(e => MAJOR.includes(mod(e.k - t))) ? t : -1; };
const TAPPED = /Vive le vent|Marseillaise|Guillaume|Cinquième|anniversaire|Cucaracha|Boléro|Toréador|funèbre|Alouette|au revoir|Frère Jacques|Malbrough|Glory|nuptiale|Entertainer|Susanna/;
const FITS = { [FAST]: () => true, [BACK]: () => true, [BEAT]: a => TAPPED.test(a.name), [SHORT]: a => a.n.length > 8 && a.n[6].at < 5.5, [PAIR]: a => a.n.length > 9 && a.len < 16, [WHO]: a => !!maker(a), [WRONG]: a => (a.fam !== 'k' || /joie|Élise/.test(a.name)) && a.n.length > 11 && a.len < 14, [SAD]: a => tonic(a) >= 0 && a.n.some(e => [4, 9, 11].includes(mod(e.k - tonic(a)))) };
/** Les notes telles qu'on va les entendre. */
const score = q => {
  const a = AIRS[q.i], same = f => ({ len: a.len, n: a.n.map(f) }); switch (q.fx) {
    case FAST: return { len: a.len / 2.1, n: a.n.map(e => ({ k: e.k, at: e.at / 2.1, d: e.d / 2.1 })) };
    case BACK: return { len: a.len, n: a.n.map(e => ({ k: e.k, at: a.len - e.at - e.d, d: e.d })).reverse() };
    case BEAT: return same(e => ({ ...e, k: 7, d: Math.min(e.d, .5) }));
    case SHORT: return { len: a.n[5].at + a.n[5].d, n: a.n.slice(0, 6) };
    case PAIR: { const b = AIRS[q.j], up = Math.max(...a.n.map(e => e.k)) + 12 <= HIGH ? 12 : 0; return { len: Math.max(a.len, b.len), n: [...a.n.map(e => ({ ...e, k: e.k + up, hue: COL[2] })), ...b.n.map(e => ({ ...e, hue: COL[1] }))].sort((x, y) => x.at - y.at) }; }
    case WRONG: return same((e, i) => i === q.j ? { ...e, k: q.x } : e);
    case SAD: { const t = tonic(a); return same(e => ({ ...e, k: e.k - ([4, 9, 11].includes(mod(e.k - t)) ? 1 : 0) })); }
  } return a;
};
const make = (r, k) => {
  const i = r.sac([...AIRS.keys()], 0, 13), a = AIRS[i], l0 = Object.keys(FITS).map(Number).filter(f => FITS[f](a)), lure = r() < .62, fx = k > 1 && lure ? r.pick([...l0, ...l0.filter(f => f > BACK)]) : PLAIN, q = { i, fx };
  if (fx === WRONG) { const n = a.n, on = new Set(n.map(e => mod(e.k))), j = q.j = Math.round(n.length * r.range(.45, .8)), was = n[j].k, l = r.shuffle([3, -3, 4, -4, 1, -1, 2, -2]).map(d => was + d).filter(v => v >= LOW && v <= HIGH && !on.has(mod(v)) && v !== n[j - 1].k); q.x = l[0] ?? was + 6; q.at = n[j].at; q.o = ['Fausse note !']; q.k = 0; return q; }
  if (fx === WHO) { const w = maker(a); q.o = r.shuffle([w, ...r.shuffle(MAKERS.filter(e => e !== w)).slice(0, 3)]); q.k = q.o.indexOf(w); return q; }
  const same = r.shuffle(AIRS.filter(e => e !== a && e.fam === a.fam)), more = r.shuffle(AIRS.filter(e => e.fam !== a.fam)), l = [...same.slice(0, a.fam === 'k' ? 3 : 2), ...more].slice(0, 3); if (fx === PAIR) { const b = more.find(e => FITS[PAIR](e)) ?? more[0]; q.j = AIRS.indexOf(b); l[2] = b; }
  q.o = r.shuffle([a, ...l]).map(e => e.name); q.k = q.o.indexOf(a.name); if (fx === PAIR) q.k2 = q.o.indexOf(AIRS[q.j].name); return q;
};
const X = k => { const w = 100 / WHITES.length, i = WHITES.findIndex(e => e >= k); return BLACK.has(mod(k)) ? [i * w - w * .3, w * .6] : [i * w, w]; };
/** Le clavier, ses touches enfoncées, et les notes jouées qui montent. */
function board(c, s, t, h, col, loop) {
  const w = 100 / WHITES.length, KH = Math.min(30, h * .4), y0 = h - KH, u = loop ? t % (s.len + 1.2) : t, on = new Map(), D = T.dark; s.n.forEach((e, i) => { const a = u - e.at; if (a < 0 || a > 2.4) return; const [x, W] = X(e.k), hue = e.hue ?? COL[[1, 2, 3, 6, 7, 5][i % 6]], len = Math.min(a, e.d) * 24, top = y0 - a * 24; if (a < e.d * .9) on.set(e.k, hue); const o = clamp(1 - (a - 1.5) / .9, 0, 1) * clamp(top + len > 0 ? 1 : 0, 0, 1); if (o > 0) { c.globalAlpha = o; box(c, x + .5, Math.max(0, top), W - 1, Math.max(1.5, Math.min(len, y0 - 1 - Math.max(0, top))), 1.2, hue); c.globalAlpha = 1; } });
  box(c, -1.5, y0 - 1.5, 103, KH + 3, 2.4, D ? '#4A515D' : '#16181D'); WHITES.forEach((k, i) => { const p = on.get(k); box(c, i * w + .25, y0 + (p ? .6 : 0), w - .5, KH - (p ? .6 : 0), 1, p ?? (D ? '#E3E6EB' : '#fff')); }); for (let k = LOW; k <= HIGH; k++) if (BLACK.has(mod(k))) { const [x, W] = X(k); box(c, x, y0 - .4, W, KH * .6, .8, on.get(k) ?? '#16181D'); }
}
/** « de Paul », « d'Anni ». */
export const de = n => (/^[aeiouyàâéèêëîïôûüœ]/i.test(n) ? 'd\'' : 'de ') + n;
let loud = null;
export class Ear extends Vif {
  /** La place de « Écoute le téléphone de… », sous la surprise. */
  get under() { return 16; }
  tune(q) { return score(q); }
  /** Ce qui doit sonner entre deux images. */
  ring(u) { const { s } = this; while (this.i < s.n.length && s.n[this.i].at <= u) { const e = s.n[this.i++]; if (this.here && u - e.at < .25 && this.g.live()) piano(e.k, .95); } }
  fresh() { super.fresh(); this.s = this.tune(this.q); this.i = 0; this.from = performance.now() + 450; }
  get here() { const g = this.g; return loud ?? g.id === Math.min(...g.ids); }
  place() { super.place(); const A = this.g.area; this.hp = { x: A.x + A.w - 62, y: A.y + (A.w > A.h * 1.15 ? 2 : this.extra ? 64 : 38), w: 48, h: 44 }; }
  down(p) { if (this.hp && inRect(p, this.hp, 4)) { loud = !this.here; this.hush?.(); this.g.sfx('pick'); this.g.buzz('click'); return; } super.down(p); }
  paint(c, b, dt, n) {
    const { g, s } = this, t = (n - this.from) / 1000, u = t % (s.len + 1.2); if (u < (this.u ?? 0)) this.i = 0; this.u = u; if (t >= 0) this.ring(u, t);
    super.paint(c, b, dt, n); const o = this.hp, on = this.here, x = o.x + o.w / 2, y = o.y + o.h / 2; box(c, o.x, o.y, o.w, o.h, 13, on ? T.ink : T.panel); const k = on ? T.bg : T.sub; c.fillStyle = k; c.beginPath(); for (const [a, d] of [[-13, -4], [-8, -4], [-1, -10], [-1, 10], [-8, 4], [-13, 4]]) c.lineTo(x + a, y + d); c.closePath(); c.fill(); if (on) { c.strokeStyle = k; c.lineWidth = 2.6; c.lineCap = 'round'; for (const r of [6, 11]) { c.beginPath(); c.arc(x + 1, y, r, -.75, .75); c.stroke(); } } else { line(c, k, 2.6, [x + 5, y - 5], [x + 13, y + 5]); line(c, k, 2.6, [x + 13, y - 5], [x + 5, y + 5]); }
    const first = Math.min(...g.ids), word = !on ? first === g.id ? 'Le son est coupé ici' : `Écoute le téléphone ${de(g.name(first))}` : audioState().state === 'running' ? '' : 'Monte le son'; if (word) text(c, word, g.W / 2, b.y + (this.extra ? 86 : 50), 14.5, T.sub, { w: 600, max: b.w - 140 });
  }
}
/** La fausse note se touche au vol : la réponse est l'instant où l'on a tapé. */
class Air extends Ear {
  place() { super.place(); if (this.but?.length === 1) { const b = this.but[0], A = this.g.area, w = Math.min(this.lie ? A.w * .4 : A.w - 60, 340); this.but[0] = { x: this.lie ? b.x : A.x + (A.w - w) / 2, y: this.lie ? A.y + A.h / 2 - 60 : b.y - 10, w, h: this.lie ? 120 : Math.max(b.h, 90) }; } }
  try(a) { if (this.q.fx !== WRONG) return super.try(a); const u = +(this.u ?? 0).toFixed(2); if (!this.good(this.q, u)) this.no = { a: 0, t: performance.now() }; this.say(u); }
  on(f, d) { super.on(f, d.e !== undefined && d.a !== undefined && this.q?.fx === WRONG ? { ...d, a: 0 } : d); }
}
const solo = q => q.fx === WRONG;
const G = {
  id: 'airs', name: 'Quel air ?', cat: 'culture', wide: true, gap: 3.2, max: 24, secs: 100, slow: 9.5, fast: 3, n: q => q.o.length, good: (q, a) => solo(q) ? a >= q.at - .02 && a < q.at + 2.6 : a === q.k || a === q.k2, solve: (q, r) => solo(q) ? q.at + .4 : q.k2 !== undefined && r() < .5 ? q.k2 : q.k, hold: q => solo(q) ? .3 : 1.1, lab, make, size: lie => lie ? [100, 74] : [100, 78],
  rule: 'Le piano joue un air connu. Touche son titre avant les autres.', title: q => FX[q.fx], play: (c, q, t, v) => { const name = solo(q) ? 9 : 0; board(c, v.s, Math.max(0, (performance.now() - v.from) / 1000), v.S.h - name, null, true); if (name) text(c, AIRS[q.i].name, 50, v.S.h - 2.5, 5.6, T.ink, { w: 700, max: 98 }); },
  how: 'Comptines, chants de Noël, classiques, hymnes. Un seul téléphone joue, celui de l\'hôte ; le haut-parleur en haut à droite allume ou coupe le tien. Une question sur deux joue un tour : l\'air passe à l\'envers, en version triste, réduit à son rythme ou à six notes, mêlé à un autre, ou avec une fausse note à attraper au vol. Une erreur te bloque un instant.',
  art: P('M4 2.500H20a2 2 0 0 1 2 2V19.500a2 2 0 0 1 -2 2H4a2 2 0 0 1 -2 -2V4.500a2 2 0 0 1 2 -2Z', 'K') + P('M4 7H8.900V19.500H4ZM9.600 7H14.400V19.500H9.600ZM15.100 7H20V19.500H15.100Z', 'W') + P('M7.700 6H10.800V13.500H7.700ZM13.200 6H16.300V13.500H13.200Z', 'K') + O(6.400, 16.400, 1.700, 'R'),
};
export const airs = { ...vif(G), client: g => new Air(g, G), bot: buzzBot(make, G.solve, G.slow, G.fast, { hold: q => solo(q) ? q.at + .5 : 1.1, hard: q => solo(q) ? .14 : q.fx ? 1.1 : 1 }) };
airs.demo = [6.5, (c, t) => { const s = AIRS[15]; board(c, s, t, 78, null, false); const ok = t > 4.4; for (const [i, w] of ['Au matin', 'L\'Hymne à la joie'].entries()) { const y = 84 + i * 0; box(c, 2 + i * 49, y, 47, 14, 4, i && ok ? COL[2] : T.cell); text(c, w, 25.5 + i * 49, y + 7.4, 5.6, i && ok ? '#fff' : T.ink, { w: 700, max: 42 }); } }];
export { AIRS };
