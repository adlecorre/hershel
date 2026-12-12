import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('mode débug : ?debug s’active, se retient, et ?debug=0 le coupe', async ({ page }) => {
  await page.goto('/#/puzzle/1');
  await expect(page.getByRole('complementary', { name: 'Débug' })).toHaveCount(0);

  await page.goto('/?debug#/puzzle/1');
  await expect(page.getByRole('complementary', { name: 'Débug' })).toBeVisible();
  await page.goto('/#/puzzle/2');
  await expect(page.getByRole('complementary', { name: 'Débug' })).toBeVisible();

  await page.goto('/?debug=0#/puzzle/1');
  await expect(page.getByRole('complementary', { name: 'Débug' })).toHaveCount(0);
});

test('mode débug : la bonne réponse remplie est acceptée, pour chaque énigme jouable', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const res = await page.request.get('/curious-village/puzzles.json');
  const game = (await res.json()) as { puzzles: { id: number; number: number }[] };

  await page.goto('/?debug#/');
  const solved: number[] = [];
  const skipped: number[] = [];
  for (const { id, number } of game.puzzles) {
    await page.evaluate((h) => (location.hash = h), `#/puzzle/${id}`);
    // Numéro vu par le joueur (ordre de l'histoire), pas le numéro interne de l'adresse.
    await expect(page.locator('.puzzle__number')).toHaveText(
      `Énigme ${String(number).padStart(3, '0')}`,
    );
    const fill = page.getByRole('button', { name: 'Remplir la bonne réponse' });
    const missing = page.getByText(/n'est pas encore codée/);
    await expect(fill.or(missing)).toBeVisible();
    if (await missing.isVisible()) {
      skipped.push(id);
      continue;
    }

    await expect(fill, `énigme ${id}`).toBeEnabled();
    await fill.click();
    // Certaines mécaniques valident seules : on ne clique « Valider » que s'il existe.
    const validate = page.getByRole('button', { name: 'Valider' });
    await expect(page.getByText('Correct !').or(validate), `énigme ${id}`).toBeVisible();
    if (await validate.isVisible()) await validate.click();
    await expect(page.getByText('Correct !'), `énigme ${id}`).toBeVisible();
    solved.push(id);
  }
  // Toutes les mécaniques sont codées : aucune énigme ne doit être sautée.
  expect(skipped, 'énigmes sans mécanique').toEqual([]);
  expect(solved).toHaveLength(game.puzzles.length);
});
