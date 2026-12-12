# Hershel — les énigmes du professeur

Les 163 énigmes de *Professeur Layton et l'Étrange Village HD*, jouables dans le navigateur,
sur ordinateur comme sur téléphone. Les données sont extraites de votre propre copie du jeu
(l'APK Android) : ce dépôt ne contient que du code.

![Accueil : le théâtre, le carnet de progression et les boutons Jouer et Crédits](docs/screenshots/accueil.webp)

> Projet de fan, personnel et pédagogique, sans lien avec LEVEL-5. Aucune donnée du jeu
> (textes, images, sons, musiques) n'est dans ce dépôt. Voir [Licence](#licence-et-mentions-légales).

## Ce que fait le site

- **Toutes les énigmes jouables** : 163 sur 163, réparties en 19 types
  d'énigmes du jeu (QCM,
  réponse à écrire, allumettes, taquin, balance, récipients, traversée de la rivière…).
  Chaque façon de jouer est un plugin chargé à la demande.
- **Comme dans le jeu** : écran d'ouverture avec la valeur en picarats, énoncé qui s'écrit,
  indices à débloquer, notes à main levée sur le plateau, séquence de jugement de Layton
  ou de Luke, bruitages, voix et musiques d'origine.
- **Picarats** : la valeur d'une énigme baisse à chaque échec (deux fois au plus), et une
  énigme ne rapporte qu'une fois. Le carnet de l'accueil reprend le tableau du jeu : énigmes
  résolues et tentées, score, temps de jeu.
- **Sans compte ni serveur** : la progression reste dans le navigateur (`localStorage`).
- **Pensé pour l'accessibilité** : boutons et choix nommés pour les lecteurs d'écran, écrans
  d'ouverture et de jugement passables au clavier, et le réglage « réduire les animations »
  du système respecté partout.

