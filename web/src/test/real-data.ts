/**
 * Données réelles produites par le pipeline (generated/), pour les tests.
 * Absentes si le pipeline n'a pas tourné : les tests concernés sont alors ignorés.
 */
import type { GameData, LangData, Puzzle } from '../core/data.ts';

const files = import.meta.glob<GameData>('../../../generated/curious-village/puzzles.json', {
  eager: true,
  import: 'default',
});

export const realGame: GameData | undefined = Object.values(files)[0];

const french = import.meta.glob<LangData>('../../../generated/curious-village/text/fr.json', {
  eager: true,
  import: 'default',
});

/** Textes français (absents si le pipeline n'a pas tourné). */
export const realFrench: LangData | undefined = Object.values(french)[0];

export function realPuzzle(id: number): Puzzle {
  const puzzle = realGame?.puzzles.find((p) => p.id === id);
  if (!puzzle) throw new Error(`Énigme ${id} absente des données réelles`);
  return puzzle;
}
