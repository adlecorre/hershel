import { render } from 'preact';
import type { Mechanic, MechanicInstance } from '../types.ts';
import { checkAnswers, parseDrawInput, solveDrawInput, type DrawInputDef } from './model.ts';

interface ViewProps {
  def: DrawInputDef;
  values: string[];
  onChange: (index: number, value: string) => void;
  onSubmit: () => void;
}

function DrawInputView({ def, values, onChange, onSubmit }: ViewProps) {
  const digits = def.mode === 'digits';
  return (
    <form
      class="draw-input"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label class="draw-input__label" for="draw-input-0">
        Votre réponse
      </label>
      <div class="draw-input__fields">
        {def.fields.map((field, i) => (
          <input
            key={field.index}
            id={`draw-input-${i}`}
            class="draw-input__field"
            style={{ width: `${Math.max(field.length, 2) + 1.5}ch` }}
            value={values[i] ?? ''}
            maxLength={field.length}
            inputMode={digits ? 'numeric' : 'text'}
            pattern={digits ? '[0-9]*' : undefined}
            autoComplete="off"
            autoCapitalize="off"
            spellcheck={false}
            aria-label={def.fields.length > 1 ? `Réponse ${i + 1}` : 'Réponse'}
            autoFocus={i === 0}
            onInput={(e) => onChange(i, e.currentTarget.value)}
          />
        ))}
      </div>
    </form>
  );
}

export const mechanic: Mechanic = {
  // La réponse se corrige au clavier : pas de bouton « Annuler ».
  resettable: false,
  mount({ panel }, ctx): MechanicInstance {
    const def = parseDrawInput(ctx.puzzle);
    let values = def.fields.map(() => '');

    const draw = () =>
      render(
        <DrawInputView
          def={def}
          values={values}
          onChange={(i, v) => {
            values = values.map((old, j) => (j === i ? v : old));
            draw();
          }}
          onSubmit={ctx.submit}
        />,
        panel,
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
        render(null, panel);
      },
    };
  },
};
