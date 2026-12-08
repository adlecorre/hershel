import { expect, test, type Page } from './fixtures.ts';
import type { GameData } from '../src/core/data.ts';
import { parseDrag } from '../src/mechanics/drag-puzzle/model.ts';

// Nécessite les données réelles (pipeline/build.py).

/** Point de la scène (repère 768×568) en coordonnées de la page. */
async function stagePoint(page: Page, x: number, y: number) {
  const box = await page.locator('.stage').boundingBox();
  if (!box) throw new Error('scène absente');
  return { x: box.x + (x / 768) * box.width, y: box.y + (y / 568) * box.height };
}

test('Drag Puzzle : énigme 162, les œufs glissés dans les coins', async ({ page }) => {
  const res = await page.request.get('/curious-village/puzzles.json');
  const game = (await res.json()) as GameData;
  const puzzle = game.puzzles.find((p) => p.id === 162);
  if (!puzzle) throw new Error('énigme 162 absente');
  const { targets } = parseDrag(puzzle);

  await page.goto('/#/puzzle/162');
  const egg = (n: number) => page.getByRole('button', { name: new RegExp(`^Objet ${n},`) });
  await expect(egg(1)).toBeVisible();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText("Donnez d'abord une réponse.")).toBeVisible();

  // Clavier : une flèche déplace de 8 px.
  const before = await egg(1).getAttribute('aria-label');
  await egg(1).press('ArrowLeft');
  await expect(egg(1)).not.toHaveAccessibleName(before ?? '');

  // Souris : les œufs se chevauchent dans le panier ; on prend d'abord celui du dessus
  // (le dernier). Chacun va sur un coin, dans le désordre : ils sont interchangeables.
  for (const [n, corner] of [
    [4, 0],
    [3, 1],
    [2, 2],
    [1, 3],
  ] as const) {
    const box = await egg(n).boundingBox();
    const t = targets[corner];
    if (!box || !t) throw new Error('œuf ou coin absent');
    const to = await stagePoint(page, t.x, t.y);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
  }
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});
