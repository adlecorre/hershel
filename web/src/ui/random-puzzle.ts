/**
 * Énigme au hasard parmi celles proposées (la liste affichée, filtre compris), en
 * préférant celles qui ne sont pas encore résolues. Toutes résolues : n'importe laquelle.
 */
export function pickRandom(
  candidates: readonly number[],
  solved: ReadonlySet<number>,
  rand: () => number = Math.random,
): number | undefined {
  const fresh = candidates.filter((id) => !solved.has(id));
  const pool = fresh.length > 0 ? fresh : candidates;
  return pool[Math.floor(rand() * pool.length)];
}
