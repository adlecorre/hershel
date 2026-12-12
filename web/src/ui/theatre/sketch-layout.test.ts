import { describe, expect, it } from 'vitest';
import {
  COLS,
  MAX_SKETCHES,
  ROWS,
  cellCenter,
  freeCells,
  placeSketches,
  seeded,
  sketchBox,
} from './sketch-layout.ts';

const AREA = { x: 0, y: 0, w: 2400, h: 1800 }; // positions tous les 50 px (centres 25, 75…)
const SIZE = 100;

describe('freeCells', () => {
  const at = (col: number, row: number) => row * COLS + col;

  it('garde les positions où le croquis tient entier, loin des obstacles', () => {
    const board = { x: 800, y: 600, w: 800, h: 600 };
    const free = freeCells(AREA, [board], SIZE);
    // Centre (75, 75) : le carré de 25 à 125 tient, en taille normale.
    expect(free.get(at(1, 1))).toBe(1);
    // Centre (25, 25) : même le plus petit croquis dépasse du bord.
    expect(free.has(at(0, 0))).toBe(false);
    // Au milieu du plateau : pris.
    expect(free.has(at(23, 17))).toBe(false);
    // Centre x = 725 : carré de 675 à 775, à 25 px du plateau, libre.
    expect(free.get(at(14, 17))).toBe(1);
    // Centre x = 775 : même réduit, le carré touche la marge du plateau.
    expect(free.has(at(15, 17))).toBe(false);
  });

  it('une bande étroite reçoit un croquis plus petit', () => {
    const below = { x: 0, y: 130, w: 2400, h: 1670 };
    const free = freeCells(AREA, [below], SIZE);
    // Centre y = 75 : taille normale jusqu’à 125 (+ marge 8 > 130) ; à 0,8, jusqu’à 115.
    expect(free.get(at(5, 1))).toBe(0.8);
    expect(free.has(at(5, 3))).toBe(false);
  });

  it('les positions suivent la taille de l’écran', () => {
    expect(cellCenter(at(1, 1), AREA)).toEqual({ x: 75, y: 75 });
    expect(sketchBox(at(1, 1), AREA, 60)).toEqual({ x: 45, y: 45, w: 60, h: 60 });
  });
});

describe('placeSketches', () => {
  const all = new Map(Array.from({ length: COLS * ROWS }, (_, i) => [i, 1] as const));
  const place = (
    prev: Parameters<typeof placeSketches>[0],
    free: Map<number, number>,
    seed: number,
  ) => placeSketches(prev, free, 7, 18, seeded(seed), AREA, SIZE);

  it('remplit jusqu’au maximum, croquis espacés, délais étalés', () => {
    const slots = place([], all, 42);
    expect(slots).toHaveLength(MAX_SKETCHES);
    for (const a of slots) {
      for (const b of slots) {
        if (a === b) continue;
        const [p, q] = [cellCenter(a.cell, AREA), cellCenter(b.cell, AREA)];
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(SIZE * 1.5);
      }
    }
    expect(new Set(slots.map((s) => s.delay)).size).toBe(MAX_SKETCHES);
    expect(slots.every((s) => s.sketch < 7 && Math.abs(s.tilt) <= 12 && s.scale === 1)).toBe(true);
  });

  it('chaque dessin sert avant qu’un autre ne revienne', () => {
    const slots = place([], all, 9);
    expect(new Set(slots.slice(0, 7).map((s) => s.sketch)).size).toBe(7);
  });

  it('garde en place les croquis dont la position reste libre', () => {
    const first = place([], all, 1);
    const lost = first[0]?.cell ?? -1;
    const free = new Map(all);
    free.delete(lost);
    const second = place(first, free, 2);
    for (const s of first.slice(1)) expect(second).toContainEqual(s);
    expect(second.some((s) => s.cell === lost)).toBe(false);
  });

  it('même énigme, même tirage ; sans croquis, rien', () => {
    expect(place([], all, 5)).toEqual(place([], all, 5));
    expect(placeSketches([], all, 0, 18, seeded(5), AREA, SIZE)).toEqual([]);
  });
});
