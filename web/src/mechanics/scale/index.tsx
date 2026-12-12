import { render } from 'preact';
import type { AssetRef, Rect, SpriteSheet } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  canWeigh,
  checkScale,
  drawSecret,
  move,
  parseScale,
  startState,
  weigh,
  type Place,
  type ScaleDef,
  type ScaleState,
  type Secret,
  type Tilt,
} from './model.ts';

/**
 * Mise en page reconstituée (le jeu ne la donne pas) : repères mesurés sur bg/q11_bg,
 * pièces de ani/scale assemblées à l'œil. Voir docs/mechanics/scale.md.
 */
const SCALE = 'ani/scale.png';
const WEIGHTS = 'ani/weights.png';
const DIGITS = 'ani/scale_count.png';
const LABEL = 'ani/q11_answer.png';
const W = 40; // poids : 40×40
const PILLAR = { x: 315, y: 217 }; // colonne 40×82 posée sur le cône (325–346, 285–299)
const BEAM = { x: 175, y: 195 }; // fléau 320×60, pivot au centre de la colonne
const PANS = { left: { x: 83, y: 65 }, right: { x: 367, y: 65 } }; // plateaux 220×140
const PAN_TOP = 67; // dessus du plateau, où reposent les poids
const TILT = { angle: 6, drop: 16 }; // fléau incliné de 6°, plateaux déplacés de 16 px
const BUTTON = { x: 308, y: 322, w: 50, h: 50 }; // bouton orange du socle (311–355, 326–367)
const COUNTER = { x: 372.5, y: 333, w: 14, h: 28 }; // case blanche (369–390, 335–359)
const ANSWER = { x: 576, y: 270, w: 120, h: 193 }; // carte « Réponse »
// Centre de la silhouette grise du fond (617–650, 358–397) : le poids (34×40 utiles,
// décalés de 3 px dans leur case de 40) la recouvre exactement.
const ANSWER_SLOT = { x: 634, y: 378 };
const TABLE = { x: 100, y: 410, w: 470, h: 110, rowY: [415, 465], gap: 50 };
const ZONES: Record<Place, { x: number; y: number; w: number; h: number; label: string }> = {
  left: { x: 83, y: 0, w: 220, h: 210, label: 'Plateau gauche' },
  right: { x: 367, y: 0, w: 220, h: 210, label: 'Plateau droit' },
  answer: { ...ANSWER, label: 'Réponse' },
  table: { x: TABLE.x, y: TABLE.y, w: TABLE.w, h: TABLE.h, label: 'Table' },
};
const CLICK_SLOP = 5;

const TILT_TEXT: Record<Tilt, string> = {
  left: 'La balance penche à gauche.',
  right: 'La balance penche à droite.',
  level: 'La balance est en équilibre.',
};

/** Coin haut gauche de chaque poids selon sa place. */
function layout(def: ScaleDef, state: ScaleState): { x: number; y: number }[] {
  const perRow = Math.ceil(def.count / 2);
  const tableStart = 335 - ((perRow - 1) * TABLE.gap) / 2 - W / 2;
  const rank = new Map<Place, number>();
  return state.places.map((place, i) => {
    const k = rank.get(place) ?? 0;
    rank.set(place, k + 1);
    if (place === 'answer') return { x: ANSWER_SLOT.x - W / 2, y: ANSWER_SLOT.y - W / 2 };
    if (place === 'table') {
      // Chaque poids garde sa case sur la table : on retrouve facilement son numéro.
      const row = i < perRow ? 0 : 1;
      const col = i % perRow;
      return { x: tableStart + col * TABLE.gap, y: TABLE.rowY[row] ?? TABLE.y };
    }
    // Plateau : 6 par rangée, la 2e rangée à demi-hauteur (place limitée en haut de scène).
    // La descente du plateau est appliquée à part (translate), au même rythme que lui.
    const pan = PANS[place];
    const col = k % 6;
    const row = Math.floor(k / 6);
    return { x: pan.x + 8 + col * 34, y: PAN_TOP - W - row * 20 };
  });
}

interface ViewProps {
  def: ScaleDef;
  state: ScaleState;
  selected: number | null;
  drag: { weight: number; x: number; y: number } | null;
  pressed: boolean;
  /** Pesées en équilibre jouées jusqu'ici : chacune relance l'hésitation du fléau. */
  wobble: number;
  /** L'équilibre suit une balance penchée : l'hésitation attend son retour à plat. */
  wobbleAfterTilt: boolean;
  art: {
    scale: { sheet: AssetRef | undefined; sprites: SpriteSheet | undefined };
    weights: { sheet: AssetRef | undefined; sprites: SpriteSheet | undefined };
    digits: { sheet: AssetRef | undefined; sprites: SpriteSheet | undefined };
    label: AssetRef | undefined;
  };
  onWeightDown: (i: number, e: PointerEvent) => void;
  onWeightMove: (e: PointerEvent) => void;
  onWeightUp: () => void;
  onZone: (place: Place) => void;
  onWeigh: () => void;
}

