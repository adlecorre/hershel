import { describe, expect, it } from 'vitest';
import {
  CAMERA,
  FRAMING,
  FULL,
  cameraZoom,
  fitFrame,
  framing,
  placeStrip,
  schedule,
  stepAt,
  zoomed,
} from './stage.ts';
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

  it("cadre l'image entière, centrée, posée en bas", () => {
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

  // Zones mesurées par le pipeline sur la réussite de Layton (generated/, 11/12/2026).
  it('cadre un plan sur le personnage en largeur', () => {
    const f = framing([
      [0.3112, 0.3369, 0.3398, 0.5476],
      [0.3281, 0.3348, 0.3177, 0.5505],
      [0.3346, 0.3348, 0.3073, 0.5505],
    ]);
    expect(f.top).toBeCloseTo(0.3348 - FRAMING.pad);
    expect(f.top + f.height).toBeCloseTo(0.8853 + FRAMING.pad);
    expect(f.cx).toBeCloseTo((0.3112 + 0.651) / 2);
    // La bande remplit la hauteur de l'écran, le personnage au milieu.
    const b = placeStrip(1920, 1080, 768 / 1386, f);
    expect(b.h).toBe(1080);
    expect(b.x + f.cx * b.w).toBeCloseTo(960);
    // Une fois et demie l'image entière (1080 × 768 / 1386 = 598 px de large).
    expect(b.w / 598).toBeCloseTo(1.56, 1);
  });

  it("garde le visage et la main sur la pose finale, sans le flou d'entrée", () => {
    const f = framing([
      [0, 0, 1, 1],
      [0.0664, 0.0361, 0.9336, 0.9639],
      [0.099, 0.0722, 0.8945, 0.9278],
      [0.1094, 0.0851, 0.8646, 0.9149],
    ]);
    expect(f.top).toBeCloseTo(0);
    expect(f.height).toBeCloseTo(FRAMING.maxSpan);
    // Sans zone mesurée (données anciennes) : l'image entière.
    expect(framing([undefined, [0, 0, 1, 1]])).toEqual(FULL);
  });
});
