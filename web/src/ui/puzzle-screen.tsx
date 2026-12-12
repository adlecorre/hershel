import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  assetRef,
  findPuzzle,
  numberLabel,
  puzzleText,
  spriteSheet,
  type Catalog,
} from '../core/data.ts';
import { debugEnabled } from '../core/debug.ts';
import { Picture } from '../core/picture.tsx';
import { RichText } from '../core/rich-text.tsx';
import { music } from '../core/music.ts';
import { currentValue, failureCount, recordAnswer } from '../core/progress.ts';
import { hrefFor } from '../core/router.ts';
import { lastListHref } from '../core/list-memory.ts';
import { loadMechanic } from '../mechanics/registry.ts';
import type { Mechanic, MechanicInstance } from '../mechanics/types.ts';
import { CommandButton } from './command-button.tsx';
import { DebugPanel } from './debug-panel.tsx';
import { Hints } from './hints.tsx';
import { EndScene } from './judgement/end-scene.tsx';
import { JudgementPlayer } from './judgement/player.tsx';
import { JUDGEMENT_SPEED } from './judgement/timeline.ts';
import { Memo, clearMemo, type Pen } from './memo.tsx';
import { MemoBar, lastPen } from './memo-bar.tsx';
import { PicaratGain } from './picarats.tsx';
import { PuzzleIntro, TouchPrompt, TypedText } from './puzzle-intro.tsx';
import { useFold } from './use-fold.ts';
import { usePlayTime, usePreloads } from './use-puzzle-effects.ts';
import { Widgets } from './widgets.tsx';
import { reducedMotion } from '../core/motion.ts';

type MechanicState =
  { status: 'loading' } | { status: 'missing' } | { status: 'ready'; mechanic: Mechanic };
type Phase = 'play' | 'correct' | 'fail';
type Outcome = 'correct' | 'wrong';
/** Ouverture : écran du numéro, puis énoncé qui s'écrit ; null : l'énigme a commencé. */
type Opening = 'card' | 'reading' | null;

