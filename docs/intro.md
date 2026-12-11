# Ouverture d'une énigme

Le jeu (`QuestionIntroObject`, `libll1.so`) ouvre chaque énigme ainsi : sortie du noir,
voix, numéro, titre et valeur en picarats ; un toucher éteint l'écran. L'énigme apparaît,
l'énoncé s'écrit et « TOUCHEZ! » clignote ; un seul toucher, même pendant l'écriture,
affiche tout l'énoncé et lance l'énigme.

## Dans le site
- `web/src/ui/puzzle-intro.tsx` : l'écran (`PuzzleIntro`), l'énoncé écrit (`TypedText`),
  « TOUCHEZ! » (`TouchPrompt`). Branchement dans `puzzle-screen.tsx` (état `opening`).
- Fond propre au site (scène du théâtre éclairée au centre), avec la silhouette du village
  découpée de la carte du jugement (`cardParts.skyline`), utilisée en masque CSS.
- Numéro : `numberLabel` (ordre du jeu, `docs/numbering.md`) ; valeur : `picarats[0]`,
  masquée pour les énigmes bonus (valeur 0).
- Valeur « actuelle/maximale » (10/10, la maximale en plus petit) : dans le jeu,
  l'actuelle baisse après un échec. Le site ne compte pas encore les échecs : actuelle =
  maximale.
- Chapeau de Layton dans son cercle, en filigrane : celui du jeu, découpé par le pipeline
  dans `bg/picarat_bg_wifi.png`, le seul fond qui le porte sans texte
  (`pipeline/games/curious_village/emblem.py` : masque d'après la teinte de l'emblème,
  limité au cercle à cause du vignettage du fond). Rôle d'interface `emblem`.
- Sons : voix `SP_001` (rôle `intro`) au fondu d'entrée, 0,4 s après l'arrivée de
  l'écran (réglé à l'écoute) ; `SE_041` (rôle `type`) pendant l'écriture ; `SE_013`
  (rôle `touch`) au toucher. Musique baissée pendant l'écran.
  Voir `docs/audio.md`.
- « TOUCHEZ! » : `data-xx/ani/qend_touch.png` (traduit, rôle d'interface `touchPrompt`),
  opacité qui varie entre 1 et 0,25 comme dans le jeu, sans disparaître.
- Écriture : 2 caractères par image comme le jeu ; **hypothèse** 60 images/s, soit
  120 caractères/s ; pause de 350 ms sur « @w » (choix du portage). La suite du texte est
  en place mais invisible : le bloc ne change pas de taille pendant l'écriture.
- Écran du numéro sans bouton visible : il se touche en entier ; au clavier, il a le focus
  (Entrée, Espace).
- Pendant l'ouverture, la page est `inert` ; un bouton transparent couvre l'écran
  (clic, Entrée, Espace).
- Animations réduites (réglage du système) : pas d'ouverture, l'énigme d'emblée.
- Réessayer ne rejoue pas l'ouverture.

Tests : `web/src/ui/typing.test.tsx`, `web/e2e/intro.spec.ts`,
`pipeline/games/curious_village/test_emblem.py`.
