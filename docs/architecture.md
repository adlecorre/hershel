# Architecture et feuille de route

Projet personnel et pédagogique : rendre jouables dans le navigateur les énigmes de
*Professeur Layton et l'Étrange Village HD* (APK Android), sans l'histoire ni l'exploration.
D'autres épisodes seront ajoutés plus tard.

Priorités : **le visuel** (fidèle, net, animé proprement) et **la performance**
(chargement rapide, 60 fps, mémoire maîtrisée).

Analyse des données de l'APK : [`RAPPORT_analyse_apk.md`](../RAPPORT_analyse_apk.md).

## Décisions

| Sujet | Décision |
|---|---|
| UI | **Preact** (DOM/CSS) pour le carnet, les écrans, les textes et les boutons |
| Plateau de jeu | DOM/SVG tant que ça suffit (boutons, tracé à main levée). **PixiJS** réservé aux mécaniques avec beaucoup d'objets animés ou glissés, chargé à la demande |
| Saisie des réponses | Clavier pour l'instant ; zone de dessin envisagée plus tard |
| Langues | Le pipeline extrait les 5 langues (fr, en, de, es, it) ; interface d'abord en français, sélecteur à l'étape 1 |
| Indices | Gratuits ; pièces-indices éventuellement plus tard |
| Images | AVIF qualité 60 + WebP qualité 85 en secours (`<picture>`), sprites en WebP sans perte. Choisi après comparaison visuelle ; voir ci-dessous |
| Routage | Par hash (`#/puzzle/12`) : déploiement statique sans configuration serveur |
| Déploiement | Site statique sur GitHub Pages, branche orpheline `gh-pages` poussée depuis le poste (`scripts/deploy-pages.ps1`) : la CI n'a pas l'APK |

### Pourquoi Preact
- Même modèle que React (composants, JSX, hooks) : ce qu'on apprend reste valable avec React.
- Environ 4 ko compressés au lieu d'environ 45 ko pour React : premier affichage plus rapide, meilleur score Lighthouse.
- Suffisant pour notre UI (listes, écrans, formulaires). Le rendu intensif passe par PixiJS, pas par le framework.

### Pourquoi AVIF + WebP
- Les PNG d'origine sont sans perte et lourds (77 Mo, ~160 ko par fond).
- Mesures sur 6 fonds : PNG 1 387 ko ; WebP q85 187 ko ; AVIF q60 125 ko.
  À l'œil (zoom ×3), AVIF q60 est indiscernable de l'original ; AVIF q45 lisse les textures.
- `<picture>` laisse le navigateur prendre l'AVIF s'il le gère, sinon le WebP (~97 % des navigateurs).
- Sprites en WebP sans perte : ils seront découpés en atlas, la perte créerait des bavures sur la transparence.
- Résultat : 77 Mo -> 8 Mo (AVIF) ; énigme 2, fond + solution : 376 ko -> 41 ko.
  Conversion faite une fois dans le pipeline (~2 min), puis en cache (~2 s).

## Arborescence

```
pipeline/                    # Python : APK -> données normalisées + assets optimisés
├─ common/gds.py             # décodeur GDS
├─ games/curious_village/    # adaptateur propre à ce jeu
└─ build.py                  # point d'entrée unique, idempotent, avec cache
schema/puzzle.schema.json    # schéma commun : validé par le pipeline, types TS générés
generated/                   # SORTIE du pipeline, ignorée par git
└─ curious-village/{puzzles.json, text.<lang>.json, assets/...}
web/                         # Vite + TypeScript + Preact
├─ src/core/                 # schéma, chargement, progression, i18n
├─ src/mechanics/            # un module par mécanique (registre)
├─ src/ui/                   # carnet, écran d'énigme, indices, résultat
└─ src/debug/                # outils de rétro-ingénierie
docs/mechanics/              # une fiche par mécanique : opcodes décodés + niveau de certitude
```

## Principes
- **Schéma commun à tous les jeux** :
  `Puzzle { id, mechanic, params, assets }` dans `puzzles.json`, textes par langue dans
  `text/<lang>.json` (`schema/puzzle.schema.json`, types TS générés par `npm run gen:types`).
  Chaque jeu a son adaptateur dans le pipeline ; le front ne connaît que ce schéma.
- **Mécaniques en plugins** : interface `mount`, `reset`, `getState`, `validate`, `destroy`,
  et `solve` (mode débug : affiche la bonne réponse sans valider), registre indexé par nom. Une mécanique absente affiche « bientôt jouable » sans planter.
- La **réponse attendue** est extraite par le pipeline et vérifiée dans la mécanique :
  la donnée reste brute, l'interprétation se fait dans le code typé.
- Le pipeline lit l'APK sur place (zip) ; chemin passé en argument ou via `LAYTON_APK`.

## Visuel et performance
- Scène logique 768×568, mise à l'échelle sans flou (`devicePixelRatio`, filtrage adapté).
- Assets PNG -> WebP/AVIF, atlas de sprites depuis les `.spr`, chargement par énigme,
  préchargement de la suivante. Poids mesurés avant/après.
