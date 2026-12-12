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
`{ layton: { correct: Séquence, wrong: Séquence }, luke: … }` (schéma `JudgementSequence` :
étapes en ms, carte, sons, répliques). Qui juge : `Puzzle.solver`.

Poids : 40 images communes, 8,7 Mo en PNG → 636 Ko en WebP (536 Ko en AVIF).

## Ordre, durées et sons : lus dans le code du jeu

`lib/arm64-v8a/libll1.so` garde ses noms de fonctions. Module du pipeline :
`pipeline/games/curious_village/judgement.py` (tables recopiées avec leur adresse).

**`QuestionEndObject::Do`** : `FadeToVolumeBGM(0, 105)` (la musique s'éteint en 105 trames),
`PlaySound(31)` (SE_031), puis `DoJudgeEvent(issue | perso << 1)` (issue 1 = faux, perso 1 =
Luke), puis `DoCorrectSequence` ou `DoWrongSequence`.

**`DoJudgeEvent`** parcourt une liste d'images (`0xf89e8` réussite, `0xf8a30` échec) :

| Position | Réussite | Échec | Attente (trames, `0xf8a78`) |
|---|---|---|---|
| plan 1 | 1, 2, 3 | 1, 2, 3 | 2, 2, 6 |
| plan 2 | 4, 5, 6 | 4, 5, 6 | 2, 2, 6 |
| plan 3 | 7, 8, 9 | 107, 108, 109 | 2, 2, 6 ; puis 8 de noir |
| pose | 10 à 13 | 110 à 113 | 2, 1, 1, 20 |

- Chaque image reste 1 trame (son affichage) + son attente. Un 0 dans la liste : la
  dernière image reste encore 6 trames, puis fondu au noir.
- Chaque plan part du noir : luminosité −16, puis +7 par trame.
- À l'image 10 ou 110 : `PlaySound` de la table `0xf8ac0` : SE_032 (juste), SE_033 (faux).
- **L'échec commence par les deux premiers plans de la réussite** (l'ancienne lecture,
  déduite des images seules, ne montrait que 107 à 113).
- Total : environ 99 trames, soit 1,65 s à 60 trames/s. C'est l'hypothèse du portage
  (le jeu DS tourne à 60 trames/s), cohérente avec la musique qui s'éteint en 105 trames.

**`DoCorrectSequence` / `DoWrongSequence`** : carte, 22 trames, puis une réplique
`SP_%03d` au hasard parmi trois (voir docs/audio.md), puis la musique revient.

**`LoadStartSPSound`** (répliques SP_003 à SP_008) n'est appelée nulle part dans la
version HD : pas de voix pendant la délibération. Le portage les joue quand même (11/12/2026, demandé par
l'utilisateur) : une au hasard parmi les trois du personnage qui juge, avec le bruitage
de lancement, à la première image (`startVoices` dans les données).

Volume des répliques (SP_003 à SP_020) : enregistrées bas (−22 dB en moyenne, contre −13 dB
pour le jingle de la pose qui joue en même temps, −19/−15 dB pour la musique ; mesuré avec
ffmpeg volumedetect le 11/12/2026). Le site les monte de 8 dB, avec un compresseur
(seuil −3 dB) qui évite la saturation (crête à −4 dB seulement). `web/src/core/music.ts`.

**Qui juge** : commandes de script `PuzzleSolverLayton` (opcode 101) et `PuzzleSolverLuke`
(opcode 102, présent dans les paramètres de 70 énigmes). 101 n'apparaît dans aucune :
Layton par défaut (hypothèse).

**Vitesse du portage : × 0,42.** À 60 trames/s, l'utilisateur a jugé la séquence trop
rapide (09/12/2026) et l'a réglée entre × 0,40 et × 0,45 sur la page de test : soit environ
3,9 s avant la carte. Toutes les durées du jeu suivent ce facteur (images, baisse de la
musique, délai de la réplique) ; les sons restent calés sur leurs images. Hypothèse : le
jeu HD avance ici à 30 trames/s, plus le temps de chargement de chaque image (une image
plein écran par trame), ce qui donnerait un facteur proche de 0,4 à 0,5.

## Dans le site

- Après Valider : bruitage, fondu au noir (0,8 s), un temps de noir (0,6 s), puis séquence et
  carte ; la réplique suit.
- Rendu (11/12/2026) : un canvas calé sur l'horloge de l'écran (`ui/judgement/player.tsx`,
  mise en scène dans `stage.ts`). Les images sont téléchargées sur l'écran d'énigme, puis
  décodées pendant le fondu au noir, à la taille de l'écran (`createImageBitmap`, hors du
  fil principal). Changer de plan ne coûte qu'un dessin. Mesure sur 1366 × 768 (Chromium) :
  - avant, une `<img>` par plan : 9 à 12 images d'écran sautées sur ~370, chacune dans
    les 50 ms qui suivent un changement de plan ;
  - après : aucune pendant la séquence. Il en reste 1 à 3 juste après le clic, avant la
    première image.
