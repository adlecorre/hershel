import { reflow } from '../core/rich-text.tsx';

/**
 * Écriture de l'énoncé : le jeu ajoute 2 caractères par image (qBaseObject::DoWaitTouch,
 * DrawTextSub(n, n + 2)). Hypothèse : 60 images par seconde, soit 120 caractères/s.
 */
export const CHAR_MS = 1000 / 120;
/** Son de l'écriture : rejoué au plus une fois par durée du son (SE_041, 80 ms). */
export const TYPE_SOUND_MS = 80;
/** « @w » du jeu : une pause dans l'écriture. */
export const PAUSE_MS = 350;

/**
 * Instant d'apparition de chaque caractère visible, dans l'ordre (codes #r, #x, @w
 * retirés, comme dans le rendu de `RichText`) : la liste est croissante.
 */
export function revealTimes(source: string, charMs = CHAR_MS, pauseMs = PAUSE_MS): number[] {
  const text = reflow(source);
  const times: number[] = [];
  let t = 0;
  for (let i = 0; i < text.length; i++) {
    const pair = text.slice(i, i + 2);
    if (pair === '#r' || pair === '#x') {
      i++;
    } else if (pair === '@w') {
      t += pauseMs;
      i++;
    } else {
      t += charMs;
      times.push(t);
    }
  }
  return times;
}

/** Nombre de caractères écrits à l'instant `t` (recherche dichotomique). */
export function shownAt(times: readonly number[], t: number): number {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((times[mid] ?? Infinity) <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
