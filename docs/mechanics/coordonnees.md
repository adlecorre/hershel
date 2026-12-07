# Coordonnées des paramètres

Code : `web/src/mechanics/stage.ts`.

| Fait | Certitude |
|---|---|
| Les fonds font 768×568 px ; les `x` des paramètres sont dans ce repère | établie (Free Button, Trace Button) |
| Les `y` des paramètres sont décalés de **17 px vers le bas** : `y_image = y_param - 17` | **hypothèse** forte |

## Mesures
- Free Button, bord haut du disque lettré par rapport au `y` du paramètre (sprite posé
  au coin haut gauche) : -19 (énigme 30), -16,5 (42), -18,5 (40), -16 (64). Moyenne ≈ -17,5.
  Pas de lien avec la taille du sprite : c'est un décalage constant, pas un centrage.
- Trace Button : avec `y - 17`, les cercles cibles de l'énigme 4 tombent pile sur les
  bâtiments, en haut comme en bas de l'image (donc décalage, pas mise à l'échelle).

## Origine probable (non vérifiée)
Portage d'un jeu DS (écran 256×192, soit 768×576 à l'échelle ×3) vers une image de 568 px
de haut : le repère d'origine et l'image affichée ne coïncident pas exactement.