function piece(
  art: { sheet: AssetRef | undefined; sprites: SpriteSheet | undefined },
  name: string,
): { frame: Rect | undefined; style: Record<string, string> } {
  const frame = art.sprites?.frames[art.sprites.animations[name]?.[0] ?? -1];
  const style =
    art.sheet?.width && art.sheet.height && frame
      ? frameStyle(art.sheet.src, { width: art.sheet.width, height: art.sheet.height }, frame)
      : {};
  return { frame, style };
}

function ScaleView(props: ViewProps) {
  const { def, state, selected, drag, pressed, art, wobble } = props;
  const pos = layout(def, state);
  const angle = state.tilt === 'left' ? -TILT.angle : state.tilt === 'right' ? TILT.angle : 0;
  const panDrop = (side: Place) =>
    side === 'left' || side === 'right'
      ? state.tilt === side
        ? TILT.drop
        : state.tilt === 'level'
          ? 0
          : -TILT.drop
      : 0;
  // Décalage en pixels de scène (1 px = 100cqw / 768, voir .scale).
  const shift = (px: number) => `0 calc(${px} * var(--scale-px))`;
  const remaining = def.weighings - state.used;
  const beam = piece(art.scale, 'middle');
  const pillar = piece(art.scale, 'block');
  const plate = piece(art.scale, 'plate');
  const button = piece(art.scale, 'button');
  const digit = piece(art.digits, String(remaining));

  return (
    <div
      class={`scale${wobble > 0 ? ` scale--wobble-${wobble % 2 ? 'a' : 'b'}` : ''}`}
      style={{ '--wobble-delay': props.wobbleAfterTilt ? '0.6s' : '0s' }}
      role="group"
      aria-label="Balance"
    >
      <div
        class="scale__part"
        style={{ ...percentBox(PILLAR.x, PILLAR.y, 40, 82), ...pillar.style }}
      />
      {(['left', 'right'] as const).map((side) => (
        <div
          key={side}
          class={`scale__part scale__pan scale__on-${side}`}
          style={{
            ...percentBox(PANS[side].x, PANS[side].y, 220, 140),
            ...plate.style,
            translate: shift(panDrop(side)),
          }}
        />
      ))}
      <div
        class="scale__part scale__beam"
        style={{
          ...percentBox(BEAM.x, BEAM.y, 320, 60),
          ...beam.style,
          rotate: `${angle}deg`,
        }}
      />
      {art.label?.width && art.label.height && (
        <img
          class="scale__label"
          src={art.label.src}
          alt=""
          style={percentBox(
            ANSWER.x + (ANSWER.w - art.label.width) / 2,
            ANSWER.y + 10,
            art.label.width,
            art.label.height,
          )}
        />
      )}
      <div
        class="scale__part"
        aria-hidden="true"
        style={{ ...percentBox(COUNTER.x, COUNTER.y, COUNTER.w, COUNTER.h), ...digit.style }}
      />
      <button
        type="button"
        class={`scale__weigh${pressed ? ' scale__weigh--pressed' : ''}`}
        aria-label={`Peser (${remaining} pesée${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''})`}
        disabled={!canWeigh(def, state)}
        style={{
          ...percentBox(BUTTON.x, BUTTON.y, BUTTON.w, BUTTON.h),
          ...(pressed ? button.style : {}),
        }}
        onClick={props.onWeigh}
      />
      {(Object.keys(ZONES) as Place[]).map((place) => {
        const z = ZONES[place];
        return (
          <button
            key={place}
            type="button"
            class={`scale__zone${selected !== null ? ' scale__zone--target' : ''}`}
            aria-label={z.label}
            tabIndex={selected === null ? -1 : 0}
            style={percentBox(z.x, z.y, z.w, z.h)}
            onClick={() => props.onZone(place)}
          />
        );
      })}
      {state.places.map((place, i) => {
        const at = drag?.weight === i ? { x: drag.x, y: drag.y } : (pos[i] ?? { x: 0, y: 0 });
        const w = piece(art.weights, String(i + 1));
        return (
          <button
            key={`w${i}`}
            type="button"
            class={`scale__weight${place === 'left' || place === 'right' ? ` scale__on-${place}` : ''}${selected === i ? ' scale__weight--selected' : ''}${drag?.weight === i ? ' scale__weight--drag' : ''}`}
            aria-pressed={selected === i}
            aria-label={`Poids ${i + 1}, ${ZONES[place].label.toLowerCase()}`}
            style={{
              ...percentBox(at.x, at.y, W, W),
              ...w.style,
              translate: drag?.weight === i ? undefined : shift(panDrop(place)),
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              props.onWeightDown(i, e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) props.onWeightMove(e);
            }}
            onPointerUp={props.onWeightUp}
            onPointerCancel={props.onWeightUp}
          />
        );
      })}
    </div>
  );
}

