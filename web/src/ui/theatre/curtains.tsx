import { useEffect, useRef } from 'preact/hooks';

/**
 * Rideaux et lambrequin en pixel art, animés dans un canvas.
 *
 * L'image est calculée en basse résolution (1 pixel pour ~4 pixels d'écran), puis agrandie
 * sans lissage. Chaque pixel de tissu reçoit une teinte d'une petite palette, choisie par
 * l'éclairage des plis et un tramage ordonné (matrice de Bayer) : le rendu « pixel art »
 * vient de là. Les plis ondulent, le bord intérieur flotte, d'autant plus qu'on descend
 * (le tissu est tenu en haut), et un souffle lent module le tout.
 *
 * Coût : 15 images/s au repos (le rythme du pixel art animé), 60 pendant l'ouverture ou la
 * fermeture ; arrêt quand l'onglet est caché ; image fixe si l'utilisateur réduit les
 * animations.
 */

// 9 teintes rapprochées : le tramage passe d'une teinte à sa voisine sans faire de bruit.
const VELVET = [
  0x2e040c, 0x420712, 0x570a18, 0x6e0f20, 0x861528, 0x9e1c31, 0xb6263b, 0xcc3848, 0xdf5562,
];
const GOLD = [0x6e4512, 0xb07a24, 0xe3b04b, 0xf7dc8a];
const OUTLINE = 0x22040a;
const IDLE_FPS = 15;
const MOVE_MS = 650;

