import io
import zipfile

from PIL import Image

from pipeline.games.curious_village import emblem


def test_chapeau_decoupe(apk: zipfile.ZipFile) -> None:
    im = Image.open(io.BytesIO(emblem.emblem(apk.read("assets/data/bg/picarat_bg_wifi.png"))))
    alpha = im.getchannel("A")
    # Recadré sur le cercle (diamètre ≈ 340 px sur le fond de 768 × 626), presque carré.
    assert 320 < im.width < 370 and abs(im.width - im.height) < 8
    # Coins hors du cercle : vides (le vignettage du fond n'y entre pas).
    for corner in [(0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)]:
        assert alpha.getpixel(corner) == 0
    # Le chapeau plein au centre, le fond vide entre le chapeau et le cercle.
    assert alpha.getpixel((im.width // 2, im.height // 2)) == 255
    assert alpha.getpixel((im.width // 6, im.height // 2)) == 0
