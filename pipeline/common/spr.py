"""Décodeur partiel du format de sprite .spr de Level-5 (planche PNG associée).

Structure (hypothèse vérifiée sur les 1 135 .spr de l'APK, voir docs/mechanics/spr.md) :
- u32 nombre d'images ;
- pour chaque image : u16 x, u16 y, u16 largeur, u16 hauteur (rectangle dans la planche) ;
- 30 octets inconnus (toujours nuls) ;
- u32 nombre d'animations, puis un nom de 30 octets (ASCII, terminé par \\0) par animation ;
- données des animations (séquences d'images et durées) : non décodées ici.
"""

from __future__ import annotations

import struct
from dataclasses import dataclass

NAME_SIZE = 30
GAP_SIZE = 30


class SprError(ValueError):
    """Fichier .spr illisible."""


@dataclass(frozen=True)
class Frame:
    x: int
    y: int
    width: int
    height: int


@dataclass(frozen=True)
class Sprite:
    frames: list[Frame]
    animations: list[str]


def parse(data: bytes) -> Sprite:
    try:
        (count,) = struct.unpack_from("<I", data, 0)
        if count > 4096:
            raise SprError(f"nombre d'images invraisemblable : {count}")
        frames = [Frame(*struct.unpack_from("<4H", data, 4 + 8 * i)) for i in range(count)]
        p = 4 + 8 * count + GAP_SIZE
        (anim_count,) = struct.unpack_from("<I", data, p)
        p += 4
        if p + anim_count * NAME_SIZE > len(data):
            raise SprError("noms d'animations hors du fichier")
        names = [
            data[p + NAME_SIZE * i : p + NAME_SIZE * (i + 1)]
            .split(b"\0", 1)[0]
            .decode("ascii", "replace")
            for i in range(anim_count)
        ]
    except struct.error as error:
        raise SprError(f"fichier tronqué : {error}") from error
    return Sprite(frames, names)
