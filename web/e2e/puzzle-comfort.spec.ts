import { expect, test } from './fixtures.ts';

test('pendant une énigme, glisser sur l’énoncé ne surligne pas le texte', async ({ page }) => {
  await page.goto('/#/puzzle/1');
  const statement = page.getByText(/allumettes ci-dessous/);
  await expect(statement).toBeVisible();
  const box = await statement.boundingBox();
  if (!box) throw new Error('énoncé introuvable');
  await page.mouse.move(box.x + 2, box.y + 4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height - 4, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toBe('');
});
