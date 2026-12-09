import { expect, retry, test, type Locator, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

async function dragTo(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error('élément absent');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

test('Tile : énigme 99, glisser et poser au toucher, puis valider', async ({ page }) => {
  await page.goto('/#/puzzle/99');
  const tile = (n: number) => page.getByRole('button', { name: new RegExp(`^Tuile ${n}(,|$)`) });
  const slot = (n: number) => page.getByRole('button', { name: `Emplacement ${n}`, exact: true });
  await expect(tile(1)).toBeVisible();

  // Trois tuiles sur quatre : ce n'est pas encore une réponse.
  await dragTo(page, tile(1), slot(1));
  await expect(tile(1)).toHaveAccessibleName(/emplacement 1/);
  await tile(2).click();
  await slot(3).click();
  await dragTo(page, tile(3), slot(2));
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText("Donnez d'abord une réponse.")).toBeVisible();

  // Grille complète mais tuiles 2 et 3 échangées : réponse fausse.
  await tile(4).click();
  await slot(4).click();
  await dragTo(page, tile(2), slot(2)); // échange avec la tuile 3
  await expect(tile(3)).toHaveAccessibleName(/emplacement 3/);
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  // « Réessayer » recommence l'énigme à zéro : on repose les quatre tuiles.
  await retry(page);
  await expect(tile(1)).not.toHaveAccessibleName(/emplacement/);
  for (const [t, at] of [
    [1, 1],
    [2, 3],
    [3, 2],
    [4, 4],
  ] as const)
    await dragTo(page, tile(t), slot(at));
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});

test('Tile : énigme 116, échanger et tourner les morceaux du tableau', async ({ page }) => {
  await page.goto('/#/puzzle/116');
  const tile = (n: number) => page.getByRole('button', { name: new RegExp(`^Tuile ${n}(,|$)`) });
  await expect(tile(1)).toHaveAccessibleName(/emplacement 1$/);
  await page.getByRole('button', { name: 'Tourner la pièce 1' }).click();
  await expect(tile(1)).toHaveAccessibleName(/tournée de 90°/);
  // Toucher deux morceaux les échange.
  await tile(1).click();
  await tile(2).click();
  await expect(tile(1)).toHaveAccessibleName(/emplacement 2/);
  await expect(tile(2)).toHaveAccessibleName(/emplacement 1$/);
});
