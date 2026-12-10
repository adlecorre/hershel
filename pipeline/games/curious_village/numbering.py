"""Numéro affiché de chaque énigme et sa valeur en picarats.

Les fichiers du jeu sont numérotés dans leur ordre interne (q24 : « Le village
mystérieux ») ; le joueur, lui, voit l'ordre de l'histoire (« Énigme 001 »). Cet ordre est
une table du code natif, lue ici à son adresse ; les picarats viennent d'un script.
Détails et hypothèses : docs/numbering.md.
"""

from __future__ import annotations

import struct
from collections.abc import Iterable

from pipeline.common.gds import Command

LIB = "lib/arm64-v8a/libll1.so"
# Table de l'ordre de l'histoire : 135 entiers de 32 bits (numéro interne de l'énigme
# 001, 002…), suivis de zéros. Position dans le fichier, trouvée en cherchant une suite
# de numéros distincts qui commence par 24 (l'énigme 001 du jeu, vue à l'écran).
STORY_ORDER_OFFSET = 0x34969C
STORY_COUNT = 135
# script/pcarot/pscript.gds : [énigme, valeur initiale, après 1 échec, après 2 échecs].
OP_PICARATS = 195


def story_order(lib: bytes) -> list[int]:
    """Numéros internes des énigmes de l'histoire, dans l'ordre où le joueur les voit."""
    order = list(struct.unpack_from(f"<{STORY_COUNT}I", lib, STORY_ORDER_OFFSET))
    if len(set(order)) != STORY_COUNT or not all(0 < i < 1000 for i in order):
        raise ValueError("table de l'ordre des énigmes introuvable à l'adresse attendue")
    return order


def numbers(ids: Iterable[int], order: list[int]) -> dict[int, int]:
    """Numéro affiché par numéro interne.

    L'histoire d'abord (001 à 135) ; les énigmes hors de la table (bonus, sans lieu)
    suivent dans l'ordre interne : **hypothèse**, aucune table trouvée pour elles.
    """
    known = set(ids)
    out = {pid: n for n, pid in enumerate((p for p in order if p in known), start=1)}
    for pid in sorted(known - set(out)):
        out[pid] = len(out) + 1
    return out


def picarats(commands: Iterable[Command]) -> dict[int, list[int]]:
    """Valeurs en picarats par énigme : initiale, puis après un et deux échecs."""
    return {
        int(c.args[0]): [int(v) for v in c.args[1:4]]
        for c in commands
        if c.opcode == OP_PICARATS and len(c.args) >= 4
    }
