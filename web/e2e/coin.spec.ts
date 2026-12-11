import { expect, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

/** Glisse la pièce n jusqu'à la place dont le coin haut gauche est (x, y) (repère de scène). */
async function dragCoin(page: Page, n: number, x: number, y: number) {
  const piece = page.getByRole('button', { name: new RegExp(`^Pièce ${n}(,|$)`) });
  // hover attend que la pièce soit immobile (elle glisse 0,2 s après un Annuler).
  await piece.hover();
  const stage = await page.locator('.stage').boundingBox();
  const coin = await piece.boundingBox();
  if (!stage || !coin) throw new Error('élément absent');
  const to = {
    x: stage.x + ((x + 22.5) / 768) * stage.width,
    y: stage.y + ((y + 22.5) / 568) * stage.height,
  };
  await page.mouse.move(coin.x + coin.width / 2, coin.y + coin.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
}

test('Coin : énigme 9, retourner le triangle en déplaçant ses trois sommets', async ({ page }) => {
  await page.goto('/#/puzzle/9');
  const count = page.getByText(/^Pièces déplacées/);
  await expect(count).toHaveText('Pièces déplacées : 0 / 3');

  // Sommets (pièces 1, 2, 3) vers les places vides de la figure (y du paramètre − 17).
  await dragCoin(page, 1, 364, 359);
  await expect(count).toHaveText('Pièces déplacées : 1 / 3');
  // Annuler remet la pièce à sa place ; on rejoue le coup.
  await page.getByRole('button', { name: 'Annuler le dernier coup' }).click();
  await expect(count).toHaveText('Pièces déplacées : 0 / 3');
  await dragCoin(page, 1, 364, 359);
  await dragCoin(page, 2, 274, 209);
  // La 3e au toucher : choisir la pièce, puis l'endroit. Aucune place n'est suggérée.
  await page.getByRole('button', { name: 'Pièce 3', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Place/ })).toHaveCount(0);
  const stage = await page.locator('.stage').boundingBox();
  if (!stage) throw new Error('scène absente');
  await page.mouse.click(
    stage.x + ((454 + 22.5 + 9) / 768) * stage.width,
    stage.y + ((209 + 22.5 - 7) / 568) * stage.height,
  );
  await expect(count).toHaveText('Pièces déplacées : 3 / 3');

  // Une 4e pièce ne peut plus bouger.
  await dragCoin(page, 5, 600, 450);
  await expect(page.getByText('Vous ne pouvez déplacer que 3 pièces.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pièce 5', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});
