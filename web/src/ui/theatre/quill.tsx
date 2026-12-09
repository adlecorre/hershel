import { useEffect, useRef } from 'preact/hooks';
import { assetRef, type Catalog } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';

/** Durée d'une image (choisie à l'œil : l'original n'en donne pas). */
const FRAME_MS = 140;
/** Agrandissement des images de 40 px du jeu. */
const SCALE = 2;

/**
 * Plume du jeu qui s'agite pendant l'attente (sprite `loading`). L'animation tourne
 * dans le navigateur (Web Animations, pas discrets) : aucune boucle JS. Image fixe si
 * les animations sont réduites ; rien si le jeu n'a pas ce sprite.
 */
export function LoadingQuill({ catalog }: { catalog: Catalog }) {
  const ref = useRef<HTMLSpanElement>(null);
  const logical = catalog.game.ui?.loading;
  const sheet = assetRef(catalog, logical);
  const sprites = logical ? catalog.game.sprites?.[logical] : undefined;
  const sequence = sprites && Object.values(sprites.animations)[0];
  const first = sprites?.frames[sequence?.[0] ?? 0];
  const size = sheet?.width && sheet.height ? { width: sheet.width, height: sheet.height } : null;

  useEffect(() => {
    const el = ref.current;
    if (!el || !size || !sprites || !sequence?.length) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const positions = [...sequence, sequence[0] ?? 0].map((i) => {
      const f = sprites.frames[i];
      return f ? frameStyle('', size, f).backgroundPosition : undefined;
    });
    if (positions.some((p) => p === undefined)) return;
    const animation = el.animate(
      positions.map((backgroundPosition) => ({ backgroundPosition, easing: 'step-end' })),
      { duration: sequence.length * FRAME_MS, iterations: Infinity },
    );
    return () => animation.cancel();
  }, [sheet?.src, sprites]);

  if (!sheet || !size || !first) return null;
  return (
    <span
      ref={ref}
      class="quill"
      aria-hidden="true"
      style={{
        ...frameStyle(sheet.src, size, first),
        width: `${first.width * SCALE}px`,
        height: `${first.height * SCALE}px`,
      }}
    />
  );
}
