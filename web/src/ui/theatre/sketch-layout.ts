/**
 * Où poser les croquis du fond des énigmes : des positions candidates sur une grille fine
 * (COLS × ROWS), fixée en proportion de l'écran ; un croquis (un carré de `size` px centré
 * sur la position) y va s'il ne touche ni l'énoncé, ni le plateau, ni les commandes, ni le
 * bouton du son. Les positions sont numérotées de la même façon quelle que soit la taille
 * de l'écran : un croquis déjà posé reste à sa place tant qu'il y tient (replier
 * l'énoncé, ouvrir les notes, tourner la tablette).
 */

export const COLS = 48;
export const ROWS = 36;
/** Au plus tant de croquis à la fois : assez pour remplir, pas assez pour encombrer. */
export const MAX_SKETCHES = 10;
/** Écart minimal entre deux croquis, en tailles de croquis (centre à centre). */
const SPACING = 1.5;
/** Tailles essayées, de la normale à la plus petite : les bandes étroites (au-dessus et
    au-dessous du plateau) reçoivent des croquis plus petits. */
export const SCALES = [1, 0.8, 0.65] as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Slot {
  cell: number;
  /** Rang du dessin dans la liste (tirée au hasard pour chaque énigme). */
  sketch: number;
  tilt: number;
  /** Décalage dans le cycle de tracé [s]. */
  delay: number;
  /** Taille, en part de la taille normale (SCALES). */
  scale: number;
}

/** Mélange sur place (Fisher-Yates) avec le hasard donné. */
export function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = items[i] as T;
    items[i] = items[j] as T;
    items[j] = a;
  }
  return items;
}

/** Hasard reproductible (mulberry32) : même énigme, même tirage. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Centre d'une position candidate, en px. */
export function cellCenter(cell: number, area: Box): { x: number; y: number } {
  return {
    x: area.x + ((cell % COLS) + 0.5) * (area.w / COLS),
    y: area.y + (Math.floor(cell / COLS) + 0.5) * (area.h / ROWS),
  };
}

/** Carré occupé par un croquis de `size` px posé à cette position. */
export function sketchBox(cell: number, area: Box, size: number): Box {
  const c = cellCenter(cell, area);
  return { x: c.x - size / 2, y: c.y - size / 2, w: size, h: size };
}

const overlaps = (a: Box, b: Box, margin: number) =>
  a.x < b.x + b.w + margin &&
  b.x - margin < a.x + a.w &&
  a.y < b.y + b.h + margin &&
  b.y - margin < a.y + a.h;

/**
 * Positions où un croquis tient entier dans l'écran, à l'écart des obstacles, avec la plus
 * grande taille (SCALES) qui y tient.
 */
export function freeCells(
  area: Box,
  obstacles: Box[],
  size: number,
  margin = 8,
): Map<number, number> {
  const free = new Map<number, number>();
  for (let cell = 0; cell < COLS * ROWS; cell++) {
    for (const scale of SCALES) {
      const box = sketchBox(cell, area, size * scale);
      const inside =
        box.x >= area.x &&
        box.y >= area.y &&
        box.x + box.w <= area.x + area.w &&
        box.y + box.h <= area.y + area.h;
      if (inside && !obstacles.some((o) => overlaps(box, o, margin))) {
        free.set(cell, scale);
        break;
      }
    }
  }
  return free;
}

/**
 * Garde les croquis dont la position est encore libre, puis complète avec des positions
 * libres tirées au hasard, assez loin les unes des autres. Les nouveaux reçoivent le croquis
 * suivant de la liste et un décalage qui étale les tracés sur le cycle.
 */
export function placeSketches(
  previous: Slot[],
  free: Map<number, number>,
  sketchCount: number,
  cycle: number,
  random: () => number,
  area: Box,
  size: number,
): Slot[] {
  const close = (a: Slot, cell: number, scale: number) => {
    const [p, q] = [cellCenter(a.cell, area), cellCenter(cell, area)];
    return Math.hypot(p.x - q.x, p.y - q.y) < ((a.scale + scale) / 2) * size * SPACING;
  };
  if (!sketchCount) return [];
  // Un croquis reste s'il tient encore à sa taille.
  const kept = previous.filter((s) => (free.get(s.cell) ?? 0) >= s.scale);
  // Les grandes tailles d'abord, chacune dans un ordre tiré au hasard.
  const candidates = SCALES.flatMap((scale) =>
    shuffle(
      [...free].filter(([c, sc]) => sc === scale && !kept.some((s) => s.cell === c)),
      random,
    ),
  );
  const slots = [...kept];
  const distance = (a: number, b: number) => {
    const [p, q] = [cellCenter(a, area), cellCenter(b, area)];
    return Math.hypot(p.x - q.x, p.y - q.y);
  };
  // Le dessin dont l'exemplaire le plus proche est le plus loin (jamais vu d'abord) :
  // deux mêmes dessins ne se retrouvent pas côte à côte.
  const pick = (cell: number) => {
    let best = 0;
    let bestScore = -1;
    for (let k = 0; k < sketchCount; k++) {
      const same = slots.filter((s) => s.sketch === k);
      const score = same.length ? Math.min(...same.map((s) => distance(s.cell, cell))) : Infinity;
      if (score > bestScore) [best, bestScore] = [k, score];
    }
    return best;
  };
  for (const [cell, scale] of candidates) {
    if (slots.length >= MAX_SKETCHES) break;
    if (slots.some((s) => close(s, cell, scale))) continue;
    slots.push({
      cell,
      scale,
      sketch: pick(cell),
      tilt: Math.round((random() * 2 - 1) * 12),
      delay: +((slots.length * cycle) / MAX_SKETCHES).toFixed(2),
    });
  }
  return slots;
}
