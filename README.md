# guitare-app

App web personnelle pour apprendre la guitare mi-solo (rumba congolaise), publiée avec GitHub Pages.

Ce dépôt ne contient que le code : aucune musique, aucune leçon. Les leçons sont lues dans un
dépôt privé avec un jeton GitHub collé dans l'app, qui reste sur l'appareil.

- `index.html` : accueil (connexion, programme).
- `js/theorie.js` : théorie musicale (noms, accords, degrés, intervalles, rôle des notes) ;
  utilisé aussi par le pipeline d'analyse (`outils/annoter.mjs`).
- `js/github.js` : accès au dépôt privé par l'API GitHub.
- Tests : `npm test` (théorie, et page d'accueil dans un navigateur sans écran à 390 px).
