# Séquence de jugement

Après une réponse, le jeu montre Layton ou Luke qui réagissent, puis une carte
« CORRECT » ou « INCORRECT ». Le site la rejoue avec les images du jeu.

## Images (APK)

`bg/judge_{l,r}{n}_bg.png`, 768 × 1386 (fond noir) :

| Fichiers | Contenu |
| --- | --- |
| `l` | Layton |
| `r` | Luke |
| 1 à 13 | réussite |
| 14 | carte « CORRECT », traduite (`data-<langue>/`), 768 × 626 |
| 107 à 113 | échec (112 et 113 sont identiques à l'octet près) |
| 114 | carte « INCORRECT », traduite |

Exportées par le pipeline dans `GameData.judgement` :
`{ layton: { correct: [...], wrong: [...] }, luke: … }`, dans l'ordre de lecture.

Poids : 40 images communes, 8,7 Mo en PNG → 636 Ko en WebP (536 Ko en AVIF).

## Ordre et durées : hypothèse

Aucun fichier de l'APK ne décrit la séquence (pas de script, pas de `.spr` : elle
est dans le code compilé). L'ordre est déduit des images :

- chaque **plan** fait 3 images : floue → intermédiaire → nette, comme un zoom brusque
  (personnage petit, moyen, grand) ;
- la **pose finale** (doigt pointé ou main sur le front) fait 4 images ;
- la **carte** vient en dernier.

Réussite : 3 plans + pose + carte. Échec : 1 plan + pose + carte.

Durées réglées à l'œil sur la page de test (`web/src/ui/judgement/timeline.ts`).
Première proposition : floue 60 ms, intermédiaire 60 ms, nette 420 ms, pose
3 × 60 ms puis 900 ms. L'utilisateur l'a jugée trop rapide ; vitesse retenue
× 0,6 (2026-12-10) : floue 100 ms, intermédiaire 100 ms, nette 700 ms, pose
3 × 100 ms puis 1 500 ms. Soit 4,50 s avant la carte en réussite, 2,70 s en échec.

À confirmer avec le son : le jugement est accompagné d'un jingle et de la voix de
Layton ou de Luke, à retrouver dans l'APK (`se.acb` ou voix) avant de le brancher.

## Page de test

`#/test/jugement` (non liée depuis le site) : choix du personnage, de la réponse,
vitesse de 0,25 à 2, bouton « Rejouer ». Les images sont toutes décodées avant la
lecture ; une minuterie par image, rien ne tourne une fois la carte affichée.

## Reste à faire

- Brancher la séquence sur la validation des énigmes.
- Couper la musique à la validation, jouer le jingle et la voix du personnage, comme
  dans l'original : le rythme définitif se règle avec le son.
