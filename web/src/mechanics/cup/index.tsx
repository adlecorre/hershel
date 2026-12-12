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
const BAND = { cx: 384.5, cy: 451.5, h: 39 };
/**
 * Consigne (`touch`, `float`) : le texte occupe les lignes 3 à 55 de son image (52 px),
 * plus haut que la bande jaune du fond (39 px), dont il débordait. On le réduit pour
 * qu'il tienne dans la bande, centré sur sa partie dessinée.
 */
const HINT_INK = { top: 3, bottom: 55 };
const HINT_SCALE = 0.82;
/**
 * Abscisse de gauche des « ℓ » dessinés sur le fond, par récipient (mesurée : le deuxième
 * est 10 px plus près de son verre que les autres). Le nombre se place juste avant.
 */
const UNIT_X = [194, 384, 554];
const LABEL = { gap: 2, w: 56, y: 394, h: 30 };
/** Épaisseur des parois du verre dans le sprite (px), pour loger le liquide dedans. */
const WALL = { side: 5, bottom: 5, top: 12 };
const AUTO_SUBMIT_MS = 700;

/**
 * Versement animé, d'après les fonctions du jeu `oCupObject::MoveToTarget`, `DoFill`
 * et `MoveBack` (**hypothèse** : seuls leurs noms sont lus, pas leur code) : le verre
 * va au-dessus de la cible, s'incline et verse (filet de liquide, niveaux qui
 * changent), puis revient. Coupé avec `prefers-reduced-motion`.
 */
const POUR = { goMs: 260, pourMs: 560, backMs: 300 };
/** Inclinaison du verre qui verse (degrés). */
const TILT = 55;
/** Hauteur du bec au-dessus du bord de la cible (px de scène). */
const LIP_GAP = 22;
/** Le bec vise ce point de la largeur de la cible, depuis son bord le plus proche. */
const LIP_INSET = 0.3;
const STREAM_WIDTH = 6;

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Pouring {
  from: number;
  to: number;
  phase: 'go' | 'pour' | 'back';
}

const liters = (tenths: number) => (tenths / 10).toLocaleString('fr-FR');

interface ViewProps {
  def: CupDef;
  sheet: AssetRef | undefined;
  sprites: SpriteSheet | undefined;
  levels: Levels;
  lifted: number | null;
  pouring: Pouring | null;
  moves: number;
  onCup: (i: number) => void;
  onEscape: () => void;
}

