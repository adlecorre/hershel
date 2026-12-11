# Trace — entourer une forme cachée

2 énigmes (21 flèche, 22 étoile). Plugin : `web/src/mechanics/trace/` (à ne pas confondre
avec Trace Button, qui entoure des cercles fixes). Tests : `model.test.ts`,
`e2e/trace.spec.ts` (22 à la souris).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 63 | `[x, y]` | centre de la forme (décalage de 17 px) | **hypothèse** forte |
| 64 | `[x, y]` | point qui doit être **dedans** | **hypothèse** forte : 4 (21) et 5 (22) points à 40–50 px du centre ; pour 22, ils tombent dans les branches de l'étoile de l'image de solution |
| 65 | `[x, y]` | point qui doit rester **dehors** | **hypothèse** forte : 4 et 5 points à 124–161 px, tout autour |
| 66 | `[r, g, b]` | couleur du trait | hypothèse (rouge dans les deux) |

Deux anneaux nets (≈ 45 px dedans, ≈ 125 px dehors) : un contour à main levée a environ
75 px de marge. Règle du portage : le contour, refermé d'office, entoure le centre et tous
les points 64, et aucun point 65.

## Repère : les images de solution ne sont pas calées sur le fond
Mesuré par recherche du meilleur recalage : la solution de la 22 est décalée de 14 px vers
le bas, celle de la 21 d'environ 80 px vers la droite et 10 vers le bas (et redessinée :
écart moyen résiduel élevé). Les points sont pris dans le repère du **fond**, comme pour
toutes les autres mécaniques (y − 17).

**Point à vérifier en jouant (21)** : dans ce repère, les points 64 dessinent une petite
tête de flèche pointée vers la droite — pointe (494, 297), barbes (419, 262) et (419, 332),
hampe (411, 297) — mais la flèche ne se distingue pas à l'œil dans les traits du fond.
Si un contour visiblement juste était refusé, c'est ce repère qu'il faudrait revoir.

## Choix du portage
- Un seul trait ; un nouveau trait remplace le précédent ; Annuler efface
  (le jeu active son bouton Annuler dans `qTraceObject`).
- Moins de 8 points (clic, trait accidentel) : pas une réponse.
- Pas d'équivalent clavier pour l'instant (dessin à main levée).
