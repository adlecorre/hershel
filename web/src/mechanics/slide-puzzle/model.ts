import { paramsOf, type Puzzle, type Rect, type SpriteSheet } from '../../core/data.ts';

/**
 * Slide Puzzle et Slide Puzzle 2 : faire glisser des pièces sur une grille (embouteillage,
 * boule à sortir, taquin, échange de pièces). Voir docs/mechanics/slide-puzzle.md.
 */
export const OP = {
  cell: 165, // [taille d'une case en px]
  origin: 163, // [x, y] coin haut gauche de la grille
  size: 164, // [colonnes, lignes]
  piece: 166, // [x, y, type, animation]
  group: 178, // [g] : groupe de l'élément 166 qui précède
  goal: 177, // [x, y, g] : case à couvrir par une pièce du groupe g
  target: 56, // [x, y] : case d'arrivée de la n-ième pièce
  sheet: 170, // [1] : planche slidepuzzle2
} as const;

export const SHEETS = { 0: 'ani/slidepuzzle.png', 1: 'ani/slidepuzzle2.png' } as const;

/** Types de l'opcode 166. */
const T = { horizontal: 0, vertical: 1, wall: 2, exit: 3, free: 4 } as const;

export type Axis = 'h' | 'v' | 'both';

export interface Piece {
  index: number;
  name: string;
  /** Position de départ (case du coin haut gauche). */
  x: number;
  y: number;
  /** Taille en cases, déduite de l'image. */
  w: number;
  h: number;
  axis: Axis;
  group: number;
  /** Case d'arrivée imposée (opcode 56), sinon null. */
  target: { x: number; y: number } | null;
  frame: Rect | null;
}

export interface SlideDef {
  cols: number;
  rows: number;
  cell: number;
  origin: { x: number; y: number };
  sheet: string;
  pieces: Piece[];
  /** Murs : case -> groupes autorisés à passer. */
  walls: Map<number, Set<number>>;
  exits: number[];
  goals: { x: number; y: number; group: number }[];
}

/** Position de chaque pièce, dans l'ordre de def.pieces. */
export type Positions = readonly (readonly [number, number])[];

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseSlide(puzzle: Puzzle, sheetOf: (name: string) => SpriteSheet | undefined) {
  const [cellArgs] = paramsOf(puzzle, OP.cell);
  const [originArgs] = paramsOf(puzzle, OP.origin);
  const [sizeArgs] = paramsOf(puzzle, OP.size);
  const [sheetArgs] = paramsOf(puzzle, OP.sheet);
  const cell = num(cellArgs?.[0]) || 60;
  const cols = num(sizeArgs?.[0]);
  const sheet = num(sheetArgs?.[0]) === 1 ? SHEETS[1] : SHEETS[0];
  const sprites = sheetOf(sheet);

  const def: SlideDef = {
    cols,
    rows: num(sizeArgs?.[1]),
    cell,
    origin: { x: num(originArgs?.[0]), y: num(originArgs?.[1]) },
    sheet,
    pieces: [],
    walls: new Map(),
    exits: [],
    goals: paramsOf(puzzle, OP.goal).map((a) => ({ x: num(a[0]), y: num(a[1]), group: num(a[2]) })),
  };

  // Les groupes (178) s'appliquent à l'élément 166 qui précède : il faut l'ordre brut.
  let last: { kind: 'piece'; piece: Piece } | { kind: 'wall'; key: number } | null = null;
  for (const { op, args } of puzzle.params) {
    if (op === OP.group && last) {
      const g = num(args[0]);
      if (last.kind === 'piece') last.piece.group = g;
      else def.walls.get(last.key)?.add(g);
      continue;
    }
    if (op !== OP.piece) continue;
    const [x, y, type] = [num(args[0]), num(args[1]), num(args[2])];
    const key = y * cols + x;
    if (type === T.wall) {
      def.walls.set(key, new Set());
      last = { kind: 'wall', key };
      continue;
    }
    if (type === T.exit) {
      def.exits.push(key);
      last = null;
      continue;
    }
    const name = String(args[3] ?? '');
    const index = sprites?.animations[name]?.[0];
    const frame = index === undefined ? null : (sprites?.frames[index] ?? null);
    const piece: Piece = {
      index: def.pieces.length,
      name,
      x,
      y,
      w: frame ? Math.max(1, Math.round(frame.width / cell)) : 1,
      h: frame ? Math.max(1, Math.round(frame.height / cell)) : 1,
      axis: type === T.horizontal ? 'h' : type === T.vertical ? 'v' : 'both',
      group: 0,
      target: null,
      frame,
    };
    def.pieces.push(piece);
    last = { kind: 'piece', piece };
  }
  paramsOf(puzzle, OP.target).forEach((a, i) => {
    const piece = def.pieces[i];
    if (piece) piece.target = { x: num(a[0]), y: num(a[1]) };
  });
  return def;
}

