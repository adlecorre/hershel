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

## Salle de musique (jukebox)
Le jeu a une salle de musique en bonus : 19 morceaux, titres traduits dans
`data-<langue>/otext/music<n>.txt`. Le morceau n joue la cue `BGM_<table[n-1]>`, table de
19 octets lue dans `libll1.so` (`MusicModeObject::SelectMusic`, à 0xf82d4, passée à
`LoadBGMDirect`) : 9, 17, 1, 2, 3, 4, 5, 14, 6, 8, 13, 10, 7, 12, 15, 11, 16, 18, 19.
Recoupé avec l'écoute : 1 « Thème de Layton » = BGM_009 (menu), 5 « Énigmes » = BGM_003.

Le pipeline ne garde que les titres (`musicTitles` de chaque langue, par fichier
`bgm_0xx`) : chaque morceau qui commence s'annonce 4 s dans l'angle haut gauche
(`ui/now-playing.tsx`), avec le jeu d'où il vient, sauf en muet ; pendant l'écran d'ouverture d'une
énigme (musique baissée), l'annonce attend que la musique remonte. Un choix de la musique des menus parmi les 19
(page Paramètres) a été fait puis retiré le 13/12/2026, à reprendre plus tard : il
encodait les 19 morceaux (26 Mo d'Opus, chargés à l'écoute seulement).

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
| écran d'échec : Réessayer, Indice, Quitter (`QuestionEndObject::DoConfirmRetry`, octet son 3) | SE_003 |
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

Geste refusé (pièce ou allumette de trop, radeau vide, trait impossible, transvasement
impossible, dame de trop) : le jeu ne joue aucun son dédié repéré. Le portage jouait SE_003 ;
à l'écoute (13/12/2026), c'est le son de fermeture d'un dialogue : le geste refusé est
désormais **silencieux** (le rôle `refuse` n'existe plus, `MechanicContext.refuse` ne
joue rien).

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

Branchés le 12/12/2026 (rôles de `game.sounds`, `adapter.SOUNDS`). Le numéro vient de
l'appel `PlaySound(n)` ; le **rôle** (prendre, poser…) est déduit des appels voisins dans
la fonction : **hypothèses**, à valider à l'écoute.

| Rôle | Son | Indice dans le code du jeu |
|---|---|---|
| `match.pick` / `match.drop` | SE_152 / SE_150 | après `TouchingMiddle/Left/Right` / quand le stylet est relevé |
| `coin.pick` / `coin.drop` | SE_153 / SE_151 | pièce touchée (`InArea`), puis l'autre son |
| `drag.pick` / `drag.drop` | SE_175 / SE_176 | glisser-déposer ; dames : retirée (`ClearBoardPosition`) / posée (`RepositionQueen`) |
| `cup.lift` | SE_165 | après `CanFloat` |
| `cup.flow` / `cup.back` | SE_167 / SE_166 | le liquide coule / le verre se repose (fin du retour). **Validé à l'écoute** (13/12/2026), inverse de l'ordre du code. SE_003, joué par le jeu après `CanPour`, n'est pas repris (son de fermeture de dialogue) |
| `scale.pick` / `scale.drop` | SE_156 / SE_157 | poids touché / `RePositionWeight`. **Validé à l'écoute** |
| `balance` | SE_159 | le fléau bouge : à chaque pesée qui change l'inclinaison, et pendant l'hésitation de l'équilibre (à l'écoute : « bruit de balance qui bouge, peu importe ce qu'elle fait ») |
| `river.board` / `river.unboard` | SE_170 / SE_171 | les deux branches de `oRiverCrosserObject::Process` (lequel est « monter » : hypothèse) |
| `river.sail` / `river.fail` | SE_172 / SE_173 | radeau qui traverse / échec. **Validé à l'écoute** (13/12/2026), à l'inverse de ce que suggérait le code |
| `slide.move` / `slide.move4` / `slide.move4.alt` | SE_180 / SE_185 / SE_188 | boucle du glissement : `MoveHorizontal`/`MoveVertical` (pièce en ligne : les voitures de l'énigme 80, moteur, validé à l'écoute) / `Move4Way` (pièce libre ; SE_188 si l'identifiant vaut 124). Ici une fois par glissement, au plus une fois par durée du son |
| `tile.pick` / `tile.drop` | SE_210 / SE_211 | `qTileObject::DrawAll` (tuile touchée) / `oTileObject::Process` |
| `line.add` | SE_200 | Cut Puzzle : `oGridManagerObject::Process` après `AddLine` |
| `connect.link` | SE_162 | `oConnectGridObject::CheckLetter` : ici, quand un chemin est achevé |
| `switch.on` / `switch.off` | SE_206 / SE_205 | `qOnOffObject::Do` : selon l'état de l'élément ; énigme d'identifiant 26 : SE_226 / SE_225 (`switch.alt.*`). Le portage prend « basculé depuis le départ » pour « allumé » |

Ajoutés le 13/12/2026 :

| Rôle | Son | Indice dans le code du jeu |
|---|---|---|
| `slide.done` / `slide.done.alt` / `slide.done2` | SE_187 / SE_186 / SE_181 | `oSlideGridObject::Check`, but atteint : but par positions des pièces → SE_186 si l'identifiant vaut 136, 142 ou 143 (`id − 0x88` ∈ {0, 6, 7}), SE_187 sinon (bois qui glisse à l'écoute : la pièce sort) ; but par cases de sortie (seule l'énigme 80, les voitures) → SE_181 (« voiture qui s'arrête » à l'écoute) |
| `queen.done` / `queen.wrong` | SE_215 / SE_216 | `qQueenObject::Do` à la validation : juste → SE_215 puis `OnCorrect` ; sinon `RedExists` ? SE_216 : SE_215. Joués au clic sur Valider |

Pas de son, comme dans le jeu :
- **Crayon** (Trace, Trace Button, notes) : `SoundObject::StartPenSound` et
  `StopPenSound` sont vides dans la version HD (une seule instruction `ret`).
- **Place Target** (énigme 27) : le son du point touché est le 5e argument de l'opcode 94
  (dernier paramètre de `qPlaceTargetObject::SetTarget`) ; il vaut 0, et `PlaySound(0)`
  ne joue pas de bruitage (voir plus bas).

Le test `mechanics/sounds.test.ts` vérifie que chaque rôle joué existe dans les données.

Pour valider à l'oreille : la page de test non liée `#/test/sons` (`ui/sound-lab.tsx`)
liste chaque rôle avec son geste et son son, un bouton pour l'écouter, « OK / Faux », une
remarque, et un bilan à copier.
