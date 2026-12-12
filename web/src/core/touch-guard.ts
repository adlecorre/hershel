/**
 * Empêche la page de défiler quand le doigt glisse sur une pièce qu'on déplace.
 *
 * Le CSS `touch-action: none` suffit sur Android, mais Safari iOS (iPhone, iPad) ne le
 * respecte pas toujours : la page défile, le navigateur annule la prise
 * (`pointercancel`) et la pièce reste en plan. On annule donc nous-mêmes le
 * défilement, au `touchmove` : un simple toucher reste un clic, et la page défile
 * toujours partout ailleurs.
 *
 * La liste reprend les éléments qui portent `touch-action: none` dans le CSS (un test
 * vérifie qu'elles restent d'accord).
 */
export const NO_SCROLL = [
  '.trace-button',
  '.cut-puzzle',
  '.slide-puzzle__piece',
  '.tile__piece',
  '.match',
  '.match__hit',
  '.drag-puzzle__piece',
  '.trace',
  '.scale__weight',
  '.place-target',
  '.coin__piece',
  '.connect__board',
  '.memo',
] as const;

const SELECTOR = NO_SCROLL.join(',');

/** Vrai si un glisser qui part de cet élément ne doit pas faire défiler la page. */
export function blocksScroll(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(SELECTOR) !== null;
}

/** À appeler une fois au démarrage. Renvoie de quoi le retirer (tests). */
export function installTouchGuard(doc: Document = document): () => void {
  const onMove = (e: TouchEvent) => {
    if (e.cancelable && blocksScroll(e.target)) e.preventDefault();
  };
  doc.addEventListener('touchmove', onMove, { passive: false });
  return () => doc.removeEventListener('touchmove', onMove);
}
