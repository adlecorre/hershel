# Draw Input2 — « Inscrire la réponse »

65 énigmes. Dans le jeu, le joueur écrit sa réponse à la main ; ici, il la tape au clavier.
Plugin : `web/src/mechanics/draw-input/`. Tests : `model.test.ts` (énigmes 2, 33, 60, 105),
`e2e/draw-input.spec.ts` (parcours complet de l'énigme 2).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 168 | `[mode, nbChamps]` | mode 0 = chiffres, 1 = lettres | **hypothèse** forte : seule l'énigme 33 (réponse « m ») a le mode 1 ; `nbChamps` = nombre de 250/251 dans les 65 énigmes |
| 250 | `[index, x, y, longueur]` | un champ de saisie (cadre de réponse) | `index` et `longueur` : **hypothèse** forte (longueur ≥ taille de la réponse partout). `x < 0` : position prédéfinie, **établie** (table du code natif, ci-dessous). `x, y ≥ 0` : position dans la scène 768×568, cadre remonté de 16 px (seule l'énigme 105, deux champs) |
| 251 | `[index, réponse]` | réponse attendue du champ `index` | établie (cohérente avec le 3e indice et le texte de réussite) |
| 28, 31, 66, 102, 103, 246 | — | communs à d'autres mécaniques, non interprétés ici | inconnu |

## Règles de validation (choix du portage)
- Espaces ignorés, casse ignorée, chiffres pleine chasse acceptés (normalisation NFKC).
- En mode chiffres, les zéros initiaux sont ignorés (« 059 » = « 59 »).
- Tous les champs doivent être justes.

## Cadre de réponse (11/12/2026)
Le jeu pose le cadre `ani/nazo_input_frame` **sur le plateau** (pas de bandeau dessous).
`qDrawInput2Object::SetAnswerBox(index, x, y, longueur)` (libll1.so) :
- variante du cadre : animations « 1 », « 2 », « 3 », « 4 », « 6 », « 8 » (cases) ; le site
  prend la plus petite qui suffit. Largeurs 120 à 344 px, hauteur 74 ; zone blanche de
  x = 36 à largeur − 50, y = 14 à 57, cases de 32 px (mesuré sur la planche) ;
- `x < 0` : table à `0xf8934`, 12 octets par entrée `(x, y, ancrage)`, indice `-x - 1` :

| x | position | ancrage |
|---|---|---|
| -1 | (80, 50) | bord gauche (en haut à gauche) |
| -2 | (688, 50) | bord droit (en haut à droite) |
| -3 | (80, 378) | bord gauche (en bas à gauche) |
| -4 | (688, 378) | bord droit (en bas à droite) |
| -5 | (384, 240) | centre |

- `x ≥ 0` : `y - 16`, ancré à gauche. Vérifié à l'œil : les deux cadres de l'énigme 105
  tombent sous les têtes des enfants.

Sur le site : un caractère centré par case ; un champ invisible par-dessus reçoit la frappe
(clavier virtuel au toucher). Taper sans avoir cliqué envoie la frappe au premier champ.

## À faire
- Éventuellement : zone de dessin avec reconnaissance d'écriture.

## Bouton Annuler
Absent (`resettable: false`, 11/12/2026) : la réponse se corrige au clavier, le bouton ne
servirait à rien.
