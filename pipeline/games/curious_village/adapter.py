"""Adaptateur « Professeur Layton et l'Étrange Village HD » (APK Android) -> schéma commun.

Lit l'APK sur place. Règles de priorité des fichiers :
- paramètres d'énigme : data-EU/ surcharge data/ ;
- assets : data-<langue>/ (propre à la langue) > data-EU/ > data/.
"""

from __future__ import annotations

import re
import zipfile
from dataclasses import dataclass, field
from typing import Any

from pipeline.common import cri, spr
from pipeline.common.gds import Command, parse
from pipeline.games.curious_village import board as board_parts
from pipeline.games.curious_village import card as card_parts
from pipeline.games.curious_village import corrections, emblem, favicon, numbering
from pipeline.games.curious_village import counter as counter_parts
from pipeline.games.curious_village import judgement as judge
from pipeline.games.curious_village import thumbnail as thumb_parts

GAME_ID = "curious-village"
GAME_TITLE = "Professeur Layton et l'Étrange Village HD"
LANGS = ("fr", "en", "de", "es", "it")

OP_MECHANIC = 27  # [nom du moteur]
OP_BACKGROUND = 11  # [nom du fond .bgx, ?] ; préfixe « ?/ » : hypothèse « dossier de langue »
OP_FAILURE = 192  # [id] : image d'échec bg/q{id}f_bg (hypothèse, énigmes 101 et 120)
OP_INFO = 220  # qscript.gds : [id, catégorie, lieu]
OP_TITLE = 186  # qtitle.gds : [id, titre]

# Illustration de l'énigme dans l'index du jeu : 240×181 au centre d'une toile 768×568
# transparente (même cadre pour les 162 images, vérifié). Sert de vignette dans la liste.
THUMBNAIL = "bg/jiten_q{pid}.png"
THUMBNAIL_BOX = (264, 141, 504, 322)

COMMON_ROOTS = ("data-EU", "data")  # par priorité décroissante

# Éléments que le moteur affiche en dur pour certaines énigmes (absents des paramètres).
# Énigme 23 : manivelle vue sous 4 angles, à toucher pour changer de vue (le fond dit
# « ◀ Touchez la manivelle »). Seul q23_gear est cité par nom dans le moteur. Position
# choisie à l'œil (hypothèse) : zone vide à gauche de la flèche, manche fondu en haut.
FRAME_CYCLERS: dict[int, tuple[str, int, int]] = {
    23: ("ani/q23_gear", 45, 0),
}

SLIDE_SHEETS = (
    "ani/slidepuzzle.png",
    "ani/slidepuzzle.spr",
    "ani/slidepuzzle2.png",
    "ani/slidepuzzle2.spr",
)

# Assets génériques qu'un moteur affiche sans qu'ils soient cités dans les paramètres.
RIVER_SPRITES = tuple(
    f"ani/river_{n}.{ext}"
    for n in ("raft", "man", "wolf", "chicken", "sheep", "cabbage", "count", "fail")
    for ext in ("png", "spr")
)

ENGINE_FILES: dict[str, tuple[str, ...]] = {
    # main qui pointe la cible retenue ; bandeau « Redessinez votre cercle. » (traduit)
    "Trace Button": ("ani/point_trace.png", "ani/retry_trace.png"),
    # planches de pièces ; l'opcode 170 [1] choisit slidepuzzle2 (hypothèse)
    "Slide Puzzle": SLIDE_SHEETS,
    "Slide Puzzle 2": SLIDE_SHEETS,
    # allumette (et ses poignées), chiffres du compteur, table par défaut
    "Match": (
        "ani/match.png",
        "ani/match.spr",
        "ani/matchnum.png",
        "ani/matchnum.spr",
        "bg/match_bg.png",
    ),
    # dames ; l'échiquier dépend de la taille (voir engine_background)
    "Queen": ("ani/queen_gfx.png", "ani/queen_gfx.spr"),
    # pièces (et leur ombre), chiffres du compteur (ceux de Match : même icône « : » du fond)
    "Coin": ("ani/coin.png", "ani/coin.spr", "ani/matchnum.png", "ani/matchnum.spr"),
    # balance en pièces détachées, poids numérotés, chiffres du compteur, étiquette
    # « Réponse » (q11_answer, traduite ; partagée avec la 29 : hypothèse)
    "Scale": (
        "ani/scale.png",
        "ani/scale.spr",
        "ani/weights.png",
        "ani/weights.spr",
        "ani/scale_count.png",
        "ani/scale_count.spr",
        "ani/q11_answer.png",
        "ani/q11_answer.spr",
    ),
    # radeau, passeur, animaux, chou, compteur de traversées, bandeau d'échec (traduit)
    "River Cross": RIVER_SPRITES,
    "River Cross 2": RIVER_SPRITES,
}