- Écran en largeur (11/12/2026) : chaque plan est cadré sur le personnage. Les images du jeu
  sont en hauteur (768 × 1386), et le personnage n'en occupe parfois que 40 % : entier, il
  paraissait minuscule au milieu d'un écran d'ordinateur. Le pipeline mesure la zone du
  personnage sur chaque image (`box` : pixels plus clairs que 14 sur 255, le fond est
  noir). Le site garde, pour tout le plan, la bande où il se tient, avec une marge de 4,5 %,
  et elle remplit la hauteur de l'écran (`framing` dans `stage.ts`) :
  - le personnage est 1,2 à 2 fois plus grand qu'avec l'image entière (pose finale de
    Layton : × 1,2 ; premier plan de Luke : × 2,1) ;
  - l'image floue qui ouvre la pose finale remplit tout le cadre : elle ne compte pas ;
  - la bande fait au plus 83 % de l'image depuis le haut : sur la pose finale, le bas du
    manteau sort du cadre, le visage et la main tendue restent grands.
  Les côtés de l'image se fondent dans le noir (8 % de sa largeur), et le bas aussi (18 % de
  sa hauteur) : la pose finale du jeu est coupée par le bas de l'image. Le fondu est une petite
  image, pas un dégradé de canvas : la carte graphique compile un shader au premier
  dégradé, un saut de ~130 ms mesuré en 1920 × 1080. Les plans agrandis sont dessinés en
  qualité « medium » : en « high », l'agrandissement passe par un filtre bicubique, avec 3
  à 4 sauts de 50 à 100 ms par séquence, contre aucun en « medium » (Chromium avec GPU).
  Essai écarté le même jour : les rideaux du théâtre autour de l'image entière. Ils
  cachaient les bords coupés, mais l'animation paraissait petite.
- Écran en hauteur (téléphone) : l'image entière, posée en bas.
- Plans fixes, sans mouvement de caméra : un léger zoom avant par plan a été essayé puis
  retiré (11/12/2026, il rendait mal). Fondu de 90 ms au plus entre deux images d'un même
  plan.
- Carte plein écran (10/12/2026) : la carte n'est pas affichée comme une image au milieu.
  Le pipeline (`pipeline/games/curious_village/card.py`) la découpe en trois parties :
  - le mot, détouré : l'alpha vient de la projection de chaque pixel entre la couleur du
    fond et celle du mot ;
  - la silhouette du village, doublée de son miroir pour se répéter sans couture ;
  - les deux couleurs du fond (centre et bord).
  Le site recompose la scène à la taille de l'écran : dégradé, village en bas, mot au
  centre. La carte est la même pour Layton et Luke et dans toutes les langues. Elle arrive
  en douceur : la scène sort du noir, la ville monte, le mot se pose (flou puis net).
- Fin : 3 s après la carte, le voile disparaît d'un coup sur la page, qui montre la même
  scène, donc sans saut visible. Le mot monte en tête, puis le contenu arrive en cascade :
  - CORRECT : image de fin (ou plateau figé), texte de la solution, Quitter et Énigme
    suivante ;
  - INCORRECT : texte et boutons seulement (Quitter et Réessayer). L'énigme n'est montrée
    que si le jeu a une image d'échec, que certains textes désignent par « ci-dessus ».
  - Réessayer : l'écran de fin s'efface (0,45 s) et l'énigme revient en fondu, à zéro,
    comme à la première ouverture.
  Un clic n'importe où, Échap, Entrée ou Espace y passent tout de suite (pas de bouton
  « Continuer » visible) ; la musique revient.
- Animations réduites (réglage du système) : pas de séquence (elle clignote), seulement
  le jingle de la pose et la réplique.
- Images décodées et sons chargés à l'avance sur l'écran d'énigme.

## Page de test
Le rythme de la séquence a été réglé sur une page de test (`#/test/jugement` : personnage,
réponse, vitesse, rejouer), retirée pour la 1.0 ; elle reste dans l'historique git.
