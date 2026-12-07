/**
 * Repère de la scène et conversion des coordonnées des paramètres GDS.
 *
 * Hypothèse (docs/mechanics/coordonnees.md) : dans la version HD, les coordonnées des
 * paramètres sont celles de l'image 768×568, mais décalées de 17 px vers le bas. Mesuré
 * sur Free Button (4 énigmes, décalage de 16 à 19 px) et confirmé sur Trace Button
 * (les cercles cibles tombent alors pile sur les objets).
 */
export const STAGE_WIDTH = 768;
export const STAGE_HEIGHT = 568;
export const PARAM_Y_OFFSET = 17;

/** Ordonnée dans l'image à partir d'une ordonnée de paramètre. */
export function stageY(paramY: number): number {
  return paramY - PARAM_Y_OFFSET;
}

/** Pourcentages CSS pour placer un élément dans la scène. */
export function percentBox(x: number, y: number, width: number, height: number) {
  return {
    left: `${(x / STAGE_WIDTH) * 100}%`,
    top: `${(y / STAGE_HEIGHT) * 100}%`,
    width: `${(width / STAGE_WIDTH) * 100}%`,
    height: `${(height / STAGE_HEIGHT) * 100}%`,
  };
}

/** Nom logique d'un sprite référencé dans les paramètres (« ?/q23_button.spr »). */
export function spriteImage(arg: unknown): string | undefined {
  if (typeof arg !== 'string' || !arg.endsWith('.spr')) return undefined;
  return `ani/${arg.replace(/^\?\//, '').replace(/\.spr$/, '')}.png`;
}
