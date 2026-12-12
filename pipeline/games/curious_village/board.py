"""Panneau de progression du menu du jeu (`bg/menutop2`), sans le bois autour.

Le fond de 768 × 626 montre un panneau encadré sur des planches. Mesuré sur la ligne
y = 300 et la colonne x = 384 : le cadre clair va de x = 64 à 703 et de y = 57 à 623 ; au
dehors, le bois sombre. On garde le panneau seul (640 × 567), libellés traduits compris.

Recomposé avec ses propres morceaux (demandé le 13/12/2026), sans rien dessiner :
- la case « Score total » est trop haute pour un nombre de 4 chiffres : la bande de bois
  uni y = 100 à 140 de la colonne de droite (x = 250 à 625) passe dans la case « Temps de
  jeu », entre son titre et ses valeurs (y = 340). La colonne garde sa hauteur ;
- la case « Position actuelle » (y = 389 à 478, ombre et marge comprises) est retirée : le site
  n'en a pas l'usage. Reste 640 × 478 ;
- « Énigmes découvertes » devient « Énigmes tentées » (panneau français seulement) : le
  mot est recomposé avec les lettres du panneau lui-même (t, e, é, s de « découvertes »,
  n de « Enigmes »), posées sur le bois de la même case.
"""

from __future__ import annotations

import io

from PIL import Image

VERSION = "board-v3"
BOX = (64, 57, 704, 624)
# Colonne de droite et bande déplacée (coordonnées dans le panneau découpé).
RIGHT = (250, 625)
BAND = (100, 140)
INSERT_AT = 340
# Case « Position actuelle », retirée.
PLACE = (389, 478)


# Libellé « Enigmes découvertes » (case de gauche, en bas) : ligne 1 y = 236 à 256, ligne 2
# y = 255 à 284. Intérieur de la case : x = 37 à 237.
LINE1 = (70, 236, 240, 256)
LINE2 = (70, 255, 240, 284)
INSIDE = (37, 238)
# Début (x) de chaque lettre de « découvertes », relevé sur le panneau français : sert à
# le reconnaître (é a deux morceaux : lettre et accent).
DECOUVERTES = (75, 92, 97, 107, 122, 139, 154, 169, 185, 195, 206, 221)
# Bois de remplacement : les rangées juste sous le texte (même teinte).
WOOD_DY = 26
GAP = 4
# D'une ligne à l'autre (hauteur d'x : y = 239 à 252, puis 267 à 280).
LINE_DY = 28

Pixel = tuple[int, int, int]


def _cream(p: Pixel) -> bool:
    r, g, b = p[:3]
    return r > 200 and g > 190 and b > 165 and r - b < 60


def _wood(p: Pixel) -> bool:
    r, g, b = p[:3]
    return r > 150 and r - b > 45


def _blobs(px, box: tuple[int, int, int, int]) -> list[set[tuple[int, int]]]:  # noqa: ANN001
    """Taches crème (le remplissage de chaque lettre), de gauche à droite."""
    x0, y0, x1, y1 = box
    seen: set[tuple[int, int]] = set()
    out: list[set[tuple[int, int]]] = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (x, y) in seen or not _cream(px[x, y]):
                continue
            stack, blob = [(x, y)], set()
            seen.add((x, y))
            while stack:
                a, b = stack.pop()
                blob.add((a, b))
                for da in (-1, 0, 1):
                    for db in (-1, 0, 1):
                        n = (a + da, b + db)
                        inside = x0 <= n[0] < x1 and y0 <= n[1] < y1
                        if inside and n not in seen and _cream(px[n]):
                            seen.add(n)
                            stack.append(n)
            if len(blob) > 8:
                out.append(blob)
    return sorted(out, key=lambda b: min(p[0] for p in b))


def _glyph(px, blobs: list[set[tuple[int, int]]], dy: int = 0):  # noqa: ANN001, ANN202
    """Une lettre : son remplissage, et son contour (3 px autour, hors bois et hors crème)."""
    fill = set().union(*blobs)
    x0 = min(p[0] for p in fill)
    ink = {
        (x + a, y + b)
        for x, y in fill
        for a in range(-3, 4)
        for b in range(-3, 4)
        # Contour seulement : la crème d'une lettre voisine resterait en miettes.
        if not _wood(px[x + a, y + b]) and ((x + a, y + b) in fill or not _cream(px[x + a, y + b]))
    }
    pixels = {(x - x0, y + dy): px[x, y] for x, y in ink}
    return pixels, {(x - x0, y + dy) for x, y in fill}, max(p[0] for p in fill) - x0


def _tentees(panel: Image.Image) -> None:
    px = panel.load()
    line2 = [b for b in _blobs(px, LINE2) if min(p[0] for p in b) < INSIDE[1]]
    starts = {min(p[0] for p in b): b for b in line2}
    if tuple(x for x in sorted(starts) if x in DECOUVERTES) != DECOUVERTES:
        return  # pas le panneau français : on n'y touche pas
    line1 = {min(p[0] for p in b): b for b in _blobs(px, LINE1)}
    t = _glyph(px, [starts[195]])
    e = _glyph(px, [starts[206]])
    s = _glyph(px, [starts[221]])
    e_acute = _glyph(px, [starts[92], starts[97]])
    n = _glyph(px, [line1[92]], dy=LINE_DY)
    word = [t, e, n, t, e_acute, e, s]
    src = panel.copy().load()
    # La ligne 2 effacée par le bois juste dessous ; la boucle du g de la ligne 1 reste.
    top = LINE2[1] + 4
    for y in range(top, LINE2[3] + 1):
        for x in range(*INSIDE):
            if y == top and 114 <= x <= 131:
                continue
            px[x, y] = src[x, y + WOOD_DY]
    x = DECOUVERTES[0]
    places = []
    for g in word:
        places.append(x)
        x += g[2] + GAP
    # Contours d'abord, remplissages ensuite : les lettres se touchent comme dans le jeu.
    for (pixels, _, _), x0 in zip(word, places, strict=True):
        for (a, b), c in pixels.items():
            px[x0 + a, b] = c
    for (pixels, fill, _), x0 in zip(word, places, strict=True):
        for a, b in fill:
            px[x0 + a, b] = pixels[(a, b)]


def board(png: bytes) -> bytes:
    im = Image.open(io.BytesIO(png))
    if im.size != (768, 626):
        raise ValueError(f"panneau inattendu : {im.size}")
    panel = im.crop(BOX)
    w, h = panel.size
    x0, x1 = RIGHT
    col = panel.crop((x0, 0, x1, h))
    # Bandes de la colonne dans leur nouvel ordre : le bois uni du score descend dans
    # la case du temps de jeu.
    parts = [(0, BAND[0]), (BAND[1], INSERT_AT), BAND, (INSERT_AT, h)]
    y = 0
    for top, bottom in parts:
        panel.paste(col.crop((0, top, x1 - x0, bottom)), (x0, y))
        y += bottom - top
    out = Image.new(panel.mode, (w, h - (PLACE[1] - PLACE[0])))
    out.paste(panel.crop((0, 0, w, PLACE[0])), (0, 0))
    out.paste(panel.crop((0, PLACE[1], w, h)), (0, PLACE[0]))
    _tentees(out)
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return buf.getvalue()
