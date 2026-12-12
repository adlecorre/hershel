"""Point d'entrée unique du pipeline : APK -> generated/<jeu>/.

Usage (PowerShell) :
    .venv\\Scripts\\python pipeline\\build.py [--apk CHEMIN] [--out DOSSIER]

Idempotent et avec cache : une image n'est reconvertie que si sa source ou les réglages
de conversion changent (generated/<jeu>/.cache.json). Les fichiers devenus inutiles
sont supprimés.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import zipfile
import zlib
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import jsonschema

from pipeline import extras
from pipeline.apk import ROOT, find_apk
from pipeline.common import audio, images
from pipeline.games.curious_village import adapter

SCHEMA_PATH = ROOT / "schema" / "puzzle.schema.json"
CACHE_NAME = ".cache.json"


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


@dataclass
class Stats:
    converted: int = 0
    cached: int = 0
    written: int = 0
    unchanged: int = 0
    removed: int = 0
    source_bytes: int = 0
    output_bytes: int = 0
    ms: int = 0


def _logical(out_rel: str) -> str:
    # assets/<common|langue>/<nom logique>
    return out_rel.split("/", 2)[2]


def _settings(out_rel: str) -> str:
    """Clé de cache : réglages d'encodage, recadrage compris."""
    logical = _logical(out_rel)
    crop = adapter.crop_of(logical)
    derived = f"/{adapter.TRANSFORM_VERSION}" if adapter.transform_of(logical) else ""
    return images.SETTINGS_VERSION + (f"/crop{list(crop)}" if crop else "") + derived


def _encode_task(args: tuple[str, bytes]) -> tuple[str, images.Encoded]:
    out_rel, png = args
    logical = _logical(out_rel)
    transform = adapter.transform_of(logical)
    if transform:
        png = transform(png)
    return out_rel, images.encode(png, logical, adapter.crop_of(logical))


