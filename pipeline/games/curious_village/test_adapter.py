from __future__ import annotations

import json
import zipfile
from pathlib import Path
from typing import Any

import pytest

from pipeline.build import build, validate
from pipeline.games.curious_village.adapter import Extraction, extract


@pytest.fixture(scope="module")
def data(apk: zipfile.ZipFile) -> Extraction:
    return extract(apk)


def puzzle(data: Extraction, pid: int) -> dict[str, Any]:
    return next(p for p in data.game["puzzles"] if p["id"] == pid)


def test_conforme_au_schema(data: Extraction) -> None:
    validate(data.game, "GameData")
    for lang in data.langs.values():
        validate(lang, "LangData")


def test_163_enigmes_5_langues(data: Extraction) -> None:
    assert len(data.game["puzzles"]) == 163
    assert set(data.langs) == {"fr", "en", "de", "es", "it"}
    for lang in data.langs.values():
        assert len(lang["puzzles"]) == 163


def test_enigme_2_draw_input(data: Extraction) -> None:
    p = puzzle(data, 2)
    assert p["mechanic"] == "Draw Input2"
    assert {"op": 251, "args": [0, "59"]} in p["params"]
    assert p["assets"]["background"] == "bg/q2_bg.png"
    assert p["assets"]["solution"] == "bg/q2a_bg.png"
    fr = data.langs["fr"]["puzzles"]["2"]
    assert fr["title"] == "Dans le Petri"
    assert len(fr["hints"]) == 3


def test_image_d_echec_par_opcode_192(data: Extraction) -> None:
    # Le texte d'échec de 101 et 120 parle de « l'exemple ci-dessus ».
    assert puzzle(data, 101)["assets"]["failure"] == "bg/q101f_bg.png"
    assert puzzle(data, 120)["assets"]["failure"] == "bg/q120f_bg.png"
    assert "failure" not in puzzle(data, 2)["assets"]


def test_sprite_propre_aux_langues(data: Extraction) -> None:
    # cup_gfx n'existe que dans les dossiers de langue : son découpage est quand même exporté.
    sheet = data.game["sprites"]["ani/cup_gfx.png"]
    assert sheet["animations"]["8"] == [2]
    assert sheet["frames"][2] == {"x": 0, "y": 185, "width": 110, "height": 110}


def test_balance_29_reprend_le_fond_de_la_11(data: Extraction) -> None:
    a29 = puzzle(data, 29)["assets"]
    assert a29["background"] == "bg/q11_bg.png"
    assert {"ani/scale.png", "ani/weights.png", "ani/q11_answer.png"} <= set(a29["files"])
    assert data.game["sprites"]["ani/weights.png"]["animations"]["12"] == [3]


def test_pieces_9_fond_du_moteur(data: Extraction) -> None:
    a9 = puzzle(data, 9)["assets"]
    assert a9["background"] == "bg/coin_bg.png"
    assert {"ani/coin.png", "ani/matchnum.png"} <= set(a9["files"])


def test_vignettes_de_l_index(data: Extraction) -> None:
    # 162 illustrations « jiten » ; la 163 n'en a pas : vignette tirée de son fond.
    with_thumb = [p["id"] for p in data.game["puzzles"] if "thumbnail" in p["assets"]]
    assert len(with_thumb) == 163
    assert puzzle(data, 163)["assets"]["thumbnail"] == "bg/q163_bg.thumb.png"
    assert "bg/q163_bg.thumb.png" in data.game["files"]
    p2 = puzzle(data, 2)["assets"]
    assert p2["thumbnail"] == "bg/jiten_q2.png"
    assert p2["thumbnail"] not in p2["files"]
    assert data.game["files"]["bg/jiten_q2.png"] == {"src": "assets/common/bg/jiten_q2.png"}


def test_fond_reference_par_opcode_11(data: Extraction) -> None:
    # Énigme 142 : fond partagé avec la 136, introuvable par son propre nom.
    assert puzzle(data, 142)["assets"]["background"] == "bg/q136_bg.png"
    # Récipients : le fond de l'opcode, dérivé sans la bande jaune (counter.py).
    assert puzzle(data, 15)["assets"]["background"] == "bg/cup_bg.counter.png"
    assert "bg/cup_bg.png" not in puzzle(data, 15)["assets"]["files"]


def test_asset_propre_a_la_langue(data: Extraction) -> None:
    # q39_bg n'existe que dans les dossiers de langue (texte dessiné dans l'image).
    assert "bg/q39_bg.png" not in data.game["files"]
    assert data.langs["fr"]["files"]["bg/q39_bg.png"] == {"src": "assets/fr/bg/q39_bg.png"}


def test_assets_generiques_du_moteur(data: Extraction) -> None:
    files = puzzle(data, 4)["assets"]["files"]
    assert "ani/point_trace.png" in files
    assert "ani/retry_trace.png" in files
    # Bandeau traduit : version propre à chaque langue.
    assert data.langs["fr"]["files"]["ani/retry_trace.png"] == {
        "src": "assets/fr/ani/retry_trace.png"
    }


