import zipfile

from pipeline.common.gds import parse
from pipeline.games.curious_village import numbering


def test_ordre_de_l_histoire(apk: zipfile.ZipFile) -> None:
    order = numbering.story_order(apk.read(numbering.LIB))
    # Énigme 001 : « Le village mystérieux » (q24), puis « La manivelle » (q23).
    assert order[:3] == [24, 23, 40]
    nums = numbering.numbers(range(1, 164), order)
    assert nums[24] == 1 and nums[23] == 2
    assert sorted(nums.values()) == list(range(1, 164))
    # Hors de l'histoire (bonus) : après 135, dans l'ordre interne.
    assert nums[61] == 136 and nums[163] == 163


def test_picarats(apk: zipfile.ZipFile) -> None:
    values = numbering.picarats(parse(apk.read("assets/data/script/pcarot/pscript.gds")))
    assert len(values) == 163
    # Le village mystérieux vaut 10 picarats (écran d'ouverture du jeu).
    assert values[24] == [10, 8, 6]
