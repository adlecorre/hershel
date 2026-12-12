"""Panneau de progression du menu du jeu (`bg/menutop2`), sans le bois autour.

Le fond de 768 × 626 montre un panneau encadré sur des planches. Mesuré sur la ligne
y = 300 et la colonne x = 384 : le cadre clair va de x = 64 à 703 et de y = 57 à 623 ; au
dehors, le bois sombre. On garde le panneau seul (640 × 567), libellés traduits compris.

Recomposé avec ses propres morceaux (demandé le 13/12/2026), sans rien dessiner :
- la case « Score total » est trop haute pour un nombre de 4 chiffres : la bande de bois
  uni y = 100 à 140 de la colonne de droite (x = 250 à 625) passe dans la case « Temps de
  jeu », entre son titre et ses valeurs (y = 340). La colonne garde sa hauteur ;
- la case « Position actuelle » (y = 389 à 478, ombre et marge comprises) est retirée : le site
  n'en a pas l'usage. Reste 640 × 478.
"""

from __future__ import annotations

import io

from PIL import Image

VERSION = "board-v2"
BOX = (64, 57, 704, 624)
# Colonne de droite et bande déplacée (coordonnées dans le panneau découpé).
RIGHT = (250, 625)
BAND = (100, 140)
INSERT_AT = 340
# Case « Position actuelle », retirée.
PLACE = (389, 478)


def board(png: bytes) -> bytes:
    im = Image.open(io.BytesIO(png))
    if im.size != (768, 626):
        raise ValueError(f"panneau inattendu : {im.size}")
    panel = im.crop(BOX)
    w, h = panel.size
    x0, x1 = RIGHT
    col = panel.crop((x0, 0, x1, h))
    # Bandes de la colonne dans leur nouvel ordre : le bois uni du score descend dans
    # la case du temps de jeu.
    parts = [(0, BAND[0]), (BAND[1], INSERT_AT), BAND, (INSERT_AT, h)]
    y = 0
    for top, bottom in parts:
        panel.paste(col.crop((0, top, x1 - x0, bottom)), (x0, y))
        y += bottom - top
    out = Image.new(panel.mode, (w, h - (PLACE[1] - PLACE[0])))
    out.paste(panel.crop((0, 0, w, PLACE[0])), (0, 0))
    out.paste(panel.crop((0, PLACE[1], w, h)), (0, PLACE[0]))
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return buf.getvalue()
