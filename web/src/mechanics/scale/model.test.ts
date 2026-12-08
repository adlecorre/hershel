import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  canWeigh,
  checkScale,
  drawSecret,
  move,
  parseScale,
  startState,
  weigh,
  type ScaleState,
  type Secret,
} from './model.ts';

/** Pose les poids (numéros 1..n) sur un plateau. */
const put = (s: ScaleState, side: 'left' | 'right', ...weights: number[]) =>
  weights.reduce((acc, w) => move(acc, w - 1, side), s);

describe.skipIf(!realGame)('Scale sur de vraies énigmes', () => {
  it('11 : 8 poids, 2 pesées, plus léger ; 29 : 12 poids, 3 pesées, sens inconnu', () => {
    expect(parseScale(realPuzzle(11))).toEqual({ count: 8, weighings: 2, maybeHeavier: false });
    expect(parseScale(realPuzzle(29))).toEqual({ count: 12, weighings: 3, maybeHeavier: true });
  });

  it('tirage : un poids valide ; plus léger seulement pour la 11', () => {
    const d11 = parseScale(realPuzzle(11));
    for (const r of [0, 0.5, 0.999]) {
      const s = drawSecret(d11, () => r);
      expect(s.odd).toBeGreaterThanOrEqual(0);
      expect(s.odd).toBeLessThan(8);
      expect(s.delta).toBe(-1);
    }
    expect(drawSecret(parseScale(realPuzzle(29)), () => 0.1).delta).toBe(1);
  });

  it('11 : la méthode du texte (3 contre 3, puis 1 contre 1) trouve le poids léger', () => {
    const def = parseScale(realPuzzle(11));
    const secret: Secret = { odd: 6, delta: -1 }; // poids n° 7
    let s = put(startState(def), 'left', 1, 2, 3);
    s = put(s, 'right', 4, 5, 6);
    s = weigh(def, s, secret);
    expect(s.tilt).toBe('level'); // le léger est le 7 ou le 8
    s = move(move(move(s, 0, 'table'), 1, 'table'), 2, 'table');
    s = move(move(move(s, 3, 'table'), 4, 'table'), 5, 'table');
    s = put(s, 'left', 7);
    s = put(s, 'right', 8);
    s = weigh(def, s, secret);
    expect(s.tilt).toBe('right'); // le 8 est plus lourd : le 7 est le léger
    expect(canWeigh(def, s)).toBe(false);
    expect(weigh(def, s, secret)).toBe(s); // plus de pesée
    expect(checkScale(s, secret)).toBeNull();
    expect(checkScale(move(s, 6, 'answer'), secret)).toBe(true);
    expect(checkScale(move(s, 7, 'answer'), secret)).toBe(false);
  });

  it('29 : poids plus lourd, et la case Réponse ne tient qu’un poids', () => {
    const def = parseScale(realPuzzle(29));
    const secret: Secret = { odd: 0, delta: 1 };
    const s = weigh(def, put(put(startState(def), 'left', 1), 'right', 2), secret);
    expect(s.tilt).toBe('left');
    // Bouger un poids remet la balance à l'équilibre.
    expect(move(s, 4, 'left').tilt).toBe('level');
    const a = move(move(s, 2, 'answer'), 5, 'answer');
    expect(a.places[2]).toBe('table');
    expect(a.places[5]).toBe('answer');
  });
});
