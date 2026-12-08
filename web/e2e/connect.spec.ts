import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('Connect : énigme 10, tracer un chemin à la souris, puis repartir au clavier', async ({
  page,
}) => {
  await page.goto('/#/puzzle/10');
  const count = page.getByText(/^Chemins reliés/);
  await expect(count).toHaveText('Chemins reliés : 0 / 4');

  // Les deux « b » sont dans la même colonne : un trait droit les relie.
  const from = await page.getByRole('button', { name: /^Lettre 2, extrémité 1/ }).boundingBox();
  const to = await page.getByRole('button', { name: /^Lettre 2, extrémité 2/ }).boundingBox();
  if (!from || !to) throw new Error('extrémité absente');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(count).toHaveText('Chemins reliés : 1 / 4');
  await expect(page.getByRole('button', { name: /^Lettre 2, extrémité 2, reliée/ })).toHaveCount(1);

  // Choisir une extrémité au clavier efface le chemin de cette lettre.
  const end = page.getByRole('button', { name: /^Lettre 2, extrémité 1/ });
  await end.focus();
  await page.keyboard.press('Enter');
  await expect(end).toHaveAttribute('aria-pressed', 'true');
  await expect(count).toHaveText('Chemins reliés : 0 / 4');

  // Une seule case n'est pas une réponse ; une case de plus, si (mais fausse).
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText("Donnez d'abord une réponse.")).toBeVisible();
  await end.focus();
  await page.keyboard.press('ArrowDown');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();
});
