import { render, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { useRoute } from './router.ts';

let changed = false;

/** Change l'adresse pendant le premier rendu, avant l'abonnement à hashchange. */
function Probe() {
  const route = useRoute();
  if (!changed) {
    changed = true;
    // replaceState ne déclenche pas hashchange : seul un abonnement qui relit l'adresse
    // peut voir ce changement.
    history.replaceState(null, '', '#/puzzle/7');
  }
  return <p>{route.name === 'puzzle' ? `énigme ${route.id}` : 'liste'}</p>;
}

afterEach(() => {
  history.replaceState(null, '', '#/');
  changed = false;
});

it('un changement d’adresse avant l’abonnement n’est pas perdu', async () => {
  history.replaceState(null, '', '#/');
  render(<Probe />);
  expect(await screen.findByText('énigme 7')).toBeTruthy();
});
