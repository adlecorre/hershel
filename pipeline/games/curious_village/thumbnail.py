"""Vignette de remplacement, tirée du fond de l'énigme.

Le jeu a une illustration d'index (`bg/jiten_qN.png`, 240×181) pour chaque énigme, sauf la
163. Pour celle-ci, le site réduit le fond de l'énigme au même format : recadrage au
centre aux proportions 240:181, puis réduction.
"""

from __future__ import annotations

import io

from PIL import Image

VERSION = "thumb-v1"
SIZE = (240, 181)


def thumbnail(png: bytes) -> bytes:
    image = Image.open(io.BytesIO(png)).convert("RGBA")
    w, h = image.size
    tw, th = SIZE
    if w * th > h * tw:  # trop large : on rogne les côtés
        cw, ch = round(h * tw / th), h
    else:  # trop haut : on rogne en haut et en bas
        cw, ch = w, round(w * th / tw)
    left, top = (w - cw) // 2, (h - ch) // 2
    small = image.crop((left, top, left + cw, top + ch)).resize(SIZE, Image.Resampling.LANCZOS)
    out = io.BytesIO()
    small.save(out, "PNG")
    return out.getvalue()