# Coordonnées décalées dans les données du jeu, corrigées ici (énigme -> opcode -> dx, dy).
# 163 : les deux cibles 212 tombent à côté des villages du fond HD, décalées d'environ
# 90 px à gauche et 23 px trop bas (mesuré sur les centres des deux villages ; les 14
# autres Trace Button sont justes). Reste probable de la mise en page DS.
POSITION_FIXES: dict[int, dict[int, tuple[float, float]]] = {
    163: {212: (90, -23)},
}


def _fixed_args(pid: int, opcode: int, args: list[Any]) -> list[Any]:
    shift = POSITION_FIXES.get(pid, {}).get(opcode)
    if not shift or len(args) < 2:
        return args
    return [args[0] + shift[0], args[1] + shift[1], *args[2:]]


OP_QUEEN_BOARD = 59  # [x, y, n] : échiquier n×n


def engine_background(mechanic: str, commands: list[Command]) -> str | None:
    """Fond dessiné par le moteur quand l'énigme n'en a pas (hypothèse : les fonds
    génériques chess_{n}_bg et match_bg ne sont cités nulle part ailleurs)."""
    if mechanic == "Queen":
        board = next((c.args for c in commands if c.opcode == OP_QUEEN_BOARD and c.args), None)
        return f"bg/chess_{board[2]}_bg.png" if board and len(board) > 2 else None
    if mechanic == "Match":
        return "bg/match_bg.png"
    if mechanic == "Coin":
        return "bg/coin_bg.png"
    if mechanic == "Scale":
        # 29 n'a pas de fond : celui de la 11 (balance seule, sans texte). Hypothèse.
        return "bg/q11_bg.png"
    if mechanic == "River Cross 2":
        # 28 n'a pas de fond : celui de la 12 (la même rivière). Hypothèse.
        return "bg/q12_bg.png"
    return None


# Musique par rôle (identifiée à l'écoute par l'utilisateur, les noms de cue ne disent
# rien) : thème principal pour les menus, thème des énigmes. Voir docs/audio.md.
MUSIC_ACB, MUSIC_AWB = "sound/bgm.acb", "sound/bgm.awb"
MUSIC: dict[str, str] = {"menu": "BGM_009", "puzzle": "BGM_003"}

# Salle de musique du jeu (bonus) : le morceau n (otext/music<n>.txt, son titre) joue la cue
# BGM_<JUKEBOX[n-1]>. Table lue dans libll1.so, MusicModeObject::SelectMusic (octets à
# 0xf82d4, indexés par n - 1, passés à LoadBGMDirect). Recoupé : 1 « Thème de Layton » =
# BGM_009 (menu), 5 « Énigmes » = BGM_003 (énigmes). Voir docs/audio.md.
JUKEBOX: tuple[int, ...] = (9, 17, 1, 2, 3, 4, 5, 14, 6, 8, 13, 10, 7, 12, 15, 11, 16, 18, 19)

