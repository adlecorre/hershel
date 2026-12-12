import { render } from 'preact';
import type { AssetRef } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox, stageY } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  canStep,
  checkSlide,
  isSolved,
  parseSlide,
  solveSlide,
  startPositions,
  step,
  type Positions,
  type SlideDef,
} from './model.ts';

/** Délai avant la validation automatique, le temps de voir la dernière pièce arriver. */
const AUTO_SUBMIT_MS = 450;
/**
 * Son du taquin résolu (oSlideGridObject::Check) : but par cases de sortie (les
 * voitures de l'énigme 80) → SE_181 ; sinon SE_186 pour les identifiants 136, 142, 143,
 * SE_187 pour les autres.
 */
function doneSound(puzzle: { id: number }, byExits: boolean): string {
  if (byExits) return 'slide.done2';
  return [136, 142, 143].includes(puzzle.id) ? 'slide.done.alt' : 'slide.done';
}

/** Durée du son de glissement SE_180 (0,71 s) : pas de nouveau son avant. */
const SLIDE_SOUND_MS = 700;
/** Durée du son d'une pièce libre (SE_185, 0,28 s). */
const FREE_SOUND_MS = 270;
/** Durée d'une case : la pièce suit son chemin case par case, sans couper les coins. */
const STEP_MS = 70;

type Cell = readonly [number, number];

const KEYS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

interface Drag {
  piece: number;
  /** Pointeur au départ, en px de scène. */
  startX: number;
  startY: number;
  /** Position de la pièce au départ du glisser. */
  from: Cell;
  /** Cases traversées depuis le départ, pour rejouer le chemin à l'envers (« Annuler »). */
  trail: Cell[];
}

/** Un déplacement : positions d'avant, et le chemin suivi par la pièce. */
interface Move {
  before: Positions;
  piece: number;
  trail: readonly Cell[];
}

interface ViewProps {
  def: SlideDef;
  sheet: AssetRef | undefined;
  pos: Positions;
  moves: number;
  dragging: number | null;
  onDown: (piece: number, e: PointerEvent) => void;
  onMove: (e: PointerEvent) => void;
  onUp: () => void;
  onKey: (piece: number, dx: number, dy: number) => void;
}

/** Case noire des fonds, où le jeu affiche le nombre de déplacements (repérée à l'œil). */
const COUNTER_BOX = { x: 336, y: 42, w: 100, h: 35 };

