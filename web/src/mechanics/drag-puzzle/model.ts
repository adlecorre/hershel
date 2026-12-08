import { paramsOf, type Puzzle } from '../../core/data.ts';
import { spriteImage, stageY } from '../stage.ts';

/**
 * Drag Puzzle : glisser des objets sur des endroits précis du fond.
 * Voir docs/mechanics/drag-puzzle.md.
 */
export const OP = {
  piece: 108, // [x, y, sprite.spr, animation] : objet, coin haut gauche au départ
  target: 56, // [x, y] : endroit visé, centre de l'objet
  radius: 242, // [r] : tolérance en px (hypothèse)
} as const;

/** 132 n'a pas d'opcode 242 : tolérance choisie par le portage (hypothèse). */
export const DEFAULT_RADIUS = 30;

export interface Point {
  x: number;
  y: number;
}

export interface DragDef {
  /** Départ de chaque objet (coin haut gauche, repère de l'image). */
  pieces: { sprite: string | undefined; animation: string; start: Point }[];
  /** Centres visés. */
  targets: Point[];
  radius: number;
}

/** Coin haut gauche de chaque objet. */
export type Positions = readonly Point[];

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseDrag(puzzle: Puzzle): DragDef {
  const r = paramsOf(puzzle, OP.radius)[0]?.[0];
  return {
    pieces: paramsOf(puzzle, OP.piece).map((a) => ({
      sprite: spriteImage(a[2]),
      animation: typeof a[3] === 'string' ? a[3] : 'gfx',
      start: { x: num(a[0]), y: stageY(num(a[1])) },
    })),
    targets: paramsOf(puzzle, OP.target).map((a) => ({ x: num(a[0]), y: stageY(num(a[1])) })),
    radius: typeof r === 'number' ? r : DEFAULT_RADIUS,
  };
}

export function startPositions(def: DragDef): Positions {
  return def.pieces.map((p) => ({ ...p.start }));
}

const center = (p: Point, size: { w: number; h: number }) => ({
  x: p.x + size.w / 2,
  y: p.y + size.h / 2,
});

/**
 * Juste si chaque cible reçoit un objet distinct dont le centre est à moins de `radius`
 * (couplage : les objets identiques, comme les œufs, sont interchangeables).
 * Aucun objet bougé : pas encore de réponse.
 */
export function checkDrag(
  def: DragDef,
  pos: Positions,
  sizes: readonly { w: number; h: number }[],
): boolean | null {
  const moved = pos.some((p, i) => {
    const s = def.pieces[i]?.start;
    return !s || p.x !== s.x || p.y !== s.y;
  });
  if (!moved) return null;
  const centers = pos.map((p, i) => center(p, sizes[i] ?? { w: 0, h: 0 }));
  const owner = new Array<number>(def.targets.length).fill(-1);
  const assign = (i: number, seen: boolean[]): boolean => {
    const c = centers[i];
    if (!c) return false;
    for (let t = 0; t < def.targets.length; t++) {
      const target = def.targets[t];
      if (seen[t] || !target || Math.hypot(c.x - target.x, c.y - target.y) > def.radius) continue;
      seen[t] = true;
      const prev = owner[t] ?? -1;
      if (prev < 0 || assign(prev, seen)) {
        owner[t] = i;
        return true;
      }
    }
    return false;
  };
  let matched = 0;
  for (let i = 0; i < centers.length; i++) {
    if (assign(i, new Array<boolean>(def.targets.length).fill(false))) matched++;
  }
  return matched === def.targets.length;
}

/** Mode débug : objet i centré sur la cible i (ou laissé au départ s'il n'y en a pas). */
export function solveDrag(def: DragDef, sizes: readonly { w: number; h: number }[]): Positions {
  return def.pieces.map((p, i) => {
    const t = def.targets[i];
    const s = sizes[i] ?? { w: 0, h: 0 };
    return t ? { x: t.x - s.w / 2, y: t.y - s.h / 2 } : { ...p.start };
  });
}
