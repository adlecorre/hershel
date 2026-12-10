import { paramsOf, type Puzzle } from '../../core/data.ts';
import { stageY } from '../stage.ts';

/**
 * River Cross et River Cross 2 : faire traverser la rivière sans qu'un animal en mange
 * un autre. Voir docs/mechanics/river.md.
 */
export const OP = {
  chicken: 49, // [x, y] : poussin (énigme 12)
  wolf: 50, // [x, y] : loup (12 et 28)
  man: 137, // [x, y] : passeur (28) ; 137 à 139 : hypothèse, d'après la taille des sprites
  sheep: 138, // [x, y] : mouton (28)
  cabbage: 139, // [x, y] : chou (28)
} as const;

export type Kind = keyof typeof OP;
/** Rive gauche (départ) ou droite (arrivée). */
export type Bank = 0 | 1;
/** Où se trouve chaque élément : sur une rive ou sur le radeau. */
export type Place = Bank | 'raft';

export interface Item {
  kind: Kind;
  /** Coin haut gauche sur la rive de départ (repère de la scène). */
  x: number;
  y: number;
}

export interface RiverDef {
  items: readonly Item[];
  capacity: number;
  /** 12 : n'importe quel animal mène le radeau ; 28 : seul le passeur. */
  driver: 'any' | 'man';
  /** 12 : loups contre poussins ; 28 : loup, mouton et chou. */
  rule: 'outnumber' | 'food-chain';
}

export interface RiverState {
  raft: Bank;
  where: readonly Place[];
  crossings: number;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export function parseRiver(puzzle: Puzzle): RiverDef {
  const items: Item[] = [];
  for (const kind of Object.keys(OP) as Kind[]) {
    for (const a of paramsOf(puzzle, OP[kind])) {
      items.push({ kind, x: num(a[0]), y: stageY(num(a[1])) });
    }
  }
  const farm = items.some((i) => i.kind === 'man');
  return {
    items,
    capacity: 2,
    driver: farm ? 'man' : 'any',
    rule: farm ? 'food-chain' : 'outnumber',
  };
}

export const startState = (def: RiverDef): RiverState => ({
  raft: 0,
  where: def.items.map(() => 0),
  crossings: 0,
});

export const aboard = (s: RiverState): number[] =>
  s.where.flatMap((w, i) => (w === 'raft' ? [i] : []));

/** Monter sur le radeau (s'il est à cette rive et qu'il reste de la place) ou en descendre. */
export function toggle(def: RiverDef, s: RiverState, i: number): RiverState {
  const w = s.where[i];
  if (w === undefined) return s;
  let next: Place;
  if (w === 'raft') next = s.raft;
  else if (w === s.raft && aboard(s).length < def.capacity) next = 'raft';
  else return s;
  return { ...s, where: s.where.map((p, j) => (j === i ? next : p)) };
}

/** Tous les passagers descendent sur la rive où le radeau est amarré. */
export function unload(s: RiverState): RiverState {
  return { ...s, where: s.where.map((p) => (p === 'raft' ? s.raft : p)) };
}

export function canCross(def: RiverDef, s: RiverState): boolean {
  const on = aboard(s);
  if (on.length === 0) return false;
  return def.driver === 'any' || on.some((i) => def.items[i]?.kind === 'man');
}

export function cross(def: RiverDef, s: RiverState): RiverState {
  if (!canCross(def, s)) return s;
  return { ...s, raft: s.raft === 0 ? 1 : 0, crossings: s.crossings + 1 };
}

/** Rive d'un élément, les passagers comptant avec la rive où le radeau est amarré. */
const bankOf = (s: RiverState, i: number): Bank => {
  const w = s.where[i];
  return w === 'raft' || w === undefined ? s.raft : w;
};

/** Éléments mangés dans cet état (vide : personne n'est en danger). */
export function victims(def: RiverDef, s: RiverState): number[] {
  const out: number[] = [];
  for (const bank of [0, 1] as const) {
    const here = def.items.flatMap((it, i) => (bankOf(s, i) === bank ? [{ ...it, i }] : []));
    const of = (k: Kind) => here.filter((h) => h.kind === k).map((h) => h.i);
    if (def.rule === 'outnumber') {
      const chicks = of('chicken');
      if (chicks.length > 0 && of('wolf').length > chicks.length) out.push(...chicks);
    } else if (of('man').length === 0) {
      const sheep = of('sheep');
      if (sheep.length > 0 && of('wolf').length > 0) out.push(...sheep);
      else if (sheep.length > 0) out.push(...of('cabbage'));
    }
  }
  return out;
}

export function isSolved(def: RiverDef, s: RiverState): boolean {
  return def.items.length > 0 && def.items.every((_, i) => bankOf(s, i) === 1);
}

/** null tant que rien n'a traversé ; vrai quand tout le monde est sur l'autre rive. */
export function checkRiver(def: RiverDef, s: RiverState): boolean | null {
  if (s.crossings === 0) return null;
  return isSolved(def, s) && victims(def, s).length === 0;
}

/** Une traversée : les éléments embarqués. */
export type Trip = readonly number[];

/** Toutes les façons d'embarquer de 1 à `capacity` éléments de cette rive. */
function loads(def: RiverDef, here: number[]): number[][] {
  const out: number[][] = [];
  const pick = (from: number, cur: number[]) => {
    if (cur.length > 0) out.push(cur);
    if (cur.length === def.capacity) return;
    for (let k = from; k < here.length; k++) pick(k + 1, [...cur, here[k] as number]);
  };
  pick(0, []);
  return out;
}

/**
 * Plus courte suite de traversées (parcours en largeur). Les éléments identiques sont
 * confondus dans la clé d'état, pour ne pas explorer six fois la même rive.
 */
export function solveRiver(def: RiverDef): Trip[] | null {
  const signature = (s: RiverState) => {
    const count: Record<string, number> = {};
    def.items.forEach((it, i) => {
      if (bankOf(s, i) === 0) count[it.kind] = (count[it.kind] ?? 0) + 1;
    });
    return `${s.raft}|${Object.keys(OP)
      .map((k) => count[k] ?? 0)
      .join(',')}`;
  };
  const start = startState(def);
  const seen = new Set([signature(start)]);
  let frontier: { s: RiverState; trips: Trip[] }[] = [{ s: start, trips: [] }];
  while (frontier.length > 0) {
    const next: typeof frontier = [];
    for (const { s, trips } of frontier) {
      const here = def.items.flatMap((_, i) => (s.where[i] === s.raft ? [i] : []));
      for (const load of loads(def, here)) {
        let t = load.reduce((acc, i) => toggle(def, acc, i), s);
        if (!canCross(def, t)) continue;
        t = cross(def, t);
        if (victims(def, t).length > 0) continue;
        t = aboard(t).reduce((acc, i) => toggle(def, acc, i), t);
        const done = [...trips, load];
        if (isSolved(def, t)) return done;
        const sig = signature(t);
        if (seen.has(sig)) continue;
        seen.add(sig);
        next.push({ s: t, trips: done });
      }
    }
    frontier = next;
  }
  return null;
}

/** Rejoue des traversées depuis le départ (passagers débarqués à chaque rive). */
export function play(def: RiverDef, trips: readonly Trip[]): RiverState {
  let s = startState(def);
  for (const load of trips) {
    s = load.reduce((acc, i) => toggle(def, acc, i), s);
    s = cross(def, s);
    s = aboard(s).reduce((acc, i) => toggle(def, acc, i), s);
  }
  return s;
}
