"""Séquence de jugement (après une réponse), lue dans le code natif du jeu.

`QuestionEndObject::Do` puis `DoJudgeEvent` dans `lib/arm64-v8a/libll1.so` : listes
d'images, attentes en trames (60 par seconde), sons. Les tables sont recopiées ici avec
leur adresse ; leur lecture est détaillée dans docs/judgement.md.
"""

from __future__ import annotations

import io
from typing import Any

from PIL import Image

TICK_MS = 1000 / 60

# Images par issue (0xf89e8 et 0xf8a30) ; 0 = fondu au noir entre deux plans. L'échec
# commence par les deux premiers plans de la réussite.
FRAMES: dict[str, list[int]] = {
    "correct": [1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0, 10, 11, 12, 13, 0],
    "wrong": [1, 2, 3, 0, 4, 5, 6, 0, 107, 108, 109, 0, 110, 111, 112, 113, 0],
}
# Attente après chaque position de la liste, en trames (0xf8a78) ; une image reste en
# plus une trame à l'écran (celle de son affichage).
WAITS = [2, 2, 6, 0, 2, 2, 6, 0, 2, 2, 6, 8, 2, 1, 1, 20, 0]
# Avant chaque fondu au noir, la dernière image reste 6 trames (WaitVSync(6)).
HOLD_BEFORE_BLACK = 6
# Chaque plan part du noir : luminosité -16, +7 par trame (-16, -9, -2, 0).
FADE_IN_TICKS = 4
# Carte CORRECT / INCORRECT (traduite).
CARD = {"correct": 14, "wrong": 114}
# Son lancé à la première image de la pose finale (10 ou 110), table 0xf8ac0.
POSE_SOUND = {"correct": "SE_032", "wrong": "SE_033"}
POSE_FRAMES = {10, 110}
# Au début : la musique baisse jusqu'au silence en 105 trames, et SE_031 part.
START_SOUND = "SE_031"
MUSIC_FADE_TICKS = 105
# DoCorrectSequence / DoWrongSequence : 22 trames après la carte, une réplique au hasard
# parmi trois (tables 0xf89da et 0xf89e0 ; Luke : +3). Identifiées à l'écoute.
VOICE_DELAY_TICKS = 22
VOICES: dict[str, dict[str, list[str]]] = {
    "layton": {"correct": ["SP_009", "SP_010", "SP_011"], "wrong": ["SP_015", "SP_016", "SP_017"]},
    "luke": {"correct": ["SP_012", "SP_013", "SP_014"], "wrong": ["SP_018", "SP_019", "SP_020"]},
}
# LoadStartSPSound : une réplique de délibération au hasard parmi trois (table [3..8],
# Luke : +3). Identifiées à l'écoute (docs/audio.md). La version HD n'appelle jamais cette
# fonction : le portage les joue au lancement de la séquence (choix du portage).
DELIBERATION: dict[str, list[str]] = {
    "layton": ["SP_003", "SP_004", "SP_005"],
    "luke": ["SP_006", "SP_007", "SP_008"],
}
SIDES = {"layton": "l", "luke": "r"}
# Paramètre d'énigme : qui juge (commandes de script PuzzleSolverLayton / PuzzleSolverLuke).
# 101 n'apparaît dans aucune énigme : Layton par défaut (hypothèse).
OP_SOLVER = {101: "layton", 102: "luke"}


def frame_name(side: str, n: int) -> str:
    return f"bg/judge_{side}{n}_bg.png"


def sound_role(cue: str) -> str:
    """Rôle d'un son de la séquence dans `game.sounds` (le nom de la cue, en minuscules)."""
    return cue.lower()


def ms(ticks: float) -> float:
    return round(ticks * TICK_MS, 1)


def sequence(character: str, outcome: str) -> dict[str, Any]:
    """Étapes de la séquence (durées en ms), carte, sons et voix."""
    side = SIDES[character]
    steps: list[dict[str, Any]] = []
    from_black = True
    for i, n in enumerate(FRAMES[outcome]):
        if n == 0:
            if steps:
                steps[-1]["ms"] = ms(steps[-1]["ticks"] + HOLD_BEFORE_BLACK)
            if WAITS[i]:
                steps.append({"ms": ms(WAITS[i]), "ticks": WAITS[i]})
            from_black = True
            continue
        ticks = 1 + WAITS[i]
        step: dict[str, Any] = {"frame": frame_name(side, n), "ms": ms(ticks), "ticks": ticks}
        if from_black:
            step["fadeIn"] = ms(FADE_IN_TICKS)
            from_black = False
        if n in POSE_FRAMES:
            step["sound"] = sound_role(POSE_SOUND[outcome])
        steps.append(step)
    for s in steps:
        del s["ticks"]
    return {
        "steps": steps,
        "card": frame_name(side, CARD[outcome]),
        "start": sound_role(START_SOUND),
        "musicFade": ms(MUSIC_FADE_TICKS),
        "voices": [sound_role(v) for v in VOICES[character][outcome]],
        "startVoices": [sound_role(v) for v in DELIBERATION[character]],
        "voiceDelay": ms(VOICE_DELAY_TICKS),
    }


# Un pixel plus clair que ce seuil (luminance 0-255) appartient au personnage : le fond
# des plans est noir, au bruit près.
CONTENT_THRESHOLD = 14


def content_box(png: bytes) -> list[float]:
    """Zone occupée par le personnage : [x, y, largeur, hauteur] en fractions de l'image.

    Le front s'en sert pour cadrer les plans sur un écran large (docs/judgement.md).
    """
    im = Image.open(io.BytesIO(png)).convert("L")
    mask = im.point(lambda v: 255 if v > CONTENT_THRESHOLD else 0)
    x0, y0, x1, y1 = mask.getbbox() or (0, 0, im.width, im.height)
    w, h = im.width, im.height
    return [round(x0 / w, 4), round(y0 / h, 4), round((x1 - x0) / w, 4), round((y1 - y0) / h, 4)]


def files(seq: dict[str, Any]) -> list[str]:
    return [s["frame"] for s in seq["steps"] if "frame" in s] + [seq["card"]]


def cues() -> set[str]:
    """Toutes les cues de la séquence (bruitages et voix)."""
    out = {START_SOUND, *POSE_SOUND.values()}
    for voices in DELIBERATION.values():
        out.update(voices)
    for by_outcome in VOICES.values():
        for v in by_outcome.values():
            out.update(v)
    return out


def solver(opcodes: set[int]) -> str | None:
    for op, who in OP_SOLVER.items():
        if op in opcodes:
            return who
    return None
