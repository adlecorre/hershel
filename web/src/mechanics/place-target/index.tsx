import { render } from 'preact';
import type { AssetRef } from '../../core/data.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import { checkTarget, parseTarget, solveTarget, type Point } from './model.ts';

/** Pointe de l'épée dans l'image 160×160 de q27_obj (mesurée) : posée sur le point touché. */
const TIP = { x: 71, y: 86 };
const KEY_STEP = 8;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface ViewProps {
  point: Point | null;
  image: AssetRef | undefined;
  onPoint: (p: Point) => void;
  onKey: (e: KeyboardEvent) => void;
}

function TargetView({ point, image, onPoint, onKey }: ViewProps) {
  return (
    <div
      class="place-target"
      role="application"
      tabIndex={0}
      aria-label={
        point
          ? `Épée plantée en x ${Math.round(point.x)}, y ${Math.round(point.y)}. Flèches pour déplacer.`
          : 'Touchez le dessin, ou utilisez les flèches, pour planter l’épée.'
      }
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onPoint({
          x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
          y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
        });
      }}
      onKeyDown={onKey}
    >
      {point && image?.width && image.height && (
        <img
          class="place-target__mark"
          src={image.src}
          alt=""
          draggable={false}
          style={percentBox(point.x - TIP.x, point.y - TIP.y, image.width, image.height)}
        />
      )}
    </div>
  );
}

export const mechanic: Mechanic = {
  // Une nouvelle réponse remplace la précédente : pas de bouton « Annuler ».
  resettable: false,
  mount({ stage }, ctx): MechanicInstance {
    const def = parseTarget(ctx.puzzle);
    const image = def.sprite ? ctx.asset(def.sprite) : undefined;
    if (image) new Image().src = image.src;
    let point: Point | null = null;

    const clamp = (p: Point): Point => ({
      x: Math.min(Math.max(p.x, 0), STAGE_WIDTH),
      y: Math.min(Math.max(p.y, 0), STAGE_HEIGHT),
    });
    const draw = () =>
      render(
        <TargetView
          point={point}
          image={image}
          onPoint={(p) => {
            point = clamp(p);
            draw();
          }}
          onKey={(e) => {
            const dir = KEYS[e.key];
            if (!dir) return;
            e.preventDefault();
            const step = e.shiftKey ? 1 : KEY_STEP;
            const from = point ?? { x: STAGE_WIDTH / 2, y: STAGE_HEIGHT / 2 };
            point = clamp({ x: from.x + dir[0] * step, y: from.y + dir[1] * step });
            draw();
          }}
        />,
        stage,
      );
    draw();

    return {
      reset() {
        point = null;
        draw();
      },
      getState: () => point,
      validate: () => checkTarget(def, point),
      solve() {
        point = solveTarget(def);
        draw();
      },
      destroy() {
        render(null, stage);
      },
    };
  },
};
