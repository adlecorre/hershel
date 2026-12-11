# Cut Puzzle — tracer des traits entre des points

13 énigmes : découpes sur grille (76, 77, 78, 79, 81), itinéraires (101, 120), cordes et
coups de couteau (43, 84, 97, 138), pêle-mêle (86, 88). Plugin :
`web/src/mechanics/cut-puzzle/`. Tests : `model.test.ts` (les 13 solutions se tracent et
sont acceptées ; 43, 76, 84, 97, 101 en détail), `e2e/cut-puzzle.spec.ts` (97 à la souris ;
76, 88, 101 tracées en entier, captures d'écran).

## Repère
Les points, zones et solutions sont dans un **repère grille** : image = `origine + point ×
échelle`, puis le décalage vertical de 17 px commun à toutes les mécaniques
(`coordonnees.md`). Vérifié en superposant les points sur les fonds des 13 énigmes :
piquets, épingles et intersections de grille tombent juste.

## Opcodes

| Opcode | Arguments | Sens | Certitude |
|---|---|---|---|
| 160 | `[x, y]` | un point où un trait peut commencer ou finir | établie (superposition) |
| 161 | `[x1, y1, x2, y2]` | un segment de la solution | établie : les 13 solutions relient des points et forment la figure décrite par le texte de réussite |
| 159 | `[x1, y1, x2, y2, type]` | zone : type 1 = où tracer, 2 = interdite | **hypothèse** forte : les zones 2 de 101 et 120 recouvrent les pâtés de maisons ; toutes les solutions respectent la règle |
| 163 | `[x, y]` | origine du repère grille dans l'image | établie (superposition) |
| 165 | — | repère à l'échelle ½ | **hypothèse** forte : sans elle, 43 et 138 sortent de l'image ; avec, les points tombent sur les piquets |
| 170 | `[mode]` | 0 = découpe sur grille ; 1 = traits libres ; 2, 4 = pêle-mêle | **hypothèse** : en mode 0, toutes les solutions sont horizontales ou verticales, d'où la règle du portage. 2 et 4 ne se distinguent pas encore |
| 39 | `[n]` | nombre maximal de traits | **hypothèse** forte : 1 pour « un seul coup de couteau » (97), 3 pour « trois cordes » (84) |
| 66 | `[r, g, b]` | couleur du trait (modes 1, 2, 4) | **hypothèse** |
| 172 | `[r, g, b]` | couleur du trait en mode 0 | **hypothèse** |
| 173 | `[r, g, b]` | couleur du point de départ du trait en cours | **hypothèse** |
| 162, 164, 246 | — | inconnus (164 ressemble à la taille du repère) | inconnu |
| 192 | `[id]` | image d'échec `bg/q{id}f_bg` affichée avec le texte d'échec | **hypothèse** forte : seuls 101 et 120 l'ont, et leur texte d'échec renvoie à « l'exemple ci-dessus » (contre-exemple dessiné). Extrait par le pipeline (`assets.failure`) |

## Règles du portage
- **Comparaison par morceaux.** Chaque trait est coupé aux points qu'il traverse. La
  réponse est juste si l'ensemble des morceaux tracés est exactement celui de la solution.
  On peut donc tracer un long trait d'un coup ou en plusieurs fois, dans n'importe quel
  sens et n'importe quel ordre. Les morceaux en double ne comptent qu'une fois : 88 liste
  deux fois le même segment.
- **Réponses alternatives.** Quand la solution a plus de segments que le nombre maximal de
  traits, chaque segment est une réponse juste à lui seul. Seul cas : 97, où les 3
  segments sont la même coupe sur chaque côté du triangle. **Hypothèse.**
- **Trait refusé** (message pour les lecteurs d'écran, aucune erreur comptée) si :
  - il est en diagonale en mode 0 ;
  - le maximum de traits est atteint ;
  - le milieu d'un de ses morceaux sort des zones de type 1 ou entre dans une zone de
    type 2 (bords de la grille en mode 0, pâtés de maisons) ;
  - il ne fait que repasser sur un trait déjà tracé.
- **Aucun trait** : pas de réponse, le jeu demande d'en donner une (rien n'est compté).

## Interaction
- Glisser d'un point à un autre, avec un élastique qui suit le pointeur. Ou deux appuis
  successifs, plus simples au doigt.
- La zone d'accroche d'un point fait la moitié de l'écart minimal entre deux points (au
  plus 28 px de scène). Deux zones ne se chevauchent donc jamais, même sur la grille
  serrée de 81.
- Un appui sur un trait (à 10 px près) l'efface : il rétrécit vers son milieu en
  s'estompant (0,25 s, choix du portage ; aussi pour Annuler). Le jeu n'a qu'un Annuler qui recommence
  tout (`qDivideObject::Do`). **Choix de l'appli** : Annuler défait le dernier coup (`undo`), jugé indispensable ;
  Réessayer après un échec repart de zéro.
- « Réessayer » après un échec garde les traits, comme pour les autres mécaniques.

## Sprites
- `q86_pal` (86) : palette décorative citée dans le moteur, non affichée pour l'instant.
- `q101f_bg`, `q120f_bg` : contre-exemples montrés à la place du fond sur l'écran d'échec
  (opcode 192).
