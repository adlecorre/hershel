# Free Button — QCM

20 énigmes. Plugin : `web/src/mechanics/free-button/`. Tests : `model.test.ts`
(les 20 énigmes, et 23, 30, 42 en détail), `e2e/free-and-trace.spec.ts` (énigme 30).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 93 | `[x, y, sprite.spr, correct, ?]` | un bouton de choix | `x, y` = coin haut gauche du sprite, `y` décalé de 17 px (voir `coordonnees.md`) : **hypothèse** forte, vérifiée à l'œil. `correct` = 1 pour la bonne réponse : établie (exactement un par énigme, cohérent avec le texte de réussite). 5e argument toujours 0 : inconnu |
| 11 | `[fond.bgx, ?]` | fond de l'énigme | établie |
| 28, 31, 102, 103 | — | communs à toutes les mécaniques | inconnu |

## Sprites
Les fichiers `.spr` de ces boutons décrivent une seule image, de la taille de la planche
PNG (ex. 60×60). Le sprite est un **bouton enfoncé** (disque vierge) : les lettres A, B, C…
sont dessinées dans le fond. Le portage l'affiche pendant l'appui.

## Choix du portage
- Clic = sélection, puis « Valider » : évite qu'un clic accidentel compte comme une
  erreur (et coûte des picarats).
- Le sprite du jeu est le bouton enfoncé : il ne s'affiche que pendant l'appui. Une fois
  choisi, le bouton n'est plus grisé (demandé le 11/12/2026), seul le contour le marque. Position
  vérifiée à l'œil : sprite à 50 % d'opacité sur le fond, aucun double contour
  (énigmes 23, 30, 42, 65, 72, 123).
- Contour de sélection : un filtre SVG épaissit la silhouette du sprite (doré sur 4 px,
  liseré sombre jusqu'à 6 px), en retire la silhouette elle-même et lisse les marches d'un
  léger flou ; il colle au bouton, quelle que soit sa forme, et se voit sur tous les fonds
  (le premier, 2,5 px couleur accent, était trop discret et crénelé). Avant, une silhouette agrandie dans un masque CSS passait à 5 px du bouton et
  débordait sur les boutons rectangulaires (énigme 123).
- Choix numérotés dans l'ordre de lecture (haut en bas, gauche à droite) pour les
  lecteurs d'écran : « Choix 1 », « Choix 2 »… Les lettres du fond suivent cet ordre.

## Cas particulier : énigme 23 « La manivelle »
Le fond indique « ◀ Touchez la manivelle pour changer l'angle de vue ». La manivelle
(`q23_gear`, 4 vues) n'est pas dans les paramètres : le moteur l'affiche en dur. Le
pipeline la déclare comme widget « frame-cycler » (schéma commun) et l'interface
l'affiche par-dessus le fond, indépendamment de la mécanique. Voir `spr.md`.

## Bouton Annuler
Absent (`resettable: false`, 11/12/2026) : une nouvelle réponse remplace la précédente
(ou se corrige au clavier), le bouton ne servirait à rien.
