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

## Ajouter des chansons ou un thème

Ajouter des lignes dans `outils/catalogue.txt` (le format est expliqué en tête), puis :

    py outils/construire.py

Le script retrouve l'extrait de 30 s sur Apple Music et réécrit `chansons.js`.
Les chansons sans résultat sûr sont listées à la fin et laissées de côté.

Les mauvaises réponses des thèmes musicaux sont calculées (même artiste, même genre, même époque, titre ressemblant).
Celles des films, séries, jeux, dessins animés et comédies musicales s'écrivent dans `outils/pieges.txt`.

## Fichiers

- `jeu.js` : règles, écrans de l'ordi et du téléphone
- `peluches.js` : avatars peluche (animaux, couleurs, regards, accessoires)
- `reseau.js` : relais MQTT chiffré, repris de Rank Lord
- `chansons.js` : catalogue généré
- `style.css`, `index.html`, `manifest.webmanifest`, `sw.js` : page et appli installable
