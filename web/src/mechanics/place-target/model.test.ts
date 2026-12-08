import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkTarget, parseTarget, solveTarget } from './model.ts';

describe.skipIf(!realGame)('Place Target sur la vraie énigme 27', () => {
  it('l’œil du monstre (la lune), à 20 px près', () => {
    const def = parseTarget(realPuzzle(27));
    expect(def.target).toEqual({ x: 223, y: 142 });
    expect(def.radius).toBe(20);
    expect(def.sprite).toBe('ani/q27_obj.png');
    expect(checkTarget(def, null)).toBeNull();
    expect(checkTarget(def, solveTarget(def))).toBe(true);
    expect(checkTarget(def, { x: 223 + 19, y: 142 })).toBe(true);
    expect(checkTarget(def, { x: 223 + 21, y: 142 })).toBe(false);
  });
});
