from __future__ import annotations

import io

import pytest
from PIL import Image

from pipeline.games.curious_village import favicon


def _button() -> bytes:
    """Bouton factice 205 × 80 : un chapeau rouge (colonnes 14-39, lignes 5-34) en haut,
    du texte à droite (colonne 50 et plus), l'état « appuyé » en bas."""
    im = Image.new("RGBA", (205, 80), (0, 0, 0, 0))
    for x in range(14, 40):
        for y in range(5, 35):
            im.putpixel((x, y), (200, 40, 20, 255))
    for x in range(50, 200):
        im.putpixel((x, 20), (255, 255, 255, 255))
    for x in range(14, 40):
        im.putpixel((x, 60), (0, 255, 0, 255))
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def test_icons_tailles_et_fond() -> None:
    out = favicon.icons(_button())
    small = Image.open(io.BytesIO(out["favicon-32.png"]))
    touch = Image.open(io.BytesIO(out["apple-touch-icon.png"])).convert("RGBA")
    assert small.size == (32, 32)
    assert touch.size == (180, 180)
    # Petite icône : coins transparents ; grande : fond opaque (iOS).
    assert small.convert("RGBA").getpixel((0, 0))[3] == 0
    assert touch.getpixel((0, 0)) == favicon.TOUCH_BACKGROUND


def test_seul_le_chapeau_est_garde() -> None:
    touch = Image.open(io.BytesIO(favicon.icons(_button())["apple-touch-icon.png"]))
    colors = {c for _, c in touch.convert("RGB").getcolors(180 * 180) or []}
    # Ni le texte (blanc) ni l'état appuyé (vert) : le chapeau et le fond seulement.
    assert (255, 255, 255) not in colors
    assert (0, 255, 0) not in colors
    assert (200, 40, 20) in colors


def test_chapeau_absent() -> None:
    buf = io.BytesIO()
    Image.new("RGBA", (205, 80), (0, 0, 0, 0)).save(buf, "PNG")
    with pytest.raises(ValueError):
        favicon.icons(buf.getvalue())
