import { describe, expect, it } from 'vitest';
import { readDebugFlag } from './debug.ts';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('readDebugFlag', () => {
  it('?debug active et retient, ?debug=0 désactive', () => {
    const store = memoryStore();
    expect(readDebugFlag('', store)).toBe(false);
    expect(readDebugFlag('?debug', store)).toBe(true);
    expect(readDebugFlag('', store)).toBe(true);
    expect(readDebugFlag('?debug=0', store)).toBe(false);
    expect(readDebugFlag('', store)).toBe(false);
  });

  it('stockage indisponible : seul le paramètre compte', () => {
    const broken = {
      getItem: () => {
        throw new Error('refusé');
      },
      setItem: () => {
        throw new Error('refusé');
      },
      removeItem: () => {
        throw new Error('refusé');
      },
    };
    expect(readDebugFlag('?debug=1', broken)).toBe(true);
    expect(readDebugFlag('', broken)).toBe(false);
    expect(readDebugFlag('', null)).toBe(false);
  });
});
