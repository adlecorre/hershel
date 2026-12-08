import { expect, retry, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

async function tap(page: Page, x: number, y: number) {
  const box = await page.locator('.stage').boundingBox();
  if (!box) throw new Error('scène absente');
  await page.mouse.click(box.x + (x / 768) * box.width, box.y + (y / 568) * box.height);
}

test('Place Target : énigme 27, à côté puis dans l’œil du monstre', async ({ page }) => {
  await page.goto('/#/puzzle/27');
  const area = page.getByRole('application');
  await expect(area).toHaveAccessibleName(/Touchez le dessin/);

  await tap(page, 400, 400);
  await expect(page.locator('.place-target__mark')).toBeVisible();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  await retry(page);
  await tap(page, 225, 145); // la lune : (223, 142), 20 px de tolérance
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});
