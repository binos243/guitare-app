# guitare-app

App web personnelle pour apprendre la guitare mi-solo (rumba congolaise), publiée avec GitHub Pages.

Ce dépôt ne contient que le code : aucune musique, aucune leçon. Les leçons sont lues dans un
dépôt privé avec un jeton GitHub collé dans l'app, qui reste sur l'appareil.

- `index.html` : accueil (connexion, programme).
- `js/theorie.js` : théorie musicale (noms, accords, degrés, intervalles, rôle des notes) ;
  utilisé aussi par le pipeline d'analyse (`outils/annoter.mjs`).
- `js/github.js` : accès au dépôt privé par l'API GitHub.
- Tests : `npm test` (théorie, et page d'accueil dans un navigateur sans écran à 390 px).

## Pages et modules

- `index.html` : mes chansons et le programme ; `ajouter.html` : envoyer une chanson, suivre l'analyse, valider, supprimer ;
  `apprendre.html` : sept étapes pour jouer sans partition, sur chaque chanson ; `lecteur.html` : jouer note par note.
- `js/chansons.js` (envoi, suivi), `js/atelier.js` (logique des exercices, sans affichage), `js/manche.js`, `js/son.js`,
  `js/progression.js`, `js/github.js`, `js/theorie.js` (partagé avec le pipeline).
- Tests : `npm test` (les données viennent du dépôt voisin `guitare-donnees`, ou de `DONNEES=chemin`).
