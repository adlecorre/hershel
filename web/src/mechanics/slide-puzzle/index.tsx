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
  from: readonly [number, number];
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

function Panel({ canUndo, onUndo }: { canUndo: boolean; onUndo: () => void }) {
  return (
    <div class="cut-puzzle__panel">
      <button type="button" class="button button--ghost" disabled={!canUndo} onClick={onUndo}>
        Annuler le dernier déplacement
      </button>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseSlide(ctx.puzzle, ctx.sprite);
    const sheet = ctx.asset(def.sheet);
    let pos: Positions = startPositions(def);
    /** Positions avant chaque déplacement, pour « Annuler ». */
    let history: Positions[] = [];
    let drag: Drag | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const toStage = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };

    /** Enregistre un déplacement terminé ; valide tout seul si le but est atteint. */
    const commit = (before: Positions) => {
      history = [...history, before];
      if (isSolved(def, pos)) {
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
        pos = step(pos, i, move[0], move[1]);
      }
    };

    const draw = () => {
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
            drag = { piece: i, startX: p.x, startY: p.y, from };
            draw();
          }}
          onMove={(e) => {
            if (!drag) return;
            const p = toStage(e);
            const tx = drag.from[0] + Math.round((p.x - drag.startX) / def.cell);
            const ty = drag.from[1] + Math.round((p.y - drag.startY) / def.cell);
            const before = pos;
            slideTowards(drag.piece, tx, ty);
            if (pos !== before) draw();
          }}
          onUp={() => {
            if (!drag) return;
            const { piece, from } = drag;
            drag = null;
            const at = pos[piece];
            if (at && (at[0] !== from[0] || at[1] !== from[1])) {
              commit(pos.map((q, j) => (j === piece ? from : q)));
            }
            draw();
          }}
          onKey={(i, dx, dy) => {
            if (!canStep(def, pos, i, dx, dy)) return;
            const before = pos;
            pos = step(pos, i, dx, dy);
            commit(before);
            draw();
          }}
        />,
        stage,
      );
      render(
        <Panel
          canUndo={history.length > 0}
          onUndo={() => {
            const last = history[history.length - 1];
            if (!last) return;
            pos = last;
            history = history.slice(0, -1);
            draw();
          }}
        />,
        panel,
      );
    };
    draw();

    return {
      reset() {
        clearTimeout(timer);
        pos = startPositions(def);
        history = [];
        drag = null;
        draw();
      },
      getState: () => pos,
      validate: () => checkSlide(def, pos),
      solve() {
        const found = solveSlide(def);
        if (!found) return;
        clearTimeout(timer);
        // Rejoue la solution : le compteur et « Annuler » restent justes. Les pas successifs
        // d'une même pièce font un seul déplacement, comme un glisser du joueur.
        pos = startPositions(def);
        history = [];
        let last: number | null = null;
        for (const m of found.moves) {
          if (m.piece !== last) history = [...history, pos];
          last = m.piece;
          pos = step(pos, m.piece, m.dx, m.dy);
        }
        draw();
      },
      destroy() {
        clearTimeout(timer);
        render(null, stage);
        render(null, panel);
      },
    };
  },
};
