"""Fixtures communes. Les tests sur données réelles sont ignorés si l'APK est absente."""

from __future__ import annotations

import zipfile
from collections.abc import Iterator

import pytest

from pipeline.apk import find_apk


@pytest.fixture(scope="session")
def apk() -> Iterator[zipfile.ZipFile]:
    path = find_apk()
    if path is None:
        pytest.skip("APK introuvable (définir LAYTON_APK)")
    with zipfile.ZipFile(path) as z:
        yield z
