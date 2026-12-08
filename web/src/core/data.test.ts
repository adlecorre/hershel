import { describe, expect, it } from 'vitest';
import { gameBase } from './data.ts';

describe('gameBase', () => {
  it('donne une URL absolue, utilisable depuis une variable CSS', () => {
    const base = gameBase('curious-village', 'https://exemple.github.io/layton/#/puzzle/30');
    expect(base).toMatch(/^https:\/\/exemple\.github\.io\/.*curious-village\/$/);
    // Le fragment de la route ne s'y retrouve pas.
    expect(base).not.toContain('#');
  });
});
