"""Corrections des textes français du jeu (coquilles de la traduction).

Le texte du jeu reste la source : ces corrections s'appliquent à la sortie du pipeline,
jamais à l'APK. Chaque règle est relue à la main ; les tests vérifient que chacune sert
encore (une règle qui ne trouve plus rien est une erreur) et que les cas pièges restent
intacts. Relevé du 11/12/2026, demandé par l'utilisateur.
"""

from __future__ import annotations

import re

# Majuscules sans accent : le mot entier, partout où il apparaît (aucun de ces mots
# n'existe sans accent en français).
WORDS: dict[str, str] = {
    "Echecs": "Échecs",
    "Eclats": "Éclats",
    "Ecoutez": "Écoutez",
    "Egouts": "Égouts",
    "Equations": "Équations",
    "Etang": "Étang",
    "Etant": "Étant",
    "Etes": "Êtes",
    "Etudiez": "Étudiez",
    "Evidemment": "Évidemment",
}

# « A » en début de phrase devant ces mots : la préposition « À ». Ailleurs, « A » est
# souvent le nom d'une figure ou d'une personne (« l'itinéraire A part », « A ou C »,
# « du point A au point B ») : on n'y touche pas.
A_GRAVE_BEFORE = (
    "vous",
    "la",
    "chaque",
    "partir",
    "quoi",
    "l'intérieur",
    "compter",
    "ce",
    "celui",
    "titre",
    "cause",
    "quelle",
    "l'aide",
    "présent",
    "son",
    "qui",
)

_WORD = re.compile(r"\b(" + "|".join(WORDS) + r")\b")
# Début de phrase : début du texte, début de paragraphe (ligne vide avant), ou après
# . ! ? : … " « (codes #x / #r et espaces, retours à la ligne compris, entre les deux).
_A_GRAVE = re.compile(
    r"(^|\n[ \t]*\n\s*|[.!?:…\"«](?:#[rx])?\s*(?:#[rx])?\s*)A (?=(?:"
    + "|".join(A_GRAVE_BEFORE)
    + r")\b)"
)


def correct(text: str) -> tuple[str, list[str]]:
    """Texte corrigé, et la liste des règles appliquées (une entrée par correction)."""
    applied: list[str] = []

    def word(m: re.Match[str]) -> str:
        applied.append(m.group(1))
        return WORDS[m.group(1)]

    def grave(m: re.Match[str]) -> str:
        after = text[m.end() :].split(" ", 1)[0].split("\n", 1)[0]
        applied.append(f"À {after}")
        return m.group(1) + "À "

    text = _WORD.sub(word, text)
    text = _A_GRAVE.sub(grave, text)
    return text, applied
