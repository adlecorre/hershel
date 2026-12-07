# CLAUDE.md — règles permanentes

Architecture, décisions et feuille de route : `docs/architecture.md`. Analyse des données : `RAPPORT_analyse_apk.md`.

## Données et sources
- L'APK est en **lecture seule** : on ne la modifie jamais, on ne la copie jamais dans le repo, on ne la commite jamais.
- Tout ce qui vient du jeu (JSON, images, sons) est produit par le pipeline dans `generated/`, ignoré par git. Pour l'obtenir : `python pipeline/build.py`.
- Les paramètres de `data-EU/` surchargent ceux de `data/`.
- Codes de texte : `#r…#x` rouge, `@w` pause. Le rendu les interprète ; il ne les supprime pas à l'aveugle.
- Ne jamais deviner le sens d'un opcode sans le noter comme hypothèse dans `docs/mechanics/`.

## Déploiement
- Le site sera publié à terme ; le mode d'hébergement sera décidé plus tard.

## Architecture
- Le front ne dépend que du schéma commun `Puzzle`, jamais de la structure d'un jeu particulier.
- Une mécanique = un plugin dans `web/src/mechanics/` + une fiche dans `docs/mechanics/` + des tests sur de vraies énigmes.
- Une mécanique absente ne doit jamais faire planter l'application.

## Performance
- Assets en WebP/AVIF, sprites en atlas, chargement par énigme et préchargement de la suivante.
- Pas de rendu continu inutile : la boucle de rendu s'arrête quand rien ne bouge.
- Mesurer avant d'optimiser, et noter les chiffres dans la description du commit.

## Méthode
- Avancer par petites étapes vérifiables, une par commit (Conventional Commits).
- Avant chaque commit : lint, typecheck, tests.
- Après chaque étape : un résumé de 3 lignes (ce qui est fait, ce qui reste).
- En cas de doute : demander plutôt que supposer.
- Environnement Windows : commandes compatibles PowerShell.
