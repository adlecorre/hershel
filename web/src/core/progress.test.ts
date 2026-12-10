import { beforeEach, describe, expect, it } from 'vitest';
import { markSolved, resetProgressCache, solvedIds } from './progress.ts';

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
});
