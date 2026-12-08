"""Conversion des images PNG du jeu vers des formats web compacts.

Réglages choisis après comparaison visuelle (zoom ×3) et mesures sur de vrais fonds :
- fonds et illustrations : AVIF qualité 60 (format principal) + WebP qualité 85 (secours
  pour les navigateurs sans AVIF). Gain mesuré : environ -90 % par rapport au PNG ;
- sprites (`ani/`) : WebP sans perte. Ils seront découpés en atlas plus tard : une
  compression avec perte risquerait des bavures sur les bords transparents.
"""

from __future__ import annotations

import io
from dataclasses import dataclass

from PIL import Image

# Changer un réglage change cette clé, ce qui invalide le cache et force la reconversion.
SETTINGS_VERSION = "avif-q60-s4/webp-q85-m6/sprite-webp-lossless/v1"

AVIF_OPTIONS = {"format": "AVIF", "quality": 60, "speed": 4}
WEBP_OPTIONS = {"format": "WEBP", "quality": 85, "method": 6}
WEBP_LOSSLESS_OPTIONS = {"format": "WEBP", "lossless": True, "method": 6}


@dataclass(frozen=True)
class Encoded:
    width: int
    height: int
    webp: bytes
    avif: bytes | None


def is_sprite(logical: str) -> bool:
    return logical.startswith("ani/")


def encode(png: bytes, logical: str, crop: tuple[int, int, int, int] | None = None) -> Encoded:
    with Image.open(io.BytesIO(png)) as source:
        image = source.convert("RGBA") if source.mode in ("P", "LA") else source.copy()
    if crop:
        image = image.crop(crop)
    width, height = image.size

    def save(options: dict[str, object]) -> bytes:
        buffer = io.BytesIO()
        image.save(buffer, **options)
        return buffer.getvalue()

    if is_sprite(logical):
        return Encoded(width, height, save(WEBP_LOSSLESS_OPTIONS), None)
    return Encoded(width, height, save(WEBP_OPTIONS), save(AVIF_OPTIONS))
