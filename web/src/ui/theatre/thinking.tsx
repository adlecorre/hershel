import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { parseSketch, type Sketch } from './sketch-svg.ts';
import {
  sketchBox,
  freeCells,
  placeSketches,
  seeded,
  shuffle,
  type Box,
  type Slot,
} from './sketch-layout.ts';

/**
 * Fond des énigmes : la réflexion du professeur, en croquis à l'encre d'or qui se tracent
 * lentement puis s'effacent. Les croquis sont les fichiers SVG de assets/croquis (voir son
 * LISEZMOI) ; ils sont posés dans les zones que l'énigme laisse libres (sketch-layout.ts),
 * tirés au hasard pour chaque énigme. Très pâles : ils occupent le regard sans gêner.
 *
 * Coût : CSS seul, chaque croquis dans son propre petit SVG (une petite zone repeinte à la
 * fois) ; immobiles si le visiteur réduit les animations. Le navigateur suspend les
 * animations d'un onglet caché.
 */

/** Durée d'un cycle de tracé [s] (keyframes « sketch », styles/theatre.css). */
const CYCLE = 18;

const FILES = import.meta.glob<string>('../../assets/croquis/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const PARSED = Object.entries(FILES).map(([path, source]) => {
  const name = path.replace(/^.*\/|\.svg$/g, '');
  return { name, sketch: parseSketch(name, source) };
});

/** Croquis lus dans le dossier. */
export const SKETCHES: Sketch[] = PARSED.flatMap((p) => (p.sketch ? [p.sketch] : []));
/** Fichiers du dossier sans aucun trait lisible (page de test des croquis). */
export const UNREADABLE: string[] = PARSED.filter((p) => !p.sketch).map((p) => p.name);

/** Ce que les croquis évitent : l'énigme, ses commandes et le bouton du son. */
export const OBSTACLES = '.puzzle__text, .puzzle__board, .puzzle__commands, .sound';

/** Nombre tiré d'un texte (numéro de l'énigme), pour un hasard propre à chaque énigme. */
const hash = (text: string) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};

/** Taille d'un croquis [px] : un dixième du petit côté de l'écran, entre 64 et 120 px. */
const sketchSize = (area: Box) => Math.min(120, Math.max(64, Math.min(area.w, area.h) * 0.1));

const toBox = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height });

/** Recadre un croquis sur ce qui est dessiné (une page A4 presque vide, par exemple). */
const fitted = new Map<string, string>();

function useFit(sketch: Sketch) {
  const svg = useRef<SVGSVGElement>(null);
  const group = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const known = fitted.get(sketch.name);
    if (known) {
      svg.current?.setAttribute('viewBox', known);
      return;
    }
    if (!group.current?.getBBox) return;
    try {
      const b = group.current.getBBox();
      if (b.width > 0 || b.height > 0) {
        const pad = Math.max(b.width, b.height) * 0.06;
        const box = `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}`;
        fitted.set(sketch.name, box);
        svg.current?.setAttribute('viewBox', box);
      }
    } catch {
      // getBBox refuse un élément non affiché : on garde le viewBox du fichier.
    }
  }, [sketch]);
  return { svg, group, viewBox: fitted.get(sketch.name) ?? sketch.viewBox };
}

/** Un croquis seul, tracé en entier (galerie de la page de test). */
export function SketchIcon({ sketch }: { sketch: Sketch }) {
  const { svg, group, viewBox } = useFit(sketch);
  return (
    <svg ref={svg} class="sketch-icon" viewBox={viewBox} aria-hidden="true">
      <g ref={group}>
        {sketch.strokes.map((s, i) => (
          <path key={i} d={s.d} transform={s.transform} />
        ))}
      </g>
    </svg>
  );
}

function SketchArt({
  sketch,
  slot,
  area,
  size,
}: {
  sketch: Sketch;
  slot: Slot;
  area: Box;
  size: number;
}) {
  const { svg, group, viewBox } = useFit(sketch);
  const box = sketchBox(slot.cell, area, size * slot.scale);
  return (
    <svg
      ref={svg}
      class="thinking__sketch"
      viewBox={viewBox}
      style={{
        left: `${box.x - area.x}px`,
        top: `${box.y - area.y}px`,
        width: `${box.w}px`,
        height: `${box.h}px`,
        rotate: `${slot.tilt}deg`,
      }}
    >
      <g ref={group}>
        {sketch.strokes.map((s, i) => (
          <path
            key={i}
            d={s.d}
            transform={s.transform}
            pathLength={1}
            style={{ animationDelay: `${slot.delay}s` }}
          />
        ))}
      </g>
    </svg>
  );
}

export function Thinking({
  seed,
  avoid = OBSTACLES,
  still = false,
}: {
  seed: string;
  /** Sélecteur des éléments à éviter. */
  avoid?: string;
  /** Croquis tous tracés, sans animation (page de test). */
  still?: boolean;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ area: Box; size: number; slots: Slot[] } | null>(null);

  useEffect(() => {
    const el = layer.current;
    if (!el || !SKETCHES.length) return;
    const random = seeded(hash(seed));
    // Ordre des croquis propre à l'énigme.
    const order = shuffle(
      SKETCHES.map((_, i) => i),
      random,
    );
    let slots: Slot[] = [];
    let shown = '';
    let frame = 0;
    const measure = () => {
      frame = 0;
      const area = toBox(el.getBoundingClientRect());
      const obstacles = [...document.querySelectorAll(avoid)].map((o) =>
        toBox(o.getBoundingClientRect()),
      );
      const size = sketchSize(area);
      slots = placeSketches(
        slots,
        // Marge : un croquis penché (jusqu'à 12°) déborde un peu de son carré.
        freeCells(area, obstacles, size, 8 + size * 0.1),
        SKETCHES.length,
        CYCLE,
        random,
        area,
        size,
      );
      // Pas de rendu si rien n'a bougé (les énigmes modifient souvent leur page).
      const key = JSON.stringify([area, size, slots]);
      if (key === shown) return;
      shown = key;
      // Le rang du croquis suit l'ordre tiré pour cette énigme.
      setState({ area, size, slots: slots.map((s) => ({ ...s, sketch: order[s.sketch] ?? 0 })) });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    // L'énigme se monte après le fond : on attend qu'elle soit en place.
    schedule();
    const resize = new ResizeObserver(schedule);
    resize.observe(el);
    const watch = () => document.querySelectorAll(avoid).forEach((o) => resize.observe(o));
    const mutations = new MutationObserver(() => {
      watch();
      schedule();
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    watch();
    addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      removeEventListener('scroll', schedule);
    };
  }, [seed, avoid]);

  return (
    <div class={`thinking${still ? ' thinking--still' : ''}`} ref={layer} aria-hidden="true">
      {state?.slots.map((slot) => {
        const sketch = SKETCHES[slot.sketch];
        return (
          sketch && (
            <SketchArt
              key={`${slot.cell}-${slot.sketch}`}
              sketch={sketch}
              slot={slot}
              area={state.area}
              size={state.size}
            />
          )
        );
      })}
    </div>
  );
}
