"""Localisation de l'APK source (lue sur place, jamais copiée)."""

from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def find_apk(explicit: str | os.PathLike[str] | None = None) -> Path | None:
    """Chemin de l'APK : argument, sinon variable LAYTON_APK, sinon un .apk à la racine."""
    if explicit:
        return Path(explicit)
    env = os.environ.get("LAYTON_APK")
    if env:
        return Path(env)
    candidates = sorted(ROOT.glob("*.apk"))
    return candidates[0] if candidates else None