# Bruitages par rôle, lus dans le code natif du jeu (octet « son » de chaque bouton de
# l'écran d'énigme, appels à PlaySound) : voir docs/audio.md.
SOUNDS_ACB = "sound/se.acb"
VOICES_ACB = "sound/sp.acb"
SOUNDS: dict[str, str] = {
    "hints": "SE_008",  # Indices
    "quit": "SE_003",  # Quitter
    "memo": "SE_017",  # Notes
    "retry": "SE_010",  # Réessayer
    "submit": "SE_011",  # Valider
    "tab": "SE_017",  # onglets Indice 1/2/3
    "back": "SE_009",  # Retour (fermer les indices ; Annuler, choix du portage)
    "close": "SE_004",  # fermer les notes
    # Écran d'ouverture de l'énigme : voix chargée par QuestionIntroObject (LoadSP(1)),
    # jouée au fondu d'entrée (PlaySound(0) rejoue la voix chargée).
    "intro": "SP_001",
    # Écriture de l'énoncé : son n° 41 du constructeur de SoundObject (PlayTextSound).
    "type": "SE_041",
    # Toucher qui lance l'énigme : qBaseObject::DoWaitTouch (PlaySound(13)).
    "touch": "SE_013",
    # Balance en équilibre : oScaleObject::DoFakeBalance joue PlaySound(0x9f) pendant
    # l'hésitation du fléau.
    "balance": "SE_159",
    # Gestes des mécaniques : PlaySound(n) des fonctions Process de chaque objet du jeu.
    # Le rôle (prendre / poser…) est déduit des appels voisins : **hypothèses**, voir
    # docs/audio.md (« Mécaniques »).
    "match.pick": "SE_152",  # oMatchManagerObject : après TouchingMiddle/Left/Right
    "match.drop": "SE_150",  # oMatchObject : quand le stylet est relevé
    "coin.pick": "SE_153",  # oCoinManagerObject : pièce touchée (InArea)
    "coin.drop": "SE_151",
    "drag.pick": "SE_175",  # oDragManagerObject, oQueenObject (dame retirée)
    "drag.drop": "SE_176",  # oDragManagerObject, oQueenObject (avant RepositionQueen)
    "cup.lift": "SE_165",  # oCupObject : après CanFloat
    # SE_003 (après CanPour) n'est pas joué : à l'écoute, c'est le son de fermeture d'un
    # dialogue. SE_166 / SE_167 : attribués à l'écoute par l'utilisateur (13/12/2026).
    "cup.flow": "SE_167",  # oCupObject : le liquide coule
    "cup.back": "SE_166",  # oCupObject : le verre se repose
    "scale.pick": "SE_156",  # oScaleObject::Process : poids touché
    "scale.drop": "SE_157",  # oScaleObject::RePositionWeight
    "river.board": "SE_170",  # oRiverCrosserObject : monter sur le radeau
    "river.unboard": "SE_171",  # … en descendre
    # Échec et traversée : attribués à l'écoute par l'utilisateur (13/12/2026), à l'inverse
    # de ce que suggérait le code (SE_172 après KillChickens).
    "river.fail": "SE_173",
    "river.sail": "SE_172",
    # Glissement (boucle de oSlidePieceObject) : pièce qui ne va qu'en ligne (voitures de
    # la 80) → SE_180, moteur ; pièce libre (Move4Way) → SE_185, SE_188 pour l'id 124.
    "slide.move": "SE_180",
    "slide.move4": "SE_185",
    "slide.move4.alt": "SE_188",
    "tile.pick": "SE_210",  # qTileObject::DrawAll : tuile touchée
    "tile.drop": "SE_211",  # oTileObject::Process : tuile posée
    "line.add": "SE_200",  # oGridManagerObject (Cut Puzzle) : trait ajouté
    "switch.on": "SE_206",  # qOnOffObject : interrupteur qui passe à « allumé »
    "switch.off": "SE_205",
    "switch.alt.on": "SE_226",  # même choix, énigme d'identifiant 26
    "switch.alt.off": "SE_225",
    "connect.link": "SE_162",  # oConnectGridObject::CheckLetter : chemin achevé
    # Taquin résolu (oSlideGridObject::Check) : but par cases de sortie (voitures de la 80)
    # → SE_181 ; sinon SE_186 pour les identifiants 136, 142, 143, SE_187 pour les autres.
    "slide.done": "SE_187",
    "slide.done.alt": "SE_186",
    "slide.done2": "SE_181",
    # Dames à la validation (qQueenObject::Do) : juste → SE_215 ; sinon SE_216 si des
    # dames sont en prise (RedExists).
    "queen.done": "SE_215",
    "queen.wrong": "SE_216",
}

