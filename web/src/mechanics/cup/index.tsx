import { render } from 'preact';
import type { AssetRef, Rect, SpriteSheet } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  checkCup,
  isSolved,
  parseCup,
  pour,
  solveCup,
  startLevels,
  type CupDef,
  type Levels,
} from './model.ts';

/** Repères du fond cup_bg, mesurés sur l'image (voir docs/mechanics/cup.md). */
const COUNTER = { x: 344, y: 48, w: 67, h: 40 };
const BAND = { cx: 384.5, cy: 451.5 };
/**
 * Abscisse de gauche des « ℓ » dessinés sur le fond, par récipient (mesurée : le deuxième
 * est 10 px plus près de son verre que les autres). Le nombre se place juste avant.
 */
const UNIT_X = [194, 384, 554];
const LABEL = { gap: 2, w: 56, y: 394, h: 30 };
/** Épaisseur des parois du verre dans le sprite (px), pour loger le liquide dedans. */
const WALL = { side: 5, bottom: 5, top: 12 };
const AUTO_SUBMIT_MS = 700;

const liters = (tenths: number) => (tenths / 10).toLocaleString('fr-FR');

interface ViewProps {
  def: CupDef;
  sheet: AssetRef | undefined;
  sprites: SpriteSheet | undefined;
  levels: Levels;
  lifted: number | null;
  moves: number;
  onCup: (i: number) => void;
  onEscape: () => void;
}

function CupView({ def, sheet, sprites, levels, lifted, moves, onCup, onEscape }: ViewProps) {
  const names = Object.keys(sprites?.animations ?? {});
  const frameOf = (name: string | undefined): Rect | undefined =>
    name === undefined ? undefined : sprites?.frames[sprites.animations[name]?.[0] ?? -1];
  const style = (frame: Rect | undefined) =>
    sheet?.width && sheet.height && frame
      ? frameStyle(sheet.src, { width: sheet.width, height: sheet.height }, frame)
      : {};
  const hint = frameOf(lifted === null ? 'touch' : 'float');

  return (
    <div
      class="cup"
      role="group"
      aria-label="Récipients"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onEscape();
      }}
    >
      <output
        class="slide-puzzle__counter"
        aria-label={`Transvasements : ${moves}`}
        style={percentBox(COUNTER.x, COUNTER.y, COUNTER.w, COUNTER.h)}
      >
        {moves}
      </output>
      {hint && (
        <div
          class="cup__hint"
          aria-hidden="true"
          style={{
            ...percentBox(
              BAND.cx - hint.width / 2,
              BAND.cy - hint.height / 2,
              hint.width,
              hint.height,
            ),
            ...style(hint),
          }}
        />
      )}
      {def.cups.map((cup, i) => {
        // Animation n (comptée depuis 1, la 0 étant vide) : n-ième forme de verre.
        const frame = frameOf(names[cup.animation - 1]);
        const w = frame?.width ?? 80;
        const h = frame?.height ?? 100;
        const level = levels[i] ?? 0;
        const fill = cup.capacity ? level / cup.capacity : 0;
        return [
          <button
            key={`cup-${i}`}
            type="button"
            class={`cup__glass${lifted === i ? ' cup__glass--lifted' : ''}`}
            aria-pressed={lifted === i}
            aria-label={`Récipient de ${liters(cup.capacity)} litres, contient ${liters(level)} litre${level > 10 ? 's' : ''}${lifted === i ? ', soulevé' : ''}`}
            style={{ ...percentBox(cup.x - w / 2, cup.y - h, w, h), ...style(frame) }}
            onClick={() => onCup(i)}
          >
            <span
              class="cup__liquid"
              aria-hidden="true"
              style={{
                left: `${(WALL.side / w) * 100}%`,
                right: `${(WALL.side / w) * 100}%`,
                bottom: `${(WALL.bottom / h) * 100}%`,
                height: `${fill * ((h - WALL.top - WALL.bottom) / h) * 100}%`,
                background: def.color,
              }}
            />
          </button>,
          <span
            key={`label-${i}`}
            class="cup__label"
            aria-hidden="true"
            style={percentBox(
              (UNIT_X[i] ?? cup.x - 20) - LABEL.gap - LABEL.w,
              LABEL.y,
              LABEL.w,
              LABEL.h,
            )}
          >
            {liters(level)}
          </span>,
        ];
      })}
    </div>
  );
}

function Panel({ canUndo, onUndo }: { canUndo: boolean; onUndo: () => void }) {
  return (
    <div class="cut-puzzle__panel">
      <button type="button" class="button button--ghost" disabled={!canUndo} onClick={onUndo}>
        Annuler le dernier transvasement
      </button>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseCup(ctx.puzzle);
    const sheet = def.sheet ? ctx.asset(def.sheet) : undefined;
    const sprites = def.sheet ? ctx.sprite(def.sheet) : undefined;
    let levels = startLevels(def);
    let history: Levels[] = [];
    let lifted: number | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const draw = () => {
      render(
        <CupView
          def={def}
          sheet={sheet}
          sprites={sprites}
          levels={levels}
          lifted={lifted}
          moves={history.length}
          onCup={(i) => {
            if (lifted === null || lifted === i) {
              // Toucher soulève ; retoucher le même repose.
              lifted = lifted === i ? null : i;
            } else {
              const next = pour(def, levels, { from: lifted, to: i });
              if (next !== levels) {
                history = [...history, levels];
                levels = next;
                if (isSolved(def, levels)) {
                  clearTimeout(timer);
                  timer = setTimeout(ctx.submit, AUTO_SUBMIT_MS);
                }
              }
              lifted = null;
            }
            draw();
          }}
          onEscape={() => {
            lifted = null;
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
            clearTimeout(timer);
            levels = last;
            history = history.slice(0, -1);
            lifted = null;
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
        levels = startLevels(def);
        history = [];
        lifted = null;
        draw();
      },
      getState: () => levels,
      validate: () => checkCup(def, levels),
      solve() {
        clearTimeout(timer);
        levels = startLevels(def);
        history = [];
        for (const m of solveCup(def) ?? []) {
          history = [...history, levels];
          levels = pour(def, levels, m);
        }
        lifted = null;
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
