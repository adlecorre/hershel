"""Panneau de progression du menu du jeu (`bg/menutop2`), sans le bois autour.

Le fond de 768 × 626 montre un panneau encadré sur des planches. Mesuré sur la ligne
y = 300 et la colonne x = 384 : le cadre clair va de x = 64 à 703 et de y = 57 à 623 ; au
dehors, le bois sombre. On garde le panneau seul (640 × 567), libellés traduits compris.
"""

from __future__ import annotations

import io

from PIL import Image

VERSION = "board-v1"
BOX = (64, 57, 704, 624)


def board(png: bytes) -> bytes:
    im = Image.open(io.BytesIO(png))
    if im.size != (768, 626):
        raise ValueError(f"panneau inattendu : {im.size}")
    buf = io.BytesIO()
    im.crop(BOX).save(buf, "PNG")
    return buf.getvalue()
