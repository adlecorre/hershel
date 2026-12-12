import { render } from 'preact';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  CELL,
  checkConnect,
  endAt,
  extend,
  isDone,
  parseConnect,
  solveConnect,
  type Cell,
  type ConnectDef,
  type Paths,
} from './model.ts';

/** Couleurs des chemins, reprises de l'image de solution (lettres 1 à 4). */
const COLORS: Record<number, string> = { 1: '#e0001b', 2: '#14d01e', 3: '#f39200', 4: '#0b96d6' };
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const center = (def: ConnectDef, c: Cell) => ({
  x: def.origin.x + c.c * CELL + CELL / 2,
  y: def.origin.y + c.r * CELL + CELL / 2,
});

interface ViewProps {
  def: ConnectDef;
  paths: Paths;
  active: number | null;
  onDown: (e: PointerEvent, svg: SVGSVGElement) => void;
  onMove: (e: PointerEvent, svg: SVGSVGElement) => void;
  onUp: () => void;
  onPick: (letter: number, end: Cell) => void;
  onKey: (e: KeyboardEvent) => void;
}

function ConnectView({ def, paths, active, onDown, onMove, onUp, onPick, onKey }: ViewProps) {
  return (
    <div class="connect" onKeyDown={onKey}>
      <svg
        class="connect__board"
        viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
        aria-hidden="true"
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
        {[...paths].map(([letter, path]) => (
          <polyline
            key={letter}
            class="connect__path"
            points={path.map((c) => `${center(def, c).x},${center(def, c).y}`).join(' ')}
            style={{ stroke: COLORS[letter] ?? '#333' }}
          />
        ))}
      </svg>
      {[...def.ends].flatMap(([letter, cells]) =>
        cells.map((end, k) => (
          <button
            key={`${letter}-${k}`}
            type="button"
            class={`connect__end${active === letter ? ' connect__end--active' : ''}`}
            aria-pressed={active === letter}
            aria-label={`Lettre ${letter}, extrémité ${k + 1}${isDone(def, letter, paths.get(letter)) ? ', reliée' : ''}`}
            style={percentBox(def.origin.x + end.c * CELL, def.origin.y + end.r * CELL, CELL, CELL)}
            onClick={() => onPick(letter, end)}
          />
        )),
      )}
    </div>
  );
}

function Panel({ done, total, message }: { done: number; total: number; message: string }) {
  return (
    <div class="mechanic-status">
      <span>
        Chemins reliés : {done} / {total}
      </span>
      <span role="status">{message}</span>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseConnect(ctx.puzzle);
    let paths: Paths = new Map();
    let active: number | null = null;
    let drawing = false;
    let message = 'Touchez une lettre, puis tracez jusqu’à la même lettre.';

    const cellAt = (e: PointerEvent, svg: SVGSVGElement): Cell => {
      const rect = svg.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH;
      const y = ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT;
      return {
        c: Math.floor((x - def.origin.x) / CELL),
        r: Math.floor((y - def.origin.y) / CELL),
      };
    };
    /** Commence à une extrémité (le chemin repart de zéro) ou reprend un chemin tracé. */
    const start = (cell: Cell): boolean => {
      const letter = endAt(def, cell);
      if (letter !== null) {
        active = letter;
        paths = new Map(paths).set(letter, [cell]);
        return true;
      }
      for (const [l, path] of paths) {
        const i = path.findIndex((p) => p.c === cell.c && p.r === cell.r);
        if (i >= 0) {
          active = l;
          paths = new Map(paths).set(l, path.slice(0, i + 1));
          return true;
        }
      }
      return false;
    };
    /** Avance case par case vers `cell` (le pointeur peut sauter des cases). */
    const walkTo = (cell: Cell) => {
      if (active === null) return;
      for (let guard = 0; guard < 64; guard++) {
        const path = paths.get(active) ?? [];
        const last = path[path.length - 1];
        if (!last || (last.c === cell.c && last.r === cell.r)) return;
        const dc = Math.sign(cell.c - last.c);
        const dr = Math.sign(cell.r - last.r);
        const horizontal = Math.abs(cell.c - last.c) >= Math.abs(cell.r - last.r);
        const first = horizontal ? { c: last.c + dc, r: last.r } : { c: last.c, r: last.r + dr };
        const second = horizontal ? { c: last.c, r: last.r + dr } : { c: last.c + dc, r: last.r };
        let next = extend(def, paths, active, first);
        if (next === paths && dc !== 0 && dr !== 0) next = extend(def, paths, active, second);
        if (next === paths) return;
        paths = next;
      }
    };

    let lastDone = 0;
    const draw = () => {
      ctx.setRetryEnabled(paths.size > 0);
      const total = def.ends.size;
      const done = [...def.ends.keys()].filter((l) => isDone(def, l, paths.get(l))).length;
      // Chemin achevé : son de oConnectGridObject::CheckLetter (SE_162).
      if (done > lastDone) ctx.play('connect.link');
      lastDone = done;
      render(
        <ConnectView
          def={def}
          paths={paths}
          active={active}
          onDown={(e, svg) => {
            drawing = start(cellAt(e, svg));
            if (drawing) message = '';
            draw();
          }}
          onMove={(e, svg) => {
            if (!drawing) return;
            const before = paths;
            walkTo(cellAt(e, svg));
            if (paths !== before) draw();
          }}
          onUp={() => {
            drawing = false;
          }}
          onPick={(letter, end) => {
            active = letter;
            paths = new Map(paths).set(letter, [end]);
            message = 'Flèches pour tracer, Retour arrière pour reculer.';
            draw();
          }}
          onKey={(e) => {
            if (active === null) return;
            const path = paths.get(active) ?? [];
            const last = path[path.length - 1];
            if (!last) return;
            if (e.key === 'Backspace') {
              e.preventDefault();
              if (path.length > 1) paths = new Map(paths).set(active, path.slice(0, -1));
              draw();
              return;
            }
            const dir = KEYS[e.key];
            if (!dir) return;
            e.preventDefault();
            paths = extend(def, paths, active, { c: last.c + dir[0], r: last.r + dir[1] });
            draw();
          }}
        />,
        stage,
      );
      render(<Panel done={done} total={total} message={message} />, panel);
    };
    draw();

    return {
      reset() {
        paths = new Map();
        active = null;
        drawing = false;
        draw();
      },
      getState: () => paths,
      validate: () => checkConnect(def, paths),
      solve() {
        paths = solveConnect(def) ?? new Map();
        active = null;
        message = '';
        draw();
      },
      destroy() {
        render(null, stage);
        render(null, panel);
      },
    };
  },
};
