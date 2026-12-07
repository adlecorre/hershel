import { describe, expect, it } from 'vitest';
import { parseHash } from './router.ts';

describe('parseHash', () => {
  it('liste par défaut', () => {
    expect(parseHash('')).toEqual({ name: 'list' });
    expect(parseHash('#/')).toEqual({ name: 'list' });
    expect(parseHash('#/nimporte')).toEqual({ name: 'list' });
  });

  it('énigme', () => {
    expect(parseHash('#/puzzle/12')).toEqual({ name: 'puzzle', id: 12 });
  });
});
