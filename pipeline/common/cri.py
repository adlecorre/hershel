"""Lecture des formats audio CRI ADX2 (CriWare) : tables @UTF (.acb) et archives AFS2 (.awb).

Voir docs/audio.md. Formats documentés par la communauté (vgmstream, VGAudio) ; ce
module n'en lit que ce dont le pipeline a besoin.
"""

from __future__ import annotations

import struct
from dataclasses import dataclass
from typing import Any

# Types de colonne (4 bits de poids faible) : format struct (gros-boutiste).
_SCALARS = {
    0: ">B",
    1: ">b",
    2: ">H",
    3: ">h",
    4: ">I",
    5: ">i",
    6: ">Q",
    7: ">q",
    8: ">f",
    9: ">d",
}
_STRING, _DATA = 0xA, 0xB
# Stockage (4 bits de poids fort).
_ZERO, _CONSTANT, _PER_ROW, _CONSTANT2 = 0x10, 0x30, 0x50, 0x70


@dataclass
class UtfTable:
    name: str
    rows: list[dict[str, Any]]


def read_utf(buf: bytes, base: int = 0) -> UtfTable:
    """Lit une table @UTF commençant à `base`. Les colonnes « data » restent en octets."""
    if buf[base : base + 4] != b"@UTF":
        raise ValueError("pas une table @UTF")
    o = base + 8  # les décalages sont comptés depuis la fin de l'en-tête (magie + taille)
    _ver, rows_off, str_off, data_off, name_off, ncols, row_w, nrows = struct.unpack_from(
        ">HHIIIHHI", buf, o
    )

    def string(at: int) -> str:
        start = o + str_off + at
        return buf[start : buf.index(b"\0", start)].decode("utf-8", "replace")

    def value(kind: int, at: int) -> tuple[Any, int]:
        if kind in _SCALARS:
            fmt = _SCALARS[kind]
            return struct.unpack_from(fmt, buf, at)[0], struct.calcsize(fmt)
        if kind == _STRING:
            return string(struct.unpack_from(">I", buf, at)[0]), 4
        if kind == _DATA:
            off, size = struct.unpack_from(">II", buf, at)
            start = o + data_off + off
            return buf[start : start + size], 8
        raise ValueError(f"type de colonne inconnu : {kind:#x}")

    cols: list[tuple[str, int, int, Any]] = []
    at = o + 24
    for _ in range(ncols):
        flags = buf[at]
        cname = string(struct.unpack_from(">I", buf, at + 1)[0])
        at += 5
        storage, kind = flags & 0xF0, flags & 0x0F
        const = None
        if storage in (_CONSTANT, _CONSTANT2):
            const, size = value(kind, at)
            at += size
        cols.append((cname, storage, kind, const))

    rows: list[dict[str, Any]] = []
    for r in range(nrows):
        at = o + rows_off + r * row_w
        row: dict[str, Any] = {}
        for cname, storage, kind, const in cols:
            if storage == _PER_ROW:
                row[cname], size = value(kind, at)
                at += size
            elif storage == _ZERO:
                row[cname] = None
            else:
                row[cname] = const
        rows.append(row)
    return UtfTable(string(name_off), rows)


def subtable(cell: Any) -> UtfTable | None:
    """Une colonne « data » qui contient elle-même une table @UTF."""
    if isinstance(cell, bytes) and cell[:4] == b"@UTF":
        return read_utf(cell)
    return None


@dataclass
class Afs2:
    subkey: int
    # identifiant -> octets du fichier (HCA)
    files: dict[int, bytes]


def read_afs2(buf: bytes) -> Afs2:
    if buf[:4] != b"AFS2":
        raise ValueError("pas une archive AFS2")
    off_size, id_size = buf[5], struct.unpack_from("<H", buf, 6)[0]
    count, align, subkey = struct.unpack_from("<IHH", buf, 8)
    id_fmt = {2: "<H", 4: "<I"}[id_size]
    off_fmt = {2: "<H", 4: "<I"}[off_size]
    ids = [struct.unpack_from(id_fmt, buf, 16 + i * id_size)[0] for i in range(count)]
    table = 16 + count * id_size
    offs = [struct.unpack_from(off_fmt, buf, table + i * off_size)[0] for i in range(count + 1)]
    files: dict[int, bytes] = {}
    for i, fid in enumerate(ids):
        start = offs[i]
        start += (-start) % align  # chaque fichier commence aligné
        files[fid] = buf[start : offs[i + 1]]
    return Afs2(subkey, files)


