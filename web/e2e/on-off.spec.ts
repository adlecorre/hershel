import { expect, test } from './fixtures.ts';
import type { GameData } from '../src/core/data.ts';
import { parseSwitches } from '../src/mechanics/on-off/model.ts';

// Nécessite les données réelles (pipeline/build.py).

test('On Off : énigme 26, une valve de trop est fausse, les bonnes seules sont justes', async ({
  page,
}) => {
  const res = await page.request.get('/curious-village/puzzles.json');
  const game = (await res.json()) as GameData;
  const puzzle = game.puzzles.find((p) => p.id === 26);
  if (!puzzle) throw new Error('énigme 26 absente');
  const switches = parseSwitches(puzzle);
  const good = switches.filter((s) => s.on).map((s) => s.index + 1);
  const extra = (switches.find((s) => !s.on)?.index ?? 0) + 1;

  await page.goto('/#/puzzle/26');
  const valve = (n: number) => page.getByRole('button', { name: `Élément ${n}`, exact: true });
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText("Donnez d'abord une réponse.")).toBeVisible();

  for (const n of [...good, extra]) await valve(n).click();
  await expect(valve(extra)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  // « Réessayer » garde la tentative : il suffit de refermer la valve de trop.
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await valve(extra).click();
  await expect(valve(extra)).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});
