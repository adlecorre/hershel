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
  | { name: 'settings' }
  /** Page de test, non liée : séquence de jugement. */
  | { name: 'judgement-lab' }
  /** Page de test, non liée : bruitages des mécaniques. */
  | { name: 'sound-lab' };

export function parseHash(hash: string): Route {
  const m = /^#\/puzzle\/(\d+)$/.exec(hash);
  if (m?.[1]) return { name: 'puzzle', id: Number(m[1]) };
  const list = /^#\/enigmes(?:\?type=([a-z-]+))?$/.exec(hash);
  if (list) return list[1] ? { name: 'list', kind: list[1] } : { name: 'list' };
  if (hash === '#/test/jugement') return { name: 'judgement-lab' };
  if (hash === '#/test/sons') return { name: 'sound-lab' };
  if (hash === '#/jeux') return { name: 'games' };
  if (hash === '#/credits') return { name: 'credits' };
  if (hash === '#/parametres') return { name: 'settings' };
  return { name: 'home' };
}

export const hrefFor = {
  home: () => '#/',
  games: () => '#/jeux',
  credits: () => '#/credits',
  settings: () => '#/parametres',
  list: (kind?: string) => (kind ? `#/enigmes?type=${kind}` : '#/enigmes'),
  puzzle: (id: number) => `#/puzzle/${id}`,
  judgementLab: () => '#/test/jugement',
  soundLab: () => '#/test/sons',
};

/** Plans de la scène (caméra) et écrans « rideau ouvert ». */
export const isScene = (r: Route) =>
  r.name === 'home' || r.name === 'games' || r.name === 'credits';

/**
 * Décor d'un écran : la scène (caméra), une page entre les rideaux noués, ou l'énigme
 * seule, rideaux retirés pour lui laisser toute la place. Changer de décor fait tomber
 * le rideau.
 */
export type Stage = 'scene' | 'page' | 'bare';
export const stageOf = (r: Route): Stage =>
  isScene(r) ? 'scene' : r.name === 'puzzle' ? 'bare' : 'page';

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
