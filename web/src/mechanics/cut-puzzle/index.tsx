import { render } from 'preact';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  canDraw,
  checkCut,
  parseCut,
  solveCut,
  toStage,
  type CutDef,
  type Line,
  type Point,
} from './model.ts';

/** Rayon d'accroche maximal autour d'un point, en px de scène. */
const MAX_SNAP = 28;
/** Distance en deçà de laquelle un clic touche un trait existant (effacement). */
const HIT_LINE = 10;

/** Position du pointeur dans le repère 768×568 de la scène, quelle que soit l'échelle. */
function pointer(svg: SVGSVGElement, e: PointerEvent): Point {
  const rect = svg.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
  };
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Moitié de l'écart minimal entre deux points : deux zones d'accroche ne se chevauchent pas. */
function snapRadius(stagePins: readonly Point[]): number {
  let min = Infinity;
  for (let i = 0; i < stagePins.length; i++) {
    for (let j = i + 1; j < stagePins.length; j++) {
      const a = stagePins[i];
      const b = stagePins[j];
      if (a && b) min = Math.min(min, Math.hypot(a.x - b.x, a.y - b.y));
    }
  }
  return Math.min(MAX_SNAP, min / 2);
}

/** Durée de l'effacement d'un trait (voir .cut-puzzle__line--out). */
const LEAVE_MS = 250;

interface State {
  lines: Line[];
  /** Point de départ du trait en cours (glisser ou deux appuis successifs). */
  start: number | null;
  /** Position du pointeur pendant un glisser, pour l'élastique. */
  cursor: Point | null;
  message: string;
}

interface ViewProps {
  def: CutDef;
  pins: Point[];
  state: State;
  /** Traits qui viennent d'être retirés : ils rétrécissent vers leur milieu, puis partent. */
  leaving: readonly { line: Line; id: number }[];
  onDown: (p: Point) => void;
  onMove: (p: Point) => void;
  onUp: (p: Point) => void;
}

function CutView({ def, pins, state, leaving, onDown, onMove, onUp }: ViewProps) {
  const start = state.start === null ? undefined : pins[state.start];
  return (
    <svg
      class="cut-puzzle"
      viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
      role="img"
      aria-label="Zone de tracé : reliez deux points"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown(pointer(e.currentTarget, e));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) onMove(pointer(e.currentTarget, e));
      }}
      onPointerUp={(e) => onUp(pointer(e.currentTarget, e))}
    >
      {state.lines.map((l) => {
        const a = pins[l.a];
        const b = pins[l.b];
        return (
          a &&
          b && (
            <line
              key={`${l.a}-${l.b}`}
              class="cut-puzzle__line"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={def.lineColor}
            />
          )
        );
      })}
      {leaving.map(({ line, id }) => {
        const a = pins[line.a];
        const b = pins[line.b];
        return (
          a &&
          b && (
            <line
              key={`out-${id}`}
              class="cut-puzzle__line cut-puzzle__line--out"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={def.lineColor}
            />
          )
        );
      })}
      {start && state.cursor && (
        <line
          class="cut-puzzle__line cut-puzzle__line--rubber"
          x1={start.x}
          y1={start.y}
          x2={state.cursor.x}
          y2={state.cursor.y}
          stroke={def.lineColor}
        />
      )}
      {start && (
        <circle class="cut-puzzle__start" cx={start.x} cy={start.y} r={9} fill={def.pinColor} />
      )}
    </svg>
  );
}

