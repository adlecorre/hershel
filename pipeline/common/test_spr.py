from __future__ import annotations

import io
import struct
import zipfile

import pytest
from PIL import Image

from pipeline.common.spr import Frame, SprError, parse


def build(frames: list[tuple[int, int, int, int]], names: list[str]) -> bytes:
    out = struct.pack("<I", len(frames))
    out += b"".join(struct.pack("<4H", *f) for f in frames)
    out += b"\0" * 30 + struct.pack("<I", len(names))
    out += b"".join(n.encode().ljust(30, b"\0") for n in names)
    return out + b"\0" * 8


def test_synthetique() -> None:
    sprite = parse(build([(0, 0, 10, 20), (10, 0, 10, 20)], ["Create an Animation", "1"]))
    assert sprite.frames == [Frame(0, 0, 10, 20), Frame(10, 0, 10, 20)]
    assert sprite.animations == ["Create an Animation", "1"]


def test_tronque() -> None:
    with pytest.raises(SprError):
        parse(b"\x02\x00\x00\x00\x00")


def test_tous_les_spr_de_l_apk(apk: zipfile.ZipFile) -> None:
    names = [n for n in apk.namelist() if n.endswith(".spr")]
    assert len(names) > 1000
    for name in names:
        sprite = parse(apk.read(name))
        png = name.removesuffix(".spr") + ".png"
        if png not in apk.namelist():
            continue
        with Image.open(io.BytesIO(apk.read(png))) as sheet:
            for f in sprite.frames:
                assert f.x + f.width <= sheet.width and f.y + f.height <= sheet.height, name


def test_manivelle_enigme_23(apk: zipfile.ZipFile) -> None:
    sprite = parse(apk.read("assets/data/ani/q23_gear.spr"))
    assert sprite.frames == [
        Frame(0, 0, 255, 240),
        Frame(255, 0, 255, 240),
        Frame(0, 240, 255, 240),
        Frame(255, 240, 255, 240),
    ]
    assert sprite.animations == ["Create an Animation", "1", "2", "3", "4"]
    assert [a.frames for a in sprite.sequences] == [[], [0], [1], [2], [3]]


def test_pieces_du_taquin(apk: zipfile.ZipFile) -> None:
    # Énigme 80 : la voiture du professeur (« car ») est l'image 120×60 aux flèches jaunes.
    sprite = parse(apk.read("assets/data/ani/slidepuzzle.spr"))
    car = sprite.animation("car")
    assert car is not None and car.frames == [7]
    assert sprite.frames[7] == Frame(0, 160, 120, 60)
    touch = parse(apk.read("assets/data/ani/touch_icon.spr")).animation("New Animation")
    assert touch is not None
    assert (touch.frames, touch.next) == ([1, 2, 3, 0], [1, 2, 3, 3])
