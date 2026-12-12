import { render } from 'preact';
import type { AssetRef } from '../../core/data.ts';
import { percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  checkSwitches,
  parseSwitches,
  solveSwitches,
  toggle,
  type Switch,
  type Toggled,
} from './model.ts';

const FALLBACK_SIZE = 40;

interface ViewProps {
  switches: Switch[];
  state: Toggled;
  asset: (logical: string) => AssetRef | undefined;
  onToggle: (index: number) => void;
}

function OnOffView({ switches, state, asset, onToggle }: ViewProps) {
  return (
    <div class="on-off" role="group" aria-label="Éléments à activer">
      {switches.map((s, rank) => {
        const image = s.sprite ? asset(s.sprite) : undefined;
        const on = state.has(s.index);
        return (
          <button
            key={s.index}
            type="button"
            class={`on-off__switch${on ? ' on-off__switch--on' : ''}`}
            aria-pressed={on}
            aria-label={`Élément ${rank + 1}`}
            style={{
              ...percentBox(
                s.x,
                s.y,
                image?.width ?? FALLBACK_SIZE,
                image?.height ?? FALLBACK_SIZE,
              ),
              // Le sprite est l'état « activé » : il recouvre l'élément dessiné sur le fond.
              ...(on && image ? { backgroundImage: `url("${image.src}")` } : {}),
            }}
            onClick={() => onToggle(s.index)}
          />
        );
      })}
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage }, ctx): MechanicInstance {
    const switches = parseSwitches(ctx.puzzle);
    let state: Toggled = new Set();
    // Préchargement : l'image « activé » s'affiche sans délai au premier toucher.
    for (const s of switches) {
      const src = s.sprite ? ctx.asset(s.sprite)?.src : undefined;
      if (src) new Image().src = src;
    }

    const draw = () => {
      ctx.setRetryEnabled(state.size > 0);
      render(
        <OnOffView
          switches={switches}
          state={state}
          asset={ctx.asset}
          onToggle={(index) => {
            state = toggle(state, index);
            // qOnOffObject : SE_206 en allumant, SE_205 en éteignant ; l'énigme 26 a ses
            // propres sons (SE_226, SE_225).
            const alt = ctx.puzzle.id === 26 ? '.alt' : '';
            ctx.play(`switch${alt}.${state.has(index) ? 'on' : 'off'}`);
            draw();
          }}
        />,
        stage,
      );
    };
    draw();

    return {
      reset() {
        state = new Set();
        draw();
      },
      getState: () => state,
      validate: () => checkSwitches(switches, state),
      solve() {
        state = solveSwitches(switches);
        draw();
      },
      destroy() {
        render(null, stage);
      },
    };
  },
};
