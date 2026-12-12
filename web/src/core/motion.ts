/**
 * Animations réduites (réglage du système) : pas d'écran d'ouverture, pas de séquence de
 * jugement qui clignote, des glissements immédiats. Lu à chaque appel : le réglage peut
 * changer pendant la visite. Hors navigateur (tests), jamais réduit.
 */
export const reducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
