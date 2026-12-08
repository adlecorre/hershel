"""Encodage de la musique : flux HCA -> Opus dans un conteneur WebM (via ffmpeg).

Pourquoi Opus/WebM : à qualité égale, environ deux fois plus léger que le MP3, et sans
blanc au début ni à la fin (le MP3 en ajoute) : la boucle ne s'entend pas. WebM plutôt
qu'Ogg : c'est le conteneur Opus que Safari lit depuis le plus longtemps.
Voir docs/audio.md.
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

from pipeline.common.cri import Track

BITRATE = "96k"
SETTINGS_VERSION = f"opus-{BITRATE}-v1"


def ffmpeg() -> str | None:
    return shutil.which("ffmpeg")


def encode(track: Track, exe: str) -> bytes:
    """Décode le HCA, retire le délai d'encodeur (ffmpeg ne le fait pas), encode en Opus."""
    end = track.delay + track.samples
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "out.webm"
        subprocess.run(
            [
                exe,
                "-v",
                "error",
                "-y",
                "-f",
                "hca",
                "-i",
                "pipe:0",
                "-af",
                f"atrim=start_sample={track.delay}:end_sample={end},asetpts=PTS-STARTPTS",
                "-c:a",
                "libopus",
                "-b:a",
                BITRATE,
                "-vbr",
                "on",
                "-map_metadata",
                "-1",
                str(out),
            ],
            input=track.stream,
            check=True,
            capture_output=True,
        )
        return out.read_bytes()
