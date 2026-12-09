# Énigmes Layton dans le navigateur

Projet personnel et pédagogique : rendre jouables dans le navigateur les énigmes de
*Professeur Layton et l'Étrange Village HD*. Voir [docs/architecture.md](docs/architecture.md).

Aucune donnée du jeu n'est dans ce dépôt : le pipeline la produit à partir de votre propre APK.

## Prérequis
- Python ≥ 3.12
- Node.js ≥ 22

## Installation (PowerShell)

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -e ".[dev]"
cd web; npm install
```

## Extraire les données du jeu

```powershell
.venv\Scripts\python pipeline\build.py --apk C:\chemin\vers\le-jeu.apk
```

Sans `--apk`, le pipeline utilise la variable `LAYTON_APK`, sinon le premier `.apk` à la racine.
Sortie : `generated/curious-village/` (`puzzles.json`, `text/<langue>.json`, `assets/`).
Le premier build convertit les images (environ 2 min) ; les suivants réutilisent le cache.
`--only 2,39` limite le build à quelques énigmes.

## Vérifications avant commit

```powershell
.venv\Scripts\python -m ruff check .; .venv\Scripts\python -m ruff format --check .; .venv\Scripts\python -m pytest
cd web; npm run lint; npm run typecheck; npm test
```

## Développement web

```powershell
cd web; npm run dev
```

Mode débug : ouvrir `http://localhost:5173/?debug` (retenu ensuite par le navigateur,
`?debug=0` pour le couper). Sous chaque énigme : la mécanique, un bouton « Remplir la
bonne réponse » (on valide ensuite soi-même) et les paramètres bruts.

## Publication (GitHub Pages)

Site en ligne : https://adlecorre.github.io/hershel/ (publication personnelle et temporaire).

```powershell
python pipeline/build.py; .\scripts\deploy-pages.ps1
```

La CI ne peut pas construire le site : l'APK n'est pas dans le dépôt. Le script construit
donc le site sur ce poste et pousse le résultat sur la branche orpheline `gh-pages`,
réécrite à chaque publication. `main` ne contient jamais de données du jeu. Pour tout
retirer : `git push origin --delete gh-pages`.

## Crédits
Icônes : [Font Awesome Free](https://fontawesome.com) (licence CC BY 4.0), intégrées en SVG.
