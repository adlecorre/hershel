import { render } from 'preact';
import type { AssetRef, Rect, SpriteSheet } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import { history } from '../history.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  checkCoin,
  movedCount,
  parseCoin,
  snap,
  solveCoin,
  startPositions,
  type CoinDef,
  type Point,
  type Positions,
} from './model.ts';

const SHEET = 'ani/coin.png';
const DIGITS = 'ani/matchnum.png';
const SIZE = 45;
/** Compteur à droite de l'icône « : » du fond, comme pour Match (repéré à l'œil). */
const COUNTER = { x: 168, y: 420, size: 50 };
const CLICK_SLOP = 5;
const SAME = 0.5;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const clamp = (x: number, y: number): Point => ({
  x: Math.min(Math.max(x, 0), STAGE_WIDTH - SIZE),
  y: Math.min(Math.max(y, 0), STAGE_HEIGHT - SIZE),
});

type Art = { sheet: AssetRef | undefined; sprites: SpriteSheet | undefined };

function style(art: Art, name: string) {
  const frame: Rect | undefined = art.sprites?.frames[art.sprites.animations[name]?.[0] ?? -1];
  return art.sheet?.width && art.sheet.height && frame
    ? frameStyle(art.sheet.src, { width: art.sheet.width, height: art.sheet.height }, frame)
    : {};
}

interface ViewProps {
  def: CoinDef;
  pos: Positions;
  selected: number | null;
  drag: { coin: number; x: number; y: number } | null;
  coins: Art;
  digits: Art;
  onDown: (i: number, e: PointerEvent) => void;
  onMove: (e: PointerEvent) => void;
  onUp: () => void;
  onBoard: (e: PointerEvent) => void;
  onKey: (i: number, e: KeyboardEvent) => void;
}

function CoinView({ def, pos, selected, drag, coins, digits, ...on }: ViewProps) {
  const remaining = Math.max(0, def.moves - movedCount(def, pos));
  return (
    <div
      class={`coin${selected === null ? '' : ' coin--placing'}`}
      role="group"
      aria-label="Pièces : toucher une pièce puis l’endroit où la poser, ou la déplacer avec les flèches"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) on.onBoard(e);
      }}
    >
      <div
        class="coin__counter"
        aria-hidden="true"
        style={{
          ...percentBox(COUNTER.x, COUNTER.y, COUNTER.size, COUNTER.size),
          ...style(digits, String(remaining)),
        }}
      />
      {pos.map((p, i) => {
        const at = drag?.coin === i ? drag : p;
        const start = def.start[i];
        const moved = !start || Math.hypot(p.x - start.x, p.y - start.y) > SAME;
        return (
          <button
            key={`coin-${i}`}
            type="button"
            class={`coin__piece${selected === i ? ' coin__piece--selected' : ''}${drag?.coin === i ? ' coin__piece--drag' : ''}`}
            aria-pressed={selected === i}
            aria-label={`Pièce ${i + 1}${moved ? ', déplacée' : ''}`}
            style={{ ...percentBox(at.x, at.y, SIZE, SIZE), ...style(coins, 'coin') }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              on.onDown(i, e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) on.onMove(e);
            }}
            onPointerUp={on.onUp}
            onPointerCancel={on.onUp}
            onKeyDown={(e) => on.onKey(i, e)}
          />
        );
      })}
    </div>
  );
}

function Panel({ def, moved, message }: { def: CoinDef; moved: number; message: string }) {
  return (
    <div class="mechanic-status">
      <span>
        Pièces déplacées : {moved} / {def.moves}
      </span>
      <span role="status">{message}</span>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseCoin(ctx.puzzle);
    const coins: Art = { sheet: ctx.asset(SHEET), sprites: ctx.sprite(SHEET) };
    const digits: Art = { sheet: ctx.asset(DIGITS), sprites: ctx.sprite(DIGITS) };
    let pos: Positions = startPositions(def);
    let selected: number | null = null;
    let drag: {
      coin: number;
      x: number;
      y: number;
      dx: number;
      dy: number;
      moved: boolean;
    } | null = null;
    let message = '';
    const past = history<Positions>();

    const toStage = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };
    /** Une pièce pas encore déplacée ne peut bouger que s'il reste des coups. */
    const mayTouch = (i: number) => {
      const s = def.start[i];
      const p = pos[i];
      const untouched = s && p && Math.hypot(p.x - s.x, p.y - s.y) <= SAME;
      if (!untouched || movedCount(def, pos) < def.moves) return true;
      message = `Vous ne pouvez déplacer que ${def.moves} pièce${def.moves > 1 ? 's' : ''}.`;
      ctx.refuse();
      return false;
    };
    /** Pose une pièce ; `mergeKey` regroupe les pas du clavier en un seul coup. */
    const setPos = (i: number, p: Point, mergeKey?: string) => {
      const q = pos[i];
      if (q && q.x === p.x && q.y === p.y) return;
      past.push(pos, mergeKey);
      pos = pos.map((q, j) => (j === i ? p : q));
    };

    const draw = () => {
      ctx.setRetryEnabled(past.size > 0);
      render(
        <CoinView
          def={def}
          pos={pos}
          selected={selected}
          drag={drag?.moved ? drag : null}
          coins={coins}
          digits={digits}
          onDown={(i, e) => {
            if (!mayTouch(i)) {
              drag = null;
              selected = null;
              draw();
              return;
            }
            message = '';
            const p = toStage(e);
            const at = pos[i] ?? { x: 0, y: 0 };
            drag = { coin: i, x: at.x, y: at.y, dx: p.x - at.x, dy: p.y - at.y, moved: false };
            ctx.play('coin.pick');
          }}
          onMove={(e) => {
            if (!drag) return;
            const p = toStage(e);
            const x = p.x - drag.dx;
            const y = p.y - drag.dy;
            if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < CLICK_SLOP) return;
            drag = {
              ...drag,
              ...clamp(x, y),
              moved: true,
            };
            draw();
          }}
          onUp={() => {
            if (!drag) return;
            const d = drag;
            drag = null;
            if (!d.moved) selected = selected === d.coin ? null : d.coin;
            else {
              setPos(d.coin, snap(def, d.coin, d));
              selected = null;
              ctx.play('coin.drop');
            }
            draw();
          }}
          onBoard={(e) => {
            if (selected === null) return;
            const p = toStage(e);
            setPos(selected, snap(def, selected, clamp(p.x - SIZE / 2, p.y - SIZE / 2)));
            selected = null;
            ctx.play('coin.drop');
            draw();
          }}
          onKey={(i, e) => {
            const step = e.shiftKey ? 1 : 5;
            const d = ARROWS[e.key];
            if (e.key === 'Escape' && selected !== null) {
              selected = null;
              draw();
              return;
            }
            if (!d) return;
            e.preventDefault();
            const at = pos[i];
            if (!at || !mayTouch(i)) {
              draw();
              return;
            }
            message = '';
            selected = i;
            setPos(i, clamp(at.x + d[0] * step, at.y + d[1] * step), `key${i}`);
            draw();
          }}
        />,
        stage,
      );
      render(<Panel def={def} moved={movedCount(def, pos)} message={message} />, panel);
    };
    draw();

    return {
      reset() {
        past.clear();
        pos = startPositions(def);
        selected = null;
        drag = null;
        message = '';
        draw();
      },
      undo() {
        const before = past.pop();
        if (!before) return;
        pos = before;
        selected = null;
        drag = null;
        message = '';
        draw();
      },
      getState: () => pos,
      validate: () => checkCoin(def, pos),
      solve() {
        past.clear();
        pos = solveCoin(def);
        selected = null;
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