# Assets d'interface par rôle (écran titre du jeu) : boutons « Débuter » et « Continuer »
# (2 états empilés, traduits), logo du jeu (traduit), ruelle du village (fond du choix
# de jeu), affiche Layton et Luke.
UI: dict[str, str] = {
    "startButton": "ani/startbutton.png",
    "continueButton": "ani/continuebutton.png",
    "logo": "ani/title_logo.png",
    "backdrop": "bg/select_title.png",
    "poster": "bg/title_full.png",
    # anneaux dorés affichés au toucher, plume animée de l'attente
    "tapEffect": "ani/touch_icon.png",
    "loading": "ani/cursor_wait.png",
    # boutons de l'écran d'énigme (Indices, Quitter, Notes, Réessayer, Valider) et
    # boutons génériques (Annuler, Retour, onglets des indices), traduits
    "puzzleCommands": "ani/nazo_command.png",
    "buttons": "ani/buttons.png",
    # figurines de Layton de l'index des énigmes (animations gold, silver, bronz, normal) ;
    # le site marque d'or une énigme résolue (docs/progress.md)
    "solvedMark": "ani/jiten_prize.png",
    # « TOUCHEZ! » (traduit) qui clignote pendant l'écriture de l'énoncé
    "touchPrompt": "ani/qend_touch.png",
    # chapeau de Layton dans son cercle, découpé du fond des picarats (sans texte)
    "emblem": "bg/picarat_bg_wifi.emblem.png",
    # cadre de réponse de « Inscrire la réponse » (1 à 8 cases, plume), posé sur le plateau
    "answerFrame": "ani/nazo_input_frame.png",
    # tableaux de l'écran des indices (un par onglet, encoche à sa place), 768×626
    "hintBoard1": "bg/hint_1.png",
    "hintBoard2": "bg/hint_2.png",
    "hintBoard3": "bg/hint_3.png",
    # panneau de progression du menu (résolues, score, temps…), libellés traduits, 640×567
    "progressBoard": "bg/menutop2.board.png",
    # notes (mémo) : planche de bois et boutons (crayons, gommes, palette, tout effacer),
    # bulle des couleurs avec ses pastilles, bouton de fermeture
    "memoBar": "ani/memo_btn.png",
    "memoPalette": "ani/memo_palette_menu.png",
    "memoClose": "ani/memo_close.png",
}

# Fonds de l'accueil et de la liste, un tiré au hasard à chaque visite (choix de
# l'utilisateur, 12/12/2026) : l'écran titre et les lieux du village de jour, en
# extérieur. Écartés : intérieurs, nuit, et les lieux de la fin du jeu (ruines, haut de la
# tour, statue) qui dévoileraient l'histoire.
BACKDROPS: list[str] = [
    "bg/select_title.png",
    *(
        f"bg/room_{n}_bg.png"
        for n in (1, 2, 3, 4, 5, 10, 11, 14, 15, 16, 17, 18, 19, 20, 53, 54, 55, 56, 57, 65, 93)
    ),
]


@dataclass
class Extraction:
    game: dict[str, Any]
    langs: dict[str, dict[str, Any]]
    # fichier brut à produire (chemin de sortie relatif) -> chemin dans l'APK ;
    # build.py le convertit (images) ou le copie tel quel.
    copies: dict[str, str] = field(default_factory=dict)
    # piste à encoder (chemin de sortie relatif) -> piste CRI
    music: dict[str, cri.Track] = field(default_factory=dict)
    # bruitage à encoder (chemin de sortie relatif) -> piste CRI (archive intégrée)
    sounds: dict[str, cri.Track] = field(default_factory=dict)
    # fichier déjà prêt (chemin de sortie relatif) -> octets, écrit tel quel (icônes)
    ready: dict[str, bytes] = field(default_factory=dict)


class Apk:
    def __init__(self, z: zipfile.ZipFile) -> None:
        self.z = z
        self.names = set(z.namelist())

    def gds(self, path: str) -> list[Command]:
        return parse(self.z.read(path))

    def text(self, path: str) -> str | None:
        if path not in self.names:
            return None
        return self.z.read(path).decode("utf-8-sig").replace("\r\n", "\n").strip()

    def common(self, logical: str) -> str | None:
        """Chemin APK d'un asset commun à toutes les langues."""
        logical = source_logical(logical)
        for root in COMMON_ROOTS:
            path = f"assets/{root}/{logical}"
            if path in self.names:
                return path
        return None

    def localized(self, logical: str, lang: str) -> str | None:
        path = f"assets/data-{lang}/{source_logical(logical)}"
        return path if path in self.names else None

    def exists_any(self, logical: str) -> bool:
        """Présent en commun ou dans au moins une langue."""
        return self.common(logical) is not None or any(self.localized(logical, lg) for lg in LANGS)


