import { describe, expect, it } from 'vitest';
import { realGame, realPuzzle } from '../../test/real-data.ts';
import { checkSwitches, parseSwitches, solveSwitches, toggle } from './model.ts';

describe.skipIf(!realGame)('On Off sur de vraies énigmes', () => {
  it('nombre d’éléments et d’éléments à activer, cohérents avec les énoncés', () => {
    // 26 : treize valves ; 106 : quatre cordes, une seule fait un nœud ; 127 : 18 portes.
    for (const [id, total, on] of [
      [26, 13, 2],
      [106, 4, 1],
      [127, 18, 3],
    ] as const) {
      const s = parseSwitches(realPuzzle(id));
      expect(s.length, `énigme ${id}`).toBe(total);
      expect(s.filter((x) => x.on).length, `énigme ${id}`).toBe(on);
      expect(checkSwitches(s, solveSwitches(s)), `énigme ${id}`).toBe(true);
    }
  });

  it('énigme 26 : rien ouvert = pas de réponse ; une valve de trop = faux', () => {
    const s = parseSwitches(realPuzzle(26));
    expect(checkSwitches(s, new Set())).toBeNull();
    const good = solveSwitches(s);
    const extra = s.find((x) => !x.on)?.index ?? -1;
    expect(checkSwitches(s, toggle(good, extra))).toBe(false);
    // Rebasculer la valve de trop revient à la bonne réponse.
    expect(checkSwitches(s, toggle(toggle(good, extra), extra))).toBe(true);
  });
});
