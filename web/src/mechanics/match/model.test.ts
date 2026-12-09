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

  it('énigme 114 « Petit E » : pose stricte (2,5 px) atteinte sans aimant, à 15 px près', () => {
    const def = parseMatch(realPuzzle(114));
    const t = def.targets[0];
    if (!t) throw new Error('pose absente');
    // Lâchée à 13 px : pas d'aimant vers la solution, mais la tolérance minimale suffit.
    const dropped = snap(def, def.start, 0, { x: t.x + 12, y: t.y - 5, angle: t.angle });
    expect(dropped).toEqual({ x: t.x + 12, y: t.y - 5, angle: t.angle });
    expect(checkMatch(def, [dropped])).toBe(true);
    // Mauvais angle ou trop loin : faux.
    expect(checkMatch(def, [{ ...dropped, angle: t.angle + 15 }])).toBe(false);
    const far = snap(def, def.start, 0, { x: t.x + 60, y: t.y, angle: t.angle });
    expect(checkMatch(def, [far])).toBe(false);
  });

  it('l’aimant ne ramène qu’à la pose de départ, jamais vers la solution', () => {
    for (const id of [1, 25, 113, 114, 119]) {
      const def = parseMatch(realPuzzle(id));
      def.start.forEach((s, i) => {
        const back = snap(def, def.start, i, { x: s.x + 10, y: s.y - 8, angle: s.angle });
        expect(back).toEqual(s);
      });
      for (const t of def.targets) {
        const near = { x: t.x + 10, y: t.y - 8, angle: t.angle };
        // L'allumette 0 lâchée près d'une pose attendue reste où elle est (sauf si
        // cette pose est aussi sa pose de départ).
        const s0 = def.start[0];
        if (s0 && Math.hypot(s0.x - near.x, s0.y - near.y) <= 25) continue;
        expect(snap(def, def.start, 0, near)).toEqual(near);
      }
    }
  });
});
