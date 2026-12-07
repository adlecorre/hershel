import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../../core/data.ts';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  checkTile,
  parseTile,
  place,
  rotateSlot,
  solveTile,
  startPlacement,
  type TileDef,
} from './model.ts';

const parse = (p: Puzzle) => parseTile(p, (name) => realGame?.sprites?.[name]);

/** Chiffres lus dans les emplacements (tuile n -> chiffre de son image). */
function digits(def: TileDef, puzzle: Puzzle, slot: (number | null)[]): string {
  const value = (t: number) => String(puzzle.params.filter((x) => x.op === 115)[t]?.args[3]);
  return def.slots.map((_, s) => value(slot.indexOf(s))).join('');
}

describe.skipIf(!realGame)('Tile sur de vraies énigmes', () => {
  const all = realGame?.puzzles.filter((p) => p.mechanic === 'Tile') ?? [];

  it('les 9 énigmes : images trouvées, solutions complètes et acceptées', () => {
    expect(all).toHaveLength(9);
    for (const p of all) {
      const def = parse(p);
      expect(
        def.tiles.every((t) => t.frame),
        `énigme ${p.id} : images`,
      ).toBe(true);
      expect(def.solutions.length, `énigme ${p.id}`).toBeGreaterThan(0);
      for (const sol of def.solutions) {
        const used = sol.slot.filter((s) => s >= 0);
        expect(new Set(used).size, `énigme ${p.id} : emplacements distincts`).toBe(
          def.slots.length,
        );
      }
      expect(checkTile(def, solveTile(def)), `énigme ${p.id}`).toBe(true);
    }
  });

  it('énigme 34 « 33 333 » : les deux solutions donnent bien 33 333', () => {
    const p = realPuzzle(34);
    const def = parse(p);
    expect(def.solutions).toHaveLength(2);
    for (const sol of def.solutions) {
      const d = digits(def, p, sol.slot);
      expect(Number(d.slice(0, 5)) - Number(d.slice(5))).toBe(33333);
    }
  });

  it('énigme 34 : emplacement vide = pas de réponse ; mauvais chiffres = faux', () => {
    const def = parse(realPuzzle(34));
    let pl = startPlacement(def);
    expect(checkTile(def, pl)).toBeNull();
    def.tiles.forEach((t) => (pl = place(pl, t.index, t.index)));
    expect(checkTile(def, pl)).toBe(false); // 12345 - 6789
  });

  it('énigme 131 « Éclats de vase » : le morceau intrus reste dehors', () => {
    const def = parse(realPuzzle(131));
    expect(def.tiles).toHaveLength(9);
    expect(def.slots).toHaveLength(8);
    const sol = solveTile(def);
    expect(sol.slot[8]).toBeNull();
    // Poser l'intrus à la place d'un vrai morceau : faux.
    expect(checkTile(def, place(sol, 8, 0))).toBe(false);
  });

  it('énigme 116 « Splendeur » : échanges et quarts de tour', () => {
    const def = parse(realPuzzle(116));
    expect(def.inPlace).toBe(true);
    expect(def.rotateZones).toHaveLength(4);
    let pl = startPlacement(def);
    expect(checkTile(def, pl)).toBe(false);
    // Solution : tuile 0 -> 1, 1 -> 2, 2 -> 0, 3 -> 3 ; tuiles 2 et 3 retournées.
    pl = place(pl, 0, 1); // échange 0 et 1
    pl = place(pl, 0, 2); // tuile 0 en 2, l'ancienne tuile 2 va en 1... à remettre
    pl = place(pl, 2, 0);
    pl = place(pl, 0, 1);
    expect(pl.slot).toEqual([1, 2, 0, 3]);
    expect(checkTile(def, pl)).toBe(false); // orientations manquantes
    pl = rotateSlot(rotateSlot(pl, 0), 0);
    pl = rotateSlot(rotateSlot(pl, 3), 3);
    expect(checkTile(def, pl)).toBe(true);
  });
});
