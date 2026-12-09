import { describe, expect, it } from 'vitest';
import { REST, spotFor } from './spotlight.ts';

describe('projecteur', () => {
  it('reste au repos quand le pointeur y est', () => {
    expect(spotFor(500, 380, 1000, 1000)).toEqual({ x: REST.x, y: REST.y });
  });

  it('suit le pointeur sans aller jusqu’aux bords', () => {
    const corner = spotFor(0, 0, 1000, 1000);
    expect(corner.x).toBeGreaterThan(0);
    expect(corner.x).toBeLessThan(REST.x);
    const right = spotFor(1000, 380, 1000, 1000);
    expect(right.x).toBeGreaterThan(REST.x);
    expect(right.x).toBeLessThan(100);
  });
});
