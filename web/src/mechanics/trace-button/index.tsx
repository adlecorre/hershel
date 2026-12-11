import { render } from 'preact';
import type { AssetRef } from '../../core/data.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  checkTrace,
  parseTrace,
  pickTarget,
  solveTrace,
  type Point,
  type Target,
} from './model.ts';

const HAND = 'ani/point_trace.png';
const RETRY = 'ani/retry_trace.png';
/** Bout du doigt dans le sprite de la main (60×60, doigt vers le bas à gauche). */
const FINGERTIP = { x: 3, y: 52 };

/** Résultat du dernier tracé terminé. */
type Outcome = { kind: 'none' } | { kind: 'target'; target: Target } | { kind: 'retry' };

interface ViewProps {
  color: string;
  points: Point[];
  outcome: Outcome;
  hand: AssetRef | undefined;
  retry: AssetRef | undefined;
  onStart: (p: Point) => void;
  onMove: (p: Point) => void;
  onEnd: () => void;
}

/** Position du pointeur dans le repère 768×568 de la scène, quelle que soit l'échelle. */
function toStage(svg: SVGSVGElement, e: PointerEvent): Point {
  const rect = svg.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
  };
}

function Hand({ image, target }: { image: AssetRef; target: Target }) {
  const w = image.width ?? 60;
  const h = image.height ?? 60;
  return (
    <img
      // key : l'animation rejoue à chaque nouvelle cible
      key={target.index}
      class="trace-button__hand"
      src={image.src}
      alt=""
      style={percentBox(target.x - FINGERTIP.x, target.y - FINGERTIP.y, w, h)}
    />
  );
}

function Retry({ image }: { image: AssetRef }) {
  const w = image.width ?? 450;
  const h = image.height ?? 35;
  return (
    // Le parent reste statique : l'image se place par rapport à la scène.
    <div role="status">
      <img
        class="trace-button__retry"
        src={image.src}
        alt="Redessinez votre cercle."
        style={percentBox((STAGE_WIDTH - w) / 2, STAGE_HEIGHT - h - 24, w, h)}
      />
    </div>
  );
}

function TraceView(props: ViewProps) {
  const { color, points, outcome, hand, retry, onStart, onMove, onEnd } = props;
  const path = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return (
    <>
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
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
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
      {outcome.kind === 'target' && hand && <Hand image={hand} target={outcome.target} />}
      {outcome.kind === 'retry' &&
        (retry ? (
          <Retry image={retry} />
        ) : (
          <p class="trace-button__retry-text" role="status">
            Redessinez votre cercle.
          </p>
        ))}
    </>
  );
}

/** Ignore les points trop proches du précédent : tracé plus léger, rendu identique. */
const MIN_STEP = 2;

export const mechanic: Mechanic = {
  // Une nouvelle réponse remplace la précédente : pas de bouton « Annuler ».
  resettable: false,
  mount({ stage }, ctx): MechanicInstance {
    const def = parseTrace(ctx.puzzle);
    const hand = ctx.asset(HAND);
    const retry = ctx.asset(RETRY);
    let points: Point[] = [];
    let outcome: Outcome = { kind: 'none' };

    const draw = () =>
      render(
        <TraceView
          color={def.color}
          points={points}
          outcome={outcome}
          hand={hand}
          retry={retry}
          onStart={(p) => {
            points = [p]; // un nouveau tracé remplace le précédent
            outcome = { kind: 'none' };
            draw();
          }}
          onMove={(p) => {
            const last = points[points.length - 1];
            if (last && Math.hypot(p.x - last.x, p.y - last.y) < MIN_STEP) return;
            points = [...points, p];
            draw();
          }}
          onEnd={() => {
            if (points.length === 0) return;
            const target = pickTarget(def.targets, points);
            outcome = target ? { kind: 'target', target } : { kind: 'retry' };
            draw();
          }}
        />,
        stage,
      );
    draw();

    return {
      reset() {
        points = [];
        outcome = { kind: 'none' };
        draw();
      },
      getState: () => points,
      validate: () => {
        const result = checkTrace(def, points);
        if (result === null && points.length > 0) {
          outcome = { kind: 'retry' };
          draw();
        }
        return result;
      },
      solve() {
        points = solveTrace(def);
        const target = pickTarget(def.targets, points);
        outcome = target ? { kind: 'target', target } : { kind: 'retry' };
        draw();
      },
      destroy() {
        render(null, stage);
      },
    };
  },
};
