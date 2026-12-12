/* Généré depuis schema/puzzle.schema.json par « npm run gen:types ». Ne pas modifier à la main. */

/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "Widget".
 */
export type Widget = FrameCycler;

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
  /**
   * Découpage des planches de sprites, par nom logique de l'image.
   */
  sprites?: {
    [k: string]: SpriteSheet;
  };
  puzzles: Puzzle[];
  /**
   * Musique par rôle (menu, puzzle…) et par morceau (bgm_009…, voir jukebox). Absente si le pipeline n'a pas pu l'encoder : le site reste jouable sans.
   */
  music?: {
    [k: string]: MusicTrack;
  };
  /**
   * Salle de musique du jeu, dans son ordre : clés de music (une par morceau, « bgm_009 »…). Titres dans LangData.musicTitles.
   */
  jukebox?: string[];
  /**
   * Bruitages par rôle (submit, hints, back…), joués une fois. Absents si le pipeline n'a pas pu les encoder.
   */
  sounds?: {
    [k: string]: MusicTrack;
  };
  /**
   * Assets d'interface par rôle (startButton, logo, backdrop, poster…) : noms logiques, résolus comme les autres fichiers (langue d'abord).
   */
  ui?: {
    [k: string]: string;
  };
  /**
   * Fonds de l'accueil et de la liste (noms logiques) : le front en tire un au hasard à chaque visite.
   */
  backdrops?: string[];
  /**
   * Séquence de jugement après une réponse, par personnage (layton, luke…) puis par issue. Lue dans le code du jeu : docs/judgement.md.
   */
  judgement?: {
    [k: string]: {
      correct: JudgementSequence;
      wrong: JudgementSequence;
    };
  };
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
 * via the `definition` "SpriteSheet".
 */
export interface SpriteSheet {
  frames: Rect[];
  /**
   * Nom d'animation -> indices d'images dans frames, dans l'ordre.
   */
  animations: {
    [k: string]: number[];
  };
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "Rect".
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "Puzzle".
 */
export interface Puzzle {
  id: number;
  /**
   * Numéro vu par le joueur (« Énigme 001 »), dans l'ordre de l'histoire ; `id` est le numéro interne des fichiers.
   */
  number?: number;
  /**
   * Valeur en picarats : initiale, après un échec, après deux échecs.
   *
   * @minItems 3
   * @maxItems 3
   */
  picarats?: [number, number, number];
  /**
   * Énigme bonus : hors de l'histoire, elle ne rapporte pas de picarats.
   */
  bonus?: boolean;
  /**
   * Nom de la mécanique ; clé du registre de plugins du front.
   */
  mechanic: string;
  /**
   * Paramètres bruts, interprétés par le plugin de la mécanique.
   */
  params: Param[];
  assets: PuzzleAssets;
  /**
   * Personnage qui juge la réponse : clé de `judgement` (layton, luke…).
   */
  solver?: string;
  /**
   * Éléments interactifs affichés par le moteur du jeu, indépendants de la mécanique.
   */
  widgets?: Widget[];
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
   * Nom logique de l'image montrée avec le texte d'échec (contre-exemple).
   */
  failure?: string;
  /**
   * Nom logique de la vignette de l'énigme dans la liste (hors de files).
   */
  thumbnail?: string;
  /**
   * Tous les noms logiques utiles à l'énigme (à précharger).
   */
  files: string[];
}
/**
 * Image découpée en vues ; un clic passe à la vue suivante (ex. objet vu sous plusieurs angles).
 *
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "FrameCycler".
 */
export interface FrameCycler {
  type: "frame-cycler";
  /**
   * Nom logique de la planche.
   */
  image: string;
  /**
   * @minItems 2
   */
  frames: [Rect, Rect, ...Rect[]];
  /**
   * Coin haut gauche dans l'image 768×568.
   */
  x: number;
  y: number;
}
/**
 * Piste encodée (Opus/WebM). Sans boucle déclarée, elle est rejouée depuis le début.
 *
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "MusicTrack".
 */
export interface MusicTrack {
  /**
   * Chemin relatif au dossier du jeu
   */
  src: string;
  /**
   * Durée utile (s)
   */
  duration: number;
  /**
   * Début de la boucle (s)
   */
  loopStart?: number;
  /**
   * Fin de la boucle (s)
   */
  loopEnd?: number;
}
/**
 * This interface was referenced by `PuzzleSchema`'s JSON-Schema
 * via the `definition` "JudgementSequence".
 */
export interface JudgementSequence {
  /**
   * Images dans l'ordre ; une étape sans image est un écran noir.
   */
  steps: {
    /**
     * Nom logique de l'image
     */
    frame?: string;
    /**
     * Durée d'affichage
     */
    ms: number;
    /**
     * Apparition depuis le noir (ms)
     */
    fadeIn?: number;
    /**
     * Bruitage (rôle de `sounds`) lancé avec l'image
     */
    sound?: string;
    /**
     * Zone du personnage sur l'image : [x, y, largeur, hauteur], en fractions (cadrage en largeur)
     *
     * @minItems 4
     * @maxItems 4
     */
    box?: [number, number, number, number];
  }[];
  /**
   * Carte finale (CORRECT / INCORRECT), qui reste affichée
   */
  card: string;
  /**
   * La carte découpée pour remplir l'écran : mot et ville sur fond transparent (la ville se répète en largeur), couleurs du fond.
   */
  cardParts?: {
    word: string;
    skyline: string;
    colors: {
      /**
       * Couleur CSS au centre
       */
      center: string;
      /**
       * Couleur CSS dans les coins
       */
      edge: string;
    };
  };
  /**
   * Bruitage (rôle de `sounds`) au lancement
   */
  start?: string;
  /**
   * Durée de la baisse de la musique jusqu'au silence (ms)
   */
  musicFade?: number;
  /**
   * Répliques possibles (rôles de `sounds`) ; une au hasard
   */
  voices?: string[];
  /**
   * Délai de la réplique après la carte (ms)
   */
  voiceDelay?: number;
  /**
   * Répliques de délibération (rôles de `sounds`), une au hasard au lancement
   */
  startVoices?: string[];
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
   * Découpage propre à la langue (boutons dont le texte change la largeur), prioritaire sur GameData.sprites.
   */
  sprites?: {
    [k: string]: SpriteSheet;
  };
  /**
   * Titre de chaque morceau de la salle de musique (clé de GameData.music).
   */
  musicTitles?: {
    [k: string]: string;
  };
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
