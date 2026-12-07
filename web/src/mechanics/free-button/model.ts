import { paramsOf, type Puzzle } from '../../core/data.ts';
import { spriteImage, stageY } from '../stage.ts';

/**
 * Free Button (QCM) : des boutons posés sur le fond, un seul est juste.
 * Opcode 93 [x, y, sprite.spr, correct (1/0), ?] — voir docs/mechanics/free-button.md.
 * Les lettres (A, B, C…) sont dessinées dans le fond ; le sprite est le bouton enfoncé.
 */
export const OP_BUTTON = 93;

export interface Choice {
  /** Rang dans les paramètres (identifiant stable). */
  index: number;
  /** Coin haut gauche dans l'image 768×568. */
  x: number;
  y: number;
  /** Nom logique de l'image du bouton enfoncé. */
  sprite: string | undefined;
  correct: boolean;
}

/** Choix dans l'ordre de lecture (haut en bas, puis gauche à droite). */
export function parseChoices(puzzle: Puzzle): Choice[] {
  const choices = paramsOf(puzzle, OP_BUTTON).map((args, index) => ({
    index,
    x: typeof args[0] === 'number' ? args[0] : 0,
    y: stageY(typeof args[1] === 'number' ? args[1] : 0),
    sprite: spriteImage(args[2]),
    correct: args[3] === 1,
  }));
  const ROW_TOLERANCE = 40;
  return choices.sort((a, b) => (Math.abs(a.y - b.y) > ROW_TOLERANCE ? a.y - b.y : a.x - b.x));
}

/** Index du bon choix (mode débug). */
export function solveChoice(choices: readonly Choice[]): number | null {
  return choices.find((c) => c.correct)?.index ?? null;
}

/** null si aucun choix n'est fait. */
export function checkChoice(choices: readonly Choice[], selected: number | null): boolean | null {
  if (selected === null) return null;
  return choices.find((c) => c.index === selected)?.correct ?? false;
}
