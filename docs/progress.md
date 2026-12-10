# Progression

Les énigmes résolues sont gardées dans le navigateur (`localStorage`, clé
`hershel:<jeu>:solved`, liste des numéros) : pas de compte ni de serveur
(`web/src/core/progress.ts`). Une énigme compte comme résolue dès qu'une réponse est jugée
juste.

## Marque « résolue »

La liste affiche le compteur et marque chaque énigme résolue d'une figurine dorée de
Layton, tirée de l'index des énigmes du jeu : `ani/jiten_prize.png` (rôle d'interface
`solvedMark`). Son découpage (`.spr`) nomme quatre animations : `gold`, `silver`,
`bronz`, `normal`.

**Hypothèse (non vérifiée dans le code du jeu)** : or, argent et bronze distingueraient
la façon dont l'énigme a été résolue (picarats restants ou nombre d'essais), `normal` une
énigme pas encore résolue. Le site n'utilise que `gold` pour toute énigme résolue.
