"""Décodeur du format de script GDS de Level-5.

Structure : un u32 (taille du reste du fichier), puis une suite de valeurs typées,
chacune précédée d'un u16 donnant son type :

| type | contenu                    | sens                                      |
|------|----------------------------|-------------------------------------------|
| 0    | u16 opcode                 | début d'une nouvelle commande             |
| 1    | i32                        | argument entier                           |
| 2    | f32                        | argument flottant                         |
| 3    | u16 longueur + octets      | argument chaîne (UTF-8, terminée par \\0)  |
| 6, 7 | u32                        | hypothèse : cible de saut (scripts d'événements) |
| 8, 9, 11 | rien                     | hypothèse : marqueurs de contrôle (scripts d'événements) |
| 12   | rien                       | fin du script                             |

Types 6 à 11 : hypothèse vérifiée seulement par le fait que les 1 062 fichiers GDS de
l'APK se lisent alors entièrement et s'arrêtent exactement sur le type 12. Ils
n'apparaissent pas dans les paramètres d'énigmes. Voir docs/mechanics/gds.md.
"""

from __future__ import annotations

import struct
from dataclasses import dataclass, field

Arg = int | float | str

TYPE_COMMAND = 0
TYPE_INT = 1
TYPE_FLOAT = 2
TYPE_STRING = 3
TYPES_U32_HYPOTHESIS = (6, 7)
TYPES_EMPTY_HYPOTHESIS = (8, 9, 11)
TYPE_END = 12


class GdsError(ValueError):
    """Fichier GDS illisible."""


@dataclass
class Command:
    opcode: int
    args: list[Arg] = field(default_factory=list)
    # Valeurs des types 6 à 11, conservées à part pour ne pas fausser les arguments.
    markers: list[tuple[int, int | None]] = field(default_factory=list)


def parse(data: bytes) -> list[Command]:
    """Décode un fichier GDS complet en liste de commandes."""
    if len(data) < 4:
        raise GdsError("fichier trop court")
    (size,) = struct.unpack_from("<I", data, 0)
    if size != len(data) - 4:
        raise GdsError(f"taille annoncée {size}, réelle {len(data) - 4}")

    commands: list[Command] = []
    current: Command | None = None
    p = 4

    def need(n: int) -> None:
        if p + n > len(data):
            raise GdsError(f"fin de fichier inattendue à l'octet {p}")

    while True:
        need(2)
        (kind,) = struct.unpack_from("<H", data, p)
        p += 2
        if kind == TYPE_END:
            if p != len(data):
                raise GdsError(f"données après la fin du script (octet {p})")
            return commands
        if kind == TYPE_COMMAND:
            need(2)
            (opcode,) = struct.unpack_from("<H", data, p)
            p += 2
            current = Command(opcode)
            commands.append(current)
            continue
        if current is None:
            raise GdsError(f"valeur de type {kind} avant toute commande (octet {p - 2})")
        if kind == TYPE_INT:
            need(4)
            current.args.append(struct.unpack_from("<i", data, p)[0])
            p += 4
        elif kind == TYPE_FLOAT:
            need(4)
            current.args.append(round(struct.unpack_from("<f", data, p)[0], 3))
            p += 4
        elif kind == TYPE_STRING:
            need(2)
            (length,) = struct.unpack_from("<H", data, p)
            p += 2
            need(length)
            raw = data[p : p + length].split(b"\0", 1)[0]
            current.args.append(raw.decode("utf-8", "replace"))
            p += length
        elif kind in TYPES_U32_HYPOTHESIS:
            need(4)
            current.markers.append((kind, struct.unpack_from("<I", data, p)[0]))
            p += 4
        elif kind in TYPES_EMPTY_HYPOTHESIS:
            current.markers.append((kind, None))
        else:
            raise GdsError(f"type inconnu {kind} à l'octet {p - 2}")
