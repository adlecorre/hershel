import { useEffect, useState } from 'preact/hooks';

/** Routes de l'application (routage par hash : fonctionne sur tout hébergement statique). */
export type Route = { name: 'list' } | { name: 'puzzle'; id: number };

export function parseHash(hash: string): Route {
  const m = /^#\/puzzle\/(\d+)$/.exec(hash);
  if (m?.[1]) return { name: 'puzzle', id: Number(m[1]) };
  return { name: 'list' };
}

export const hrefFor = {
  list: () => '#/',
  puzzle: (id: number) => `#/puzzle/${id}`,
};

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(location.hash));
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
