import { expect, test, type Page } from '@playwright/test';

// Nécessite les données réelles (pipeline/build.py).

test('Free Button : énigme 30, rien choisi, mauvais choix puis bon choix', async ({ page }) => {
  await page.goto('/#/puzzle/30');
  await expect(page.getByRole('radio', { name: 'Choix 1' })).toBeVisible();

  // Valider sans choisir ne compte pas comme une erreur.
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText("Donnez d'abord une réponse.")).toBeVisible();

  await page.getByRole('radio', { name: 'Choix 1' }).click();
  await expect(page.getByRole('radio', { name: 'Choix 1' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  await page.getByRole('button', { name: 'Réessayer' }).click();
  await page.getByRole('radio', { name: 'Choix 3' }).click();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});

/** Dessine à la souris un cercle autour d'un point exprimé dans le repère 768×568. */
async function drawLoop(page: Page, cx: number, cy: number, r: number) {
  const box = await page.locator('.trace-button').boundingBox();
  if (!box) throw new Error('zone de dessin absente');
  const toPage = (x: number, y: number) => ({
    x: box.x + (x / 768) * box.width,
    y: box.y + (y / 568) * box.height,
  });
  const start = toPage(cx + r, cy);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let i = 1; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const p = toPage(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    await page.mouse.move(p.x, p.y);
  }
  await page.mouse.up();
}

test('Trace Button : énigme 4, entourer une mauvaise maison puis la bonne', async ({ page }) => {
  await page.goto('/#/puzzle/4');
  await expect(page.locator('.trace-button')).toBeVisible();

  // Cercle dans le vide : le jeu demande de redessiner, sans compter d'erreur.
  await drawLoop(page, 600, 500, 30);
  await expect(page.getByRole('status').getByAltText('Redessinez votre cercle.')).toBeVisible();
  await expect(page.locator('.trace-button__hand')).toHaveCount(0);

  // Maison en haut à gauche : fausse, mais la main confirme bien la sélection.
  await drawLoop(page, 263, 65, 40);
  await expect(page.locator('.trace-button__hand')).toBeVisible();
  await expect(page.locator('.trace-button polyline')).toBeVisible();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  // Maison bleue au centre : juste.
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await drawLoop(page, 406, 262, 45);
  await expect(page.locator('.trace-button__hand')).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/enigme-4-trace.png' });
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});

test('énigme 23 : la manivelle change d’angle au clic, et le QCM reste jouable', async ({
  page,
}) => {
  await page.goto('/#/puzzle/23');
  const crank = page.getByRole('button', { name: /Changer l'angle de vue/ });
  await expect(crank).toHaveAccessibleName(/vue 1 sur 4/);
  await crank.click();
  await expect(crank).toHaveAccessibleName(/vue 2 sur 4/);
  await page.screenshot({ path: 'test-results/enigme-23-vue-2.png' });

  const choices = page.getByRole('radio');
  await expect(choices).toHaveCount(3);
});
