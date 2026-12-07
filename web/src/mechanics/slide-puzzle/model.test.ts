import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../../core/data.ts';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  canStep,
  checkSlide,
  isSolved,
  parseSlide,
  solveSlide,
  startPositions,
  step,
} from './model.ts';

const sheetOf = (name: string) => realGame?.sprites?.[name];
const parse = (p: Puzzle) => parseSlide(p, sheetOf);

describe.skipIf(!realGame)('Slide Puzzle sur de vraies énigmes', () => {
  const all = realGame?.puzzles.filter((p) => p.mechanic.startsWith('Slide Puzzle')) ?? [];

  it('les 13 énigmes : pièces dimensionnées, départ non résolu, solution trouvée', () => {
    expect(all).toHaveLength(13);
    for (const p of all) {
      const def = parse(p);
      expect(
        def.pieces.every((piece) => piece.frame),
        `énigme ${p.id} : images`,
      ).toBe(true);
      expect(isSolved(def, startPositions(def)), `énigme ${p.id} : départ`).toBe(false);
      const t0 = performance.now();
      const found = solveSlide(def);
      expect(found, `énigme ${p.id} : solvable`).not.toBeNull();
      if (!found) continue;
      expect(checkSlide(def, found.end)).toBe(true);
      // Rejouer les déplacements un par un : chacun doit être permis.
      let pos = startPositions(def);
      for (const m of found.moves) {
        expect(canStep(def, pos, m.piece, m.dx, m.dy), `énigme ${p.id}`).toBe(true);
        pos = step(pos, m.piece, m.dx, m.dy);
      }
      expect(isSolved(def, pos)).toBe(true);
      expect(performance.now() - t0, `énigme ${p.id} : durée`).toBeLessThan(10_000);
    }
  }, 60_000);

  it('énigme 80 « Embouteillages » : voitures sur un seul axe, sortie par la droite', () => {
    const def = parse(realPuzzle(80));
    const pos = startPositions(def);
    const car = def.pieces.findIndex((p) => p.name === 'car');
    expect(def.pieces[car]).toMatchObject({ w: 2, h: 1, axis: 'h' });
    expect(canStep(def, pos, car, 0, 1)).toBe(false); // pas de côté
    const truck = def.pieces.findIndex((p) => p.name === 'carv1');
    expect(canStep(def, pos, truck, 1, 0)).toBe(false);
  });

  it('énigme 136 « Fuite royale » : seul le roi passe la sortie', () => {
    const def = parse(realPuzzle(136));
    const king = def.pieces.find((p) => p.name === 'hako_big');
    expect(king).toMatchObject({ w: 2, h: 2, group: 1 });
    expect([...(def.walls.get(1 * def.cols + 5) ?? [])]).toEqual([1]);
    expect([...(def.walls.get(0 * def.cols + 5) ?? [])]).toEqual([]);
  });

  it('énigme 98 « Ver pomme » : taquin, chaque tuile a sa case', () => {
    const def = parse(realPuzzle(98));
    expect(def.pieces.map((p) => p.name)).toEqual(['8', '2', '3', '4', '7', '6', '5', '1']);
    expect(def.pieces[0]?.target).toEqual({ x: 2, y: 2 });
    const pos = startPositions(def);
    // La case vide est (1,2) : la tuile « 7 » (1,1) peut y descendre.
    expect(canStep(def, pos, 4, 0, 1)).toBe(true);
    expect(checkSlide(def, step(pos, 4, 0, 1))).toBeNull();
  });
});
