import type { Mechanic } from './types.ts';

/**
 * Registre des mécaniques, indexé par le nom donné dans Puzzle.mechanic.
 * Chaque plugin est chargé à la demande : son code n'est téléchargé que si une énigme l'utilise.
 */
const loaders: Record<string, () => Promise<Mechanic>> = {
  Coin: () => import('./coin/index.tsx').then((m) => m.mechanic),
  Connect: () => import('./connect/index.tsx').then((m) => m.mechanic),
  Cup: () => import('./cup/index.tsx').then((m) => m.mechanic),
  'Cut Puzzle': () => import('./cut-puzzle/index.tsx').then((m) => m.mechanic),
  'Drag Puzzle': () => import('./drag-puzzle/index.tsx').then((m) => m.mechanic),
  'Draw Input2': () => import('./draw-input/index.tsx').then((m) => m.mechanic),
  'Free Button': () => import('./free-button/index.tsx').then((m) => m.mechanic),
  Match: () => import('./match/index.tsx').then((m) => m.mechanic),
  'On Off': () => import('./on-off/index.tsx').then((m) => m.mechanic),
  'Place Target': () => import('./place-target/index.tsx').then((m) => m.mechanic),
  Queen: () => import('./queen/index.tsx').then((m) => m.mechanic),
  'River Cross': () => import('./river/index.tsx').then((m) => m.mechanic),
  'River Cross 2': () => import('./river/index.tsx').then((m) => m.mechanic),
  Scale: () => import('./scale/index.tsx').then((m) => m.mechanic),
  'Slide Puzzle': () => import('./slide-puzzle/index.tsx').then((m) => m.mechanic),
  'Slide Puzzle 2': () => import('./slide-puzzle/index.tsx').then((m) => m.mechanic),
  Tile: () => import('./tile/index.tsx').then((m) => m.mechanic),
  Trace: () => import('./trace/index.tsx').then((m) => m.mechanic),
  'Trace Button': () => import('./trace-button/index.tsx').then((m) => m.mechanic),
};

export function hasMechanic(name: string): boolean {
  return Object.hasOwn(loaders, name);
}

/** Le plugin, ou null si la mécanique n'est pas encore codée ou ne se charge pas. */
export async function loadMechanic(name: string): Promise<Mechanic | null> {
  const loader = Object.hasOwn(loaders, name) ? loaders[name] : undefined;
  if (!loader) return null;
  try {
    return await loader();
  } catch (error) {
    console.error(`Mécanique « ${name} » : échec du chargement`, error);
    return null;
  }
}
