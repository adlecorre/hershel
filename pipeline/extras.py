"""Images du jeu fournies à la main, hors de l'APK : extras/ -> generated/extras/.

Comme l'APK, extras/ n'est jamais commité (.gitignore) : les images restent celles de
Level-5. Pour l'instant, les logos des jeux (`extras/logos/<id du jeu>.png`), affichés sur
les affiches du choix des jeux. Un logo posé sur un fond noir opaque est détouré : le noir
relié aux bords devient transparent, sans toucher aux contours sombres des lettres.
"""

from __future__ import annotations

import io
from collections import deque
from pathlib import Path

from PIL import Image

from pipeline.apk import ROOT

EXTRAS = ROOT / "extras"
# Noir du fond : composante la plus forte sous ce seuil.
BLACK = 28


def _key_black(im: Image.Image) -> Image.Image:
    """Rend transparent le fond noir relié aux bords (parcours en largeur)."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    if not all(c[3] > 250 and max(c[:3]) < BLACK for c in corners):
        return rgba
    seen = bytearray(w * h)
    queue = deque((x, y) for x in range(w) for y in (0, h - 1))
    queue.extend((x, y) for y in range(h) for x in (0, w - 1))
    while queue:
        x, y = queue.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        r, g, b, _ = px[x, y]
        if max(r, g, b) >= BLACK:
            continue
        px[x, y] = (r, g, b, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                queue.append((nx, ny))
    return rgba


def logo_webp(png: bytes) -> bytes:
    im = _key_black(Image.open(io.BytesIO(png)))
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=90, method=6)
    return buf.getvalue()


def build(out_root: Path, src: Path = EXTRAS) -> int:
    """Convertit les logos présents ; retire ceux dont la source a disparu. Renvoie le
    nombre de logos écrits."""
    out = out_root / "extras" / "logos"
    sources = sorted((src / "logos").glob("*.png")) if (src / "logos").is_dir() else []
    out.mkdir(parents=True, exist_ok=True)
    keep = set()
    for path in sources:
        target = out / f"{path.stem}.webp"
        data = logo_webp(path.read_bytes())
        if not target.exists() or target.read_bytes() != data:
            target.write_bytes(data)
        keep.add(target.name)
    for old in out.glob("*.webp"):
        if old.name not in keep:
            old.unlink()
    return len(sources)
