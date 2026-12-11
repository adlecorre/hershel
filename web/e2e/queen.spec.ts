import { expect, retry, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('Queen : énigme 16, poser, retirer, échouer puis réussir', async ({ page }) => {
  await page.goto('/#/puzzle/16');
  const cell = (name: string) =>
    page.getByRole('gridcell', { name: new RegExp(`^Case ${name}(,|$)`) });
  await expect(page.getByText('Dames : 0 / 4')).toBeVisible();

  // b2 et c3 sont sur la même diagonale : réponse fausse.
  for (const c of ['a4', 'b2', 'c3', 'd1']) await cell(c).click();
  await expect(cell('a4')).toHaveAttribute('aria-pressed', 'true');
  await cell('a1').click(); // cinquième dame refusée
  await expect(page.getByText(/Toutes les dames sont posées/)).toBeVisible();
  // Annuler retire la dernière dame posée ; on la repose.
  await page.getByRole('button', { name: 'Annuler le dernier coup' }).click();
  await expect(page.getByText('Dames : 3 / 4')).toBeVisible();
  await expect(cell('d1')).toHaveAttribute('aria-pressed', 'false');
  await cell('d1').click();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  await retry(page);
  // Réessayer repart de zéro.
  await expect(page.getByText('Dames : 0 / 4')).toBeVisible();
  for (const c of ['b4', 'd3', 'a2', 'c1']) await cell(c).click();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});
