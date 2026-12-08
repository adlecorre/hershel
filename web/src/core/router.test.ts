import { describe, expect, it } from 'vitest';
import { hrefFor, parseHash } from './router.ts';

describe('parseHash', () => {
  it('liste par défaut', () => {
    expect(parseHash('')).toEqual({ name: 'list' });
    expect(parseHash('#/')).toEqual({ name: 'list' });
    expect(parseHash('#/nimporte')).toEqual({ name: 'list' });
  });

  it('liste filtrée par façon de jouer', () => {
    expect(parseHash('#/?type=glisser')).toEqual({ name: 'list', kind: 'glisser' });
    expect(hrefFor.list('qcm')).toBe('#/?type=qcm');
    expect(hrefFor.list()).toBe('#/');
  });

  it('énigme', () => {
    expect(parseHash('#/puzzle/12')).toEqual({ name: 'puzzle', id: 12 });
  });
});
