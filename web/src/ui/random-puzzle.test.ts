import { describe, expect, it } from 'vitest';
import { pickRandom } from './random-puzzle.ts';

describe('énigme au hasard', () => {
  it('préfère une énigme pas encore résolue', () => {
    const solved = new Set([1, 2, 4]);
    for (const r of [0, 0.5, 0.99])
      expect(pickRandom([1, 2, 3, 4, 5], solved, () => r)).toSatisfy(
        (id: number) => id === 3 || id === 5,
      );
  });

  it('toutes résolues : n’importe laquelle ; liste vide : aucune', () => {
    expect(pickRandom([7, 8], new Set([7, 8]), () => 0.99)).toBe(8);
    expect(pickRandom([], new Set())).toBeUndefined();
  });
});
