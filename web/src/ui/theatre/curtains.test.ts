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
      // Meilleure de 5 séries : le minimum mesure le dessin, pas la charge de la machine
      // (les tests tournent en parallèle).
      let best = Infinity;
      for (let run = 0; run < 5; run++) {
        const t = performance.now();
        for (let i = 0; i < 40; i++) draw(buf, L, i / 15, openness);
        best = Math.min(best, (performance.now() - t) / 40);
      }
      return best;
    };
    // Mesuré (456×256) : ouvert 3,2 ms, fermé 9,2 ms. Budget d'une image à 60 i/s : 16 ms.
    expect(time(1)).toBeLessThan(8);
    expect(time(0)).toBeLessThan(16);
  });
});
