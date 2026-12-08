import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { angleGap, checkMatch, movedCount, parseMatch, snap, solveMatch } from './model.ts';

describe('angleGap', () => {
  it('sans tenir compte du sens de l’allumette', () => {
    expect(angleGap(90, 270)).toBe(0);
    expect(angleGap(255, 75)).toBe(0);
    expect(angleGap(10, 350)).toBe(20);
  });
});

describe.skipIf(!realGame)('Match sur de vraies énigmes', () => {
  const all = realGame?.puzzles.filter((p) => p.mechanic === 'Match') ?? [];

  it('les 5 énigmes : autant d’allumettes que de poses, solution dans la limite', () => {
    expect(all).toHaveLength(5);
    for (const p of all) {
      const def = parseMatch(p);
      expect(def.start.length, `énigme ${p.id}`).toBe(def.targets.length);
      expect(checkMatch(def, def.start), `énigme ${p.id} : départ`).toBeNull();
      const sol = solveMatch(def);
      expect(movedCount(def, sol), `énigme ${p.id} : coups`).toBe(def.moves);
      expect(checkMatch(def, sol), `énigme ${p.id}`).toBe(true);
    }
  });

  it('énigme 1 « Paf le chien ! » : deux allumettes, pas trois', () => {
    const def = parseMatch(realPuzzle(1));
    expect(def.moves).toBe(2);
    const sol = solveMatch(def);
    // Une troisième allumette déplacée (même remise presque en place) : refusé.
    const extra = sol.map((p, i) => (i === 0 ? { ...p, x: p.x + 1 } : p));
    expect(checkMatch(def, extra)).toBe(false);
  });

  it('énigme 114 « Petit E » : la pose stricte (2,5 px) est atteinte par aimantation', () => {
    const def = parseMatch(realPuzzle(114));
    const t = def.targets[0];
    if (!t) throw new Error('pose absente');
    const dropped = snap(def, def.start, 0, { x: t.x + 12, y: t.y - 9, angle: t.angle + 15 });
    expect(dropped).toEqual({ x: t.x, y: t.y, angle: t.angle });
    expect(checkMatch(def, [dropped])).toBe(true);
    // Trop loin : pas d'aimantation, réponse fausse.
    const far = snap(def, def.start, 0, { x: t.x + 60, y: t.y, angle: t.angle });
    expect(checkMatch(def, [far])).toBe(false);
  });
});
