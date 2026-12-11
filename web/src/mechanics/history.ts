/**
 * Pile des états passés, pour « Annuler le dernier coup ».
 *
 * Les états sont immuables : on garde la référence telle quelle. Une clé de fusion
 * regroupe une suite de petits pas en un seul coup (flèches du clavier, crans de molette
 * sur la même pièce) : tant que la clé ne change pas, seul l'état d'avant le premier pas
 * est gardé.
 */
export interface History<T> {
  /** Garde `before`, l'état d'avant le coup qu'on vient de jouer. */
  push(before: T, mergeKey?: string): void;
  /** Le dernier état gardé (retiré de la pile), ou undefined s'il n'y en a pas. */
  pop(): T | undefined;
  clear(): void;
  readonly size: number;
}

export function history<T>(): History<T> {
  let past: T[] = [];
  let lastKey: string | undefined;
  return {
    push(before, mergeKey) {
      if (mergeKey !== undefined && mergeKey === lastKey) return;
      past.push(before);
      lastKey = mergeKey;
    },
    pop() {
      lastKey = undefined;
      return past.pop();
    },
    clear() {
      past = [];
      lastKey = undefined;
    },
    get size() {
      return past.length;
    },
  };
}