def params_of(apk: Apk, pid: int) -> list[Command]:
    for root in COMMON_ROOTS:
        path = f"assets/{root}/script/qscript/q{pid}_param.gds"
        if path in apk.names:
            return apk.gds(path)
    return []


def _strip_lang_prefix(name: str) -> str:
    return name.removeprefix("?/")


def logical_files(apk: Apk, pid: int, commands: list[Command]) -> list[str]:
    """Noms logiques des assets d'une énigme : par motif de nom, références dans les
    paramètres et assets génériques de son moteur."""
    found: set[str] = set()
    mechanic = next((str(c.args[0]) for c in commands if c.opcode == OP_MECHANIC and c.args), "")
    found.update(ENGINE_FILES.get(mechanic, ()))
    engine_bg = engine_background(mechanic, commands)
    if engine_bg:
        found.add(engine_bg)
    pattern = re.compile(rf"^assets/data[^/]*/((?:bg|ani)/q{pid}(?:[a-z_][^/]*)?\.(?:png|spr))$")
    for name in apk.names:
        m = pattern.match(name)
        if m:
            found.add(m.group(1))
    for c in commands:
        for arg in c.args:
            if not isinstance(arg, str):
                continue
            if arg.endswith(".bgx"):
                found.add("bg/" + _strip_lang_prefix(arg).removesuffix(".bgx") + ".png")
            elif arg.endswith(".spr"):
                stem = "ani/" + _strip_lang_prefix(arg).removesuffix(".spr")
                found.update((stem + ".spr", stem + ".png"))

    def exists(logical: str) -> bool:
        return apk.common(logical) is not None or any(apk.localized(logical, lg) for lg in LANGS)

    return sorted(f for f in found if exists(f))


CUP_BACKGROUND = "bg/cup_bg.png"


def background_of(pid: int, commands: list[Command], files: list[str]) -> str | None:
    for c in commands:
        if c.opcode == OP_BACKGROUND and c.args and isinstance(c.args[0], str):
            name = "bg/" + _strip_lang_prefix(c.args[0]).removesuffix(".bgx") + ".png"
            if name in files:
                return name
    default = f"bg/q{pid}_bg.png"
    return default if default in files else None


# Images dérivées d'une image du jeu : « x.word.png » vient de « x.png », transformée
# avant l'encodage (docs/judgement.md).
DERIVED = {
    ".word.png": card_parts.word,
    ".skyline.png": card_parts.skyline,
    ".emblem.png": emblem.emblem,
    ".thumb.png": thumb_parts.thumbnail,
    ".board.png": board_parts.board,
    ".counter.png": counter_parts.counter,
}


def source_logical(logical: str) -> str:
    for suffix in DERIVED:
        if logical.endswith(suffix):
            return logical.removesuffix(suffix) + ".png"
    return logical


def transform_of(logical: str):  # noqa: ANN201
    """Transformation à appliquer au PNG source d'une image dérivée, ou None."""
    for suffix, fn in DERIVED.items():
        if logical.endswith(suffix):
            return fn
    return None


TRANSFORM_VERSION = (
    f"{card_parts.VERSION}+{emblem.VERSION}+{thumb_parts.VERSION}+{board_parts.VERSION}"
    f"+{counter_parts.VERSION}"
)


def crop_of(logical: str) -> tuple[int, int, int, int] | None:
    """Zone utile d'une image, si elle doit être recadrée avant l'encodage."""
    return THUMBNAIL_BOX if re.fullmatch(r"bg/jiten_q\d+\.png", logical) else None


def _any_lang(apk: Apk, logical: str) -> str | None:
    """Chemin dans l'APK : image commune, sinon la première langue qui l'a."""
    return apk.common(logical) or next(
        (p for lg in LANGS if (p := apk.localized(logical, lg))), None
    )


def _widgets(apk: Apk, pid: int) -> list[dict[str, Any]]:
    if pid not in FRAME_CYCLERS:
        return []
    stem, x, y = FRAME_CYCLERS[pid]
    source = apk.common(stem + ".spr")
    if source is None:
        return []
    sprite = spr.parse(apk.z.read(source))
    frames = [{"x": f.x, "y": f.y, "width": f.width, "height": f.height} for f in sprite.frames]
    return [{"type": "frame-cycler", "image": stem + ".png", "frames": frames, "x": x, "y": y}]


