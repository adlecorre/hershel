import { paramsOf, type Puzzle } from '../../core/data.ts';
import { spriteImage, stageY } from '../stage.ts';

/**
 * Place Target : toucher l'endroit exact du dessin (ex. l'œil du monstre, 27).
 * Opcode 94 [x, y, sprite.spr, rayon, son]. Voir docs/mechanics/place-target.md.
 */
export const OP_TARGET = 94;

export interface Point {
  x: number;
  y: number;
}

export interface TargetDef {
  target: Point;
  radius: number;
  /** Image posée là où l'on touche (l'épée de la 27). */
  sprite: string | undefined;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseTarget(puzzle: Puzzle): TargetDef {
  const a = paramsOf(puzzle, OP_TARGET)[0] ?? [];
  return {
    target: { x: num(a[0]), y: stageY(num(a[1])) },
    radius: num(a[3]) || 20,
    sprite: spriteImage(a[2]),
  };
}

/** Rien touché : pas encore de réponse. */
export function checkTarget(def: TargetDef, point: Point | null): boolean | null {
  if (!point) return null;
  return Math.hypot(point.x - def.target.x, point.y - def.target.y) <= def.radius;
}

export function solveTarget(def: TargetDef): Point {
  return { ...def.target };
}