function CupView(props: ViewProps) {
  const { def, sheet, sprites, levels, lifted, pouring, moves, onCup, onEscape } = props;
  const names = Object.keys(sprites?.animations ?? {});
  const frameOf = (name: string | undefined): Rect | undefined =>
    name === undefined ? undefined : sprites?.frames[sprites.animations[name]?.[0] ?? -1];
  const style = (frame: Rect | undefined) =>
    sheet?.width && sheet.height && frame
      ? frameStyle(sheet.src, { width: sheet.width, height: sheet.height }, frame)
      : {};
  const hint = frameOf(lifted === null ? 'touch' : 'float');
  const sizeOf = (i: number) => {
    const cup = def.cups[i];
    const frame = cup && frameOf(names[cup.animation - 1]);
    return { w: frame?.width ?? 80, h: frame?.height ?? 100 };
  };
  /** Bec du verre qui verse et sens du versement (1 : vers la droite). */
  const lip = (() => {
    if (!pouring) return null;
    const from = def.cups[pouring.from];
    const to = def.cups[pouring.to];
    if (!from || !to) return null;
    const side = to.x > from.x ? 1 : -1;
    const t = sizeOf(pouring.to);
    return {
      side,
      x: to.x - side * t.w * (0.5 - LIP_INSET),
      y: to.y - t.h - LIP_GAP,
      bottom: to.y - WALL.bottom,
    };
  })();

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
              BAND.cy - (HINT_INK.top + HINT_INK.bottom) / 2,
              hint.width,
              hint.height,
            ),
            ...style(hint),
            transform: `scale(${HINT_SCALE})`,
            transformOrigin: `50% ${((HINT_INK.top + HINT_INK.bottom) / 2 / hint.height) * 100}%`,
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
        const moving = pouring?.from === i;
        // Verre qui verse : son coin côté cible se pose sur le bec, et il pivote autour.
        // Au retour, le verre regagne sa place en se redressant : même pivot qu'à l'aller,
        // sinon il saute (le pivot changeait d'un coup en pleine rotation).
        const box =
          moving && lip && pouring?.phase !== 'back'
            ? percentBox(lip.side === 1 ? lip.x - w : lip.x, lip.y, w, h)
            : percentBox(cup.x - w / 2, cup.y - h, w, h);
        const tilt =
          moving && lip && pouring?.phase === 'pour'
            ? { transform: `rotate(${lip.side * TILT}deg)` }
            : {};
        return [
          <button
            key={`cup-${i}`}
            type="button"
            class={`cup__glass${lifted === i ? ' cup__glass--lifted' : ''}${moving ? ' cup__glass--pouring' : ''}`}
            aria-pressed={lifted === i}
            aria-label={`Récipient de ${liters(cup.capacity)} litres, contient ${liters(level)} litre${level > 10 ? 's' : ''}${lifted === i ? ', soulevé' : ''}`}
            style={{
              ...box,
              ...style(frame),
              ...tilt,
              ...(moving && lip
                ? { transformOrigin: lip.side === 1 ? 'top right' : 'top left' }
                : {}),
            }}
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
      {lip && pouring?.phase === 'pour' && (
        <span
          class="cup__stream"
          aria-hidden="true"
          style={{
            ...percentBox(lip.x - STREAM_WIDTH / 2, lip.y, STREAM_WIDTH, lip.bottom - lip.y),
            background: def.color,
          }}
        />
      )}
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage }, ctx): MechanicInstance {
    const def = parseCup(ctx.puzzle);
    const sheet = def.sheet ? ctx.asset(def.sheet) : undefined;
    const sprites = def.sheet ? ctx.sprite(def.sheet) : undefined;
    let levels = startLevels(def);
    let history: Levels[] = [];
    let lifted: number | null = null;
    let pouring: Pouring | null = null;
    /** Niveaux montrés pendant le trajet aller (avant le versement). */
    let shown: Levels | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let steps: ReturnType<typeof setTimeout>[] = [];
    const stopPouring = () => {
      steps.forEach(clearTimeout);
      steps = [];
      pouring = null;
      shown = null;
    };
    const later = (ms: number, fn: () => void) => steps.push(setTimeout(fn, ms));

    const draw = () => {
      ctx.setRetryEnabled(history.length > 0);
      render(
        <CupView
          def={def}
          sheet={sheet}
          sprites={sprites}
          levels={shown ?? levels}
          lifted={lifted}
          pouring={pouring}
          moves={history.length}
          onCup={(i) => {
            if (pouring) return; // un versement à la fois
            if (lifted === null || lifted === i) {
              // Toucher soulève ; retoucher le même repose.
              lifted = lifted === i ? null : i;
              if (lifted !== null) ctx.play('cup.lift');
            } else {
              const next = pour(def, levels, { from: lifted, to: i });
              if (next !== levels) {
                const from = lifted;
                history = [...history, levels];
                let wait = 0;
                if (reducedMotion()) ctx.play('cup.flow');
                else {
                  // Aller avec les anciens niveaux, versement, retour.
                  shown = levels;
                  pouring = { from, to: i, phase: 'go' };
                  later(POUR.goMs, () => {
                    shown = null;
                    if (pouring) pouring = { ...pouring, phase: 'pour' };
                    ctx.play('cup.flow');
                    draw();
                  });
                  later(POUR.goMs + POUR.pourMs, () => {
                    if (pouring) pouring = { ...pouring, phase: 'back' };
                    draw();
                  });
                  later(POUR.goMs + POUR.pourMs + POUR.backMs, () => {
                    ctx.play('cup.back'); // le verre se repose
                    stopPouring();
                    draw();
                  });
                  wait = POUR.goMs + POUR.pourMs + POUR.backMs;
                }
                levels = next;
                if (isSolved(def, levels)) {
                  clearTimeout(timer);
                  timer = setTimeout(ctx.submit, wait + AUTO_SUBMIT_MS);
                }
              } else ctx.refuse(); // verre plein, ou rien à verser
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
    };
    draw();

    return {
      reset() {
        clearTimeout(timer);
        stopPouring();
        levels = startLevels(def);
        history = [];
        lifted = null;
        draw();
      },
      undo() {
        const last = history[history.length - 1];
        if (!last) return;
        clearTimeout(timer);
        stopPouring();
        levels = last;
        history = history.slice(0, -1);
        lifted = null;
        draw();
      },
      getState: () => levels,
      validate: () => checkCup(def, levels),
      solve() {
        clearTimeout(timer);
        stopPouring();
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
        stopPouring();
        render(null, stage);
      },
    };
  },
  autoSubmit: true,
};
