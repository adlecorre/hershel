import zipfile

from pipeline.games.curious_village import judgement as judge


def test_reussite_de_layton() -> None:
    seq = judge.sequence("layton", "correct")
    frames = [s.get("frame") for s in seq["steps"]]
    # 13 images, un écran noir de 8 trames avant la pose (seule attente non nulle).
    assert len([f for f in frames if f]) == 13 and frames.count(None) == 1
    assert frames[0] == "bg/judge_l1_bg.png" and seq["card"] == "bg/judge_l14_bg.png"
    # Plan 1 : 3, 3 puis 7 + 6 trames avant le noir.
    assert [s["ms"] for s in seq["steps"][:3]] == [50.0, 50.0, 216.7]
    assert seq["steps"][0]["fadeIn"] == 66.7
    pose = next(s for s in seq["steps"] if s.get("frame") == "bg/judge_l10_bg.png")
    assert pose["sound"] == "se_032" and "fadeIn" in pose
    # Environ 99 trames : la musique (105 trames) s'éteint avec l'animation.
    total = sum(s["ms"] for s in seq["steps"])
    assert 1600 < total < 1700
    assert seq["voices"] == ["sp_009", "sp_010", "sp_011"]
    assert seq["startVoices"] == ["sp_003", "sp_004", "sp_005"]
    assert {"SP_003", "SP_008"} <= judge.cues()


def test_echec_de_luke_reprend_deux_plans_de_la_reussite() -> None:
    seq = judge.sequence("luke", "wrong")
    frames = [s["frame"] for s in seq["steps"] if "frame" in s]
    assert frames[:6] == [f"bg/judge_r{n}_bg.png" for n in range(1, 7)]
    assert frames[6] == "bg/judge_r107_bg.png" and seq["card"] == "bg/judge_r114_bg.png"
    assert seq["voices"] == ["sp_018", "sp_019", "sp_020"]


def test_juge_selon_le_parametre() -> None:
    assert judge.solver({28, 102}) == "luke"
    assert judge.solver({28}) is None


def test_zone_du_personnage(apk: zipfile.ZipFile) -> None:
    # Plan 1 : le personnage au milieu, du noir tout autour.
    x, y, w, h = judge.content_box(apk.read("assets/data/bg/judge_l1_bg.png"))
    assert x > 0 and x + w < 1 and y > 0 and w < 0.9
    # Pose finale : l'image 10 est un flou qui remplit tout ; la 13, nette, est coupée en bas.
    assert judge.content_box(apk.read("assets/data/bg/judge_l10_bg.png")) == [0, 0, 1, 1]
    _, y, _, h = judge.content_box(apk.read("assets/data/bg/judge_l13_bg.png"))
    assert y < 0.1 and y + h > 0.99
