# Format .spr (sprites Level-5)

Décodeur : `pipeline/common/spr.py`. Le pipeline exporte le découpage des planches utiles
dans `puzzles.json` (`sprites` : images et animations, schéma commun). Chaque `.spr` accompagne une planche PNG
de même nom.

| Champ | Taille | Sens | Certitude |
|---|---|---|---|
| nombre d'images | u32 | — | établie |
| images | 8 octets chacune | u16 x, y, largeur, hauteur : rectangle dans la planche | établie : les 1 135 `.spr` de l'APK se lisent, toutes les images tiennent dans leur planche |
| (inconnu) | 30 octets | toujours nuls | inconnu |
| nombre d'animations | u32 | — | **hypothèse** forte |
| noms | 30 octets chacun | ASCII terminé par `\0` (« Create an Animation », « gfx », « 1 »…) | **hypothèse** forte |
| animations | variable | pour chaque animation : u32 n, puis 3 tableaux de n u32 : étape suivante, durée (souvent 60), indice d'image | **hypothèse** forte : sur les 1 135 `.spr`, tous les indices existent ; `q23_gear` « 1 » à « 4 » -> images 0 à 3 ; `slidepuzzle` « car » -> la voiture rouge ; `touch_icon` : étapes suivantes 1, 2, 3, 3 (avance puis reste sur la dernière) |
| suite | variable | 4 octets nuls pour 1 005 fichiers, plus pour les autres | inconnu |

## Exemples
- Boutons de QCM (`q30_button`, `freebutton_m`…) : 1 image = toute la planche.
- `q23_gear` : 4 images de 255×240 en grille 2×2, animations « 1 » à « 4 » (une vue chacune).
- `touch_icon` : 4 images, dont une animation qui enchaîne 1, 2, 3 puis 0.

## Sprites affichés par le moteur, hors paramètres
| Sprite | Énigme | Statut |
|---|---|---|
| `q23_gear` | 23 (Free Button) | cité en dur dans le moteur. Affiché comme widget « frame-cycler » (vue suivante au clic) ; position choisie à l'œil (45, 0), **hypothèse** |
| `point_trace`, `retry_trace` | Trace Button | cités dans le moteur ; voir `trace-button.md` |
| `q71_hand`, `q128_maru` | 71, 128 | **absents du moteur HD** : restes de la version DS, non affichés |
| `q11_answer`, `q86_pal`, `q127_hand` | 11, 86, 127 | cités dans le moteur ; à traiter avec leurs mécaniques |
