import { assetRef, type Catalog } from '../../core/data.ts';
import { attemptedCount, journal, totalScore, useSolved } from '../../core/progress.ts';

/**
 * Panneau découpé et recomposé par le pipeline (bg/menutop2.board, voir board.py : case du
 * score raccourcie, « Position actuelle » retirée), en pixels de l'image.
 */
const W = 640;
const H = 478;

/**
 * Cases à remplir, relevées sur le panneau du jeu : sous chaque libellé, la place où le jeu
 * écrit la valeur (x, y, largeur, hauteur).
 */
const SLOTS = {
  solved: [36, 118, 200, 85],
  found: [36, 288, 200, 87],
  // Sur la ligne de « picarats », juste avant : « 4013 picarats ».
  score: [266, 108, 205, 44],
  coins: [456, 168, 145, 75],
  hours: [336, 335, 105, 40],
  minutes: [466, 335, 70, 40],
} as const;

function Slot({
  at,
  children,
  align = 'center',
}: {
  at: keyof typeof SLOTS;
  children: preact.ComponentChildren;
  align?: 'center' | 'end';
}) {
  const [x, y, w, h] = SLOTS[at];
  return (
    <span
      class={`progress-board__value progress-board__value--${at}`}
      style={{
        left: `${(x / W) * 100}%`,
        top: `${(y / H) * 100}%`,
        width: `${(w / W) * 100}%`,
        height: `${(h / H) * 100}%`,
        justifyContent: align === 'end' ? 'flex-end' : 'center',
      }}
    >
      {children}
    </span>
  );
}

/**
 * Panneau de progression du menu du jeu, rempli avec la progression gardée dans le
 * navigateur. Les pièces S.O.S. du jeu paient les indices ; ici les indices sont gratuits :
 * « ∞ ». Sans l'image du panneau, rien n'est affiché.
 */
export function ProgressBoard({ catalog }: { catalog: Catalog }) {
  const game = catalog.game.game.id;
  const solved = useSolved(game);
  const board = assetRef(catalog, catalog.game.ui?.progressBoard);
  if (!board) return null;
  const puzzles = catalog.game.puzzles;
  const j = journal(game);
  const minutes = Math.floor(j.playMs / 60_000);
  const score = totalScore(game, puzzles);
  const attempted = attemptedCount(game);
  const hours = Math.floor(minutes / 60);
  return (
    <section
      class="progress-board"
      aria-label="Votre progression"
      style={{ backgroundImage: `url("${board.src}")`, aspectRatio: `${W} / ${H}` }}
    >
      <Slot at="solved">
        <span aria-label={`${solved.size} énigmes résolues`}>{solved.size}</span>
      </Slot>
      {/* « Énigmes tentées » : libellé recomposé par le pipeline (board.py). */}
      <Slot at="found">
        <span aria-label={`${attempted} énigmes tentées`}>{attempted}</span>
      </Slot>
      <Slot at="score" align="end">
        <span aria-label={`Score total : ${score} picarats`}>{score}</span>
      </Slot>
      <Slot at="coins">
        <span aria-label="Pièces S.O.S. : illimitées, les indices sont gratuits">∞</span>
      </Slot>
      <Slot at="hours" align="end">
        <span aria-label={`Temps de jeu : ${hours} h ${minutes % 60} min`}>{hours}</span>
      </Slot>
      <Slot at="minutes" align="end">
        <span aria-hidden="true">{String(minutes % 60).padStart(2, '0')}</span>
      </Slot>
    </section>
  );
}
