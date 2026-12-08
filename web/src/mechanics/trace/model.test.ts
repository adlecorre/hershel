import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkTrace, contains, parseTrace, solveTrace, type Point } from './model.ts';

/** Cercle de rayon r autour de c, en 24 points. */
const circle = (c: Point, r: number): Point[] =>
  Array.from({ length: 24 }, (_, k) => ({
    x: c.x + r * Math.cos((k / 24) * 2 * Math.PI),
    y: c.y + r * Math.sin((k / 24) * 2 * Math.PI),
  }));

it('contains : carré', () => {
  const sq = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
  expect(contains(sq, { x: 5, y: 5 })).toBe(true);
  expect(contains(sq, { x: 15, y: 5 })).toBe(false);
});

describe.skipIf(!realGame)('Trace sur de vraies énigmes', () => {
  it('21 et 22 : points lus, solution acceptée, tracé trop court sans réponse', () => {
    for (const [id, inside, outside] of [
      [21, 4, 4],
      [22, 5, 5],
    ] as const) {
      const def = parseTrace(realPuzzle(id));
      expect(def.inside.length, `énigme ${id}`).toBe(inside);
      expect(def.outside.length, `énigme ${id}`).toBe(outside);
      expect(def.color).toBe('rgb(255, 0, 0)');
      expect(checkTrace(def, solveTrace(def)), `énigme ${id}`).toBe(true);
      expect(checkTrace(def, [{ x: 1, y: 1 }])).toBeNull();
    }
  });

  it('22 : un cercle lâche autour de l’étoile est juste, un cercle trop grand est faux', () => {
    const def = parseTrace(realPuzzle(22));
    const c = def.center ?? { x: 0, y: 0 };
    // Points à entourer à ~45 px du centre, points exclus à plus de 100 px.
    expect(checkTrace(def, circle(c, 70))).toBe(true);
    expect(checkTrace(def, circle(c, 140))).toBe(false);
    expect(checkTrace(def, circle(c, 20))).toBe(false);
  });
});
