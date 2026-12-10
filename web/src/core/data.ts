import type {
  AssetRef,
  FrameCycler,
  GameData,
  LangData,
  Puzzle,
  PuzzleText,
  Rect,
  SpriteSheet,
} from './schema.gen.ts';

export type { AssetRef, FrameCycler, GameData, LangData, Puzzle, PuzzleText, Rect, SpriteSheet };

export const DEFAULT_GAME = 'curious-village';
export const DEFAULT_LANG = 'fr';

/** Données d'un jeu dans une langue : tout ce dont l'interface a besoin. */
export interface Catalog {
  game: GameData;
  lang: LangData;
  /** URL absolue du dossier du jeu, avec « / » final. */
  base: string;
}

/**
 * URL absolue : une URL relative mise dans une variable CSS (masque d'un bouton…) serait
 * résolue depuis le fichier CSS qui l'utilise (assets/ en production), pas depuis la page.
 */
export function gameBase(gameId: string, page = document.baseURI): string {
  return new URL(`${import.meta.env.BASE_URL}${gameId}/`, page).href;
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
  // Dans l'ordre où le joueur les voit (liste, « Énigme suivante ») : le numéro du jeu.
  game.puzzles.sort((a, b) => puzzleNumber(a) - puzzleNumber(b));
  return { game, lang: langData, base };
}

/**
 * Numéro vu par le joueur (« Énigme 001 »), dans l'ordre de l'histoire. `id`, le numéro
 * interne des fichiers, reste celui des adresses : il ne change jamais.
 */
export const puzzleNumber = (p: Puzzle): number => p.number ?? p.id;

/** « 001 » */
export const numberLabel = (p: Puzzle): string => String(puzzleNumber(p)).padStart(3, '0');

/**
 * Fichiers d'un asset par nom logique, en URL prêtes à l'emploi.
 * La version propre à la langue est prioritaire sur la version commune.
 */
export function assetRef(catalog: Catalog, logical: string | undefined): AssetRef | undefined {
  if (!logical) return undefined;
  const ref = catalog.lang.files[logical] ?? catalog.game.files[logical];
  if (!ref) return undefined;
  return {
    ...ref,
    src: catalog.base + ref.src,
    ...(ref.avif ? { avif: catalog.base + ref.avif } : {}),
  };
}

/** Découpage d'une planche de sprites : celui de la langue d'abord (boutons traduits). */
export function spriteSheet(
  catalog: Catalog,
  logical: string | undefined,
): SpriteSheet | undefined {
  if (!logical) return undefined;
  return catalog.lang.sprites?.[logical] ?? catalog.game.sprites?.[logical];
}

/** URL lisible par tous les navigateurs (WebP pour les images). */
export function assetUrl(catalog: Catalog, logical: string | undefined): string | undefined {
  return assetRef(catalog, logical)?.src;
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
