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

/** Pour les tests : oublie la copie en mémoire. */
export function resetProgressCache(): void {
  memory.clear();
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
