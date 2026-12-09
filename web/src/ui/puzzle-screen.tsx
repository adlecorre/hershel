import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { assetRef, findPuzzle, puzzleText, type Catalog } from '../core/data.ts';
import { debugEnabled } from '../core/debug.ts';
import { Picture, preloadImage } from '../core/picture.tsx';
import { RichText } from '../core/rich-text.tsx';
import { hrefFor } from '../core/router.ts';
import { loadMechanic } from '../mechanics/registry.ts';
import type { Mechanic, MechanicInstance } from '../mechanics/types.ts';
import { DebugPanel } from './debug-panel.tsx';
import { Memo } from './memo.tsx';
import { Widgets } from './widgets.tsx';

type MechanicState =
  { status: 'loading' } | { status: 'missing' } | { status: 'ready'; mechanic: Mechanic };
type Phase = 'play' | 'correct' | 'fail';

interface Props {
  catalog: Catalog;
  id: number;
}

export function PuzzleScreen({ catalog, id }: Props) {
  const puzzle = findPuzzle(catalog, id);
  const text = puzzleText(catalog, id);
  const [mech, setMech] = useState<MechanicState>({ status: 'loading' });
  const [phase, setPhase] = useState<Phase>('play');
  const [hintsShown, setHintsShown] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<MechanicInstance | null>(null);

  const ids = catalog.game.puzzles.map((p) => p.id);
  const index = ids.indexOf(id);
  const prevId = index > 0 ? ids[index - 1] : undefined;
  const nextId = index >= 0 && index < ids.length - 1 ? ids[index + 1] : undefined;

  // Chargement du plugin de la mécanique.
  useEffect(() => {
    if (!puzzle) return;
    let alive = true;
    loadMechanic(puzzle.mechanic).then((m) => {
      if (alive) setMech(m ? { status: 'ready', mechanic: m } : { status: 'missing' });
    });
    return () => {
      alive = false;
    };
  }, [puzzle]);

  const [needAnswer, setNeedAnswer] = useState(false);
  /** La mécanique montée sait-elle afficher sa bonne réponse (mode débug) ? */
  const [solvable, setSolvable] = useState(false);

  // Notes (mémo) : ouvertes, elles recouvrent le plateau ; valider les referme.
  const [memoOpen, setMemoOpen] = useState(false);
  const closeMemo = useCallback(() => setMemoOpen(false), []);

  const submit = () => {
    const instance = instanceRef.current;
    if (!instance) return;
    setMemoOpen(false);
    const result = instance.validate();
    setNeedAnswer(result === null);
    if (result !== null) setPhase(result ? 'correct' : 'fail');
  };

  // Montage du plugin dans la scène ; une erreur du plugin ne fait pas planter l'écran.
  useEffect(() => {
    if (mech.status !== 'ready' || !puzzle || !stageRef.current || !panelRef.current) return;
    let instance: MechanicInstance;
    try {
      instance = mech.mechanic.mount(
        { stage: stageRef.current, panel: panelRef.current },
        {
          puzzle,
          asset: (name) => assetRef(catalog, name),
          sprite: (name) => catalog.game.sprites?.[name],
          submit,
        },
      );
    } catch (error) {
      console.error(`Énigme ${puzzle.id} : échec du montage`, error);
      setMech({ status: 'missing' });
      return;
    }
    instanceRef.current = instance;
    setSolvable(typeof instance.solve === 'function');
    return () => {
      instance.destroy();
      instanceRef.current = null;
      setSolvable(false);
    };
    // submit n'est pas une dépendance : il ne lit que des refs et setPhase, stables.
  }, [mech, puzzle, catalog]);

  // Préchargement : image de la solution de cette énigme, puis fond de la suivante.
  useEffect(() => {
    if (puzzle) {
      void preloadImage(assetRef(catalog, puzzle.assets.solution));
      void preloadImage(assetRef(catalog, puzzle.assets.failure));
    }
    const next = nextId === undefined ? undefined : findPuzzle(catalog, nextId);
    if (next) void preloadImage(assetRef(catalog, next.assets.background));
  }, [catalog, puzzle, nextId]);

  if (!puzzle || !text) {
    return (
      <div class="notice">
        <p>Énigme {id} introuvable.</p>
        <a href={hrefFor.list()}>Retour à la liste</a>
      </div>
    );
  }

  const background = assetRef(catalog, puzzle.assets.background);
  const solution = assetRef(catalog, puzzle.assets.solution);
  const failure = assetRef(catalog, puzzle.assets.failure);
  const ending = phase === 'correct' ? solution : phase === 'fail' ? failure : undefined;
  const shownImage = ending ?? background;
  // Sans image de fin dédiée (dames, boules perdues…), le jeu garde la position du joueur :
  // le plateau reste affiché, figé.
  const showBoard = phase === 'play' || !ending;

  return (
    <article class="puzzle">
      <nav class="puzzle__nav">
        <a href={hrefFor.list()}>← Liste</a>
        <span>
          {prevId !== undefined && <a href={hrefFor.puzzle(prevId)}>‹ Précédente</a>}
          {nextId !== undefined && <a href={hrefFor.puzzle(nextId)}>Suivante ›</a>}
        </span>
      </nav>

      <div class="puzzle__layout">
        <section class="paper puzzle__text">
          <header>
            <span class="puzzle__number">Énigme {String(puzzle.id).padStart(3, '0')}</span>
            <h2>{text.title}</h2>
            {text.category && <span class="puzzle__category">{text.category}</span>}
          </header>

          {phase === 'play' && <RichText text={text.question} />}
          {phase === 'correct' && (
            <div class="result result--correct">
              <strong>Correct !</strong>
              <RichText text={text.correct} />
            </div>
          )}
          {phase === 'fail' && (
            <div class="result result--fail">
              <RichText text={text.fail} />
            </div>
          )}

          {phase === 'play' && text.hints.length > 0 && (
            <div class="hints">
              {text.hints.slice(0, hintsShown).map((hint, i) => (
                <details key={i} class="hint" open={i === hintsShown - 1}>
                  <summary>Indice {i + 1}</summary>
                  <RichText text={hint} />
                </details>
              ))}
              {hintsShown < text.hints.length && (
                <button
                  type="button"
                  class="button button--ghost"
                  onClick={() => setHintsShown(hintsShown + 1)}
                >
                  Voir l'indice {hintsShown + 1}
                </button>
              )}
            </div>
          )}
        </section>

        <section class="puzzle__board">
          <div class="stage">
            {shownImage ? (
              <Picture key={shownImage.src} class="stage__image" image={shownImage} />
            ) : (
              <div class="stage__empty">Pas d'image pour cette énigme</div>
            )}
            <div class="stage__layer" ref={stageRef} hidden={!showBoard} inert={phase !== 'play'} />
            <div class="stage__widgets" hidden={!showBoard} inert={phase !== 'play'}>
              <Widgets puzzle={puzzle} asset={(name) => assetRef(catalog, name)} />
            </div>
            {phase === 'play' && <Memo id={puzzle.id} open={memoOpen} onClose={closeMemo} />}
          </div>

          <div class="puzzle__panel" ref={panelRef} hidden={phase !== 'play'} />

          {mech.status === 'missing' && (
            <p class="notice">
              Bientôt jouable : la mécanique « {puzzle.mechanic} » n'est pas encore codée.
            </p>
          )}

          {needAnswer && phase === 'play' && (
            <p class="puzzle__need-answer" role="status">
              Donnez d'abord une réponse.
            </p>
          )}

          <div class="puzzle__actions">
            {phase === 'play' && mech.status === 'ready' && (
              <>
                <button
                  type="button"
                  class="button button--ghost"
                  onClick={() => {
                    instanceRef.current?.reset();
                    setNeedAnswer(false);
                  }}
                >
                  Recommencer
                </button>
                <button
                  type="button"
                  class="button button--ghost"
                  aria-pressed={memoOpen}
                  onClick={() => setMemoOpen(!memoOpen)}
                >
                  Notes
                </button>
                <button type="button" class="button" onClick={submit}>
                  Valider
                </button>
              </>
            )}
            {phase === 'fail' && (
              <button type="button" class="button" onClick={() => setPhase('play')}>
                Réessayer
              </button>
            )}
            {phase === 'correct' && nextId !== undefined && (
              <a class="button" href={hrefFor.puzzle(nextId)}>
                Énigme suivante
              </a>
            )}
          </div>

          {debugEnabled && phase === 'play' && (
            <DebugPanel
              catalog={catalog}
              puzzle={puzzle}
              status={mech.status}
              onSolve={
                solvable
                  ? () => {
                      instanceRef.current?.solve?.();
                      setNeedAnswer(false);
                    }
                  : null
              }
            />
          )}
        </section>
      </div>
    </article>
  );
}
