import { render } from 'preact';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  MIN_POINTS,
  checkTrace,
  parseTrace,
  solveTrace,
  type Point,
  type TraceDef,
} from './model.ts';

/** Écart minimal entre deux points enregistrés (px de scène) : tracé léger, assez fin. */
const SAMPLE = 3;

const toPoints = (loop: readonly Point[]) => loop.map((p) => `${p.x},${p.y}`).join(' ');

interface ViewProps {
  def: TraceDef;
  loop: readonly Point[];
  drawing: boolean;
  onDown: (e: PointerEvent, svg: SVGSVGElement) => void;
  onMove: (e: PointerEvent, svg: SVGSVGElement) => void;
  onUp: () => void;
}

function TraceView({ def, loop, drawing, onDown, onMove, onUp }: ViewProps) {
  const closed = !drawing && loop.length >= MIN_POINTS;
  return (
    <svg
      class="trace"
      viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
      role="img"
      aria-label={
        loop.length >= MIN_POINTS ? 'Contour tracé' : 'Zone de dessin : tracez le contour'
      }
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown(e, e.currentTarget);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) onMove(e, e.currentTarget);
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {closed ? (
        <polygon class="trace__line" points={toPoints(loop)} style={{ stroke: def.color }} />
      ) : (
        <polyline class="trace__line" points={toPoints(loop)} style={{ stroke: def.color }} />
      )}
    </svg>
  );
}

function Panel({ canErase, onErase }: { canErase: boolean; onErase: () => void }) {
  return (
    <div class="cut-puzzle__panel">
      <span class="cut-puzzle__count">Tracez le contour d'un seul trait.</span>
      <button type="button" class="button button--ghost" disabled={!canErase} onClick={onErase}>
        Effacer
      </button>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseTrace(ctx.puzzle);
    let loop: Point[] = [];
    let drawing = false;

    const toStage = (e: PointerEvent, svg: SVGSVGElement): Point => {
      const rect = svg.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };

    const draw = () => {
      render(
        <TraceView
          def={def}
          loop={loop}
          drawing={drawing}
          onDown={(e, svg) => {
            // Un nouveau trait remplace le précédent.
            drawing = true;
            loop = [toStage(e, svg)];
            draw();
          }}
          onMove={(e, svg) => {
            if (!drawing) return;
            const p = toStage(e, svg);
            const last = loop[loop.length - 1];
            if (last && Math.hypot(p.x - last.x, p.y - last.y) < SAMPLE) return;
            loop = [...loop, p];
            draw();
          }}
          onUp={() => {
            drawing = false;
            if (loop.length < MIN_POINTS) loop = [];
            draw();
          }}
        />,
        stage,
      );
      render(
        <Panel
          canErase={loop.length > 0}
          onErase={() => {
            loop = [];
            draw();
          }}
        />,
        panel,
      );
    };
    draw();

    return {
      reset() {
        loop = [];
        drawing = false;
        draw();
      },
      getState: () => loop,
      validate: () => checkTrace(def, loop),
      solve() {
        loop = solveTrace(def);
        drawing = false;
        draw();
      },
      destroy() {
        render(null, stage);
        render(null, panel);
      },
    };
  },
};
