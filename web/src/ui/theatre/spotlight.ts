/** Le projecteur ne suit qu'en partie : il reste attiré par le centre de la scène. */
export const FOLLOW = 0.55;
/** Position de repos (en %), là où tombe la lumière quand personne ne bouge. */
export const REST = { x: 50, y: 38 } as const;

/** Position du projecteur (en %) pour un pointeur en (x, y) dans une fenêtre w × h. */
export function spotFor(x: number, y: number, w: number, h: number) {
  const toward = (p: number, size: number, rest: number) =>
    rest + ((p / size) * 100 - rest) * FOLLOW;
  return { x: toward(x, w, REST.x), y: toward(y, h, REST.y) };
}

/**
 * Fait suivre la souris au projecteur (variables --spot-x / --spot-y sur `el`).
 * Une écriture par image au plus ; le glissé est une transition CSS (@property).
 * Rien sur écran tactile ni quand les animations sont réduites.
 */
export function followPointer(el: HTMLElement): () => void {
  // Absent hors navigateur (jsdom) : on ne fait rien.
  if (typeof matchMedia !== 'function') return () => {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let last: PointerEvent | undefined;

  const write = (x: number, y: number) => {
    el.style.setProperty('--spot-x', `${x}%`);
    el.style.setProperty('--spot-y', `${y}%`);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || reduced.matches) return;
    last = e;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (!last) return;
      const s = spotFor(last.clientX, last.clientY, innerWidth, innerHeight);
      write(s.x, s.y);
    });
  };
  const onLeave = () => write(REST.x, REST.y);

  addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('mouseleave', onLeave);
  return () => {
    cancelAnimationFrame(frame);
    removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('mouseleave', onLeave);
  };
}
