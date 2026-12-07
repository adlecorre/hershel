#!/usr/bin/env python3
"""Exporte les énigmes de Layton et l'Étrange Village HD (APK Android) en JSON.

Usage : python export_puzzles.py <chemin.apk> [langue=fr] [sortie=puzzles_fr.json]
Lit l'APK en place (zip), n'extrait rien sur le disque.
"""
import json, re, sys, zipfile
from gds import parse_bytes

APK = sys.argv[1]
LANG = sys.argv[2] if len(sys.argv) > 2 else "fr"
OUT = sys.argv[3] if len(sys.argv) > 3 else f"puzzles_{LANG}.json"
z = zipfile.ZipFile(APK)
names = set(z.namelist())

def gds(path):
    return parse_bytes(z.read(path))

def text(path):
    return z.read(path).decode("utf-8").replace("\r\n", "\n").strip() if path in names else None

def param(i):
    for root in ("data-EU", "data"):  # data-EU surcharge data
        p = f"assets/{root}/script/qscript/q{i}_param.gds"
        if p in names:
            return root, gds(p)
    return None, []

info = {c[1][0]: c[1][1:] for c in gds(f"assets/data-{LANG}/script/qinfo/qscript.gds") if c[0] == 220}
titles = {c[1][0]: c[1][1] for c in gds(f"assets/data-{LANG}/script/puzzletitle/qtitle.gds") if c[0] == 186}

def assets_for(i):
    pat = re.compile(rf"^assets/(data|data-EU|data-{LANG})/(bg|ani)/q{i}(?:[a-z_][^/]*)?\.(png|spr)$")
    return sorted(n.removeprefix("assets/") for n in names if pat.match(n))

puzzles = []
for i in sorted(titles):
    root, cmds = param(i)
    engine = next((c[1][0] for c in cmds if c[0] == 27), None)
    q = f"assets/data-{LANG}/qtext/"
    answer = [c[1][1] for c in cmds if c[0] == 251]  # réponses saisies (Draw Input2)
    cat, loc = info.get(i, (None, None))
    puzzles.append({
        "id": i,
        "title": titles[i],
        "category": None if cat == "None" else cat,
        "location": None if loc == "None" else loc,
        "engine": engine,
        "answer": answer or None,
        "text": {
            "question": text(q + f"q_{i}.txt"),
            "correct": text(q + f"c_{i}.txt"),
            "fail": text(q + f"f_{i}.txt"),
            "hints": [text(q + f"h_{i}_{k}.txt") for k in (1, 2, 3)],
        },
        "params_source": root,
        "params": [[c[0], c[1]] for c in cmds if c[0] != 27],
        "assets": assets_for(i),
    })

json.dump({"game": "Professor Layton and the Curious Village HD", "lang": LANG,
           "text_codes": {"#r": "début texte rouge", "#x": "fin de couleur", "@w": "pause (attente)"},
           "puzzles": puzzles}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(puzzles)} énigmes -> {OUT}")
