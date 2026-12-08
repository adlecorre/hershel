# On Off — basculer des éléments

3 énigmes (26 valves, 106 cordes, 127 portes). Plugin : `web/src/mechanics/on-off/`.
Tests : `model.test.ts` (les 3 énigmes ; 26 en détail), `e2e/on-off.spec.ts` (26).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 93 | `[x, y, sprite.spr, à activer, ?]` | un élément ; (x, y) = coin haut gauche du sprite, décalage de 17 px | position établie (captures : chaque sprite recouvre exactement l'élément du fond, sans double contour, sur les 3 énigmes) |
| 93, 4e argument | `1` / `0` | doit être activé dans la bonne réponse | **hypothèse** forte : 2 valves sur 13 (« le moins de valves possible »), 1 corde sur 4 (« celle qui formerait un nœud »), 3 portes sur 18 (« le moins de portes ») |
| 28, 31, 103 | — | communs à plusieurs mécaniques | inconnu |

Même opcode que Free Button : la différence est la règle (plusieurs éléments, bascule).

## Sprites
Chaque `.spr` décrit une seule image : l'élément **activé** (valve ouverte orange, coche
rouge, porte ouverte). L'état « fermé » est dessiné dans le fond.
`ani/q127_hand` (main sur un drap) est livré avec la 127 mais n'est dans aucun paramètre :
non affiché (rôle supposé : animation de réussite).

## Choix du portage
- Toucher bascule l'élément. Juste si **exactement** les éléments attendus sont activés ;
  rien d'activé n'est pas une réponse (pas d'erreur comptée).
- Une solution alternative de même longueur (127) serait refusée : le jeu ne fournit
  qu'un ensemble. Non vérifié dans le jeu d'origine.