function SlideView(props: ViewProps) {
  const { def, sheet, pos, moves, dragging, onDown, onMove, onUp, onKey } = props;
  return (
    <div class="slide-puzzle" role="group" aria-label="Pièces à faire glisser">
      <output
        class="slide-puzzle__counter"
        aria-label={`Déplacements : ${moves}`}
        style={percentBox(COUNTER_BOX.x, COUNTER_BOX.y, COUNTER_BOX.w, COUNTER_BOX.h)}
      >
        {moves}
      </output>
      {def.pieces.map((p, i) => {
        const at = pos[i] ?? [p.x, p.y];
        const x = def.origin.x + at[0] * def.cell;
        const y = stageY(def.origin.y + at[1] * def.cell);
        const w = p.w * def.cell;
        const h = p.h * def.cell;
        return (
          <button
            key={p.index}
            data-piece={i}
            type="button"
            class={`slide-puzzle__piece${dragging === i ? ' slide-puzzle__piece--drag' : ''}`}
            aria-label={`Pièce ${i + 1} (${p.name}), colonne ${at[0] + 1}, ligne ${at[1] + 1}`}
            style={{
              ...percentBox(x, y, w, h),
              ...(sheet?.width && sheet.height && p.frame
                ? frameStyle(sheet.src, { width: sheet.width, height: sheet.height }, p.frame)
                : {}),
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onDown(i, e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) onMove(e);
            }}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onKeyDown={(e) => {
              const dir = KEYS[e.key];
              if (!dir) return;
              e.preventDefault();
              onKey(i, dir[0], dir[1]);
            }}
          />
        );
      })}
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage }, ctx): MechanicInstance {
    const def = parseSlide(ctx.puzzle, ctx.sprite);
    const sheet = ctx.asset(def.sheet);
    let pos: Positions = startPositions(def);
    /** Déplacements joués, pour « Annuler ». */
    let history: Move[] = [];
    /** Cases traversées depuis le dernier affichage, par pièce : chemin à animer. */
    let pending = new Map<number, Cell[]>();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const cellBox = (i: number, c: Cell) => {
      const p = def.pieces[i];
      return percentBox(
        def.origin.x + c[0] * def.cell,
        stageY(def.origin.y + c[1] * def.cell),
        (p?.w ?? 1) * def.cell,
        (p?.h ?? 1) * def.cell,
      );
    };
    /** Avance une pièce d'une case et note la case pour l'animation. */
    const advance = (i: number, dx: number, dy: number) => {
      const at = pos[i];
      if (!at) return;
      pos = step(pos, i, dx, dy);
      const to = pos[i];
      if (!to) return;
      pending.set(i, [...(pending.get(i) ?? [at]), to]);
      if (drag?.piece === i) drag.trail.push(to);
    };
    /**
     * Fait suivre aux pièces leur chemin, case par case. Le départ est la position
     * affichée à cet instant (une animation peut être en cours), lue avant l'affichage.
     */
    const startOf = () => {
      const out = new Map<number, { left: string; top: string }>();
      for (const i of pending.keys()) {
        const el = stage.querySelector<HTMLElement>(`[data-piece="${i}"]`);
        if (!el) continue;
        const cs = getComputedStyle(el);
        out.set(i, { left: cs.left, top: cs.top });
      }
      return out;
    };
    const animate = (starts: Map<number, { left: string; top: string }>) => {
      const paths = pending;
      pending = new Map();
      if (reduced) return;
      for (const [i, cells] of paths) {
        const el = stage.querySelector<HTMLElement>(`[data-piece="${i}"]`);
        const start = starts.get(i);
        if (!el || !start || cells.length < 2 || typeof el.animate !== 'function') continue;
        for (const a of el.getAnimations()) a.cancel();
        const frames = cells.slice(1).map((c) => {
          const box = cellBox(i, c);
          return { left: box.left, top: box.top };
        });
        el.animate([start, ...frames], {
          duration: STEP_MS * frames.length,
          easing: frames.length > 1 ? 'linear' : 'ease-out',
        });
      }
    };
    let drag: Drag | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const toStage = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };

    /**
     * Glissement : le jeu joue un son en boucle tant qu'une pièce bouge
     * (oSlidePieceObject::Move*) : moteur (SE_180) pour une pièce qui ne va qu'en ligne,
     * SE_185 pour une pièce libre (SE_188 pour l'id 124). Ici, une fois par glissement,
     * pas plus d'une fois par durée du son.
     */
    let lastSlideSound = -Infinity;
    const slideSound = (piece: number) => {
      const free = def.pieces[piece]?.axis === 'both';
      const now = performance.now();
      if (now - lastSlideSound < (free ? FREE_SOUND_MS : SLIDE_SOUND_MS)) return;
      lastSlideSound = now;
      ctx.play(free ? (ctx.puzzle.id === 124 ? 'slide.move4.alt' : 'slide.move4') : 'slide.move');
    };

    /** Enregistre un déplacement terminé ; valide tout seul si le but est atteint. */
    const commit = (move: Move) => {
      history = [...history, move];
      if (isSolved(def, pos)) {
        ctx.play(doneSound(ctx.puzzle, def.exits.length > 0));
        clearTimeout(timer);
        timer = setTimeout(ctx.submit, AUTO_SUBMIT_MS);
      }
    };

    /** Avance la pièce case par case vers la cible, tant que la voie est libre. */
    const slideTowards = (i: number, tx: number, ty: number) => {
      for (let guard = 0; guard < def.cols + def.rows; guard++) {
        const at = pos[i];
        if (!at) return;
        const dx = Math.sign(tx - at[0]);
        const dy = Math.sign(ty - at[1]);
        if (dx === 0 && dy === 0) return;
        // L'axe où il reste le plus de chemin d'abord, l'autre ensuite.
        const order: [number, number][] =
          Math.abs(tx - at[0]) >= Math.abs(ty - at[1])
            ? [
                [dx, 0],
                [0, dy],
              ]
            : [
                [0, dy],
                [dx, 0],
              ];
        const move = order.find(([mx, my]) => (mx || my) && canStep(def, pos, i, mx, my));
        if (!move) return;
        advance(i, move[0], move[1]);
      }
    };

    const draw = () => {
      ctx.setRetryEnabled(history.length > 0);
      const starts = startOf();
      render(
        <SlideView
          def={def}
          sheet={sheet}
          pos={pos}
          moves={history.length}
          dragging={drag?.piece ?? null}
          onDown={(i, e) => {
            const p = toStage(e);
            const from = pos[i];
            if (!from) return;
            drag = { piece: i, startX: p.x, startY: p.y, from, trail: [from] };
            draw();
          }}
          onMove={(e) => {
            if (!drag) return;
            const p = toStage(e);
            const tx = drag.from[0] + Math.round((p.x - drag.startX) / def.cell);
            const ty = drag.from[1] + Math.round((p.y - drag.startY) / def.cell);
            const before = pos;
            slideTowards(drag.piece, tx, ty);
            if (pos !== before) {
              slideSound(drag.piece);
              draw();
            }
          }}
          onUp={() => {
            if (!drag) return;
            const { piece, from, trail } = drag;
            drag = null;
            const at = pos[piece];
            if (at && (at[0] !== from[0] || at[1] !== from[1])) {
              commit({ before: pos.map((q, j) => (j === piece ? from : q)), piece, trail });
            }
            draw();
          }}
          onKey={(i, dx, dy) => {
            if (!canStep(def, pos, i, dx, dy)) return;
            const before = pos;
            advance(i, dx, dy);
            slideSound(i);
            const at = pos[i];
            const from = before[i];
            if (at && from) commit({ before, piece: i, trail: [from, at] });
            draw();
          }}
        />,
        stage,
      );
      animate(starts);
    };
    draw();

    return {
      reset() {
        clearTimeout(timer);
        pos = startPositions(def);
        history = [];
        pending = new Map();
        drag = null;
        draw();
      },
      undo() {
        const last = history[history.length - 1];
        if (!last) return;
        // La pièce refait son chemin à l'envers.
        pending.set(last.piece, [...last.trail].reverse());
        pos = last.before;
        history = history.slice(0, -1);
        draw();
      },
      getState: () => pos,
      validate: () => checkSlide(def, pos),
      solve() {
        const found = solveSlide(def);
        if (!found) return;
        clearTimeout(timer);
        // Rejoue la solution : le compteur reste juste. Les pas successifs
        // d'une même pièce font un seul déplacement, comme un glisser du joueur.
        pos = startPositions(def);
        history = [];
        for (const m of found.moves) {
          const from = pos[m.piece];
          if (!from) continue;
          const prev = history[history.length - 1];
          const before = pos;
          pos = step(pos, m.piece, m.dx, m.dy);
          const to = pos[m.piece] ?? from;
          history =
            prev?.piece === m.piece
              ? [...history.slice(0, -1), { ...prev, trail: [...prev.trail, to] }]
              : [...history, { before, piece: m.piece, trail: [from, to] }];
        }
        pending = new Map();
        draw();
      },
      destroy() {
        clearTimeout(timer);
        render(null, stage);
      },
    };
  },
  autoSubmit: true,
};
