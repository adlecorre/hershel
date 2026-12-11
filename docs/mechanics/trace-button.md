# Trace Button — « Entourer la réponse »

15 énigmes. Plugin : `web/src/mechanics/trace-button/`. Tests : `model.test.ts`
(règle de sélection, les 15 énigmes, et 4, 24, 56 en détail), `e2e/free-and-trace.spec.ts`
(énigme 4, tracé à la souris).

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 212 | `[x, y, rayon, "true"/"false"]` | cible : centre, rayon, juste ou non | centre et `"true"` : établis (une seule cible juste par énigme ; cercles posés pile sur les objets avec le décalage de 17 px). Rayon (10 à 40) : **hypothèse** (taille de la zone acceptée) |
| 66 | `[r, g, b]` | couleur du trait | **hypothèse** forte (rouge partout, orangé pour 57 et 115) |

## Règle de sélection (choix du portage)
La règle exacte du jeu est inconnue. Le portage retient :
1. les cibles dont le centre est **à l'intérieur** du tracé (refermé entre son dernier et
   son premier point) ;
2. à défaut, celles dont le cercle contient le **centre du tracé** (petit cercle dessiné
   sur l'objet) ;
3. s'il en reste plusieurs, la plus proche du centre du tracé.

Rien d'entouré, ou un tracé de moins de 12 px : ce n'est pas une réponse (aucune erreur
comptée). Un nouveau tracé remplace le précédent.

## Retour visuel (assets génériques du jeu)
- `ani/point_trace.png` : main qui pointe. Affichée dès la fin du tracé, le bout du doigt
  (pixel 3, 52 du sprite) sur le centre de la cible retenue. Elle confirme la sélection
  sans révéler si elle est juste.
- `ani/retry_trace.png` (traduit) : « Redessinez votre cercle. », affiché quand le tracé
  n'entoure rien. Usage dans le jeu supposé d'après le texte.
- Ajoutés aux fichiers des énigmes Trace Button par l'adaptateur (`ENGINE_FILES`).

## Rendu
SVG par-dessus le fond, dans le repère 768×568 (`viewBox`) : net à toute taille d'écran,
sans dépendance. `touch-action: none` pour dessiner au doigt sans faire défiler la page.

## Données corrigées : énigme 163 « Le villageois »
Les deux cibles des paramètres tombent à côté des villages du fond HD : environ 90 px trop
à gauche et 23 px trop bas (mesuré sur les centres des villages). Les 14 autres énigmes
sont justes (planche de contrôle : cibles tracées sur chaque fond). Le pipeline décale ces
deux cibles (`POSITION_FIXES` dans l'adaptateur). Cause supposée : un reste de la mise en
page DS. Signalé par un test dans le navigateur.

## Bouton Annuler
Absent (`resettable: false`, 11/12/2026) : une nouvelle réponse remplace la précédente
(ou se corrige au clavier), le bouton ne servirait à rien.
