import { useEffect, useState } from 'preact/hooks';

/**
 * Énigmes résolues, gardées dans le navigateur (localStorage) : pas de compte, pas de
 * serveur. Une clé par jeu, la liste des numéros résolus. Sans stockage (navigation
 * privée stricte), la progression vit le temps de la page.
 */
const key = (game: string) => `hershel:${game}:solved`;
const memory = new Map<string, Set<number>>();
const listeners = new Set<() => void>();

function read(game: string): Set<number> {
  const cached = memory.get(game);
  if (cached) return cached;
  let ids: number[] = [];
  try {
    const raw = localStorage.getItem(key(game));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) ids = parsed.filter((n): n is number => Number.isInteger(n));
  } catch {
    // stockage indisponible ou abîmé : on repart de zéro
  }
  const set = new Set(ids);
  memory.set(game, set);
  return set;
}

export function solvedIds(game: string): ReadonlySet<number> {
  return read(game);
}

export function markSolved(game: string, id: number): void {
  const set = read(game);
  if (set.has(id)) return;
  set.add(id);
  try {
    localStorage.setItem(key(game), JSON.stringify([...set].sort((a, b) => a - b)));
  } catch {
    // quota ou stockage refusé : la progression reste en mémoire
  }
  for (const l of listeners) l();
}

/**
 * Échecs par énigme : la valeur en picarats baisse après une mauvaise réponse, comme
 * dans le jeu (opcode 195 : valeur de départ, puis après 1 et 2 échecs). Plus rien ne
 * change une fois l'énigme résolue.
 */
const failKey = (game: string) => `hershel:${game}:failures`;
const failMemory = new Map<string, Map<number, number>>();

function readFailures(game: string): Map<number, number> {
  const cached = failMemory.get(game);
  if (cached) return cached;
  const map = new Map<number, number>();
  try {
    const raw = localStorage.getItem(failKey(game));
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object') {
      for (const [id, n] of Object.entries(parsed)) {
        if (Number.isInteger(Number(id)) && Number.isInteger(n)) map.set(Number(id), n as number);
      }
    }
  } catch {
    // stockage indisponible ou abîmé : on repart de zéro
  }
  failMemory.set(game, map);
  return map;
}

export function failureCount(game: string, id: number): number {
  return readFailures(game).get(id) ?? 0;
}

export function markFailed(game: string, id: number): void {
  if (read(game).has(id)) return;
  const map = readFailures(game);
  map.set(id, (map.get(id) ?? 0) + 1);
  try {
    localStorage.setItem(failKey(game), JSON.stringify(Object.fromEntries(map)));
  } catch {
    // quota ou stockage refusé : reste en mémoire
  }
  for (const l of listeners) l();
}

/** Valeur actuelle : la valeur de départ, puis une baisse par échec (au plus 2). */
export function currentValue(picarats: readonly number[], failures: number): number | undefined {
  if (picarats.length === 0) return undefined;
  return picarats[Math.min(failures, picarats.length - 1)];
}

/** Pour les tests : oublie la copie en mémoire. */
export function resetProgressCache(): void {
  memory.clear();
  failMemory.clear();
}

/** Énigmes résolues de ce jeu, à jour quand une énigme est résolue. */
export function useSolved(game: string): ReadonlySet<number> {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return read(game);
}
