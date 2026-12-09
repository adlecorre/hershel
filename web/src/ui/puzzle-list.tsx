import { assetRef, puzzleText, type Catalog } from '../core/data.ts';
import { Picture } from '../core/picture.tsx';
import { hrefFor } from '../core/router.ts';
import { KINDS, OTHER_KIND, findKind, kindOf } from '../mechanics/kinds.ts';
import { hasMechanic } from '../mechanics/registry.ts';
import { Icon } from './icon.tsx';

export function PuzzleList({ catalog, kind }: { catalog: Catalog; kind?: string | undefined }) {
  const puzzles = catalog.game.puzzles;
  const active = findKind(kind);
  const counts = new Map<string, number>();
  for (const p of puzzles) {
    const id = kindOf(p.mechanic).id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const kinds = [...KINDS, OTHER_KIND].filter((k) => counts.has(k.id));
  const shown = active ? puzzles.filter((p) => kindOf(p.mechanic).id === active.id) : puzzles;

  return (
    <section class="index">
      <header class="index__head">
        <h1 class="index__title">Les énigmes</h1>
        <p class="index__count">
          {shown.length} énigme{shown.length > 1 ? 's' : ''}
          {active && ` · ${active.label}`}
        </p>
      </header>
      {/* Filtres discrets : du texte, une ligne qui défile sur téléphone. */}
      <nav class="filters" aria-label="Filtrer par façon de jouer">
        <a class="filter" href={hrefFor.list()} aria-current={active ? undefined : 'page'}>
          Toutes <span class="filter__count">{puzzles.length}</span>
        </a>
        {kinds.map((k) => (
          <a
            key={k.id}
            class="filter"
            href={hrefFor.list(k.id)}
            aria-current={active?.id === k.id ? 'page' : undefined}
          >
            <Icon icon={k.icon} />
            {k.label} <span class="filter__count">{counts.get(k.id)}</span>
          </a>
        ))}
      </nav>
      <ol class="list">
        {shown.map((p) => {
          const text = puzzleText(catalog, p.id);
          const ok = hasMechanic(p.mechanic);
          const k = kindOf(p.mechanic);
          const thumb = assetRef(catalog, p.assets.thumbnail);
          return (
            <li key={p.id}>
              <a class={`card${ok ? '' : ' card--soon'}`} href={hrefFor.puzzle(p.id)}>
                <span class="card__thumb">
                  {thumb ? <Picture image={thumb} lazy /> : <Icon icon={k.icon} />}
                </span>
                <span class="card__number">{String(p.id).padStart(3, '0')}</span>
                <span class="card__title">{text?.title ?? `Énigme ${p.id}`}</span>
                <span class="card__category">
                  <Icon icon={k.icon} />
                  {k.label}
                </span>
                {!ok && <span class="card__badge">bientôt</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
