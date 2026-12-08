import { useEffect, useState } from 'preact/hooks';

/** Routes de l'application (routage par hash : fonctionne sur tout hébergement statique). */
export type Route = { name: 'list'; kind?: string } | { name: 'puzzle'; id: number };

export function parseHash(hash: string): Route {
  const m = /^#\/puzzle\/(\d+)$/.exec(hash);
  if (m?.[1]) return { name: 'puzzle', id: Number(m[1]) };
  const list = /^#\/\?type=([a-z-]+)$/.exec(hash);
  if (list?.[1]) return { name: 'list', kind: list[1] };
  return { name: 'list' };
}

export const hrefFor = {
  list: (kind?: string) => (kind ? `#/?type=${kind}` : '#/'),
  puzzle: (id: number) => `#/puzzle/${id}`,
};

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
