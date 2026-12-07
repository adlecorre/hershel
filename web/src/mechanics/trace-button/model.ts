import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * Trace Button (« Entourer la réponse ») : le joueur entoure un élément du fond.
 * - 212 [x, y, rayon, "true"/"false"] : cible ; une seule est juste ;
 * - 66 [r, g, b] : couleur du trait.
 * Voir docs/mechanics/trace-button.md.
 */
export const OP_TARGET = 212;
export const OP_COLOR = 66;

export interface Target {
  index: number;
  /** Centre dans l'image 768×568. */
  x: number;
  y: number;
  r: number;
  correct: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export interface TraceDef {
  targets: Target[];
  color: string;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseTrace(puzzle: Puzzle): TraceDef {
  const targets = paramsOf(puzzle, OP_TARGET).map((args, index) => ({
    index,
    x: num(args[0]),
    y: stageY(num(args[1])),
    r: num(args[2]),
    correct: args[3] === 'true',
  }));
  const [rgb] = paramsOf(puzzle, OP_COLOR);
  const color = rgb ? `rgb(${num(rgb[0])} ${num(rgb[1])} ${num(rgb[2])})` : 'rgb(255 0 0)';
  return { targets, color };
}

/** Un tracé plus petit que ceci (en px de scène) est un simple clic, pas un entourage. */
const MIN_EXTENT = 12;

function bounds(points: readonly Point[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
}

/** Le point est-il à l'intérieur du tracé, refermé entre son dernier et son premier point ? */
export function insideStroke(points: readonly Point[], p: Point): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    if (!a || !b) continue;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Cible désignée par un tracé (règle du portage, hypothèse sur celle du jeu) :
 * 1. les cibles dont le centre est à l'intérieur du tracé ;
 * 2. à défaut, celles dont le cercle contient le centre du tracé ;
 * s'il y en a plusieurs, la plus proche du centre du tracé. null si aucune.
 */
export function pickTarget(targets: readonly Target[], points: readonly Point[]): Target | null {
  if (points.length < 3) return null;
  const box = bounds(points);
  if (Math.max(box.w, box.h) < MIN_EXTENT) return null;
  const distance = (t: Target) => Math.hypot(t.x - box.cx, t.y - box.cy);
  let candidates = targets.filter((t) => insideStroke(points, t));
  if (candidates.length === 0) candidates = targets.filter((t) => distance(t) <= t.r);
  candidates.sort((a, b) => distance(a) - distance(b));
  return candidates[0] ?? null;
}

/** null si rien n'est entouré. */
export function checkTrace(def: TraceDef, points: readonly Point[]): boolean | null {
  const target = pickTarget(def.targets, points);
  return target ? target.correct : null;
}

/** Cercle tracé autour de la bonne cible (mode débug). */
export function solveTrace(def: TraceDef): Point[] {
  const target = def.targets.find((t) => t.correct);
  if (!target) return [];
  const r = target.r + 12;
  return Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return { x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r };
  });
}
