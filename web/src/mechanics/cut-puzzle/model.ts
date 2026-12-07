import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * Cut Puzzle : tracer des traits entre des points (découpes sur grille, cordes entre
 * piquets, élastiques de pêle-mêle, itinéraires). Voir docs/mechanics/cut-puzzle.md.
 *
 * Toute la logique travaille dans le repère des paramètres (« repère grille ») ;
 * seul l'affichage convertit vers la scène.
 */
export const OP = {
  region: 159, // [x1, y1, x2, y2, type] type 1 = zone où tracer, 2 = zone interdite
  pin: 160, // [x, y]
  solution: 161, // [x1, y1, x2, y2]
  origin: 163, // [x, y] position du repère grille dans l'image
  halfScale: 165, // présent : repère grille à l'échelle ½
  mode: 170, // [mode] 0 = découpe sur grille (traits horizontaux/verticaux) ; 1, 2, 4 = libres
  maxLines: 39, // [n]
  lineColor: 66, // [r, g, b]
  cutColor: 172, // [r, g, b] couleur du trait en mode 0
  pinColor: 173, // [r, g, b] point de départ du trait en cours
} as const;

export interface Point {
  x: number;
  y: number;
}

interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Line {
  a: number; // indices de points
  b: number;
}

export interface CutDef {
  mode: number;
  pins: Point[];
  /** Réponses acceptées : chacune est un ensemble trié de morceaux élémentaires. */
  solutions: string[][];
  /** Les mêmes réponses, en traits entre points tels que listés par le jeu (mode débug). */
  answers: Line[][];
  allowed: Box[];
  forbidden: Box[];
  maxLines: number | null;
  origin: Point;
  scale: number;
  lineColor: string;
  pinColor: string;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const rgb = (args: unknown[] | undefined, fallback: string) =>
  args ? `rgb(${num(args[0])} ${num(args[1])} ${num(args[2])})` : fallback;
const box = (x1: number, y1: number, x2: number, y2: number): Box => ({
  x1: Math.min(x1, x2),
  y1: Math.min(y1, y2),
  x2: Math.max(x1, x2),
  y2: Math.max(y1, y2),
});
const inBox = (b: Box, p: Point) => p.x >= b.x1 && p.x <= b.x2 && p.y >= b.y1 && p.y <= b.y2;

/** Clé d'un morceau, indépendante du sens. */
function pieceKey(p: Point, q: Point): string {
  const [u, v] = p.x < q.x || (p.x === q.x && p.y <= q.y) ? [p, q] : [q, p];
  return `${u.x},${u.y}-${v.x},${v.y}`;
}

/** Morceaux élémentaires d'un segment : entre points consécutifs qu'il traverse. */
export function pieces(pins: readonly Point[], p: Point, q: Point): { key: string; mid: Point }[] {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return [];
  const stops = new Map<number, Point>([
    [0, p],
    [1, q],
  ]);
  for (const c of pins) {
    const cross = dx * (c.y - p.y) - dy * (c.x - p.x);
    if (Math.abs(cross) > 1e-6 * len2) continue;
    const t = (dx * (c.x - p.x) + dy * (c.y - p.y)) / len2;
    if (t > 1e-9 && t < 1 - 1e-9) stops.set(t, c);
  }
  const ordered = [...stops.entries()].sort((a, b) => a[0] - b[0]).map(([, pt]) => pt);
  const out: { key: string; mid: Point }[] = [];
  for (let i = 1; i < ordered.length; i++) {
    const u = ordered[i - 1];
    const v = ordered[i];
    if (!u || !v) continue;
    out.push({ key: pieceKey(u, v), mid: { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 } });
  }
  return out;
}

export function parseCut(puzzle: Puzzle): CutDef {
  const pins = paramsOf(puzzle, OP.pin).map((a) => ({ x: num(a[0]), y: num(a[1]) }));
  const regions = paramsOf(puzzle, OP.region);
  const allowed = regions
    .filter((r) => r[4] === 1)
    .map((r) => box(num(r[0]), num(r[1]), num(r[2]), num(r[3])));
  const forbidden = regions
    .filter((r) => r[4] === 2)
    .map((r) => box(num(r[0]), num(r[1]), num(r[2]), num(r[3])));
  const [origin] = paramsOf(puzzle, OP.origin);
  const [mode] = paramsOf(puzzle, OP.mode);
  const [max] = paramsOf(puzzle, OP.maxLines);
  const modeValue = num(mode?.[0]);
  const maxLines = max ? num(max[0]) : null;
  const raw = paramsOf(puzzle, OP.solution);
  const segments = raw.map((s) =>
    pieces(pins, { x: num(s[0]), y: num(s[1]) }, { x: num(s[2]), y: num(s[3]) }).map((p) => p.key),
  );
  const pinAt = (x: unknown, y: unknown) => pins.findIndex((p) => p.x === x && p.y === y);
  const rawLines = raw.map((s) => ({ a: pinAt(s[0], s[1]), b: pinAt(s[2], s[3]) }));
  // Hypothèse (énigme 97) : plus de segments que de traits permis = réponses alternatives.
  const alternatives = maxLines !== null && segments.length > maxLines;
  const solutions = (alternatives ? segments : [segments.flat()]).map((keys) =>
    [...new Set(keys)].sort(),
  );
  return {
    mode: modeValue,
    pins,
    solutions,
    answers: alternatives ? rawLines.map((l) => [l]) : [rawLines],
    allowed,
    forbidden,
    maxLines,
    origin: { x: num(origin?.[0]), y: num(origin?.[1]) },
    scale: paramsOf(puzzle, OP.halfScale).length > 0 ? 0.5 : 1,
    lineColor: rgb(
      paramsOf(puzzle, modeValue === 0 ? OP.cutColor : OP.lineColor)[0],
      'rgb(255 0 0)',
    ),
    pinColor: rgb(paramsOf(puzzle, OP.pinColor)[0], 'rgb(255 255 150)'),
  };
}

/** Repère grille -> image 768×568. */
export function toStage(def: CutDef, p: Point): Point {
  return { x: def.origin.x + p.x * def.scale, y: stageY(def.origin.y + p.y * def.scale) };
}

export function lineKeys(def: CutDef, line: Line): string[] {
  const a = def.pins[line.a];
  const b = def.pins[line.b];
  return a && b ? pieces(def.pins, a, b).map((p) => p.key) : [];
}

/** Un trait est-il permis : direction (mode grille), zones, doublon, nombre maximal. */
export function canDraw(def: CutDef, lines: readonly Line[], line: Line): boolean {
  const a = def.pins[line.a];
  const b = def.pins[line.b];
  if (!a || !b || line.a === line.b) return false;
  if (def.mode === 0 && a.x !== b.x && a.y !== b.y) return false;
  if (def.maxLines !== null && lines.length >= def.maxLines) return false;
  const parts = pieces(def.pins, a, b);
  if (parts.length === 0) return false;
  const ok = parts.every(
    ({ mid }) =>
      (def.allowed.length === 0 || def.allowed.some((r) => inBox(r, mid))) &&
      !def.forbidden.some((r) => inBox(r, mid)),
  );
  if (!ok) return false;
  const drawn = new Set(lines.flatMap((l) => lineKeys(def, l)));
  return parts.some((p) => !drawn.has(p.key));
}

/** null tant qu'aucun trait n'est tracé. */
export function checkCut(def: CutDef, lines: readonly Line[]): boolean | null {
  if (lines.length === 0) return null;
  const drawn = [...new Set(lines.flatMap((l) => lineKeys(def, l)))].sort();
  return def.solutions.some(
    (sol) => drawn.length === sol.length && drawn.every((k, i) => k === sol[i]),
  );
}

/** Traits de la première bonne réponse, sans ceux qui repassent sur un trait déjà tracé. */
export function solveCut(def: CutDef): Line[] {
  const lines: Line[] = [];
  const done = new Set<string>();
  for (const line of def.answers[0] ?? []) {
    const keys = lineKeys(def, line);
    if (keys.length === 0 || keys.every((k) => done.has(k))) continue;
    keys.forEach((k) => done.add(k));
    lines.push(line);
  }
  return lines;
}
