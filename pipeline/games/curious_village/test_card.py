import io
import zipfile

from PIL import Image

from pipeline.games.curious_village import card

CORRECT = "assets/data-fr/bg/judge_l14_bg.png"
WRONG = "assets/data-fr/bg/judge_l114_bg.png"


def _rgba(png: bytes) -> Image.Image:
    return Image.open(io.BytesIO(png))


def test_bandes_et_couleurs(apk: zipfile.ZipFile) -> None:
    im = card._open(apk.read(CORRECT))
    b = card.bands(im)
    # Mot vers le milieu, ville en bas (repéré sur la carte de 768 × 626).
    assert 200 < b.word[0] < b.word[1] < 380 and 420 < b.skyline < 480
    c = card.colors(apk.read(CORRECT))
    assert c["center"] != c["edge"]  # carte jaune vignettée
    flat = card.colors(apk.read(WRONG))
    assert flat["center"] == flat["edge"]  # carte bleu-vert unie


def test_mot_et_ville_detoures(apk: zipfile.ZipFile) -> None:
    word = _rgba(card.word(apk.read(WRONG)))
    assert word.mode == "RGBA" and 400 < word.width < 700 and 90 < word.height < 160
    # Des lettres opaques sur du transparent, avec peu de demi-teintes (les bords).
    alpha = list(word.getchannel("A").getdata())
    clear = sum(v < 30 for v in alpha) / len(alpha)
    solid = sum(v > 225 for v in alpha) / len(alpha)
    assert clear > 0.3 and solid > 0.25 and clear + solid > 0.85
    sky = _rgba(card.skyline(apk.read(CORRECT)))
    assert sky.width == 1536  # doublée de son miroir : se répète sans raccord
    assert sky.getpixel((0, sky.height - 1))[3] > 200 and sky.getpixel((767, 5))[3] < 60
