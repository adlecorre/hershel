import type { GameData } from '../core/data.ts';
import { hasMechanic } from '../mechanics/registry.ts';

/** Avancement du portage : part des énigmes dont la mécanique est codée. */
export function playableCount(game: GameData): { playable: number; total: number } {
  const total = game.puzzles.length;
  const playable = game.puzzles.filter((p) => hasMechanic(p.mechanic)).length;
  return { playable, total };
}

export function PlayableProgress({ game }: { game: GameData }) {
  const { playable, total } = playableCount(game);
  const percent = total ? Math.round((playable / total) * 100) : 0;
  return (
    <div class="progress">
      <div class="progress__label">
        <span>
          <strong>{playable}</strong> / {total} énigmes jouables
        </span>
        <span>{percent} %</span>
      </div>
      <progress class="progress__bar" max={total} value={playable} aria-label="Énigmes jouables" />
    </div>
  );
}
