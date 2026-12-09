import type { JudgementSequence } from '../../core/schema.gen.ts';

/**
 * Chronologie de la séquence de jugement. Les durées viennent du code du jeu (trames à
 * 60 par seconde, exportées en ms par le pipeline) : voir docs/judgement.md.
 */
export interface Step {
  /** Nom logique de l'image ; absent : écran noir. */
  frame?: string | undefined;
  /** Durée d'affichage (ms) ; 0 pour la carte, qui reste affichée. */
  ms: number;
  /** Apparition depuis le noir (ms). */
  fadeIn?: number | undefined;
  /** Bruitage lancé avec l'image (rôle de `sounds`). */
  sound?: string | undefined;
  card?: boolean;
}

/**
 * Vitesse du portage, réglée par l'utilisateur sur la page de test (entre × 0,40 et
 * × 0,45 des trames à 60/s). Le jeu HD n'avance sans doute pas à 60 trames par seconde
 * ici (30/s, plus le chargement de chaque image) : hypothèse, docs/judgement.md.
 */
export const JUDGEMENT_SPEED = 0.42;

/** Étapes à jouer, carte comprise ; `speed` > 1 accélère (page de test). */
export function timeline(seq: JudgementSequence, speed = 1): Step[] {
  const t = (ms: number) => Math.round(ms / speed);
  return [
    ...seq.steps.map((s) => ({
      frame: s.frame,
      ms: t(s.ms),
      fadeIn: s.fadeIn === undefined ? undefined : t(s.fadeIn),
      sound: s.sound,
    })),
    { frame: seq.card, ms: 0, card: true },
  ];
}

/** Durée jusqu'à l'apparition de la carte. */
export const duration = (steps: readonly Step[]) => steps.reduce((sum, s) => sum + s.ms, 0);

/** Images à décoder avant de jouer. */
export const framesOf = (seq: JudgementSequence) => [
  ...seq.steps.flatMap((s) => (s.frame ? [s.frame] : [])),
  ...(seq.cardParts ? [seq.cardParts.word, seq.cardParts.skyline] : [seq.card]),
];

/** Sons de la séquence (pour les précharger). */
export const soundsOf = (seq: JudgementSequence) => [
  ...(seq.start ? [seq.start] : []),
  ...seq.steps.flatMap((s) => (s.sound ? [s.sound] : [])),
  ...(seq.voices ?? []),
];
