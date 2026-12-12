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

/**
 * Carnet de jeu, pour le panneau de l'accueil (`bg/menutop2` du jeu) : énigmes ouvertes au
 * moins une fois (« découvertes »), la dernière ouverte (« Position actuelle », reprise
 * par Continuer) et le temps passé sur les énigmes.
 */
export interface Journal {
  opened: number[];
  last?: number | undefined;
  playMs: number;
}

const journalKey = (game: string) => `hershel:${game}:journal`;
const journalMemory = new Map<string, Journal>();

function readJournal(game: string): Journal {
  const cached = journalMemory.get(game);
  if (cached) return cached;
  const j: Journal = { opened: [], playMs: 0 };
  try {
    const raw = localStorage.getItem(journalKey(game));
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object') {
      const o = parsed as Record<string, unknown>;
      if (Array.isArray(o.opened)) j.opened = o.opened.filter((n) => Number.isInteger(n));
      if (Number.isInteger(o.last)) j.last = o.last as number;
      if (typeof o.playMs === 'number' && o.playMs >= 0) j.playMs = o.playMs;
    }
  } catch {
    // stockage indisponible ou abîmé : on repart de zéro
  }
  journalMemory.set(game, j);
  return j;
}

function saveJournal(game: string, j: Journal): void {
  try {
    localStorage.setItem(journalKey(game), JSON.stringify(j));
  } catch {
    // quota ou stockage refusé : reste en mémoire
  }
  for (const l of listeners) l();
}

export function journal(game: string): Readonly<Journal> {
  return readJournal(game);
}

/** Une énigme vient d'être ouverte : découverte, et nouvelle position actuelle. */
export function markOpened(game: string, id: number): void {
  const j = readJournal(game);
  if (!j.opened.includes(id)) j.opened = [...j.opened, id].sort((a, b) => a - b);
  j.last = id;
  saveJournal(game, j);
}

/** Temps passé sur une énigme, ajouté au temps de jeu. */
export function addPlayTime(game: string, ms: number): void {
  if (!(ms > 0)) return;
  const j = readJournal(game);
  j.playMs += ms;
  saveJournal(game, j);
}

/**
 * Énigmes tentées (panneau de l'accueil) : au moins une réponse donnée, juste ou fausse.
 * Ouvrir une énigme sans répondre ne compte pas.
 */
export function attemptedCount(game: string): number {
  const ids = new Set(read(game));
  for (const [id, n] of readFailures(game)) if (n > 0) ids.add(id);
  return ids.size;
}

/**
 * Énigme où reprendre (bouton Continuer) : la dernière ouverte si elle n'est pas résolue ;
 * sinon la première non résolue après elle, dans l'ordre du jeu (en repartant du début).
 * Tout est résolu, ou rien n'a été ouvert : aucune.
 */
export function continueId(
  puzzles: readonly { id: number }[],
  last: number | undefined,
  solved: ReadonlySet<number>,
): number | undefined {
  if (last === undefined) return undefined;
  if (!solved.has(last)) return last;
  const from = puzzles.findIndex((p) => p.id === last);
  for (let k = 1; k <= puzzles.length; k++) {
    const p = puzzles[(from + k) % puzzles.length];
    if (p && !solved.has(p.id)) return p.id;
  }
  return undefined;
}

/** Score total : la valeur de chaque énigme résolue au moment de sa résolution. */
export function totalScore(
  game: string,
  puzzles: readonly { id: number; picarats?: number[] | undefined }[],
): number {
  const solved = read(game);
  let sum = 0;
  for (const p of puzzles) {
    if (!solved.has(p.id)) continue;
    sum += currentValue(p.picarats ?? [], failureCount(game, p.id)) ?? 0;
  }
  return sum;
}

/** Ce qu'une réponse a changé aux picarats, pour l'écran de fin. */
export type AnswerScore =
  /** Réussite : total d'avant et gain (0 si l'énigme était déjà résolue). */
  | { kind: 'gain'; before: number; gain: number }
  /** Échec : valeur de l'énigme avant et après, ou null si elle n'a pas baissé. */
  | { kind: 'drop'; drop: { from: number; to: number } | null };

/** Enregistre une réponse (réussite ou échec) et dit ce qu'elle rapporte ou coûte. */
export function recordAnswer(
  game: string,
  puzzles: readonly { id: number; picarats?: number[] | undefined }[],
  id: number,
  correct: boolean,
): AnswerScore {
  if (correct) {
    const before = totalScore(game, puzzles);
    const already = read(game).has(id);
    markSolved(game, id);
    return { kind: 'gain', before, gain: already ? 0 : totalScore(game, puzzles) - before };
  }
  const values = puzzles.find((p) => p.id === id)?.picarats ?? [];
  const from = currentValue(values, failureCount(game, id));
  markFailed(game, id);
  const to = currentValue(values, failureCount(game, id));
  return {
    kind: 'drop',
    drop: from !== undefined && to !== undefined && to < from ? { from, to } : null,
  };
}

/** Pour les tests : oublie la copie en mémoire. */
export function resetProgressCache(): void {
  memory.clear();
  failMemory.clear();
  journalMemory.clear();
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
