import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkQueen, parseQueen, solveQueen } from './model.ts';

describe('checkQueen', () => {
  const def = { x: 0, y: 0, n: 4, count: 4, fixed: [], dominate: false };
  it('4 dames sur 4×4', () => {
    expect(
      checkQueen(def, [
        [1, 0],
        [3, 1],
        [0, 2],
      ]),
    ).toBeNull();
    expect(
      checkQueen(def, [
        [1, 0],
        [3, 1],
        [0, 2],
        [2, 3],
      ]),
    ).toBe(true);
    expect(
      checkQueen(def, [
        [0, 0],
        [3, 1],
        [1, 2],
        [2, 3],
      ]),
    ).toBe(false); // diagonale
  });
});

describe.skipIf(!realGame)('Queen sur de vraies énigmes', () => {
  const all = realGame?.puzzles.filter((p) => p.mechanic === 'Queen') ?? [];

  it('les 5 énigmes ont une solution', () => {
    expect(all).toHaveLength(5);
    for (const p of all) {
      const def = parseQueen(p);
      const sol = solveQueen(def);
      expect(sol, `énigme ${p.id}`).not.toBeNull();
      if (sol) expect(checkQueen(def, sol)).toBe(true);
    }
  });

  it('énigme 18 : trois dames qui menacent toutes les cases', () => {
    const def = parseQueen(realPuzzle(18));
    expect(def).toMatchObject({ n: 5, count: 3, dominate: true });
    // Sans menace mutuelle, mais la case (1, 3) reste libre : refusé.
    expect(
      checkQueen(def, [
        [0, 0],
        [2, 1],
        [4, 2],
      ]),
    ).toBe(false);
  });

  it('énigme 19 : trois dames déjà posées', () => {
    const def = parseQueen(realPuzzle(19));
    expect(def.fixed).toEqual([
      [3, 4],
      [5, 1],
      [6, 3],
    ]);
    expect(def.count).toBe(5);
  });
});
