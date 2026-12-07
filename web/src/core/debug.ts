/**
 * Mode débug : outils de test cachés aux joueurs.
 *
 * Activation par l'adresse, retenue ensuite dans le navigateur :
 * - `?debug` (ou `?debug=1`) l'active, `?debug=0` le désactive ;
 * - sans paramètre, la dernière valeur retenue s'applique.
 */
const KEY = 'layton.debug';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readDebugFlag(search: string, store: Store | null): boolean {
  const param = new URLSearchParams(search).get('debug');
  try {
    if (param === '0') {
      store?.removeItem(KEY);
      return false;
    }
    if (param !== null) {
      store?.setItem(KEY, '1');
      return true;
    }
    return store?.getItem(KEY) === '1';
  } catch {
    // Stockage refusé (navigation privée stricte) : seul le paramètre compte.
    return param !== null && param !== '0';
  }
}

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export const debugEnabled: boolean =
  typeof location === 'undefined' ? false : readDebugFlag(location.search, browserStore());
