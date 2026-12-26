# Changer l'apparence de Blindhoot

Tout ce qui se voit est dans ce dossier. Les règles, la connexion et le son sont dans `moteur.js` et n'ont pas besoin d'être touchés.

| Fichier | Ce qu'il contient |
|---|---|
| `da.js` | Le nom de la direction artistique utilisée (`DA_ACTIVE`) et la liste de toutes celles qui existent |
| `da/<nom>.css` | Une direction artistique : couleurs, polices, formes, fonds, effets |
| `structure.css` | La mise en page commune : placement et tailles |
| `ecrans.js` | Le contenu des écrans : textes, boutons, dessins |
| `peluches.js` | Les avatars |
| `rideau.js` | L'ouverture du rideau au début de chaque chanson (Music-hall). Vitesse et forme dans `REGLE`, tout en haut |
| `exemples.js` | Les joueurs et chansons inventés de l'aperçu |

## Voir le résultat

Lancer `py -m http.server 8123 --bind 127.0.0.1` à la racine, puis ouvrir http://localhost:8123/apercu.html : tous les écrans dans tous les styles.
Pour jouer avec un style sans le choisir : ajouter `?da=walkman` à l'adresse du jeu.

## Changer de style

Dans `da.js`, remplacer le nom : `const DA_ACTIVE="peluche";`

## Créer un style

1. Copier `da/petrole.css` sous un nouveau nom et changer les variables. Cela suffit pour un style complet.
2. Ajouter sa ligne dans `DAS` (`da.js`), et dans `DA` (`apercu.html`) pour le voir dans l'aperçu.
3. Pour aller plus loin, ajouter des règles à la suite : elles passent après `structure.css`. Les autres styles servent d'exemples.

| Variable | Rôle |
|---|---|
| `--titre`, `--corps`, `--gras-titre` | Polices, graisse des titres |
| `--fond`, `--clair` | Fond de la page et texte posé dessus |
| `--fonce`, `--sur-fonce` | Boutons simples et panneaux, et leur texte |
| `--accent`, `--sur-accent`, `--accent-ombre` | Gros boutons et sélection, leur texte, leur ombre |
| `--papier`, `--encre` | Cartes, champs, classement, et leur texte |
| `--vif`, `--jauge` | Titre de la manche, barre de temps du téléphone |
| `--gain`, `--gain-accent` | Points gagnés, et les mêmes sur la première ligne |
| `--c0` à `--c3` | Les quatre réponses (étoile, cœur, éclair, lune) |

`body` porte `ordi` ou `tel`, et l'écran en cours : `e-home`, `e-setup`, `e-atelier`, `e-lobby`, `e-ready`, `e-play`, `e-reveal`, `e-podium`, `e-end`, `e-perso`, `e-wait`.
`body` porte aussi `data-cat`, la catégorie de la chanson en cours : `epoques`, `france`, `films`, `series`, `dessins`, `styles`, `ambiances`, ou rien si les thèmes sont mélangés ou créés par toi. Music-hall s'en sert pour changer de décor : remplacer un fichier de `da/musichall/` change ce décor.
Le vinyle de l'icône est aussi dans `da/musichall/` : `disque-note.webp`, `disque.webp` (étiquette nue, sous un chiffre ou une pochette) et `casque.webp`.
Pendant l'écoute, `--reste` va de 1 à 0 sur `.vinyle` : c'est la part de temps restante.

## Modifier un écran

Dans `ecrans.js`, chaque écran est une fonction qui reçoit `d` et renvoie du HTML. Le contenu de `d` est visible dans `exemples.js` et fabriqué par `MODELES` dans `moteur.js`.

À garder pour que le jeu continue de marcher :
- `data-a` et `data-x` sur les boutons : c'est ce qui dit au moteur quoi faire ;
- les `id` des champs : `name`, `code`, `vol`, `demande`, `nomt`, `cleia` ;
- les `id` lus par `vif`, en bas de `ecrans.js` (secondes, votes, jauges), et les classes `cere`, `foule`, `ciel`, `faisceau`, `halo` de la révélation du podium ;
- `esc(...)` autour de tout ce qui vient des joueurs ou des chansons.
