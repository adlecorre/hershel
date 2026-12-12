# Audio — musique CRI ADX2

Lecteur : `pipeline/common/cri.py` ; encodage : `pipeline/common/audio.py` (ffmpeg requis,
sinon la musique est ignorée et le site reste jouable). Tests : `pipeline/common/test_cri.py`.

## Fichiers de l'APK
| Fichier | Contenu |
|---|---|
| `data/sound/bgm.acb` | index de la musique : table @UTF (cues, séquences, synthés, formes d'onde, boucles) |
| `data/sound/bgm.awb` | 55 Mo, archive AFS2 de 19 flux HCA (48 kHz, stéréo, **non chiffrés** : bloc `ciph` de type 0) |
| `data/sound/se.acb` | 150 bruitages `SE_xxx` ; archive AFS2 **intégrée** (colonne `AwbFile` de l'en-tête) |
| `data-EU/sound/sp.acb` | 63 sons `SP_xxx` (voix du jugement, voix de l'intro `SP_V_OP_*`) ; archive intégrée |
| `data/sound/LL1.acf` | réglages globaux du moteur audio — non traité |

## Du nom à la piste
Les noms de cue (`BGM_001` à `BGM_019`) ne disent rien, et l'ordre des cues n'est pas celui
de l'archive. Chaîne suivie : CueName → Sequence → Track → TrackEvent (commande `0x07D0`,
type 2 = synthé) → Synth.ReferenceItems (type 1 = forme d'onde) → Waveform → flux AWB.
Chaque cue de musique joue exactement une forme d'onde.

## Rôles (identifiés à l'écoute par l'utilisateur)
| Rôle | Cue | Flux AWB | Boucle |
|---|---|---|---|
| `menu` (thème principal) | BGM_009 | 0 | aucune ; durée de cue fixe (129,8 s) : rejouée depuis le début (choix du portage) |
| `puzzle` (énigmes) | BGM_003 | 4 | 192 275 → 2 496 254 échantillons (4,006 s → fin, 52,005 s) |

## Boucles et délai d'encodeur
- L'index donne `LoopStart` / `LoopEnd` (table `WaveformExtensionDataTable`), en
  échantillons **sans** le délai d'encodeur.
- L'en-tête HCA de BGM_003 a un bloc `loop` (blocs 189 à 2439, décalages 128 et 896) qui
  concorde : 189 × 1024 + 128 − 1389 = 192 275.
- ffmpeg décode le délai d'encodeur (1 389 échantillons pour BGM_003, 128 pour BGM_009)
  sans le retirer : le pipeline le coupe (`atrim`), sinon les boucles seraient décalées.

## Encodage
Opus 96 kbit/s VBR dans un conteneur WebM. Mesures : BGM_003 905 Ko, BGM_009 1,87 Mo
(sources HCA : 2,1 Mo et 5,2 Mo environ).

## Lecture dans le site
`web/src/core/music.ts` : Web Audio API (piste décodée une fois, `loopStart` / `loopEnd` à
l'échantillon près, fondu enchaîné de 0,8 s). Rien ne joue avant un geste du visiteur
(règle des navigateurs) ; le choix « muet » est retenu (`localStorage`), et le contexte
audio est suspendu quand l'onglet est caché ou la musique coupée.
Mesuré dans Chromium : BGM_003 décodé en 2 496 230 échantillons (24 de moins que la
source, rognés par Opus en fin de flux, 0,5 ms) ; la fin de boucle déclarée dépasse donc
la piste de 0,5 ms, et le navigateur la ramène à la fin : inaudible.

## Bruitages : qui joue quoi
Les noms `SE_xxx` ne disent rien. La bibliothèque native `lib/arm64-v8a/libll1.so` a gardé
ses noms de fonctions (portage du code DS) : on désassemble (capstone, hors du dépôt) les
appels à `SoundObject::PlaySound(int)` et l'octet `+0x36` des `oButtonObject` (son joué au
clic par `oButtonObject::Clicked`, 0 = aucun). **Le nombre est le numéro de la cue** :
`PlaySound(152)` joue `SE_152`. Établi : chaque numéro appelé existe dans `se.acb`.

### Écran d'énigme (`qBaseObject`, `oHintScreenObject`, `oMemoObject`)
| Bouton (sprite) | Son |
|---|---|
| Indices (`nazo_command` `hint_0`) | SE_008 |
| Quitter (`after`) | SE_003 |
| Notes (`memo`) | SE_017 |
| Réessayer (`retry`) | SE_010 |
| Valider (`judge_0`) | SE_011 |
| onglets Indice 1/2/3 (`buttons` `hint1..3`) | SE_017 |
| Retour (`buttons` `modoru`) | SE_009 |
| boîte oui/non (`common_buttons_0` / `_2`) | SE_018 / SE_004 |
| Notes : fermer / annuler / refaire / outil | SE_004 / SE_205 / SE_205 / SE_010 ou SE_003 |
| Notes : trait de crayon | SE_205 |
| Tutoriel (`tuto_on`) | SE_020 |

Le bouton Annuler / Recommencer tient la place du « Réessayer » du jeu (activé comme lui
par `qBaseObject::SetRetryButtonEnable`). Son image dépend de la mécanique :
- si elle sait défaire un coup (`undo` : pièces, verres, découpe, dames, taquin,
  tuiles), il défait le dernier coup et prend l'image « Annuler » du jeu
  (`buttons`, `modosu` ; grisé : `erase`) : « Réessayer » prêtait à confusion (retour de
  l'utilisateur, 12/12/2026) ;
- sinon (traversée, tracé, liaisons, interrupteurs, balance, glisser-déposer,
  allumettes), il
  recommence l'énigme et garde l'image « Réessayer » du jeu (`nazo_command`, `retry` ;
  grisé : `retry_gray`), libellé « Recommencer l'énigme ».

Son son : SE_010, celui du bouton « Réessayer » du jeu, dont il occupe la place (octet
son de ce bouton). Avant le 12/12/2026, le portage lui donnait SE_009 (Retour).

Geste refusé (pièce ou allumette de trop, dame de trop, radeau vide, trait impossible,
transvasement impossible) : le jeu ne joue aucun son dédié repéré (le SE_003 de
`oCupObject::Process` accompagne un transvasement **réussi**, après `CanPour`). Le
portage joue SE_003 (rôle `refuse`, `MechanicContext.refuse`) ; rien n'est écrit à
l'écran (**hypothèse**, choix du portage).

### Mécaniques
| Objet du jeu | Sons |
|---|---|
| `oMatchObject` / `oMatchManagerObject` (allumettes) | prise SE_150, pose SE_152 |
| `oCoinManagerObject` (pièces) | SE_151, SE_153 |
| `oDragManagerObject` (glisser) | SE_153, SE_175, SE_176 |
| `oQueenObject` (reines) | SE_175, SE_176 ; `qQueenObject` SE_215 |
| `oCupObject` (récipients) | SE_165, SE_166, SE_003 |
| `oScaleObject` (balance) | SE_156 à SE_159 |
| `oRiverCrosser*` (rivière) | SE_170 à SE_173 |
| `oSlidePieceObject` (taquin) | boucle SE_180 pendant le glissement ; SE_181, SE_187 |
| `oGridManagerObject` (tracé) | SE_190 (boucle), SE_200, SE_201, SE_227 |
| `oTileObject` (tuiles) | SE_210 (pose), SE_211, rotation SE_177 |
| `oConnectGridObject` | SE_162 |
| `qDrawInput2Object` (saisie) | SE_011 |
| `QuestionEndObject::Do` | SE_031 ; boucle SE_019 (`DoShowStatus`) |

Quelle variante joue à quel moment (prise ou pose) n'est pas établi pour chaque objet :
**hypothèse** à confirmer à l'écoute.

### Ouverture de l'énigme (`QuestionIntroObject`)
- Le constructeur charge une voix : `SoundObject::LoadSP(1)` (nom `SP_%03d`, donc `SP_001`,
  1,8 s), rangée dans le champ `+0x5c` de `SoundObject`.
- `DoFadeInTitle` sort du noir (`SetBrightness(-16)` puis remontée) et appelle
  `PlaySound(0)`. **0 n'est pas SE_000** (absent de `se.acb`) : `PlaySound` a une branche
  pour 0, qui rejoue la voix chargée (champ `+0x5c`). L'écran joue donc `SP_001`
  (rôle `intro` du site).
- Énoncé (`qBaseObject::DoProblemIntro` → `DoWaitTouch`) : 2 caractères de plus par image
  (`DrawTextSub(n, n + 2)`) ; le son d'écriture est `PlayTextSound`, qui joue le numéro
  rangé dans `SoundObject+0x68` : 41, constante du constructeur, donc `SE_041` (80 ms,
  rôle `type`). Le site le rejoue au plus toutes les 80 ms pendant l'écriture
  (**hypothèse** : le rythme exact de `FontObject::StringQuestion` n'est pas lu).
- Toucher : `DoWaitTouch(…, b)` joue `PlaySound(b ? 3 : 13)` ; `DoProblemIntro` passe
  `b = 0` au premier appel, donc `SE_013` (0,83 s, rôle `touch`).
- « TOUCHEZ! » : caché 30 images, puis opacité `20 + min(0, 15·sin t)` sur 20
  (`t` += 0,05 par image) : pleine la moitié du temps, jamais sous le quart.
- `DoShowStatus` : boucle `SE_019` pendant que la valeur défile (après un échec, la valeur
  baisse). Le site affiche la valeur initiale, sans défilement.
- `Do` finit par `FadeOutOnly`, puis `PlaySeq(3)`. **Hypothèse** : le départ de la
  musique des énigmes (BGM_003) ; le site la baisse pendant l'écran et la rend au clic.

### Voix du jugement (`QuestionEndObject`)
- `LoadStartSPSound` (pendant la délibération) : `SP_%03d` avec le numéro pris dans
  `[3, 4, 5, 6, 7, 8]`, à l'indice `rand() % 3 + (perso == 1 ? 3 : 0)`.
- `LoadEndSPSound` (verdict) : même calcul dans `[9..14]` si l'octet d'état `+6` est non
  nul, sinon dans `[15..20]`.
- Identifié à l'écoute par l'utilisateur (09/12/2026), ce qui confirme les deux hypothèses
  (`perso == 1` = Luke ; l'octet `+6` = réponse juste) :

| Moment | Layton | Luke |
|---|---|---|
| délibération | SP_003 à SP_005 | SP_006 à SP_008 |
| verdict juste | SP_009 à SP_011 | SP_012 à SP_014 |
| verdict faux | SP_015 à SP_017 | SP_018 à SP_020 |

### Langue des voix
Une seule banque de voix dans l'APK : `data-EU/sound/sp.acb` (nom interne `sp_eu`), en
anglais, chargée par `NNS_SndLoadFile` via `/sound/sp.acb` pour toutes les langues
européennes. Les dossiers `data-fr`, `data-de`… n'ont pas de son, et les vidéos
(`data-EU/video`) n'ont qu'une piste audio, étiquetée `eng`. Pas de voix française ici.
