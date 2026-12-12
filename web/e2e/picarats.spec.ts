import { curtainsUp, expect, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).
// Animations permises : l'écran d'ouverture revient après un échec, les picarats s'animent.
test.use({ reducedMotion: 'no-preference' });
// Deux ouvertures et deux jugements animés par test : plus que les 30 s par défaut.
test.describe.configure({ timeout: 60_000 });

/** Passe l'écran d'ouverture et l'énoncé. */
async function begin(page: Page) {
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await page.getByRole('button', { name: 'Commencer l’énigme', exact: true }).click();
}

/** Énigme 30 (QCM, 35/24/13 picarats ; le choix 3 est juste) : choisit, valide, passe le jugement. */
async function answer(page: Page, choice: number) {
  await page.getByRole('radio', { name: `Choix ${choice}` }).click();
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.getByRole('dialog', { name: 'Jugement de la réponse' }).click();
}

test('échec : Réessayer ramène à l’ouverture, où la valeur baisse ; réussite : +XX', async ({
  page,
}) => {
  await page.goto('/#/puzzle/30');
  await begin(page);
  await answer(page, 1);
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();

  await page.getByRole('button', { name: 'Réessayer' }).click();
  const intro = page.locator('.puzzle-intro');
  await expect(intro.locator('.puzzle-intro__drop')).toHaveText('−11');
  await expect(intro.locator('.puzzle-intro__value')).toHaveAttribute(
    'aria-label',
    'Valeur : 24 picarats sur 35',
  );
  // Le compte à rebours s'arrête sur la nouvelle valeur.
  await expect(intro.locator('.puzzle-intro__score')).toHaveText('24/35');

  await begin(page);
  await answer(page, 3);
  const gain = page.locator('.picarat-gain');
  await expect(gain).toHaveAttribute('aria-label', '+24 picarats : 24 au total');
  await expect(gain.locator('.picarat-gain__total')).toHaveText('24+24');
});

test('une énigme déjà résolue ne rapporte plus de picarats', async ({ page }) => {
  await page.goto('/#/puzzle/30');
  await begin(page);
  await answer(page, 3);
  await expect(page.locator('.picarat-gain')).toHaveAttribute('aria-label', /\+35 picarats/);

  // Page rechargée : l'énigme repart de son écran d'ouverture, la progression gardée.
  await page.reload();
  await curtainsUp(page);
  await begin(page);
  await answer(page, 3);
  await expect(page.getByText('Correct !')).toBeAttached();
  await expect(page.locator('.picarat-gain')).toHaveCount(0);
  await expect(page.getByText(/déjà résolue/)).toBeVisible();
});
