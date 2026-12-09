import { expect, retry, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).
test('résoudre l’énigme 2 après une erreur', async ({ page }) => {
  await page.goto('/#/enigmes');
  await page.getByRole('link', { name: /Dans le Petri/ }).click();

  await expect(page.getByRole('heading', { name: 'Dans le Petri' })).toBeVisible();
  await expect(page.locator('.stage__image')).toHaveJSProperty('complete', true);
  // Chromium gère l'AVIF : c'est ce fichier qui doit être affiché, pas le WebP.
  expect(
    await page.locator('.stage__image').evaluate((img: HTMLImageElement) => img.currentSrc),
  ).toMatch(/q2_bg\.avif$/);

  // Un indice (écran des indices du jeu), puis retour à l'énigme
  await page.getByRole('button', { name: /^Indices/ }).click();
  await page.getByRole('button', { name: 'Indice 1 (verrouillé)' }).click();
  await expect(page.getByRole('heading', { name: 'Indice 1' })).toBeVisible();
  await page.getByRole('button', { name: /Retour à l’énigme/ }).click();

  // Mauvaise réponse
  const field = page.getByRole('textbox', { name: 'Réponse' });
  await field.fill('58');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  // Bonne réponse, validée avec Entrée
  await retry(page);
  await field.fill('59');
  await field.press('Enter');
  await expect(page.getByText('Correct !')).toBeVisible();
  await expect(page.locator('.stage__image')).toHaveAttribute('src', /q2a_bg/);

  await page.screenshot({ path: 'test-results/enigme-2-resolue.png', fullPage: true });
});

test('une mécanique absente affiche « bientôt jouable »', async ({ page }) => {
  // Toutes les mécaniques sont codées : on en fabrique une inconnue en réécrivant la réponse.
  await page.route('**/curious-village/puzzles.json', async (route) => {
    const res = await route.fetch();
    const game = (await res.json()) as { puzzles: { id: number; mechanic: string }[] };
    for (const p of game.puzzles) if (p.id === 1) p.mechanic = 'Mécanique inconnue';
    await route.fulfill({ response: res, json: game });
  });
  await page.goto('/#/puzzle/1');
  await expect(page.getByText(/Bientôt jouable/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Valider' })).toHaveCount(0);
});
