import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * Match : déplacer un nombre limité d'allumettes pour obtenir une figure.
 * Voir docs/mechanics/match.md.
 */
export const OP = {
  start: 42, // [x, y, angle] : allumette au départ (centre, degrés)
  target: 43, // [x, y, angle, tolérance px, tolérance degrés] : pose attendue
  moves: 39, // [n] : allumettes à déplacer
} as const;

export interface Pose {
  x: number;
  y: number;
  angle: number;
}

export interface Target extends Pose {
  tolPos: number;
  tolAngle: number;
}

export interface MatchDef {
  start: Pose[];
  targets: Target[];
  moves: number;
}

/** Pas de rotation : tous les angles attendus sont des multiples de 15°. */
export const ROTATE_STEP = 15;
/** Aimantation au dépôt vers la pose de départ seulement (remettre une allumette). */
export const SNAP_POS = 25;
export const SNAP_ANGLE = 20;
/**
 * Tolérance de position minimale à la vérification. Les poses du jeu vont jusqu'à
 * 2,5 px (114), jouable seulement avec un aimant vers la solution, qui la trahissait.
 * Les allumettes font ~100 px et sont espacées d'autant : 15 px n'acceptent pas
 * de mauvaise figure. Les angles restent stricts (rotation par pas de 15°).
 */
export const MIN_TOL_POS = 15;

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseMatch(puzzle: Puzzle): MatchDef {
  return {
    start: paramsOf(puzzle, OP.start).map((a) => ({
      x: num(a[0]),
      y: stageY(num(a[1])),
      angle: num(a[2]),
    })),
    targets: paramsOf(puzzle, OP.target).map((a) => ({
      x: num(a[0]),
      y: stageY(num(a[1])),
      angle: num(a[2]),
      tolPos: num(a[3]),
      tolAngle: num(a[4]),
    })),
    moves: num(paramsOf(puzzle, OP.moves)[0]?.[0]),
  };
}

/** Écart d'angle entre deux allumettes, sans tenir compte du sens (0..90°). */
export function angleGap(a: number, b: number): number {
  const d = (((a - b) % 180) + 180) % 180;
  return Math.min(d, 180 - d);
}

export function samePose(a: Pose, b: Pose): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < 0.5 && angleGap(a.angle, b.angle) < 0.5;
}

function fits(p: Pose, t: Target): boolean {
  return (
    Math.hypot(p.x - t.x, p.y - t.y) <= Math.max(t.tolPos, MIN_TOL_POS) &&
    angleGap(p.angle, t.angle) <= t.tolAngle
  );
}

/** Allumettes déplacées par rapport au départ. */
export function movedCount(def: MatchDef, poses: readonly Pose[]): number {
  return poses.filter((p, i) => {
    const s = def.start[i];
    return !s || !samePose(p, s);
  }).length;
}

/** Couplage : chaque pose attendue reçoit une allumette distincte qui y tient. */
function covers(def: MatchDef, poses: readonly Pose[]): boolean {
  const owner = new Array<number>(def.targets.length).fill(-1);
  const tryMatch = (i: number, seen: boolean[]): boolean => {
    const pose = poses[i];
    if (!pose) return false;
    for (let t = 0; t < def.targets.length; t++) {
      const target = def.targets[t];
      if (seen[t] || !target || !fits(pose, target)) continue;
      seen[t] = true;
      const prev = owner[t] ?? -1;
      if (prev < 0 || tryMatch(prev, seen)) {
        owner[t] = i;
        return true;
      }
    }
    return false;
  };
  let matched = 0;
  for (let i = 0; i < poses.length; i++) {
    if (tryMatch(i, new Array<boolean>(def.targets.length).fill(false))) matched++;
  }
  return matched === def.targets.length;
}

/** null tant qu'aucune allumette n'a bougé. */
export function checkMatch(def: MatchDef, poses: readonly Pose[]): boolean | null {
  const moved = movedCount(def, poses);
  if (moved === 0) return null;
  if (moved > def.moves) return false;
  return covers(def, poses);
}

/**
 * Pose au dépôt : près de sa pose de départ, l'allumette s'y remet (annuler un coup) ;
 * ailleurs elle reste où on la lâche. Pas d'aimant vers la solution : il la révélait.
 */
export function snap(def: MatchDef, _poses: readonly Pose[], i: number, p: Pose): Pose {
  const start = def.start[i];
  const near =
    start &&
    Math.hypot(p.x - start.x, p.y - start.y) <= SNAP_POS &&
    angleGap(p.angle, start.angle) <= SNAP_ANGLE;
  return near ? { ...start } : p;
}

/**
 * Bonne réponse (mode débug) : les allumettes déjà en place restent, les autres vont
 * sur les poses attendues restées libres.
 */
export function solveMatch(def: MatchDef): Pose[] {
  const poses = def.start.map((p) => ({ ...p }));
  const fitsStart = (t: Target) => def.start.some((s) => fits(s, t));
  const missing = def.targets.filter((t) => !fitsStart(t));
  const useless = poses
    .map((_, i) => i)
    .filter((i) => {
      const p = poses[i];
      return p && !def.targets.some((t) => fits(p, t));
    });
  missing.forEach((t, k) => {
    const i = useless[k];
    if (i !== undefined) poses[i] = { x: t.x, y: t.y, angle: t.angle };
  });
  return poses;
}

/**
 * Allumette la plus proche d'un point (distance au segment de demi-longueur `half`
 * centré sur la pose). Sert au doigt, où les zones de prise élargies se chevauchent.
 */
export function nearestMatch(
  poses: readonly Pose[],
  p: { x: number; y: number },
  half: number,
): number {
  let best = -1;
  let bestD = Infinity;
  poses.forEach((pose, i) => {
    const a = (pose.angle * Math.PI) / 180;
    const dx = p.x - pose.x;
    const dy = p.y - pose.y;
    const along = Math.max(-half, Math.min(half, dx * Math.cos(a) + dy * Math.sin(a)));
    const d = Math.hypot(dx - along * Math.cos(a), dy - along * Math.sin(a));
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
