# Notes (mémo)

On dessine par-dessus le plateau d'une énigme. Code : `web/src/ui/memo.tsx` (calque) et
`web/src/ui/memo-bar.tsx` (barre d'outils). Test : `web/e2e/puzzle-comfort.spec.ts`.

## Assets du jeu

Rôles d'interface déclarés dans l'adaptateur (`ui`) :

| Rôle | Fichier | Contenu |
|---|---|---|
| `memoBar` | `ani/memo_btn` | planche de bois 768 × 173 (`memo_btn_bar`) et boutons 100 × 100 : `penA`, `penB` (crayons fin et gros), `eraserA`, `eraserB` (gommes petite et grande), `palette`, `del` (tout effacer), `fill`, `stamp` ; chacun en `_0` (jaune) et `_1` (orange) |
| `memoPalette` | `ani/memo_palette_menu` | bulle 540 × 250 (`_0`, pointe en bas à x = 317) et 15 pastilles 96 × 60, chacune en deux images : n (bord brun) et n + 1 (bord orange vif, couleur choisie) |
| `memoClose` | `ani/memo_close` | bouton de fermeture 94 × 82 |

Non utilisés : `memo_pen_menu` et `memo_eraser_menu` (bulles des tailles), `memo_undo`,
`memo_redo`, `memo_stamp_menu`, et les boutons `fill` et `stamp`.

- **Hypothèse** : `_0` (jaune) est l'outil choisi et `_1` (orange) l'état normal. Le jaune
  ressort sur le bois orangé ; le code du jeu n'est pas lu.
- Couleurs relevées au centre des pastilles : noir, blanc, `#9d3c19`, `#f19f70`, `#de7d2e`,
  `#d9cd53`, `#7a872d`, `#3d7558`, `#4b8696`, `#305474`, `#6e2844`, `#dacdbd`, `#f6ce91`,
  `#9f693d`, `#503518`.

## Choix du portage (demandés par l'utilisateur)

- La barre est **sous le plateau**, hors de l'énigme, à sa largeur. Sur ordinateur, le
  plateau rétrécit de la hauteur de la barre quand les notes s'ouvrent, pour que l'écran
  tienne sans défiler. Les traits sont en coordonnées relatives : ils suivent.
- **Deux crayons et deux gommes**, les tailles du jeu (épaisseurs choisies par le portage :
  crayons 0,6 % et 1,5 % de la largeur du plateau, gommes 3,5 % et 8 %).
- **8 des 15 couleurs** du jeu, lisibles sur fond clair comme sombre : saumon, orange,
  jaune, olive, vert, bleu canard, bleu nuit (par défaut), prune. Choisir une couleur
  reprend le crayon. Les réglages sont gardés d'une énigme à l'autre pendant la visite.
- **Gomme** : un cercle en pointillé, du diamètre exact de la zone effacée, suit la souris.
  Au doigt, il apparaît pendant qu'on gomme.
- Échap ferme la bulle des couleurs, puis les notes.
- Boutons d'au moins 44 px au doigt (téléphone, tablette).
