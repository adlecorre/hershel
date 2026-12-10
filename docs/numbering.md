# Numéros des énigmes et picarats

## Deux numéros
- **Numéro interne** (`id`) : celui des fichiers (`q24_param.gds`, `q24_bg.png`…). Le
  site s'en sert dans les adresses (`#/puzzle/24`) : il ne change jamais.
- **Numéro affiché** (`number`) : celui que voit le joueur, dans l'ordre de l'histoire.
  L'énigme 001 du jeu, « Le village mystérieux », est le fichier q24 ; la 002, « La
  manivelle », le fichier q23.

Avant le 11/12/2026, le site affichait le numéro interne : « Le village mystérieux »
apparaissait en 24.

## Ordre de l'histoire
Table du code natif `lib/arm64-v8a/libll1.so`, à la position `0x34969C` du fichier :
135 entiers de 32 bits (numéro interne de l'énigme 001, 002…), suivis de zéros. Trouvée
en cherchant une suite de numéros tous différents qui commence par 24. Le pipeline la lit
et vérifie qu'elle contient bien 135 numéros distincts (`numbering.py`).

Les 28 autres énigmes (61, 75, 76, 89, 97… 163) n'ont pas de lieu dans `qinfo` : ce sont
les énigmes bonus. **Hypothèse** : elles suivent dans l'ordre interne (136 à 163) ; aucune
table trouvée pour elles.

## Picarats
`data/script/pcarot/pscript.gds`, opcode 195 : `[énigme, initiale, après 1 échec, après
2 échecs]`, 163 lignes. Exemple : q24 vaut 10, puis 8, puis 6, comme sur l'écran
d'ouverture du jeu (« Valeur : 10/10 Picarats »). Les énigmes bonus valent 0.
