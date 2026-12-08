import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import {
  canCross,
  checkRiver,
  cross,
  isSolved,
  parseRiver,
  play,
  solveRiver,
  startState,
  toggle,
  victims,
} from './model.ts';

describe.skipIf(!realGame)('River Cross sur de vraies énigmes', () => {
  it('énigme 12 : trois loups et trois poussins, radeau de deux places', () => {
    const def = parseRiver(realPuzzle(12));
    expect(def.items.map((i) => i.kind).sort()).toEqual([
      'chicken',
      'chicken',
      'chicken',
      'wolf',
      'wolf',
      'wolf',
    ]);
    expect(def).toMatchObject({ capacity: 2, driver: 'any', rule: 'outnumber' });
  });

  it('énigme 12 : radeau vide immobile, trois places refusées, poussin mangé', () => {
    const def = parseRiver(realPuzzle(12));
    const wolves = def.items.flatMap((it, i) => (it.kind === 'wolf' ? [i] : []));
    const chicks = def.items.flatMap((it, i) => (it.kind === 'chicken' ? [i] : []));
    let s = startState(def);
    expect(canCross(def, s)).toBe(false);
    expect(checkRiver(def, s)).toBeNull();
    for (const i of chicks) s = toggle(def, s, i);
    expect(s.where.filter((w) => w === 'raft')).toHaveLength(2);
    // Deux poussins partent : un poussin reste seul avec trois loups.
    s = cross(def, s);
    expect(victims(def, s)).toEqual([chicks[2]]);
    // Deux loups partent : sur la rive de départ, un loup avec trois poussins, sans danger.
    s = startState(def);
    s = cross(def, toggle(def, toggle(def, s, wolves[0] ?? -1), wolves[1] ?? -1));
    expect(victims(def, s)).toEqual([]);
    expect(checkRiver(def, s)).toBe(false);
  });

  it('énigme 12 : 11 traversées au plus court, comme le dit le jeu', () => {
    const def = parseRiver(realPuzzle(12));
    const trips = solveRiver(def);
    expect(trips).toHaveLength(11);
    const end = play(def, trips ?? []);
    expect(isSolved(def, end)).toBe(true);
    expect(checkRiver(def, end)).toBe(true);
  });

  it('énigme 28 : passeur obligatoire, 7 traversées au plus court', () => {
    const def = parseRiver(realPuzzle(28));
    expect(def.items.map((i) => i.kind).sort()).toEqual(['cabbage', 'man', 'sheep', 'wolf']);
    expect(def).toMatchObject({ driver: 'man', rule: 'food-chain' });
    const at = (k: string) => def.items.findIndex((i) => i.kind === k);
    // Le loup seul ne mène pas le radeau.
    expect(canCross(def, toggle(def, startState(def), at('wolf')))).toBe(false);
    // Le passeur emmène le chou : le loup mange le mouton.
    let s = toggle(def, toggle(def, startState(def), at('man')), at('cabbage'));
    s = cross(def, s);
    expect(victims(def, s)).toEqual([at('sheep')]);
    // Le passeur part seul : loup et mouton restent ensemble.
    s = cross(def, toggle(def, startState(def), at('man')));
    expect(victims(def, s)).toEqual([at('sheep')]);

    const trips = solveRiver(def);
    expect(trips).toHaveLength(7);
    expect(checkRiver(def, play(def, trips ?? []))).toBe(true);
  });
});
