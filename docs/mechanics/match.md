# Match — allumettes

5 énigmes (1, 25, 113, 114, 119). Plugin : `web/src/mechanics/match/`. Tests :
`model.test.ts` (les 5 énigmes : solution dans la limite de coups ; 1, 114 en détail),
`e2e/match.spec.ts` (1 : poignées déplacer / tourner ; 114 : ajout à la main ; 119 : limite de coups et rotation au clavier).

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
  et les poignées `move` (cercle cyan), `rotate`, `rotate2` (flèches rouges tournantes).
  Les poignées ne sont plus affichées (voir « Prise » ci-dessous).
- `ani/matchnum` : chiffres 0 à 9, affichés à côté de l'icône « allumette : » que portent
  tous les fonds Match (allumettes restantes).
- `bg/match_bg` : table par défaut quand l'énigme n'a pas de fond propre (1, 113, 119).

## Choix du portage
- **Sens de l'allumette ignoré** : 90° vaut 270°. Une tête rouge tournée de l'autre côté
  ne change pas la figure.
- **Prise comme dans le jeu** (2026-12-10) : appuyer au centre d'une allumette la fait
  glisser ; appuyer à une extrémité (au-delà de 55 % de la demi-longueur) la fait pivoter
  sur son centre en suivant le pointeur.
- **Icônes de prise** (2026-12-12, demande de l'utilisateur) : le cercle cyan et les
  flèches rouges du jeu sont remplacés par une icône Font Awesome au centre de
  l'allumette tenue, flèches en croix (`arrows-up-down-left-right`) pour déplacer,
  flèches en cercle (`arrows-rotate`) pour tourner.
- **Au doigt** (2026-12-12, testé sur téléphone et tablette) : sur un téléphone de 390 px,
  une allumette fait 52 × 13 px à l'écran, trop fin pour un doigt (≈ 45 px). Sur écran
  tactile (`pointer: coarse`), la zone de prise passe à 144 × 64 px de scène et, comme
  les zones voisines se chevauchent, c'est l'allumette dont le tracé est le plus proche
  du doigt qui est prise (`nearestMatch`). Centre = déplacer, bout = tourner, comme à
  la souris (l'utilisateur ne veut pas de rotation en plusieurs temps).
- **Rotation par pas de 15°** (poignées, molette, touche R / Maj+R ; plus de boutons « Tourner » depuis le 11/12/2026) : tous les
  angles attendus sont des multiples de 15°.
- **Pas d'aimant vers la solution** (2026-12-10, demande de l'utilisateur) : la première
  version calait l'allumette sur une pose attendue proche, ce qui la faisait « se
  téléporter » à la bonne place et révélait la réponse. Désormais elle reste où on la
  lâche ; seule la pose de départ aimante (à 25 px / 20°), pour remettre une allumette.
- **Tolérance minimale de 15 px** à la vérification (`MIN_TOL_POS`) : sans aimant, la
  pose de 114 (2,5 px) serait injouable à la main. Les allumettes font ~100 px et sont
  espacées d'autant : 15 px ne font pas accepter de mauvaise figure. Les angles restent
  stricts (rotation par pas de 15°).
- Piste écartée : aimanter bout à bout (comme un logiciel de dessin). Les figures du jeu
  ne sont pas jointives (aucune longueur d'allumette ne fait coïncider les bouts,
  mesuré sur les 5 énigmes).
- **Limite de coups** : une allumette encore à sa place ne peut plus être prise quand n
  allumettes ont déjà bougé (message). Une allumette remise à sa place ne compte plus.

## Recommencer
Comme dans le jeu, le bouton remet toutes les allumettes en place (« Recommencer
l'énigme »), activé dès le premier coup. Pas d'« Annuler » coup par coup : demande de
l'utilisateur (12/12/2026), après un premier temps avec undo.
