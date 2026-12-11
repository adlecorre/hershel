import { assetRef, numberLabel, puzzleText, type Catalog } from '../../core/data.ts';
import { journal, totalScore, useSolved } from '../../core/progress.ts';

/** Panneau découpé par le pipeline (bg/menutop2.board), en pixels de l'image. */
const W = 640;
const H = 567;

/**
 * Cases à remplir, relevées sur le panneau du jeu : sous chaque libellé, la place où le jeu
 * écrit la valeur (x, y, largeur, hauteur).
 */
const SLOTS = {
  solved: [36, 118, 200, 85],
  found: [36, 288, 200, 87],
  score: [266, 88, 335, 70],
  coins: [456, 208, 145, 75],
  hours: [336, 335, 105, 40],
  minutes: [466, 335, 70, 40],
  place: [226, 398, 375, 67],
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
  const last = j.last === undefined ? undefined : puzzles.find((p) => p.id === j.last);
  const lastTitle = last && (puzzleText(catalog, last.id)?.title ?? '');
  const score = totalScore(game, puzzles);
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
      <Slot at="found">
        <span aria-label={`${j.opened.length} énigmes découvertes`}>{j.opened.length}</span>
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
      <Slot at="place">
        {last ? (
          <span class="progress-board__place">
            <span>Énigme {numberLabel(last)}</span>
            {lastTitle && <span class="progress-board__title">{lastTitle}</span>}
          </span>
        ) : (
          <span class="progress-board__place">—</span>
        )}
      </Slot>
    </section>
  );
}
