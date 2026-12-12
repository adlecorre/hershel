"""Fond des récipients (`bg/cup_bg`) sans la bande jaune de la consigne.

Le jeu écrit sa consigne (« Touchez un récipient… ») dans une bande jaune peinte sur le
comptoir, (181, 432)–(588, 472) d'après ses pixels. Le site pose la consigne sur le bois
nu (demandé par l'utilisateur) : la bande est recouverte avec le bois du comptoir lui-même,
sans rien dessiner.

Le bois du comptoir est un dégradé vertical, presque sans motif horizontal. Chaque ligne
de la bande prend donc la ligne de bois située juste en dessous (44 px plus bas), dont la
teinte est corrigée : l'écart de couleur entre les deux hauteurs est mesuré sur le bois
qui borde la bande à gauche et à droite.
"""

from __future__ import annotations

import io

from PIL import Image

VERSION = "counter-v1"
SIZE = (768, 568)
# Zone recouverte, bords adoucis de la bande compris (x1 et y1 exclus). La ligne 430,
# ombre sous l'arête du comptoir, est gardée.
X0, X1, Y0, Y1 = 178, 591, 431, 475
# Largeur du bois mesuré de part et d'autre de la zone.
SIDE = 30


def _yellow(c: tuple[int, ...]) -> bool:
    return c[0] > 200 and c[1] > 200 and c[2] < 150


def _mean(px, y: int, xs: list[int]) -> list[float]:  # noqa: ANN001
    cs = [px[x, y] for x in xs]
    return [sum(c[i] for c in cs) / len(cs) for i in range(3)]


def counter(png: bytes) -> bytes:
    im = Image.open(io.BytesIO(png)).convert("RGB")
    if im.size != SIZE:
        raise ValueError(f"fond des récipients inattendu : {im.size}")
    px = im.load()
    if not _yellow(px[(X0 + X1) // 2, (Y0 + Y1) // 2]):
        raise ValueError("bande jaune absente : le fond a changé")
    out = im.copy()
    po = out.load()
    depth = Y1 - Y0
    side = [*range(X0 - SIDE, X0), *range(X1, X1 + SIDE)]
    for y in range(Y0, Y1):
        here, below = _mean(px, y, side), _mean(px, y + depth, side)
        shift = [here[i] - below[i] for i in range(3)]
        for x in range(X0, X1):
            c = px[x, y + depth]
            po[x, y] = tuple(max(0, min(255, round(c[i] + shift[i]))) for i in range(3))
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return buf.getvalue()
