import { useEffect, useRef } from 'preact/hooks';
import { assetRef, type Catalog } from '../core/data.ts';
import { frameStyle } from '../core/sprite.ts';

/** Durée d'une image de l'animation du jeu (mesurée à l'œil sur l'original : ~4 images à 60 Hz). */
const FRAME_MS = 70;
/** Taille affichée d'une image de 35 px (×2 paraissait trop gros sur le menu). */
const SCALE = 1.2;

/**
 * Anneaux dorés du jeu au point touché (sprite `tapEffect`). Les éléments sont créés
 * hors de Preact : un clic ne provoque aucun rendu de l'application, et rien ne tourne
 * entre deux clics. Absent si le jeu n'a pas ce sprite ou si les animations sont réduites.
 */
export function TapEffect({ catalog }: { catalog: Catalog }) {
  const layer = useRef<HTMLDivElement>(null);
  const logical = catalog.game.ui?.tapEffect;
  const sheet = assetRef(catalog, logical);
  const sprites = logical ? catalog.game.sprites?.[logical] : undefined;

  useEffect(() => {
    const root = layer.current;
    const sequence = sprites && Object.values(sprites.animations)[0];
    if (!root || !sheet?.width || !sheet.height || !sprites || !sequence?.length) return;
    const size = { width: sheet.width, height: sheet.height };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    const onDown = (e: PointerEvent) => {
      if (reduced.matches || !e.isPrimary) return;
      const el = document.createElement('span');
      el.className = 'tap-effect';
      root.append(el);
      let i = 0;
      const step = () => {
        const f = sprites.frames[sequence[i] ?? -1];
        // La dernière image de la séquence est vide : on s'arrête dessus.
        if (!f || i === sequence.length - 1) return el.remove();
        Object.assign(el.style, frameStyle(sheet.src, size, f), {
          left: `${e.clientX}px`,
          top: `${e.clientY}px`,
          width: `${f.width * SCALE}px`,
          height: `${f.height * SCALE}px`,
        });
        i += 1;
        setTimeout(step, FRAME_MS);
      };
      step();
    };
    addEventListener('pointerdown', onDown, { passive: true });
    // Signal « à l'écoute » : l'effet s'installe après l'affichage (utile aux tests).
    root.dataset.ready = '';
    return () => {
      removeEventListener('pointerdown', onDown);
      delete root.dataset.ready;
    };
  }, [sheet?.src, sprites]);

  if (!sheet || !sprites) return null;
  return <div class="tap-layer" ref={layer} aria-hidden="true" />;
}
