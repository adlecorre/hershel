import { describe, expect, it } from 'vitest';
import { realGame } from '../test/real-data.ts';
import { KINDS, findKind, kindOf } from './kinds.ts';

describe('kinds', () => {
  it('identifiants uniques, un moteur dans une seule façon de jouer', () => {
    expect(new Set(KINDS.map((k) => k.id)).size).toBe(KINDS.length);
    const all = KINDS.flatMap((k) => k.mechanics);
    expect(new Set(all).size).toBe(all.length);
    expect(kindOf('Slide Puzzle 2').id).toBe('glisser');
    expect(kindOf('Inconnue').id).toBe('autre');
    expect(findKind('qcm')?.label).toBe('QCM');
    expect(findKind('nimporte')).toBeUndefined();
  });

  it.skipIf(!realGame)('toutes les énigmes du jeu ont une façon de jouer connue', () => {
    const unknown = realGame?.puzzles.filter((p) => kindOf(p.mechanic).id === 'autre') ?? [];
    expect(unknown.map((p) => p.mechanic)).toEqual([]);
  });
});
