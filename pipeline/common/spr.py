"""Décodeur partiel du format de sprite .spr de Level-5 (planche PNG associée).

Structure (hypothèse vérifiée sur les 1 135 .spr de l'APK, voir docs/mechanics/spr.md) :
- u32 nombre d'images ;
- pour chaque image : u16 x, u16 y, u16 largeur, u16 hauteur (rectangle dans la planche) ;
- 30 octets inconnus (toujours nuls) ;
- u32 nombre d'animations, puis un nom de 30 octets (ASCII, terminé par \\0) par animation ;
- pour chaque animation : u32 n, puis trois tableaux de n u32 : étape suivante, durée
  (60 le plus souvent), indice d'image. Hypothèse vérifiée : sur les 1 135 .spr, tous les
  indices d'image existent ; `q23_gear` (vues 1 à 4 -> images 0 à 3), `touch_icon`
  (étapes 1, 2, 3, 3 : avance puis reste sur la dernière).
- la suite (souvent 4 octets nuls, parfois plus) : non décodée.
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
class Animation:
    name: str
    frames: list[int]  # indices dans Sprite.frames
    durations: list[int]
    next: list[int]  # étape suivante de chaque étape


@dataclass(frozen=True)
class Sprite:
    frames: list[Frame]
    sequences: list[Animation]

    @property
    def animations(self) -> list[str]:
        return [a.name for a in self.sequences]

    def animation(self, name: str) -> Animation | None:
        return next((a for a in self.sequences if a.name == name), None)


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
        p += NAME_SIZE * anim_count
        sequences = []
        for name in names:
            (n,) = struct.unpack_from("<I", data, p)
            if n > 4096:
                raise SprError(f"animation « {name} » : {n} étapes")
            steps, durations, indices = (
                list(struct.unpack_from(f"<{n}I", data, p + 4 + 4 * n * j)) for j in range(3)
            )
            p += 4 + 12 * n
            if any(i >= count for i in indices):
                raise SprError(f"animation « {name} » : image hors de la planche")
            sequences.append(Animation(name, indices, durations, steps))
    except struct.error as error:
        raise SprError(f"fichier tronqué : {error}") from error
    return Sprite(frames, sequences)