/** Matrice de Bayer 4×4, ramenée entre -0,5 et 0,5. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);
/** Force du tramage (1 = un cran de palette) : discret, pour un tissu plus doux. */
const DITHER = 0.7;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Couleur 0xRRGGBB -> pixel RGBA opaque (ordre des octets de l'ImageData, petit-boutiste). */
const rgba = (c: number) => (0xff << 24) | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
const VELVET_PX = VELVET.map(rgba);
const GOLD_PX = GOLD.map(rgba);
const OUTLINE_PX = rgba(OUTLINE);
const SHADOW_PX = (0x70 << 24) | 0x000000;

function pick(palette: number[], light: number, x: number, y: number): number {
  const d = (BAYER[(y & 3) * 4 + (x & 3)] ?? 0) * DITHER;
  const i = clamp(Math.round(light * (palette.length - 1) + d), 0, palette.length - 1);
  return palette[i] ?? 0;
}

interface Layout {
  px: number;
  w: number;
  h: number;
  /** Largeur d'un rideau ouvert, hauteur du lambrequin (pixels du canvas). */
  open: number;
  valance: number;
}

export function layoutFor(width: number, height: number): Layout {
  // Même grain que la toile de fond (1 pixel pour 3), pour que le décor forme un tout.
  const px = Math.max(2, Math.round(width / 455));
  const w = Math.ceil(width / px);
  const h = Math.ceil(height / px);
  // Mêmes bornes que --curtain-w et --valance-h (theatre.css).
  const open = clamp(width * 0.07, 22, 120) / px;
  const valance = clamp(height * 0.09, 34, 96) / px;
  return { px, w, h, open, valance };
}

export function draw(buf: Uint32Array, L: Layout, t: number, openness: number) {
  const { w, h } = L;
  buf.fill(0);
  const gust = 0.65 + 0.35 * Math.sin(t * 0.23) * Math.sin(t * 0.071 + 1);
  const width = L.open + (w / 2 + 2 - L.open) * (1 - openness);
  // Largeur d'un pli (pixels du canvas) : 16 rideau fermé, 7 rideau tiré (le tissu se
  // resserre, mais un pli reste assez large pour se lire).
  const foldWidth = 9 + 12 * (1 - openness);

  for (let y = Math.floor(L.valance * 0.6); y < h; y++) {
    const v = y / h;
    const free = v ** 1.4; // le bas flotte, le haut est tenu
    for (const side of [0, 1] as const) {
      const ph = side * 2.1;
      const wave =
        gust *
        (1 + 3.2 * free) *
        (Math.sin(2 * Math.PI * (t * 0.31 + v * 1.25) + ph) +
          0.45 * Math.sin(2 * Math.PI * (t * 0.17 - v * 2.6) + ph * 1.7));
      // Ouvert, le rideau est retenu : son bord s'évase légèrement vers le bas.
      const edge = Math.round(width + wave + openness * 2.5 * Math.sin(Math.PI * v));
      for (let i = 0; i < edge && i < w; i++) {
        // Les plis partent du bord extérieur (fixe) : ils glissent avec le bord intérieur.
        const sway = (0.35 + free) * 1.3 * Math.sin(2 * Math.PI * (t * 0.27 + v * 1.1) + ph);
        const fold = 0.5 + 0.5 * Math.cos(2 * Math.PI * (i / foldWidth) + sway);
        // Ombre sous le lambrequin, en bas, et le long du bord intérieur.
        const shade = 1 - 0.35 * Math.max(0, 1 - (y - L.valance) / (h * 0.12)) - 0.25 * v * v;
        const rim = 1 - 0.3 * clamp(1 - (edge - i) / 3, 0, 1);
        const x = side === 0 ? i : w - 1 - i;
        let c: number;
        if (i === edge - 1) c = OUTLINE_PX;
        else if (i === edge - 2) c = pick(GOLD_PX, 0.55 + 0.4 * fold, x, y);
        else c = pick(VELVET_PX, fold * 0.85 * shade * rim + 0.08, x, y);
        buf[y * w + x] = c;
      }
      // Ombre portée du rideau sur la scène.
      for (let k = 0; k < 2; k++) {
        const i = edge + k;
        if (i >= w / 2) break;
        const x = side === 0 ? i : w - 1 - i;
        if (buf[y * w + x] === 0) buf[y * w + x] = SHADOW_PX;
      }
    }
  }

  // Lambrequin : festons qui ondulent à peine, liseré doré.
  const scallop = 18;
  const depth = 4;
  for (let x = 0; x < w; x++) {
    const s = ((x % scallop) + 0.5) / scallop - 0.5;
    const bottom =
      L.valance +
      depth * Math.sqrt(Math.max(0, 1 - 4 * s * s)) +
      0.6 * Math.sin(2 * Math.PI * (t * 0.4 + x / 90));
    const fold = 0.5 + 0.5 * Math.cos(2 * Math.PI * s);
    for (let y = 0; y < bottom && y < h; y++) {
      const v = y / Math.max(bottom, 1);
      let c: number;
      if (y >= bottom - 1) c = OUTLINE_PX;
      else if (Math.abs(y - (L.valance - 2.5)) < 1) c = pick(GOLD_PX, 0.6 + 0.35 * fold, x, y);
      else c = pick(VELVET_PX, (0.25 + 0.6 * fold) * (0.55 + 0.45 * v), x, y);
      buf[y * w + x] = c;
    }
    for (let y = Math.ceil(bottom); y < bottom + 2 && y < h; y++) {
      if (buf[y * w + x] === 0) buf[y * w + x] = SHADOW_PX;
    }
  }
}

export function Curtains({ open }: { open: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(open ? 1 : 0);
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    target.current = open ? 1 : 0;
    kick.current();
  }, [open]);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let L = layoutFor(innerWidth, innerHeight);
    let image = g.createImageData(L.w, L.h);
    let buf = new Uint32Array(image.data.buffer);
    let openness = target.current;
    let from = openness;
    let moveStart = -1;
    let last = -Infinity;
    let raf = 0;
    const t0 = performance.now();

    const resize = () => {
      L = layoutFor(innerWidth, innerHeight);
      c.width = L.w;
      c.height = L.h;
      image = g.createImageData(L.w, L.h);
      buf = new Uint32Array(image.data.buffer);
      last = -Infinity;
      schedule();
    };
    const frame = (now: number) => {
      raf = 0;
      const moving = openness !== target.current;
      if (moving) {
        if (moveStart < 0) {
          moveStart = now;
          from = openness;
        }
        const k = reduced.matches ? 1 : clamp((now - moveStart) / MOVE_MS, 0, 1);
        openness = from + (target.current - from) * easeInOut(k);
        if (k >= 1) {
          openness = target.current;
          moveStart = -1;
        }
      }
      if (moving || now - last >= 1000 / IDLE_FPS) {
        last = now;
        const t = reduced.matches ? 0 : (now - t0) / 1000;
        draw(buf, L, t, openness);
        g.putImageData(image, 0, 0);
      }
      if (!reduced.matches || openness !== target.current) schedule();
    };
    function schedule() {
      if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
    }
    kick.current = schedule;
    const onVisibility = () => schedule();

    resize();
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    reduced.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', schedule);
      kick.current = () => {};
    };
  }, []);

  return <canvas ref={canvas} class="curtains" aria-hidden="true" />;
}