def build(
    apk_path: Path, out_root: Path, workers: int | None = None, only: set[int] | None = None
) -> Stats:
    start = time.perf_counter()
    stats = Stats()
    with zipfile.ZipFile(apk_path) as z:
        result = adapter.extract(z, only)
        out = out_root / adapter.GAME_ID
        cache_path = out / CACHE_NAME
        cache: dict[str, Any] = {}
        if cache_path.exists():
            cache = json.loads(cache_path.read_text(encoding="utf-8"))

        produced: set[str] = set()
        refs: dict[str, dict[str, Any]] = {}  # chemin PNG prévu -> référence finale
        todo: list[tuple[str, bytes]] = []

        for out_rel, src in result.copies.items():
            info = z.getinfo(src)
            stats.source_bytes += info.file_size
            if not out_rel.endswith(".png"):
                data = z.read(src)
                stats.written += write_if_changed(out / out_rel, data)
                produced.add(out_rel)
                refs[out_rel] = {"src": out_rel}
                continue
            entry = cache.get(out_rel)
            fresh = (
                entry is not None
                and entry["crc"] == info.CRC
                and entry["settings"] == _settings(out_rel)
                and all((out / p).exists() for p in entry["files"])
            )
            if fresh:
                stats.cached += 1
            else:
                todo.append((out_rel, z.read(src)))

        if todo:
            with ProcessPoolExecutor(max_workers=workers) as pool:
                for out_rel, enc in pool.map(_encode_task, todo, chunksize=4):
                    stem = out_rel.removesuffix(".png")
                    files = {"webp": f"{stem}.webp"}
                    write_if_changed(out / files["webp"], enc.webp)
                    if enc.avif is not None:
                        files["avif"] = f"{stem}.avif"
                        write_if_changed(out / files["avif"], enc.avif)
                    info = z.getinfo(result.copies[out_rel])
                    cache[out_rel] = {
                        "crc": info.CRC,
                        "settings": _settings(out_rel),
                        "width": enc.width,
                        "height": enc.height,
                        "files": list(files.values()),
                        "webp": files["webp"],
                        "avif": files.get("avif"),
                    }
                    stats.converted += 1

        for out_rel in result.copies:
            if not out_rel.endswith(".png"):
                continue
            entry = cache[out_rel]
            ref: dict[str, Any] = {
                "src": entry["webp"],
                "width": entry["width"],
                "height": entry["height"],
            }
            if entry["avif"]:
                ref["avif"] = entry["avif"]
            refs[out_rel] = ref
            produced.update(entry["files"])

        # Musique et bruitages : encodés une fois, puis gardés en cache
        # (clé : CRC de l'archive source + réglages).
        exe = audio.ffmpeg()
        if (result.music or result.sounds) and exe is None:
            print("ffmpeg introuvable : musique et bruitages ignorés (le site reste jouable).")
            result.game.pop("music", None)
            result.game.pop("sounds", None)
        # Clé de cache : CRC du flux lui-même (une archive peut en contenir des dizaines).
        for tracks in (result.music, result.sounds):
            for out_rel, track in tracks.items():
                if exe is None:
                    break
                key = f"{audio.SETTINGS_VERSION}/{zlib.crc32(track.stream)}/{track.cue}"
                entry = cache.get(out_rel)
                if entry and entry["settings"] == key and (out / out_rel).exists():
                    stats.cached += 1
                else:
                    write_if_changed(out / out_rel, audio.encode(track, exe))
                    cache[out_rel] = {"settings": key, "files": [out_rel]}
                    stats.converted += 1
                stats.source_bytes += len(track.stream)
                produced.add(out_rel)

        def resolve(file_map: dict[str, dict[str, Any]]) -> None:
            for logical, ref in file_map.items():
                file_map[logical] = refs[ref["src"]]

        resolve(result.game["files"])
        validate(result.game, "GameData")
        outputs: dict[str, bytes] = {"puzzles.json": dump(result.game)}
        for lang, data in result.langs.items():
            resolve(data["files"])
            validate(data, "LangData")
            outputs[f"text/{lang}.json"] = dump(data)

        # Fichiers déjà prêts (icônes du site), écrits tels quels.
        outputs.update(result.ready)

        for rel, data in outputs.items():
            if write_if_changed(out / rel, data):
                stats.written += 1
            else:
                stats.unchanged += 1
            produced.add(rel)

        # Cache limité aux entrées encore utiles, puis ménage des fichiers orphelins.
        cache = {
            k: v
            for k, v in cache.items()
            if k in result.copies or k in result.music or k in result.sounds
        }
        write_if_changed(cache_path, json.dumps(cache, indent=1, sort_keys=True).encode())
        produced.add(CACHE_NAME)
        for path in sorted(out.rglob("*"), reverse=True):
            rel = path.relative_to(out).as_posix()
            if path.is_file() and rel not in produced:
                path.unlink()
                stats.removed += 1
            elif path.is_dir() and not any(path.iterdir()):
                path.rmdir()

        stats.output_bytes = sum((out / p).stat().st_size for p in produced)
    stats.ms = round((time.perf_counter() - start) * 1000)
    return stats


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apk", help="chemin de l'APK (sinon LAYTON_APK ou *.apk à la racine)")
    parser.add_argument("--out", default=str(ROOT / "generated"), help="dossier de sortie")
    parser.add_argument("--only", help="liste d'énigmes, ex. 2,39 (débogage)")
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # console Windows
    apk_path = find_apk(args.apk)
    if apk_path is None or not apk_path.exists():
        print("APK introuvable : passer --apk ou définir LAYTON_APK.", file=sys.stderr)
        return 1
    only = {int(x) for x in args.only.split(",")} if args.only else None
    s = build(apk_path, Path(args.out), workers=os.cpu_count(), only=only)
    logos = extras.build(Path(args.out))
    print(
        f"Images : {s.converted} converties, {s.cached} en cache. "
        f"Fichiers : {s.written} écrits, {s.unchanged} inchangés, {s.removed} supprimés.\n"
        f"Poids : {s.source_bytes / 1e6:.1f} Mo de sources -> {s.output_bytes / 1e6:.1f} Mo "
        f"en sortie, en {s.ms / 1000:.1f} s.\n"
        f"Extras (hors APK) : {logos} logo(s)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