def extract(z: zipfile.ZipFile, only: set[int] | None = None) -> Extraction:
    """Extrait toutes les énigmes, ou seulement celles de `only` (tests, débogage)."""
    apk = Apk(z)
    first = LANGS[0]
    titles_ref = {
        c.args[0]: c.args[1]
        for c in apk.gds(f"assets/data-{first}/script/puzzletitle/qtitle.gds")
        if c.opcode == OP_TITLE
    }
    ids = sorted(int(i) for i in titles_ref if only is None or int(i) in only)
    # Numéro affiché (ordre de l'histoire) et valeur en picarats.
    story = numbering.story_order(apk.z.read(numbering.LIB))
    shown_number = numbering.numbers((int(i) for i in titles_ref), story)
    values = numbering.picarats(apk.gds("assets/data/script/pcarot/pscript.gds"))

    puzzles: list[dict[str, Any]] = []
    all_files: set[str] = set()
    for pid in ids:
        commands = params_of(apk, pid)
        mechanic = next(
            (str(c.args[0]) for c in commands if c.opcode == OP_MECHANIC and c.args), "unknown"
        )
        files = logical_files(apk, pid, commands)
        all_files.update(files)
        assets: dict[str, Any] = {"files": files}
        background = background_of(pid, commands, files) or engine_background(mechanic, commands)
        # Récipients : le fond sans la bande jaune de la consigne (counter.py).
        if background == CUP_BACKGROUND:
            background = CUP_BACKGROUND.replace(".png", ".counter.png")
            files[files.index(CUP_BACKGROUND)] = background
            all_files.discard(CUP_BACKGROUND)
            all_files.add(background)
        if background:
            assets["background"] = background
        widgets = _widgets(apk, pid)
        for w in widgets:
            if w["image"] not in files:
                files.append(w["image"])
                all_files.add(w["image"])
        if widgets:
            assets["files"] = sorted(files)
        solution = f"bg/q{pid}a_bg.png"
        if solution in files:
            assets["solution"] = solution
        failure = next(
            (f"bg/q{c.args[0]}f_bg.png" for c in commands if c.opcode == OP_FAILURE and c.args),
            None,
        )
        if failure in files:
            assets["failure"] = failure
        # Hors de `files` : la vignette sert à la liste, pas à l'écran de l'énigme.
        thumbnail = THUMBNAIL.format(pid=pid)
        if apk.common(thumbnail):
            assets["thumbnail"] = thumbnail
            all_files.add(thumbnail)
        elif background := assets.get("background"):
            # Pas d'illustration d'index (163) : vignette tirée du fond de l'énigme.
            derived = background.removesuffix(".png") + ".thumb.png"
            assets["thumbnail"] = derived
            all_files.add(derived)
        puzzles.append(
            {
                "id": pid,
                "number": shown_number[pid],
                **({"picarats": values[pid]} if pid in values else {}),
                # Hors de la table de l'histoire : énigme bonus (0 picarat dans le jeu).
                **({"bonus": True} if pid not in story else {}),
                "mechanic": mechanic,
                "params": [
                    {"op": c.opcode, "args": _fixed_args(pid, c.opcode, c.args)}
                    for c in commands
                    if c.opcode != OP_MECHANIC
                ],
                "assets": assets,
                "solver": judge.solver({c.opcode for c in commands}) or "layton",
                **({"widgets": widgets} if widgets else {}),
            }
        )

    ui = {role: logical for role, logical in UI.items() if apk.exists_any(logical)}
    # Sans leur .spr : le découpage du bouton varie selon la langue (largeur du texte) ;
    # ses deux états sont empilés, le front prend la moitié voulue.
    all_files.update(ui.values())
    # Le découpage n'est utile (et identique partout) que pour les sprites communs.
    for logical in ui.values():
        spr_name = logical.removesuffix(".png") + ".spr"
        if apk.common(spr_name):
            all_files.add(spr_name)

    backdrops = [b for b in BACKDROPS if apk.exists_any(b)]
    all_files.update(backdrops)

    judgement: dict[str, dict[str, Any]] = {}
    for character in judge.SIDES:
        seq = {o: judge.sequence(character, o) for o in judge.FRAMES}
        names = [f for q in seq.values() for f in judge.files(q)]
        if all(apk.exists_any(f) for f in names):
            # Zone du personnage sur chaque image : cadrage des plans en largeur.
            for q in seq.values():
                for step in q["steps"]:
                    if (frame := step.get("frame")) and (src := _any_lang(apk, frame)):
                        step["box"] = judge.content_box(apk.z.read(src))
            # La carte étendue à tout l'écran : mot, ville et couleurs du fond.
            for q in seq.values():
                stem = q["card"].removesuffix(".png")
                src = _any_lang(apk, q["card"])
                if src:
                    q["cardParts"] = {
                        "word": f"{stem}.word.png",
                        "skyline": f"{stem}.skyline.png",
                        "colors": card_parts.colors(apk.z.read(src)),
                    }
                    names += [q["cardParts"]["word"], q["cardParts"]["skyline"]]
            judgement[character] = seq
            all_files.update(names)

    copies: dict[str, str] = {}
    common_map: dict[str, dict[str, Any]] = {}
    for logical in sorted(all_files):
        src = apk.common(logical)
        if src:
            out = f"assets/common/{logical}"
            common_map[logical] = {"src": out}
            copies[out] = src

    sprites: dict[str, dict[str, Any]] = {}
    for logical in sorted(all_files):
        png = logical.removesuffix(".spr") + ".png"
        if not logical.endswith(".spr") or png not in all_files:
            continue
        data = _shared_spr(apk, logical)
        if data is not None:
            sprites[png] = _sprite_sheet(spr.parse(data))

    langs: dict[str, dict[str, Any]] = {}
    for lang in LANGS:
        langs[lang] = _lang_data(apk, lang, ids, sorted(all_files), copies)
    # Découpage propre à la langue pour les sprites d'interface traduits : le texte
    # des boutons change leur largeur, donc leur découpage.
    for logical in ui.values():
        spr_name = logical.removesuffix(".png") + ".spr"
        if apk.common(spr_name):
            continue
        for lang in LANGS:
            path = apk.localized(spr_name, lang)
            if path:
                sheet = _sprite_sheet(spr.parse(apk.z.read(path)))
                langs[lang].setdefault("sprites", {})[logical] = sheet

    music_files: dict[str, cri.Track] = {}
    music: dict[str, dict[str, Any]] = {}
    acb, awb = apk.common(MUSIC_ACB), apk.common(MUSIC_AWB)
    if acb and awb:
        tracks = cri.acb_tracks(apk.z.read(acb), apk.z.read(awb))
        for role, cue in MUSIC.items():
            track = tracks.get(cue)
            if track is None:
                continue
            out = f"assets/common/audio/{cue.lower()}.webm"
            music_files[out] = track
            ref: dict[str, Any] = {"src": out, "duration": round(track.samples / track.rate, 4)}
            if track.loop:
                ref["loopStart"] = round(track.loop[0] / track.rate, 4)
                ref["loopEnd"] = round(track.loop[1] / track.rate, 4)
            music[role] = ref

    # Bruitages des boutons (par rôle) et sons de la séquence de jugement (rôle = cue).
    sound_files: dict[str, cri.Track] = {}
    sounds: dict[str, dict[str, Any]] = {}
    wanted = {**SOUNDS, **{judge.sound_role(c): c for c in judge.cues()}}
    banks: dict[str, cri.Track] = {}
    for bank in (SOUNDS_ACB, VOICES_ACB):
        path = apk.common(bank)
        if path:
            banks.update(cri.acb_tracks(apk.z.read(path)))
    for role, cue in wanted.items():
        track = banks.get(cue)
        if track is None:
            continue
        out = f"assets/common/audio/{cue.lower()}.webm"
        sound_files[out] = track
        sounds[role] = {"src": out, "duration": round(track.samples / track.rate, 4)}

    # Titres traduits des morceaux (salle de musique du jeu), par nom de fichier.
    for lang in LANGS:
        titles = {
            f"bgm_{n:03d}": title
            for i, n in enumerate(JUKEBOX)
            if (title := apk.text(f"assets/data-{lang}/otext/music{i + 1}.txt"))
        }
        if titles:
            langs[lang]["musicTitles"] = titles

    game = {
        "schemaVersion": 1,
        "game": {"id": GAME_ID, "title": GAME_TITLE},
        "langs": list(LANGS),
        "files": common_map,
        "sprites": sprites,
        "puzzles": puzzles,
        **({"music": music} if music else {}),
        **({"sounds": sounds} if sounds else {}),
        **({"ui": ui} if ui else {}),
        **({"backdrops": backdrops} if backdrops else {}),
        **({"judgement": judgement} if judgement else {}),
    }
    # Icônes du site : le chapeau du bouton « Débuter » (identique dans toutes les langues).
    ready: dict[str, bytes] = {}
    start = _any_lang(apk, "ani/startbutton.png")
    if start:
        ready.update(favicon.icons(z.read(start)))
    return Extraction(
        game=game,
        langs=langs,
        copies=copies,
        music=music_files,
        sounds=sound_files,
        ready=ready,
    )


