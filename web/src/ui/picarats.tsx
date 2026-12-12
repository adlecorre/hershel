import { useEffect, useState } from 'preact/hooks';

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Nombre qui passe de `from` à `to` (ralenti à l'arrivée), une fois `start` vrai, après
 * `delay` ms. Une image par frame le temps du compte, puis plus rien : pas de rendu
 * continu. Animations réduites : la valeur d'arrivée tout de suite.
 */
export function useCount(from: number, to: number, start: boolean, delay: number, ms: number) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    if (!start) {
      setValue(from);
      return;
    }
    if (reducedMotion() || from === to) {
      setValue(to);
      return;
    }
    const t0 = performance.now() + delay;
    let frame = 0;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      setValue(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to, start, delay, ms]);
  return value;
}

/**
 * « +XX » attend que la feuille de fin soit arrivée (end-in : 0,85 s + 0,7 s), se montre,
 * puis glisse dans le total (mêmes durées en CSS).
 */
export const GAIN_START_MS = 1400;
export const GAIN_MERGE_MS = GAIN_START_MS + 800;
export const GAIN_COUNT_MS = 700;

interface GainProps {
  /** Total avant cette réussite. */
  before: number;
  gain: number;
  /** L'écran de fin est en place : l'animation peut partir. */
  start: boolean;
}

/**
 * Picarats gagnés, sur l'écran de réussite : le total d'avant, « +XX » qui vient s'y
 * fondre, et le total qui monte jusqu'au nouveau (demandé le 13/12/2026).
 */
export function PicaratGain({ before, gain, start }: GainProps) {
  const total = useCount(before, before + gain, start, GAIN_MERGE_MS, GAIN_COUNT_MS);
  return (
    <p
      role="img"
      class={`picarat-gain${start ? ' picarat-gain--run' : ''}`}
      aria-label={`+${gain} picarats : ${before + gain} au total`}
    >
      <span class="picarat-gain__total" aria-hidden="true">
        {total}
        <span class="picarat-gain__delta">+{gain}</span>
      </span>
      <span class="picarat-gain__unit" aria-hidden="true">
        picarats
      </span>
    </p>
  );
}
