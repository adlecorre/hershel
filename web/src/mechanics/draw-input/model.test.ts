import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  checkAnswers,
  frameBox,
  frameVariant,
  frameWidth,
  normalize,
  parseDrawInput,
} from './model.ts';

describe('normalize', () => {
  it('espaces, casse et chiffres pleine chasse', () => {
    expect(normalize(' 5 9 ')).toBe('59');
    expect(normalize('M')).toBe('m');
    expect(normalize('５９')).toBe('59');
  });
});

describe('cadre de réponse du jeu', () => {
  it('la plus petite variante qui suffit, largeurs de la planche (120 à 344 px)', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(frameVariant)).toEqual([1, 2, 3, 4, 6, 6, 8, 8, 8]);
    expect(frameWidth(1)).toBe(120);
    expect(frameWidth(3)).toBe(184);
    expect(frameWidth(8)).toBe(344);
  });

  it('positions prédéfinies : coins de la scène, ancrés à gauche ou à droite', () => {
    const field = (preset: number) => ({ index: 0, preset, length: 3, answer: '123' });
    expect(frameBox(field(-1))).toEqual({ x: 80, y: 50, width: 184, height: 74 });
    expect(frameBox(field(-2))).toEqual({ x: 688 - 184, y: 50, width: 184, height: 74 });
    expect(frameBox(field(-4))).toEqual({ x: 688 - 184, y: 378, width: 184, height: 74 });
    expect(frameBox(field(-5)).x).toBe(384 - 92);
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
    expect(def.fields[0]?.preset).toBe(-1);
    expect(def.mode).toBe('digits');
    expect(checkAnswers(def, ['59'])).toBe(true);
    expect(checkAnswers(def, ['059'])).toBe(true);
    expect(checkAnswers(def, ['58'])).toBe(false);
    expect(checkAnswers(def, [''])).toBeNull();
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
    // Position explicite : le jeu remonte le cadre de 16 px.
    const first = def.fields[0];
    if (first) expect(frameBox(first)).toMatchObject({ x: 153, y: 375 });
    expect(checkAnswers(def, ['6', '6'])).toBe(true);
    expect(checkAnswers(def, ['6', '5'])).toBe(false);
    expect(checkAnswers(def, ['6'])).toBeNull();
  });
});
