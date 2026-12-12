import io
import zipfile

import pytest
from PIL import Image

from pipeline.games.curious_village import counter


@pytest.mark.parametrize("lang", ["fr", "en", "de", "es", "it"])
def test_plus_de_bande_jaune(apk: zipfile.ZipFile, lang: str) -> None:
    src = apk.read(f"assets/data-{lang}/bg/cup_bg.png")
    im = Image.open(io.BytesIO(counter.counter(src))).convert("RGB")
    assert im.size == counter.SIZE
    yellow = [
        (x, y)
        for y in range(counter.Y0 - 3, counter.Y1 + 3)
        for x in range(counter.X0 - 3, counter.X1 + 3)
        if counter._yellow(im.getpixel((x, y)))
    ]
    assert yellow == []
    # Le reste du fond est intact.
    before = Image.open(io.BytesIO(src)).convert("RGB")
    for x, y in [(384, 100), (194, 400), (384, 300), (20, 450), (384, 540)]:
        assert im.getpixel((x, y)) == before.getpixel((x, y))
