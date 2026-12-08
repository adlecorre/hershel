import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * Trace : entourer à main levée une forme cachée dans le dessin.
 * Voir docs/mechanics/trace.md.
 */
export const OP = {
  center: 63, // [x, y] : centre de la forme
  inside: 64, // [x, y] : point qui doit être entouré
  outside: 65, // [x, y] : point qui doit rester dehors
  color: 66, // [r, g, b] : couleur du trait
} as const;

export interface Point {
  x: number;
  y: number;
}

export interface TraceDef {
  center: Point | undefined;
  inside: Point[];
  outside: Point[];
  color: string;
}

/** Un contour plus court ne compte pas (simple clic, trait accidentel). */
export const MIN_POINTS = 8;

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const point = (a: readonly unknown[]): Point => ({ x: num(a[0]), y: stageY(num(a[1])) });

export function parseTrace(puzzle: Puzzle): TraceDef {
  const c = paramsOf(puzzle, OP.center)[0];
  const rgb = paramsOf(puzzle, OP.color)[0];
  return {
    center: c ? point(c) : undefined,
    inside: paramsOf(puzzle, OP.inside).map(point),
    outside: paramsOf(puzzle, OP.outside).map(point),
    color: rgb ? `rgb(${num(rgb[0])}, ${num(rgb[1])}, ${num(rgb[2])})` : 'red',
  };
}

/** Point dans le polygone fermé (règle pair-impair, rayon horizontal). */
export function contains(polygon: readonly Point[], p: Point): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (!a || !b) continue;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/** Le contour est refermé d'office (dernier point relié au premier). */
export function checkTrace(def: TraceDef, loop: readonly Point[]): boolean | null {
  if (loop.length < MIN_POINTS) return null;
  const must = def.center ? [def.center, ...def.inside] : def.inside;
  return must.every((p) => contains(loop, p)) && !def.outside.some((p) => contains(loop, p));
}

/**
 * Mode débug : polygone des points à entourer, dans l'ordre angulaire autour du centre,
 * élargi de 25 % pour les avoir strictement dedans, et suréchantillonné.
 */
export function solveTrace(def: TraceDef): Point[] {
  const c = def.center ?? def.inside[0] ?? { x: 0, y: 0 };
  const ring = [...def.inside]
    .sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x))
    .map((p) => ({ x: c.x + (p.x - c.x) * 1.25, y: c.y + (p.y - c.y) * 1.25 }));
  const out: Point[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] ?? a;
    for (let k = 0; k < 4; k++) {
      out.push({ x: a.x + ((b.x - a.x) * k) / 4, y: a.y + ((b.y - a.y) * k) / 4 });
    }
  });
  return out;
}
