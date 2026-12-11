# Coin — déplacer des pièces pour changer la figure

1 énigme (9 « Triangle équilatéral »). Plugin : `web/src/mechanics/coin/`. Tests :
`model.test.ts`, `e2e/coin.spec.ts`.

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 37 | `[x, y]` | pièce au départ (décalage de 17 px) | établie : les 10 forment le triangle pointe en haut de l'énoncé |
| 38 | `[x, y]` | place d'une pièce dans la figure attendue | établie : les 10 forment le triangle pointe en bas ; 7 places communes avec le départ, donc 3 pièces à bouger |
| 39 | `[n]` | pièces à déplacer | établie (3, énoncé ; même opcode que Match) |
| 28, 31 | — | communs (AddButtons, AddHint : noms des commandes du jeu) | établie (code natif) |
| 102 | — | PuzzleSolverLuke : Luke juge la réponse | établie (code natif, docs/judgement.md) |

**Repère (hypothèse)** : (x, y) = coin haut gauche de la pièce 45×45. Avec ce choix, le
triangle est centré sur la scène (x ≈ 386 pour un centre à 384) ; en lisant le centre, il
serait décalé de 20 px à gauche. L'image de solution est une illustration à part (encart
d'exemple en haut), inutilisable pour caler les positions.

## Assets (absents des paramètres)
- Fond `bg/coin_bg` et pièces `ani/coin` (`coin`, `shadow`, variantes `cointype2..5`),
  ajoutés par l'adaptateur pour le moteur Coin.
- Le fond porte une icône « doigt + pièce : » comme celle de Match : le compteur des
  pièces encore déplaçables reprend les chiffres `ani/matchnum`, au même endroit.

## Choix du portage
- Comme pour Match, **rien n'indique la figure** : une aide qui attire vers les bonnes
  places donnerait la réponse (décidé avec l'utilisateur, 09/12/2026).
- Glisser une pièce : elle reste où on la lâche. Lâchée à moins de 25 px de sa place de
  départ, elle y revient (annuler un déplacement sans viser au pixel).
- Toucher une pièce la choisit, puis toucher la scène l'y pose (écran tactile). Au
  clavier : les flèches déplacent la pièce de 5 px (1 px avec Maj), Échap la relâche.
- Jugement : chaque place de la figure a une pièce à moins de 20 px. Les places voisines
  sont à 45 px : une pièce n'en couvre jamais deux.
- Au-delà de 3 pièces déplacées, une pièce encore à sa place ne bouge plus (message pour
  les lecteurs d’écran).

## Annuler
Le bouton Annuler défait le dernier coup (pile `mechanics/history.ts`) ; le jeu, lui,
recommence tout. Écart voulu, comme pour les gobelets, le taquin et la découpe.
