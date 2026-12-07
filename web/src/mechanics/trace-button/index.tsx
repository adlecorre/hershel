import { render } from 'preact';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import { checkTrace, parseTrace, type Point } from './model.ts';

interface ViewProps {
  color: string;
  points: Point[];
  onStart: (p: Point) => void;
  onMove: (p: Point) => void;
}

/** Position du pointeur dans le repère 768×568 de la scène, quelle que soit l'échelle. */
function toStage(svg: SVGSVGElement, e: PointerEvent): Point {
  const rect = svg.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
  };
}

function TraceView({ color, points, onStart, onMove }: ViewProps) {
  const path = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return (
    <svg
      class="trace-button"
      viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
      aria-label="Zone de dessin : entourez la réponse"
      role="img"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onStart(toStage(e.currentTarget, e));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) onMove(toStage(e.currentTarget, e));
      }}
    >
      {points.length > 1 && (
        <polyline
          points={path}
          fill="none"
          stroke={color}
          stroke-width={6}
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      )}
    </svg>
  );
}

/** Ignore les points trop proches du précédent : tracé plus léger, rendu identique. */
const MIN_STEP = 2;

export const mechanic: Mechanic = {
  mount({ stage }, ctx): MechanicInstance {
    const def = parseTrace(ctx.puzzle);
    let points: Point[] = [];

    const draw = () =>
      render(
        <TraceView
          color={def.color}
          points={points}
          onStart={(p) => {
            points = [p]; // un nouveau tracé remplace le précédent
            draw();
          }}
          onMove={(p) => {
            const last = points[points.length - 1];
            if (last && Math.hypot(p.x - last.x, p.y - last.y) < MIN_STEP) return;
            points = [...points, p];
            draw();
          }}
        />,
        stage,
      );
    draw();

    return {
      reset() {
        points = [];
        draw();
      },
      getState: () => points,
      validate: () => checkTrace(def, points),
      destroy() {
        render(null, stage);
      },
    };
  },
};
