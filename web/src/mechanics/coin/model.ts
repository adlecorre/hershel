import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * Coin : déplacer un nombre limité de pièces pour obtenir une figure.
 * Voir docs/mechanics/coin.md.
 */
export const OP = {
  start: 37, // [x, y] : pièce au départ (coin haut gauche, hypothèse)
  target: 38, // [x, y] : place d'une pièce dans la figure attendue
  moves: 39, // [n] : pièces à déplacer
} as const;

export interface Point {
  x: number;
  y: number;
}

export interface CoinDef {
  start: Point[];
  targets: Point[];
  moves: number;
}

export type Positions = readonly Point[];

/** Aimantation au dépôt vers une place libre (départ ou figure), et tolérance du jugement. */
export const SNAP = 30;
const SAME = 0.5;

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const point = (a: readonly unknown[]): Point => ({ x: num(a[0]), y: stageY(num(a[1])) });
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function parseCoin(puzzle: Puzzle): CoinDef {
  return {
    start: paramsOf(puzzle, OP.start).map(point),
    targets: paramsOf(puzzle, OP.target).map(point),
    moves: num(paramsOf(puzzle, OP.moves)[0]?.[0]),
  };
}

export function startPositions(def: CoinDef): Positions {
  return def.start.map((p) => ({ ...p }));
}

export function movedCount(def: CoinDef, pos: Positions): number {
  return pos.filter((p, i) => {
    const s = def.start[i];
    return !s || dist(p, s) > SAME;
  }).length;
}

/** Place la plus proche, libre, parmi le départ de la pièce et les places de la figure. */
export function snap(def: CoinDef, pos: Positions, i: number, p: Point): Point {
  const own = def.start[i];
  const spots = own ? [own, ...def.targets] : def.targets;
  const free = spots.filter((s) => !pos.some((q, j) => j !== i && dist(q, s) <= SAME));
  const best = free.reduce<Point | null>(
    (b, s) => (dist(p, s) <= SNAP && (!b || dist(p, s) < dist(p, b)) ? s : b),
    null,
  );
  return best ? { ...best } : p;
}

/** Juste : chaque place de la figure porte une pièce. Rien bougé : pas de réponse. */
export function checkCoin(def: CoinDef, pos: Positions): boolean | null {
  const moved = movedCount(def, pos);
  if (moved === 0) return null;
  if (moved > def.moves) return false;
  return def.targets.every((t) => pos.some((p) => dist(p, t) <= SNAP / 2));
}

/** Mode débug : les pièces hors de la figure vont aux places restées vides. */
export function solveCoin(def: CoinDef): Positions {
  const pos = def.start.map((p) => ({ ...p }));
  const empty = def.targets.filter((t) => !def.start.some((s) => dist(s, t) <= SAME));
  let k = 0;
  return pos.map((p) => {
    if (def.targets.some((t) => dist(p, t) <= SAME)) return p;
    const t = empty[k++];
    return t ? { ...t } : p;
  });
}