- Objectifs : 60 fps, premier affichage d'une énigme < 1 s, Lighthouse ≥ 90.
- Audio : CRI ADX2 -> Opus (vgmstream), interrupteur général mémorisé.
- Ambiance : papier, sépia, cadres. Police du jeu dans `data/font/font.dat` (format à décoder).

## Outils de rétro-ingénierie
Mode débug (`?debug`, retenu dans `localStorage`, `?debug=0` pour le couper) : sous chaque
énigme, la mécanique, « Remplir la bonne réponse » et les paramètres bruts. Le bouton remplit
la réponse comme le ferait le joueur ; la validation reste le vrai chemin. Un test unitaire
(`mechanics/solve.test.ts`) et un test e2e (`e2e/debug.spec.ts`) vérifient que chaque
énigme jouable accepte la réponse ainsi remplie ; toute nouvelle mécanique doit fournir `solve`.

À venir : paramètres GDS en superposition sur le fond (chaque coordonnée tracée avec son
opcode), textes dont le 3e indice, filtre par mécanique.
Chaque découverte est notée dans `docs/mechanics/<mécanique>.md` avec son niveau de certitude.

## Feuille de route
Ordre revu pour avoir tôt une énigme jouable dans le navigateur.

- **Étape 0** : mise en place
  - 0.1 dépôt et outillage — fait
  - 0.2 décodeur GDS dans `pipeline/common` + tests — fait
  - 0.3 schéma commun + adaptateur `curious_village` — fait
  - 0.4 noyau web (chargement, registre, repli « bientôt jouable »), écran d'énigme simple
    et **Draw Input2** : première énigme jouable — fait
  - 0.5 conversion des assets WebP/AVIF + mesures — fait
  - 0.6 mode débug : bonne réponse en un clic, paramètres bruts — fait ; superposition à venir
- **Étape 1** : carnet d'énigmes, progression `localStorage` (énigmes résolues, indices ouverts,
  **picarats** : valeur initiale puis baisse à chaque échec, comme dans le jeu ; données dans
  `script/pcarot/pscript.gds`, opcode 195 `[énigme, initial, après 1 échec, après 2 échecs]`),
  sélecteur de langue, finitions de l'écran d'énigme.
- **Étape 2** : Free Button (20), Trace Button (15) — fait : 100 / 163 énigmes jouables.
- **Étape 3** : Cut Puzzle (13), Slide Puzzle 1/2 (13), Tile (9), Queen (5), Match (5) —
  fait : 163 / 163.
- **Plus tard** : décodage complet du `.spr`, audio, police, autres épisodes, déploiement.
- **Reste à faire (plus tard)** : voix françaises du jugement. L'APK HD n'a qu'une banque
  de voix européenne, en anglais (`docs/audio.md`) : chercher une source française
  (autre version du jeu) avant de pouvoir les proposer.
- **Reste à faire (plus tard, demandé le 10/12/2026)** : animation au lancement d'une
  énigme ; trait noir sur le bouton « Jouer » de l'accueil.
- **Reste à faire (plus tard, demandé le 10/12/2026)** : une réplique au début de la
  séquence de jugement (la délibération). Le code HD n'appelle jamais `LoadStartSPSound`
  (`docs/judgement.md`), mais les voix existent (SP_003 à SP_008, `docs/audio.md`) : les
  jouer au lancement, au rythme du site.
- **Reste à faire (plus tard, demandé le 11/12/2026)** :
  - énigme 27 : le couteau paraît trop grand ;
  - bouton « énigme au hasard » ;
  - Dames : mieux présenter (dans le jeu, les dames attendent à droite du plateau) ;
  - Traversée : sur l'écran de fin, le radeau est encore plein (scène pas terminée,
    sans doute différent du jeu) ;
  - QCM : le contour de sélection est imprécis ; contourner le bouton lui-même ;
  - liste : retrouver la position de défilement en revenant d'une énigme.
  - allumettes, sur téléphone : glisser une allumette vers le haut fait défiler la page au
    lieu de la déplacer.

Pour chaque mécanique : décoder les opcodes (page de debug), rédiger la fiche, coder le
plugin, écrire des tests sur au moins 3 énigmes réelles (bonne réponse acceptée, mauvaise refusée).

## Pistes ouvertes (hypothèses)
- Les 11 énigmes sans image par nom (15–20, 28, 29, 141–143) référencent sans doute leur fond
  via l'opcode 11 (ex. `[11, ['?/q23_bg.bgx', 3]]`).
- Trace Button `212 = [x, y, rayon, correct]` ; Free Button `93 = [x, y, sprite, correct?, ?]` ;
  Draw Input2 `251 = [index, réponse]`.
- Droits : les données extraites du jeu ne sont jamais commitées sur `main`. Le site publié
  (branche `gh-pages`) les contient : choix assumé par le propriétaire du projet, pour une
  publication personnelle et temporaire, malgré le risque de retrait (DMCA).
