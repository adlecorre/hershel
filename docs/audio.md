# Audio — musique CRI ADX2

Lecteur : `pipeline/common/cri.py` ; encodage : `pipeline/common/audio.py` (ffmpeg requis,
sinon la musique est ignorée et le site reste jouable). Tests : `pipeline/common/test_cri.py`.

## Fichiers de l'APK
| Fichier | Contenu |
|---|---|
| `data/sound/bgm.acb` | index de la musique : table @UTF (cues, séquences, synthés, formes d'onde, boucles) |
| `data/sound/bgm.awb` | 55 Mo, archive AFS2 de 19 flux HCA (48 kHz, stéréo, **non chiffrés** : bloc `ciph` de type 0) |
| `data/sound/se.acb` | bruitages (flux intégrés à l'index) — non traité |
| `data-EU/sound/sp.acb` | voix — non traité |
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
