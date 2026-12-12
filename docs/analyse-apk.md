# Layton et l'Étrange Village HD (Android v1.0.8) : analyse de l'APK

## Verdict
Les données des énigmes sont **lisibles et non chiffrées**. Elles se récupèrent intégralement : textes, catégories, solutions, positions des éléments et images. Seule la **logique de jeu** (les mécaniques) est dans le binaire natif `libll1.so`, un moteur maison de Level-5 (pas Unity). Elle est à **réimplémenter**, mais les paramètres de chaque énigme sont déjà décrits en données.

## Organisation des données (dans l'APK, dossier `assets/`)
| Dossier | Contenu | Format |
|---|---|---|
| `data-<langue>/qtext/` | Pour chaque énigme : `t_N` titre, `q_N` énoncé, `c_N` bonne réponse, `f_N` échec, `h_N_1..3` indices | TXT UTF-8 |
| `data-<langue>/script/qinfo/qscript.gds` | Catégorie et lieu de chaque énigme | GDS |
| `data-<langue>/script/puzzletitle/qtitle.gds` | Liste des 163 titres | GDS |
| `data/script/qscript/qN_param.gds` (surchargé par `data-EU/…`) | Type de mécanique + paramètres (positions, solution…) | GDS |
| `data/bg`, `data-EU/bg`, `data-<langue>/bg` | Fonds d'énigmes `qN_bg.png`, `qNa_bg.png`… (768×568) | PNG |
| `data/ani`, `data-<langue>/ani` | Éléments animés : image PNG + découpage `.spr` | PNG + SPR |
| `data/sound/*.acb/.awb` | Musiques et bruitages | CRI ADX2 (à convertir avec vgmstream) |
| `data/font/` | Police du jeu | à examiner |

Codes de mise en forme dans les textes : `#r…#x` = texte en rouge, `@w` = pause.

**GDS** : u32 taille, puis une suite de valeurs typées (u16 type). Type 0 = nouvelle commande (u16 opcode), 1 = int32, 2 = float32, 3 = chaîne (u16 longueur), 0xC = fin (types 6 à 11 : voir `docs/mechanics/gds.md`). Décodeur : `pipeline/common/gds.py`.

## Inventaire : 163 énigmes, 20 mécaniques
| Mécanique (moteur) | Énigmes | Catégorie affichée | Difficulté web estimée |
|---|---:|---|---|
| Draw Input2 | 65 | Inscrire la réponse | Faible : champ de saisie (le jeu reconnaît l'écriture manuscrite) ; réponse dans l'opcode 251 |
| Free Button | 20 | QCM | Faible : boutons cliquables (opcode 93) |
| Trace Button | 15 | Entourer la réponse | Faible à moyenne : zones à entourer (opcode 212) |
| Cut Puzzle | 13 | Tracé de traits, Pêle-Mêle, Itinéraire | Moyenne à élevée : tracer des segments entre des points |
| Slide Puzzle / Slide Puzzle 2 | 13 | Déplacements | Moyenne : pièces sur grille avec collisions |
| Tile | 9 | Placer les éléments | Moyenne : glisser-déposer sur cases |
| Match | 5 | Allumettes | Moyenne : déplacer/tourner, comparer à une forme cible |
| Queen | 5 | Échecs | Faible : placer des pièces, vérifier les contraintes |
| On Off | 3 | Labyrinthe, QCM | Faible |
| Cup | 3 | Récipients | Moyenne : transvasements |
| Drag Puzzle | 3 | Recherche | Moyenne |
| Scale | 2 | Poids et balance | Moyenne |
| Trace | 2 | Chercher la figure | Moyenne |
| River Cross / River Cross 2 | 2 | Rivière | Moyenne : machine à états |
| Connect, Coin, Place Target | 3 | divers | Moyenne |

→ Avec les **4 premières mécaniques, 113 énigmes sur 163 (≈ 70 %) sont jouables**.

## Ce qui reste à faire
1. **Rétro-ingénierie des opcodes** de chaque mécanique : signification des paramètres de `qN_param.gds`, et donc des règles de validation. On s'appuie sur les valeurs, les images et la solution donnée par le 3e indice.
2. **Format `.spr`** : découpage et animation des sprites (en-tête lisible, noms d'animations en clair).
3. **Audio** : convertir les `.acb/.awb` avec vgmstream, puis en Opus.
4. **11 énigmes sans image associée** par nom : leurs fonds sont référencés autrement, à retrouver dans leurs paramètres.
5. 1 énigme a un indice manquant : à vérifier.

## Fichiers produits
- `pipeline/common/gds.py` : décodeur GDS (remplace `outils/gds.py`).
- `pipeline/build.py` : export des énigmes vers `generated/` (remplace `outils/export_puzzles.py`).
- `generated/curious-village/` : les 163 énigmes dans les 5 langues, au schéma commun.
