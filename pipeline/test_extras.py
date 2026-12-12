import io
from pathlib import Path

from PIL import Image

from pipeline import extras


def _png(im: Image.Image) -> bytes:
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def test_fond_noir_detoure_sans_toucher_les_contours() -> None:
    # Fond noir, un carré doré cerné de brun sombre, et un trou noir au milieu du carré.
    im = Image.new("RGB", (40, 40), (0, 0, 0))
    for x in range(10, 30):
        for y in range(10, 30):
            im.putpixel((x, y), (60, 30, 10) if x in (10, 29) or y in (10, 29) else (230, 180, 60))
    im.putpixel((20, 20), (0, 0, 0))
    out = Image.open(io.BytesIO(extras.logo_webp(_png(im)))).convert("RGBA")
    assert out.getpixel((0, 0))[3] == 0  # fond retiré
    assert out.getpixel((10, 20))[3] == 255  # contour gardé
    assert out.getpixel((20, 20))[3] == 255  # noir enfermé dans le dessin : gardé


def test_logo_deja_transparent_inchange(tmp_path: Path) -> None:
    src = tmp_path / "src" / "logos"
    src.mkdir(parents=True)
    im = Image.new("RGBA", (8, 8), (0, 0, 0, 0))
    im.putpixel((4, 4), (200, 100, 50, 255))
    (src / "jeu.png").write_bytes(_png(im))
    assert extras.build(tmp_path / "out", tmp_path / "src") == 1
    out = Image.open(tmp_path / "out" / "extras" / "logos" / "jeu.webp").convert("RGBA")
    assert out.getpixel((0, 0))[3] == 0 and out.getpixel((4, 4))[3] == 255
    # Source retirée : le logo produit disparaît aussi.
    (src / "jeu.png").unlink()
    assert extras.build(tmp_path / "out", tmp_path / "src") == 0
    assert not (tmp_path / "out" / "extras" / "logos" / "jeu.webp").exists()
