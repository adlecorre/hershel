# Scale — trouver le poids différent

2 énigmes (11 : 8 poids, 2 pesées, plus léger ; 29 : 12 poids, 3 pesées, plus léger ou
plus lourd). Plugin : `web/src/mechanics/scale/`. Tests : `model.test.ts` (méthode du
texte de la 11 rejouée), `e2e/scale.spec.ts` (11).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 45 | `[n]` | nombre de poids | établie (8 et 12, énoncés) |
| 39 | `[n]` | pesées permises | établie (2 et 3, énoncés) |
| 46 | `[]` | le poids différent est plus léger | **hypothèse** forte (11 seulement ; énoncé) |
| 48 | `[]` | plus léger ou plus lourd, on ne sait pas | **hypothèse** forte (29 seulement ; énoncé) |
| 28, 102, 103 | — | communs | inconnu |

## Règle du jeu (hypothèse)
Le poids différent est **tiré au hasard** à l'ouverture, et le sens (plus lourd ou plus
léger) aussi pour la 29. Indices : texte de réussite de la 11, « afin d'écarter le rôle du
hasard, vous devez placer trois poids sur chaque plateau » ; celui de la 29, « si vous avez
de la chance, il est possible de trouver la solution sans trop vous fatiguer ». Un jeu qui
choisirait le pire cas à chaque pesée n'aurait pas de place pour la chance.
Juste si le poids posé sur la carte « Réponse » est le poids différent ; « Réessayer »
garde le même tirage (sinon on pourrait réessayer jusqu'à tomber juste).

## Assets (aucun dans les paramètres)
- `ani/scale` : `block` (colonne 40×82), `middle` (fléau 320×60), `plate` (plateau sur sa
  tige, 220×140, type Roberval), `button` (bouton enfoncé 50×50).
- `ani/weights` : poids 40×40 numérotés 1 à 12 ; `ani/scale_count` : chiffres 0 à 9.
- `ani/q11_answer` : étiquette « Réponse » (traduite), reprise pour la 29 (hypothèse).
- La 29 n'a pas de fond : celui de la 11 (balance seule, sans texte). Hypothèse.

## Mise en page : choix du portage (le jeu ne la donne pas)
Repères mesurés sur `bg/q11_bg` : cône du socle (325–346, 285–299), bouton orange
(311–355, 326–367), case blanche du compteur (369–390, 335–359), carte (576–695, 270–462)
et sa zone blanche (581–685, 325–419). Les pièces sont assemblées à l'œil : colonne posée
sur le cône, fléau pivotant en haut de la colonne, plateaux sur les bouts du fléau.
- Le compteur affiche les **pesées restantes** (le jeu pourrait compter les pesées faites).
- Pesée : fléau incliné de 6°, plateaux déplacés de 16 px, en 0,6 s. Bouger un poids remet
  la balance à l'équilibre (la pesée affichée ne serait plus vraie).
- Poids : glisser-déposer, ou toucher un poids puis une zone (plateau, Réponse, table).
  6 poids par rangée sur un plateau, la 2e rangée à demi-hauteur.

## Animation
- Fléau et plateaux bougent en 0,6 s (`rotate` et `translate`) ; les poids posés reçoivent
  la même descente que leur plateau, au même rythme (plus de décalage entre poids et
  plateau).
- Équilibre : `oScaleObject::DoFakeBalance` fait hésiter le fléau quand la pesée tombe à
  niveau. Plateaux à 1 px par image (60 i/s) : départ (-1, +1), gauche jusqu'à -9 px en
  8 images, puis bascule jusqu'à +7 px en 16 images, puis retour à 0 en 8 images
  (33 images, 0,55 s) ; `PlaySound(0x9f)` (SE_159, rôle `balance`) vers la 5e image. Le
  site reprend ces valeurs en images clés CSS, après le retour à plat si la balance
  penchait avant. Quel sens est « haut » (signe du champ `+0xa8`) est une **hypothèse** :
  l'animation est symétrique, seul le côté de départ en dépend.
