import { assetRef, type Catalog, type Puzzle } from '../core/data.ts';

interface Props {
  catalog: Catalog;
  puzzle: Puzzle;
  /** Plugin chargé ou absent. */
  status: 'loading' | 'missing' | 'ready';
  /** null : la mécanique ne sait pas encore se résoudre seule. */
  onSolve: (() => void) | null;
}

/** Bandeau du mode débug : mécanique, bonne réponse en un clic, paramètres bruts. */
export function DebugPanel({ catalog, puzzle, status, onSolve }: Props) {
  const files = [
    ...new Set(
      [puzzle.assets.background, puzzle.assets.solution, ...puzzle.assets.files].filter(
        (f): f is string => typeof f === 'string',
      ),
    ),
  ];
  return (
    <aside class="debug" aria-label="Débug">
      <div class="debug__row">
        <strong>Débug</strong>
        <span>
          Mécanique « {puzzle.mechanic} » :{' '}
          {status === 'ready' ? 'codée' : status === 'missing' ? 'absente' : 'chargement…'}
        </span>
        {status === 'ready' && (
          <button type="button" class="button" disabled={!onSolve} onClick={() => onSolve?.()}>
            Remplir la bonne réponse
          </button>
        )}
      </div>
      <details>
        <summary>Paramètres ({puzzle.params.length})</summary>
        <ol class="debug__params">
          {puzzle.params.map((p, i) => (
            <li key={i}>
              <code>
                {p.op} {JSON.stringify(p.args)}
              </code>
            </li>
          ))}
        </ol>
      </details>
      <details>
        <summary>Fichiers ({files.length})</summary>
        <ul class="debug__params">
          {files.map((f) => (
            <li key={f}>
              <code>
                {f}
                {assetRef(catalog, f) ? '' : ' (introuvable)'}
              </code>
            </li>
          ))}
        </ul>
      </details>
    </aside>
  );
}
