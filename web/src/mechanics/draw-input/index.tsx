import { render } from 'preact';
import { frameStyle } from '../../core/sprite.ts';
import { percentBox } from '../stage.ts';
import type { MechanicContext, Mechanic, MechanicInstance } from '../types.ts';
import {
  checkAnswers,
  frameBox,
  frameVariant,
  parseDrawInput,
  SLOT,
  solveDrawInput,
  type DrawInputDef,
} from './model.ts';

/** Cadre de réponse du jeu (orange, cases soulignées, plume). */
const FRAME = 'ani/nazo_input_frame.png';

interface ViewProps {
  def: DrawInputDef;
  values: string[];
  frame: (variant: number) => Record<string, string> | undefined;
  onChange: (index: number, value: string) => void;
  onSubmit: () => void;
}

/**
 * Le cadre de réponse du jeu posé sur le plateau, à la place prévue par le jeu. Chaque
 * caractère est centré dans sa case ; un champ invisible par-dessus reçoit la frappe
 * (clavier, ou clavier virtuel au toucher).
 */
function DrawInputView({ def, values, frame, onChange, onSubmit }: ViewProps) {
  const digits = def.mode === 'digits';
  return (
    <form
      class="draw-input"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {def.fields.map((field, i) => {
        const box = frameBox(field);
        const variant = frameVariant(field.length);
        const value = values[i] ?? '';
        const art = frame(variant);
        // Zone blanche du cadre, en pourcentages du cadre.
        const area = {
          left: `${(SLOT.left / box.width) * 100}%`,
          width: `${((variant * SLOT.width) / box.width) * 100}%`,
          top: `${(SLOT.top / box.height) * 100}%`,
          height: `${((SLOT.bottom - SLOT.top) / box.height) * 100}%`,
        };
        return (
          <div
            key={field.index}
            class={`draw-input__frame${art ? '' : ' draw-input__frame--plain'}`}
            style={{ ...percentBox(box.x, box.y, box.width, box.height), ...art }}
          >
            <div class="draw-input__slots" style={area} aria-hidden="true">
              {Array.from({ length: variant }, (_, k) => (
                <span key={k} class="draw-input__slot">
                  {value[k] ?? ''}
                </span>
              ))}
            </div>
            <input
              class="draw-input__field"
              style={area}
              value={value}
              maxLength={field.length}
              inputMode={digits ? 'numeric' : 'text'}
              pattern={digits ? '[0-9]*' : undefined}
              autoComplete="off"
              autoCapitalize="off"
              spellcheck={false}
              aria-label={def.fields.length > 1 ? `Réponse ${i + 1}` : 'Réponse'}
              onInput={(e) => onChange(i, e.currentTarget.value)}
            />
          </div>
        );
      })}
    </form>
  );
}

/** Style d'une variante du cadre (animation « 1 », « 2 »… de la planche du jeu). */
function frameArt(ctx: MechanicContext) {
  const ref = ctx.asset(FRAME);
  const sheet = ctx.sprite(FRAME);
  return (variant: number) => {
    const f = sheet?.frames[sheet.animations[String(variant)]?.[0] ?? -1];
    if (!ref?.width || !ref.height || !f) return undefined;
    return frameStyle(ref.src, { width: ref.width, height: ref.height }, f);
  };
}

export const mechanic: Mechanic = {
  // La réponse se corrige au clavier : pas de bouton « Annuler ».
  resettable: false,
  mount({ stage }, ctx): MechanicInstance {
    const def = parseDrawInput(ctx.puzzle);
    const frame = frameArt(ctx);
    let values = def.fields.map(() => '');
    // Taper sans avoir cliqué le cadre : la frappe va au premier champ.
    const onKey = (e: KeyboardEvent) => {
      const free = document.activeElement === document.body || document.activeElement === null;
      if (!free || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      const first = stage.querySelector<HTMLInputElement>('.draw-input__field');
      if (first && !first.closest('[inert]')) first.focus();
    };
    addEventListener('keydown', onKey);

    const draw = () =>
      render(
        <DrawInputView
          def={def}
          values={values}
          frame={frame}
          onChange={(i, v) => {
            values = values.map((old, j) => (j === i ? v : old));
            draw();
          }}
          onSubmit={ctx.submit}
        />,
        stage,
      );
    draw();

    return {
      reset() {
        values = def.fields.map(() => '');
        draw();
      },
      getState: () => [...values],
      validate: () => checkAnswers(def, values),
      solve() {
        values = solveDrawInput(def);
        draw();
      },
      destroy() {
        removeEventListener('keydown', onKey);
        render(null, stage);
      },
    };
  },
};
