import { expect, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

const weight = (page: Page, n: number) =>
  page.getByRole('button', { name: new RegExp(`^Poids ${n},`) });
const zone = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function put(page: Page, n: number, where: string) {
  await weight(page, n).click();
  await zone(page, where).click();
  await expect(weight(page, n)).toHaveAccessibleName(`Poids ${n}, ${where.toLowerCase()}`);
}

test('Scale : énigme 11, pesées comptées, case Réponse à un seul poids', async ({ page }) => {
  await page.goto('/#/puzzle/11');
  const weigh = page.getByRole('button', { name: /^Peser/ });
  await expect(weigh).toHaveAccessibleName('Peser (2 pesées restantes)');

  await put(page, 1, 'Plateau gauche');
  await put(page, 2, 'Plateau droit');
  await weigh.click();
  await expect(page.getByRole('status').last()).toHaveText(
    /La balance (penche|est en équilibre).*Encore 1 pesée/,
  );
  await weigh.click();
  await expect(weigh).toBeDisabled();
  await expect(page.getByRole('status').last()).toHaveText(/Plus de pesée/);

  // Glisser un poids sur la carte Réponse, puis un autre : le premier retourne sur la table.
  const card = await zone(page, 'Réponse').boundingBox();
  const w3 = await weight(page, 3).boundingBox();
  if (!card || !w3) throw new Error('élément absent');
  await page.mouse.move(w3.x + w3.width / 2, w3.y + w3.height / 2);
  await page.mouse.down();
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(weight(page, 3)).toHaveAccessibleName('Poids 3, réponse');
  // Le poids 3 recouvre la case : toucher le poids 3 y envoie le poids sélectionné.
  await weight(page, 4).click();
  await weight(page, 3).click();
  await expect(weight(page, 4)).toHaveAccessibleName('Poids 4, réponse');
  await expect(weight(page, 3)).toHaveAccessibleName('Poids 3, table');

  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail').or(page.getByText('Correct !'))).toBeVisible();
});
