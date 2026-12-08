import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkCoin, movedCount, parseCoin, snap, solveCoin, startPositions } from './model.ts';

describe.skipIf(!realGame)('Coin sur la vraie énigme 9', () => {
  it('10 pièces, 10 places, 3 à déplacer ; 7 places communes au départ et à l’arrivée', () => {
    const def = parseCoin(realPuzzle(9));
    expect(def.start).toHaveLength(10);
    expect(def.targets).toHaveLength(10);
    expect(def.moves).toBe(3);
    const common = def.targets.filter((t) => def.start.some((s) => s.x === t.x && s.y === t.y));
    expect(common).toHaveLength(7);
  });

  it('solution : 3 pièces déplacées, acceptée ; départ sans réponse', () => {
    const def = parseCoin(realPuzzle(9));
    const sol = solveCoin(def);
    expect(movedCount(def, sol)).toBe(3);
    expect(checkCoin(def, sol)).toBe(true);
    expect(checkCoin(def, startPositions(def))).toBeNull();
  });

  it('aimantation vers une place libre, jamais sur une pièce déjà posée', () => {
    const def = parseCoin(realPuzzle(9));
    const pos = startPositions(def);
    const target = def.targets.find((t) => !def.start.some((s) => s.x === t.x && s.y === t.y));
    if (!target) throw new Error('aucune place vide');
    expect(snap(def, pos, 0, { x: target.x + 10, y: target.y - 8 })).toEqual(target);
    // Près d'une pièce posée (la n° 4) : pas d'aimantation.
    const other = pos[3];
    if (!other) throw new Error('pièce absente');
    const near = { x: other.x + 5, y: other.y };
    expect(snap(def, pos, 0, near)).toEqual(near);
  });
});
