# Slide Puzzle / Slide Puzzle 2 — faire glisser des pièces

13 énigmes, un seul plugin : embouteillage (80), boules à sortir (13, 46, 159, 160, 161),
taquin (98), échanges de pièces (92, 124, 155), « Fuite royale » (136, 142, 143). Plugin :
`web/src/mechanics/slide-puzzle/`. Tests : `model.test.ts` (les 13 énigmes résolues par le
solveur, chaque déplacement rejoué ; 80, 98, 136 en détail), `e2e/slide-puzzle.spec.ts`
(13 jouée au clavier jusqu'à la validation automatique ; 98 à la souris, puis annulation).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 165 | `[n]` | taille d'une case (60 ou 80 px) | établie : les images des pièces font un nombre entier de cases |
| 163 | `[x, y]` | coin haut gauche de la grille dans l'image (décalage de 17 px appliqué) | établie (superposition sur 7 fonds) |
| 164 | `[colonnes, lignes]` | taille de la grille | établie |
| 166 | `[x, y, type, animation]` | élément de la grille. Types : 0 pièce horizontale, 1 pièce verticale, 4 pièce libre, 2 mur, 3 case de sortie | 0/1 : établis pour 80 (flèches dessinées sur les voitures). 2/3/4 : **hypothèse** forte |
| 178 | `[g]` | groupe de l'élément 166 qui précède. Sur une pièce : son groupe ; sur un mur : ce groupe peut le traverser | **hypothèse** forte : dans « Fuite royale », seuls les murs de la sortie portent 178 [1], et seul le roi (groupe 1) doit sortir |
| 177 | `[x, y, g]` | case à couvrir par une pièce du groupe g | **hypothèse** forte. Une case couverte, pas le coin de la pièce : en 136, `[6, 1]` ne peut pas être le coin haut gauche du roi (2×2) dans une grille de 7 colonnes |
| 56 | `[x, y]` | case d'arrivée de la n-ième pièce (dans l'ordre des 166) | **hypothèse** forte : 98 (taquin numéroté), 92 (boules A à D) |
| 170 | `[1]` | pièces prises dans `slidepuzzle2` au lieu de `slidepuzzle` | **hypothèse** : seule règle qui trouve l'image de toutes les pièces |
| 246, 103, 102 | — | inconnus | inconnu |

Victoire : toutes les conditions présentes sont remplies (cases 177, cases de sortie
couvertes, pièces 56 à leur place). En 80, sans 177 ni 56, il faut couvrir les deux cases de
sortie : seule la voiture du professeur peut y aller.

**Validation des hypothèses** : avec ces règles, le solveur trouve une solution pour les
13 énigmes, et aucune n'est résolue au départ. Une règle fausse sur les murs ou les groupes
aurait rendu une énigme impossible.

## Pièces
Leur image vient des planches `ani/slidepuzzle(2).png`. Le nom de l'animation (`car`,
`46ball`, `hako_big`…) donne l'image (voir `spr.md`), et sa taille donne celle de la pièce
en cases. Les murs (`x`) et les sorties (`o`) ne sont pas dessinés : le fond les montre.

## Choix du portage
- **Pas d'échec possible.** Le jeu valide dès que le but est atteint (après 0,45 s, le temps
  de voir la pièce arriver). « Valider » avant cela ne compte pas d'erreur.
- **Glisser case par case.** La pièce suit le pointeur tant que la voie est libre, et peut
  tourner un coin dans le même geste (pièces libres). Un geste qui déplace la pièce compte
  pour un déplacement, quelle que soit la distance.
- **Clavier** : flèches sur la pièce qui a le focus (une case par appui).
- **Compteur** dans la case noire des fonds, où le jeu l'affiche (position repérée à l'œil).
- Le jeu n'a pas d'« annuler le dernier coup » : son bouton Annuler (`SetRetryButtonEnable`) remet tout à zéro, grisé tant qu'aucun coup n'est joué (`qSlidePuzzleObject::Do`). **Choix de l'appli** : Annuler défait le dernier coup (`undo`), jugé indispensable ;
  Réessayer après un échec repart de zéro.
- **Mode débug** : recherche « meilleur d'abord » (estimation : distance des pièces à leurs
  buts). Les pièces interchangeables sont comptées sans ordre, ce qui réduit l'espace à
  explorer. Mesures : de 2 ms (98) à 2,6 s (124, 12 caisses).

## Pas de bouton « Valider »

L'énigme se valide toute seule dès qu'elle est résolue (`ctx.submit`) : la mécanique déclare `autoSubmit: true` et l'écran masque « Valider », qui ne servirait qu'à se tromper (demandé le 13/12/2026). En mode débug, « Remplir la bonne réponse » valide aussitôt.