@dataclass
class HcaInfo:
    channels: int
    rate: int
    blocks: int
    # échantillons d'amorce de l'encodeur, à retirer au début du flux décodé
    delay: int
    # boucle déclarée dans l'en-tête (blocs), ou None
    loop_blocks: tuple[int, int] | None


def hca_info(buf: bytes) -> HcaInfo:
    """En-tête HCA. Les noms de bloc peuvent avoir leur bit fort levé (masqués) : on l'ignore."""
    if bytes(b & 0x7F for b in buf[:4]) != b"HCA\0":
        raise ValueError("pas un flux HCA")
    header_size = struct.unpack_from(">H", buf, 6)[0]
    info = HcaInfo(0, 0, 0, 0, None)
    i = 8
    sizes = {
        b"comp": 16,
        b"dec\0": 12,
        b"loop": 16,
        b"ciph": 6,
        b"rva\0": 8,
        b"vbr\0": 8,
        b"ath\0": 6,
    }
    while i + 4 <= header_size:
        tag = bytes(b & 0x7F for b in buf[i : i + 4])
        if tag == b"fmt\0":
            info.channels = buf[i + 4]
            info.rate = int.from_bytes(buf[i + 5 : i + 8], "big")
            info.blocks, info.delay = struct.unpack_from(">IH", buf, i + 8)
            i += 16
        elif tag == b"loop":
            start, end = struct.unpack_from(">II", buf, i + 4)
            info.loop_blocks = (start, end)
            i += 16
        elif tag in sizes:
            i += sizes[tag]
        else:  # « comm », « pad » : fin des blocs utiles
            break
    return info


@dataclass
class Track:
    cue: str
    stream: bytes
    # échantillons utiles (délai d'encodeur retiré), et boucle éventuelle dans ce repère
    samples: int
    rate: int
    delay: int
    loop: tuple[int, int] | None


def _u16s(b: bytes | None) -> list[int]:
    return list(struct.unpack(f">{len(b) // 2}H", b)) if b else []


def _commands(b: bytes | None) -> list[tuple[int, bytes]]:
    out, i = [], 0
    while b and i + 3 <= len(b):
        code, size = struct.unpack_from(">HB", b, i)
        out.append((code, b[i + 3 : i + 3 + size]))
        i += 3 + size
    return out


def acb_tracks(acb: bytes, awb: bytes | None = None) -> dict[str, Track]:
    """Pistes d'un .acb par nom de cue. Sans `awb`, l'archive est celle intégrée à l'acb
    (colonne AwbFile) : c'est le cas des bruitages et des voix, courts et chargés en mémoire.

    Chaîne : CueName -> Sequence -> Track -> TrackEvent (commande 0x07D0 « synthé ») ->
    Synth.ReferenceItems (type 1 = forme d'onde) -> Waveform -> flux de l'AWB. Une cue
    qui joue plusieurs formes d'onde n'est pas gérée (aucune dans la musique du jeu).
    """
    head = read_utf(acb).rows[0]

    def table(key: str) -> list[dict[str, Any]]:
        t = subtable(head[key])
        return t.rows if t else []

    seqs, tracks, events = table("SequenceTable"), table("TrackTable"), table("TrackEventTable")
    synths, waves, ext = (
        table("SynthTable"),
        table("WaveformTable"),
        table("WaveformExtensionDataTable"),
    )
    embedded = head.get("AwbFile")
    source = awb if awb is not None else embedded if isinstance(embedded, bytes) else b""
    files = read_afs2(source).files if source else {}
    out: dict[str, Track] = {}
    for row in table("CueNameTable"):
        waveforms: list[int] = []
        for t in _u16s(seqs[row["CueIndex"]]["TrackIndex"]):
            for code, arg in _commands(events[tracks[t]["EventIndex"]]["Command"]):
                if code == 0x07D0 and len(arg) >= 4:
                    kind, idx = struct.unpack_from(">HH", arg)
                    if kind == 2:
                        items = _u16s(synths[idx]["ReferenceItems"])
                        waveforms += [
                            items[k + 1] for k in range(0, len(items) - 1, 2) if items[k] == 1
                        ]
        if len(waveforms) != 1:
            continue
        w = waves[waveforms[0]]
        stream = files.get(w["StreamAwbId"] if w["Streaming"] else w["MemoryAwbId"])
        if stream is None:
            continue
        info = hca_info(stream)
        loop = None
        if w["ExtensionData"] not in (None, 0xFFFF) and w["ExtensionData"] < len(ext):
            e = ext[w["ExtensionData"]]
            loop = (e["LoopStart"], e["LoopEnd"])
        out[row["CueName"]] = Track(
            row["CueName"], stream, w["NumSamples"], info.rate, info.delay, loop
        )
    return out
