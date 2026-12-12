import { describe, expect, it } from 'vitest';
import { realGame } from '../test/real-data.ts';

/** Code source des mécaniques, lu tel quel (les rôles sont des chaînes littérales). */
const sources = import.meta.glob<string>('./*/index.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** Rôles passés à ctx.play(…) ; un rôle construit ou calculé est ajouté à la main. */
function rolesUsed(): string[] {
  const roles = new Set<string>();
  for (const code of Object.values(sources)) {
    for (const [, role = ''] of code.matchAll(/ctx\.play\('([^']+)'\)/g)) roles.add(role);
  }
  for (const r of [
    'switch.on',
    'switch.off',
    'switch.alt.on',
    'switch.alt.off',
    'slide.done',
    'slide.done.alt',
    'slide.done2',
    'slide.move4',
    'slide.move4.alt',
  ])
    roles.add(r);
  return [...roles].sort();
}

describe.skipIf(!realGame)('bruitages des mécaniques', () => {
  it('chaque rôle joué par une mécanique existe dans les données du jeu', () => {
    const missing = rolesUsed().filter((r) => !realGame?.sounds?.[r]);
    expect(missing).toEqual([]);
  });
  it('les mécaniques jouent bien des sons (le motif de recherche marche)', () => {
    expect(rolesUsed()).toContain('match.pick');
    expect(rolesUsed().length).toBeGreaterThan(15);
  });
});
