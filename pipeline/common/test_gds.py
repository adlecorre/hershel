from __future__ import annotations

import struct
import zipfile

import pytest

from pipeline.common.gds import Command, GdsError, parse


def build(*parts: bytes) -> bytes:
    body = b"".join(parts)
    return struct.pack("<I", len(body)) + body


def cmd(op: int) -> bytes:
    return struct.pack("<HH", 0, op)


def i32(v: int) -> bytes:
    return struct.pack("<Hi", 1, v)


def f32(v: float) -> bytes:
    return struct.pack("<Hf", 2, v)


def s(v: str, pad: int = 1) -> bytes:
    raw = v.encode() + b"\0" * pad
    return struct.pack("<HH", 3, len(raw)) + raw


END = struct.pack("<H", 12)


def test_commandes_et_arguments() -> None:
    data = build(cmd(212), i32(406), i32(-3), f32(30.0), s("true"), cmd(27), s("Free Button"), END)
    assert parse(data) == [
        Command(212, [406, -3, 30.0, "true"]),
        Command(27, ["Free Button"]),
    ]


def test_chaine_avec_bourrage() -> None:
    assert parse(build(cmd(1), s("ab", pad=3), END)) == [Command(1, ["ab"])]


def test_marqueurs_hypothetiques_hors_arguments() -> None:
    data = build(cmd(5), struct.pack("<HI", 6, 0x167), struct.pack("<H", 9), i32(1), END)
    assert parse(data) == [Command(5, [1], [(6, 0x167), (9, None)])]


@pytest.mark.parametrize(
    ("data", "message"),
    [
        (b"\x01", "trop court"),
        (struct.pack("<I", 99) + END, "taille annoncée"),
        (build(cmd(1), i32(1)), "fin de fichier"),
        (build(i32(1), END), "avant toute commande"),
        (build(cmd(1), struct.pack("<H", 42), END), "type inconnu 42"),
        (build(cmd(1), END, b"\0\0"), "après la fin"),
    ],
)
def test_erreurs(data: bytes, message: str) -> None:
    with pytest.raises(GdsError, match=message):
        parse(data)


def test_tous_les_gds_de_l_apk(apk: zipfile.ZipFile) -> None:
    names = [n for n in apk.namelist() if n.endswith(".gds")]
    assert len(names) > 1000
    for name in names:
        commands = parse(apk.read(name))
        if "/qscript/" in name:  # les types hypothétiques n'apparaissent pas dans les énigmes
            assert not any(c.markers for c in commands), name


def test_parametres_enigme_2(apk: zipfile.ZipFile) -> None:
    commands = parse(apk.read("assets/data/script/qscript/q2_param.gds"))
    by_op = {c.opcode: c.args for c in commands}
    assert by_op[27] == ["Draw Input2"]
    assert by_op[251] == [0, "59"]
