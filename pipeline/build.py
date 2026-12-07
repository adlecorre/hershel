"""Point d'entrée unique du pipeline : APK -> generated/<jeu>/.

Usage (PowerShell) :
    .venv\\Scripts\\python pipeline\\build.py [--apk CHEMIN] [--out DOSSIER]

Idempotent : un fichier n'est réécrit que si son contenu change.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import zipfile
import zlib
from pathlib import Path
from typing import Any

import jsonschema

from pipeline.apk import ROOT, find_apk
from pipeline.games.curious_village import adapter

SCHEMA_PATH = ROOT / "schema" / "puzzle.schema.json"


def load_schema() -> dict[str, Any]:
    return json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


def validate(instance: Any, definition: str) -> None:
    schema = load_schema()
    jsonschema.validate(instance, {**schema, "$ref": f"#/$defs/{definition}"})


def write_if_changed(path: Path, data: bytes) -> bool:
    if path.exists() and path.read_bytes() == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return True


def dump(obj: Any) -> bytes:
    return (json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def build(apk_path: Path, out_root: Path) -> dict[str, int]:
    start = time.perf_counter()
    stats = {"written": 0, "unchanged": 0, "bytes": 0}
    with zipfile.ZipFile(apk_path) as z:
        result = adapter.extract(z)
        out = out_root / adapter.GAME_ID

        validate(result.game, "GameData")
        outputs: dict[str, bytes] = {"puzzles.json": dump(result.game)}
        for lang, data in result.langs.items():
            validate(data, "LangData")
            outputs[f"text/{lang}.json"] = dump(data)

        for rel, data in outputs.items():
            stats["written" if write_if_changed(out / rel, data) else "unchanged"] += 1
            stats["bytes"] += len(data)

        for rel, src in result.copies.items():
            dest = out / rel
            info = z.getinfo(src)
            stats["bytes"] += info.file_size
            unchanged = (
                dest.exists()
                and dest.stat().st_size == info.file_size
                and zlib.crc32(dest.read_bytes()) == info.CRC
            )
            if unchanged:
                stats["unchanged"] += 1
                continue
            write_if_changed(dest, z.read(src))
            stats["written"] += 1
    stats["ms"] = round((time.perf_counter() - start) * 1000)
    return stats


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apk", help="chemin de l'APK (sinon LAYTON_APK ou *.apk à la racine)")
    parser.add_argument("--out", default=str(ROOT / "generated"), help="dossier de sortie")
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # console Windows
    apk_path = find_apk(args.apk)
    if apk_path is None or not apk_path.exists():
        print("APK introuvable : passer --apk ou définir LAYTON_APK.", file=sys.stderr)
        return 1
    stats = build(apk_path, Path(args.out))
    print(
        f"{stats['written']} fichiers écrits, {stats['unchanged']} inchangés, "
        f"{stats['bytes'] / 1e6:.1f} Mo au total, {stats['ms']} ms"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
