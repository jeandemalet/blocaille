# Blocaille

Seize petits jeux de blocs à jouer à plusieurs, côte à côte, chacun sur son téléphone. Une manche dure une minute environ. De 1 à 6 joueurs, et des robots pour compléter.

![Le salon, Mêlée, Peinture et Patate chaude](docs/apercu.png)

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

| Jeu | Règle |
| --- | --- |
| Course | Mêmes pièces pour tous. Le plus de points gagne. |
| Attaque | Tes lignes envoient des pierres aux autres. Le dernier debout gagne. |
| Mêlée | Une seule grille pour tous, sans attendre. Qui finit la ligne la prend. |
| Pioche | Quatre pièces pour tout le monde. Premier qui pose, premier servi. |
| Bombes | Une ligne sur la bombe avant zéro : elle part chez un autre. |
| Dans le noir | Les blocs posés disparaissent. Souviens-toi où ils sont. |
| Silhouette | Remplis la forme avec toutes les pièces. |
| Traînées | Glisse pour tourner. Ne touche ni les murs ni les traces. |
| Peinture | Glisse pour rouler et couvrir la grille. |
| La tour | Touche pour lâcher l'étage. Ce qui dépasse tombe. |
| Éclats | Touche les groupes. Six ou plus : des pierres chez un autre. |
| Dix pile | Entoure des chiffres qui font dix ensemble. |
| Réflexe | Touche la forme montrée en haut avant les autres. |
| Mémoire | Retiens les cases allumées, puis retrouve-les toutes. |
| Démineur | Un champ de mines pour tous. |
| Patate chaude | Finis l'épreuve pour passer la bombe avant qu'elle saute. |

La Coupe enchaîne 3, 5 ou 8 jeux tirés au sort et compte les points.

## La latence

Chaque téléphone simule sa propre grille et répond tout de suite au doigt. Les horloges sont calées entre elles, les temps de réaction sont mesurés sur place, et l'hôte tranche quand deux joueurs visent la même case. Un joueur coupé a 45 secondes pour revenir dans la manche.

## Ce qui passe par Internet

Aucun compte, aucune mesure d'audience, aucun serveur à moi. Quand Internet est là, les téléphones se trouvent grâce à deux relais publics (EMQX et HiveMQ) et aux serveurs STUN de Google et Cloudflare, puis se parlent directement. Les messages relayés sont chiffrés avec le code de la partie. Le prénom choisi et le nombre de joueurs sont annoncés aux appareils qui sortent par la même adresse Internet. En Wi-Fi local entre Android ou en Bluetooth, la partie reste entre les téléphones.

## Le code

- `web/` : tout le jeu, en modules JavaScript sans dépendance ni compilation. `js/net` relie les joueurs, `js/modes` contient les jeux, `js/core` le dessin, le son et les pièces.
- `android/` : l'application, qui embarque `web/` et ajoute le Wi-Fi local, le Bluetooth (Nearby Connections), le vibreur et les mises à jour.
- `tests/` : parties complètes contre les robots, à trois navigateurs, puis entre deux Android et un navigateur.
- `tools/release.py` : construit, signe et publie.

Pour essayer sur un ordinateur : `python -m http.server -d web 8000`, puis `http://localhost:8000`.

La police Lexend est sous licence [SIL Open Font](web/fonts/OFL.txt).
