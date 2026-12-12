import { assetRef, numberLabel, puzzleText, type Catalog } from '../core/data.ts';
import { Picture } from '../core/picture.tsx';
import { totalScore, useSolved } from '../core/progress.ts';
import { hrefFor } from '../core/router.ts';
import { KINDS, OTHER_KIND, findKind, kindOf } from '../mechanics/kinds.ts';
import { hasMechanic } from '../mechanics/registry.ts';
import { buttonArt } from './command-button.tsx';
import { faDice, faFilter, faStar } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'preact/hooks';
import { music } from '../core/music.ts';
import { Icon } from './icon.tsx';
import { pickRandom } from './random-puzzle.ts';

/** Filtre à part des façons de jouer : les énigmes bonus, hors de l'histoire. */
export const BONUS_FILTER = 'bonus';

export function PuzzleList({ catalog, kind }: { catalog: Catalog; kind?: string | undefined }) {
  const puzzles = catalog.game.puzzles;
  const active = findKind(kind);
  const counts = new Map<string, number>();
  for (const p of puzzles) {
    const id = kindOf(p.mechanic).id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const kinds = [...KINDS, OTHER_KIND].filter((k) => counts.has(k.id));
  const bonusOnly = kind === BONUS_FILTER;
  // Filtres repliés par défaut : surtout utiles pour tester. Ouverts si l'un est actif.
  const [filtersOpen, setFiltersOpen] = useState(Boolean(active) || bonusOnly);
  const bonusCount = puzzles.filter((p) => p.bonus).length;
  const shown = bonusOnly
    ? puzzles.filter((p) => p.bonus)
    : active
      ? puzzles.filter((p) => kindOf(p.mechanic).id === active.id)
      : puzzles;
  const solved = useSolved(catalog.game.game.id);
  const solvedCount = puzzles.filter((p) => solved.has(p.id)).length;
  // Picarats gagnés (valeur au moment de la résolution, baissée par les échecs) sur le
  // total possible : même calcul que le tableau de l'accueil.
  const score = totalScore(catalog.game.game.id, puzzles);
  const maxScore = puzzles.reduce((sum, p) => sum + (p.picarats?.[0] ?? 0), 0);
  // Énigme au hasard : parmi les jouables de la liste affichée, tirée au moment du clic.
  const playable = shown.filter((p) => hasMechanic(p.mechanic)).map((p) => p.id);
  const openRandom = () => {
    const id = pickRandom(playable, solved);
    if (id === undefined) return;
    music.play('tab');
    location.hash = hrefFor.puzzle(id);
  };
  // Figurine dorée de l'index du jeu ; à défaut, une coche.
  const mark = buttonArt(catalog, 'solvedMark', 'gold');
  const markEl = mark ? (
    <span
      class="solved-mark"
      aria-hidden="true"
      style={{ ...mark.style, aspectRatio: `${mark.frame.width} / ${mark.frame.height}` }}
    />
  ) : (
    <span class="solved-mark solved-mark--plain" aria-hidden="true">
      ✓
    </span>
  );

  return (
    <section class="index">
      <header class="index__head">
        <h1 class="index__title">Les énigmes</h1>
        <div class="index__tools">
          {playable.length > 0 && (
            <button type="button" class="index__random" onClick={openRandom}>
              <Icon icon={faDice} />
              Au hasard
            </button>
          )}
          <button
            type="button"
            class="index__random index__filter"
            aria-expanded={filtersOpen}
            aria-controls="filters"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <Icon icon={faFilter} />
            Filtrer
          </button>
          <p
            class="index__solved"
            aria-label={`${solvedCount} énigmes résolues sur ${puzzles.length}`}
          >
            {markEl}
            <span>
              <strong>{solvedCount}</strong>
              <span class="index__of"> / {puzzles.length} résolues</span>
            </span>
          </p>
          <p class="index__score" aria-label={`${score} picarats sur ${maxScore}`}>
            <span>
              <strong>{score}</strong>
              <span class="index__of"> / {maxScore} picarats</span>
            </span>
          </p>
        </div>
      </header>
      {/* Filtres discrets : du texte, une ligne qui défile sur téléphone. */}
      <nav
        id="filters"
        class="filters"
        aria-label="Filtrer par façon de jouer"
        hidden={!filtersOpen}
      >
        <a
          class="filter"
          href={hrefFor.list()}
          aria-current={active || bonusOnly ? undefined : 'page'}
        >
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
        {bonusCount > 0 && (
          <a
            class="filter filter--bonus"
            href={hrefFor.list(BONUS_FILTER)}
            aria-current={bonusOnly ? 'page' : undefined}
          >
            <Icon icon={faStar} />
            Bonus <span class="filter__count">{bonusCount}</span>
          </a>
        )}
      </nav>
      <ol class="list">
        {shown.map((p) => {
          const text = puzzleText(catalog, p.id);
          const ok = hasMechanic(p.mechanic);
          const k = kindOf(p.mechanic);
          const thumb = assetRef(catalog, p.assets.thumbnail);
          const done = solved.has(p.id);
          return (
            <li key={p.id}>
              <a
                class={`card${ok ? '' : ' card--soon'}${done ? ' card--solved' : ''}`}
                href={hrefFor.puzzle(p.id)}
              >
                <span class="card__thumb">
                  {thumb ? <Picture image={thumb} lazy /> : <Icon icon={k.icon} />}
                </span>
                <span class="card__number">{numberLabel(p)}</span>
                <span class="card__title">{text?.title ?? `Énigme ${p.id}`}</span>
                <span class="card__category">
                  <Icon icon={k.icon} />
                  {k.label}
                </span>
                {!ok ? (
                  <span class="card__badge">bientôt</span>
                ) : (
                  p.bonus && <span class="card__badge card__badge--bonus">Bonus</span>
                )}
                {done && (
                  <span class="card__solved">
                    {markEl}
                    <span class="card__solved-label">Résolue</span>
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
