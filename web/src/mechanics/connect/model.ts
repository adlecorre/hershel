import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * Connect : relier les lettres identiques par des chemins qui ne se croisent pas.
 * Voir docs/mechanics/connect.md.
 */
export const OP = {
  origin: 163, // [x, y] : coin haut gauche de la grille
  block: 40, // [colonne, ligne, largeur, hauteur] : obstacle
  end: 41, // [colonne, ligne, lettre] : extrémité d'un chemin
} as const;

/** Taille d'une case (px), vérifiée sur le fond : obstacles et maisons tombent juste. */
export const CELL = 20;

export interface Cell {
  c: number;
  r: number;
}

export interface ConnectDef {
  origin: { x: number; y: number };
  cols: number;
  rows: number;
  blocked: ReadonlySet<string>;
  /** Extrémités par lettre (deux chacune). */
  ends: ReadonlyMap<number, readonly Cell[]>;
}

/** Chemin de chaque lettre, extrémité de départ comprise. */
export type Paths = ReadonlyMap<number, readonly Cell[]>;

export const key = (c: Cell) => `${c.c},${c.r}`;
const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const same = (a: Cell | undefined, b: Cell | undefined) => !!a && !!b && a.c === b.c && a.r === b.r;

export function parseConnect(puzzle: Puzzle): ConnectDef {
  const o = paramsOf(puzzle, OP.origin)[0] ?? [];
  const blocked = new Set<string>();
  let cols = 0;
  let rows = 0;
  for (const a of paramsOf(puzzle, OP.block)) {
    const [c, r, w, h] = [num(a[0]), num(a[1]), num(a[2]), num(a[3])];
    for (let i = c; i < c + w; i++) for (let j = r; j < r + h; j++) blocked.add(`${i},${j}`);
    cols = Math.max(cols, c + w);
    rows = Math.max(rows, r + h);
  }
  const ends = new Map<number, Cell[]>();
  for (const a of paramsOf(puzzle, OP.end)) {
    const letter = num(a[2]);
    ends.set(letter, [...(ends.get(letter) ?? []), { c: num(a[0]), r: num(a[1]) }]);
  }
  return { origin: { x: num(o[0]), y: stageY(num(o[1])) }, cols, rows, blocked, ends };
}

export function inside(def: ConnectDef, cell: Cell): boolean {
  return cell.c >= 0 && cell.r >= 0 && cell.c < def.cols && cell.r < def.rows;
}

/** Lettre dont `cell` est une extrémité, sinon null. */
export function endAt(def: ConnectDef, cell: Cell): number | null {
  for (const [letter, cells] of def.ends) if (cells.some((e) => same(e, cell))) return letter;
  return null;
}

/** Case occupée par un autre chemin, un obstacle ou une extrémité d'une autre lettre. */
export function isFree(def: ConnectDef, paths: Paths, letter: number, cell: Cell): boolean {
  if (!inside(def, cell) || def.blocked.has(key(cell))) return false;
  const end = endAt(def, cell);
  if (end !== null && end !== letter) return false;
  for (const [l, path] of paths) if (l !== letter && path.some((p) => same(p, cell))) return false;
  return true;
}

/** Un chemin est terminé quand il relie ses deux extrémités. */
export function isDone(
  def: ConnectDef,
  letter: number,
  path: readonly Cell[] | undefined,
): boolean {
  const [a, b] = def.ends.get(letter) ?? [];
  const first = path?.[0];
  const last = path?.[path.length - 1];
  return (
    !!path &&
    path.length > 1 &&
    ((same(first, a) && same(last, b)) || (same(first, b) && same(last, a)))
  );
}

/**
 * Prolonge le chemin d'une case voisine. Revenir sur l'avant-dernière case recule ; un
 * chemin terminé ne s'allonge plus. Renvoie `paths` inchangé si le pas est interdit.
 */
export function extend(def: ConnectDef, paths: Paths, letter: number, cell: Cell): Paths {
  const path = paths.get(letter) ?? [];
  const last = path[path.length - 1];
  if (!last) return paths;
  if (same(path[path.length - 2], cell)) return new Map(paths).set(letter, path.slice(0, -1));
  if (Math.abs(last.c - cell.c) + Math.abs(last.r - cell.r) !== 1) return paths;
  if (isDone(def, letter, path) || path.some((p) => same(p, cell))) return paths;
  if (!isFree(def, paths, letter, cell)) return paths;
  return new Map(paths).set(letter, [...path, cell]);
}

/** Juste quand toutes les lettres sont reliées. Aucun chemin tracé : pas de réponse. */
export function checkConnect(def: ConnectDef, paths: Paths): boolean | null {
  if (![...paths.values()].some((p) => p.length > 1)) return null;
  return [...def.ends.keys()].every((l) => isDone(def, l, paths.get(l)));
}

/** Une lettre peut-elle encore être reliée, sans toucher aux chemins posés ? */
function reachable(def: ConnectDef, paths: Paths, letter: number): boolean {
  const [a, b] = def.ends.get(letter) ?? [];
  if (!a || !b) return false;
  const seen = new Set([key(a)]);
  const queue: Cell[] = [a];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (!cur) break;
    if (same(cur, b)) return true;
    for (const [dc, dr] of STEPS) {
      const next = { c: cur.c + dc, r: cur.r + dr };
      if (seen.has(key(next)) || !isFree(def, paths, letter, next)) continue;
      seen.add(key(next));
      queue.push(next);
    }
  }
  return false;
}

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * Mode débug : recherche en profondeur, lettre après lettre, avec retour arrière. À chaque
 * pas, les lettres restantes doivent rester reliables, sinon on recule tout de suite :
 * c'est ce qui rend la recherche rapide. Les voisins les plus proches du but passent
 * d'abord. Plafond de pas pour garantir la fin.
 */
export function solveConnect(def: ConnectDef, budget = 2_000_000): Paths | null {
  // Les lettres aux extrémités proches d'abord : leur chemin est court et contraint peu.
  const span = (l: number) => {
    const [a, b] = def.ends.get(l) ?? [];
    return a && b ? Math.abs(a.c - b.c) + Math.abs(a.r - b.r) : 0;
  };
  const letters = [...def.ends.keys()].sort((x, y) => span(x) - span(y));
  let steps = 0;
  const solve = (paths: Paths, todo: readonly number[]): Paths | null => {
    const [letter, ...rest] = todo;
    if (letter === undefined) return paths;
    const [, goal] = def.ends.get(letter) ?? [];
    const grow = (p: Paths): Paths | null => {
      if (++steps > budget || !goal) return null;
      const path = p.get(letter) ?? [];
      if (isDone(def, letter, path)) return solve(p, rest);
      const last = path[path.length - 1];
      if (!last) return null;
      const options = STEPS.map(([dc, dr]) => ({ c: last.c + dc, r: last.r + dr })).sort(
        (x, y) =>
          Math.abs(x.c - goal.c) +
          Math.abs(x.r - goal.r) -
          (Math.abs(y.c - goal.c) + Math.abs(y.r - goal.r)),
      );
      for (const next of options) {
        const q = extend(def, p, letter, next);
        if (q === p || (q.get(letter)?.length ?? 0) <= path.length) continue;
        if (!rest.every((l) => reachable(def, q, l))) continue;
        const found = grow(q);
        if (found) return found;
      }
      return null;
    };
    const [start] = def.ends.get(letter) ?? [];
    return start ? grow(new Map(paths).set(letter, [start])) : null;
  };
  return solve(new Map(), letters);
}
