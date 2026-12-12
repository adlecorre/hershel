# Place Target — toucher l'endroit exact

1 énigme (27 « Gare au monstre ! »). Plugin : `web/src/mechanics/place-target/`. Tests :
`model.test.ts`, `e2e/place-target.spec.ts`.

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 94 | `[x, y, sprite.spr, rayon, son]` | point à toucher (décalage de 17 px), tolérance en px, son joué au toucher | point établi : il tombe sur la lune, l'œil du monstre de l'image de solution ; rayon 20 : **hypothèse** forte ; son : établi (dernier paramètre de `qPlaceTargetObject::SetTarget`, passé à `PlaySound`), 0 ici, donc aucun bruitage |
| 28, 31 | — | communs | inconnu |

## Sprite
`ani/q27_obj` (160×160) : l'épée, dans le même angle que sur l'image de solution. Elle
n'occupe que (70, 12)–(146, 88) ; sa pointe (71, 86) est posée sur le point touché
(choix du portage, mesuré sur l'image).

## Choix du portage
- Toucher plante l'épée ; toucher ailleurs la déplace ; « Valider » juge.
- Clavier : la zone est focalisable, les flèches déplacent l'épée (8 px, Maj : 1 px),
  en partant du centre de la scène.

## Bouton Annuler
Absent (`resettable: false`, 11/12/2026) : une nouvelle réponse remplace la précédente
(ou se corrige au clavier), le bouton ne servirait à rien.
