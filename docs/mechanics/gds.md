# Format GDS (scripts Level-5)

Décodeur : `pipeline/common/gds.py`.

| Type (u16) | Contenu | Sens | Certitude |
|---|---|---|---|
| 0 | u16 | opcode d'une nouvelle commande | établie |
| 1 | i32 | argument entier | établie |
| 2 | f32 | argument flottant | établie |
| 3 | u16 longueur + octets | chaîne UTF-8 terminée par `\0` | établie |
| 6, 7 | u32 | cible de saut dans les scripts d'événements | **hypothèse** |
| 8, 9, 11 | — | marqueurs de contrôle (bloc conditionnel ?) | **hypothèse** |
| 12 | — | fin du script | établie |

Le u32 d'en-tête vaut toujours la taille du fichier moins 4 (vérifié sur les 1 062 fichiers).

## Justification des hypothèses (types 6 à 11)
- Ils n'apparaissent que dans `script/event/` (scripts d'histoire), jamais dans les
  paramètres d'énigmes.
- Une recherche systématique des tailles possibles (0 ou 4 octets pour les types 4 à 11)
  donne une seule combinaison qui lit les 1 062 fichiers de bout en bout en finissant
  exactement sur le type 12 : 6 et 7 sur 4 octets, 8, 9 et 11 vides.
- Le sens « saut » vient de valeurs de type 6/7 qui ressemblent à des positions dans le
  fichier (ex. `0x167` dans `e1.gds`). Non vérifié.
