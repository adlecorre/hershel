import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkCup, isSolved, parseCup, pour, solveCup, startLevels } from './model.ts';

describe.skipIf(!realGame)('Cup sur de vraies énigmes', () => {
  it('énigme 14 : 8, 5 et 3 litres, but 4 + 4 ; jus sans couleur imposée', () => {
    const def = parseCup(realPuzzle(14));
    expect(def.cups.map((c) => c.capacity)).toEqual([80, 50, 30]);
    expect(def.cups.map((c) => c.goal)).toEqual([40, 40, 0]);
    expect(startLevels(def)).toEqual([80, 0, 0]);
    expect(def.sheet).toBe('ani/cup_gfx.png');
  });

  it('énigmes 15 et 141 : couleur du liquide lue (lait blanc, eau bleue)', () => {
    expect(parseCup(realPuzzle(15)).color).toBe('rgb(255, 255, 255)');
    expect(parseCup(realPuzzle(141)).color).toBe('rgb(0, 125, 255)');
  });

  it('verser : on s’arrête quand la source est vide ou la cible pleine', () => {
    const def = parseCup(realPuzzle(14));
    let l = startLevels(def);
    l = pour(def, l, { from: 0, to: 2 }); // 8 -> 3 : la cible ne déborde pas
    expect(l).toEqual([50, 0, 30]);
    l = pour(def, l, { from: 2, to: 1 });
    expect(l).toEqual([50, 30, 0]);
    expect(pour(def, l, { from: 2, to: 0 })).toBe(l); // source vide : rien ne change
    expect(pour(def, l, { from: 1, to: 1 })).toBe(l);
  });

  it('la plus courte solution a le nombre d’opérations annoncé par le jeu', () => {
    // Textes de réussite : « sept », « neuf », « quinze » opérations.
    for (const [id, expected] of [
      [14, 7],
      [15, 9],
      [141, 15],
    ] as const) {
      const def = parseCup(realPuzzle(id));
      const moves = solveCup(def);
      expect(moves?.length, `énigme ${id}`).toBe(expected);
      const end = (moves ?? []).reduce((l, m) => pour(def, l, m), startLevels(def));
      expect(isSolved(def, end), `énigme ${id}`).toBe(true);
      expect(checkCup(def, end)).toBe(true);
      expect(checkCup(def, startLevels(def))).toBeNull();
    }
  });
});
