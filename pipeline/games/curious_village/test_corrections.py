import collections
import zipfile

from pipeline.common.gds import parse
from pipeline.games.curious_village import adapter, corrections


def test_majuscules_et_a_grave() -> None:
    assert corrections.correct("Etant donné que") == ("Étant donné que", ["Etant"])
    assert corrections.correct("A vous de jouer!")[0] == "À vous de jouer!"
    assert corrections.correct("au minimum#x? A titre d'exemple")[0] == (
        "au minimum#x? À titre d'exemple"
    )
    assert corrections.correct('propriété.\n"A celui qui')[0] == 'propriété.\n"À celui qui'
    # Début de paragraphe sans ponctuation avant (énigme 31).
    assert corrections.correct("C = 6\n\nA quoi D")[0] == "C = 6\n\nÀ quoi D"


def test_noms_de_figures_intacts() -> None:
    for text in (
        "L'itinéraire A part vers le sud",
        "Le responsable est forcément A ou C.",
        "d'aller du point A au point B",
        "L'entreprise A vous offre 100 000 euros",
        "A = 0\nB = 9",
        "Etangs",  # pas dans la liste : mot entier seulement
    ):
        assert corrections.correct(text) == (text, [])


def _raw_french(apk: zipfile.ZipFile) -> list[str]:
    """Textes français bruts du jeu : énoncés, réponses, indices, titres, catégories."""
    texts = [
        apk.read(n).decode("utf-8-sig")
        for n in apk.namelist()
        if n.startswith("assets/data-fr/qtext/") and n.endswith(".txt")
    ]
    titles = parse(apk.read("assets/data-fr/script/puzzletitle/qtitle.gds"))
    texts += [str(c.args[1]) for c in titles if c.opcode == adapter.OP_TITLE]
    # Catégorie et lieu (« Echecs »…)
    info = parse(apk.read("assets/data-fr/script/qinfo/qscript.gds"))
    texts += [str(a) for c in info if c.opcode == adapter.OP_INFO for a in c.args[1:3]]
    return texts


def test_chaque_regle_sert_et_le_resultat_est_stable(apk: zipfile.ZipFile) -> None:
    used: collections.Counter[str] = collections.Counter()
    for text in _raw_french(apk):
        fixed, applied = corrections.correct(text)
        used.update(a if not a.startswith("À ") else a.split(" ")[1] for a in applied)
        # Rien à corriger une deuxième fois.
        assert corrections.correct(fixed) == (fixed, [])
    for word in corrections.WORDS:
        assert used[word] > 0, f"règle inutile : {word}"
    for after in corrections.A_GRAVE_BEFORE:
        assert any(k.startswith(after) for k in used), f"règle inutile : À {after}"
    # Relevé du 11/12/2026 : 51 majuscules sans accent, 38 « À ».
    assert sum(used[w] for w in corrections.WORDS) == 51
    assert sum(v for k, v in used.items() if k not in corrections.WORDS) == 38


def test_sortie_du_pipeline(apk: zipfile.ZipFile) -> None:
    fr = adapter.extract(apk, only={60}).langs["fr"]["puzzles"]
    assert fr["60"]["title"].startswith("Équations")
    # Les autres langues ne sont pas touchées.
    en = adapter.extract(apk, only={60}).langs["en"]["puzzles"]
    assert "É" not in en["60"]["title"]
