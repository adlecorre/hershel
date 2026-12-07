import { describe, expect, it } from 'vitest';
import { paramsOf, type Puzzle } from '../../core/data.ts';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  OP,
  canDraw,
  checkCut,
  lineKeys,
  parseCut,
  pieces,
  toStage,
  type CutDef,
  type Line,
} from './model.ts';

/** Traits de la solution, exprimés en indices de points. */
function solutionLines(def: CutDef, puzzle: Puzzle): Line[] {
  const index = (x: unknown, y: unknown) => def.pins.findIndex((p) => p.x === x && p.y === y);
  return paramsOf(puzzle, OP.solution).map((s) => ({ a: index(s[0], s[1]), b: index(s[2], s[3]) }));
}

/** Trace les traits un par un, en vérifiant que chacun est permis (un trait déjà
 * entièrement tracé est sauté, comme le ferait le joueur : énigme 88). */
function drawAll(def: CutDef, lines: Line[]): Line[] {
  const drawn: Line[] = [];
  for (const line of lines) {
    const done = new Set(drawn.flatMap((l) => lineKeys(def, l)));
    if (lineKeys(def, line).every((k) => done.has(k))) continue;
    expect(canDraw(def, drawn, line), `trait ${JSON.stringify(line)}`).toBe(true);
    drawn.push(line);
  }
  return drawn;
}

describe('pieces', () => {
  const pins = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 20, y: 0 },
    { x: 10, y: 5 },
  ];
  it('coupe un trait aux points traversés, quel que soit le sens', () => {
    expect(pieces(pins, { x: 0, y: 0 }, { x: 20, y: 0 }).map((p) => p.key)).toEqual([
      '0,0-10,0',
      '10,0-20,0',
    ]);
    expect(pieces(pins, { x: 20, y: 0 }, { x: 0, y: 0 }).map((p) => p.key)).toEqual([
      '10,0-20,0',
      '0,0-10,0',
    ]);
  });
});

describe.skipIf(!realGame)('Cut Puzzle sur de vraies énigmes', () => {
  const all = realGame?.puzzles.filter((p) => p.mechanic === 'Cut Puzzle') ?? [];

  it('les 13 solutions se tracent avec les règles du portage et sont acceptées', () => {
    expect(all).toHaveLength(13);
    for (const p of all) {
      const def = parseCut(p);
      // Réponses alternatives (énigme 97) : la première suffit, les autres sont testées à part.
      const lines = solutionLines(def, p).slice(0, def.solutions.length > 1 ? 1 : undefined);
      expect(
        lines.every((l) => l.a >= 0 && l.b >= 0),
        `énigme ${p.id} : extrémités sur des points`,
      ).toBe(true);
      expect(checkCut(def, drawAll(def, lines)), `énigme ${p.id}`).toBe(true);
    }
  });

  it('énigme 76 « Dé coupé » : solution tracée en petits morceaux, dans le désordre', () => {
    const def = parseCut(realPuzzle(76));
    const p = (x: number, y: number) => def.pins.findIndex((q) => q.x === x && q.y === y);
    // Premier trait de la solution (80,0)-(80,160) tracé en deux fois, à l'envers.
    const lines = solutionLines(def, realPuzzle(76)).slice(1);
    lines.push({ a: p(80, 160), b: p(80, 80) }, { a: p(80, 80), b: p(80, 0) });
    expect(checkCut(def, drawAll(def, lines))).toBe(true);
    // Un trait en trop : refusé.
    expect(checkCut(def, [...lines, { a: p(0, 80), b: p(80, 80) }])).toBe(false);
  });

  it('énigme 76 : bords et diagonales interdits en mode découpe', () => {
    const def = parseCut(realPuzzle(76));
    const p = (x: number, y: number) => def.pins.findIndex((q) => q.x === x && q.y === y);
    expect(canDraw(def, [], { a: p(0, 80), b: p(0, 160) })).toBe(false); // bord gauche
    expect(canDraw(def, [], { a: p(80, 80), b: p(160, 160) })).toBe(false); // diagonale
    expect(canDraw(def, [], { a: p(80, 80), b: p(160, 80) })).toBe(true);
  });

  it('énigme 84 « La paix des cochons » : 3 cordes au plus', () => {
    const def = parseCut(realPuzzle(84));
    expect(def.maxLines).toBe(3);
    const lines = drawAll(def, solutionLines(def, realPuzzle(84)));
    expect(canDraw(def, lines, { a: 3, b: 6 })).toBe(false);
    expect(checkCut(def, lines.slice(0, 2))).toBe(false);
  });

  it('énigme 101 « Randonnée urbaine » : pas de trait à travers un pâté de maisons', () => {
    const def = parseCut(realPuzzle(101));
    const p = (x: number, y: number) => def.pins.findIndex((q) => q.x === x && q.y === y);
    expect(p(160, 80)).toBeGreaterThanOrEqual(0);
    // Le pâté (100..220, 100..140) bloque un trait vertical en x = 160 entre y = 80 et 160.
    const down = def.pins.findIndex((q) => q.x === 160 && q.y === 160);
    if (down >= 0) expect(canDraw(def, [], { a: p(160, 80), b: down })).toBe(false);
  });

  it('énigme 97 « Ce sera du gâteau ! » : un seul coup de couteau, trois positions possibles', () => {
    const def = parseCut(realPuzzle(97));
    expect(def.solutions).toHaveLength(3);
    for (const line of solutionLines(def, realPuzzle(97))) {
      expect(checkCut(def, [line])).toBe(true);
    }
    expect(canDraw(def, solutionLines(def, realPuzzle(97)).slice(0, 1), { a: 0, b: 1 })).toBe(
      false,
    );
  });

  it('énigme 43 : repère grille à l’échelle ½, décalé de 17 px', () => {
    const def = parseCut(realPuzzle(43));
    expect(def.scale).toBe(0.5);
    expect(toStage(def, { x: 100, y: 100 })).toEqual({ x: 146 + 50, y: 62 + 50 - 17 });
  });
});
