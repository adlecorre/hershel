import { describe, expect, it } from 'vitest';
import { hrefFor, isScene, parseHash, stageOf } from './router.ts';

describe('parseHash', () => {
  it('accueil par défaut', () => {
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#/')).toEqual({ name: 'home' });
    expect(parseHash('#/nimporte')).toEqual({ name: 'home' });
  });

  it('plans de la scène', () => {
    expect(parseHash(hrefFor.games())).toEqual({ name: 'games' });
    expect(parseHash(hrefFor.credits())).toEqual({ name: 'credits' });
    expect(isScene({ name: 'games' })).toBe(true);
    expect(isScene({ name: 'list' })).toBe(false);
  });

  it('liste, filtrée ou non par façon de jouer', () => {
    expect(parseHash('#/enigmes')).toEqual({ name: 'list' });
    expect(parseHash('#/enigmes?type=glisser')).toEqual({ name: 'list', kind: 'glisser' });
    expect(hrefFor.list('qcm')).toBe('#/enigmes?type=qcm');
    expect(hrefFor.list()).toBe('#/enigmes');
  });

  it('énigme', () => {
    expect(parseHash('#/puzzle/12')).toEqual({ name: 'puzzle', id: 12 });
  });

  it('décor : scène, page entre les rideaux, énigme seule', () => {
    expect(stageOf({ name: 'credits' })).toBe('scene');
    expect(stageOf({ name: 'list' })).toBe('page');
    expect(stageOf({ name: 'puzzle', id: 3 })).toBe('bare');
  });

  it('page de test du jugement, hors de la scène', () => {
    expect(parseHash(hrefFor.judgementLab())).toEqual({ name: 'judgement-lab' });
    expect(isScene({ name: 'judgement-lab' })).toBe(false);
    expect(parseHash(hrefFor.soundLab())).toEqual({ name: 'sound-lab' });
  });
});