/** Compteur et messages pour les lecteurs d'écran (un appui sur un trait l'efface). */
function Status({ def, state }: { def: CutDef; state: State }) {
  return (
    <div class="mechanic-status">
      {def.maxLines !== null && (
        <span>
          Traits : {state.lines.length} / {def.maxLines}
        </span>
      )}
      <span role="status">{state.message}</span>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseCut(ctx.puzzle);
    const pins = def.pins.map((p) => toStage(def, p));
    const snap = snapRadius(pins);
    let state: State = { lines: [], start: null, cursor: null, message: '' };
    /** Le glisser a-t-il quitté le point de départ ? Sinon c'est un appui simple. */
    let dragged = false;

    const nearestPin = (p: Point): number | null => {
      let best: number | null = null;
      let bestDist = snap;
      pins.forEach((q, i) => {
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d <= bestDist) {
          best = i;
          bestDist = d;
        }
      });
      return best;
    };

    let leaving: { line: Line; id: number }[] = [];
    let nextId = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    /** Les traits retirés (appui dessus, Annuler) s'effacent en rétrécissant. */
    const update = (next: Partial<State>) => {
      const gone = next.lines ? state.lines.filter((l) => !next.lines?.includes(l)) : [];
      state = { ...state, ...next };
      if (gone.length > 0) {
        const added = gone.map((line) => ({ line, id: nextId++ }));
        leaving = [...leaving, ...added];
        const timer = setTimeout(() => {
          timers.delete(timer);
          leaving = leaving.filter((x) => !added.includes(x));
          draw();
        }, LEAVE_MS);
        timers.add(timer);
      }
      draw();
    };

    const addLine = (a: number, b: number) => {
      const line = { a, b };
      if (canDraw(def, state.lines, line)) {
        update({ lines: [...state.lines, line], start: null, cursor: null, message: '' });
        ctx.play('line.add');
      } else {
        ctx.refuse();
        const max = def.maxLines;
        const full = max !== null && state.lines.length >= max;
        update({
          start: null,
          cursor: null,
          message: full
            ? `Pas plus de ${max} trait${max > 1 ? 's' : ''}.`
            : 'Ce trait n’est pas possible.',
        });
      }
    };

    const onDown = (p: Point) => {
      const pin = nearestPin(p);
      dragged = false;
      if (pin !== null) {
        // Second appui d'un tracé en deux temps.
        if (state.start !== null && state.start !== pin) return addLine(state.start, pin);
        return update({ start: pin, cursor: null, message: '' });
      }
      // Hors des points : un appui sur un trait l'efface.
      const hit = state.lines.findIndex((l) => {
        const a = pins[l.a];
        const b = pins[l.b];
        return a && b && distToSegment(p, a, b) <= HIT_LINE;
      });
      if (hit >= 0) {
        update({ lines: state.lines.filter((_, i) => i !== hit), start: null, message: '' });
      } else {
        update({ start: null, cursor: null });
      }
    };

    const onMove = (p: Point) => {
      if (state.start === null) return;
      const from = pins[state.start];
      if (from && Math.hypot(p.x - from.x, p.y - from.y) > snap) dragged = true;
      if (dragged) update({ cursor: p });
    };

    const onUp = (p: Point) => {
      if (state.start === null || !dragged) return; // appui simple : le départ reste choisi
      const pin = nearestPin(p);
      if (pin !== null && pin !== state.start) addLine(state.start, pin);
      else update({ start: null, cursor: null });
    };

    const draw = () => {
      ctx.setRetryEnabled(state.lines.length > 0);
      render(
        <CutView
          def={def}
          pins={pins}
          state={state}
          leaving={leaving}
          onDown={onDown}
          onMove={onMove}
          onUp={onUp}
        />,
        stage,
      );
      render(<Status def={def} state={state} />, panel);
    };
    draw();

    return {
      reset() {
        state = { lines: [], start: null, cursor: null, message: '' };
        draw();
      },
      undo() {
        update({ lines: state.lines.slice(0, -1), start: null, message: '' });
      },
      getState: () => state.lines,
      validate: () => checkCut(def, state.lines),
      solve() {
        state = { lines: solveCut(def), start: null, cursor: null, message: '' };
        draw();
      },
      destroy() {
        for (const t of timers) clearTimeout(t);
        render(null, stage);
        render(null, panel);
      },
    };
  },
};
