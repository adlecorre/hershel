# Match — allumettes

5 énigmes (1, 25, 113, 114, 119). Plugin : `web/src/mechanics/match/`. Tests :
`model.test.ts` (les 5 énigmes : solution dans la limite de coups ; 1, 114 en détail),
`e2e/match.spec.ts` (114 : ajout aimanté ; 119 : limite de coups et rotation au clavier).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 42 | `[x, y, angle]` | allumette au départ : centre (décalage de 17 px), angle en degrés (0 = tête à droite, sens horaire) | établie : avec l'image à taille réelle (96 px), les carrés de 119 se ferment et les cubes de 113 sont cohérents (captures) |
| 43 | `[x, y, angle, tol px, tol °]` | pose attendue, avec ses tolérances | **hypothèse** forte : les allumettes qui ne bougent pas ont 2,5 px / 1°, celles à déplacer 40 px / 16° (sauf 113 : 30 px / 1°, et 114 : 2,5 px / 1°) |
| 39 | `[n]` | nombre d'allumettes à déplacer | établie (textes : « Déplacez deux allumettes »…) |

Autant de 42 que de 43 dans les 5 énigmes : la réponse est juste si chaque pose attendue
reçoit une allumette **distincte** dans sa tolérance (recherche de couplage).

## Assets du moteur (absents des paramètres)
- `ani/match` : `match` (allumette, centrée dans une image de 160 px), `shadow`, `dark`,
  et les poignées `move`, `rotate`, `rotate2` (non utilisées).
- `ani/matchnum` : chiffres 0 à 9, affichés à côté de l'icône « allumette : » que portent
  tous les fonds Match (allumettes restantes).
- `bg/match_bg` : table par défaut quand l'énigme n'a pas de fond propre (1, 113, 119).

## Choix du portage
- **Sens de l'allumette ignoré** : 90° vaut 270°. Une tête rouge tournée de l'autre côté
  ne change pas la figure.
- **Rotation par pas de 15°** (boutons du panneau, molette, touche R / Maj+R) : tous les
  angles attendus sont des multiples de 15°.
- **Aimantation** : lâchée à moins de 25 px et 20° d'une pose attendue libre, ou de sa pose
  de départ, l'allumette s'y cale exactement. Sans cela, 114 (tolérance 2,5 px) serait
  injouable à la main. C'est un léger indice : il n'agit qu'à proximité immédiate.
- **Limite de coups** : une allumette encore à sa place ne peut plus être prise quand n
  allumettes ont déjà bougé (message). Une allumette remise à sa place ne compte plus.
