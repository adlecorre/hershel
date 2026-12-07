import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * Queen : placer des dames sur un échiquier sans qu'elles se menacent.
 * Voir docs/mechanics/queen.md.
 */
export const OP = {
  board: 59, // [x, y, n] : coin haut gauche, échiquier n×n
  count: 60, // [k] : dames à placer
  fixed: 61, // [colonne, ligne] : dame déjà posée
  rule: 62, // [0] aucune menace ; [1] et toute case vide est menacée
} as const;

/** Taille d'une case, en px de scène (celle du sprite des dames, qui tombe sur les fonds). */
export const CELL = 50;

export type Cell = readonly [number, number];

export interface QueenDef {
  x: number;
  y: number;
  n: number;
  count: number;
  fixed: Cell[];
  /** Toutes les cases vides doivent être menacées. */
  dominate: boolean;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseQueen(puzzle: Puzzle): QueenDef {
  const [board] = paramsOf(puzzle, OP.board);
  return {
    x: num(board?.[0]),
    y: stageY(num(board?.[1])),
    n: num(board?.[2]),
    count: num(paramsOf(puzzle, OP.count)[0]?.[0]),
    fixed: paramsOf(puzzle, OP.fixed).map((a) => [num(a[0]), num(a[1])] as const),
    dominate: num(paramsOf(puzzle, OP.rule)[0]?.[0]) === 1,
  };
}

export function attacks(a: Cell, b: Cell): boolean {
  const dx = Math.abs(a[0] - b[0]);
  const dy = Math.abs(a[1] - b[1]);
  return dx === 0 || dy === 0 || dx === dy;
}

const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];

/** null tant que toutes les dames ne sont pas posées. */
export function checkQueen(def: QueenDef, placed: readonly Cell[]): boolean | null {
  if (placed.length < def.count) return null;
  if (placed.length > def.count) return false;
  const all = [...def.fixed, ...placed];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      if (a && b && attacks(a, b)) return false;
    }
  }
  if (!def.dominate) return true;
  for (let r = 0; r < def.n; r++) {
    for (let c = 0; c < def.n; c++) {
      const cell = [c, r] as const;
      if (!all.some((q) => same(q, cell) || attacks(q, cell))) return false;
    }
  }
  return true;
}

/** Recherche exhaustive d'une solution (mode débug, tests). */
export function solveQueen(def: QueenDef): Cell[] | null {
  const cells: Cell[] = [];
  for (let r = 0; r < def.n; r++) for (let c = 0; c < def.n; c++) cells.push([c, r]);
  const free = cells.filter((c) => !def.fixed.some((f) => same(f, c) || attacks(f, c)));
  const pick: Cell[] = [];
  const search = (from: number): boolean => {
    if (pick.length === def.count) return checkQueen(def, pick) === true;
    for (let i = from; i < free.length; i++) {
      const c = free[i];
      if (!c || pick.some((p) => attacks(p, c))) continue;
      pick.push(c);
      if (search(i + 1)) return true;
      pick.pop();
    }
    return false;
  };
  return search(0) ? [...pick] : null;
}