/** Après la carte, le temps de la voir arriver et d'entendre la réplique avant la fin. */
const RESULT_DELAY_MS = 3000;
/** Valider : fondu au noir (0,8 s, en CSS) puis un temps de noir avant la séquence. */
const LEAD_MS = 1400;
/** Réessayer : fondu au noir avant l'écran d'ouverture (même durée en CSS). */
const LEAVE_MS = 600;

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

  // Ouverture comme dans le jeu ; sans animations (réglage du système), l'énigme d'emblée.
  const [opening, setOpening] = useState<Opening>(() => (reducedMotion() ? null : 'card'));
  /** Écran du numéro encore là (il s'efface pendant que l'énoncé commence). */
  const [introOn, setIntroOn] = useState(opening === 'card');
  const openPuzzle = useCallback(() => setOpening('reading'), []);
  const introGone = useCallback(() => setIntroOn(false), []);
  /**
   * Un seul toucher, comme le jeu (qBaseObject::DoWaitTouch) : son bruitage, l'énoncé
   * entier s'il s'écrivait encore, et l'énigme commence.
   */
  const touch = () => {
    music.play('touch');
    setOpening(null);
  };
  // Le clavier suit : Entrée ou Espace font comme le toucher.
  const touchRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (opening === 'reading') touchRef.current?.focus();
  }, [opening]);

  const ids = catalog.game.puzzles.map((p) => p.id);
  const index = ids.indexOf(id);
  const nextId = index >= 0 && index < ids.length - 1 ? ids[index + 1] : undefined;

  usePlayTime(catalog, puzzle);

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
  const [canUndo, setCanUndo] = useState(false);
  const [retryEnabled, setRetryEnabled] = useState(true);

  // Notes (mémo) : ouvertes, elles recouvrent le plateau ; valider les referme.
  const [memoOpen, setMemoOpen] = useState(false);
  const closeMemo = useCallback(() => setMemoOpen(false), []);
  const [pen, setPen] = useState<Pen>(lastPen);
  const [memoCount, setMemoCount] = useState(0);
  /** Compteur de « Tout effacer » : le calque se vide à chaque changement. */
  const [memoCleared, setMemoCleared] = useState(0);
  // Indices : écran du jeu par-dessus le plateau.
  const [hintsOpen, setHintsOpen] = useState(false);
  // Énoncé replié (téléphone, tablette) : la place va au plateau. Ouvert à chaque énigme.
  const { folded, sheetRef, toggle: toggleFold } = useFold();
  const closeHints = useCallback(() => setHintsOpen(false), []);

  // Jugement du jeu : le personnage qui juge cette énigme (Layton ou Luke).
  const judgements = catalog.game.judgement ?? {};
  const solver = puzzle?.solver ?? Object.keys(judgements)[0] ?? '';
  const judge = judgements[solver];
  /** Séquence en cours (voile plein écran par-dessus la page). */
  const [judging, setJudging] = useState<Outcome | null>(null);
  /**
   * Écran de fin installé : le mot quitte le centre, le contenu arrive. Avant, la page
   * montre la carte seule, à l'identique du voile : le voile s'en va sans raccord visible.
   */
  const [settled, setSettled] = useState(false);
  /** Réessayer : l'écran de fin s'efface. */
  const [leaving, setLeaving] = useState(false);
  /**
   * Picarats de la dernière réponse. Réussite : total d'avant et gain (0 si l'énigme était
   * déjà résolue : on ne gagne qu'une fois). Échec : valeur d'avant et d'après, si elle a
   * baissé, pour l'écran d'échec puis le compte à rebours de l'écran d'ouverture.
   */
  const [gain, setGain] = useState<{ before: number; gain: number } | null>(null);
  const [drop, setDrop] = useState<{ from: number; to: number } | null>(null);
  /** Écran d'ouverture revenu après un échec : la valeur d'avant, d'où il descend. */
  const [introFrom, setIntroFrom] = useState<number | undefined>(undefined);
  const revealTimer = useRef(0);
  const closeJudging = useCallback(() => {
    clearTimeout(revealTimer.current);
    setJudging(null);
    setSettled(true);
  }, []);
  const onCard = useCallback(() => {
    revealTimer.current = window.setTimeout(closeJudging, RESULT_DELAY_MS);
  }, [closeJudging]);
  useEffect(() => () => clearTimeout(revealTimer.current), []);

  const submit = () => {
    const instance = instanceRef.current;
    if (!instance) return;
    setMemoOpen(false);
    setHintsOpen(false);
    const result = instance.validate();
    setNeedAnswer(result === null);
    if (result === null) return;
    const ending: Phase = result ? 'correct' : 'fail';
    const score = recordAnswer(catalog.game.game.id, catalog.game.puzzles, id, result);
    if (score.kind === 'gain') setGain(score);
    else setDrop(score.drop);
    const outcome: Outcome = result ? 'correct' : 'wrong';
    const seq = judgeRef.current?.[outcome];
    if (seq && !reducedMotion()) {
      setSettled(false);
      setJudging(outcome);
      // L'écran de fin se prépare derrière le voile, une fois l'écran noir.
      window.setTimeout(() => setPhase(ending), LEAD_MS);
      return;
    }
    setPhase(ending);
    setSettled(true);
    if (!seq) return;
    // Sans animation : le jingle de la pose et la réplique seulement.
    const pose = seq.steps.find((s) => s.sound)?.sound;
    if (pose) music.play(pose);
    const voice = seq.voices?.[Math.floor(Math.random() * seq.voices.length)];
    if (voice) setTimeout(() => music.play(voice), (seq.voiceDelay ?? 0) / JUDGEMENT_SPEED);
  };
  // submit est capturé au montage du plugin : il lit le jugement par une ref.
  const judgeRef = useRef(judge);
  judgeRef.current = judge;

  usePreloads(catalog, puzzle, nextId, judge);

  useEffect(() => {
    if (!judging) return;
    // Pas de bouton « Continuer » : clic n'importe où, ou Échap, Entrée, Espace.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      closeJudging();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [judging, closeJudging]);

  // Montage du plugin dans la scène ; une erreur du plugin ne fait pas planter l'écran.
  // useLayoutEffect, pas useEffect : le plugin se dessine avec son propre render(). Un
  // useEffect en attente est exécuté par Preact au début du rendu suivant du composant
  // (retour arrière juste après l'ouverture) : ce render() imbriqué brouillait alors les
  // hooks de l'écran, et l'appli restait sur l'énigme (1 fois sur 8 en test, 11/12/2026).
  useLayoutEffect(() => {
    if (mech.status !== 'ready' || !puzzle || !stageRef.current || !panelRef.current) return;
    let instance: MechanicInstance;
    setRetryEnabled(true);
    try {
      instance = mech.mechanic.mount(
        { stage: stageRef.current, panel: panelRef.current },
        {
          puzzle,
          asset: (name) => assetRef(catalog, name),
          sprite: (name) => spriteSheet(catalog, name),
          submit,
          setRetryEnabled,
          refuse: () => music.play('refuse'),
          play: (role) => music.play(role),
        },
      );
    } catch (error) {
      console.error(`Énigme ${puzzle.id} : échec du montage`, error);
      setMech({ status: 'missing' });
      return;
    }
    instanceRef.current = instance;
    setSolvable(typeof instance.solve === 'function');
    setCanUndo(typeof instance.undo === 'function');
    return () => {
      instance.destroy();
      instanceRef.current = null;
      setSolvable(false);
    };
    // submit n'est pas une dépendance : il ne lit que des refs et setPhase, stables.
  }, [mech, puzzle, catalog]);

  if (!puzzle || !text) {
    return (
      <div class="notice">
        <p>Énigme {id} introuvable.</p>
        <a href={lastListHref()}>Retour à la liste</a>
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

  const reset = () => {
    instanceRef.current?.reset();
    setNeedAnswer(false);
  };
  /** Annuler le dernier coup si la mécanique sait le défaire ; sinon Recommencer (tout). */
  const undo = () => {
    const instance = instanceRef.current;
    if (instance?.undo) instance.undo();
    else instance?.reset();
    setNeedAnswer(false);
  };
  /** Réessayer : l'énigme repart de zéro, comme à la première ouverture. */
  const restart = () => {
    reset();
    setSettled(false);
    setLeaving(false);
    setPhase('play');
  };
  /**
   * Après un échec, retour à l'écran d'ouverture : la valeur y
   * baisse sous les yeux du joueur, puis l'énoncé se réécrit. Animations réduites :
   * l'énigme d'emblée, comme à l'ouverture.
   */
  const retry = () => {
    if (reducedMotion()) return restart();
    setLeaving(true);
    window.setTimeout(() => {
      restart();
      setIntroFrom(drop?.from);
      setOpening('card');
      setIntroOn(true);
    }, LEAVE_MS);
  };
  const playing = phase === 'play' && mech.status === 'ready';
  const hintCount = text.hints.length;

  // Écran de fin : la carte du jeu étendue à la page, puis l'image de fin, le texte et les
  // boutons. En cas d'échec, pas d'image (sauf si le texte renvoie à l'image d'échec).
  const outcome: Outcome = phase === 'correct' ? 'correct' : 'wrong';
  const endSeq = phase !== 'play' ? judge?.[outcome] : undefined;
  const hideBoard = endSeq && phase === 'fail' && !failure;
  const endClass = endSeq
    ? ` puzzle--end puzzle--end-${outcome}${settled ? ' puzzle--settled' : ''}${hideBoard ? ' puzzle--no-board' : ''}${leaving ? ' puzzle--leaving' : ''}`
    : '';

  return (
    <article
      class={`puzzle${endClass}${memoOpen && phase === 'play' ? ' puzzle--memo' : ''}${folded && phase === 'play' ? ' puzzle--folded' : ''}`}
    >
      {/* Réessayer : fondu au noir, d'où sort l'écran d'ouverture. */}
      {leaving && <div class="puzzle-fade" aria-hidden="true" />}
      {endSeq && (
        <EndScene
          catalog={catalog}
          seq={endSeq}
          label={outcome === 'correct' ? 'CORRECT' : 'INCORRECT'}
          outcome={outcome}
          settled={settled}
          top={!hideBoard}
          page
        />
      )}
      <div class="puzzle__layout" inert={opening !== null}>
        <section class="paper puzzle__text">
          <header class="puzzle__plaque">
            <span class="puzzle__number">Énigme {numberLabel(puzzle)}</span>
            <h2>{text.title}</h2>
            {text.category && <span class="puzzle__category">{text.category}</span>}
            {/* Replier l'énoncé : toute la plaque répond (styles/puzzle.css) ; le bouton
                n'apparaît que là où le plateau y gagne de la place. */}
            {phase === 'play' && (
              <button
                type="button"
                class="puzzle__fold"
                aria-expanded={!folded}
                aria-controls="puzzle-sheet"
                aria-label={folded ? 'Déplier l’énoncé' : 'Replier l’énoncé'}
                onClick={toggleFold}
              >
                <span class="puzzle__fold-label" aria-hidden="true">
                  {folded ? 'Énoncé ▾' : 'Replier ▴'}
                </span>
              </button>
            )}
          </header>

          <div class="puzzle__sheet" id="puzzle-sheet" ref={sheetRef}>
            {phase === 'play' && (
              <div class="puzzle__question">
                <TypedText
                  text={text.question}
                  waiting={opening === 'card'}
                  running={opening === 'reading'}
                />
              </div>
            )}
            {phase === 'correct' && (
              <div class="result result--correct">
                <strong class={endSeq ? 'result__title--card' : undefined}>Correct !</strong>
                <RichText text={text.correct} />
                {gain?.gain === 0 && (puzzle.picarats?.[0] ?? 0) > 0 && (
                  <p class="result__value">Énigme déjà résolue : pas de picarats en plus.</p>
                )}
              </div>
            )}
            {phase === 'fail' && (
              <div class="result result--fail">
                <RichText text={text.fail} />
              </div>
            )}
          </div>
        </section>

        <section class="puzzle__board">
          {/* Le plateau et la barre des notes ; sur tablette en paysage, ce bloc prend la
              hauteur restante et le plateau s'y inscrit (styles/puzzle.css). */}
          <div class="puzzle__fit">
            <div class="stage">
              {shownImage ? (
                <Picture key={shownImage.src} class="stage__image" image={shownImage} />
              ) : (
                <div class="stage__empty">Pas d'image pour cette énigme</div>
              )}
              <div
                class="stage__layer"
                ref={stageRef}
                hidden={!showBoard}
                inert={phase !== 'play'}
              />
              <div class="stage__widgets" hidden={!showBoard} inert={phase !== 'play'}>
                <Widgets puzzle={puzzle} asset={(name) => assetRef(catalog, name)} />
              </div>
              {opening === 'reading' && (
                <TouchPrompt src={assetRef(catalog, catalog.game.ui?.touchPrompt)?.src} />
              )}
              {phase === 'play' && (
                <Memo
                  id={puzzle.id}
                  open={memoOpen}
                  pen={pen}
                  cleared={memoCleared}
                  onCount={setMemoCount}
                  onClose={closeMemo}
                />
              )}
              {phase === 'play' && hintsOpen && (
                <Hints
                  catalog={catalog}
                  hints={text.hints}
                  unlocked={hintsShown}
                  onUnlock={setHintsShown}
                  onClose={closeHints}
                />
              )}
            </div>

            {/* Outils des notes : sous le plateau, hors de l'énigme. */}
            {phase === 'play' && memoOpen && (
              <MemoBar
                catalog={catalog}
                pen={pen}
                onPen={setPen}
                canClear={memoCount > 0}
                onClear={() => {
                  clearMemo(puzzle.id);
                  setMemoCount(0);
                  setMemoCleared((n) => n + 1);
                }}
                onClose={closeMemo}
              />
            )}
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
                      // Sans bouton Valider, le débug valide lui-même la solution remplie.
                      if (mech.status === 'ready' && mech.mechanic.autoSubmit) submit();
                    }
                  : null
              }
            />
          )}
        </section>

        {/* Commandes du jeu (même ordre que sur l'écran du bas de la DS). */}
        <nav class="puzzle__commands" aria-label="Commandes de l’énigme">
          {phase === 'play' && hintCount > 0 && (
            <CommandButton
              catalog={catalog}
              sheet="puzzleCommands"
              anim={hintCount < 3 ? 'hint_4' : `hint_${Math.min(hintsShown, 3)}`}
              sound="hints"
              label={
                hintCount === 1
                  ? `Indice (${hintsShown ? 'vu' : 'pas encore vu'})`
                  : `Indices (${hintsShown} sur ${hintCount} vus)`
              }
              pressed={hintsOpen}
              onClick={() => {
                setMemoOpen(false);
                setHintsOpen(!hintsOpen);
              }}
            />
          )}
          {/* Réussite : les picarats gagnés, en plaque à la hauteur des boutons, hors du texte de
              l'énigme. */}
          {phase === 'correct' && gain && gain.gain > 0 && (
            <PicaratGain before={gain.before} gain={gain.gain} start={settled} />
          )}
          {/* Écran INCORRECT : Réessayer d'abord, Quitter ensuite. */}
          {phase === 'fail' && (
            <CommandButton
              catalog={catalog}
              sheet="puzzleCommands"
              anim="retry"
              // Le son des boutons de l'écran d'échec du jeu (QuestionEndObject::
              // DoConfirmRetry, octet son 3) : SE_003, comme Quitter.
              sound="quit"
              label="Réessayer"
              class="command--submit"
              onClick={retry}
            />
          )}
          {/* Le bouton Quitter du jeu a un visage triste : après une réussite, un retour à
              la liste dans le style de « Énigme suivante ». */}
          {phase === 'correct' ? (
            <a
              class="command command--next command--list"
              href={lastListHref()}
              onClick={() => music.play('quit')}
            >
              Liste des énigmes
            </a>
          ) : (
            <CommandButton
              catalog={catalog}
              sheet="puzzleCommands"
              anim="after"
              sound="quit"
              label="Quitter : retour à la liste"
              href={lastListHref()}
            />
          )}
          {playing && (
            <>
              <CommandButton
                catalog={catalog}
                sheet="puzzleCommands"
                anim="memo"
                sound="memo"
                label="Notes"
                pressed={memoOpen}
                onClick={() => {
                  setHintsOpen(false);
                  setMemoOpen(!memoOpen);
                }}
              />
              {mech.status === 'ready' && mech.mechanic.resettable !== false && (
                <CommandButton
                  catalog={catalog}
                  {...(canUndo
                    ? {
                        sheet: 'buttons',
                        anim: retryEnabled ? 'modosu' : 'erase',
                        label: 'Annuler le dernier coup',
                      }
                    : {
                        sheet: 'puzzleCommands',
                        anim: retryEnabled ? 'retry' : 'retry_gray',
                        label: 'Recommencer l’énigme',
                      })}
                  sound="retry"
                  disabled={!retryEnabled}
                  onClick={undo}
                />
              )}
              {/* Énigme qui se valide toute seule (récipients, traversée, taquin) : pas de Valider. */}
              {!(mech.status === 'ready' && mech.mechanic.autoSubmit) && (
                <CommandButton
                  catalog={catalog}
                  sheet="puzzleCommands"
                  anim="judge_0"
                  sound="submit"
                  label="Valider"
                  class="command--submit"
                  onClick={submit}
                />
              )}
            </>
          )}
          {phase === 'correct' && nextId !== undefined && (
            <a class="command command--next" href={hrefFor.puzzle(nextId)}>
              Énigme suivante
            </a>
          )}
        </nav>
      </div>

      {opening === 'reading' && (
        <button
          type="button"
          class="puzzle-touch"
          aria-label="Commencer l’énigme"
          ref={touchRef}
          onClick={touch}
        />
      )}
      {introOn && (
        <PuzzleIntro
          number={numberLabel(puzzle)}
          title={text.title}
          // Valeur actuelle = maximale tant que les échecs ne sont pas comptés.
          value={currentValue(puzzle.picarats ?? [], failureCount(catalog.game.game.id, puzzle.id))}
          // Retour après un échec : la valeur d'avant, qui descend jusqu'à l'actuelle.
          from={introFrom}
          max={puzzle.picarats?.[0]}
          bonus={puzzle.bonus}
          sky={assetRef(catalog, judge?.correct.cardParts?.skyline)?.src}
          emblem={assetRef(catalog, catalog.game.ui?.emblem)?.src}
          onOpen={openPuzzle}
          onGone={() => {
            introGone();
            setIntroFrom(undefined);
          }}
        />
      )}

      {judging && judge && (
        <div
          class="judgement-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Jugement de la réponse"
          onClick={closeJudging}
        >
          <JudgementPlayer
            catalog={catalog}
            seq={judge[judging]}
            label={judging === 'correct' ? 'CORRECT' : 'INCORRECT'}
            outcome={judging}
            lead={LEAD_MS}
            onCard={onCard}
          />
        </div>
      )}
    </article>
  );
}
