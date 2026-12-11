"""Chapeau de Layton dans son cercle, découpé du fond des picarats du jeu.

`bg/picarat_bg_wifi.png` porte l'emblème seul (sans texte) : une teinte unie, plus
sombre que le fond jaune. On en fait un masque (blanc, opacité = part de la teinte de
l'emblème), recadré sur l'emblème ; le site le colore en CSS.
"""

from __future__ import annotations

import io

from PIL import Image

VERSION = "emblem-v2"

EMBLEM = (216, 184, 104)
BACKGROUND = (244, 224, 136)
# Pixels comptés dans l'emblème pour le recadrage : à moins de cet écart de sa teinte, et
# loin des bords, que le vignettage du fond assombrit jusqu'à la teinte de l'emblème.
NEAR = 12
CENTER = 0.32
MARGIN = 4


def _alpha(rgb: tuple[int, int, int]) -> int:
    """Part de l'emblème dans le pixel : 0 sur le fond, 255 sur l'emblème (bords lissés)."""
    # Le bleu sépare le mieux les deux teintes (136 contre 104).
    t = (BACKGROUND[2] - rgb[2]) / (BACKGROUND[2] - EMBLEM[2])
    return round(max(0.0, min(1.0, t)) * 255)


def _ring_inner(alpha: Image.Image) -> float:
    """Rayon intérieur du cercle : sur la ligne du milieu, du bord vers le centre, la fin
    du trait du cercle."""
    y, cx = alpha.height // 2, alpha.width / 2
    x = alpha.width - 1
    while x > cx and alpha.getpixel((x, y)) < 128:
        x -= 1
    while x > cx and alpha.getpixel((x, y)) >= 128:
        x -= 1
    if x <= cx:
        raise ValueError("cercle de l'emblème introuvable")
    return x + 0.5 - cx


def hat(png: bytes) -> bytes:
    """Le chapeau seul : l'emblème sans son cercle, recadré au plus juste."""
    im = Image.open(io.BytesIO(emblem(png)))
    alpha = im.getchannel("A")
    # Un peu en deçà du bord intérieur : son lissage ne laisse pas d'arc autour du chapeau.
    r = _ring_inner(alpha) - 3
    cx, cy = im.width / 2, im.height / 2
    alpha.putdata(
        [
            a if (i % im.width + 0.5 - cx) ** 2 + (i // im.width + 0.5 - cy) ** 2 <= r**2 else 0
            for i, a in enumerate(alpha.getdata())
        ]
    )
    im.putalpha(alpha)
    box = alpha.getbbox()
    if box is None:
        raise ValueError("chapeau introuvable")
    buf = io.BytesIO()
    im.crop(box).save(buf, "PNG")
    return buf.getvalue()


def emblem(png: bytes) -> bytes:
    im = Image.open(io.BytesIO(png)).convert("RGB")
    cx, cy, reach = im.width / 2, im.height / 2, CENTER * min(im.size)
    near = [
        (x, y)
        for y in range(im.height)
        for x in range(im.width)
        if (x - cx) ** 2 + (y - cy) ** 2 < reach**2
        and sum(abs(c - e) for c, e in zip(im.getpixel((x, y)), EMBLEM, strict=True)) < NEAR
    ]
    if not near:
        raise ValueError("emblème introuvable")
    x0 = max(0, min(x for x, _ in near) - MARGIN)
    y0 = max(0, min(y for _, y in near) - MARGIN)
    x1 = min(im.width, max(x for x, _ in near) + MARGIN + 1)
    y1 = min(im.height, max(y for _, y in near) + MARGIN + 1)
    crop = im.crop((x0, y0, x1, y1))
    # Hors du cercle (coins du recadrage) : rien, même si le fond s'y assombrit.
    r = min(crop.size) / 2
    mx, my = crop.width / 2, crop.height / 2
    mask = Image.new("L", crop.size)
    mask.putdata(
        [
            _alpha(p)
            if (i % crop.width + 0.5 - mx) ** 2 + (i // crop.width + 0.5 - my) ** 2 <= r**2
            else 0
            for i, p in enumerate(crop.getdata())
        ]
    )
    out = Image.new("RGBA", crop.size, (255, 255, 255, 0))
    out.putalpha(mask)
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return buf.getvalue()
