import { paramsOf, type Puzzle } from '../../core/data.ts';
import { spriteImage, stageY } from '../stage.ts';

/**
 * Cup : transvaser un liquide entre des récipients non gradués.
 * Voir docs/mechanics/cup.md.
 */
export const OP = {
  cup: 58, // [sprite, x, y, animation, capacité ×10, but ×10]
  color: 191, // [r, g, b] : couleur du liquide (hypothèse)
} as const;

/** Couleur par défaut (énigme 14, jus, sans opcode 191) : hypothèse « jus d'orange ». */
export const DEFAULT_COLOR = 'rgb(240, 150, 40)';

export interface Cup {
  /** Bas-centre du récipient, sur le comptoir. */
  x: number;
  y: number;
  /** Index de l'animation du sprite (forme du verre), compté depuis 1. */
  animation: number;
  /** Quantités en dixièmes de litre : les paramètres sont ×10, on reste en entiers. */
  capacity: number;
  goal: number;
}

export interface CupDef {
  sheet: string | undefined;
  cups: Cup[];
  color: string;
}

/** Quantité de chaque récipient, en dixièmes de litre. */
export type Levels = readonly number[];

export interface Pour {
  from: number;
  to: number;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseCup(puzzle: Puzzle): CupDef {
  const args = paramsOf(puzzle, OP.cup);
  const rgb = paramsOf(puzzle, OP.color)[0];
  return {
    sheet: spriteImage(args[0]?.[0]),
    cups: args.map((a) => ({
      x: num(a[1]),
      y: stageY(num(a[2])),
      animation: num(a[3]),
      capacity: num(a[4]),
      goal: num(a[5]),
    })),
    color: rgb ? `rgb(${num(rgb[0])}, ${num(rgb[1])}, ${num(rgb[2])})` : DEFAULT_COLOR,
  };
}

/** Départ : le premier récipient est plein, les autres vides (énoncés des 3 énigmes). */
export function startLevels(def: CupDef): Levels {
  return def.cups.map((c, i) => (i === 0 ? c.capacity : 0));
}

/** On verse jusqu'à vider la source ou remplir la cible : pas de graduation. */
export function pour(def: CupDef, levels: Levels, { from, to }: Pour): Levels {
  const target = def.cups[to];
  const a = levels[from] ?? 0;
  const b = levels[to] ?? 0;
  if (from === to || !target) return levels;
  const moved = Math.min(a, target.capacity - b);
  if (moved <= 0) return levels;
  return levels.map((v, i) => (i === from ? v - moved : i === to ? v + moved : v));
}

export function isSolved(def: CupDef, levels: Levels): boolean {
  return def.cups.every((c, i) => levels[i] === c.goal);
}

/** Le but atteint valide tout seul ; sinon, pas encore de réponse (pas d'échec compté). */
export function checkCup(def: CupDef, levels: Levels): boolean | null {
  return isSolved(def, levels) ? true : null;
}

/** Plus courte suite de transvasements (parcours en largeur ; quelques centaines d'états). */
export function solveCup(def: CupDef): Pour[] | null {
  const start = startLevels(def);
  const key = (l: Levels) => l.join(',');
  const prev = new Map<string, { from: string; pour: Pour } | null>([[key(start), null]]);
  const queue: Levels[] = [start];
  for (let head = 0; head < queue.length; head++) {
    const levels = queue[head];
    if (!levels) break;
    if (isSolved(def, levels)) {
      const moves: Pour[] = [];
      for (let step = prev.get(key(levels)); step; step = prev.get(step.from)) {
        moves.unshift(step.pour);
      }
      return moves;
    }
    for (let from = 0; from < def.cups.length; from++) {
      for (let to = 0; to < def.cups.length; to++) {
        const next = pour(def, levels, { from, to });
        if (next === levels || prev.has(key(next))) continue;
        prev.set(key(next), { from: key(levels), pour: { from, to } });
        queue.push(next);
      }
    }
  }
  return null;
}
