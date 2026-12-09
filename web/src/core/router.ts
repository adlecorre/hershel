import { useEffect, useState } from 'preact/hooks';

/**
 * Routes de l'application (routage par hash : fonctionne sur tout hébergement statique).
 * Accueil, choix du jeu et crédits sont trois plans d'une même scène (la caméra s'y
 * déplace) ; la liste et l'énigme se jouent rideau ouvert.
 */
export type Route =
  | { name: 'home' }
  | { name: 'games' }
  | { name: 'credits' }
  | { name: 'list'; kind?: string }
  | { name: 'puzzle'; id: number }
  /** Page de test, non liée : séquence de jugement. */
  | { name: 'judgement-lab' };

export function parseHash(hash: string): Route {
  const m = /^#\/puzzle\/(\d+)$/.exec(hash);
  if (m?.[1]) return { name: 'puzzle', id: Number(m[1]) };
  const list = /^#\/enigmes(?:\?type=([a-z-]+))?$/.exec(hash);
  if (list) return list[1] ? { name: 'list', kind: list[1] } : { name: 'list' };
  if (hash === '#/test/jugement') return { name: 'judgement-lab' };
  if (hash === '#/jeux') return { name: 'games' };
  if (hash === '#/credits') return { name: 'credits' };
  return { name: 'home' };
}

export const hrefFor = {
  home: () => '#/',
  games: () => '#/jeux',
  credits: () => '#/credits',
  list: (kind?: string) => (kind ? `#/enigmes?type=${kind}` : '#/enigmes'),
  puzzle: (id: number) => `#/puzzle/${id}`,
  judgementLab: () => '#/test/jugement',
};

/** Plans de la scène (caméra) et écrans « rideau ouvert ». */
export const isScene = (r: Route) =>
  r.name === 'home' || r.name === 'games' || r.name === 'credits';

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(location.hash));
    addEventListener('hashchange', onChange);
    // L'adresse a pu changer entre le premier rendu et cet abonnement (Preact lance les
    // effets après l'affichage) : sans cette relecture, ce changement serait perdu.
    onChange();
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
