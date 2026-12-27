// Les questions de « La mise » : un thème, puis une question, la bonne réponse et trois fausses.
const T = (name, icon, s) => ({ name, icon, l: s.trim().split('\n').map(e => { const [q, ...o] = e.trim().split('|'); return { q, o }; }) });
export const QUIZ = [
  T('Cinéma', 'film', `
Dans quel film un requin terrorise-t-il une station balnéaire ?|Les Dents de la mer|Le Grand Bleu|Abyss|Titanic
Qui réalise La Liste de Schindler ?|Steven Spielberg|Martin Scorsese|Clint Eastwood|Ridley Scott
Quel acteur joue le Terminator ?|Arnold Schwarzenegger|Sylvester Stallone|Bruce Willis|Jean-Claude Van Damme
Dans Le Roi lion, comment s'appelle l'oncle de Simba ?|Scar|Mufasa|Zazu|Rafiki
Quel est le métier d'Indiana Jones ?|Archéologue|Pilote|Détective|Cascadeur
Qui joue Amélie Poulain ?|Audrey Tautou|Marion Cotillard|Virginie Ledoyen|Sandrine Bonnaire
De quelle couleur est la pilule qui fait découvrir la vérité dans Matrix ?|Rouge|Bleue|Verte|Blanche
Dans quelle ville se passe Ratatouille ?|Paris|Lyon|Marseille|Bruxelles
Quel animal est Némo ?|Un poisson-clown|Un poisson rouge|Un hippocampe|Une raie
Qui joue le rôle principal de Forrest Gump ?|Tom Hanks|Tom Cruise|Kevin Costner|Robin Williams
Qui forme un duo avec Bourvil dans La Grande Vadrouille ?|Louis de Funès|Fernandel|Jean Gabin|Lino Ventura
Quel film se passe dans un parc de dinosaures ?|Jurassic Park|King Kong|Godzilla|Avatar
Comment s'appelle le cow-boy de Toy Story ?|Woody|Buzz|Rex|Andy
Quel film raconte le naufrage d'un paquebot en 1912 ?|Titanic|Abyss|Pearl Harbor|Poséidon
Dans Star Wars, qui est le père de Luke ?|Dark Vador|Obi-Wan Kenobi|Han Solo|Yoda
Quel réalisateur apparaît souvent quelques secondes dans ses propres films ?|Alfred Hitchcock|Stanley Kubrick|François Truffaut|Orson Welles
Dans quel film joue-t-on à un jeu de société qui devient réel ?|Jumanji|Hook|Big|Les Goonies
Quel est le prénom de la petite sirène de Disney ?|Ariel|Aurore|Jasmine|Belle
Quelle récompense remet-on au Festival de Cannes ?|La Palme d'or|L'Ours d'or|Le Lion d'or|Le César
Qui joue Jack Sparrow ?|Johnny Depp|Orlando Bloom|Brad Pitt|Hugh Jackman
Dans Retour vers le futur, quelle machine voyage dans le temps ?|Une voiture|Un téléphone|Un avion|Un train
Quel gangster donne son titre au film où Al Pacino joue un trafiquant cubain ?|Scarface|Le Parrain|Les Affranchis|Heat
Quel personnage perd sa pantoufle de verre ?|Cendrillon|Blanche-Neige|Raiponce|La Belle au bois dormant
Comment s'appelle l'ogre vert qui vit dans un marais ?|Shrek|Hulk|Bob|Gru
Quel film français raconte l'amitié d'un aristocrate handicapé et de son auxiliaire de vie ?|Intouchables|Les Choristes|Le Dîner de cons|Bienvenue chez les Ch'tis`),
  T('Musique', 'note', `
Combien de cordes a une guitare classique ?|Six|Quatre|Cinq|Huit
Quel groupe chante Bohemian Rhapsody ?|Queen|Les Beatles|Pink Floyd|U2
Qui chante La Vie en rose ?|Édith Piaf|Barbara|Dalida|Juliette Gréco
De quel pays vient le groupe ABBA ?|La Suède|La Norvège|Le Danemark|L'Allemagne
Combien de touches a un piano ordinaire ?|88|76|64|100
Quel compositeur est devenu sourd ?|Beethoven|Mozart|Chopin|Vivaldi
Qui est surnommé le roi de la pop ?|Michael Jackson|Elvis Presley|Prince|David Bowie
À quelle famille appartient le saxophone ?|Les bois|Les cuivres|Les cordes|Les percussions
Qui a composé La Flûte enchantée ?|Mozart|Verdi|Wagner|Rossini
Quelle est la première note de la gamme de do ?|Do|La|Sol|Mi
Qui chante Ne me quitte pas ?|Jacques Brel|Georges Brassens|Léo Ferré|Charles Aznavour
Quel instrument à cordes est le plus grand de l'orchestre à archet ?|La contrebasse|Le violoncelle|L'alto|Le violon
De quelle ville viennent les Beatles ?|Liverpool|Londres|Manchester|Dublin
Combien y a-t-il de musiciens dans un quatuor ?|Quatre|Trois|Cinq|Six
Quel chanteur jamaïcain a fait connaître le reggae dans le monde entier ?|Bob Marley|Jimmy Cliff|Harry Belafonte|Sean Paul
Qui a composé Le Boléro ?|Maurice Ravel|Claude Debussy|Georges Bizet|Erik Satie
Quel signe élève une note d'un demi-ton ?|Le dièse|Le bémol|Le bécarre|Le soupir
Qui chante Alexandrie Alexandra ?|Claude François|Johnny Hallyday|Joe Dassin|Michel Sardou
Comment appelle-t-on la voix d'homme la plus grave ?|Basse|Ténor|Baryton|Alto
Quel duo français portait des casques de robot ?|Daft Punk|Justice|Air|Les Rita Mitsouko
Quelle comédie musicale contient la chanson Belle ?|Notre-Dame de Paris|Starmania|Les Misérables|Les Dix Commandements
Qui chante Purple Rain ?|Prince|Stevie Wonder|Lionel Richie|George Michael
Dans quel pays est né le tango ?|En Argentine|En Espagne|Au Brésil|À Cuba
Quel instrument joue-t-on avec des baguettes ?|La batterie|Le tuba|La harpe|L'accordéon`),
  T('Sport', 'ballon', `
Combien de joueurs compte une équipe de football sur le terrain ?|Onze|Dix|Douze|Quinze
Combien d'anneaux a le drapeau olympique ?|Cinq|Quatre|Six|Sept
Sur quelle surface se joue Roland-Garros ?|La terre battue|Le gazon|Le béton|La moquette
Quelle couleur de maillot porte le premier du Tour de France ?|Jaune|Vert|Rose|Blanc à pois
Combien de points vaut un essai au rugby à quinze ?|Cinq|Trois|Sept|Quatre
Quelle est la longueur d'un marathon ?|42,195 km|40 km|45 km|38,5 km
Dans quel sport trouve-t-on un ippon ?|Le judo|La boxe|L'escrime|Le tir à l'arc
Quelle ceinture porte un débutant au judo ?|Blanche|Jaune|Verte|Noire
Dans quel sport dit-on « échec et mat » ?|Les échecs|Le tennis|Le golf|Le bridge
Combien de quilles faut-il renverser au bowling ?|Dix|Neuf|Douze|Six
Quel sport pratique-t-on avec un volant ?|Le badminton|Le squash|Le tennis de table|Le cricket
Qui a marqué deux buts en finale de la Coupe du monde 1998 ?|Zinédine Zidane|Thierry Henry|Lilian Thuram|Didier Deschamps
Comment appelle-t-on un score de 40 partout au tennis ?|Égalité|Avantage|Tie-break|Jeu blanc
Quel sport se joue sur glace avec des balais ?|Le curling|Le hockey|Le patinage|Le bobsleigh
Quelle est la nage la plus rapide ?|Le crawl|La brasse|Le papillon|Le dos crawlé
Quel pays a gagné le plus de Coupes du monde de football masculines ?|Le Brésil|L'Allemagne|L'Italie|L'Argentine
Combien de temps dure un match de football, hors arrêts de jeu ?|90 minutes|80 minutes|60 minutes|100 minutes
Quel objet le relayeur transmet-il ?|Le témoin|Le flambeau|Le jeton|Le brassard
Combien y a-t-il de trous sur un parcours de golf complet ?|18|9|12|21
Quel coureur jamaïcain détient le record du monde du 100 mètres ?|Usain Bolt|Carl Lewis|Asafa Powell|Tyson Gay
Dans quel sport utilise-t-on un fleuret ?|L'escrime|Le kendo|L'équitation|La lutte
Combien de joueurs compte une équipe de volley sur le terrain ?|Six|Cinq|Sept|Huit
Quel sport oppose des lutteurs très lourds dans un cercle ?|Le sumo|Le karaté|La capoeira|Le judo
Quelle course à la voile fait le tour du monde en solitaire ?|Le Vendée Globe|La Route du Rhum|La Coupe de l'America|Le Fastnet`),
  T('Géographie', 'globe', `
Quel est le plus grand océan ?|Le Pacifique|L'Atlantique|L'océan Indien|L'Arctique
Quel fleuve traverse Paris ?|La Seine|La Loire|Le Rhône|La Marne
Quel est le plus haut sommet du monde ?|L'Everest|Le K2|Le mont Blanc|Le Kilimandjaro
Dans quel pays se trouve le Machu Picchu ?|Au Pérou|Au Mexique|En Bolivie|Au Chili
Quel est le plus petit pays du monde ?|Le Vatican|Monaco|Saint-Marin|Malte
Sur quel continent se trouve le Sahara ?|L'Afrique|L'Asie|L'Océanie|L'Amérique
Quel pays a la forme d'une botte ?|L'Italie|La Grèce|Le Portugal|La Croatie
Quel détroit sépare l'Espagne du Maroc ?|Gibraltar|Le Bosphore|Magellan|Béring
Dans quelle ville se trouve la Sagrada Família ?|Barcelone|Madrid|Séville|Valence
Quel est le plus long fleuve de France ?|La Loire|La Seine|Le Rhône|La Garonne
Quelle mer borde Nice ?|La Méditerranée|L'Adriatique|La mer du Nord|La mer Noire
Quel pays est surnommé le pays du Soleil-Levant ?|Le Japon|La Chine|La Corée|La Thaïlande
Quelle chaîne de montagnes sépare la France de l'Espagne ?|Les Pyrénées|Les Alpes|Le Jura|Les Vosges
Quel pays compte le plus de fuseaux horaires, outre-mer compris ?|La France|La Russie|Les États-Unis|La Chine
Quelle île est française ?|La Corse|La Sardaigne|La Crète|Majorque
Dans quel pays coule surtout l'Amazone ?|Au Brésil|En Argentine|Au Venezuela|En Colombie
Quel désert s'étend en Mongolie et en Chine ?|Le Gobi|Le Namib|L'Atacama|Le Kalahari
Quelle ville est à cheval sur deux continents ?|Istanbul|Athènes|Le Caire|Moscou
Quel État américain est un archipel ?|Hawaï|La Floride|L'Alaska|Le Texas
Dans quel océan se trouve Madagascar ?|L'océan Indien|L'Atlantique|Le Pacifique|L'Arctique
Quelle est la région de Strasbourg ?|Le Grand Est|La Bretagne|L'Occitanie|La Normandie
Quel pays n'a pas de frontière avec la France ?|L'Autriche|Le Luxembourg|La Suisse|L'Allemagne
Combien de pays entourent Monaco ?|Un|Deux|Trois|Aucun
Quel canal relie l'Atlantique et le Pacifique ?|Panama|Suez|Corinthe|Kiel
Quelle ville est surnommée la Ville éternelle ?|Rome|Athènes|Jérusalem|Paris`),
  T('Histoire', 'sablier', `
En quelle année a lieu la prise de la Bastille ?|1789|1799|1815|1715
Qui est le premier empereur des Français ?|Napoléon Ier|Louis XVIII|Charlemagne|Napoléon III
Quel roi a fait construire le grand château de Versailles ?|Louis XIV|François Ier|Henri IV|Louis XVI
Quel peuple a construit les pyramides de Gizeh ?|Les Égyptiens|Les Romains|Les Grecs|Les Perses
Qui a découvert l'Amérique en 1492 en cherchant les Indes ?|Christophe Colomb|Vasco de Gama|Magellan|Jacques Cartier
En quelle année tombe le mur de Berlin ?|1989|1991|1985|1979
Quel chef gaulois se rend à Alésia ?|Vercingétorix|Ambiorix|Brennus|Clovis
Combien de temps dure en réalité la guerre de Cent Ans ?|Plus de cent ans|Exactement cent ans|Moins de cinquante ans|Quatre-vingts ans
Quelle héroïne est brûlée à Rouen en 1431 ?|Jeanne d'Arc|Aliénor d'Aquitaine|Marie Stuart|Anne de Bretagne
Quelle ville a été ensevelie par le Vésuve ?|Pompéi|Carthage|Troie|Syracuse
Qui appelle à résister le 18 juin 1940 ?|Le général de Gaulle|Jean Moulin|Winston Churchill|Le maréchal Leclerc
Quel empire dirigeait Moctezuma ?|L'empire aztèque|L'empire inca|L'empire maya|L'empire perse
Quel jour célèbre-t-on l'armistice de 1918 ?|Le 11 novembre|Le 8 mai|Le 14 juillet|Le 1er novembre
Quelle reine d'Égypte a aimé Jules César et Marc Antoine ?|Cléopâtre|Néfertiti|Hatchepsout|Isis
Quel roi a été guillotiné en 1793 ?|Louis XVI|Louis XV|Charles X|Henri III
Comment s'appelaient les chevaliers japonais ?|Les samouraïs|Les ninjas|Les shoguns|Les sumos
Quel navigateur a donné son nom à un détroit au sud de l'Amérique ?|Magellan|Cook|Drake|Bougainville
Qui était président des États-Unis pendant la guerre de Sécession ?|Abraham Lincoln|George Washington|Thomas Jefferson|Theodore Roosevelt
Quel mur les Romains ont-ils bâti dans le nord de l'Angleterre ?|Le mur d'Hadrien|Le mur de César|Le mur d'Auguste|Le mur de Néron
Quel ministre a rendu l'école gratuite et obligatoire en France ?|Jules Ferry|Jean Jaurès|Victor Hugo|Léon Blum
Où Napoléon a-t-il fini ses jours ?|À Sainte-Hélène|À l'île d'Elbe|En Corse|À Waterloo
Quel roi a dit, selon la légende, que Paris valait bien une messe ?|Henri IV|Louis IX|François Ier|Louis XIII
En quelle année les Françaises obtiennent-elles le droit de vote ?|1944|1918|1936|1968
Quel animal Hannibal a-t-il emmené à travers les Alpes ?|Des éléphants|Des lions|Des chameaux|Des ours`),
  T('Sciences', 'fiole', `
Quelle est la formule de l'eau ?|H2O|CO2|O2|NaCl
Quel gaz respirons-nous surtout ?|L'azote|L'oxygène|Le gaz carbonique|L'hydrogène
À quelle température l'eau bout-elle au niveau de la mer ?|100 °C|90 °C|110 °C|120 °C
Quel savant a énoncé la loi de la gravitation ?|Isaac Newton|Albert Einstein|Galilée|Archimède
Que mesure un baromètre ?|La pression de l'air|La température|La vitesse du vent|L'humidité
Quel métal est liquide à température ambiante ?|Le mercure|Le plomb|L'étain|L'aluminium
Qui a découvert la pénicilline ?|Alexander Fleming|Louis Pasteur|Robert Koch|Marie Curie
De quoi un diamant est-il fait ?|De carbone|De silice|De calcium|De fer
Quelle planète est la plus proche du Soleil ?|Mercure|Vénus|Mars|La Terre
Quelle particule a une charge négative ?|L'électron|Le proton|Le neutron|Le photon
Qui a crié « Eurêka » dans son bain, dit-on ?|Archimède|Pythagore|Socrate|Euclide
Combien de côtés a un hexagone ?|Six|Cinq|Sept|Huit
Quel est le symbole chimique de l'or ?|Au|Or|Ag|Go
Que fabriquent les plantes grâce à la lumière ?|Des sucres|Du sel|Du fer|Du gaz carbonique
Quelle échelle mesurait autrefois la force des séismes ?|Richter|Beaufort|Celsius|Kelvin
Quelle est la vitesse de la lumière, à peu près ?|300 000 km par seconde|30 000 km par seconde|3 000 km par seconde|340 m par seconde
Qu'étudie un entomologiste ?|Les insectes|Les étoiles|Les roches|Les mots
Quel nombre vaut environ 3,14 ?|Pi|Le nombre d'or|La racine de 2|Le nombre e
Quel instrument sert à voir les microbes ?|Le microscope|Le télescope|Le périscope|Le stéthoscope
Qui a reçu deux prix Nobel, en physique et en chimie ?|Marie Curie|Albert Einstein|Pierre Curie|Niels Bohr
Quel gaz fait flotter les ballons de fête ?|L'hélium|L'oxygène|L'azote|Le néon
Que transporte un neutron comme charge électrique ?|Aucune|Une positive|Une négative|Les deux
Quel phénomène crée un arc-en-ciel ?|La lumière dans la pluie|Le vent|Un orage magnétique|La pollution
Quelle force ralentit une luge sur la neige ?|Le frottement|La gravité|Le magnétisme|La lumière`),
  T('Corps humain', 'coeur', `
Combien de dents a un adulte, dents de sagesse comprises ?|32|28|30|36
Quel organe pompe le sang ?|Le cœur|Le foie|Les poumons|Les reins
Quel est l'os le plus long du corps ?|Le fémur|Le tibia|L'humérus|Le péroné
Combien d'os a un adulte ?|206|106|306|156
Où se trouve la rotule ?|Au genou|Au coude|À la cheville|À l'épaule
Quel est l'organe le plus étendu du corps ?|La peau|Le foie|L'intestin|Le cerveau
Que produit le pancréas ?|L'insuline|L'adrénaline|La bile|La salive
Où trouve-t-on l'étrier, le plus petit os du corps ?|Dans l'oreille|Dans le nez|Dans la main|Dans le pied
Combien de poumons avons-nous ?|Deux|Un|Trois|Quatre
Quelle vitamine le soleil nous aide-t-il à fabriquer ?|La vitamine D|La vitamine C|La vitamine A|La vitamine K
Quelle partie colorée de l'œil entoure la pupille ?|L'iris|La rétine|La cornée|Le cristallin
Quel organe filtre le sang et fabrique l'urine ?|Le rein|Le foie|La rate|L'estomac
Combien de vertèbres cervicales avons-nous ?|Sept|Cinq|Neuf|Douze
Quel groupe sanguin est donneur universel ?|O négatif|AB positif|A positif|B négatif
Où se trouve le muscle appelé biceps ?|Dans le bras|Dans le dos|Dans le ventre|Dans le cou
De quoi manque-t-on quand on est anémié ?|De globules rouges|De plaquettes|D'eau|De sucre
Quel nerf relie l'œil au cerveau ?|Le nerf optique|Le nerf sciatique|Le nerf auditif|Le nerf facial
Combien de litres de sang a un adulte, à peu près ?|Cinq|Deux|Neuf|Douze
Quel os protège le cerveau ?|Le crâne|La mâchoire|Le sternum|La clavicule
Comment s'appelle la peur de la foule et des lieux publics ?|L'agoraphobie|La claustrophobie|L'arachnophobie|L'acrophobie
Quel muscle permet de respirer et donne le hoquet ?|Le diaphragme|Le trapèze|Le quadriceps|Le deltoïde
Quel tuyau conduit l'air aux poumons ?|La trachée|L'œsophage|L'aorte|L'intestin`),
  T('Cuisine', 'toque', `
Quel fruit met-on dans une tarte Tatin ?|La pomme|La poire|L'abricot|La prune
De quel pays vient la feta ?|La Grèce|L'Italie|La Turquie|L'Espagne
Quel est l'ingrédient principal du houmous ?|Le pois chiche|La lentille|Le haricot|La fève
Avec quel lait fait-on le roquefort ?|De brebis|De vache|De chèvre|De bufflonne
Quelle épice est la plus chère du monde ?|Le safran|La cannelle|Le curcuma|Le cumin
De quoi se compose une béchamel ?|Beurre, farine, lait|Œufs, huile, moutarde|Crème, vin, échalote|Tomate, ail, huile
Quel légume rouge est la base du gaspacho ?|La tomate|La betterave|Le radis|Le chou rouge
Quel alcool fait-on avec du miel ?|L'hydromel|Le cidre|Le saké|Le rhum
Dans quelle ville est née la bouillabaisse ?|Marseille|Bordeaux|Nantes|Lille
Avec quoi fait-on le guacamole ?|De l'avocat|Du concombre|Du brocoli|Des petits pois
Quel poisson trouve-t-on dans une salade niçoise ?|Le thon|Le saumon|La morue|La truite
Quelle pâte utilise-t-on pour des profiteroles ?|La pâte à choux|La pâte feuilletée|La pâte brisée|La pâte sablée
Quel plat japonais associe riz vinaigré et poisson cru ?|Le sushi|Le ramen|Le tempura|Le yakitori
De quelle région vient la choucroute garnie ?|L'Alsace|La Bretagne|Le Pays basque|La Provence
Quel animal donne la bresaola ?|Le bœuf|Le porc|Le canard|Le cheval
Quel fromage met-on sur une pizza margherita ?|La mozzarella|Le comté|Le brie|Le chèvre
Que met-on dans un pesto à la génoise ?|Du basilic|Du persil|De la menthe|Du thym
Quelle pâte de cacao et de noisettes a donné la pâte à tartiner ?|Le gianduja|La ganache|Le praliné rose|Le nougat
Avec quelle céréale fait-on la polenta ?|Le maïs|Le blé|Le riz|L'orge
Quel gâteau au rhum et à la vanille vient de Bordeaux ?|Le canelé|Le macaron|Le kouign-amann|La madeleine
Que signifie « al dente » pour des pâtes ?|Encore fermes|Très cuites|Froides|Sans sauce
Quel est le principal ingrédient d'une meringue avec le sucre ?|Le blanc d'œuf|Le jaune d'œuf|La crème|Le beurre
De quel pays vient le goulasch ?|La Hongrie|La Pologne|La Russie|L'Autriche
Quel fruit sec est au cœur de la pâte d'amande ?|L'amande|La noisette|La noix|La pistache`),
  T('Nature', 'feuille', `
Quel arbre donne des glands ?|Le chêne|Le hêtre|Le châtaignier|Le frêne
Quel est le plus grand animal du monde ?|La baleine bleue|L'éléphant d'Afrique|Le requin-baleine|La girafe
Combien de pattes a une araignée ?|Huit|Six|Dix|Douze
Quel oiseau pond ses œufs dans le nid des autres ?|Le coucou|La pie|Le merle|La mésange
Comment appelle-t-on un animal qui mange de tout ?|Omnivore|Herbivore|Carnivore|Insectivore
Quel arbre perd ses aiguilles en hiver ?|Le mélèze|Le sapin|Le pin|L'épicéa
Que devient la chenille ?|Un papillon|Une libellule|Une abeille|Une coccinelle
Quel animal est le plus rapide sur terre ?|Le guépard|Le lion|L'antilope|Le lévrier
Quel fruit donne le palmier-dattier ?|La datte|La noix de coco|La figue|L'olive
Combien de cœurs a une pieuvre ?|Trois|Un|Deux|Huit
De quoi se nourrit surtout le panda géant ?|De bambou|De poisson|D'eucalyptus|De miel
Quelle fleur suit la course du soleil quand elle est jeune ?|Le tournesol|La tulipe|Le lys|La jonquille
Quel insecte produit la soie ?|Le bombyx|L'abeille|La cigale|Le criquet
Combien de bosses a un dromadaire ?|Une|Deux|Trois|Aucune
Que mange le koala ?|Des feuilles d'eucalyptus|Du bambou|Des fourmis|Des racines
Quel est le nom savant de l'être humain ?|Homo sapiens|Homo erectus|Homo faber|Homo ludens
Quel champignon rouge à points blancs est toxique ?|L'amanite tue-mouches|Le cèpe|La girolle|La morille
Quel mammifère vole vraiment ?|La chauve-souris|L'écureuil volant|Le lémurien|L'opossum
Quelle plante pique et sert aussi à faire de la soupe ?|L'ortie|Le chardon|Le houx|La ronce
Quel animal peut dormir debout ?|Le cheval|Le chat|Le lapin|Le hérisson
Quel est le plus gros félin du monde ?|Le tigre|Le lion|Le jaguar|La panthère
Quelle abeille pond tous les œufs de la ruche ?|La reine|L'ouvrière|La gardienne|La butineuse
À quoi reconnaît-on l'âge d'un arbre coupé ?|À ses cernes|À ses branches|À ses feuilles|À sa couleur
Quel serpent est venimeux et vit en France ?|La vipère|La couleuvre|Le python|Le boa`),
  T('Livres et BD', 'livre', `
Qui a écrit Les Misérables ?|Victor Hugo|Émile Zola|Honoré de Balzac|Gustave Flaubert
Comment s'appelle le chien d'Obélix ?|Idéfix|Milou|Rantanplan|Pif
Qui a écrit Le Petit Prince ?|Antoine de Saint-Exupéry|Jules Verne|Marcel Pagnol|Jean de La Fontaine
Dans quelle école étudie Harry Potter ?|Poudlard|Durmstrang|Beauxbâtons|Narnia
Quel détective habite au 221B Baker Street ?|Sherlock Holmes|Hercule Poirot|Le commissaire Maigret|Arsène Lupin
Qui tire plus vite que son ombre ?|Lucky Luke|Blueberry|Tintin|Buck Danny
Qui a écrit Germinal ?|Émile Zola|Guy de Maupassant|Stendhal|Alexandre Dumas
Quelle fable met en scène un oiseau et un fromage ?|Le Corbeau et le Renard|La Cigale et la Fourmi|Le Lièvre et la Tortue|Le Loup et l'Agneau
Combien sont les trois mousquetaires, avec d'Artagnan ?|Quatre|Trois|Cinq|Six
Qui a écrit Roméo et Juliette ?|William Shakespeare|Molière|Charles Dickens|Jean Racine
Quel capitaine commande le Nautilus ?|Nemo|Achab|Haddock|Crochet
De quelle couleur sont les Schtroumpfs ?|Bleus|Verts|Jaunes|Rouges
Quel personnage de Molière est très avare ?|Harpagon|Tartuffe|Argan|Scapin
Qui a créé Tintin ?|Hergé|Franquin|Goscinny|Peyo
Quel gaffeur travaille chez Spirou ?|Gaston Lagaffe|Fantasio|Achille Talon|Boule
Quelle petite fille suit un lapin blanc ?|Alice|Sophie|Matilda|Heidi
Qui a écrit L'Étranger ?|Albert Camus|Jean-Paul Sartre|André Gide|Boris Vian
Quel pantin voit son nez s'allonger ?|Pinocchio|Guignol|Polichinelle|Arlequin
Quel gentleman cambrioleur a été inventé par Maurice Leblanc ?|Arsène Lupin|Fantômas|Rouletabille|Zorro
Qui raconte des histoires pendant mille et une nuits ?|Shéhérazade|Aladin|Jasmine|Ali Baba
Quel monstre est créé par un savant dans un roman de Mary Shelley ?|La créature de Frankenstein|Dracula|Le loup-garou|La momie
Qui a écrit Le Crime de l'Orient-Express ?|Agatha Christie|Conan Doyle|Georges Simenon|Patricia Highsmith
Dans Le Seigneur des anneaux, qui porte l'anneau ?|Frodon|Gandalf|Aragorn|Legolas
Quel auteur a écrit Le Tour du monde en quatre-vingts jours ?|Jules Verne|Alexandre Dumas|Jack London|Robert Louis Stevenson`),
  T('Mots', 'lettres', `
Quel est le pluriel de cheval ?|Chevaux|Chevals|Chevaus|Chevales
Comment appelle-t-on un mot qui se lit dans les deux sens ?|Un palindrome|Un anagramme|Un synonyme|Un pléonasme
Que veut dire « procrastiner » ?|Remettre à plus tard|Parler trop|Dépenser|Se presser
Combien de voyelles compte l'alphabet français ?|Six|Cinq|Sept|Huit
Quel mot est un pléonasme ?|Monter en haut|Courir vite|Manger froid|Parler bas
Que signifie « RSVP » ?|Répondez s'il vous plaît|Rendez-vous sur place|Réservé aux visiteurs|Reçu sans paiement
De quelle langue vient le mot « kayak » ?|L'inuit|Le norvégien|L'anglais|Le russe
Que désigne un « quidam » ?|Une personne inconnue|Un vieux livre|Un repas|Un insecte
Quel accent porte le mot « forêt » ?|Un circonflexe|Un aigu|Un grave|Un tréma
Comment appelle-t-on un habitant de Bordeaux ?|Un Bordelais|Un Bordeausien|Un Bordelois|Un Bordin
Comment appelle-t-on un habitant de Saint-Étienne ?|Un Stéphanois|Un Saint-Étiennois|Un Étiennais|Un Forézois
Que veut dire « bibliophile » ?|Qui aime les livres|Qui a peur des livres|Qui vend des livres|Qui écrit des livres
Quel est le féminin de « jumeau » ?|Jumelle|Jumeaute|Jumeale|Jumière
Que veut dire « ad vitam æternam » ?|Pour toujours|Tout de suite|En secret|Avant la mort
Quel mot prend deux « n » ?|Honneur|Honorable|Honorer|Honoraires
Que mesure-t-on en « carats » ?|Les pierres précieuses|Le vin|Le tissu|Le bois
Que signifie « tirer sa révérence » ?|S'en aller|S'excuser|Se moquer|Se taire
De quelle langue vient le mot « algèbre » ?|L'arabe|Le latin|Le grec|L'italien
Comment dit-on quatre-vingt-dix en Belgique ?|Nonante|Septante|Octante|Dizante
Quel est le contraire de « concave » ?|Convexe|Plat|Creux|Droit
Quelle figure de style exagère volontairement ?|L'hyperbole|La litote|La métaphore|L'ellipse
Combien de lettres compte l'alphabet français ?|26|24|25|28
Que fait un « noctambule » ?|Il vit la nuit|Il marche en dormant|Il ronfle|Il compte les étoiles
Quel mot désigne la peur des araignées ?|Arachnophobie|Claustrophobie|Zoophobie|Xénophobie`),
  T('Jeux et télé', 'manette', `
Combien de cases a un échiquier ?|64|81|100|49
Quel plombier moustachu saute sur des tortues ?|Mario|Sonic|Zelda|Donkey Kong
Combien de cartes a un jeu complet, sans les jokers ?|52|54|32|48
Quelle pièce des échecs se déplace en L ?|Le cavalier|Le fou|La tour|La dame
Quelle famille jaune vit à Springfield ?|Les Simpson|Les Griffin|Les Pierrafeu|Les Barbapapa
Combien de faces a un dé classique ?|Six|Huit|Quatre|Douze
Quelle est la valeur du A au Scrabble français ?|1|2|3|5
Dans Friends, comment s'appelle le café ?|Central Perk|Starbucks|Le Luxe|Coffee House
Quel est le but du jeu du Pendu ?|Trouver un mot|Vider sa main|Compter des points|Finir un labyrinthe
Qui habite dans un ananas sous la mer ?|Bob l'éponge|Némo|Flipper|Oggy
Quel animal est Sonic ?|Un hérisson|Un renard|Un raton laveur|Un porc-épic
Combien de pions a chaque joueur au début d'une partie d'échecs ?|8|10|12|6
Quelle couleur commence toujours aux échecs ?|Les blancs|Les noirs|Le plus jeune|On tire au sort à chaque coup
Dans quel jeu de société cherche-t-on un assassin, une arme et une pièce ?|Cluedo|Risk|Monopoly|Trivial Pursuit
Quel jeu télé français demande de trouver le compte est bon ?|Des chiffres et des lettres|Questions pour un champion|Motus|Fort Boyard
Où se passe le jeu du Père Fouras ?|Fort Boyard|Koh-Lanta|Le Château d'If|La Carte aux trésors
De quelle couleur est la créature Pikachu ?|Jaune|Bleue|Rouge|Verte
Combien de cartes reçoit chaque joueur à la belote ?|8|7|5|13
Quelle série se passe dans la famille Stark et sur un trône de fer ?|Game of Thrones|Vikings|Kaamelott|The Crown
Quelle main bat toutes les autres au poker ?|La quinte flush royale|Le carré d'as|Le full|La couleur
Dans la série Kaamelott, quel roi est entouré de chevaliers incapables ?|Arthur|Dagobert|Richard|Louis
Quel jeu consiste à empiler puis retirer des bâtons de bois sans faire tomber la tour ?|Jenga|Mikado|Dominos|Kapla`),
  T('Espace', 'fusee', `
Quelle planète est surnommée la planète rouge ?|Mars|Jupiter|Vénus|Saturne
Qui a marché le premier sur la Lune ?|Neil Armstrong|Buzz Aldrin|Youri Gagarine|Michael Collins
Quelle est la plus grosse planète du système solaire ?|Jupiter|Saturne|Neptune|Uranus
Combien de planètes compte le système solaire ?|Huit|Sept|Neuf|Dix
Quelle planète a les anneaux les plus visibles ?|Saturne|Jupiter|Uranus|Neptune
Comment s'appelle notre galaxie ?|La Voie lactée|Andromède|Orion|Le Grand Nuage
Qui est le premier homme dans l'espace ?|Youri Gagarine|Neil Armstrong|John Glenn|Alan Shepard
Quelle étoile est la plus proche de la Terre ?|Le Soleil|Sirius|L'étoile Polaire|Proxima
Combien de temps la Terre met-elle pour tourner autour du Soleil ?|Un an|Un jour|Un mois|Dix ans
Quel astronaute français a séjourné deux fois dans la Station spatiale ?|Thomas Pesquet|Jean-Loup Chrétien|Patrick Baudry|Michel Tognini
Quel corps céleste traîne une queue de glace et de poussière ?|Une comète|Une planète|Une lune|Un trou noir
Que voit-on pendant une éclipse de Soleil ?|La Lune cache le Soleil|La Terre cache la Lune|Vénus cache le Soleil|Le Soleil s'éteint
Quelle planète n'en est plus une depuis 2006 ?|Pluton|Mercure|Neptune|Uranus
Quel animal, nommée Laïka, est partie dans l'espace ?|Une chienne|Une guenon|Une chatte|Une souris
Combien de temps met la lumière du Soleil pour nous atteindre ?|Huit minutes|Huit secondes|Huit heures|Huit jours
Quelle planète est la plus chaude ?|Vénus|Mercure|Mars|Jupiter
D'où décolle la fusée Ariane ?|De Guyane|De Corse|De Bretagne|De La Réunion
Quel télescope spatial porte le nom d'un astronome américain ?|Hubble|Galilée|Copernic|Planck
Quel astre provoque surtout les marées ?|La Lune|Vénus|Mars|Jupiter
Quelle constellation contient une casserole ?|La Grande Ourse|Orion|Le Scorpion|Cassiopée
Comment s'appelle un trou creusé par une météorite ?|Un cratère|Une crevasse|Une faille|Un geyser
Quelle agence spatiale est américaine ?|La NASA|L'ESA|Roscosmos|Le CNES`),
  T('Arts', 'palette', `
Qui a peint La Joconde ?|Léonard de Vinci|Michel-Ange|Raphaël|Botticelli
Dans quel musée voit-on La Joconde ?|Le Louvre|Le musée d'Orsay|Le Prado|Les Offices
Quel peintre s'est coupé l'oreille ?|Vincent van Gogh|Paul Gauguin|Claude Monet|Paul Cézanne
Qui a sculpté Le Penseur ?|Auguste Rodin|Camille Claudel|Michel-Ange|Alberto Giacometti
Quel peintre est célèbre pour ses nymphéas ?|Claude Monet|Edgar Degas|Édouard Manet|Auguste Renoir
Quel mouvement Picasso a-t-il lancé avec Braque ?|Le cubisme|Le surréalisme|Le fauvisme|L'impressionnisme
Quelles sont les trois couleurs primaires en peinture ?|Rouge, jaune, bleu|Vert, orange, violet|Noir, blanc, gris|Rouge, vert, jaune
Quel architecte catalan a dessiné la Sagrada Família ?|Antoni Gaudí|Gustave Eiffel|Le Corbusier|Oscar Niemeyer
Qui a peint des montres molles ?|Salvador Dalí|René Magritte|Joan Miró|Max Ernst
Qui a peint Le Cri ?|Edvard Munch|Gustav Klimt|Egon Schiele|Vincent van Gogh
Quel artiste a emballé le Pont-Neuf avec Jeanne-Claude ?|Christo|Buren|Klein|César
Quel peintre belge a écrit « Ceci n'est pas une pipe » ?|René Magritte|James Ensor|Paul Delvaux|Pierre Alechinsky
Qui a peint le plafond de la chapelle Sixtine ?|Michel-Ange|Léonard de Vinci|Raphaël|Le Caravage
Quel artiste de rue anonyme a peint une petite fille au ballon ?|Banksy|JR|Invader|Basquiat
Quel peintre espagnol a peint Guernica ?|Pablo Picasso|Francisco de Goya|Diego Velázquez|Salvador Dalí
Quel art japonais consiste à plier du papier ?|L'origami|L'ikebana|Le kabuki|Le haïku
Quel bleu Yves Klein a-t-il rendu célèbre ?|Un bleu outremer|Un bleu ciel|Un bleu canard|Un bleu turquoise
Quel peintre a fait le portrait de Marilyn en série ?|Andy Warhol|Roy Lichtenstein|Jackson Pollock|Mark Rothko
Quelle ville d'Italie abrite la statue de David ?|Florence|Venise|Naples|Milan
Quel peintre aimait les danseuses de l'Opéra ?|Edgar Degas|Claude Monet|Henri Matisse|Paul Signac
Qui a peint La Jeune Fille à la perle ?|Johannes Vermeer|Rembrandt|Rubens|Jan van Eyck
Que manque-t-il à la Vénus de Milo ?|Les bras|La tête|Les jambes|Le nez`),
  T('Traditions', 'cadeau', `
Que cherche-t-on dans la galette des Rois ?|Une fève|Une pièce|Un anneau|Un papier
Quel jour mange-t-on des crêpes ?|À la Chandeleur|À la Toussaint|À l'Épiphanie|À la Pentecôte
Quel plat est le repas de Thanksgiving ?|La dinde|Le homard|Le gigot|Le saumon
Quelle fleur offre-t-on le 1er mai ?|Le muguet|La rose|Le lilas|L'œillet
Combien de bougies compte une couronne de l'Avent ?|Quatre|Sept|Douze|Vingt-quatre
Quel jour fête-t-on la Saint-Valentin ?|Le 14 février|Le 14 mars|Le 21 juin|Le 6 janvier
Dans quel pays fête-t-on Día de Muertos ?|Au Mexique|En Italie|Au Portugal|En Pologne
Quel légume creuse-t-on à Halloween ?|La citrouille|Le chou|La betterave|Le concombre
Que célèbre-t-on le 21 juin en France ?|La Fête de la musique|La Fête du travail|La Fête du cinéma|La Fête des voisins
Quel animal amène les œufs de Pâques en Alsace et en Allemagne ?|Le lièvre|La poule|Le mouton|L'écureuil
Combien d'années de mariage pour des noces d'or ?|50|25|40|60
Combien d'années de mariage pour des noces d'argent ?|25|10|30|50
Que lance-t-on aux mariés à la sortie de l'église, par tradition ?|Du riz|Du sel|Du sable|Des pièces
Quelle fête marque la fin du ramadan ?|L'Aïd el-Fitr|Hanoucca|Diwali|Le Mawlid
Qui remplit les chaussures des enfants le 6 décembre ?|Saint Nicolas|Le père Fouettard|Saint Martin|Saint Éloi
Que porte la mariée de bleu, de vieux, de neuf, et quoi encore ?|Quelque chose d'emprunté|Quelque chose de volé|Quelque chose de rouge|Quelque chose de doré
Quel animal porte bonheur au Nouvel An en Allemagne ?|Le cochon|Le chat noir|Le corbeau|Le loup
Quelle ville est célèbre pour son carnaval et ses masques ?|Venise|Rome|Milan|Turin
Quel jour colle-t-on des poissons dans le dos ?|Le 1er avril|Le 1er mars|Le Mardi gras|Le 1er mai
Que casse-t-on pour avoir sept ans de malheur ?|Un miroir|Une assiette|Un verre|Un parapluie
Quel vêtement écossais se porte à carreaux ?|Le kilt|Le poncho|Le sari|Le kimono
Que danse-t-on en Bretagne, petit doigt contre petit doigt ?|L'an-dro|La bourrée|Le flamenco|La farandole`),
  T('Inventions', 'ampoule', `
Qui a inventé l'imprimerie à caractères mobiles en Europe ?|Gutenberg|Galilée|Léonard de Vinci|Copernic
Qui a fait breveter le téléphone en 1876 ?|Alexander Graham Bell|Thomas Edison|Nikola Tesla|Guglielmo Marconi
Quels frères ont organisé la première séance de cinéma payante ?|Les frères Lumière|Les frères Wright|Les frères Montgolfier|Les frères Grimm
Avec quoi volait l'engin des frères Montgolfier ?|De l'air chaud|Un moteur|De l'hélium|Des ailes
Quel objet Eugène Poubelle a-t-il imposé aux Parisiens ?|La poubelle|Le réverbère|Le tout-à-l'égout|La boîte aux lettres
Quel peuple a inventé la poudre à canon ?|Les Chinois|Les Romains|Les Arabes|Les Vikings
Qui a mis au point la pasteurisation ?|Louis Pasteur|Pierre Curie|Antoine Lavoisier|Nicolas Appert
Quelle énergie faisait avancer les premières locomotives ?|La vapeur|L'électricité|Le pétrole|Le vent
Quel ingénieur a donné son nom à une tour de 330 mètres ?|Gustave Eiffel|Fulgence Bienvenüe|Ferdinand de Lesseps|Louis Blériot
Que mesure l'invention de Blaise Pascal appelée pascaline ?|Rien, elle calcule|Le temps|Le poids|La pluie
Quel fruit est le logo de la marque de l'iPhone ?|La pomme|La poire|La cerise|La banane
Quel Suédois a inventé la dynamite ?|Alfred Nobel|Anders Celsius|Carl von Linné|Ingvar Kamprad
Quel alphabet de points a été inventé par Louis, aveugle dès l'enfance ?|Le braille|Le morse|Le sténo|Le cyrillique
Quel code utilise des points et des traits ?|Le morse|Le braille|Le code-barres|Le binaire
De quel siècle date le vélo à pédales ?|Du XIXe|Du XVIIe|Du XVe|Du XXe
Quel tissu tire son nom de la ville de Nîmes ?|Le denim|Le velours|La flanelle|Le tulle
Que signifient les lettres « www » ?|World Wide Web|World Web Wire|Wide World Watch|Web Without Wires
Quel appareil fait chauffer les aliments avec des ondes ?|Le micro-ondes|Le grille-pain|La friteuse|Le wok
Quel objet Nicolas Appert a-t-il inventé pour garder les aliments ?|La conserve|Le frigo|Le bocal à cornichons|La glacière
Quel peuple nous a donné les chiffres de 0 à 9, transmis par les Arabes ?|Les Indiens|Les Grecs|Les Égyptiens|Les Romains
Qui a dessiné une machine volante cinq siècles avant l'avion ?|Léonard de Vinci|Michel-Ange|Galilée|Dürer
Quel médicament vient de l'écorce de saule ?|L'aspirine|La pénicilline|La morphine|La quinine`),
];
