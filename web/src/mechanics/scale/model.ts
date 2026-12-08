import { paramsOf, type Puzzle } from '../../core/data.ts';

/**
 * Scale : trouver le poids différent en un nombre limité de pesées.
 * Voir docs/mechanics/scale.md.
 */
export const OP = {
  count: 45, // [n] : nombre de poids
  weighings: 39, // [n] : pesées permises
  lighter: 46, // [] : le poids différent est plus léger (11)
  either: 48, // [] : plus léger ou plus lourd, on ne sait pas (29)
} as const;

export type Place = 'table' | 'left' | 'right' | 'answer';

export interface ScaleDef {
  count: number;
  weighings: number;
  /** Le poids différent peut être plus lourd (29) ; sinon il est plus léger (11). */
  maybeHeavier: boolean;
}

/** Poids différent, tiré au hasard à l'ouverture de l'énigme (voir la fiche). */
export interface Secret {
  odd: number;
  /** -1 : plus léger ; +1 : plus lourd. */
  delta: -1 | 1;
}

/** Côté qui penche (plus lourd), ou équilibre. */
export type Tilt = 'left' | 'right' | 'level';

export interface ScaleState {
  /** Place de chaque poids (index 0 = poids n° 1). */
  places: readonly Place[];
  used: number;
  tilt: Tilt;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseScale(puzzle: Puzzle): ScaleDef {
  return {
    count: num(paramsOf(puzzle, OP.count)[0]?.[0]),
    weighings: num(paramsOf(puzzle, OP.weighings)[0]?.[0]),
    maybeHeavier: paramsOf(puzzle, OP.either).length > 0,
  };
}

/** `random` dans [0, 1) : Math.random en jeu, une valeur fixe en test. */
export function drawSecret(def: ScaleDef, random: () => number): Secret {
  const odd = Math.min(def.count - 1, Math.floor(random() * def.count));
  const delta = def.maybeHeavier && random() < 0.5 ? 1 : -1;
  return { odd, delta };
}

export function startState(def: ScaleDef): ScaleState {
  return { places: new Array<Place>(def.count).fill('table'), used: 0, tilt: 'level' };
}

/** Déplace un poids. La case « Réponse » n'en tient qu'un : l'ancien retourne sur la table. */
export function move(state: ScaleState, weight: number, to: Place): ScaleState {
  if (state.places[weight] === to) return state;
  const places = state.places.map((p, i): Place => {
    if (i === weight) return to;
    return to === 'answer' && p === 'answer' ? 'table' : p;
  });
  // Bouger un poids remet la balance à l'équilibre (la pesée précédente n'est plus vraie).
  return { ...state, places, tilt: 'level' };
}

export function canWeigh(def: ScaleDef, state: ScaleState): boolean {
  return state.used < def.weighings;
}

/** Pesée : poids égaux, sauf le poids différent. Compte une pesée. */
export function weigh(def: ScaleDef, state: ScaleState, secret: Secret): ScaleState {
  if (!canWeigh(def, state)) return state;
  const side = (s: Place) =>
    state.places.reduce(
      (sum, p, i) => sum + (p === s ? 1 + (i === secret.odd ? secret.delta : 0) * 0.1 : 0),
      0,
    );
  const l = side('left');
  const r = side('right');
  const tilt: Tilt = Math.abs(l - r) < 1e-9 ? 'level' : l > r ? 'left' : 'right';
  return { ...state, used: state.used + 1, tilt };
}

export function answerOf(state: ScaleState): number | null {
  const i = state.places.indexOf('answer');
  return i >= 0 ? i : null;
}

/** Juste si le poids posé sur « Réponse » est le poids différent. Aucun : pas de réponse. */
export function checkScale(state: ScaleState, secret: Secret): boolean | null {
  const a = answerOf(state);
  return a === null ? null : a === secret.odd;
}
