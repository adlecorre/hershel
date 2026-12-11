import io
import zipfile

from PIL import Image

from pipeline.games.curious_village import board


def test_panneau_sans_le_bois(apk: zipfile.ZipFile) -> None:
    im = Image.open(io.BytesIO(board.board(apk.read("assets/data-fr/bg/menutop2.png"))))
    im = im.convert("RGB")
    assert im.size == (640, 567)
    # Bords : le cadre clair, plus le bois sombre (rouge > 140 ; le bois est sous 70).
    for x, y in [(0, 243), (639, 243), (320, 0), (320, 566)]:
        assert im.getpixel((x, y))[0] > 140
