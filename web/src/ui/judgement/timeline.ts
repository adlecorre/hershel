/**
 * Chronologie de la séquence de jugement (hypothèse, voir docs/judgement.md).
 *
 * Les images du jeu se lisent ainsi : chaque plan (personnage petit, moyen, grand)
 * fait 3 images, floue → intermédiaire → nette, comme un zoom brusque ; la pose finale
 * en fait 4 ; la dernière image est la carte CORRECT / INCORRECT. Aucun fichier du jeu
 * ne donne les durées : elles sont choisies à l'œil et réglables.
 */
export interface Step {
  /** Nom logique de l'image. */
  frame: string;
  /** Durée d'affichage (ms) ; la carte reste affichée. */
  ms: number;
  card?: boolean;
}

export const TIMING = {
  blur: 60,
  between: 60,
  hold: 420,
  finalHold: 900,
} as const;

const FINAL_POSE = 4;
const SHOT = 3;

export function timeline(frames: readonly string[], speed = 1): Step[] {
  if (frames.length === 0) return [];
  const card = frames.at(-1) as string;
  const body = frames.slice(0, -1);
  const pose = body.slice(Math.max(0, body.length - FINAL_POSE));
  const shots = body.slice(0, body.length - pose.length);
  const t = (ms: number) => Math.round(ms / speed);

  const steps: Step[] = [];
  shots.forEach((frame, i) => {
    const k = i % SHOT;
    steps.push({ frame, ms: t(k === 0 ? TIMING.blur : k === 1 ? TIMING.between : TIMING.hold) });
  });
  pose.forEach((frame, i) => {
    steps.push({ frame, ms: t(i === pose.length - 1 ? TIMING.finalHold : TIMING.blur) });
  });
  steps.push({ frame: card, ms: 0, card: true });
  return steps;
}

/** Durée jusqu'à l'apparition de la carte. */
export const duration = (steps: readonly Step[]) => steps.reduce((sum, s) => sum + s.ms, 0);
