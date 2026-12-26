# Blindhoot

Blind test entre amis, construit comme Rank Lord : un site statique, sans serveur ni compte.
L'ordi de l'owner passe les chansons et arbitre ; les téléphones rejoignent par QR code.

## Jouer

https://gabyju44.github.io/Blindhoot/

Ouvrir cette adresse sur un ordi pour créer un salon, puis scanner le QR code avec les téléphones.
Le site est servi par GitHub Pages depuis la branche `main`.

## Essayer sur cet ordi

    py -m http.server 8123 --bind 127.0.0.1

Puis http://localhost:8123. Les téléphones ne peuvent pas ouvrir cette adresse.

## Créer un thème depuis le jeu

Sur l'ordi, dans les réglages du salon : « Créer un thème ». On décrit ce qu'on veut écouter ; `ia.js` envoie la demande
à Gemini, qui choisit les chansons et écrit les réponses pièges, puis vérifie chaque titre sur Apple Music (Deezer en secours). Il en faut au moins 100.
Chaque owner colle une fois sa propre clé gratuite Google AI Studio : elle reste dans son navigateur. Ne jamais écrire de clé dans ce dépôt, il est public.
Sans clé, `atelier.js` cherche dans les playlists publiques de Deezer. Ces thèmes restent dans le navigateur de l'ordi.

## Plusieurs salons

Chaque salon a son code et sa sauvegarde : plusieurs peuvent tourner en même temps, sur des ordis différents ou dans plusieurs onglets.
« Quitter et garder le salon » permet de le reprendre depuis l'accueil pendant deux jours, sur le même navigateur.

## Retirer une liste

Même écran, « Retirer des listes » : cliquer sur une liste, puis confirmer. Rien n'est effacé, la liste est seulement masquée sur cet ordi et peut être remise.

## Ajouter des chansons ou un thème pour tout le monde

Ajouter des lignes dans `outils/catalogue.txt` (le format est expliqué en tête), puis :

    py outils/construire.py

Le script retrouve l'extrait de 30 s sur Apple Music et réécrit `chansons.js`.
Les chansons sans résultat sûr sont listées à la fin et laissées de côté.

Les mauvaises réponses des thèmes musicaux sont calculées (même artiste, même genre, même époque, titre ressemblant).
Celles des films, séries, jeux, dessins animés et comédies musicales s'écrivent dans `outils/pieges.txt`.
Celles des films et séries par décennie, ainsi que des dessins animés, animes, super-héros, films d'horreur, musiques classiques et chansons pour enfants, sont calculées : œuvres du même genre et de la même décennie.
`outils/refus.txt` écarte les morceaux qui portent le nom d'une œuvre sans en venir.

## Fichiers

- `moteur.js` : règles, connexion, son et données de chaque écran (aucun dessin)
- `design/` : toute l'apparence ; mode d'emploi dans `design/LISEZMOI.md`
- `apercu.html`, `ecran.html` : tous les écrans dans tous les styles, avec des exemples
- `reseau.js` : relais MQTT chiffrés, deux à la fois : si l'un tombe ou devient muet, l'autre continue
- `chansons.js` : catalogue généré
- `ia.js` : thèmes créés par l'IA ; `atelier.js` : création sans IA et calcul des pièges
- `artistes.json` : numéros Apple des artistes, écrit par `outils/artistes.py`
- `index.html`, `manifest.webmanifest`, `sw.js` : page et appli installable
