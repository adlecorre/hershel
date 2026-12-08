# Drag Puzzle — glisser des objets au bon endroit

3 énigmes (111, 132, 162). Plugin : `web/src/mechanics/drag-puzzle/`. Tests :
`model.test.ts` (les 3 énigmes ; 132 et 162 en détail), `e2e/drag-puzzle.spec.ts` (162).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 108 | `[x, y, sprite.spr, animation]` | objet déplaçable ; (x, y) = coin haut gauche au départ, décalage de 17 px | établie : superposés au fond, le cercle tombe dans l'encart « Glissez le cercle » (111), les pièces dans le disque (132), les œufs dans le panier (162) |
| 56 | `[x, y]` | endroit visé = centre de l'objet, décalage de 17 px | établie : sur les images de solution, sous le fauteuil (111), sur les yeux (132), aux 4 coins de la pièce (162) |
| 242 | `[r]` | tolérance en px autour du centre visé | **hypothèse** : 35 (111), 45 (162) ; absent pour 132 → 30, choix du portage |
| 66 | `[r, g, b]` | ? (111 : rouge) | inconnu, ignoré ; peut-être la couleur du cercle de réponse |
| 28, 31, 102, 11 | — | communs | inconnu |

## Règle (portage)
Juste si chaque endroit visé reçoit un objet **distinct** dont le centre est à moins de
`r` px (couplage : les œufs et les pièces identiques sont interchangeables). Aucun objet
bougé : pas encore de réponse.

## Choix du portage
- Glisser à la souris ou au doigt ; flèches du clavier : 8 px (Maj : 1 px). Les objets
  restent dans la scène.
- Pas d'aimantation vers les endroits visés : elle donnerait la réponse.
- Les objets se chevauchent au départ (œufs du panier) : celui du dessus est le dernier
  des paramètres.
