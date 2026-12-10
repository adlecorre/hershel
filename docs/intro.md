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
- Valeur « actuelle/maximale » (10/10) : dans le jeu, l'actuelle baisse après un échec.
  Le site ne compte pas encore les échecs : actuelle = maximale.
- Chapeau de Layton dans un cercle en filigrane : l'emblème de `bg/picarat_bg.png`,
  redessiné en SVG (le texte du jeu le recouvre sur l'image).
- Sons : voix `SP_001` (rôle `intro`) au fondu d'entrée ; `SE_041` (rôle `type`) pendant
  l'écriture ; `SE_013` (rôle `touch`) à chaque toucher. Musique baissée pendant l'écran.
  Voir `docs/audio.md`.
- « TOUCHEZ! » : `data-xx/ani/qend_touch.png` (traduit, rôle d'interface `touchPrompt`),
  opacité qui varie entre 1 et 0,25 comme dans le jeu, sans disparaître.
- Écriture : 2 caractères par image comme le jeu ; **hypothèse** 60 images/s, soit
  120 caractères/s ; pause de 350 ms sur « @w » (choix du portage). La suite du texte est
  en place mais invisible : le bloc ne change pas de taille pendant l'écriture.
- Pendant l'ouverture, la page est `inert` ; un bouton transparent couvre l'écran
  (clic, Entrée, Espace).
- Animations réduites (réglage du système) : pas d'ouverture, l'énigme d'emblée.
- Réessayer ne rejoue pas l'ouverture.

Tests : `web/src/ui/typing.test.tsx`, `web/e2e/intro.spec.ts`.
