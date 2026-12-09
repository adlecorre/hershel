import { useEffect, useRef } from 'preact/hooks';

/**
 * Toile de fond pixelisée : l'image est réduite une fois dans un canvas (1 pixel pour
 * `pixel` pixels d'origine), puis affichée agrandie sans lissage (`image-rendering:
 * pixelated`). Un seul dessin au chargement : aucun rendu continu.
 */
export function PixelBackdrop({
  src,
  active,
  pixel = 3,
  position = 'center',
}: {
  src: string;
  active: boolean;
  pixel?: number;
  position?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const img = new Image();
    let alive = true;
    img.decoding = 'async';
    img.onload = () => {
      const c = canvas.current;
      if (!alive || !c) return;
      c.width = Math.max(1, Math.round(img.naturalWidth / pixel));
      c.height = Math.max(1, Math.round(img.naturalHeight / pixel));
      const g = c.getContext('2d');
      if (!g) return;
      g.imageSmoothingEnabled = true; // réduction propre, puis agrandissement net
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      c.dataset.ready = '';
    };
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src, pixel]);
  return (
    <canvas
      ref={canvas}
      class={`backdrop__layer${active ? ' backdrop__layer--active' : ''}`}
      style={{ objectPosition: position }}
      aria-hidden="true"
    />
  );
}
