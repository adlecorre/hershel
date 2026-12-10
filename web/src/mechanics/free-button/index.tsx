import { render } from 'preact';
import type { AssetRef } from '../../core/data.ts';
import { percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import { checkChoice, parseChoices, solveChoice, type Choice } from './model.ts';

interface ViewProps {
  choices: Choice[];
  selected: number | null;
  asset: (logical: string) => AssetRef | undefined;
  onSelect: (index: number) => void;
}

const FALLBACK_SIZE = 60;
const OUTLINE = 'free-button-outline';

/**
 * Contour serré autour de la silhouette du sprite : la silhouette (tout pixel non
 * transparent) épaissie de 2,5 px, moins la silhouette elle-même, teinte de l'accent.
 * L'ancien anneau, une silhouette agrandie dans un masque CSS, passait à 5 px du bord et
 * débordait sur les boutons rectangulaires (énigme 123).
 */
function OutlineFilter() {
  return (
    <svg class="free-button__defs" width="0" height="0" aria-hidden="true">
      <filter id={OUTLINE} x="-25%" y="-25%" width="150%" height="150%">
        <feComponentTransfer in="SourceAlpha" result="body">
          <feFuncA type="discrete" tableValues="0 1 1 1 1 1 1 1" />
        </feComponentTransfer>
        <feMorphology in="body" operator="dilate" radius="2.5" result="grown" />
        <feComposite in="grown" in2="body" operator="out" result="ring" />
        <feFlood class="free-button__flood" result="color" />
        <feComposite in="color" in2="ring" operator="in" />
      </filter>
    </svg>
  );
}

function FreeButtonView({ choices, selected, asset, onSelect }: ViewProps) {
  return (
    <div class="free-button" role="radiogroup" aria-label="Choix de réponse">
      <OutlineFilter />
      {choices.map((choice, rank) => {
        const image = choice.sprite ? asset(choice.sprite) : undefined;
        const w = image?.width ?? FALLBACK_SIZE;
        const h = image?.height ?? FALLBACK_SIZE;
        const isSelected = selected === choice.index;
        return (
          <button
            key={choice.index}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`Choix ${rank + 1}`}
            class={`free-button__choice${isSelected ? ' free-button__choice--selected' : ''}`}
            style={percentBox(choice.x, choice.y, w, h)}
            onClick={() => onSelect(choice.index)}
          >
            {image && (
              <span class="free-button__halo" aria-hidden="true">
                <img
                  class="free-button__ring"
                  src={image.src}
                  alt=""
                  draggable={false}
                  style={{ filter: `url(#${OUTLINE})` }}
                />
              </span>
            )}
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
      solve() {
        selected = solveChoice(choices);
        draw();
      },
      destroy() {
        render(null, stage);
      },
    };
  },
};
