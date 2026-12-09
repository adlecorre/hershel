"""Carte CORRECT / INCORRECT découpée pour remplir tout l'écran.

La carte du jeu (768 × 626) est un fond en dégradé, un mot au milieu et une ville en
silhouette en bas. Pour l'étendre à toute la page, le pipeline en tire :
- le mot et la ville en aplat de couleur sur fond transparent ;
- la ville doublée de son miroir (1536 px), qui se répète sans raccord visible ;
- les couleurs du fond (centre et bord), que la page reprend en dégradé.

Méthode : pour chaque pixel P, avec F la couleur du mot (ou de la ville) et B celle du fond
à cet endroit, l'opacité est la projection de P - B sur F - B. Le fond sous le mot est
interpolé entre les lignes juste au-dessus et juste au-dessous (le vignettage varie
lentement) ; sous la ville, c'est la ligne juste au-dessus.
"""

from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import Image, ImageChops, ImageFilter

VERSION = "card-v1"
# Lignes « vides » laissées autour d'une bande pour lire le fond.
MARGIN = 6
# Écart au fond (0-255) au-delà duquel un pixel appartient au mot ou à la ville.
THRESHOLD = 18
# Une ligne appartient à une bande si plus de 2 % de ses pixels s'écartent du fond.
ROW_SHARE = 0.02
# Opacité minimale gardée dans le recadrage (le bruit de compression est ignoré).
ALPHA_MIN = 24

Color = tuple[int, int, int]


@dataclass
class Bands:
    word: tuple[int, int]
    skyline: int


def _open(png: bytes) -> Image.Image:
    return Image.open(io.BytesIO(png)).convert("RGB")


def _save(image: Image.Image) -> bytes:
    out = io.BytesIO()
    image.save(out, format="PNG")
    return out.getvalue()


def bands(im: Image.Image) -> Bands:
    """Bande du mot (première), début de la ville (deuxième, jusqu'en bas)."""
    w, h = im.size
    smooth = (
        im.resize((w // 8, h // 8), Image.Resampling.BILINEAR)
        .filter(ImageFilter.MedianFilter(7))
        .resize((w, h), Image.Resampling.BILINEAR)
        .filter(ImageFilter.GaussianBlur(8))
    )
    diff = ImageChops.difference(im, smooth).convert("L").load()
    busy = [sum(1 for x in range(w) if diff[x, y] > THRESHOLD) / w > ROW_SHARE for y in range(h)]
    runs: list[tuple[int, int]] = []
    y = 0
    while y < h:
        if busy[y]:
            start = y
            while y < h and busy[y]:
                y += 1
            runs.append((start, y))
        y += 1
    if len(runs) < 2:
        raise ValueError("carte : mot et ville introuvables")
    return Bands(word=runs[0], skyline=runs[1][0])


def _dominant(im: Image.Image, box: tuple[int, int, int, int], far_from: Color) -> Color:
    """Couleur médiane des 10 % de pixels les plus éloignés du fond."""
    region = im.crop(box)
    pixels: list[Color] = list(region.getdata())  # type: ignore[arg-type]
    pixels.sort(key=lambda p: -sum((p[i] - far_from[i]) ** 2 for i in range(3)))
    top = pixels[: max(1, len(pixels) // 10)]
    return (
        sorted(p[0] for p in top)[len(top) // 2],
        sorted(p[1] for p in top)[len(top) // 2],
        sorted(p[2] for p in top)[len(top) // 2],
    )


def _cut(im: Image.Image, y0: int, y1: int, color: Color, background) -> Image.Image:  # noqa: ANN001
    w = im.width
    out = Image.new("RGBA", (w, y1 - y0))
    src = im.load()
    dst = out.load()
    for y in range(y0, y1):
        for x in range(w):
            b = background(x, y)
            p = src[x, y]
            fb = (color[0] - b[0], color[1] - b[1], color[2] - b[2])
            n2 = fb[0] ** 2 + fb[1] ** 2 + fb[2] ** 2 or 1
            a = ((p[0] - b[0]) * fb[0] + (p[1] - b[1]) * fb[1] + (p[2] - b[2]) * fb[2]) / n2
            dst[x, y - y0] = (*color, round(max(0.0, min(1.0, a)) * 255))
    return out


def _trim(image: Image.Image, keep_width: bool = False) -> Image.Image:
    alpha = image.getchannel("A").point(lambda v: 255 if v >= ALPHA_MIN else 0)
    box = alpha.getbbox()
    if box is None:
        return image
    if keep_width:
        return image.crop((0, box[1], image.width, image.height))
    return image.crop(box)


def _word_background(im: Image.Image, b: Bands):  # noqa: ANN202
    top, bottom = max(0, b.word[0] - MARGIN), min(im.height - 1, b.word[1] + MARGIN)
    above = [im.getpixel((x, top)) for x in range(im.width)]
    below = [im.getpixel((x, bottom)) for x in range(im.width)]

    def at(x: int, y: int) -> Color:
        t = (y - top) / (bottom - top)
        return tuple(round(above[x][i] * (1 - t) + below[x][i] * t) for i in range(3))  # type: ignore[return-value]

    return top, bottom, at


def word(png: bytes) -> bytes:
    im = _open(png)
    b = bands(im)
    top, bottom, at = _word_background(im, b)
    mid = (b.word[0] + b.word[1]) // 2
    color = _dominant(im, (0, b.word[0], im.width, b.word[1]), at(im.width // 2, mid))
    return _save(_trim(_cut(im, top, bottom, color, at)))


def skyline(png: bytes) -> bytes:
    im = _open(png)
    b = bands(im)
    top = max(0, b.skyline - MARGIN)
    row = [im.getpixel((x, top)) for x in range(im.width)]
    bottom_box = (0, im.height - 26, im.width, im.height)
    color = _dominant(im, bottom_box, row[im.width // 2])
    cut = _trim(_cut(im, top, im.height, color, lambda x, _y: row[x]), keep_width=True)
    doubled = Image.new("RGBA", (cut.width * 2, cut.height))
    doubled.paste(cut, (0, 0))
    doubled.paste(cut.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (cut.width, 0))
    return _save(doubled)


def colors(png: bytes) -> dict[str, str]:
    """Couleurs du fond : au centre (derrière le mot) et dans les coins."""
    im = _open(png)
    b = bands(im)
    _top, _bottom, at = _word_background(im, b)
    center = at(im.width // 2, (b.word[0] + b.word[1]) // 2)
    edge = im.getpixel((MARGIN, MARGIN))
    return {"center": _hex(center), "edge": _hex(edge)}


def _hex(c: Color) -> str:
    return f"#{c[0]:02x}{c[1]:02x}{c[2]:02x}"
