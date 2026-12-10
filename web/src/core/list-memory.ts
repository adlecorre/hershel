import { hrefFor } from './router.ts';

/**
 * Dernière liste visitée : son filtre et sa position de défilement. En quittant une
 * énigme, on retrouve la liste comme on l'avait laissée. Gardée pour l'onglet
 * (sessionStorage) : elle survit à un rechargement, pas à une nouvelle visite.
 */
export interface ListPlace {
  kind?: string | undefined;
  y: number;
}

const KEY = 'hershel:list';

function read(): ListPlace | undefined {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ListPlace | null;
    return v && typeof v.y === 'number' ? v : undefined;
  } catch {
    return undefined;
  }
}

export function rememberList(place: ListPlace): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // Stockage refusé (navigation privée stricte) : on repartira du haut.
  }
}

/** Position à reprendre pour cette liste (même filtre), sinon le haut. */
export function listScroll(kind: string | undefined): number {
  const p = read();
  return p && (p.kind ?? '') === (kind ?? '') ? p.y : 0;
}

/** Adresse de la dernière liste visitée (avec son filtre). */
export function lastListHref(): string {
  return hrefFor.list(read()?.kind);
}