def test_manivelle_enigme_23(data: Extraction) -> None:
    [widget] = puzzle(data, 23)["widgets"]
    assert widget["type"] == "frame-cycler"
    assert widget["image"] == "ani/q23_gear.png"
    assert len(widget["frames"]) == 4
    assert widget["frames"][1] == {"x": 255, "y": 0, "width": 255, "height": 240}
    assert "ani/q23_gear.png" in puzzle(data, 23)["assets"]["files"]


def test_data_eu_prioritaire(data: Extraction) -> None:
    # q5_bg existe dans data/ et data-EU/ : la version EU doit gagner.
    assert data.copies["assets/common/bg/q5_bg.png"] == "assets/data-EU/bg/q5_bg.png"


def test_codes_de_texte_conserves(data: Extraction) -> None:
    texts = [t["question"] for t in data.langs["fr"]["puzzles"].values()]
    assert any("#r" in t and "#x" in t for t in texts)


def test_build_idempotent_et_cache(apk: zipfile.ZipFile, tmp_path: Path) -> None:
    apk_path = Path(apk.filename or "")
    first = build(apk_path, tmp_path, workers=2, only={2, 39})
    second = build(apk_path, tmp_path, workers=2, only={2, 39})
    assert first.converted > 0
    assert second.converted == 0 and second.written == 0 and second.removed == 0
    game = json.loads((tmp_path / "curious-village" / "puzzles.json").read_text("utf-8"))
    ref = game["files"]["bg/q2_bg.png"]
    assert ref["src"].endswith(".webp") and ref["avif"].endswith(".avif")
    assert (ref["width"], ref["height"]) == (768, 568)
    # Fichier orphelin supprimé au build suivant
    stale = tmp_path / "curious-village" / "assets" / "common" / "vieux.webp"
    stale.write_bytes(b"x")
    assert build(apk_path, tmp_path, workers=2, only={2, 39}).removed == 1
    assert not stale.exists()


def test_planches_de_sprites(data: Extraction) -> None:
    sheet = data.game["sprites"]["ani/slidepuzzle.png"]
    assert sheet["animations"]["car"] == [7]
    assert sheet["frames"][7] == {"x": 0, "y": 160, "width": 120, "height": 60}
    assert "ani/slidepuzzle2.png" in puzzle(data, 13)["assets"]["files"]


def test_fonds_du_moteur(data: Extraction) -> None:
    # Échiquier selon la taille (opcode 59), table d'allumettes sauf fond propre.
    assert puzzle(data, 16)["assets"]["background"] == "bg/chess_4_bg.png"
    assert puzzle(data, 20)["assets"]["background"] == "bg/chess_8_bg.png"
    assert puzzle(data, 1)["assets"]["background"] == "bg/match_bg.png"
    assert puzzle(data, 25)["assets"]["background"] == "bg/q25_bg.png"


def test_correction_des_cibles_de_163(data: Extraction) -> None:
    # Cibles recalées sur les villages du fond HD (décalage mesuré, voir adapter.py).
    targets = [x["args"] for x in puzzle(data, 163)["params"] if x["op"] == 212]
    assert targets == [[536, 171, 30.0, "true"], [266, 171, 30.0, "false"]]


def test_indices_factices_retires(data: Extraction) -> None:
    # « This is a hint 157_2. » : texte de remplissage de l'APK, jamais affiché.
    for lang in data.langs.values():
        hints = [h for t in lang["puzzles"].values() for h in t["hints"]]
        assert not any(h.startswith("This is a hint") for h in hints)
    # Énigme 160 (id 157) : un seul vrai indice.
    assert len(data.langs["fr"]["puzzles"]["157"]["hints"]) == 1


def test_enigmes_bonus(data: Extraction) -> None:
    # 28 énigmes hors de l'histoire (136 à 163 affichées) : marquées bonus, à 0 picarat.
    bonus = [p for p in data.game["puzzles"] if p.get("bonus")]
    assert len(bonus) == 28
    assert sorted(p["number"] for p in bonus) == list(range(136, 164))
    assert all(max(p.get("picarats", [0])) == 0 for p in bonus)


def test_fonds_de_l_accueil(data: Extraction) -> None:
    # L'écran titre et 21 lieux de jour, tous présents, fichiers inclus.
    backdrops = data.game["backdrops"]
    assert len(backdrops) == 22 and backdrops[0] == "bg/select_title.png"
    assert all(b in data.game["files"] for b in backdrops)


def test_titres_des_morceaux(data: Extraction) -> None:
    # Les 19 titres de la salle de musique, par fichier ; recoupés avec les rôles.
    titles = data.langs["fr"]["musicTitles"]
    assert len(titles) == 19
    assert titles["bgm_009"] == "Thème de Layton"
    assert titles["bgm_003"] == "Enigmes"
    assert data.game["music"]["menu"]["src"].endswith("bgm_009.webm")
    assert data.game["music"]["puzzle"]["src"].endswith("bgm_003.webm")
