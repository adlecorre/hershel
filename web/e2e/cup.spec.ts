import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('Cup : énigme 14, soulever, verser, recommencer, puis résoudre en 7 opérations', async ({
  page,
}) => {
  await page.goto('/#/puzzle/14');
  const cup = (liters: number) =>
    page.getByRole('button', { name: new RegExp(`^Récipient de ${liters} litres`) });
  const pour = async (from: number, to: number) => {
    await cup(from).click();
    await expect(cup(from)).toHaveAttribute('aria-pressed', 'true');
    await cup(to).click();
  };
  const counter = page.getByLabel(/^Transvasements/);

  await expect(cup(8)).toHaveAccessibleName(/contient 8 litres/);
  // Soulever puis reposer le même verre ne compte pas.
  await cup(8).click();
  await cup(8).click();
  await expect(cup(8)).toHaveAttribute('aria-pressed', 'false');
  await expect(counter).toHaveText('0');

  await pour(8, 3);
  await expect(cup(3)).toHaveAccessibleName(/contient 3 litres/);
  await expect(counter).toHaveText('1');
  // Comme dans le jeu : le bouton remet tout à zéro.
  await expect(page.getByRole('button', { name: 'Annuler le dernier coup' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Recommencer l’énigme' }).click();
  await expect(counter).toHaveText('0');
  await expect(cup(8)).toHaveAccessibleName(/contient 8 litres/);
  // Contenu sur capacité, sous chaque verre.
  await expect(page.locator('.cup__label').first()).toHaveText('8/8');

  // 8→5, 5→3, 3→8, 5→3, 8→5, 5→3, 3→8 : 4 L dans le 8 et dans le 5.
  for (const [from, to] of [
    [8, 5],
    [5, 3],
    [3, 8],
    [5, 3],
    [8, 5],
    [5, 3],
    [3, 8],
  ] as const) {
    await pour(from, to);
  }
  await expect(counter).toHaveText('7');
  // Le but atteint valide tout seul.
  await expect(page.getByText('Correct !')).toBeVisible();
});
