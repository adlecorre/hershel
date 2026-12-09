import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  TOLERANCE,
  checkCoin,
  movedCount,
  parseCoin,
  snap,
  solveCoin,
  startPositions,
} from './model.ts';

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

  it('pas d’aimantation vers la figure, seulement retour à la place de départ', () => {
    const def = parseCoin(realPuzzle(9));
    const target = def.targets.find((t) => !def.start.some((s) => s.x === t.x && s.y === t.y));
    const home = def.start[0];
    if (!target || !home) throw new Error('données absentes');
    const near = { x: target.x + 10, y: target.y - 8 };
    expect(snap(def, 0, near)).toEqual(near);
    expect(snap(def, 0, { x: home.x + 12, y: home.y - 10 })).toEqual(home);
  });

  it('jugement : une pièce posée à la main, à moins de TOLERANCE, compte', () => {
    const def = parseCoin(realPuzzle(9));
    const sol = solveCoin(def).map((p, i) =>
      p.x === def.start[i]?.x && p.y === def.start[i]?.y ? p : { x: p.x + 12, y: p.y - 14 },
    );
    expect(checkCoin(def, sol)).toBe(true);
    const off = sol.map((p, i) => (i === 0 ? { x: p.x + TOLERANCE + 5, y: p.y } : p));
    expect(checkCoin(def, off)).toBe(false);
  });
});
