import io

from PIL import Image

from pipeline.games.curious_village.thumbnail import SIZE, thumbnail


def _png(w: int, h: int) -> bytes:
    image = Image.new("RGB", (w, h), (10, 20, 30))
    # Bandes de 4 px sur les bords : rognées si l'image est trop large (768×568 perd
    # 7 px de chaque côté pour passer à 240:181).
    for x in range(4):
        for y in range(h):
            image.putpixel((x, y), (255, 0, 0))
            image.putpixel((w - 1 - x, y), (255, 0, 0))
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


def test_format_des_vignettes_du_jeu() -> None:
    small = Image.open(io.BytesIO(thumbnail(_png(768, 568))))
    assert small.size == SIZE


def test_recadrage_au_centre() -> None:
    # 768×568 est plus large que 240:181 : les bords gauche et droit sont rognés.
    small = Image.open(io.BytesIO(thumbnail(_png(768, 568)))).convert("RGB")
    assert small.getpixel((0, 90)) == (10, 20, 30)