export function startPositions(def: SlideDef): Positions {
  return def.pieces.map((p) => [p.x, p.y] as const);
}

/** Cases occupées par chaque pièce : case -> indice de pièce. */
function occupancy(def: SlideDef, pos: Positions): Map<number, number> {
  const occ = new Map<number, number>();
  def.pieces.forEach((p, i) => {
    const [x, y] = pos[i] ?? [p.x, p.y];
    for (let dy = 0; dy < p.h; dy++) {
      for (let dx = 0; dx < p.w; dx++) occ.set((y + dy) * def.cols + x + dx, i);
    }
  });
  return occ;
}

export const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** La pièce peut-elle avancer d'une case dans cette direction ? */
export function canStep(
  def: SlideDef,
  pos: Positions,
  i: number,
  dx: number,
  dy: number,
  occ = occupancy(def, pos),
): boolean {
  const p = def.pieces[i];
  const at = pos[i];
  if (!p || !at) return false;
  if ((dx !== 0 && p.axis === 'v') || (dy !== 0 && p.axis === 'h')) return false;
  const [nx, ny] = [at[0] + dx, at[1] + dy];
  if (nx < 0 || ny < 0 || nx + p.w > def.cols || ny + p.h > def.rows) return false;
  for (let y = ny; y < ny + p.h; y++) {
    for (let x = nx; x < nx + p.w; x++) {
      const key = y * def.cols + x;
      const wall = def.walls.get(key);
      if (wall && !wall.has(p.group)) return false;
      const other = occ.get(key);
      if (other !== undefined && other !== i) return false;
    }
  }
  return true;
}

export function step(pos: Positions, i: number, dx: number, dy: number): Positions {
  return pos.map((p, j) => (j === i ? ([p[0] + dx, p[1] + dy] as const) : p));
}

/** Toutes les conditions de victoire présentes dans les paramètres sont remplies. */
export function isSolved(def: SlideDef, pos: Positions): boolean {
  const occ = occupancy(def, pos);
  const targets = def.pieces.filter((p) => p.target);
  if (def.goals.length === 0 && def.exits.length === 0 && targets.length === 0) return false;
  const goalsMet = def.goals.every(({ x, y, group }) => {
    const i = occ.get(y * def.cols + x);
    return i !== undefined && def.pieces[i]?.group === group;
  });
  const exitsMet = def.exits.every((key) => occ.has(key));
  const targetsMet = targets.every((p) => {
    const at = pos[p.index];
    return at?.[0] === p.target?.x && at?.[1] === p.target?.y;
  });
  return goalsMet && exitsMet && targetsMet;
}

/** null tant qu'aucune pièce n'a bougé ou que le but n'est pas atteint : pas d'erreur. */
export function checkSlide(def: SlideDef, pos: Positions): boolean | null {
  return isSolved(def, pos) ? true : null;
}

/** Clé d'état : les pièces interchangeables (même image, même groupe, sans case imposée)
 * sont comptées sans ordre, ce qui réduit fortement l'espace à explorer. */
