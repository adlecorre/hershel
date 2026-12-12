# Cup — transvaser entre des récipients

3 énigmes (14, 15, 141). Plugin : `web/src/mechanics/cup/`. Tests : `model.test.ts` (les 3
énigmes ; plus courte solution comparée au texte du jeu), `e2e/cup.spec.ts` (14 au clic).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 58 | `[sprite, x, y, animation, capacité ×10, but ×10]` | un récipient ; (x, y) = bas-centre, décalage de 17 px | établie : capacités et buts = énoncés (14 : 8/5/3 L, but 4/4/0) |
| 191 | `[r, g, b]` | couleur du liquide | **hypothèse** forte : 15 (lait) = blanc, 141 (eau) = bleu |
| 102, 103 | `[]` | ? (102 : 14 et 141 ; 103 : 15) | inconnu, ignoré |
| 28 | `[n]` | ? (3, 3, 1) | inconnu, ignoré |

- **Départ** : le premier récipient est plein, les autres vides. Ce n'est pas dans les
  paramètres. Les trois énoncés le disent.
- **Règle** : on verse jusqu'à vider la source ou remplir la cible (rien n'est gradué).
- **Validation des deux points** : le plus court chemin trouvé par le solveur fait 7, 9 et
  15 opérations, exactement les nombres donnés par les textes de réussite.
- **Animation** : `animation` = index de la séquence de `cup_gfx` (0 = séquence vide, puis
  3, 5, 7, 8, 10). Le 141 (16/9/7 L) réutilise les verres 10/7/3 : purement visuel.
  Hypothèse confirmée sur les 9 verres (forme cohérente avec la capacité).
- Un défaut de couleur (14, jus, sans opcode 191) : orange, **choix du portage**.

## Sprites et fond
- `ani/cup_gfx` est **propre aux langues** : l'image porte les consignes (`touch` :
  « Touchez un récipient pour le soulever », `float` : « … pour le remplir »). Le découpage
  `.spr` est identique dans les 5 langues : le pipeline le vérifie et refuse sinon.
- `bg/cup_bg` (mesures sur l'image) : compteur dans le cadre noir (344, 48)–(410, 87) ;
  bande de consigne (182, 432)–(587, 471) ; « ℓ » à x = 194, 384, 554 (y 394–423). Le
  deuxième est 10 px plus près de son verre que les autres : le portage place chaque
  quantité d'après ces positions mesurées, pas d'après un écart fixe.
- **Bande jaune retirée** (choix du portage, à la demande de l'utilisateur) : le pipeline
  dérive `bg/cup_bg.counter.png` (`counter.py`), où la bande est recouverte par le bois
  du comptoir lui-même : chaque ligne reprend le bois 44 px plus bas, teinte corrigée
  d'après le bois voisin à la même hauteur. Rien n'est dessiné.
- Consigne : posée sur le bois nu, à sa taille, centrée dans la planche du bas (de
  l'arête du comptoir, y = 431, au bas de la scène) sur sa partie dessinée (lignes 3 à 55
  de son image).
- Quantités : « contenu/capacité » (ex. 3/5) devant le « ℓ » du fond, la capacité en plus
  petit. Le jeu n'affiche que le contenu (choix du portage).

## Choix du portage
- Toucher un verre le soulève, toucher un autre verse, retoucher le même le repose
  (Échap aussi). Soulever et reposer ne compte pas comme une opération.
- **Versement animé** (12/12/2026, demande de l'utilisateur) : le verre glisse au-dessus
  de la cible (0,26 s), s'incline de 55° autour de son coin côté cible et verse, avec un
  filet de liquide du bec au fond de la cible pendant que les niveaux changent (0,56 s),
  puis revient en se redressant autour du même pivot (0,3 s). Pendant ce temps, les touchers sont ignorés. D'après les noms
  des fonctions du jeu `oCupObject::MoveToTarget`, `DoFill`, `MoveBack` (**hypothèse** :
  leur code n'est pas lu, ni l'angle ni les durées). Le liquide monte et descend en
  0,5 s. Tout est coupé avec `prefers-reduced-motion`.
- Le but atteint valide tout seul. Comme dans le jeu, le bouton remet tout à zéro
  (« Recommencer »), grisé tant qu'aucun coup n'est joué (`SetRetryButtonEnable`,
  `qCupObject::Do`). Un « annuler le dernier coup » avait été ajouté, puis retiré à la
  demande de l'utilisateur : la mécanique n'a plus d'`undo`. `oCupObject::MoveBack`
  existe mais n'est appelé par aucun code repéré.
- Mode débug : la plus courte solution est rejouée dans l'historique (compteur juste).

## Pas de bouton « Valider »

L'énigme se valide toute seule dès qu'elle est résolue (`ctx.submit`) : la mécanique déclare `autoSubmit: true` et l'écran masque « Valider », qui ne servirait qu'à se tromper (demandé le 13/12/2026). En mode débug, « Remplir la bonne réponse » valide aussitôt.
