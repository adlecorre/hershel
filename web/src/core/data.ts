import type { GameData, LangData, Puzzle, PuzzleText } from './schema.gen.ts';

export type { GameData, LangData, Puzzle, PuzzleText };

export const DEFAULT_GAME = 'curious-village';
export const DEFAULT_LANG = 'fr';

/** Données d'un jeu dans une langue : tout ce dont l'interface a besoin. */
export interface Catalog {
  game: GameData;
  lang: LangData;
  /** URL du dossier du jeu, avec « / » final. */
  base: string;
}

function gameBase(gameId: string): string {
  return `${import.meta.env.BASE_URL}${gameId}/`;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function loadCatalog(gameId = DEFAULT_GAME, lang = DEFAULT_LANG): Promise<Catalog> {
  const base = gameBase(gameId);
  const [game, langData] = await Promise.all([
    fetchJson<GameData>(`${base}puzzles.json`),
    fetchJson<LangData>(`${base}text/${lang}.json`),
  ]);
  return { game, lang: langData, base };
}

/** URL d'un asset par nom logique ; la version propre à la langue est prioritaire. */
export function assetUrl(catalog: Catalog, logical: string | undefined): string | undefined {
  if (!logical) return undefined;
  const path = catalog.lang.files[logical] ?? catalog.game.files[logical];
  return path ? catalog.base + path : undefined;
}

export function findPuzzle(catalog: Catalog, id: number): Puzzle | undefined {
  return catalog.game.puzzles.find((p) => p.id === id);
}

export function puzzleText(catalog: Catalog, id: number): PuzzleText | undefined {
  return catalog.lang.puzzles[String(id)];
}

/** Arguments de toutes les commandes d'un opcode donné. */
export function paramsOf(puzzle: Puzzle, op: number): Puzzle['params'][number]['args'][] {
  return puzzle.params.filter((p) => p.op === op).map((p) => p.args);
}
