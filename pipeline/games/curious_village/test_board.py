import io
import zipfile

from PIL import Image

from pipeline.games.curious_village import board


def test_panneau_sans_le_bois(apk: zipfile.ZipFile) -> None:
    im = Image.open(io.BytesIO(board.board(apk.read("assets/data-fr/bg/menutop2.png"))))
    im = im.convert("RGB")
    assert im.size == (640, 478)
    # Bords : le cadre clair, plus le bois sombre (rouge > 140 ; le bois est sous 70).
    for x, y in [(0, 243), (639, 243), (320, 0), (320, 477)]:
        assert im.getpixel((x, y))[0] > 140


def test_tentees_en_francais_seulement(apk: zipfile.ZipFile, monkeypatch) -> None:  # noqa: ANN001
    fr = apk.read("assets/data-fr/bg/menutop2.png")
    en = apk.read("assets/data-en/bg/menutop2.png")
    with_fr, with_en = board.board(fr), board.board(en)
    monkeypatch.setattr(board, "_tentees", lambda panel: None)
    # Français : « découvertes » est réécrit ; ailleurs, rien ne change.
    assert board.board(fr) != with_fr
    assert board.board(en) == with_en
