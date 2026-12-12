import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('page de test des bruitages : chaque son est présent, le bilan se remplit', async ({
  page,
}) => {
  await page.goto('/#/test/sons');
  await expect(page.getByRole('heading', { name: /bruitages des énigmes/ })).toBeVisible();
  // Aucun rôle sans son dans les données.
  await expect(page.locator('.sound-lab__cue', { hasText: 'absent' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Écouter : un animal monte sur le radeau' }).click();
  await page.locator('input[name="river.board"]').last().check();
  await page.getByLabel('Remarque : un animal monte sur le radeau').fill('plutôt la descente');
  await expect(page.locator('.sound-lab__report pre')).toHaveText(
    'Traversée · un animal monte sur le radeau (river.board, SE_170) : faux — plutôt la descente',
  );
});
