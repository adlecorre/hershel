import { describe, expect, it } from 'vitest';
import { draw, layoutFor } from './curtains.tsx';

describe('rideaux en pixel art', () => {
  it('ouverts, le centre de la scène reste libre ; fermés, tout est couvert', () => {
    const L = layoutFor(1366, 768);
    const buf = new Uint32Array(L.w * L.h);
    const at = (x: number, y: number) => buf[Math.floor(y) * L.w + Math.floor(x)] ?? 0;
    draw(buf, L, 3.2, 1);
    expect(at(L.w / 2, L.h / 2)).toBe(0);
    expect(at(1, L.h / 2)).not.toBe(0);
    expect(at(L.w - 2, L.h / 2)).not.toBe(0);
    expect(at(L.w / 2, 1)).not.toBe(0); // lambrequin
    draw(buf, L, 3.2, 0);
    expect(at(L.w / 2, L.h / 2)).not.toBe(0);
  });

  it('coût d’une image (mesuré, noté dans le commit)', () => {
    const L = layoutFor(1366, 768);
    const buf = new Uint32Array(L.w * L.h);
    const time = (openness: number) => {
      for (let i = 0; i < 20; i++) draw(buf, L, i / 15, openness);
      const t = performance.now();
      for (let i = 0; i < 200; i++) draw(buf, L, i / 15, openness);
      return (performance.now() - t) / 200;
    };
    // Mesuré (456×256) : ouvert 1,3 ms, fermé 7,3 ms. Budget d'une image à 60 i/s : 16 ms.
    expect(time(1)).toBeLessThan(8);
    expect(time(0)).toBeLessThan(16);
  });
});
