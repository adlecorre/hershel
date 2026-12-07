import type { Puzzle } from '../core/data.ts';

/** Ce que l'écran d'énigme fournit à une mécanique. */
export interface MechanicContext {
  puzzle: Puzzle;
  /** URL d'un asset par nom logique. */
  assetUrl: (logical: string) => string | undefined;
  /** À appeler quand le joueur valide depuis la mécanique (ex. touche Entrée). */
  submit: () => void;
}

/** Zones où une mécanique peut dessiner. */
export interface MechanicTargets {
  /** Calque posé sur le fond (repère logique 768×568, en pourcentages). */
  stage: HTMLElement;
  /** Panneau sous le fond (saisie, boutons propres à la mécanique). */
  panel: HTMLElement;
}

export interface MechanicInstance {
  reset(): void;
  getState(): unknown;
  /** true si la réponse actuelle est correcte. */
  validate(): boolean;
  destroy(): void;
}

export interface Mechanic {
  mount(targets: MechanicTargets, ctx: MechanicContext): MechanicInstance;
}

/** Taille logique de la scène, commune aux énigmes de ce jeu. */
export const STAGE_WIDTH = 768;
export const STAGE_HEIGHT = 568;
