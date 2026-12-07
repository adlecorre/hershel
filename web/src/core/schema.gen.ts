/* Généré depuis schema/puzzle.schema.json par « npm run gen:types ». Ne pas modifier à la main. */

/**
 * Schéma commun des données d'énigmes, indépendant du jeu. Produit par le pipeline (un adaptateur par jeu), lu par le front. Deux fichiers par jeu : GameData (puzzles.json) et LangData (text/<lang>.json).
 */
export interface PuzzleSchema {
  [k: string]: unknown;
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "GameData".
 */
export interface GameData {
  schemaVersion: 1;
  game: GameInfo;
  /**
   * @minItems 1
   */
  langs: [string, ...string[]];
  files: FileMap;
  puzzles: Puzzle[];
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "GameInfo".
 */
export interface GameInfo {
  /**
   * Identifiant court, ex. curious-village
   */
  id: string;
  title: string;
}
/**
 * Nom logique d'un asset -> fichier(s) servis, chemins relatifs au dossier du jeu.
 *
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "FileMap".
 */
export interface FileMap {
  [k: string]: AssetRef;
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "AssetRef".
 */
export interface AssetRef {
  /**
   * Fichier lisible partout (WebP pour les images).
   */
  src: string;
  /**
   * Version AVIF, plus légère, à préférer si le navigateur la gère.
   */
  avif?: string;
  width?: number;
  height?: number;
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "Puzzle".
 */
export interface Puzzle {
  id: number;
  /**
   * Nom de la mécanique ; clé du registre de plugins du front.
   */
  mechanic: string;
  /**
   * Paramètres bruts, interprétés par le plugin de la mécanique.
   */
  params: Param[];
  assets: PuzzleAssets;
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "Param".
 */
export interface Param {
  op: number;
  args: (number | string)[];
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "PuzzleAssets".
 */
export interface PuzzleAssets {
  /**
   * Nom logique du fond de l'énigme.
   */
  background?: string;
  /**
   * Nom logique de l'image de la solution.
   */
  solution?: string;
  /**
   * Tous les noms logiques utiles à l'énigme (à précharger).
   */
  files: string[];
}
/**
 * Textes d'une langue. files : assets propres à la langue, prioritaires sur GameData.files.
 *
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "LangData".
 */
export interface LangData {
  schemaVersion: 1;
  lang: string;
  files: FileMap;
  /**
   * Clé : identifiant de l'énigme.
   */
  puzzles: {
    [k: string]: PuzzleText;
  };
}
/**
 * Textes bruts : codes de mise en forme (#r…#x rouge, @w pause) conservés.
 *
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "PuzzleText".
 */
export interface PuzzleText {
  title: string;
  category?: string;
  location?: string;
  question: string;
  correct: string;
  fail: string;
  /**
   * @maxItems 3
   */
  hints: [] | [string] | [string, string] | [string, string, string];
}
