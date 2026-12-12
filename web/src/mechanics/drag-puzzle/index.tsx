import { render } from 'preact';
import type { AssetRef, Rect } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  checkDrag,
  parseDrag,
  solveDrag,
  startPositions,
  type DragDef,
  type Point,
  type Positions,
} from './model.ts';

/** Pas du clavier, en px de scène (Maj : réglage fin). */
const KEY_STEP = 8;
const KEY_STEP_FINE = 1;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface Piece {
  sheet: AssetRef | undefined;
  frame: Rect | undefined;
  w: number;
  h: number;
}

interface ViewProps {
  def: DragDef;
  pieces: Piece[];
  pos: Positions;
  dragging: number | null;
  onDown: (i: number, e: PointerEvent) => void;
  onMove: (e: PointerEvent) => void;
  onUp: () => void;
  onKey: (i: number, e: KeyboardEvent) => void;
}

function DragView({ pieces, pos, dragging, onDown, onMove, onUp, onKey }: ViewProps) {
  return (
    <div class="drag-puzzle" role="group" aria-label="Objets à déplacer">
      {pieces.map((piece, i) => {
        const at = pos[i] ?? { x: 0, y: 0 };
        return (
          <button
            key={i}
            type="button"
            class={`drag-puzzle__piece${dragging === i ? ' drag-puzzle__piece--drag' : ''}`}
            aria-label={`Objet ${i + 1}, x ${Math.round(at.x + piece.w / 2)}, y ${Math.round(at.y + piece.h / 2)}`}
            aria-roledescription="objet déplaçable"
            style={{
              ...percentBox(at.x, at.y, piece.w, piece.h),
              ...(piece.sheet?.width && piece.sheet.height && piece.frame
                ? frameStyle(
                    piece.sheet.src,
                    { width: piece.sheet.width, height: piece.sheet.height },
                    piece.frame,
                  )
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
            onKeyDown={(e) => onKey(i, e)}
          />
        );
      })}
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage }, ctx): MechanicInstance {
    const def = parseDrag(ctx.puzzle);
    const pieces: Piece[] = def.pieces.map((p) => {
      const sprites = p.sprite ? ctx.sprite(p.sprite) : undefined;
      const frame = sprites?.frames[sprites.animations[p.animation]?.[0] ?? -1];
      return {
        sheet: p.sprite ? ctx.asset(p.sprite) : undefined,
        frame,
        w: frame?.width ?? 50,
        h: frame?.height ?? 50,
      };
    });
    const sizes = pieces.map((p) => ({ w: p.w, h: p.h }));
    let pos: Positions = startPositions(def);
    /** État de départ, pour griser Annuler tant que rien n'a bougé. */
    const START = JSON.stringify(pos);
    let drag: { piece: number; dx: number; dy: number } | null = null;

    /** L'objet reste entièrement dans la scène. */
    const clamp = (i: number, p: Point): Point => {
      const s = sizes[i] ?? { w: 0, h: 0 };
      return {
        x: Math.min(Math.max(p.x, 0), STAGE_WIDTH - s.w),
        y: Math.min(Math.max(p.y, 0), STAGE_HEIGHT - s.h),
      };
    };
    const moveTo = (i: number, p: Point) => {
      pos = pos.map((q, j) => (j === i ? clamp(i, p) : q));
    };
    const toStage = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };

    const draw = () => {
      ctx.setRetryEnabled(JSON.stringify(pos) !== START);
      render(
        <DragView
          def={def}
          pieces={pieces}
          pos={pos}
          dragging={drag?.piece ?? null}
          onDown={(i, e) => {
            const p = toStage(e);
            const at = pos[i] ?? { x: 0, y: 0 };
            drag = { piece: i, dx: p.x - at.x, dy: p.y - at.y };
            ctx.play('drag.pick');
            draw();
          }}
          onMove={(e) => {
            if (!drag) return;
            const p = toStage(e);
            moveTo(drag.piece, { x: p.x - drag.dx, y: p.y - drag.dy });
            draw();
          }}
          onUp={() => {
            if (drag) ctx.play('drag.drop');
            drag = null;
            draw();
          }}
          onKey={(i, e) => {
            const dir = KEYS[e.key];
            if (!dir) return;
            e.preventDefault();
            const step = e.shiftKey ? KEY_STEP_FINE : KEY_STEP;
            const at = pos[i] ?? { x: 0, y: 0 };
            moveTo(i, { x: at.x + dir[0] * step, y: at.y + dir[1] * step });
            draw();
          }}
        />,
        stage,
      );
    };
    draw();

    return {
      reset() {
        pos = startPositions(def);
        drag = null;
        draw();
      },
      getState: () => pos,
      validate: () => checkDrag(def, pos, sizes),
      solve() {
        pos = solveDrag(def, sizes);
        drag = null;
        draw();
      },
      destroy() {
        render(null, stage);
      },
    };
  },
};
