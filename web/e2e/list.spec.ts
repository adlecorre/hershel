import { expect, test } from '@playwright/test';

// Nécessite les données réelles (pipeline/build.py).

test('liste : filtrer par façon de jouer, puis revenir à toutes', async ({ page }) => {
  await page.goto('/#/');
  const cards = page.locator('.list .card');
  await expect(cards).toHaveCount(163);

  await page.getByRole('link', { name: /^Faire glisser/ }).click();
  await expect(page).toHaveURL(/#\/\?type=glisser$/);
  await expect(cards).toHaveCount(13);
  await expect(page.getByRole('link', { name: /^Faire glisser/ })).toHaveAttribute(
    'aria-current',
    'page',
  );

  // Le filtre est dans l'adresse : il survit à un aller-retour par une énigme.
  await cards.first().click();
  await expect(page.locator('.puzzle__number')).toHaveText('Énigme 013');
  await page.goBack();
  await expect(cards).toHaveCount(13);

  await page.getByRole('link', { name: /^Toutes/ }).click();
  await expect(cards).toHaveCount(163);
});
