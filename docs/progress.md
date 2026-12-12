# Progression

Les énigmes résolues sont gardées dans le navigateur (`localStorage`, clé
`hershel:<jeu>:solved`, liste des numéros) : pas de compte ni de serveur
(`web/src/core/progress.ts`). Une énigme compte comme résolue dès qu'une réponse est jugée
juste.

## Marque « résolue »

La liste affiche le compteur et marque chaque énigme résolue d'une figurine dorée de
Layton, tirée de l'index des énigmes du jeu : `ani/jiten_prize.png` (rôle d'interface
`solvedMark`). Son découpage (`.spr`) nomme quatre animations : `gold`, `silver`,
`bronz`, `normal`.

**Hypothèse (non vérifiée dans le code du jeu)** : or, argent et bronze distingueraient
la façon dont l'énigme a été résolue (picarats restants ou nombre d'essais), `normal` une
énigme pas encore résolue. Le site n'utilise que `gold` pour toute énigme résolue.

## Picarats après un échec
- Les paramètres de l'énigme (`pscript.gds`, opcode 195) donnent `[id, départ, après 1
  échec, après 2 échecs]` : la valeur baisse au plus deux fois (ex. 25 → 22 → 20).
- Le site compte les échecs par énigme (`hershel:<jeu>:failures` dans localStorage) ; plus
  rien ne change une fois l'énigme résolue.
- La valeur actuelle s'affiche sur l'écran d'ouverture (« 22/25 picarats »). L'écran
  d'échec n'en dit plus rien (message retiré le 13/12/2026).
- Réessayer (son SE_003, celui des boutons de l'écran d'échec du jeu) fond au noir puis
  ramène à l'écran d'ouverture (demandé le 13/12/2026) : « −3 » s'y montre et la valeur
  descend de l'ancienne à la nouvelle, puis l'énoncé se réécrit. Les indices
  déjà vus le restent. Animations réduites : l'énigme d'emblée, sans écran d'ouverture.

## Picarats gagnés
- Une énigme ne rapporte qu'une fois : rejouer une énigme résolue ne change plus le score,
  ni en cas de réussite ni en cas d'échec (test `progress.test.ts`). L'écran de réussite le
  dit : « Énigme déjà résolue : pas de picarats en plus. »
- Première réussite (demandé le 13/12/2026) : une plaque à la hauteur des boutons de fin,
  hors du texte de l'énigme, avec le score total d'avant et « +XX » au-dessus, qui descend
  dans le total pendant qu'il monte jusqu'au nouveau
  (`web/src/ui/picarats.tsx`). L'animation attend que la feuille de fin soit arrivée ; une
  image par frame le temps du compte, puis plus de rendu. Animations réduites : le nouveau
  total et « +XX », immobiles.
- Énigmes bonus (136 à 163) : 0 picarat dans le jeu ; leur présentation est à décider.

## Énigmes bonus
Les 28 énigmes hors de la table de l'histoire (affichées 136 à 163) valent 0 picarat dans
le jeu (opcode 195). Le pipeline les marque `bonus: true` ; le front ne leur invente pas
de valeur : badge « Bonus » dans la liste, filtre « Bonus », et « Bonus » à la place de la
valeur sur l'écran d'ouverture (validé par l'utilisateur le 11/12/2026).

## Panneau de l'accueil
Le panneau du menu du jeu (`bg/menutop2`, découpé par le pipeline en `menutop2.board`,
libellés traduits) est rempli avec ce que garde le navigateur (`hershel:<jeu>:journal`) :
- Énigmes résolues : les énigmes marquées résolues.
- Énigmes tentées (13/12/2026, à la place de « découvertes ») : au moins une réponse
  donnée, juste ou fausse (`attemptedCount`). Le libellé est recomposé par le pipeline avec
  les lettres du panneau français lui-même (`board.py`) ; les autres langues gardent le leur.
- Score total : la valeur de chaque énigme résolue, après ses échecs.
- Pièces S.O.S. : « ∞ », les indices sont gratuits ici.
- Temps de jeu : le temps passé sur l'écran d'énigme, onglet visible.
- Position actuelle : case retirée du panneau le 13/12/2026 (le panneau est recomposé par
  `board.py` : case du score raccourcie au profit du temps de jeu). Le journal garde la
  dernière énigme ouverte : le bouton Continuer la rouvre si elle
  n'est pas résolue ; sinon il mène à la première non résolue après elle, dans l'ordre du
  jeu (`continueId`, 13/12/2026). Tout résolu : pas de Continuer.
