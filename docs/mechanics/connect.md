# Connect — relier les lettres sans croiser

1 énigme (10 « Conflits de voisinage »). Plugin : `web/src/mechanics/connect/`. Tests :
`model.test.ts`, `e2e/connect.spec.ts`.

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 163 | `[x, y]` | coin haut gauche de la grille (décalage de 17 px) | établi : la grille tombe sur le fond |
| 40 | `[colonne, ligne, largeur, hauteur]` | obstacle, en cases | établi : les blocs couvrent les carrés bruns du fond |
| 41 | `[colonne, ligne, lettre]` | extrémité d'un chemin (deux par lettre) | établi : tombe sur les lettres du fond |

Case de **20 px** (mesurée sur le fond). La grille fait 19 × 19 cases : la taille est
déduite de l'obstacle le plus lointain (**hypothèse** : le jeu ne la donne pas ailleurs).

## Règles du portage
- Un chemin part d'une extrémité et avance de case voisine en case voisine ; il ne passe
  ni sur un obstacle, ni sur un autre chemin, ni sur une autre lettre.
- Revenir sur l'avant-dernière case recule. Un chemin qui atteint sa seconde lettre est
  terminé.
- Juste quand toutes les lettres sont reliées. Il n'est pas exigé de remplir la grille
  (**hypothèse** : le texte de l'énigme ne le demande pas).
- Couleurs reprises de l'image de solution : 1 rouge, 2 vert, 3 orange, 4 bleu.

## Interface
- Souris / tactile : appuyer sur une lettre (le chemin repart de zéro) ou sur une case
  d'un chemin (il est coupé là), puis glisser. Le geste est interpolé case par case.
- Clavier : chaque extrémité est un bouton ; Entrée la choisit, les flèches tracent,
  Retour arrière recule.

## Solveur (débug)
Recherche en profondeur, lettre après lettre, voisins triés par distance au but, coupée
dès qu'une lettre restante devient injoignable. Lettres les plus proches d'abord :
1262 ms → 249 ms sur l'énigme 10.
