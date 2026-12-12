# River Cross — faire traverser la rivière

2 énigmes : 12 « La traversée (1) » (River Cross) et 28 « La traversée (2) »
(River Cross 2). Un seul plugin : `web/src/mechanics/river/`. Tests : `model.test.ts`,
`e2e/river.spec.ts`.

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 49 | `[x, y]` | poussin, coin haut gauche sur la rive de départ (décalage de 17 px) | établi : 3 poussins en 12, posés sur la rive |
| 50 | `[x, y]` | loup | établi : 3 loups en 12, 1 en 28 (le seul élément commun aux deux textes) |
| 137 | `[x, y]` | passeur | **hypothèse** : 137 et 138 tombent au même niveau, avec des sprites de même taille (57×70) ; 137 et 138 pourraient être inversés |
| 138 | `[x, y]` | mouton | **hypothèse** (voir 137) |
| 139 | `[x, y]` | chou | **hypothèse** forte : la seule place assez petite pour le chou (40×40) |
| 28 | — | commun | inconnu |

Aucun opcode ne donne les règles : elles viennent des textes. La 28 est reconnue à la
présence du passeur.

## Assets
Sprites cités par le moteur seul (ajoutés dans `ENGINE_FILES`) : `river_raft`,
`river_man`, `river_wolf`, `river_chicken`, `river_sheep`, `river_cabbage`, `river_count`
(chiffres 0 à 9), `river_fail` (« Oh, non… », traduit). La 28 n'a pas de fond : elle
reprend `q12_bg` (même rivière ; **hypothèse**, voir `engine_background`).

Les animations ont un suffixe par côté (`wolf` / `wolfr`, `bird` / `birdr`, `right` /
`left`, `deadl` / `deadr`). Le chou a lui aussi `right` et `left`, alors qu'il n'a pas de
sens : le suffixe désigne donc la rive (**hypothèse**). `dead*` montre l'animal mangé.

## Règles (d'après les textes)
- 12 : le radeau prend deux animaux et ne part pas vide. Sur une rive, s'il y a des
  poussins et plus de loups que de poussins, les poussins sont mangés.
- 28 : le passeur doit être à bord (une place pour lui, une pour un passager). Sur une
  rive sans le passeur, le loup mange le mouton ; sinon le mouton mange le chou.
- Les passagers comptent avec la rive où le radeau est amarré. La règle est vérifiée à
  l'arrivée de chaque traversée. Un repas fait recommencer depuis le début, comme le dit
  le texte : ce n'est pas une mauvaise réponse.
- Juste quand tout le monde est sur l'autre rive. La réponse est envoyée d'office ;
  « Valider » avant juge faux. Avant toute traversée, il n'y a pas de réponse.
- À l'arrivée de la dernière traversée, les passagers descendent sur la rive : l'écran de
  fin (plateau figé, pas d'image de solution) montre le radeau vide. Avant le 11/12/2026,
  ils restaient à bord.

Le parcours en largeur trouve **11** traversées pour la 12 et **7** pour la 28 :
exactement les nombres que donnent les textes du jeu.

## Mise en page (choix du portage, mesurée sur le fond)
- Rive d'arrivée : position symétrique de celle du départ.
- Radeau en (212, 300) à gauche, en (396, 300) à droite ; deux places.
- Compteur de traversées centré au-dessus du trait du fond (x 69 à 180, y 151).
- Bandeau d'échec centré en y = 190, puis retour au départ après 2,2 s.

## Interface
Toucher un animal le fait monter ou descendre ; toucher le radeau (bouton « Traverser »)
fait la traversée (0,9 s, sans animation si l'utilisateur a choisi de réduire les
animations). Au clavier, chaque élément est un bouton.

## Pas de bouton « Valider »

L'énigme se valide toute seule dès qu'elle est résolue (`ctx.submit`) : la mécanique déclare `autoSubmit: true` et l'écran masque « Valider », qui ne servirait qu'à se tromper (demandé le 13/12/2026). En mode débug, « Remplir la bonne réponse » valide aussitôt.
