# Corrections des textes français

Le texte du jeu reste la source : l'APK n'est jamais modifiée. Le pipeline corrige la
sortie française (`pipeline/games/curious_village/corrections.py`, appliqué par
`adapter.correct_entry` aux titres, catégories, lieux, énoncés, réponses et indices).
Décidé avec l'utilisateur le 11/12/2026 (« Ok table correction »).

## Règles
- **Majuscules sans accent** (mot entier) : Etant, Etudiez, Etes, Etang, Echecs, Egouts,
  Eclats, Equations, Ecoutez, Evidemment → É / Ê. 51 corrections.
- **« A » préposition → « À »** : seulement en début de phrase ou de paragraphe, et devant
  une liste fermée de mots (vous, la, chaque, partir, quoi…). 38 corrections. Ailleurs,
  « A » nomme souvent une figure ou une personne (« l'itinéraire A part », « A ou C »,
  « du point A au point B ») et n'est pas touché.

## Garde-fous (`test_corrections.py`)
- chaque règle doit encore servir sur les textes de l'APK (sinon elle est inutile ou fausse) ;
- les cas pièges restent intacts ; un texte corrigé n'a plus rien à corriger ;
- nombres de corrections fixés : un changement de l'APK ou des règles se voit.

## Ajouter une correction
Une coquille trouvée en jouant : l'ajouter à `WORDS` (mot entier, sans ambiguïté) ou
écrire une règle ciblée, puis relancer les tests du pipeline.

## Indices factices (toutes langues)
Les indices 2 et 3 de neuf énigmes bonus (152, 153, 155, 156, 158 à 162)
contiennent dans l'APK un texte de remplissage des développeurs,
« This is a hint 157_2. », identique dans les cinq langues. Le pipeline les retire
(`adapter.PLACEHOLDER_HINT`) : ces énigmes n'ont donc qu'un indice, comme la 163.
Test : `test_indices_factices_retires`. Signalé par l'utilisateur le 12/12/2026.

Affichage (12/12/2026, demande de l'utilisateur) : pour ces énigmes à un seul indice, le
bouton prend l'image `hint_4` de `nazo_command` (« Indices » sans les cases 1-2-3 ; son
usage dans le jeu n'est pas repéré, **hypothèse** : choix du portage), et l'écran des
indices montre l'indice dès l'ouverture, titré « Indice », sans étape « Verrouillé ».
