# Queen — placer des dames

5 énigmes (16 à 20). Plugin : `web/src/mechanics/queen/`. Tests : `model.test.ts` (les 5
énigmes résolues par recherche exhaustive ; 18, 19 en détail), `e2e/queen.spec.ts` (16).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 59 | `[x, y, n]` | échiquier n×n, coin haut gauche (décalage de 17 px) | établie : cases de 50 px (taille du sprite des dames), alignées sur `chess_4/5/8_bg` (captures 16, 19) |
| 60 | `[k]` | dames à placer | établie (textes : 4, 5, 3, 5, 8) |
| 61 | `[colonne, ligne]` | dame déjà posée, non déplaçable | établie (19 : « Trois dames ont été placées ») |
| 62 | `[r]` | 0 : aucune menace ; 1 : aucune menace **et** toute case vide menacée | **hypothèse** forte : seul 18 a 1, et son texte dit « aucune autre pièce ne puisse être placée » |

## Fonds et sprites (absents des paramètres)
- Fond `bg/chess_{n}_bg.png` choisi par l'adaptateur d'après la taille (opcode 59).
- `ani/queen_gfx` : `q1` dame argent (posée par le joueur), `q3` dame or (imposée).
  `q2` (rouge) et `red` (case rouge) ne sont pas utilisés : rôle supposé « menace », non
  affiché pour ne pas donner la réponse.

## Casier des dames à poser
Lu dans `oChessboardObject::Draw` (libll1.so) : les dames pas encore posées attendent à
droite du plateau, en deux colonnes, à x = 562 + (i & 1) × 58, y = 192 + (i >> 1) × 56
(repère de l'image du fond, **sans** le décalage de 17 px des paramètres : superposées au
fond, les dames tombent au milieu des cases de 58 × 56), sprite `q1`. Le portage les affiche,
décoratives : poser une dame en retire une du casier, la retirer l'y remet.
Sons du jeu repérés au même endroit : SE_175 et SE_176 (rôle exact non vérifié, hypothèse :
poser / retirer).

## Choix du portage
- Toucher une case pose ou retire une dame. Au-delà de k dames, un message demande d'en
  retirer une.
- « Valider » avant d'avoir posé k dames n'est pas une réponse (pas d'erreur comptée).

## Annuler
Le bouton Annuler défait le dernier coup (pile `mechanics/history.ts`) ; le jeu, lui,
recommence tout. Écart voulu, comme pour les gobelets, le taquin et la découpe.