function stateKey(def: SlideDef, pos: Positions): string {
  const classes = new Map<string, string[]>();
  def.pieces.forEach((p, i) => {
    const at = pos[i] ?? [0, 0];
    const cls = p.target ? `#${i}` : `${p.name}/${p.group}/${p.axis}`;
    const list = classes.get(cls) ?? [];
    list.push(`${at[0]},${at[1]}`);
    classes.set(cls, list);
  });
  return [...classes.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([cls, l]) => `${cls}:${l.sort().join(';')}`)
    .join('|');
}

/** Estimation de la distance au but (recherche « meilleur d'abord »). */
function estimate(def: SlideDef, pos: Positions): number {
  let h = 0;
  const cells = (i: number) => {
    const p = def.pieces[i];
    const at = pos[i];
    const out: [number, number][] = [];
    if (!p || !at) return out;
    for (let dy = 0; dy < p.h; dy++)
      for (let dx = 0; dx < p.w; dx++) out.push([at[0] + dx, at[1] + dy]);
    return out;
  };
  const nearest = (x: number, y: number, ok: (p: Piece) => boolean) => {
    let best = def.cols + def.rows;
    def.pieces.forEach((p, i) => {
      if (!ok(p)) return;
      for (const [cx, cy] of cells(i)) best = Math.min(best, Math.abs(cx - x) + Math.abs(cy - y));
    });
    return best;
  };
  for (const g of def.goals) h += nearest(g.x, g.y, (p) => p.group === g.group);
  for (const key of def.exits) h += nearest(key % def.cols, Math.floor(key / def.cols), () => true);
  for (const p of def.pieces) {
    const at = pos[p.index];
    if (p.target && at) h += Math.abs(at[0] - p.target.x) + Math.abs(at[1] - p.target.y);
  }
  return h;
}

/** Tas binaire minimal sur une priorité numérique. */
class Heap<T> {
  private items: { p: number; v: T }[] = [];
  get size() {
    return this.items.length;
  }
  push(p: number, v: T) {
    const a = this.items;
    a.push({ p, v });
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if ((a[parent]?.p ?? 0) <= p) break;
      [a[i], a[parent]] = [a[parent] as { p: number; v: T }, a[i] as { p: number; v: T }];
      i = parent;
    }
  }
  pop(): T | undefined {
    const a = this.items;
    const top = a[0];
    const end = a.pop();
    if (a.length > 0 && end) {
      a[0] = end;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if ((a[l]?.p ?? Infinity) < (a[m]?.p ?? Infinity)) m = l;
        if ((a[r]?.p ?? Infinity) < (a[m]?.p ?? Infinity)) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m] as { p: number; v: T }, a[i] as { p: number; v: T }];
        i = m;
      }
    }
    return top?.v;
  }
}

export interface Move {
  piece: number;
  dx: number;
  dy: number;
}

interface Node {
  pos: Positions;
  prev: Node | null;
  move: Move | null;
}

/**
 * Cherche une suite de déplacements d'une case menant au but (mode débug, tests).
 * Recherche « meilleur d'abord » : pas forcément la plus courte, mais rapide.
 * null si rien n'est trouvé avant `limit` états explorés.
 */
export function solveSlide(
  def: SlideDef,
  limit = 500_000,
): { end: Positions; moves: Move[] } | null {
  const start = startPositions(def);
  const seen = new Set([stateKey(def, start)]);
  const queue = new Heap<Node>();
  queue.push(estimate(def, start), { pos: start, prev: null, move: null });
  while (queue.size > 0 && seen.size <= limit) {
    const node = queue.pop();
    if (!node) break;
    if (isSolved(def, node.pos)) {
      const moves: Move[] = [];
      for (let n: Node | null = node; n?.move; n = n.prev) moves.unshift(n.move);
      return { end: node.pos, moves };
    }
    const occ = occupancy(def, node.pos);
    for (let i = 0; i < def.pieces.length; i++) {
      for (const [dx, dy] of DIRS) {
        if (!canStep(def, node.pos, i, dx, dy, occ)) continue;
        const next = step(node.pos, i, dx, dy);
        const key = stateKey(def, next);
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push(estimate(def, next), { pos: next, prev: node, move: { piece: i, dx, dy } });
      }
    }
  }
  return null;
}
