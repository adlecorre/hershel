import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkAnswers, normalize, parseDrawInput } from './model.ts';

describe('normalize', () => {
  it('espaces, casse et chiffres pleine chasse', () => {
    expect(normalize(' 5 9 ')).toBe('59');
    expect(normalize('M')).toBe('m');
    expect(normalize('５９')).toBe('59');
  });
});

describe.skipIf(!realGame)('Draw Input2 sur de vraies énigmes', () => {
  it('toutes les énigmes Draw Input2 ont au moins un champ avec réponse', () => {
    const all = realGame?.puzzles.filter((p) => p.mechanic === 'Draw Input2') ?? [];
    expect(all).toHaveLength(65);
    for (const p of all) {
      expect(parseDrawInput(p).fields.length, `énigme ${p.id}`).toBeGreaterThan(0);
    }
  });

  it('énigme 2 « Dans le Petri » : 59', () => {
    const def = parseDrawInput(realPuzzle(2));
    expect(def.mode).toBe('digits');
    expect(checkAnswers(def, ['59'])).toBe(true);
    expect(checkAnswers(def, ['059'])).toBe(true);
    expect(checkAnswers(def, ['58'])).toBe(false);
    expect(checkAnswers(def, [''])).toBe(false);
  });

  it('énigme 33 « 1 000 fois » : réponse en lettres', () => {
    const def = parseDrawInput(realPuzzle(33));
    expect(def.mode).toBe('letters');
    expect(checkAnswers(def, ['M'])).toBe(true);
    expect(checkAnswers(def, ['n'])).toBe(false);
  });

  it('énigme 60 « Equations mystère » : 2368', () => {
    const def = parseDrawInput(realPuzzle(60));
    expect(checkAnswers(def, ['2368'])).toBe(true);
    expect(checkAnswers(def, ['2369'])).toBe(false);
  });

  it('énigme 105 « Affaires de famille » : deux champs positionnés', () => {
    const def = parseDrawInput(realPuzzle(105));
    expect(def.fields).toHaveLength(2);
    expect(def.fields[0]?.position).toEqual({ x: 153, y: 391 });
    expect(checkAnswers(def, ['6', '6'])).toBe(true);
    expect(checkAnswers(def, ['6', '5'])).toBe(false);
    expect(checkAnswers(def, ['6'])).toBe(false);
  });
});
