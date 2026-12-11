# Tile — poser des tuiles dans des emplacements

9 énigmes : opérations à compléter (34, 91, 99, 112), cartes (63), convives (96), vase
(131), panneau électrique (139), tableau à reconstituer (116). Plugin :
`web/src/mechanics/tile/`. Tests : `model.test.ts` (les 9 énigmes ; 34 : les deux solutions
donnent bien 33 333 ; 131 ; 116), `e2e/tile.spec.ts` (99 au glisser et au toucher ; 116).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 115 | `[x, y, planche.spr, n]` | une tuile : coin haut gauche (décalage de 17 px), image n° n de la planche (à partir de 1) | établie (captures). `n` est un numéro d'image, pas un nom d'animation : en 112, les animations s'appellent « 3 » à « 9 » et les tuiles 1 à 7 |
| 116 | `[x, y]` | un emplacement (coin haut gauche) | établie (captures : chaque tuile tombe dans son cadre) |
| 118 | `[k]` | nombre de solutions acceptées | établie : les 117 se découpent en k blocs égaux, chacun une solution complète |
| 117 | `[tuile, emplacement]` | dans la solution en cours : la tuile va dans cet emplacement. Emplacement négatif `-e` : position de départ n° `e - 1` | établie pour l'ordre `[tuile, emplacement]` : en 34, c'est la seule lecture qui donne 41286 − 7953 = 33 333 (et la 2e solution aussi). Négatif : **hypothèse** forte (116, sans 116) |
| 57 | `[degrés]` | orientation exigée de la tuile du 117 qui précède | **hypothèse** forte (116 : 0 ou 180 ; la solution forme la silhouette annoncée) |
| 181 | `[x, y, l, h]` | zone qui fait tourner le morceau en position n | **hypothèse** : 4 zones posées sur les 4 boutons ⟳ du fond, avec environ 12 px d'écart vertical |
| 170 | `[1]` | (116 seulement) | inconnu ; peut-être « rotation permise » |
| 190, 246, 103 | — | inconnus | inconnu |

Une tuile absente d'une solution doit rester hors de la grille (131 : le morceau d'un
autre vase).

## Choix du portage
- **Deux façons de jouer.** Glisser une tuile sur un emplacement (accroche à 60 % de sa
  taille), ou la toucher puis toucher l'emplacement : plus simple au doigt et au clavier
  (Tab, Entrée). Les emplacements visés sont alors entourés de pointillés.
- Poser sur un emplacement occupé **échange** les deux tuiles. Lâcher une tuile loin des
  emplacements la renvoie au plateau (touche Suppr au clavier).
- **Sans 116 (énigme 116)** : les tuiles sont déjà en place. Toucher deux morceaux les
  échange ; les boutons ⟳ tournent d'un quart de tour (pas de 90° : **hypothèse**, les
  solutions ne demandent que 0 ou 180°).
- **Validation** par « Valider » : un emplacement vide n'est pas une réponse (pas
  d'erreur comptée).

## Annuler
Le bouton Annuler défait le dernier coup (pile `mechanics/history.ts`) ; le jeu, lui,
recommence tout. Écart voulu, comme pour les gobelets, le taquin et la découpe.
