import { course, noir, attaque, bombes, melee, pioche } from './blocs.js';
import { silhouette } from './silhouette.js';
import { trainees } from './run.js';
import { dix, memoire } from './solo.js';
import { cascade } from './cascade.js';
import { pianos } from './piano.js';
import { remparts } from './remparts.js';
import { bluff } from './trio.js';
import { ronde } from './ronde.js';
import { ombre } from './ombre.js';
import { rodeo } from './rodeo.js';
import { radeau } from './radeau.js';
import { cible, balance } from './chiffres.js';
import { passe, fusion, sprint, sursis, pif } from './plus.js';
import { reflexe, demineur, patate } from './share.js';
import { serpents } from './serpents.js';
import { territoire } from './territoire.js';
import { trou } from './trou.js';
import { butin } from './butin.js';
import { crue } from './crue.js';
import { moisson } from './moisson.js';
import { escorte, peche } from './escorte.js';
import { ciseaux, rouleau } from './ciseaux.js';
import { copeaux } from './copeaux.js';
import { cache } from './cache.js';
import { coffre } from './coffre.js';
import { cabrioles } from './cabrioles.js';
import { bancal } from './bancal.js';
import { pareilles, dizaine } from './tuiles.js';
import { dixvol, chenille } from './dixvol.js';
import { dixbilles } from './dixbilles.js';
import { raccourci } from './raccourci.js';
import { corsaires } from './corsaires.js';
import { doublons } from './doublons.js';
import { croquis } from './croquis.js';
import { fleau } from './fleau.js';
import { prisonnier } from './prisonnier.js';
import { pilon } from './pilon.js';
import { petanque } from './petanque.js';
import { penaltys } from './penaltys.js';
import { parking } from './parking.js';
import { memedix } from './memedix.js';
import { contagion } from './contagion.js';
import { incognito } from './incognito.js';
import { innocents } from './innocents.js';
import { musee } from './musee.js';
import { loup } from './loup.js';
import { fleches } from './fleches.js';
import { piles } from './piles.js';
import { douze } from './douze.js';
import { commande } from './burger.js';
import { petitbac } from './petitbac.js';
import { escargots } from './escargots.js';
import { cinqdes } from './cinqdes.js';
import { dalles } from './dalles.js';
import { cartes } from './cartes.js';
import { menteur } from './menteur.js';
import { crane } from './crane.js';
import { interdit } from './interdit.js';
import { derniere } from './derniere.js';
import { sixieme, sansmot } from './mains.js';
import { faussaire } from './faussaire.js';
import { escadrille } from './avions.js';
import { toupies, couronne, ballon, chars } from './cogne.js';
import { atelier } from './atelier.js';
import { banquise, foule, lames, circuit } from './foule.js';
import { petards, cellules, obus } from './petards.js';
import { tranche, couteaux, paniers, invasion, billes, passerelle } from './stands.js';
import { taupes, soleil, chaises, centmetres, arc } from './fete.js';
import { echo } from './echo.js';
import { trombone } from './trombone.js';
import { tamtam } from './tamtam.js';
import { meneur } from './meneur.js';
import { traversee, helice, anneaux, liane } from './parcours.js';
import { gouttes, colonnes, bulles } from './chaines.js';
import { billard } from './billard.js';
import { vis } from './vis.js';
import { catapulte } from './catapulte.js';
import { echasses } from './echasses.js';
import { flipper } from './flipper.js';
import { golf, quilles } from './pistes.js';
import { surf } from './surf.js';
import { chute } from './chute.js';
import { briques } from './briques.js';
import { compte, serpentin, signe, ordre, monnaie, ratures } from './calcul.js';
import { vingtun, plusun, sept } from './calcul2.js';
import { battement, vague, cube, envers, voies, tunnel, averse, rebond } from './courses.js';
import { cohue } from './cohue.js';
import { neige } from './neige.js';
import { assaut } from './assaut.js';
import { toboggan } from './toboggan.js';
import { canonnade } from './canonnade.js';
import { perles } from './perles.js';
import { pattes } from './pattes.js';
import { dunes } from './dunes.js';
import { ponts } from './ponts.js';
import { OEIL } from './juste.js';
import { VIF } from './vif.js';
import { SAVOIR } from './savoir.js';
import { surcarte } from './france.js';
import { apeupres } from './estime.js';
import { mise } from './mise.js';
import { roue } from './roue.js';
import { gateau } from './gateau.js';
import { cabane } from './cabane.js';
import { pigeons } from './pigeons.js';
import { aspirateurs } from './aspirateurs.js';
import { abeilles } from './abeilles.js';
import { tourelles } from './tourelles.js';
import { racines } from './racines.js';
import { usine } from './usine.js';
import { passetrappe } from './passetrappe.js';
import { volee } from './volee.js';
import { dominos } from './dominos.js';
import { chasse } from './chasse.js';
import { tour } from './tour.js';
import { convoi } from './convoi.js';
import { chapeau } from './chapeau.js';
import { metamorphose } from './metamorphose.js';
import { lune } from './lune.js';
import { rails } from './rails.js';
import { parts } from './parts.js';
import { bus } from './bus.js';
import { frises } from './frise.js';
import { lasso } from './lasso.js';
import { tri } from './tri.js';
import { dico } from './dico.js';
import { milieu } from './milieu.js';
import { avis, zoom } from './regard.js';
import { crepes } from './crepes.js';
import { classe } from './classe.js';
import { ballet } from './ballet.js';
import { mission } from './mission.js';
import { file } from './file.js';
import { touche } from './touche.js';
import { jardin } from './jardin.js';
import { photo } from './photo.js';
import { terrier } from './terrier.js';
import { remue } from './remue.js';
import { valise } from './valise.js';
import { tourneboule } from './tourneboule.js';
import { express } from './express.js';
import { trace } from './trace.js';
import { paroi } from './paroi.js';
import { douane } from './douane.js';
import { sautemouton } from './sautemouton.js';
import { cabre } from './cabre.js';
import { cornet } from './cornet.js';
import { ferraille } from './ferraille.js';
import { gloutons } from './gloutons.js';
import { montgolfiere } from './montgolfiere.js';
import { mainmise } from './mainmise.js';
import { evacuation } from './evacuation.js';
import { coinacoin } from './coinacoin.js';
import { differences } from './differences.js';
import { ascenseur } from './ascenseur.js';
import { meteores } from './meteores.js';
import { doigts } from './doigts.js';
import { indices } from './indices.js';
import { voyage, boussole } from './voyage.js';
import { puzzle } from './puzzle.js';
import { contour } from './contour.js';
import { nappe } from './nappe.js';
import { limonade } from './limonade.js';
import { deminage } from './deminage.js';
import { fantomes } from './fantomes.js';
import { reines, astres } from './grilles.js';
import { bruits } from './bruits.js';
import { laser } from './laser.js';
import { pourtous } from './pourtous.js';
import { controle } from './controle.js';
import { moutons } from './moutons.js';
import { verre } from './verre.js';
import { manege } from './manege.js';
import { front } from './front.js';
import { mensonge } from './mensonge.js';
import { saut } from './saut.js';
import { perceur } from './perceur.js';
import { carillon } from './carillon.js';
import { equipage } from './equipage.js';
import { casse } from './casse.js';
import { hohisse } from './hohisse.js';
import { taxi } from './taxi.js';
import { girafes } from './girafes.js';
import { gonflable } from './gonflable.js';
import { atable } from './atable.js';
import { couette } from './couette.js';
import { distributeur } from './distributeur.js';
import { piecemontee } from './piecemontee.js';
import { grossebulle } from './grossebulle.js';
import { scie } from './scie.js';
import { planete } from './planete.js';
import { enfilade } from './enfilade.js';
import { urgences } from './urgences.js';
import { ressort } from './ressort.js';
import { puces } from './puces.js';
import { tapis } from './tapis.js';
import { automates } from './automates.js';
import { invisibles } from './invisibles.js';
import { grillemots } from './grillemots.js';
import { pluslong } from './pluslong.js';
import { bombemots } from './bombemots.js';
import { gobelets } from './gobelets.js';
import { airs } from './airs.js';
import { lancecubes } from './lancecubes.js';
import { goupilles } from './goupilles.js';
import { ile } from './ile.js';
import { pince } from './pince.js';
import { croco } from './croco.js';
import { harpon } from './harpon.js';
import { quatre } from './quatre.js';
import { familles } from './familles.js';
import { sable } from './sable.js';
import { duel } from './duel.js';
import { potier } from './potier.js';
import { telephone } from './telephone.js';
import { gelee } from './gelee.js';
import { recul } from './recul.js';
import { trampoline } from './trampoline.js';
import { cassecou } from './cassecou.js';
import { cachees } from './cachees.js';
import { mystere } from './mystere.js';
import { flechettes } from './flechettes.js';
import { TETES } from './tetes.js';
import { derapages } from './derapages.js';
import { mine } from './mine.js';
import { conquete } from './conquete.js';
import { portes } from './portes.js';
import { qui, telepathie, dessous, voleurs, encheres } from './nous.js';
import { imposteur } from './imposteur.js';
import { totem } from './totem.js';
import { loto } from './loto.js';
import { torpilles } from './torpilles.js';
import { horde } from './horde.js';
import { bucheron } from './bucheron.js';
import { aubord } from './aubord.js';
import { engrenages } from './engrenages.js';
import { ricochets } from './ricochets.js';
import { gratte } from './gratte.js';
import { carafe } from './carafe.js';
import { petittest, grandtest } from './examen.js';
import { matrice, pli, patron, horsloi, pesee, profil, rapport, motdetrop } from './tests.js';
import { deuxavant, chiffre, rebours, barrage, mosaique, voisins, tiges } from './tests2.js';
import { lefil, aveugle, consigne } from './tests3.js';
import { eclair, heure, pyramide, sudoku, multiples, devine } from './calcul3.js';

