import type { Step } from './timeline.ts';

/**
 * Mise en scène de la séquence de jugement dans un canvas : calendrier des étapes,
 * découpage en plans, cadrage de l'image et mouvement de caméra. Fonctions pures, sans
 * DOM : le lecteur (player.tsx) les appelle à chaque image.
 */

export interface Timed {
  /** Début et fin de l'étape (ms depuis la première image). */
  start: number;
  end: number;
  /** Plan auquel appartient l'étape : il commence à une sortie du noir (ou un noir). */
  shotStart: number;
  shotEnd: number;
  /** Dernier plan avant la carte (la pose finale). */
  lastShot: boolean;
}

/** Une étape ouvre un nouveau plan si elle sort du noir, est noire, ou est la carte. */
const opensShot = (s: Step) => s.fadeIn !== undefined || !s.frame || Boolean(s.card);

export function schedule(steps: readonly Step[]): Timed[] {
  const starts: number[] = [];
  let t = 0;
  for (const s of steps) {
    starts.push(t);
    t += s.ms;
  }
  const out: Timed[] = [];
  let shotStart = 0;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i] as Step;
    const start = starts[i] ?? 0;
    if (i === 0 || opensShot(s)) shotStart = start;
    let j = i + 1;
    while (j < steps.length && !opensShot(steps[j] as Step)) j++;
    const shotEnd = j < steps.length ? (starts[j] ?? t) : t;
    out.push({ start, end: start + s.ms, shotStart, shotEnd, lastShot: false });
  }
  // Pose finale : le dernier plan avec une image avant la carte.
  const lastImage = steps.findLastIndex((s) => s.frame && !s.card);
  const last = out[lastImage];
  if (last) for (const x of out) if (x.shotStart === last.shotStart) x.lastShot = true;
  return out;
}

/** Index de l'étape affichée au temps `t` (la dernière commencée). */
export function stepAt(timed: readonly Timed[], t: number): number {
  let i = 0;
  while (i + 1 < timed.length && (timed[i + 1] as Timed).start <= t) i++;
  return i;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Image contenue dans la zone (0, top)–(width, height), centrée en largeur et posée en
 * bas : le bas des images (manteau coupé) sort de l'écran, le vide reste au-dessus.
 */
export function fitFrame(width: number, height: number, imgW: number, imgH: number, top = 0): Box {
  const areaH = Math.max(1, height - top);
  const k = Math.min(width / imgW, areaH / imgH);
  const w = imgW * k;
  const h = imgH * k;
  return { x: (width - w) / 2, y: top + (areaH - h), w, h };
}

/** Agrandit la boîte autour d'un point d'ancrage (fractions de la boîte : visage en haut). */
export function zoomed(b: Box, z: number, ax = 0.5, ay = 0.38): Box {
  const w = b.w * z;
  const h = b.h * z;
  return { x: b.x + (b.w - w) * ax, y: b.y + (b.h - h) * ay, w, h };
}

/** Caméra : léger travelling avant sur chaque plan, un peu plus sur la pose finale. */
export const CAMERA = { push: 0.035, finalPush: 0.06 };

export function cameraZoom(t: number, shot: Timed): number {
  const span = Math.max(1, shot.shotEnd - shot.shotStart);
  const k = Math.min(1, Math.max(0, (t - shot.shotStart) / span));
  const ease = 1 - (1 - k) ** 2;
  return 1 + (shot.lastShot ? CAMERA.finalPush : CAMERA.push) * ease;
}

/** Écran en largeur : la scène est encadrée de rideaux (le format en hauteur est voulu). */
export const isLandscape = (width: number, height: number) => width > height * 1.1;
