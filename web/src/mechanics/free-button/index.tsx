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
 * Contour autour de la silhouette du sprite (tout pixel non transparent) : un trait doré
 * de 4 px, bordé d'un liseré sombre de 2 px qui le détache de tous les fonds, lissé d'un
 * léger flou (l'épaississement seul fait des marches). Un contour par silhouette plutôt
 * qu'un rectangle : les choix ont toutes les formes (énigme 123 : boutons collés).
 */
function OutlineFilter() {
  return (
    <svg class="free-button__defs" width="0" height="0" aria-hidden="true">
      <filter id={OUTLINE} x="-25%" y="-25%" width="150%" height="150%">
        <feComponentTransfer in="SourceAlpha" result="body">
          <feFuncA type="discrete" tableValues="0 1 1 1 1 1 1 1" />
        </feComponentTransfer>
        <feMorphology in="body" operator="dilate" radius="4" result="gold" />
        <feMorphology in="body" operator="dilate" radius="6" result="edge" />
        <feFlood class="free-button__flood" result="goldColor" />
        <feComposite in="goldColor" in2="gold" operator="in" result="goldFill" />
        <feFlood class="free-button__edge" result="edgeColor" />
        <feComposite in="edgeColor" in2="edge" operator="in" result="edgeFill" />
        <feMerge result="both">
          <feMergeNode in="edgeFill" />
          <feMergeNode in="goldFill" />
        </feMerge>
        <feComposite in="both" in2="body" operator="out" result="ring" />
        <feGaussianBlur in="ring" stdDeviation="0.6" />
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
  // Une nouvelle réponse remplace la précédente : pas de bouton « Annuler ».
  resettable: false,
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
