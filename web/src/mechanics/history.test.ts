import { describe, expect, it } from 'vitest';
import { history } from './history.ts';

describe('history', () => {
  it('rend les états dans l’ordre inverse', () => {
    const h = history<number>();
    h.push(1);
    h.push(2);
    expect(h.pop()).toBe(2);
    expect(h.pop()).toBe(1);
    expect(h.pop()).toBeUndefined();
  });

  it('fusionne les pas de même clé, pas ceux de clés différentes', () => {
    const h = history<number>();
    h.push(0, 'a');
    h.push(1, 'a');
    h.push(2, 'b');
    h.push(3);
    h.push(4);
    expect(h.size).toBe(4);
    expect(h.pop()).toBe(4);
    expect(h.pop()).toBe(3);
    expect(h.pop()).toBe(2);
    expect(h.pop()).toBe(0);
  });

  it('après un retour, un nouveau pas de même clé compte à part', () => {
    const h = history<number>();
    h.push(0, 'a');
    h.push(1, 'b');
    h.pop();
    h.push(5, 'a');
    expect(h.size).toBe(2);
    h.clear();
    expect(h.size).toBe(0);
  });
});
