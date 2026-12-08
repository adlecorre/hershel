import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkConnect, extend, isDone, parseConnect, solveConnect, type Paths } from './model.ts';

describe.skipIf(!realGame)('Connect sur la vraie énigme 10', () => {
  it('grille 19 × 19, 4 lettres de 2 extrémités', () => {
    const def = parseConnect(realPuzzle(10));
    expect(def.cols).toBe(19);
    expect(def.rows).toBe(19);
    expect(def.origin).toEqual({ x: 196, y: 73 });
    expect([...def.ends.values()].map((e) => e.length)).toEqual([2, 2, 2, 2]);
  });

  it('tracer : pas dans un obstacle, recul en revenant en arrière', () => {
    const def = parseConnect(realPuzzle(10));
    let paths: Paths = new Map([[1, [{ c: 3, r: 3 }]]]);
    expect(extend(def, paths, 1, { c: 4, r: 4 })).toBe(paths); // diagonale
    paths = extend(def, paths, 1, { c: 3, r: 4 });
    expect(paths.get(1)).toHaveLength(2);
    expect(extend(def, paths, 1, { c: 4, r: 4 })).toBe(paths); // obstacle (4,4)
    paths = extend(def, paths, 1, { c: 3, r: 3 }); // recul
    expect(paths.get(1)).toHaveLength(1);
    expect(checkConnect(def, paths)).toBeNull();
  });

  it('une solution existe et est acceptée ; les chemins ne partagent aucune case', () => {
    const def = parseConnect(realPuzzle(10));
    const sol = solveConnect(def);
    expect(sol).not.toBeNull();
    if (!sol) return;
    expect(checkConnect(def, sol)).toBe(true);
    for (const l of def.ends.keys()) expect(isDone(def, l, sol.get(l))).toBe(true);
    const cells = [...sol.values()].flat().map((c) => `${c.c},${c.r}`);
    expect(new Set(cells).size).toBe(cells.length);
  });
});