| Liste des énigmes | Ouverture d'une énigme |
| --- | --- |
| ![Liste des énigmes en vignettes, avec filtres par façon de jouer](docs/screenshots/liste.webp) | ![Écran d'ouverture : numéro 007, titre, 50 picarats](docs/screenshots/ouverture.webp) |
| **En jeu** | **Réussite** |
| ![Énigme 006, la balance : énoncé, plateau et commandes](docs/screenshots/enigme.webp) | ![Écran de fin : CORRECT, l'image de la solution et les picarats gagnés](docs/screenshots/reussite.webp) |

<p align="center">
  <img src="docs/screenshots/mobile-enigme.webp" width="260" alt="Sur téléphone : l'énigme 023, les récipients">
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-accueil.webp" width="260" alt="Sur téléphone : l'accueil">
</p>

## Démarrer

### Prérequis

- Python ≥ 3.12
- Node.js ≥ 22
- Une copie de *Layton: Curious Village in HD* pour Android (fichier `.apk`, v1.0.8 testée)

### Installation (PowerShell)

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -e ".[dev]"
cd web; npm install
```

### Extraire les données du jeu

```powershell
.venv\Scripts\python pipeline\build.py --apk C:\chemin\vers\le-jeu.apk
```

Sans `--apk`, le pipeline utilise la variable `LAYTON_APK`, sinon le premier `.apk` à la
racine du dépôt (ignoré par git). L'APK n'est que lu : jamais modifié ni copié.

Sortie : `generated/curious-village/` (`puzzles.json`, `text/<langue>.json`, `assets/`),
ignoré par git. Le premier build convertit les images (environ 2 min) ; les suivants
réutilisent le cache. `--only 2,39` limite le build à quelques énigmes.

### Lancer le site

```powershell
cd web; npm run dev
```

Puis ouvrir http://localhost:5173/. Pour jouer depuis un téléphone sur le même réseau :
`npm run dev -- --host`, puis l'adresse « Network » affichée.

Mode débug : `http://localhost:5173/?debug` (retenu ensuite par le navigateur, `?debug=0`
pour le couper). Sous chaque énigme : sa mécanique, un bouton « Remplir la bonne réponse »
et ses paramètres bruts.

## Comment ça marche

```
APK (lecture seule)
  │  pipeline/ (Python)
  │   ├─ lit les archives du jeu, décode les scripts d'énigmes (opcodes GDS)
  │   ├─ textes des 5 langues, codes de couleur et de pause interprétés
  │   ├─ images -> AVIF + WebP, sprites -> WebP sans perte + découpage
  │   └─ sons -> Opus (WebM)
  ▼
generated/<jeu>/puzzles.json   ← validé par schema/puzzle.schema.json
  │
  │  web/ (Preact + Vite + TypeScript)
  │   ├─ ne connaît que le schéma commun `Puzzle`, jamais la structure du jeu
  │   ├─ une mécanique = un plugin dans web/src/mechanics/, chargé à la demande
  │   └─ une mécanique absente affiche un message, l'appli ne plante pas
  ▼
le navigateur
```

Les décisions et leur pourquoi sont dans [docs/architecture.md](docs/architecture.md).
Chaque mécanique a sa fiche dans [docs/mechanics/](docs/mechanics/), avec ce qui a été lu
dans le code du jeu et ce qui reste une hypothèse. L'analyse de l'APK :
[docs/analyse-apk.md](docs/analyse-apk.md).

## Performances

### Méthode

Mesures du 12/12/2026 sur le build de production (`vite preview`, réponses compressées en
gzip comme sur GitHub Pages), avec Chromium piloté par Playwright, sans GPU, fenêtre de
1280 × 800. Le profil lent reprend celui de Lighthouse mobile : réseau « Slow 4G »
(1,6 Mbit/s, 150 ms de latence) et processeur ralenti 4 fois. Les chiffres sont à refaire
après tout changement qui touche au chargement.

### Ce que pèse le code

| | Brut | gzip |
| --- | ---: | ---: |
| JavaScript principal (Preact, écrans, sons, progression) | 92,6 ko | 35,1 ko |
| 17 plugins de mécanique, chargés seulement si une énigme les utilise | 1,3 à 8,0 ko chacun | 0,8 à 3,7 ko |
| CSS (un seul fichier) | 59,3 ko | 13,5 ko |
| **Total JavaScript, toutes mécaniques confondues** | **162,7 ko** | **68,9 ko** |

Polices : Alegreya et Limelight sont découpées par alphabet (`unicode-range`) ; le navigateur
ne télécharge que le latin, environ 100 ko au premier chargement.

### Ce que pèsent les données

L'APK fait 559 Mo. Le pipeline en tire 32,5 Mo, en 1 591 fichiers :

| Type | Taille | Fichiers | Choix |
| --- | ---: | ---: | --- |
| Images WebP | 17,0 Mo | 776 | secours pour les navigateurs sans AVIF (q85), et sprites sans perte |
| Images AVIF | 10,3 Mo | 674 | fonds et illustrations (q60, indiscernable à l'œil) |
| Sons et musiques Opus (WebM) | 3,5 Mo | 65 | décodés par Web Audio |
| Textes et descriptions (JSON) | 1,6 Mo | 7 | `puzzles.json` 206 ko, ~230 ko par langue |

Exemple : 6 fonds pèsent 1 387 ko en PNG, 187 ko en WebP et 125 ko en AVIF. L'élément
`<picture>` laisse le navigateur prendre l'AVIF s'il sait le lire. Le détail de cette
comparaison est dans [docs/architecture.md](docs/architecture.md#pourquoi-avif--webp).

### Ce que télécharge le visiteur

| Étape | Transféré | Requêtes |
| --- | ---: | ---: |
| Accueil, premier chargement (code, polices, décor, catalogue) | 674 ko | 20 |
| Liste des énigmes (vignettes visibles seulement, `loading="lazy"`) | 336 ko | 57 |
| Une première énigme (fond, sprites, plugin, musique, jugement) | 454 ko | 33 |
| L'énigme suivante (son fond était déjà préchargé) | 376 ko | 30 |

Rien n'est chargé d'avance « au cas où » : chaque énigme apporte ses images et son plugin.
Pendant qu'on joue, le site précharge l'image de la solution, celle de l'échec et le fond
de l'énigme suivante. Les images de la séquence de jugement sont préchargées 1,5 s après
l'ouverture, une fois l'écran affiché.

### Temps d'affichage de l'accueil

| | Premier affichage (FCP) | Plus grand élément (LCP) | Décalage de mise en page (CLS) |
| --- | ---: | ---: | ---: |
| Réseau local | 184 ms | 312 ms | 0,05 |
| Slow 4G, processeur ×4 | 956 ms | 3,5 s | 0,05 |

Sur réseau lent, le plus grand élément est le décor de l'accueil, une image du jeu tirée
au hasard parmi plusieurs. C'est la principale marge de progrès.

### Au repos : le processeur ne travaille que si quelque chose bouge

Temps de processeur consommé par seconde, page ouverte sans y toucher :

| Écran | Animations permises | Animations réduites |
| --- | ---: | ---: |
| Accueil (rideaux qui ondulent) | ~100 ms/s | 0,2 ms/s |
| Énigme en cours | ~55 ms/s, dont 0,1 ms de script | ~0 |

- Les rideaux sont dessinés pixel par pixel dans un `<canvas>`. Au repos, ils ne sont
  redessinés que 15 fois par seconde. Une fois retirés, ou si les animations sont réduites,
  la boucle s'arrête. Elle s'arrête aussi quand l'onglet est caché.
- Pendant une énigme, aucune boucle JavaScript ne tourne. Ce qui reste, ce sont les croquis
  décoratifs du fond, animés en CSS : `stroke-dashoffset` se redessine sur le fil principal.
  Sans GPU, comme ici, c'est le pire cas ; une machine ordinaire fait mieux.
- La séquence de jugement est dessinée dans un seul canvas. Auparavant, chaque plan ajoutait
  une image de 768 × 1386 à la page, et 9 à 12 images d'écran sur ~370 étaient sautées.

### Autres choix qui comptent

- **Preact** plutôt que React : la même façon d'écrire (composants, JSX, hooks), pour
  environ 4 ko compressés au lieu d'environ 45.
- **Un plugin par mécanique** : une énigme de QCM ne télécharge pas le code du taquin.
- **Les décors sont des images du jeu**, recomposées par le pipeline (le carnet de l'accueil,
  par exemple) : pas d'images générées, pas de grosses illustrations en plus.
- **Musiques chargées à l'écoute** : seuls les deux morceaux utilisés par le site sont
  encodés, et seulement quand on les entend.

## Tests et qualité

| Outil | Ce qu'il vérifie | Nombre |
| --- | --- | ---: |
| pytest | pipeline : décodage, textes, images, tableau de l'accueil | 62 |
| Vitest | logique du front : progression, mécaniques, routeur, frappe de l'énoncé | 154 |
| Playwright | parcours réels dans le navigateur, en dev et sur le build de production | 69 × 2 |
| ruff, ESLint, Prettier, `tsc` | style et types | — |

Les tests de mécaniques jouent de vraies énigmes, sur les données extraites.

```powershell
.venv\Scripts\python -m ruff check .; .venv\Scripts\python -m ruff format --check .; .venv\Scripts\python -m pytest
cd web; npm run lint; npm run typecheck; npm test; npm run e2e
```

## Structure du dépôt

```
pipeline/          extraction depuis l'APK (Python) et ses tests
schema/            schéma JSON commun `Puzzle`, source des types TypeScript
web/src/core/      données, progression, son, routeur
web/src/mechanics/ un dossier par mécanique (plugin + tests)
web/src/ui/        écrans : théâtre, liste, énigme, jugement
web/src/styles/    feuilles de style, une par écran
web/e2e/           tests Playwright
docs/              architecture, fiches des mécaniques, analyse de l'APK
scripts/           publication sur GitHub Pages
```

## Publication (GitHub Pages)

```powershell
.venv\Scripts\python pipeline\build.py; .\scripts\deploy-pages.ps1
```

La CI ne peut pas construire le site : l'APK n'est pas dans le dépôt. Le script construit
donc le site sur ce poste et pousse le résultat sur la branche orpheline `gh-pages`,
réécrite à chaque publication. La branche `main` ne contient jamais de données du jeu.
Pour tout retirer : `git push origin --delete gh-pages`.

Les adresses commencent par `#/` (par exemple `#/puzzle/12`) : GitHub Pages ne sait pas
renvoyer toutes les adresses vers `index.html`, alors le site route sur la partie après
le `#`, que le serveur ne voit pas.

## Feuille de route

Les énigmes du Professeur, en trois actes : un acte par jeu de la première trilogie.

1. **Acte I : *Professeur Layton et l'Étrange Village*** — fait (version 1.0).
2. **Le site en anglais.** Le pipeline extrait déjà les textes du jeu en anglais, allemand,
   espagnol et italien ; reste à traduire l'interface du site et à choisir la langue.
3. **Acte II : *Professeur Layton et la Boîte de Pandore*.** Un nouvel adaptateur dans le
   pipeline, et les mécaniques propres à ce jeu.
4. **Acte III : *Professeur Layton et le Destin perdu*.** Même chemin.

Plus tard, peut-être, sans rien de garanti : *Professeur Layton et l'Appel du Spectre*, puis
le reste de la deuxième trilogie (*le Masque des Miracles*, *l'Héritage des Aslantes*).

## Licence et mentions légales

Le code de ce dépôt est sous licence [MIT](LICENSE).

*Professeur Layton et l'Étrange Village*, ses personnages, textes, images, sons, musiques
et polices appartiennent à LEVEL-5 Inc. et à leurs ayants droit. Ce projet n'est ni
affilié à LEVEL-5 ni approuvé par eux. La licence MIT ne couvre aucun de ces contenus.
Le pipeline ne fonctionne qu'à partir d'une copie du jeu que vous possédez.

## Crédits

- Police « Professor Layton » : [FontStruction](https://fontstruct.com/fontstructions/show/2256110)
  de innards333, d'après ocheung, licence CC BY-SA 3.0.
- Polices [Alegreya](https://fonts.google.com/specimen/Alegreya) et
  [Limelight](https://fonts.google.com/specimen/Limelight) : licence SIL OFL 1.1.
- Icônes : [Font Awesome Free](https://fontawesome.com), licence CC BY 4.0, intégrées en SVG.
- Décodage audio : [vgmstream](https://github.com/vgmstream/vgmstream).
