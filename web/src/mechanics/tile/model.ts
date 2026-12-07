import { paramsOf, type Puzzle, type Rect, type SpriteSheet } from '../../core/data.ts';
import { spriteImage, stageY } from '../stage.ts';

/**
 * Tile : poser des tuiles dans des emplacements (chiffres, cartes, morceaux de vase,
 * panneau électrique, tableau à reconstituer). Voir docs/mechanics/tile.md.
 */
export const OP = {
  tile: 115, // [x, y, planche.spr, numéro d'image (à partir de 1)]
  slot: 116, // [x, y]
  solutions: 118, // [nombre de solutions acceptées]
  place: 117, // [tuile, emplacement] ; emplacement < 0 : position de départ n° -e-1
  angle: 57, // [degrés] : orientation exigée pour le 117 qui précède
  rotate: 181, // [x, y, l, h] : zone qui fait tourner la tuile de la position n
} as const;

export interface Tile {
  index: number;
  /** Position de départ dans la scène (coin haut gauche). */
  home: { x: number; y: number };
  w: number;
  h: number;
  frame: Rect | null;
}

export interface Solution {
  /** Emplacement de chaque tuile, -1 si elle doit rester hors de la grille. */
  slot: number[];
  /** Orientation exigée de chaque tuile, en degrés, ou null si libre. */
  angle: (number | null)[];
}

export interface TileDef {
  sheet: string | undefined;
  tiles: Tile[];
  slots: { x: number; y: number }[];
  /** Sans opcode 116 : les emplacements sont les positions de départ (on échange). */
  inPlace: boolean;
  solutions: Solution[];
  rotateZones: { x: number; y: number; w: number; h: number }[];
}

/** Placement courant : emplacement (ou null) et orientation de chaque tuile. */
export interface Placement {
  slot: (number | null)[];
  angle: number[];
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseTile(puzzle: Puzzle, sheetOf: (name: string) => SpriteSheet | undefined) {
  const raw = paramsOf(puzzle, OP.tile);
  const sheet = spriteImage(raw[0]?.[2]);
  const sprites = sheet ? sheetOf(sheet) : undefined;
  const tiles: Tile[] = raw.map((a, index) => {
    const frame = sprites?.frames[num(a[3]) - 1] ?? null;
    return {
      index,
      home: { x: num(a[0]), y: stageY(num(a[1])) },
      w: frame?.width ?? 60,
      h: frame?.height ?? 60,
      frame,
    };
  });
  const slotArgs = paramsOf(puzzle, OP.slot);
  const inPlace = slotArgs.length === 0;
  const slots = inPlace
    ? tiles.map((t) => t.home)
    : slotArgs.map((a) => ({ x: num(a[0]), y: stageY(num(a[1])) }));

  // 117 et 57 s'enchaînent : il faut l'ordre brut des paramètres.
  const entries: { tile: number; slot: number; angle: number | null }[] = [];
  for (const { op, args } of puzzle.params) {
    if (op === OP.place) {
      const s = num(args[1]);
      entries.push({ tile: num(args[0]), slot: s < 0 ? -s - 1 : s, angle: null });
    } else if (op === OP.angle) {
      const last = entries[entries.length - 1];
      if (last) last.angle = num(args[0]);
    }
  }
  const count = Math.max(1, num(paramsOf(puzzle, OP.solutions)[0]?.[0]));
  const per = Math.floor(entries.length / count);
  const solutions: Solution[] = [];
  for (let k = 0; k < count && per > 0; k++) {
    const sol: Solution = { slot: tiles.map(() => -1), angle: tiles.map(() => null) };
    for (const e of entries.slice(k * per, (k + 1) * per)) {
      sol.slot[e.tile] = e.slot;
      sol.angle[e.tile] = e.angle;
    }
    solutions.push(sol);
  }

  const rotateZones = paramsOf(puzzle, OP.rotate).map((a) => ({
    x: num(a[0]),
    y: stageY(num(a[1])),
    w: num(a[2]),
    h: num(a[3]),
  }));
  return { sheet, tiles, slots, inPlace, solutions, rotateZones } satisfies TileDef;
}

export function startPlacement(def: TileDef): Placement {
  return {
    slot: def.tiles.map((t) => (def.inPlace ? t.index : null)),
    angle: def.tiles.map(() => 0),
  };
}

/** Pose une tuile dans un emplacement ; celle qui l'occupait prend la place libérée. */
export function place(p: Placement, tile: number, slot: number | null): Placement {
  const from = p.slot[tile] ?? null;
  const other = slot === null ? -1 : p.slot.findIndex((s, i) => s === slot && i !== tile);
  const next = [...p.slot];
  next[tile] = slot;
  if (other >= 0) next[other] = from;
  return { ...p, slot: next };
}

/** Tourne d'un quart de tour la tuile posée dans cet emplacement. */
export function rotateSlot(p: Placement, slot: number): Placement {
  const tile = p.slot.indexOf(slot);
  if (tile < 0) return p;
  return { ...p, angle: p.angle.map((a, i) => (i === tile ? (a + 90) % 360 : a)) };
}

/** null tant qu'un emplacement est vide : ce n'est pas encore une réponse. */
export function checkTile(def: TileDef, p: Placement): boolean | null {
  const filled = new Set(p.slot.filter((s) => s !== null));
  if (filled.size < def.slots.length) return null;
  const norm = (a: number) => ((a % 360) + 360) % 360;
  return def.solutions.some((sol) =>
    def.tiles.every((t) => {
      const want = sol.slot[t.index] ?? -1;
      const angle = sol.angle[t.index];
      if ((p.slot[t.index] ?? -1) !== want) return false;
      return angle === null || angle === undefined || norm(p.angle[t.index] ?? 0) === norm(angle);
    }),
  );
}

/** Première solution, comme si le joueur l'avait posée (mode débug). */
export function solveTile(def: TileDef): Placement {
  const sol = def.solutions[0];
  if (!sol) return startPlacement(def);
  return {
    slot: sol.slot.map((s) => (s < 0 ? null : s)),
    angle: sol.angle.map((a) => a ?? 0),
  };
}
