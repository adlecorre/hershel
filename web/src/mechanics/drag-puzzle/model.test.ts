import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../../core/data.ts';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkDrag, parseDrag, solveDrag, startPositions, type DragDef } from './model.ts';

/** Taille de chaque objet, lue dans la vraie planche de sprites. */
function sizes(def: DragDef) {
  return def.pieces.map((p) => {
    const sheet = p.sprite ? realGame?.sprites?.[p.sprite] : undefined;
    const f = sheet?.frames[sheet.animations[p.animation]?.[0] ?? -1];
    return { w: f?.width ?? 0, h: f?.height ?? 0 };
  });
}

const parse = (p: Puzzle) => parseDrag(p);

describe.skipIf(!realGame)('Drag Puzzle sur de vraies énigmes', () => {
  it('les 3 énigmes : autant d’objets que de cibles, solution acceptée, départ sans réponse', () => {
    for (const [id, n, r] of [
      [111, 1, 35],
      [132, 2, 30],
      [162, 4, 45],
    ] as const) {
      const def = parse(realPuzzle(id));
      const s = sizes(def);
      expect(def.pieces.length, `énigme ${id}`).toBe(n);
      expect(def.targets.length, `énigme ${id}`).toBe(n);
      expect(def.radius, `énigme ${id}`).toBe(r);
      expect(
        s.every((x) => x.w > 0),
        `énigme ${id} : sprites`,
      ).toBe(true);
      expect(checkDrag(def, startPositions(def), s), `énigme ${id}`).toBeNull();
      expect(checkDrag(def, solveDrag(def, s), s), `énigme ${id}`).toBe(true);
    }
  });

  it('énigme 162 : œufs interchangeables ; un œuf hors tolérance = faux', () => {
    const def = parse(realPuzzle(162));
    const s = sizes(def);
    const sol = solveDrag(def, s);
    // Les deux premiers œufs échangés : toujours juste.
    const swapped = [sol[1], sol[0], sol[2], sol[3]].filter((p) => p !== undefined);
    expect(checkDrag(def, swapped, s)).toBe(true);
    // Un œuf décalé de 46 px (tolérance 45) : faux.
    const off = sol.map((p, i) => (i === 3 ? { x: p.x + 46, y: p.y } : p));
    expect(checkDrag(def, off, s)).toBe(false);
    const near = sol.map((p, i) => (i === 3 ? { x: p.x + 44, y: p.y } : p));
    expect(checkDrag(def, near, s)).toBe(true);
  });

  it('énigme 132 : deux pièces sur le même œil ne couvrent pas l’autre', () => {
    const def = parse(realPuzzle(132));
    const s = sizes(def);
    const sol = solveDrag(def, s);
    const first = sol[0];
    if (!first) throw new Error('solution vide');
    expect(checkDrag(def, [first, first], s)).toBe(false);
  });
});
