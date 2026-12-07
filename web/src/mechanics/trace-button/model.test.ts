import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  checkTrace,
  insideStroke,
  parseTrace,
  pickTarget,
  type Point,
  type Target,
} from './model.ts';

/** Cercle tracé à la main (polygone de 24 points) autour d'un centre. */
function loop(cx: number, cy: number, r: number): Point[] {
  return Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
}

const target = (index: number, x: number, y: number, correct = false): Target => ({
  index,
  x,
  y,
  r: 30,
  correct,
});

describe('pickTarget', () => {
  const targets = [target(0, 100, 100, true), target(1, 300, 100)];

  it('cible entourée', () => {
    expect(pickTarget(targets, loop(100, 100, 40))?.index).toBe(0);
    expect(pickTarget(targets, loop(300, 100, 40))?.index).toBe(1);
  });

  it('cercle trop petit pour contenir le centre, mais centré dans le rayon', () => {
    expect(pickTarget(targets, loop(110, 95, 8))?.index).toBe(0);
  });

  it('rien d’entouré, ou simple clic', () => {
    expect(pickTarget(targets, loop(200, 300, 40))).toBeNull();
    expect(pickTarget(targets, [{ x: 100, y: 100 }])).toBeNull();
  });

  it('deux cibles entourées : la plus proche du centre du tracé', () => {
    expect(pickTarget(targets, loop(170, 100, 160))?.index).toBe(0);
  });

  it('point dans un polygone', () => {
    expect(insideStroke(loop(0, 0, 10), { x: 0, y: 0 })).toBe(true);
    expect(insideStroke(loop(0, 0, 10), { x: 20, y: 0 })).toBe(false);
  });
});

describe.skipIf(!realGame)('Trace Button sur de vraies énigmes', () => {
  it('chaque énigme a exactement une cible juste', () => {
    const all = realGame?.puzzles.filter((p) => p.mechanic === 'Trace Button') ?? [];
    expect(all).toHaveLength(15);
    for (const p of all) {
      expect(
        parseTrace(p).targets.filter((t) => t.correct),
        `énigme ${p.id}`,
      ).toHaveLength(1);
    }
  });

  it.each([4, 24, 56])('énigme %i : entourer la bonne cible réussit, une autre échoue', (id) => {
    const def = parseTrace(realPuzzle(id));
    const good = def.targets.find((t) => t.correct);
    const bad = def.targets.find((t) => !t.correct);
    if (!good || !bad) throw new Error('cibles manquantes');
    expect(checkTrace(def, loop(good.x, good.y, good.r + 5))).toBe(true);
    expect(checkTrace(def, loop(bad.x, bad.y, bad.r + 5))).toBe(false);
  });

  it('énigme 4 : couleur du trait et centre corrigé de 17 px', () => {
    const def = parseTrace(realPuzzle(4));
    expect(def.color).toBe('rgb(255 0 0)');
    expect(def.targets.find((t) => t.correct)).toMatchObject({ x: 406, y: 262, r: 30 });
  });
});
