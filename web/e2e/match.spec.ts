import { expect, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

/** Glisse une allumette (centre en px de scène) vers un point de la scène. */
async function dragStick(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const box = await page.locator('.stage').boundingBox();
  if (!box) throw new Error('scène absente');
  const at = (p: { x: number; y: number }) => ({
    x: box.x + (p.x / 768) * box.width,
    y: box.y + (p.y / 568) * box.height,
  });
  const a = at(from);
  const b = at(to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
}

test('Match : énigme 114, ajouter une allumette au bon endroit', async ({ page }) => {
  await page.goto('/#/puzzle/114');
  await expect(page.getByText('Allumettes déplacées : 0 / 1')).toBeVisible();

  // L'allumette de réserve (155, 312 - 17) vers la pose attendue (451, 254 - 17),
  // lâchée à ~10 px : pas d'aimant, mais dans la tolérance minimale (15 px).
  await dragStick(page, { x: 155, y: 295 }, { x: 458, y: 230 });
  await expect(page.getByText('Allumettes déplacées : 1 / 1')).toBeVisible();
  // Recommencer remet tout en place (pas d'« Annuler » pour les allumettes) ; on rejoue.
  await expect(page.getByRole('button', { name: 'Annuler le dernier coup' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Recommencer l’énigme' }).click();
  await expect(page.getByText('Allumettes déplacées : 0 / 1')).toBeVisible();
  await dragStick(page, { x: 155, y: 295 }, { x: 458, y: 230 });
  await expect(page.getByText('Allumettes déplacées : 1 / 1')).toBeVisible();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});

test('Match : énigme 119, limite de deux allumettes et rotation', async ({ page }) => {
  await page.goto('/#/puzzle/119');
  const moved = page.getByText(/Allumettes déplacées/);
  await expect(moved).toHaveText('Allumettes déplacées : 0 / 2');

  // Deux allumettes posées ailleurs (loin de toute pose : pas d'aimantation).
  await dragStick(page, { x: 156, y: 314 }, { x: 650, y: 480 });
  await dragStick(page, { x: 219, y: 372 }, { x: 650, y: 520 });
  await expect(moved).toHaveText('Allumettes déplacées : 2 / 2');

  // Une troisième : refusée.
  await dragStick(page, { x: 326, y: 254 }, { x: 600, y: 120 });
  await expect(page.getByText('Vous ne pouvez déplacer que 2 allumettes.')).toBeVisible();
  await expect(moved).toHaveText('Allumettes déplacées : 2 / 2');

  // Une allumette déjà déplacée peut encore tourner.
  await page.getByRole('button', { name: /^Allumette 1,/ }).focus();
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: /^Allumette 1,/ })).toHaveAccessibleName(/105°/);
});

test('Match : comme dans le jeu, le centre déplace et le bout fait tourner', async ({ page }) => {
  await page.goto('/#/puzzle/1');
  const svg = page.locator('svg.match');
  await expect(svg).toBeVisible();
  const box = await svg.boundingBox();
  if (!box) throw new Error('plateau introuvable');
  const at = (x: number, y: number) =>
    [box.x + (x / 768) * box.width, box.y + (y / 568) * box.height] as const;
  // La queue du chien : allumette horizontale centrée en (504, 249).
  const tail = page.getByRole('button', { name: /^Allumette 5,/ });
  await expect(tail).toHaveAccessibleName(/0°/);

  // Prise au centre : l'icône « déplacer » apparaît le temps de la prise.
  await page.mouse.move(...at(504, 249));
  await page.mouse.down();
  await expect(page.locator('.match__handle--move')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('.match__handle')).toHaveCount(0);

  // Prise au bout et glisser vers le bas : icône « tourner », l'allumette pivote.
  await page.mouse.move(...at(548, 249));
  await page.mouse.down();
  await expect(page.locator('.match__handle--rotate')).toHaveCount(1);
  await page.mouse.move(...at(540, 285), { steps: 5 });
  await page.mouse.move(...at(504, 300), { steps: 5 });
  await page.mouse.up();
  await expect(tail).toHaveAccessibleName(/90°/);
  await expect(page.locator('.match__handle')).toHaveCount(0);
});

test.describe('Match au doigt (téléphone)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('glisser une allumette vers le haut la déplace, sans faire défiler la page', async ({
    page,
  }) => {
    await page.goto('/#/puzzle/114');
    await expect(page.getByText('Allumettes déplacées : 0 / 1')).toBeVisible();
    const stage = page.locator('.stage');
    await stage.scrollIntoViewIfNeeded();
    const box = await stage.boundingBox();
    if (!box) throw new Error('scène absente');
    const scroll = await page.evaluate(() => scrollY);
    // Allumette de réserve (155, 295 en px de scène), glissée de 150 px de scène vers le haut.
    const x = box.x + (155 / 768) * box.width;
    const y0 = box.y + (295 / 568) * box.height;
    const y1 = box.y + (145 / 568) * box.height;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: string, y: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
      });
    await touch('touchStart', y0);
    for (let k = 1; k <= 10; k++) await touch('touchMove', y0 + ((y1 - y0) * k) / 10);
    await touch('touchEnd', y1);
    await expect(page.getByText('Allumettes déplacées : 1 / 1')).toBeVisible();
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
  });
});