def _shared_spr(apk: Apk, logical: str) -> bytes | None:
    """Octets d'un .spr commun, ou propre aux langues mais identique dans toutes.

    Un .spr localisé (ex. cup_gfx, dont l'image porte du texte) n'a qu'un découpage dans
    le schéma commun : s'il différait selon la langue, ce serait faux pour certaines.
    Le cas n'existe pas dans les énigmes de ce jeu ; on refuse plutôt que de se tromper.
    """
    common = apk.common(logical)
    if common:
        return apk.z.read(common)
    versions = {apk.z.read(p) for lg in LANGS if (p := apk.localized(logical, lg))}
    if len(versions) > 1:
        raise ValueError(f"{logical} : découpage différent selon la langue")
    return versions.pop() if versions else None


def _sprite_sheet(sprite: spr.Sprite) -> dict[str, Any]:
    return {
        "frames": [
            {"x": f.x, "y": f.y, "width": f.width, "height": f.height} for f in sprite.frames
        ],
        "animations": {a.name: a.frames for a in sprite.sequences if a.frames},
    }


# Indice factice laissé par les développeurs (« This is a hint 157_2. »), dans toutes les
# langues, pour les indices 2 et 3 de neuf énigmes bonus (152 à 162, sauf 154 et 157) :
# on le retire.
PLACEHOLDER_HINT = re.compile(r"^This is a hint \d+_\d+\.?$")


