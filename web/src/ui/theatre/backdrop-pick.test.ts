import { describe, expect, it } from 'vitest';
import { pickBackdrop } from './backdrop-pick.ts';

describe('fond tiré au hasard', () => {
  const list = ['a', 'b', 'c'];

  it('tire un fond de la liste, bornes comprises', () => {
    expect(pickBackdrop(list, 'x', () => 0)).toBe('a');
    expect(pickBackdrop(list, 'x', () => 0.5)).toBe('b');
    expect(pickBackdrop(list, 'x', () => 0.9999)).toBe('c');
  });

  it('sans liste, le fond unique', () => {
    expect(pickBackdrop(undefined, 'x')).toBe('x');
    expect(pickBackdrop([], 'x')).toBe('x');
  });
});
