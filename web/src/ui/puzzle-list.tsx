import { puzzleText, type Catalog } from '../core/data.ts';
import { hrefFor } from '../core/router.ts';
import { hasMechanic } from '../mechanics/registry.ts';

export function PuzzleList({ catalog }: { catalog: Catalog }) {
  const playable = catalog.game.puzzles.filter((p) => hasMechanic(p.mechanic)).length;
  return (
    <section>
      <p class="list__summary">
        {catalog.game.puzzles.length} énigmes, dont {playable} jouables.
      </p>
      <ol class="list">
        {catalog.game.puzzles.map((p) => {
          const text = puzzleText(catalog, p.id);
          const ok = hasMechanic(p.mechanic);
          return (
            <li key={p.id}>
              <a class={`card${ok ? '' : ' card--soon'}`} href={hrefFor.puzzle(p.id)}>
                <span class="card__number">{String(p.id).padStart(3, '0')}</span>
                <span class="card__title">{text?.title ?? `Énigme ${p.id}`}</span>
                <span class="card__category">{text?.category ?? p.mechanic}</span>
                {!ok && <span class="card__badge">bientôt</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
