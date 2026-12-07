import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkChoice, parseChoices } from './model.ts';

describe.skipIf(!realGame)('Free Button sur de vraies énigmes', () => {
  it('chaque énigme Free Button a exactement une bonne réponse', () => {
    const all = realGame?.puzzles.filter((p) => p.mechanic === 'Free Button') ?? [];
    expect(all).toHaveLength(20);
    for (const p of all) {
      const choices = parseChoices(p);
      expect(
        choices.filter((c) => c.correct),
        `énigme ${p.id}`,
      ).toHaveLength(1);
      expect(
        choices.every((c) => c.sprite),
        `énigme ${p.id}`,
      ).toBe(true);
    }
  });

  it('énigme 30 « En queue de poisson » : C, à droite', () => {
    const choices = parseChoices(realPuzzle(30));
    // Ordre de lecture : A, B, C de gauche à droite ; la bonne est la 3e.
    expect(choices.map((c) => c.correct)).toEqual([false, false, true]);
    expect(choices[2]).toMatchObject({ x: 521, y: 300, sprite: 'ani/q30_button.png' });
  });

  it('énigme 42 « Tapis vert » : D, en bas à droite (grille 2×2)', () => {
    const choices = parseChoices(realPuzzle(42));
    expect(choices.map((c) => [c.x, c.y])).toEqual([
      [169, 65],
      [382, 65],
      [169, 278],
      [382, 278],
    ]);
    expect(choices.map((c) => c.correct)).toEqual([false, false, false, true]);
  });

  it('énigme 23 « La manivelle » : bonne réponse acceptée, mauvaise refusée', () => {
    const choices = parseChoices(realPuzzle(23));
    const good = choices.find((c) => c.correct);
    const bad = choices.find((c) => !c.correct);
    expect(checkChoice(choices, good?.index ?? -1)).toBe(true);
    expect(checkChoice(choices, bad?.index ?? -1)).toBe(false);
    expect(checkChoice(choices, null)).toBeNull();
  });
});
