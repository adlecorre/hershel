import { beforeEach, describe, expect, it } from 'vitest';
import { lastListHref, listScroll, rememberList } from './list-memory.ts';

describe('mémoire de la liste', () => {
  beforeEach(() => sessionStorage.clear());

  it('reprend la position de la même liste, pas d’une autre', () => {
    expect(listScroll(undefined)).toBe(0);
    rememberList({ kind: 'glisser', y: 1200 });
    expect(listScroll('glisser')).toBe(1200);
    expect(listScroll(undefined)).toBe(0);
  });

  it('ramène à la liste filtrée', () => {
    expect(lastListHref()).toBe('#/enigmes');
    rememberList({ kind: 'glisser', y: 0 });
    expect(lastListHref()).toBe('#/enigmes?type=glisser');
  });
});
