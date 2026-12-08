import { expect, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

async function solveWithDebug(page: Page, id: number) {
  await page.goto(`/?debug#/puzzle/${id}`);
  await page.getByRole('button', { name: 'Remplir la bonne réponse' }).click();
  // Certaines mécaniques valident seules (Slide) : on ne clique « Valider » que s'il reste.
  const validate = page.getByRole('button', { name: 'Valider' });
  await expect(page.getByText('Correct !').or(validate)).toBeVisible();
  if (await validate.isVisible()) await validate.click();
  await expect(page.getByText('Correct !')).toBeVisible();
}

test('fin sans image de solution (dames, 16) : le plateau reste affiché, figé', async ({
  page,
}) => {
  await solveWithDebug(page, 16);
  const layer = page.locator('.stage__layer');
  await expect(layer).toBeVisible();
  await expect(layer).toHaveAttribute('inert', '');
  // Les pièces posées sont toujours là.
  await expect(layer.locator('img, [style*="background-image"]').first()).toBeVisible();
});

test('fin sans image de solution (boule perdue, 13) : compteur de la solution', async ({
  page,
}) => {
  await solveWithDebug(page, 13);
  await expect(page.locator('.stage__layer')).toBeVisible();
  const moves = Number(await page.locator('.slide-puzzle__counter').textContent());
  expect(moves).toBeGreaterThan(0);
});

test("fin avec image de solution (QCM, 30) : l'image remplace le plateau", async ({ page }) => {
  await solveWithDebug(page, 30);
  await expect(page.locator('.stage__layer')).toBeHidden();
  await expect(page.locator('.stage__image')).toHaveAttribute('src', /q30a_bg/);
});