/** Les rayons du salon : leur nom, et ce qu'on y trouve. */
export const CATS = [
  ['arenes', 'Arènes', 'Tout le monde sur le même terrain.'],
  ['tests', 'Tests d\'intelligence', 'Logique, espace, mémoire, vitesse et mots, comme dans les vrais tests.'],
  ['courses', 'Courses', 'On avance, on évite, et ça va de plus en plus vite.'],
  ['blocs', 'Blocs', 'Des pièces à poser, à glisser, à casser. Chacun voit la grille des autres.'],
  ['calcul', 'Calcul', 'Du calcul tout simple, mais il faut aller vite.'],
  ['adresse', 'Adresse', 'Du rythme, des réflexes et un pouce qui ne tremble pas.'],
  ['oeil', 'Coup d\'œil', 'La même question à tous, puis les réponses côte à côte.'],
  ['nous', 'Entre nous', 'On se devine, on se trahit, et on choisit tous en secret.'],
  ['culture', 'Culture', 'Des choses à savoir, et à dire avant les autres.'],
  ['tete', 'Méninges', 'De la mémoire, de la logique et de la patience.'],
];
const IN = Object.fromEntries(Object.entries({
  arenes: 'serpents territoire trou remparts trainees', blocs: 'chute briques blocs partage fusion cascade silhouette', calcul: 'dix compte serpentin signe ordre monnaie ratures',
  courses: 'surf toboggan echasses pattes dunes perles traversee helice anneaux liane battement cube rebond vague averse voies envers tunnel', adresse: 'piano reflexe patate', nous: 'bluff pif', tete: 'memoire demineur',
}).flatMap(([c, l]) => l.split(' ').map(id => [id, c])));
/** Un jeu et ses façons de jouer. at : ses variantes, la première par défaut. */
const game = (id, name, ...at) => { const f = { id, name, at, cat: IN[id] ?? at[0].cat, trio: at.some(m => m.trio) }; for (const m of at) { m.fam = f; m.label ??= m.name; } return f; };
const one = m => game(m.id, m.name, m);
export const GAMES = [
  game('serpents', 'Serpents', ...serpents), game('territoire', 'Territoire', ...territoire), game('trou', 'Trou noir', ...trou),
  game('toupies', 'Toupies', ...toupies, atelier), game('neige', 'Boule de neige', ...neige), game('fantomes', 'Les fantômes', ...fantomes), one(convoi), one(couronne), one(ile), one(pince), one(moutons), one(pourtous), one(butin), one(moisson), one(cache), one(contagion), game('incognito', 'Incognito', ...incognito, innocents), one(musee), one(photo), one(terrier), one(carillon), one(trombone), one(tamtam), one(meneur), one(equipage), one(casse), one(hohisse), one(taxi), one(deminage), one(front), one(mission), one(touche), one(express), one(file), one(douane), one(mensonge), one(loup), one(classe), one(ballet), one(automates), one(invisibles), one(ballon), game('chars', 'Chars', ...chars), game('escadrille', 'Escadrille', ...escadrille), one(banquise), one(foule), one(conquete), game('lames', 'Lames', ...lames), game('fleau', 'Fléau', ...fleau), game('harpon', 'Le harpon', ...harpon), game('prisonnier', 'Balle au prisonnier', ...prisonnier), game('corsaires', 'Corsaires', ...corsaires), one(circuit), game('petards', 'Pétards', ...petards), game('cellules', 'Cellules', ...cellules), one(obus), one(cohue), one(mine), one(horde), one(assaut), one(ponts),
  one(gelee), one(metamorphose), one(cassecou), one(surf), one(sautemouton), one(cabre), one(cornet), one(trace), one(paroi), one(toboggan), one(raccourci), one(copeaux), one(cabrioles), one(urgences), one(ressort), one(derapages), one(echasses), one(pattes), one(dunes), one(perles), one(traversee), one(helice), one(pilon), one(anneaux), one(liane), one(penaltys), one(petanque), one(golf), one(quilles), one(billard), one(catapulte), one(rails), one(controle), one(verre), one(lune), one(saut), one(perceur), one(ascenseur), one(meteores), one(doigts), one(aubord), one(engrenages), one(ricochets), one(jardin), one(nappe), one(limonade), one(gratte), one(carafe), one(tranche), one(recul), one(couteaux), one(tour), one(canonnade), one(escorte), one(peche), one(flipper), one(paniers), one(invasion), one(passerelle), one(quatre), one(sable), one(gobelets), one(potier), one(trampoline), one(duel), one(taupes), one(soleil), one(chaises), one(centmetres), one(bucheron), one(arc), one(echo), one(chute), one(parts), one(bancal), one(gouttes), one(bulles), one(colonnes), one(briques), one(billes), one(volee), one(piles), game('blocs', 'Blocs', course, attaque, bombes, noir), game('partage', 'Blocs partagés', melee, pioche, passe), game('fusion', 'Fusion', fusion, sprint, sursis), one(mainmise), one(evacuation), one(coinacoin), game('dix', 'Dix pile', dix, cible, balance), one(dominos), one(chasse), one(crue), one(memedix), one(doublons), one(dixvol), one(dalles), one(totem), one(torpilles), one(qui), one(chapeau), one(dico), one(imposteur), one(faussaire), one(telephone), one(interdit), one(cartes), one(derniere), one(menteur), one(croco), one(crane), one(escargots), one(petitbac), one(sixieme), one(sansmot), one(telepathie), one(dessous), one(voleurs), one(encheres), one(portes), one(lasso), one(crepes), one(ferraille), one(gloutons), one(montgolfiere), one(flechettes), one(loto), one(manege), one(dixbilles), one(ciseaux), one(chenille), one(coffre), one(dizaine),
  one(compte), one(serpentin), one(signe), one(ordre), one(monnaie), one(ratures),
  one(plusun), one(sept), one(vingtun), one(cinqdes), one(douze), one(puces), one(tapis), one(devine), one(multiples), one(eclair), one(pyramide), one(sudoku), one(heure), one(gateau), one(cabane),
  one(battement), one(cube), one(rebond), one(vague), one(averse), one(voies), one(envers), one(tunnel),
  game('grandtest', 'Le grand test', petittest, grandtest), one(matrice), one(pli), one(patron), one(horsloi), one(pesee), one(profil), one(rapport), one(motdetrop), one(deuxavant), one(chiffre), one(rebours), one(barrage), one(mosaique), one(voisins), one(tiges), one(lefil), one(aveugle), one(consigne),
  one(cachees), one(croquis), one(avis), one(differences), one(zoom), ...OEIL.map(one), ...VIF.map(one), one(bombemots), one(pluslong), one(grillemots), one(airs), one(bruits), game('surcarte', 'Sur la carte', ...surcarte), one(puzzle), one(contour), one(voyage), one(boussole), game('frise', 'La frise', ...frises), one(tri), one(milieu), one(indices), one(apeupres), one(mise), one(roue), one(familles), one(mystere), ...SAVOIR.map(one), one(bus), one(laser), one(reines), one(astres), one(parking), one(goupilles), one(fleches), one(commande), one(rouleau), one(pareilles), one(vis), ...TETES.map(one),
  game('piano', 'Piano', ...pianos), one(cascade), one(remparts), one(ronde), one(ombre), one(rodeo), one(pigeons), one(aspirateurs), one(radeau), one(bluff), one(trainees), one(lancecubes), one(remue), one(valise), one(tourneboule), one(silhouette), one(pif), one(reflexe), one(memoire), one(demineur), one(patate),
  one(abeilles), one(passetrappe), one(usine), one(racines), one(tourelles), one(girafes), one(gonflable), one(atable), one(couette), one(distributeur), one(piecemontee), one(grossebulle), one(scie), one(planete), one(enfilade),
];
export const MODES = GAMES.flatMap(f => f.at);
/** À trois, les douze à essayer d'abord : on s'y gêne, on s'y vise, on s'y ligue. */
/** Les derniers arrivés, montrés à part dans le salon tant qu'on n'y a pas joué. */
export const FRESH = 'urgences ressort piecemontee grossebulle scie planete enfilade invisibles automates puces tapis distributeur couette atable gonflable girafes casse hohisse taxi nappe limonade puzzle-pays contour express photo terrier meneur trombone tamtam valise touche jardin remue tourneboule paroi trace lefil aveugle consigne douane pigeons gratte roue file carafe aspirateurs abeilles gateau racines cabane passetrappe tourelles usine classe ballet rodeo gloutons sautemouton cornet mise radeau cabre montgolfiere ombre crepes ricochets mission engrenages ferraille aubord differences avis evacuation mainmise zoom'.split(' ').map(id => GAMES.find(f => f.id === id));
export const THREE = 'ronde bluff serpents couronne ballon petards chaises territoire chars partage patate'.split(' ').map(id => GAMES.find(f => f.id === id));
export const byId = id => MODES.find(m => m.id === id);
/** Nom complet : le jeu, et sa façon de jouer quand elle ne le dit pas déjà. */
export const full = m => m.fam.at.length < 2 || m.label === m.name ? m.name : `${m.name}, ${m.label.toLowerCase()}`;
/** Score tel qu'on le lit. */
export const say = (m, v) => m.unit === '%' ? v.toFixed(1).replace('.0', '').replace('.', ',') + ' %' : String(Math.round(v));
