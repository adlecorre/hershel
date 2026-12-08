import { paramsOf, type Puzzle } from '../../core/data.ts';
import { spriteImage, stageY } from '../stage.ts';

/**
 * On Off : basculer des éléments (valves, portes, cases à cocher) posés sur le fond.
 * Opcode 93 [x, y, sprite.spr, à activer (1/0), ?], comme Free Button, mais on en active
 * autant qu'on veut. Voir docs/mechanics/on-off.md.
 */
export const OP_SWITCH = 93;

export interface Switch {
  index: number;
  /** Coin haut gauche du sprite « activé » dans l'image 768×568. */
  x: number;
  y: number;
  sprite: string | undefined;
  /** Doit être activé dans la bonne réponse. */
  on: boolean;
}

/** Ensemble des éléments activés (index). */
export type Toggled = ReadonlySet<number>;

export function parseSwitches(puzzle: Puzzle): Switch[] {
  return paramsOf(puzzle, OP_SWITCH).map((a, index) => ({
    index,
    x: typeof a[0] === 'number' ? a[0] : 0,
    y: stageY(typeof a[1] === 'number' ? a[1] : 0),
    sprite: spriteImage(a[2]),
    on: a[3] === 1,
  }));
}

export function toggle(state: Toggled, index: number): Toggled {
  const next = new Set(state);
  if (!next.delete(index)) next.add(index);
  return next;
}

/** Juste : exactement les éléments attendus. Rien d'activé : pas encore de réponse. */
export function checkSwitches(switches: readonly Switch[], state: Toggled): boolean | null {
  if (state.size === 0) return null;
  return switches.every((s) => s.on === state.has(s.index));
}

export function solveSwitches(switches: readonly Switch[]): Toggled {
  return new Set(switches.filter((s) => s.on).map((s) => s.index));
}
