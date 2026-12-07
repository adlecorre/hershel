import { expect, test } from '@playwright/test';

// Nécessite les données réelles (pipeline/build.py).
test('résoudre l’énigme 2 après une erreur', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('link', { name: /Dans le Petri/ }).click();

  await expect(page.getByRole('heading', { name: 'Dans le Petri' })).toBeVisible();
  await expect(page.locator('.stage__image')).toHaveJSProperty('complete', true);
  // Chromium gère l'AVIF : c'est ce fichier qui doit être affiché, pas le WebP.
  expect(
    await page.locator('.stage__image').evaluate((img: HTMLImageElement) => img.currentSrc),
  ).toMatch(/q2_bg\.avif$/);

  // Un indice
  await page.getByRole('button', { name: "Voir l'indice 1" }).click();
  await expect(page.getByText('Indice 1')).toBeVisible();

  // Mauvaise réponse
  const field = page.getByRole('textbox', { name: 'Réponse' });
  await field.fill('58');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  // Bonne réponse, validée avec Entrée
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await field.fill('59');
  await field.press('Enter');
  await expect(page.getByText('Correct !')).toBeVisible();
  await expect(page.locator('.stage__image')).toHaveAttribute('src', /q2a_bg/);

  await page.screenshot({ path: 'test-results/enigme-2-resolue.png', fullPage: true });
});

test('une mécanique absente affiche « bientôt jouable »', async ({ page }) => {
  await page.goto('/#/puzzle/1');
  await expect(page.getByText(/Bientôt jouable/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Valider' })).toHaveCount(0);
});
