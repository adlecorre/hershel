"""Icônes du site (onglet, écran d'accueil du téléphone) : le haut-de-forme du jeu.

Le chapeau est celui du bouton « Débuter » (`ani/startbutton.png`, deux états empilés) :
colonnes 12 à 42 de l'état du haut, comme l'icône du bouton Jouer du site
(web/src/ui/theatre/scene.tsx). En PNG : c'est le format d'icône que tous les navigateurs
acceptent.
"""

from __future__ import annotations

import io

from PIL import Image

VERSION = "favicon-v1"

HAT_X = 12
HAT_W = 31
# Fond opaque de l'icône d'écran d'accueil (iOS remplit la transparence de noir) : le brun
# sombre de la scène du site.
TOUCH_BACKGROUND = (42, 20, 8, 255)


def _hat(png: bytes) -> Image.Image:
    im = Image.open(io.BytesIO(png)).convert("RGBA")
    hat = im.crop((HAT_X, 0, HAT_X + HAT_W, im.height // 2))
    box = hat.getchannel("A").getbbox()
    if box is None:
        raise ValueError("startbutton : pas de chapeau à l'endroit attendu")
    return hat.crop(box)


def _square(im: Image.Image, side: int, background: tuple[int, int, int, int]) -> Image.Image:
    """Image centrée dans un carré, agrandie au plus grand multiple entier qui y tient."""
    scale = max(1, side // max(im.size))
    big = im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)
    if max(big.size) > side:
        ratio = side / max(big.size)
        big = big.resize(
            (round(big.width * ratio), round(big.height * ratio)), Image.Resampling.LANCZOS
        )
    out = Image.new("RGBA", (side, side), background)
    out.alpha_composite(big, ((side - big.width) // 2, (side - big.height) // 2))
    return out


def _png(im: Image.Image) -> bytes:
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def icons(png: bytes) -> dict[str, bytes]:
    """Fichiers à poser à la racine des données du jeu : nom -> PNG."""
    hat = _hat(png)
    return {
        "favicon-32.png": _png(_square(hat, 32, (0, 0, 0, 0))),
        "apple-touch-icon.png": _png(_square(hat, 180, TOUCH_BACKGROUND)),
    }
