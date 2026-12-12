import { beforeEach, describe, expect, it } from 'vitest';
import {
  addPlayTime,
  currentValue,
  journal,
  markOpened,
  totalScore,
  failureCount,
  markFailed,
  markSolved,
  continueId,
  attemptedCount,
  recordAnswer,
  resetProgressCache,
  solvedIds,
} from './progress.ts';

describe('progression', () => {
  beforeEach(() => {
    localStorage.clear();
    resetProgressCache();
  });

  it('garde les énigmes résolues dans le navigateur, par jeu', () => {
    markSolved('cv', 12);
    markSolved('cv', 3);
    markSolved('cv', 12);
    expect(localStorage.getItem('hershel:cv:solved')).toBe('[3,12]');
    resetProgressCache();
    expect([...solvedIds('cv')].sort((a, b) => a - b)).toEqual([3, 12]);
    expect(solvedIds('autre').size).toBe(0);
  });

  it('ignore un stockage abîmé', () => {
    localStorage.setItem('hershel:cv:solved', '{pas du json');
    expect(solvedIds('cv').size).toBe(0);
    localStorage.setItem('hershel:cv2:solved', '[1,"x",2.5,4]');
    expect([...solvedIds('cv2')]).toEqual([1, 4]);
  });

  it('compte les échecs, plus après la résolution', () => {
    markFailed('cv', 7);
    markFailed('cv', 7);
    expect(failureCount('cv', 7)).toBe(2);
    resetProgressCache();
    expect(failureCount('cv', 7)).toBe(2);
    markSolved('cv', 7);
    markFailed('cv', 7);
    expect(failureCount('cv', 7)).toBe(2);
    expect(failureCount('cv', 8)).toBe(0);
  });

  it('la valeur baisse à chaque échec, deux fois au plus (opcode 195)', () => {
    const p = [30, 27, 24];
    expect([0, 1, 2, 3, 9].map((f) => currentValue(p, f))).toEqual([30, 27, 24, 24, 24]);
    expect(currentValue([], 1)).toBeUndefined();
  });

  it('carnet : énigmes découvertes, dernière ouverte, temps de jeu, gardés', () => {
    markOpened('g', 12);
    markOpened('g', 3);
    markOpened('g', 12);
    addPlayTime('g', 90_000);
    addPlayTime('g', -5);
    resetProgressCache();
    expect(journal('g')).toEqual({ opened: [3, 12], last: 12, playMs: 90_000 });
    expect(journal('autre')).toEqual({ opened: [], playMs: 0 });
  });

  it('score total : la valeur de chaque énigme résolue, après ses échecs', () => {
    const puzzles = [
      { id: 1, picarats: [30, 27, 24] },
      { id: 2, picarats: [20, 18, 15] },
      { id: 3, picarats: [0, 0, 0] },
      { id: 4 },
    ];
    markFailed('g', 1);
    markSolved('g', 1);
    markSolved('g', 3);
    markSolved('g', 4);
    markFailed('g', 2);
    expect(totalScore('g', puzzles)).toBe(27);
  });

  it('tentées : résolues ou ratées au moins une fois, pas seulement ouvertes', () => {
    markOpened('t', 1);
    expect(attemptedCount('t')).toBe(0);
    markFailed('t', 2);
    markSolved('t', 3);
    markFailed('t', 3);
    markSolved('t', 2);
    expect(attemptedCount('t')).toBe(2);
  });

  it('Continuer : la dernière ouverte, ou la suivante non résolue', () => {
    const puzzles = [{ id: 5 }, { id: 2 }, { id: 9 }, { id: 4 }];
    expect(continueId(puzzles, undefined, new Set())).toBeUndefined();
    expect(continueId(puzzles, 9, new Set([5]))).toBe(9);
    expect(continueId(puzzles, 9, new Set([9, 4]))).toBe(5);
    expect(continueId(puzzles, 2, new Set([2, 9]))).toBe(4);
    expect(continueId(puzzles, 2, new Set([5, 2, 9, 4]))).toBeUndefined();
  });

  it('une énigme résolue ne rapporte plus rien, et ne perd plus rien', () => {
    const puzzles = [{ id: 1, picarats: [30, 27, 24] }];
    markSolved('g', 1);
    expect(totalScore('g', puzzles)).toBe(30);
    markFailed('g', 1);
    markSolved('g', 1);
    expect(totalScore('g', puzzles)).toBe(30);
  });

  it('réponse : le gain de picarats, une seule fois ; la baisse après un échec', () => {
    const puzzles = [
      { id: 1, picarats: [30, 27, 24] },
      { id: 2, picarats: [20, 18, 16] },
    ];
    expect(recordAnswer('g', puzzles, 1, false)).toEqual({
      kind: 'drop',
      drop: { from: 30, to: 27 },
    });
    expect(recordAnswer('g', puzzles, 1, false)).toEqual({
      kind: 'drop',
      drop: { from: 27, to: 24 },
    });
    // Deux baisses au plus : la valeur ne descend plus.
    expect(recordAnswer('g', puzzles, 1, false)).toEqual({ kind: 'drop', drop: null });
    expect(recordAnswer('g', puzzles, 2, true)).toEqual({ kind: 'gain', before: 0, gain: 20 });
    expect(recordAnswer('g', puzzles, 1, true)).toEqual({ kind: 'gain', before: 20, gain: 24 });
    expect(recordAnswer('g', puzzles, 1, true)).toEqual({ kind: 'gain', before: 44, gain: 0 });
  });
});
