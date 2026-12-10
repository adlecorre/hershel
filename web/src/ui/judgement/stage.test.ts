import { describe, expect, it } from 'vitest';
import { CAMERA, cameraZoom, fitFrame, schedule, stepAt, zoomed } from './stage.ts';
import type { Step } from './timeline.ts';

// Forme de la séquence du jeu : plans qui sortent du noir, noirs entre eux, carte.
const steps: Step[] = [
  { frame: 'a1', ms: 100, fadeIn: 40 },
  { frame: 'a2', ms: 100 },
  { ms: 50 },
  { frame: 'b1', ms: 100, fadeIn: 40 },
  { frame: 'b2', ms: 200 },
  { ms: 0 },
  { frame: 'card', ms: 0, card: true },
];

describe('mise en scène du jugement', () => {
  it('découpe la séquence en plans et repère la pose finale', () => {
    const t = schedule(steps);
    expect(t.map((x) => x.start)).toEqual([0, 100, 200, 250, 350, 550, 550]);
    expect(t[1]).toMatchObject({ shotStart: 0, shotEnd: 200, lastShot: false });
    expect(t[4]).toMatchObject({ shotStart: 250, shotEnd: 550, lastShot: true });
  });

  it("trouve l'étape affichée à un instant donné", () => {
    const t = schedule(steps);
    expect(stepAt(t, 0)).toBe(0);
    expect(stepAt(t, 99)).toBe(0);
    expect(stepAt(t, 260)).toBe(3);
    // Étape de durée nulle : la carte prend la main tout de suite.
    expect(stepAt(t, 550)).toBe(6);
  });

  it("cadre l'image en hauteur sous le lambrequin, centrée", () => {
    const b = fitFrame(1366, 768, 768, 1386, 100);
    expect(b.h).toBeCloseTo(668);
    expect(b.y).toBeCloseTo(100);
    expect(b.x + b.w / 2).toBeCloseTo(683);
    // Téléphone : posée en bas.
    const m = fitFrame(390, 844, 768, 1386);
    expect(m.y + m.h).toBeCloseTo(844);
  });

  it('avance doucement la caméra, plus sur la pose finale', () => {
    const t = schedule(steps);
    const first = t[0];
    const last = t[4];
    if (!first || !last) throw new Error('plans absents');
    expect(cameraZoom(0, first)).toBe(1);
    expect(cameraZoom(200, first)).toBeCloseTo(1 + CAMERA.push);
    expect(cameraZoom(550, last)).toBeCloseTo(1 + CAMERA.finalPush);
    const z = zoomed({ x: 0, y: 0, w: 100, h: 200 }, 1.1);
    expect(z.w).toBeCloseTo(110);
    expect(z.x).toBeCloseTo(-5);
  });
});