def correct_entry(entry: dict[str, Any]) -> dict[str, Any]:
    """Coquilles de la traduction française corrigées (voir corrections.py)."""
    out: dict[str, Any] = {}
    for key, value in entry.items():
        if isinstance(value, str):
            out[key] = corrections.correct(value)[0]
        elif isinstance(value, list):
            out[key] = [corrections.correct(v)[0] if isinstance(v, str) else v for v in value]
        else:
            out[key] = value
    return out


def _lang_data(
    apk: Apk, lang: str, ids: list[int], files: list[str], copies: dict[str, str]
) -> dict[str, Any]:
    base = f"assets/data-{lang}"
    titles = {
        c.args[0]: c.args[1]
        for c in apk.gds(f"{base}/script/puzzletitle/qtitle.gds")
        if c.opcode == OP_TITLE
    }
    info = {
        c.args[0]: c.args[1:]
        for c in apk.gds(f"{base}/script/qinfo/qscript.gds")
        if c.opcode == OP_INFO
    }
    texts: dict[str, Any] = {}
    for pid in ids:
        q = f"{base}/qtext/"
        entry: dict[str, Any] = {"title": str(titles.get(pid, ""))}
        category, location = (list(info.get(pid, [])) + [None, None])[:2]
        if category and category != "None":
            entry["category"] = str(category)
        if location and location != "None":
            entry["location"] = str(location)
        for key, prefix in (("question", "q"), ("correct", "c"), ("fail", "f")):
            entry[key] = apk.text(f"{q}{prefix}_{pid}.txt") or ""
        hints = [apk.text(f"{q}h_{pid}_{k}.txt") for k in (1, 2, 3)]
        entry["hints"] = [h for h in hints if h and not PLACEHOLDER_HINT.match(h)]
        if lang == "fr":
            entry = correct_entry(entry)
        texts[str(pid)] = entry

    file_map: dict[str, dict[str, Any]] = {}
    for logical in files:
        src = apk.localized(logical, lang)
        if src:
            out = f"assets/{lang}/{logical}"
            file_map[logical] = {"src": out}
            copies[out] = src
    return {"schemaVersion": 1, "lang": lang, "files": file_map, "puzzles": texts}
