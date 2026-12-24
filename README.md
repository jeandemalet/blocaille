# Blocaille

Vingt-deux petits jeux de blocs à jouer à plusieurs, côte à côte, chacun sur son téléphone. Une manche dure une minute environ. De 1 à 6 joueurs, et des robots pour compléter.

![Le salon, Serpents, Territoire et Trou noir](docs/apercu.png)

## Installer

**Android** : télécharge [Blocaille.apk](https://github.com/jeandemalet/blocaille/releases/latest/download/Blocaille.apk), ouvre-le et accepte l'installation. L'application propose ensuite ses nouvelles versions à l'ouverture.

**iPhone** : ouvre [jeandemalet.github.io/blocaille](https://jeandemalet.github.io/blocaille/) dans Safari, touche Partager, puis « Sur l'écran d'accueil ». Le jeu s'ouvre ensuite en plein écran, même sans Internet pour jouer seul.

## Se rejoindre

Un joueur crée la partie. Les autres la voient apparaître chez eux, ou scannent son code, ou tapent les quatre lettres.

| | Android avec Android | iPhone |
| --- | --- | --- |
| Même Wi-Fi | oui | oui |
| Partage de connexion d'un téléphone | oui | oui |
| Aucun réseau | oui, en Bluetooth | par le partage de connexion d'un Android : bouton Inviter, onglet « Sans Internet » |

Apple n'ouvre pas le Bluetooth aux jeux du web : un iPhone passe donc toujours par le Wi-Fi ou par Internet.

## Les jeux

**Les arènes**, en relief, tous sur le même terrain. Chacune se joue en classique, en dernier debout (une vie, le terrain rétrécit) ou en turbo.

| Jeu | Règle |
| --- | --- |
| Serpents | Mange, grandis, et fais buter les autres contre ton corps. |
| Territoire | Fais une boucle et reviens chez toi : ce que tu entoures est à toi. Coupe la trace d'un autre et tu prends son terrain. |
| Trou noir | Un trou dans une ville avale les plots, les voitures, les immeubles, puis les trous plus petits. |

**À trois**, faits pour que chacun ait deux adversaires à surveiller.

| Jeu | Règle |
| --- | --- |
| Remparts | Garde ton mur avec la raquette, et vise les bonus : éclair, balles en plus, ralenti, bouclier. |
| Ronde | Attrape celui que tu poursuis, fuis celui qui te suit. Puis tout s'inverse. |
| Ruche | Prends les cases à côté des tiennes, même celles des autres. Coupées de leur base, elles tombent. |
| La corde | Touche en mesure pour tirer le bloc vers toi. |
| Bluff | Choisis un nombre en secret. À deux dessus, personne ne l'a. |

**Les familles**, un même geste et plusieurs façons de jouer.

| Jeu | Variantes |
| --- | --- |
| Blocs | Course, Attaque, Bombes, Dans le noir |
| Blocs partagés | Mêlée (une grille pour tous), Pioche (les pièces au milieu), Passe-passe (le reste de ta main part chez le voisin) |
| Dix pile | Classique, Cible (une grille pour tous, un nombre à faire), Balance (quel plateau est le plus lourd ?) |
| Fusion | Pierres, Sprint (le premier à 256), Sursis (ton temps fond, chaque fusion t'en rend) |

**En vitesse**

| Jeu | Règle |
| --- | --- |
| Piano | Les mêmes touches pour tous, de plus en plus vite, avec des longues à tenir et des glissières : le dernier debout gagne. Ou la course à cent cinquante points, chacun à son rythme. |
| Cascade | Échange deux formes pour en aligner trois. Les armes et les cascades envoient des pierres. |
| Traînées | Glisse pour tourner. Ni murs ni traces : elles s'effacent, mais s'allongent. |
| La tour | Touche pour lâcher l'étage. Ce qui dépasse tombe. |
| Silhouette | Remplis la forme avec toutes les pièces. |
| Au pif | Combien de blocs viennent de passer ? |
| Réflexe | Touche la forme montrée en haut avant les autres. |
| Mémoire | Retiens les cases allumées, puis retrouve-les toutes. |
| Démineur | Un champ de mines pour tous. |
| Patate chaude | Finis l'épreuve pour passer la bombe avant qu'elle saute. |

Quand chacun a sa grille, celle des autres s'affiche en petit, en direct.

La Coupe enchaîne 3, 5 ou 8 jeux tirés au sort et compte les points.

Le jeu se tient en hauteur ou en largeur, même en pleine manche. Il suit le thème clair ou sombre du téléphone, ou celui que tu choisis sur l'accueil.

## La latence

Chaque téléphone simule sa propre grille et répond tout de suite au doigt. Les horloges sont calées entre elles, les temps de réaction sont mesurés sur place, et l'hôte tranche quand deux joueurs visent la même case. Un joueur coupé a 45 secondes pour revenir dans la manche.

## Ce qui passe par Internet

Aucun compte, aucune mesure d'audience, aucun serveur à moi. Quand Internet est là, les téléphones se trouvent grâce à deux relais publics (EMQX et HiveMQ) et aux serveurs STUN de Google et Cloudflare, puis se parlent directement. Les messages relayés sont chiffrés avec le code de la partie. Le prénom choisi et le nombre de joueurs sont annoncés aux appareils qui sortent par la même adresse Internet. En Wi-Fi local entre Android ou en Bluetooth, la partie reste entre les téléphones.

## Le code

- `web/` : tout le jeu, en modules JavaScript sans dépendance ni compilation. `js/net` relie les joueurs, `js/modes` contient les jeux, `js/core` le dessin, le relief (WebGL 2), le son et les pièces.
- `android/` : l'application, qui embarque `web/` et ajoute le Wi-Fi local, le Bluetooth (Nearby Connections), le vibreur et les mises à jour.
- `tests/` : manches de robots en temps simulé (`node tests/robots.mjs`), parties contre les robots, à trois navigateurs, puis entre deux Android et un navigateur, téléphone tourné et thème changé en pleine manche (`python tests/orientation.py`), planches d'écrans et de vignettes.
- `tools/release.py` : construit, signe et publie.

Pour essayer sur un ordinateur : `python -m http.server -d web 8000`, puis `http://localhost:8000`.

La police Lexend est sous licence [SIL Open Font](web/fonts/OFL.txt).
