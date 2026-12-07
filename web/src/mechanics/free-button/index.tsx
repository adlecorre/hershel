import { render } from 'preact';
import type { AssetRef } from '../../core/data.ts';
import { percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import { checkChoice, parseChoices, type Choice } from './model.ts';

interface ViewProps {
  choices: Choice[];
  selected: number | null;
  asset: (logical: string) => AssetRef | undefined;
  onSelect: (index: number) => void;
}

const FALLBACK_SIZE = 60;

function FreeButtonView({ choices, selected, asset, onSelect }: ViewProps) {
  return (
    <div class="free-button" role="radiogroup" aria-label="Choix de réponse">
      {choices.map((choice, rank) => {
        const image = choice.sprite ? asset(choice.sprite) : undefined;
        const w = image?.width ?? FALLBACK_SIZE;
        const h = image?.height ?? FALLBACK_SIZE;
        const isSelected = selected === choice.index;
        const round = Math.abs(w - h) <= 4; // boutons ronds, sinon rectangulaires
        return (
          <button
            key={choice.index}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`Choix ${rank + 1}`}
            class={[
              'free-button__choice',
              round && 'free-button__choice--round',
              isSelected && 'free-button__choice--selected',
            ]
              .filter(Boolean)
              .join(' ')}
            style={percentBox(choice.x, choice.y, w, h)}
            onClick={() => onSelect(choice.index)}
          >
            {image && <img class="free-button__pressed" src={image.src} alt="" draggable={false} />}
          </button>
        );
      })}
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage }, ctx): MechanicInstance {
    const choices = parseChoices(ctx.puzzle);
    let selected: number | null = null;

    const draw = () =>
      render(
        <FreeButtonView
          choices={choices}
          selected={selected}
          asset={ctx.asset}
          onSelect={(index) => {
            selected = index;
            draw();
          }}
        />,
        stage,
      );
    draw();

    return {
      reset() {
        selected = null;
        draw();
      },
      getState: () => selected,
      validate: () => checkChoice(choices, selected),
      destroy() {
        render(null, stage);
      },
    };
  },
};
