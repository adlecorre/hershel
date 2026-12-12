import type { AssetRef, Puzzle, SpriteSheet } from '../core/data.ts';

/** Ce que l'écran d'énigme fournit à une mécanique. */
export interface MechanicContext {
  puzzle: Puzzle;
  /** Fichiers d'un asset par nom logique (URL, dimensions). */
  asset: (logical: string) => AssetRef | undefined;
  /** Découpage d'une planche de sprites (images et animations), par nom logique de l'image. */
  sprite: (logical: string) => SpriteSheet | undefined;
  /** À appeler quand le joueur valide depuis la mécanique (ex. touche Entrée). */
  submit: () => void;
  /**
   * Active ou grise le bouton Annuler, comme `qBaseObject::SetRetryButtonEnable` du jeu :
   * gris tant qu'il n'y a rien à annuler. Une mécanique qui ne l'appelle jamais garde un
   * bouton actif.
   */
  setRetryEnabled: (enabled: boolean) => void;
  /** Geste refusé (pièce de trop, radeau vide…) : bruitage seul, rien d'écrit à l'écran. */
  refuse: () => void;
  /** Joue un bruitage du jeu par son rôle (`game.sounds`) ; sans effet s'il manque. */
  play: (role: string) => void;
}

/** Zones où une mécanique peut dessiner. */
export interface MechanicTargets {
  /** Calque posé sur le fond (repère logique 768×568, en pourcentages). */
  stage: HTMLElement;
  /**
   * Zone hors du plateau, invisible : textes pour les lecteurs d'écran (compteurs, messages)
   * que le plateau montre déjà en images. Tout ce qui se voit va sur `stage`.
   */
  panel: HTMLElement;
}

export interface MechanicInstance {
  reset(): void;
  /**
   * Défait le dernier coup (transvasement, déplacement, trait). Facultatif : sans lui, le
   * bouton Annuler recommence l'énigme (`reset`), comme le bouton du jeu.
   */
  undo?(): void;
  getState(): unknown;
  /**
   * true : réponse juste ; false : réponse fausse ;
   * null : pas encore de réponse (rien n'est compté, le joueur est invité à répondre).
   */
  validate(): boolean | null;
  /**
   * Mode débug : affiche la bonne réponse comme si le joueur l'avait donnée, sans valider.
   * Facultatif : une mécanique qui ne le fournit pas reste jouable.
   */
  solve?(): void;
  destroy(): void;
}

export interface Mechanic {
  mount(targets: MechanicTargets, ctx: MechanicContext): MechanicInstance;
  /**
   * false : pas de bouton « Annuler » (recommencer l'énigme). Pour les mécaniques où la
   * réponse se remplace d'elle-même (un choix, un tracé, un point) ou se corrige au
   * clavier : le bouton ne servirait à rien. Absent : le bouton est là.
   */
  resettable?: boolean;
  /**
   * true : la mécanique valide toute seule dès que l'énigme est résolue (ctx.submit) ;
   * pas de bouton « Valider », il ne servirait qu'à se tromper.
   */
  autoSubmit?: boolean;
}
