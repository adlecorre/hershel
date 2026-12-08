import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../core/data.ts';
import { realGame } from '../test/real-data.ts';
import { checkCoin, parseCoin, solveCoin } from './coin/model.ts';
import { checkConnect, parseConnect, solveConnect } from './connect/model.ts';
import { checkRiver, parseRiver, play, solveRiver } from './river/model.ts';
import { checkCup, parseCup, pour, solveCup, startLevels } from './cup/model.ts';
import { checkCut, parseCut, solveCut } from './cut-puzzle/model.ts';
import { checkDrag, parseDrag, solveDrag } from './drag-puzzle/model.ts';
import { checkAnswers, parseDrawInput, solveDrawInput } from './draw-input/model.ts';
import { checkChoice, parseChoices, solveChoice } from './free-button/model.ts';
import { checkMatch, parseMatch, solveMatch } from './match/model.ts';
import { checkSwitches, parseSwitches, solveSwitches } from './on-off/model.ts';
import { checkTarget, parseTarget, solveTarget } from './place-target/model.ts';
import { checkQueen, parseQueen, solveQueen } from './queen/model.ts';
import { hasMechanic } from './registry.ts';
import { checkScale, drawSecret, move, parseScale, startState } from './scale/model.ts';
import { checkSlide, parseSlide, solveSlide } from './slide-puzzle/model.ts';
import { checkTile, parseTile, solveTile } from './tile/model.ts';
import * as traceLoop from './trace/model.ts';
import { checkTrace, parseTrace, solveTrace } from './trace-button/model.ts';

/**
 * Mode débug : la réponse remplie par chaque mécanique doit être acceptée par sa propre
 * validation, sur toutes les vraies énigmes. Toute mécanique codée doit figurer ici.
 */
function slide(p: Puzzle): boolean | null {
  const def = parseSlide(p, (name) => realGame?.sprites?.[name]);
  const found = solveSlide(def);
  return found ? checkSlide(def, found.end) : false;
}

const solvers: Record<string, (p: Puzzle) => boolean | null> = {
  'Draw Input2': (p) => {
    const def = parseDrawInput(p);
    return checkAnswers(def, solveDrawInput(def));
  },
  'Drag Puzzle': (p) => {
    const def = parseDrag(p);
    const sizes = def.pieces.map((piece) => {
      const sheet = piece.sprite ? realGame?.sprites?.[piece.sprite] : undefined;
      const f = sheet?.frames[sheet.animations[piece.animation]?.[0] ?? -1];
      return { w: f?.width ?? 0, h: f?.height ?? 0 };
    });
    return checkDrag(def, solveDrag(def, sizes), sizes);
  },
  'Free Button': (p) => {
    const choices = parseChoices(p);
    return checkChoice(choices, solveChoice(choices));
  },
  Trace: (p) => {
    const def = traceLoop.parseTrace(p);
    return traceLoop.checkTrace(def, traceLoop.solveTrace(def));
  },
  'Trace Button': (p) => {
    const def = parseTrace(p);
    return checkTrace(def, solveTrace(def));
  },
  Scale: (p) => {
    // Le poids différent est tiré au hasard : la réponse remplie est ce poids.
    const def = parseScale(p);
    const secret = drawSecret(def, Math.random);
    return checkScale(move(startState(def), secret.odd, 'answer'), secret);
  },
  'Slide Puzzle': (p) => slide(p),
  'Slide Puzzle 2': (p) => slide(p),
  Match: (p) => {
    const def = parseMatch(p);
    return checkMatch(def, solveMatch(def));
  },
  'On Off': (p) => {
    const s = parseSwitches(p);
    return checkSwitches(s, solveSwitches(s));
  },
  'Place Target': (p) => {
    const def = parseTarget(p);
    return checkTarget(def, solveTarget(def));
  },
  Queen: (p) => {
    const def = parseQueen(p);
    return checkQueen(def, solveQueen(def) ?? []);
  },
  Tile: (p) => {
    const def = parseTile(p, (name) => realGame?.sprites?.[name]);
    return checkTile(def, solveTile(def));
  },
  Coin: (p) => {
    const def = parseCoin(p);
    return checkCoin(def, solveCoin(def));
  },
  Connect: (p) => {
    const def = parseConnect(p);
    return checkConnect(def, solveConnect(def) ?? new Map());
  },
  'River Cross': (p) => {
    const def = parseRiver(p);
    return checkRiver(def, play(def, solveRiver(def) ?? []));
  },
  'River Cross 2': (p) => {
    const def = parseRiver(p);
    return checkRiver(def, play(def, solveRiver(def) ?? []));
  },
  Cup: (p) => {
    const def = parseCup(p);
    const end = (solveCup(def) ?? []).reduce((l, m) => pour(def, l, m), startLevels(def));
    return checkCup(def, end);
  },
  'Cut Puzzle': (p) => {
    const def = parseCut(p);
    return checkCut(def, solveCut(def));
  },
};

describe.skipIf(!realGame)('bonne réponse du mode débug', () => {
  const playable = realGame?.puzzles.filter((p) => hasMechanic(p.mechanic)) ?? [];

  it('chaque mécanique codée sait remplir sa bonne réponse', () => {
    const missing = [...new Set(playable.map((p) => p.mechanic))].filter((m) => !solvers[m]);
    expect(missing).toEqual([]);
  });

  it('la réponse remplie est acceptée, pour toutes les énigmes jouables', () => {
    const wrong = playable.filter((p) => solvers[p.mechanic]?.(p) !== true).map((p) => p.id);
    expect(wrong).toEqual([]);
    expect(playable.length).toBeGreaterThanOrEqual(145);
  }, 60_000);
});
