import { expect, retry, test, type Page } from './fixtures.ts';
import type { GameData } from '../src/core/data.ts';
import { parseTrace } from '../src/mechanics/trace/model.ts';

// Nécessite les données réelles (pipeline/build.py).

/** Dessine à la souris un cercle de rayon r (px de scène) autour de (cx, cy). */
async function drawCircle(page: Page, cx: number, cy: number, r: number) {
  const box = await page.locator('.stage').boundingBox();
  if (!box) throw new Error('scène absente');
  const at = (a: number) => ({
    x: box.x + ((cx + r * Math.cos(a)) / 768) * box.width,
    y: box.y + ((cy + r * Math.sin(a)) / 568) * box.height,
  });
  const start = at(0);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let k = 1; k <= 36; k++) {
    const p = at((k / 36) * 2 * Math.PI);
    await page.mouse.move(p.x, p.y);
  }
  await page.mouse.up();
}

test('Trace : énigme 22, un contour trop large est faux, un contour juste est accepté', async ({
  page,
}) => {
  const res = await page.request.get('/curious-village/puzzles.json');
  const game = (await res.json()) as GameData;
  const puzzle = game.puzzles.find((p) => p.id === 22);
  if (!puzzle) throw new Error('énigme 22 absente');
  const c = parseTrace(puzzle).center ?? { x: 0, y: 0 };

  await page.goto('/#/puzzle/22');
  await expect(page.getByRole('img', { name: /Zone de dessin/ })).toBeVisible();

  await drawCircle(page, c.x, c.y, 150);
  await expect(page.getByRole('img', { name: 'Contour tracé' })).toBeVisible();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  // « Réessayer » recommence l'énigme à zéro : le contour est effacé.
  await retry(page);
  await expect(page.getByRole('img', { name: 'Contour tracé' })).toHaveCount(0);
  await drawCircle(page, c.x, c.y, 75);
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});
