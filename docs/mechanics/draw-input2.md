# Draw Input2 — « Inscrire la réponse »

65 énigmes. Dans le jeu, le joueur écrit sa réponse à la main ; ici, il la tape au clavier.
Plugin : `web/src/mechanics/draw-input/`. Tests : `model.test.ts` (énigmes 2, 33, 60, 105),
`e2e/draw-input.spec.ts` (parcours complet de l'énigme 2).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 168 | `[mode, nbChamps]` | mode 0 = chiffres, 1 = lettres | **hypothèse** forte : seule l'énigme 33 (réponse « m ») a le mode 1 ; `nbChamps` = nombre de 250/251 dans les 65 énigmes |
| 250 | `[index, x, y, longueur]` | un champ de saisie | `index` et `longueur` : **hypothèse** forte (longueur ≥ taille de la réponse partout). `x < 0` (valeurs -1 à -4) : préréglage de disposition, sens inconnu. `x, y ≥ 0` : position dans la scène 768×568 (seule l'énigme 105, deux champs) |
| 251 | `[index, réponse]` | réponse attendue du champ `index` | établie (cohérente avec le 3e indice et le texte de réussite) |
| 28, 31, 66, 102, 103, 246 | — | communs à d'autres mécaniques, non interprétés ici | inconnu |

## Règles de validation (choix du portage)
- Espaces ignorés, casse ignorée, chiffres pleine chasse acceptés (normalisation NFKC).
- En mode chiffres, les zéros initiaux sont ignorés (« 059 » = « 59 »).
- Tous les champs doivent être justes.

## À faire
- Placer les champs aux positions données quand `x ≥ 0` (énigme 105).
- Sens des valeurs négatives de `x` (-1 à -4).
- Éventuellement : zone de dessin avec reconnaissance d'écriture.
