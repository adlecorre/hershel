# Ouverture d'une énigme

Le jeu (`QuestionIntroObject`, `libll1.so`) ouvre chaque énigme ainsi : sortie du noir,
voix, numéro, titre et valeur en picarats ; un toucher éteint l'écran. L'énigme apparaît,
l'énoncé s'écrit et « TOUCHEZ! » clignote ; un toucher pendant l'écriture affiche tout
l'énoncé, et l'énigme ne répond qu'après le toucher suivant.

## Dans le site
- `web/src/ui/puzzle-intro.tsx` : l'écran (`PuzzleIntro`), l'énoncé écrit (`TypedText`),
  « TOUCHEZ! » (`TouchPrompt`). Branchement dans `puzzle-screen.tsx` (état `opening`).
- Fond propre au site (scène du théâtre éclairée au centre), avec la silhouette du village
  découpée de la carte du jugement (`cardParts.skyline`), utilisée en masque CSS.
- Numéro : `numberLabel` (ordre du jeu, `docs/numbering.md`) ; valeur : `picarats[0]`,
  masquée pour les énigmes bonus (valeur 0).
- Voix `SP_001` (rôle `intro`) ; musique baissée pendant l'écran. Voir `docs/audio.md`.
- « TOUCHEZ! » : `data-xx/ani/qend_touch.png` (traduit, rôle d'interface `touchPrompt`).
- Écriture : 28 ms par caractère, pause de 350 ms sur « @w » (`ui/typing.ts`, choix du
  portage : la vitesse du jeu n'est pas mesurée). La suite du texte est en place mais
  invisible : le bloc ne change pas de taille pendant l'écriture.
- Pendant l'ouverture, la page est `inert` ; un bouton transparent couvre l'écran
  (clic, Entrée, Espace).
- Animations réduites (réglage du système) : pas d'ouverture, l'énigme d'emblée.
- Réessayer ne rejoue pas l'ouverture.

Tests : `web/src/ui/typing.test.tsx`, `web/e2e/intro.spec.ts`.
