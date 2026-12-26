// Les énigmes de « Qui suis-je ? » : une réponse, puis quatre indices, du plus vague au plus clair.
const read = s => s.trim().split('\n').map(l => { const [n, ...c] = l.trim().split('|'); return { n, c }; });
export const RIDDLES = [read(`
L'éléphant|Je vis en famille, menée par une aïeule|Je bois plus de cent litres d'eau par jour|Mes dents sont en ivoire|J'ai une trompe
La girafe|Je dors très peu, souvent debout|Ma langue est presque noire|Je broute le haut des arbres|J'ai le plus long cou du monde
Le hérisson|Je dors tout l'hiver|Je sors surtout la nuit|Je mange les limaces du jardin|Je me roule en boule de piquants
La chouette|Je chasse sans faire de bruit|Je peux tourner la tête presque derrière moi|Je dors le jour|Je hulule la nuit
Le castor|Mes dents poussent toute ma vie|Je nage mieux que je ne marche|Ma queue est plate|Je construis des barrages
Le manchot|Mes ailes ne servent pas à voler|Je partage la garde de l'œuf|Je nage très vite|Je vis sur la glace et je me dandine
La chauve-souris|Je suis un mammifère|Je me repère avec mes cris|Je dors la tête en bas|Je vole la nuit
Le caméléon|Mes yeux bougent chacun de leur côté|Ma langue est plus longue que mon corps|Je marche très lentement|Je change de couleur
L'escargot|J'ai des milliers de dents minuscules|Mes yeux sont au bout de mes cornes|J'aime la pluie|Je porte ma maison sur le dos
Le kangourou|Je suis un très bon boxeur|Je ne sais pas reculer|Je vis en Australie|Mon petit grandit dans ma poche
Le dauphin|Je respire par le haut de la tête|Je dors avec une moitié du cerveau|Je vis en groupe et je siffle|Je saute hors de l'eau
La pieuvre|J'ai trois cœurs|Mon sang est bleu|Je lance de l'encre pour fuir|J'ai huit bras
Le chameau|Je supporte très bien la soif|Je ferme mes narines quand il le faut|Je traverse le désert|J'ai deux bosses
Le renard|Je vis dans un terrier|Je suis roux|On me dit rusé|J'ai volé le fromage du corbeau
Le paon|Mon cri est très laid|Je vis dans les parcs des châteaux|Mes plumes portent des yeux|Je fais la roue
La taupe|Je mange des vers de terre|J'y vois très mal|Je creuse avec mes pattes|Je fais des petits tas dans la pelouse
Le homard|Je peux vivre très vieux|Je marche au fond de la mer|Je deviens rouge à la cuisson|J'ai deux grosses pinces
Le crocodile|J'existais déjà avec les dinosaures|Je garde la bouche ouverte pour me rafraîchir|J'attends ma proie dans l'eau|Mes larmes ne sont pas sincères
La coccinelle|Je mange des pucerons|Les jardiniers m'adorent|Je porte bonheur|Je suis rouge à points noirs
Le zèbre|Personne n'a jamais vraiment pu me dresser|Mes dessins sont uniques|Je ressemble à un cheval|J'ai des rayures
Le panda|Je mange presque toute la journée|Je suis noir et blanc|Je viens de Chine|Je raffole du bambou
Le requin|Je n'ai pas un seul os|Je perds mes dents et elles repoussent|Je sens le sang de très loin|Mon aileron fait peur aux baigneurs
L'autruche|Mes yeux sont plus gros que mon cerveau|Je cours plus vite qu'un cheval|Je ne vole pas|Je ponds les plus gros œufs
Le perroquet|Je peux vivre plus de soixante ans|Je casse des noix avec mon bec|J'ai des plumes de toutes les couleurs|Je répète ce qu'on me dit
L'abeille|Je danse pour donner une adresse|Je vis dans une ville de reines|Je butine les fleurs|Je fabrique du miel
La fourmi|Je porte bien plus que mon poids|Je suis toujours en file|Je ne suis pas prêteuse|La cigale m'a demandé à manger
Le paresseux|Je descends de mon arbre une fois par semaine|Des algues poussent dans mon poil|Je vis suspendu|Je suis l'animal le plus lent
Le loup|Je vis en meute|Je suis l'ancêtre du chien|Je hurle à la lune|J'ai mangé une grand-mère
Le hamster|Je dors le jour|J'ai de grandes joues pour mes provisions|Je vis dans une cage|Je tourne dans ma roue
Le cygne|Je suis fidèle toute ma vie|Petit, j'étais gris|Je glisse sur les lacs|J'étais le vilain petit canard
Le rhinocéros|Je vois très mal|Des oiseaux nettoient mon dos|Ma peau est épaisse comme une armure|J'ai une corne sur le nez
Le moustique|Seule ma femelle est pénible|J'aime l'eau qui dort|Je gâche les nuits d'été|Je pique et ça gratte
La tortue|Je peux vivre plus de cent ans|Je ponds dans le sable|J'ai battu le lièvre|J'ai une carapace
Le corbeau|Je suis très malin|Je suis tout noir|Je croasse|J'ai lâché mon fromage
Le poisson-clown|Je suis orange et blanc|Je peux changer de sexe|Je vis dans une anémone|On a cherché mon fils Nemo
L'hippocampe|Je suis un poisson|Je nage debout|C'est le mâle qui porte les petits|Je ressemble à un petit cheval`),
read(`
Napoléon|Je suis né sur une île|J'ai fait écrire un code|J'ai perdu à Waterloo|J'étais empereur, la main dans le gilet
Jeanne d'Arc|Je suis née en Lorraine|J'entendais des voix|J'ai délivré Orléans|J'ai fini sur un bûcher à Rouen
Louis XIV|J'ai été roi à quatre ans|J'adorais danser|J'ai régné soixante-douze ans|J'ai fait bâtir Versailles
Cléopâtre|Je parlais de nombreuses langues|J'ai aimé deux Romains|J'étais reine d'Égypte|On parle encore de mon nez
Charlemagne|J'étais très grand|Je vivais à Aix-la-Chapelle|On m'a couronné en l'an 800|On dit que j'ai inventé l'école
Christophe Colomb|Je venais de Gênes|Je croyais aller en Inde|J'avais trois navires|J'ai abordé l'Amérique en 1492
Marie Curie|Je suis née en Pologne|J'ai eu deux prix Nobel|J'ai découvert le radium|Je travaillais avec Pierre
Molière|Mon vrai nom est Poquelin|Je jouais mes propres pièces|J'ai eu un malaise sur scène|J'ai écrit L'Avare
Mozart|J'ai composé dès cinq ans|Je suis né à Salzbourg|Je suis mort à trente-cinq ans|J'ai écrit La Flûte enchantée
Beethoven|Je suis né à Bonn|J'ai écrit neuf symphonies|J'ai écrit une lettre à Élise|Je suis devenu sourd
Léonard de Vinci|J'écrivais à l'envers|Je suis mort à Amboise|Je dessinais des machines volantes|J'ai peint la Joconde
Vincent van Gogh|Je n'ai presque rien vendu de mon vivant|J'écrivais à mon frère Théo|Je peignais des tournesols|Je me suis coupé l'oreille
Picasso|Je suis né à Malaga|J'ai eu une période bleue|J'ai peint Guernica|J'ai inventé le cubisme
Victor Hugo|J'ai vécu en exil à Guernesey|Je dessinais à l'encre|J'ai écrit Les Misérables|J'ai créé Quasimodo
Jules Verne|Je suis né à Nantes|Mon capitaine s'appelle Nemo|J'ai envoyé des hommes de la Terre à la Lune|J'ai fait le tour du monde en 80 jours
Einstein|J'ai travaillé dans un bureau de brevets|Je jouais du violon|On me voit tirer la langue|E = mc², c'est moi
Isaac Newton|J'étais anglais|J'ai décomposé la lumière|Je parle de gravité|Une pomme m'a donné une idée
Galilée|Je suis né à Pise|J'ai vu les lunes de Jupiter|L'Église m'a condamné|Et pourtant, elle tourne
Louis Pasteur|J'ai travaillé sur le vin et la bière|Je suis né à Dole|J'ai vaincu la rage|On chauffe le lait grâce à moi
Gustave Eiffel|Je suis né à Dijon|J'ai bâti des ponts et des viaducs|J'ai aidé la statue de la Liberté à tenir debout|Ma tour est à Paris
Neil Armstrong|J'étais pilote d'essai|J'ai voyagé avec Buzz|J'ai fait un petit pas|J'ai marché le premier sur la Lune
Youri Gagarine|Mon père était charpentier|Je suis monté dans Vostok|C'était en avril 1961|J'ai été le premier homme dans l'espace
Charles de Gaulle|Je mesurais près de deux mètres|J'ai parlé à la radio de Londres|C'était un 18 juin|Un aéroport de Paris porte mon nom
Jules César|J'ai été pris par des pirates|J'ai franchi le Rubicon|J'ai écrit sur la guerre des Gaules|Toi aussi, mon fils
Vercingétorix|Je venais d'Auvergne|J'ai gagné à Gergovie|J'ai perdu à Alésia|J'ai jeté mes armes aux pieds de César
Marie-Antoinette|Je suis née à Vienne|J'aimais mon petit hameau|J'étais reine de France|On m'a guillotinée
Coco Chanel|J'ai grandi dans un orphelinat|J'ai chanté dans un café|J'ai libéré les femmes du corset|J'ai donné mon nom au N° 5
Charlie Chaplin|Je suis né à Londres|Je suis venu du cinéma muet|J'ai joué le Dictateur|J'ai une canne, un chapeau et une moustache
Gutenberg|Je vivais à Mayence|J'étais orfèvre|J'ai publié une Bible|J'ai mis l'imprimerie à la portée de tous
Gandhi|J'ai été avocat|J'ai marché jusqu'à la mer pour du sel|Je refusais la violence|J'ai mené l'Inde à l'indépendance
Édith Piaf|Enfant, je chantais dans la rue|On m'appelait la Môme|Je portais une petite robe noire|Je ne regrette rien
Claude Monet|J'ai grandi au Havre|J'ai peint la même cathédrale trente fois|J'avais un jardin à Giverny|J'ai peint les nymphéas
La Fontaine|Je suis né à Château-Thierry|J'ai imité Ésope|Je fais parler les animaux|J'ai écrit Le Corbeau et le Renard
Henri IV|Je suis né à Pau|J'ai changé de religion|On me doit l'édit de Nantes|J'aimais la poule au pot`),
read(`
Le parapluie|On m'oublie souvent dans le train|J'ai des baleines|Je m'ouvre quand il fait gris|Je te garde au sec
Le miroir|Je ne garde aucun souvenir|J'inverse la gauche et la droite|Me casser porte malheur|Tu te vois en moi
La bougie|Plus je vis, plus je rapetisse|J'ai une mèche|Je pleure de la cire|On me souffle à ton anniversaire
Le crayon|Je raccourcis avec le temps|On me taille|J'ai une mine|On peut me gommer
Le réveil|Je travaille pendant que tu dors|J'ai souvent deux petites cloches|On me tape dessus|Je sonne le matin
Le savon|Je disparais à force de servir|Je glisse des mains|Je fais des bulles|Je te lave
La clé|Je suis petite et tout dépend de moi|J'ai des dents mais je ne mords pas|Une musique en a aussi une|J'ouvre les portes
Le livre|J'ai un dos mais pas de ventre|Je peux être de poche|J'ai des chapitres|On me lit
Le téléphone|J'avais un fil autrefois|On me perd tout le temps|On me recharge la nuit|Tu me tiens en ce moment
L'ascenseur|Je suis tenu par des câbles|Je travaille tout droit|Je t'épargne l'escalier|Appuie sur l'étage
La valise|Je pars quand tu pars|On me pèse à l'aéroport|J'ai souvent deux roulettes|On me remplit de vêtements
Le piano|J'ai trois pieds et une queue|J'ai des marteaux et des cordes|J'ai quatre-vingt-huit touches|Je suis noir et blanc
La guitare|J'ai un manche mais je ne balaie pas|J'ai une rosace|On me gratte|J'ai six cordes
Le violon|J'ai une âme|On me pose sous le menton|J'ai quatre cordes|On me joue avec un archet
Le tire-bouchon|Je tourne en rond|J'ai deux bras levés|Je sers à table|J'ouvre le vin
Le balai|J'ai un manche|Je vis dans un placard|Je ramasse la poussière|Les sorcières volent sur moi
La brosse à dents|Je suis très personnelle|Il faut me changer tous les trois mois|Je vis dans un verre|Je sers matin et soir
Le dé|J'ai vingt et un points|Je suis un cube|On me lance|Je m'arrête sur un chiffre
La boussole|Je n'ai pas besoin de pile|Je tremble un peu|Les marins m'adorent|Je montre le nord
Le sablier|Je n'ai ni aiguille ni pile|J'ai la taille très fine|On me retourne|Je compte le temps en grains
Le puzzle|Il me manque souvent quelque chose|On commence par mes bords|Je suis en morceaux|On m'assemble pièce par pièce
L'aspirateur|Le chat me déteste|J'ai un long tuyau|J'avale la poussière|Je fais du bruit dans le salon
Le cerf-volant|Je tiens à un fil|J'ai besoin du vent|On me voit à la plage|Je vole au bout d'une ficelle
Le vélo|J'ai une selle mais pas de sabots|J'ai une chaîne|Je tiens debout en roulant|J'ai deux roues et des pédales
La montgolfière|Je suis née en France|Un canard, un coq et un mouton m'ont essayée|Je vais où va le vent|Je m'élève avec de l'air chaud
Le sous-marin|Le mien était jaune, disait la chanson|J'ai un périscope|J'ai des ballasts|Je plonge avec mon équipage
L'épouvantail|Je reste debout par tous les temps|Je porte de vieux habits|Je suis souvent en paille|Je fais peur aux oiseaux
La boîte aux lettres|J'ai une fente|Je suis souvent jaune dans la rue|On me relève|J'avale tes cartes postales
Le tampon|J'ai besoin d'encre|Je marque ton passeport|Je suis à l'envers|Je fais un bruit sec sur le papier
L'échelle|On évite de passer dessous|J'ai des barreaux|Je m'appuie contre un mur|On me grimpe
La lampe de poche|J'ai besoin de piles|On me cherche quand tout s'éteint|Je sers en camping|J'éclaire dans le noir
Le grille-pain|Je chauffe|Je fais sauter ce que je tiens|J'ai deux fentes|Je travaille au petit déjeuner`),
read(`
Le camembert|Je viens de Normandie|Je vis dans une boîte ronde|Je coule quand je suis prêt|Je sens fort et je suis un fromage
Le croissant|Mon ancêtre est né à Vienne|Je suis plein de beurre|J'ai une forme de lune|On me trempe dans le café
La banane|Mon arbre est une herbe géante|On me cueille verte|J'ai des taches brunes|Le singe m'adore
Le chocolat|Les Aztèques me buvaient|Je viens d'une cabosse|Je fonds dans la main|Je suis noir, au lait ou blanc
La pizza|Je suis née à Naples|Une reine m'a donné son prénom|Je cuis très vite, très chaud|On me coupe en parts
Le sushi|Je suis petit et frais|Je contiens du riz vinaigré|On me trempe dans la sauce soja|Je viens du Japon
La crêpe|Il faut me laisser reposer|On me fait sauter|On me fête en février|Je suis bretonne et toute plate
La tomate|Je suis un fruit|Je viens d'Amérique|Je suis la base du ketchup|Je suis rouge et je finis en salade
L'oignon|J'ai plusieurs couches|Je pousse sous terre|Je finis en soupe|Je fais pleurer
Le miel|Je ne me périme presque jamais|On me récolte en été|Je colle aux doigts|Les abeilles me fabriquent
La raclette|Je suis suisse|Je fonds petit à petit|On me sert avec de la charcuterie|On me sort l'hiver, avec un appareil
Le poivron|Je suis vert avant d'être rouge|Je suis creux|Je vais dans la ratatouille|On me farcit
La pomme de terre|Parmentier m'a rendue célèbre|Je pousse sous la terre|On me met en purée|Je deviens des frites
L'ananas|Il me faut plus d'un an pour mûrir|J'ai une couronne|Je pique|On me voit sur la pizza, et ça se dispute
Le sel|Mon nom se cache dans le mot salaire|Je viens de la mer|Je conserve les aliments|Je suis blanc et je vais avec le poivre
Le macaron|Je suis fait de poudre d'amande|Je suis fragile|J'ai une petite collerette|Je suis rond et de toutes les couleurs
La cerise|J'arrive au début de l'été|On me porte en boucles d'oreilles|J'ai un noyau|On me pose sur le gâteau
La citrouille|Je suis énorme|Je finis en soupe|Je suis devenue un carrosse|On me creuse à Halloween
Le café|Une chèvre m'aurait découvert|Je suis un grain|On me torréfie|On me boit pour se réveiller
L'huître|Je suis vivante quand on me mange|Je viens d'Arcachon ou de Cancale|On m'ouvre au couteau|Je cache parfois une perle
Le popcorn|Je suis très léger|Je viens du maïs|J'éclate|On me mange au cinéma
Le pain|On me fait lever|On me trouve sur toutes les tables|J'ai une croûte et de la mie|Le boulanger me cuit
La fraise|Mes graines sont à l'extérieur|Je pousse près du sol|On me mange avec de la chantilly|Je suis rouge et sucrée
Le kiwi|Je porte un nom d'oiseau|J'ai la peau poilue|On me mange à la petite cuillère|Je suis vert dedans
L'escalope milanaise|On m'aplatit|On me passe dans l'œuf|On me passe dans la chapelure|Je viens de Milan
Le cassoulet|Je cuis très longtemps|Trois villes se disputent ma recette|Je suis plein de haricots|Je viens du Sud-Ouest, avec du canard`),
read(`
Cendrillon|Mon père s'est remarié|Je fais le ménage|Je dois rentrer avant minuit|J'ai perdu ma pantoufle
Blanche-Neige|Une reine est jalouse de moi|Un chasseur m'a laissée partir|J'ai croqué une pomme|J'habite avec sept nains
Le Petit Chaperon rouge|J'ai désobéi à ma mère|Je porte un panier|J'ai croisé quelqu'un dans la forêt|Que tu as de grandes dents !
Pinocchio|Mon père s'appelle Geppetto|Je suis en bois|Une baleine m'a avalé|Mon nez s'allonge
Peter Pan|Je vole|J'ai perdu mon ombre|Un capitaine à crochet me cherche|Je refuse de grandir
Le Petit Prince|Je viens d'une toute petite planète|J'aime une rose|J'ai apprivoisé un renard|Dessine-moi un mouton
Robin des Bois|Je vis dans une forêt|Je tire très bien à l'arc|Le shérif me cherche|Je vole aux riches pour donner aux pauvres
Sherlock Holmes|Je joue du violon|J'habite Baker Street|Mon ami est médecin|Élémentaire, mon cher Watson
Dracula|J'ai un château en Transylvanie|Je dors dans un cercueil|Je n'aime pas l'ail|Je bois du sang
Le père Noël|Je travaille une nuit par an|J'habite dans le Grand Nord|J'ai des rennes|Je passe par la cheminée
Ulysse|Je suis roi d'Ithaque|J'ai eu l'idée du cheval de bois|Je me suis fait attacher au mât|Mon retour a duré dix ans
Hercule|J'ai étranglé des serpents au berceau|Je suis fils de Zeus|Je porte une peau de lion|J'ai accompli douze travaux
D'Artagnan|Je viens de Gascogne|J'ai un cheval jaune|J'ai trois amis|Un pour tous, tous pour un
Obélix|Je suis livreur de menhirs|Je suis tombé dedans quand j'étais petit|J'ai un petit chien|J'aime les sangliers
Tintin|Je suis reporter|J'ai marché sur la Lune|J'ai une houppette|Mon chien s'appelle Milou
Zorro|Mon nom veut dire renard|Je monte Tornado|Je porte un masque noir|Je signe d'un Z à la pointe de l'épée
Le Chat botté|J'ai rendu mon maître très riche|J'ai inventé un marquis|J'ai mangé une souris qui était un ogre|Je porte des bottes
La Belle au bois dormant|Une fée n'était pas invitée|Je me suis piquée|J'ai dormi cent ans|Un prince m'a réveillée
Boucle d'or|Je suis entrée sans frapper|J'ai goûté trois soupes|J'ai cassé une chaise|J'ai dormi dans le lit d'un ours
Le Petit Poucet|Je suis le plus jeune de sept frères|Mes parents étaient très pauvres|J'ai volé des bottes|J'ai semé des cailloux
Aladin|Je suis pauvre et malin|J'ai une lampe|Un génie m'obéit|J'emmène ma princesse sur un tapis volant
Quasimodo|Je vis en hauteur|J'aime Esmeralda|Je sonne les cloches|Je suis le bossu de Notre-Dame
Arsène Lupin|J'ai mille visages|Je connais le secret de l'aiguille creuse|Je suis très galant|Je suis gentleman et cambrioleur
Icare|Mon père s'appelle Dédale|J'étais enfermé dans un labyrinthe|J'avais des ailes de cire|J'ai volé trop près du soleil
Achille|Ma mère m'a trempé dans un fleuve|J'ai combattu à Troie|J'étais presque invincible|Mon talon me fait souffrir`),
read(`
Le pompier|Ma patronne est sainte Barbe|Je dors parfois à la caserne|Je vends des calendriers|J'éteins les incendies
Le facteur|Je me méfie des chiens|Je fais ma tournée|J'ai souvent un vélo ou une voiture jaune|Je distribue le courrier
Le boulanger|Je me lève au milieu de la nuit|J'ai de la farine sur les mains|Je surveille un four|Je fais du pain
Le dentiste|On vient me voir à contrecœur|Tu dois ouvrir grand|J'ai une petite fraise|Je soigne les caries
L'astronaute|Je m'entraîne dans une piscine|Je bois ma sueur recyclée|Je dors attaché|Je flotte dans une station
Le chef d'orchestre|Je tourne le dos au public|Je ne joue aucune note|Je lis tout en même temps|J'agite une baguette
L'arbitre|Personne ne m'applaudit|Je cours sans toucher le ballon|J'ai des cartes dans la poche|J'ai un sifflet
Le jardinier|J'ai souvent mal au dos|Je regarde la météo|J'ai la main verte|Je plante et j'arrose
Le magicien|Je ne dis jamais comment je fais|J'ai des cartes dans la manche|Je coupe des gens en deux|Je sors un lapin d'un chapeau
Le vétérinaire|Mes patients ne disent rien|Certains me mordent|Je vais parfois à la ferme|Je soigne les animaux
L'apiculteur|Je porte un voile|J'utilise de la fumée|Mes ouvrières se comptent en milliers|Je récolte du miel
Le mineur|Je travaille dans le noir|J'emportais un canari|J'ai une lampe sur le casque|Je descends chercher du charbon
Le notaire|Je garde des papiers très longtemps|J'ai une plaque dorée|On vient me voir pour une maison|Je lis les testaments
Le sculpteur|J'enlève plus que je n'ajoute|J'ai un burin|J'aime le marbre|Rodin faisait mon métier
Le bijoutier|Je travaille avec une loupe|J'ai de belles vitrines|Je connais les carats|Je vends des bagues
Le juge|Je porte une robe|On se lève quand j'arrive|J'écoute les avocats|Je rends un verdict
Le berger|Je vis souvent en montagne|J'ai un bâton|J'ai un chien|Je garde des moutons
Le plongeur|Je travaille dans l'eau|On me trouve aussi au restaurant|Je porte des bouteilles|J'ai des palmes, ou une éponge
Le coiffeur|J'entends beaucoup de secrets|Je te demande si l'eau est trop chaude|Je balaie souvent|Je te coupe les cheveux
Le pilote de ligne|Je porte des galons|J'ai toujours un collègue à droite|Je parle à une tour|Je pose des avions`),
read(`
La Lune|J'ai des mers sans eau|Je montre toujours la même face|Je fais bouger les océans|Je change de forme chaque mois
Le Soleil|Je suis jaune sur les dessins, blanc en vrai|Je perds des millions de tonnes par seconde|Ma lumière met huit minutes à venir|Je me lève à l'est
L'arc-en-ciel|Personne ne m'a jamais touché|Il faut de la pluie et du soleil|Un trésor serait à mon pied|J'ai sept couleurs
La neige|Je suis transparente de près|Je fais taire la ville|Je ferme les écoles|On fait des bonshommes avec moi
Le volcan|Je peux dormir des siècles|Il y en a beaucoup en Auvergne|J'ai une cheminée|Je crache de la lave
L'orage|J'arrive souvent en fin de journée d'été|Je rends l'air lourd|On me voit avant de m'entendre|J'ai des éclairs
L'écho|Je n'ai pas de bouche|Je vis en montagne|J'ai toujours le dernier mot|Je répète ce que tu cries
L'ombre|Je ne pèse rien|Je suis plus longue le soir|Je disparais la nuit|Je te suis partout
Le vent|On me donne parfois un prénom|Je peux être mistral|Je fais tourner des ailes|On m'entend mais on ne me voit pas
Le cactus|Je bois rarement|Je peux vivre des siècles|Je fleuris parfois une seule nuit|Je pique
Le champignon|Je ne suis pas une plante|J'ai un pied et un chapeau|On me cherche en automne|Il ne faut pas se tromper de moi
Le tournesol|J'ai un cousin en peinture|Je fais de l'huile|Je suis grand et jaune|Jeune, je suis le soleil du regard
Le trèfle|Je pousse dans l'herbe|Je suis dans un jeu de cartes|L'Irlande m'a adopté|À quatre feuilles, je porte bonheur
Le chêne|Je peux vivre mille ans|On me met autour du vin|Saint Louis rendait la justice sous moi|Je donne des glands
Le désert|Je peux être de glace|Je couvre un tiers des terres|Il y pleut très peu|J'ai des dunes et des oasis
L'iceberg|Je suis fait d'eau douce|Je voyage au gré des courants|Je cache presque tout sous l'eau|J'ai coulé le Titanic
La goutte d'eau|Je suis ronde quand je flotte|Je peux creuser la pierre|Je suis minuscule|Je fais déborder le vase
L'étoile filante|Je ne suis pas ce que mon nom dit|Je suis souvent grosse comme un grain de sable|On me guette en août|Fais un vœu
Le diamant|Je suis fait de carbone|Je raye tout le reste|Je suis éternel, dit la chanson|On m'offre pour des fiançailles
Le brouillard|Je suis un nuage paresseux|J'arrive souvent le matin|Je ralentis les voitures|On n'y voit plus rien à cause de moi`),
read(`
La tour Eiffel|Je grandis un peu l'été|Je devais disparaître au bout de vingt ans|On me repeint régulièrement|Je suis la dame de fer
La Joconde|On m'a volée en 1911|Je n'ai presque pas de sourcils|Je vis derrière une vitre au Louvre|On parle de mon sourire
Le Mont-Saint-Michel|J'ai été une prison|Je suis tantôt une île, tantôt non|Un archange me domine|La Bretagne et la Normandie se disputent à mon sujet
La grande muraille|Il a fallu des siècles pour me bâtir|Je traverse des montagnes|On ne me voit pas à l'œil nu depuis la Lune|Je protégeais la Chine
Le Colisée|On me remplissait parfois d'eau|J'accueillais cinquante mille personnes|Je suis à Rome|Des gladiateurs s'y battaient
Le Sphinx|J'ai perdu mon nez|J'ai un corps de lion|Je garde des pyramides|J'aime les énigmes
La statue de la Liberté|Je suis en cuivre|Je suis arrivée en caisses|Je viens de France|Je tiens un flambeau à New York
Big Ben|Je suis une cloche, pas une tour|Je pèse plus de treize tonnes|Je donne l'heure|On me trouve à Londres
Notre-Dame de Paris|Il a fallu près de deux siècles pour me finir|J'ai des gargouilles|J'ai perdu ma flèche en 2019|Je suis sur l'île de la Cité
Le Louvre|J'ai été un château fort|J'ai eu des rois|J'ai une pyramide de verre|Je suis le plus grand musée du monde
La tour de Pise|Je suis un clocher|Mon sol est trop mou|On fait semblant de me retenir|Je penche
Venise|Mes maisons sont sur des pilotis|J'ai un célèbre carnaval|J'ai des centaines de ponts|On s'y promène en gondole
Le Titanic|Je suis né à Belfast|J'avais quatre cheminées|On me disait insubmersible|J'ai coulé en 1912
La Marseillaise|Je suis née à Strasbourg|Un officier du génie m'a écrite en une nuit|On me chante debout|Allons enfants !
Le Tour de France|Je suis né en 1903|J'ai lieu en juillet|J'aime les cols|Le premier porte un maillot jaune
Le mont Blanc|On m'a gravi pour la première fois en 1786|Ma hauteur change un peu|On passe sous moi en voiture|Je suis le toit des Alpes
Le château de Versailles|J'étais un pavillon de chasse|J'ai plus de deux mille pièces|J'ai une galerie des Glaces|J'étais la maison du Roi-Soleil
Pompéi|J'étais une ville romaine|On a retrouvé mes pains dans les fours|La cendre m'a gardée|Le Vésuve m'a ensevelie`)];
