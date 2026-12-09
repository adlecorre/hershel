from __future__ import annotations

import struct
import zipfile

import pytest

from pipeline.common.cri import acb_tracks, hca_info, read_afs2, read_utf


def utf_table() -> bytes:
    """Table @UTF minimale : 1 colonne u16 par ligne (« Id »), 2 lignes, nom « T »."""
    strings = b"T\0Id\0"
    cols = bytes([0x52]) + struct.pack(">I", 2)  # par ligne, u16, nom à l'octet 2
    rows = struct.pack(">HH", 7, 9)
    rows_off = 24 + len(cols)
    str_off = rows_off + len(rows)
    data_off = str_off + len(strings)
    head = struct.pack(">HHIIIHHI", 1, rows_off, str_off, data_off, 0, 1, 2, 2)
    body = head + cols + rows + strings
    return b"@UTF" + struct.pack(">I", len(body)) + body


def test_utf_synthetique() -> None:
    t = read_utf(utf_table())
    assert t.name == "T"
    assert t.rows == [{"Id": 7}, {"Id": 9}]


def test_afs2_synthetique() -> None:
    # 2 fichiers, identifiants 16 bits, décalages 32 bits, alignement 4
    head = b"AFS2" + bytes([1, 4]) + struct.pack("<HIHH", 2, 2, 4, 0)
    ids = struct.pack("<HH", 3, 5)
    start = 16 + 4 + 12
    offs = struct.pack("<III", start, start + 3, start + 4 + 2)
    buf = head + ids + offs + b"abc\0de"
    assert read_afs2(buf).files == {3: b"abc", 5: b"de"}


def test_pas_hca() -> None:
    with pytest.raises(ValueError):
        hca_info(b"RIFF....")


def test_musique_du_jeu(apk: zipfile.ZipFile) -> None:
    tracks = acb_tracks(
        apk.read("assets/data/sound/bgm.acb"), apk.read("assets/data/sound/bgm.awb")
    )
    assert len(tracks) == 19
    puzzle = tracks["BGM_003"]
    # La boucle de l'index et celle de l'en-tête HCA concordent, délai retiré :
    # blocs 189 à 2439 de 1024 échantillons, délai 1389, fin de boucle = fin du morceau.
    assert (puzzle.rate, puzzle.delay, puzzle.samples) == (48000, 1389, 2496254)
    assert puzzle.loop == (189 * 1024 + 128 - 1389, 2496254)
    assert hca_info(puzzle.stream).loop_blocks == (189, 2439)
    menu = tracks["BGM_009"]
    assert menu.loop is None and menu.delay == 128 and menu.samples == 6230735


def test_bruitages_awb_integre(apk: zipfile.ZipFile) -> None:
    # se.acb n'a pas de .awb à côté : l'archive est dans la colonne AwbFile.
    se = acb_tracks(apk.read("assets/data/sound/se.acb"))
    assert len(se) >= 140 and all(t.rate == 48000 for t in se.values())
    voices = acb_tracks(apk.read("assets/data-EU/sound/sp.acb"))
    assert "SP_000" in voices