function Panel({ message }: { message: string }) {
  return (
    <div class="mechanic-status">
      <span role="status">{message}</span>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseScale(ctx.puzzle);
    const secret: Secret = drawSecret(def, Math.random);
    const art = {
      scale: { sheet: ctx.asset(SCALE), sprites: ctx.sprite(SCALE) },
      weights: { sheet: ctx.asset(WEIGHTS), sprites: ctx.sprite(WEIGHTS) },
      digits: { sheet: ctx.asset(DIGITS), sprites: ctx.sprite(DIGITS) },
      label: ctx.asset(LABEL),
    };
    let state = startState(def);
    /** État de départ, pour griser Annuler tant que rien n'a bougé. */
    const START = JSON.stringify(state);
    let selected: number | null = null;
    let drag: {
      weight: number;
      x: number;
      y: number;
      dx: number;
      dy: number;
      moved: boolean;
    } | null = null;
    let pressed = false;
    let wobble = 0;
    let wobbleAfterTilt = false;
    let wobbleSound: ReturnType<typeof setTimeout> | undefined;
    let message = 'Posez des poids sur les plateaux, puis pesez.';
    let timer: ReturnType<typeof setTimeout> | undefined;

    const toStage = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };
    const zoneAt = (x: number, y: number): Place | null => {
      for (const place of ['answer', 'left', 'right', 'table'] as const) {
        const z = ZONES[place];
        if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return place;
      }
      return null;
    };
    const place = (weight: number, to: Place) => {
      state = move(state, weight, to);
      selected = null;
      message = '';
      ctx.play('scale.drop');
    };

    const draw = () => {
      ctx.setRetryEnabled(JSON.stringify(state) !== START);
      render(
        <ScaleView
          def={def}
          state={state}
          wobble={wobble}
          wobbleAfterTilt={wobbleAfterTilt}
          selected={selected}
          drag={drag?.moved ? drag : null}
          pressed={pressed}
          art={art}
          onWeightDown={(i, e) => {
            const p = toStage(e);
            const at = layout(def, state)[i] ?? { x: 0, y: 0 };
            drag = { weight: i, x: at.x, y: at.y, dx: p.x - at.x, dy: p.y - at.y, moved: false };
            ctx.play('scale.pick');
          }}
          onWeightMove={(e) => {
            if (!drag) return;
            const p = toStage(e);
            const x = p.x - drag.dx;
            const y = p.y - drag.dy;
            if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < CLICK_SLOP) return;
            drag = { ...drag, x, y, moved: true };
            draw();
          }}
          onWeightUp={() => {
            if (!drag) return;
            const d = drag;
            drag = null;
            if (!d.moved) {
              // Clic : sélection, puis choix d'une zone (clavier, écran tactile). Toucher
              // un poids posé sur un plateau ou sur la carte Réponse y envoie le poids
              // sélectionné : le poids couvre sa zone, qui ne serait plus atteignable.
              const there = state.places[d.weight];
              if (selected !== null && selected !== d.weight && there && there !== 'table') {
                place(selected, there);
              } else {
                selected = selected === d.weight ? null : d.weight;
              }
            } else {
              const to = zoneAt(d.x + W / 2, d.y + W / 2);
              if (to) place(d.weight, to);
            }
            draw();
          }}
          onZone={(to) => {
            if (selected === null) return;
            place(selected, to);
            draw();
          }}
          onWeigh={() => {
            if (!canWeigh(def, state)) return;
            const before = state.tilt;
            state = weigh(def, state, secret);
            // SE_159 : le bruit du fléau qui bouge (qScaleObject::Do et DoFakeBalance), à
            // chaque pesée, comme l'a entendu l'utilisateur (13/12/2026).
            clearTimeout(wobbleSound);
            if (state.tilt === 'level') {
              // Équilibre : le fléau hésite puis se stabilise (oScaleObject::DoFakeBalance),
              // son à la 5e image de l'hésitation.
              wobble += 1;
              wobbleAfterTilt = before !== 'level';
              wobbleSound = setTimeout(() => ctx.play('balance'), (wobbleAfterTilt ? 600 : 0) + 80);
            } else if (state.tilt !== before) ctx.play('balance');
            const left = def.weighings - state.used;
            message = `${TILT_TEXT[state.tilt]} ${left ? `Encore ${left} pesée${left > 1 ? 's' : ''}.` : 'Plus de pesée.'}`;
            pressed = true;
            clearTimeout(timer);
            timer = setTimeout(() => {
              pressed = false;
              draw();
            }, 200);
            draw();
          }}
        />,
        stage,
      );
      render(<Panel message={message} />, panel);
    };
    draw();

    return {
      reset() {
        clearTimeout(wobbleSound);
        wobble = 0;
        // Réessayer garde le même poids différent : sinon, on pourrait tirer au sort.
        state = startState(def);
        selected = null;
        drag = null;
        message = 'Posez des poids sur les plateaux, puis pesez.';
        draw();
      },
      getState: () => state,
      validate: () => checkScale(state, secret),
      solve() {
        state = move(startState(def), secret.odd, 'answer');
        selected = null;
        message = `Poids différent : n° ${secret.odd + 1} (${secret.delta < 0 ? 'plus léger' : 'plus lourd'}).`;
        draw();
      },
      destroy() {
        clearTimeout(wobbleSound);
        clearTimeout(timer);
        render(null, stage);
        render(null, panel);
      },
    };
  },
};
