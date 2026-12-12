/**
 * Lecture d'un croquis SVG du dossier assets/croquis : on n'en garde que la géométrie des
 * traits, chaque forme devenue un tracé (<path>), avec les transformations de ses groupes.
 * Couleurs, remplissages, épaisseurs, styles, textes et images sont ignorés : le site
 * dessine tous les croquis de la même encre, et le tracé progressif (pathLength) marche
 * pour tout tracé.
 *
 * Rien du fichier n'est injecté tel quel dans la page : on lit des nombres et des tracés,
 * que Preact remet dans des éléments neufs.
 */

export interface SketchStroke {
  d: string;
  /** Transformations des groupes parents puis de la forme, dans l'ordre SVG. */
  transform?: string;
}

export interface Sketch {
  name: string;
  /** viewBox du fichier (recadré sur le dessin à l'affichage, thinking.tsx). */
  viewBox: string;
  strokes: SketchStroke[];
}

/** Contenus qui ne se dessinent pas d'eux-mêmes : on ne descend pas dedans. */
const SKIPPED = new Set([
  'defs',
  'clippath',
  'mask',
  'symbol',
  'marker',
  'pattern',
  'lineargradient',
  'radialgradient',
  'filter',
  'metadata',
  'title',
  'desc',
  'style',
  'script',
  'text',
  'image',
  'foreignobject',
]);

const num = (el: Element, name: string) => {
  const v = parseFloat(el.getAttribute(name) ?? '');
  return Number.isFinite(v) ? v : 0;
};

const points = (el: Element) =>
  (el.getAttribute('points') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter(Number.isFinite);

/** Une forme SVG en tracé équivalent, ou null si elle n'a rien à dessiner. */
export function shapeToPath(el: Element): string | null {
  switch (el.localName.toLowerCase()) {
    case 'path': {
      const d = el.getAttribute('d')?.trim();
      return d ? d : null;
    }
    case 'line':
      return `M${num(el, 'x1')} ${num(el, 'y1')}L${num(el, 'x2')} ${num(el, 'y2')}`;
    case 'polyline':
    case 'polygon': {
      const p = points(el);
      if (p.length < 4) return null;
      let d = `M${p[0]} ${p[1]}`;
      for (let i = 2; i + 1 < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`;
      return el.localName.toLowerCase() === 'polygon' ? `${d}Z` : d;
    }
    case 'rect': {
      const [x, y, w, h] = [num(el, 'x'), num(el, 'y'), num(el, 'width'), num(el, 'height')];
      if (w <= 0 || h <= 0) return null;
      return `M${x} ${y}h${w}v${h}h${-w}Z`;
    }
    case 'circle':
    case 'ellipse': {
      const cx = num(el, 'cx');
      const cy = num(el, 'cy');
      const circle = el.localName.toLowerCase() === 'circle';
      const rx = circle ? num(el, 'r') : num(el, 'rx');
      const ry = circle ? rx : num(el, 'ry');
      if (rx <= 0 || ry <= 0) return null;
      // Deux demi-arcs : un arc seul ne sait pas faire un tour complet.
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
    }
    default:
      return null;
  }
}

/** Lit le texte d'un fichier SVG ; null s'il n'est pas lisible ou n'a aucun trait. */
export function parseSketch(name: string, source: string): Sketch | null {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.localName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
    return null;
  }
  const strokes: SketchStroke[] = [];
  const walk = (el: Element, parent: string) => {
    for (const child of Array.from(el.children)) {
      const tag = child.localName.toLowerCase();
      if (SKIPPED.has(tag) || child.getAttribute('display') === 'none') continue;
      const own = child.getAttribute('transform')?.trim() ?? '';
      const transform = [parent, own].filter(Boolean).join(' ');
      if (tag === 'g' || tag === 'a' || tag === 'switch') {
        walk(child, transform);
        continue;
      }
      const d = shapeToPath(child);
      if (d) strokes.push(transform ? { d, transform } : { d });
    }
  };
  walk(root, '');
  if (!strokes.length) return null;
  const w = num(root, 'width') || 100;
  const h = num(root, 'height') || 100;
  const viewBox = root.getAttribute('viewBox')?.trim() || `0 0 ${w} ${h}`;
  return { name, viewBox, strokes };
}
