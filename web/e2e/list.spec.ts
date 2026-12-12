import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('liste : une vignette par énigme, la 163 tirée de son fond', async ({ page }) => {
  await page.goto('/#/enigmes');
  const thumb = (id: number) => page.locator(`.card[href="#/puzzle/${id}"] .card__thumb`);
  await expect(thumb(2).locator('img')).toHaveAttribute('loading', 'lazy');
  await expect(thumb(2).locator('img')).toHaveJSProperty('complete', true);
  expect(
    await thumb(2)
      .locator('img')
      .evaluate((i: HTMLImageElement) => i.naturalWidth),
  ).toBe(240);
  // L'énigme 163 n'a pas d'illustration dans le jeu : vignette tirée de son fond.
  await expect(thumb(163).locator('img')).toHaveAttribute('src', /q163_bg\.thumb/);
  await expect(page.locator('.card__thumb img')).toHaveCount(163);
});

test('liste : filtrer par façon de jouer, puis revenir à toutes', async ({ page }) => {
  await page.goto('/#/enigmes');
  const cards = page.locator('.list .card');
  await expect(cards).toHaveCount(163);

  // Filtres repliés par défaut, derrière « Filtrer ».
  const toggle = page.getByRole('button', { name: 'Filtrer' });
  await expect(page.getByRole('link', { name: /^Faire glisser/ })).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await page.getByRole('link', { name: /^Faire glisser/ }).click();
  await expect(page).toHaveURL(/#\/enigmes\?type=glisser$/);
  await expect(cards).toHaveCount(13);
  await expect(page.getByRole('link', { name: /^Faire glisser/ })).toHaveAttribute(
    'aria-current',
    'page',
  );

  // Le filtre est dans l'adresse : il survit à un aller-retour par une énigme.
  await cards.first().click();
  // Première du filtre dans l'ordre du jeu : l'énigme 019 (fichier q80).
  await expect(page.locator('.puzzle__number')).toHaveText('Énigme 019');
  await page.goBack();
  await expect(cards).toHaveCount(13);

  await page.getByRole('link', { name: /^Toutes/ }).click();
  await expect(cards).toHaveCount(163);
});

test('liste : compteur et marque des énigmes résolues', async ({ page }) => {
  await page.goto('/#/enigmes');
  await expect(page.locator('.index__solved strong')).toHaveText('0');
  await expect(page.locator('.index__score')).toHaveText('0 / 5302 picarats');
  await page.evaluate(() => localStorage.setItem('hershel:curious-village:solved', '[2,9]'));
  await page.reload();
  await expect(page.locator('.index__solved strong')).toHaveText('2');
  // Picarats : 20 (énigme 2) + 25 (énigme 9), à leur pleine valeur, sans échec.
  await expect(page.locator('.index__score strong')).toHaveText('45');
  await expect(page.locator('.card--solved')).toHaveCount(2);
  await expect(page.locator('.card[href="#/puzzle/9"]')).toContainText('Résolue');
});

test('liste : en quittant une énigme, on retrouve la liste filtrée à la même place', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/#/enigmes?type=glisser');
  const cards = page.locator('.list .card');
  await expect(cards.first()).toBeVisible();
  await page.evaluate(() => scrollTo(0, 250));
  await page.waitForTimeout(200);
  const y = await page.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(200);
  // La carte au milieu de l'écran (un clic par locator la ferait d'abord défiler), puis
  // Quitter.
  await page.mouse.click(683, 420);
  await expect(page.locator('.puzzle__number')).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole('link', { name: 'Quitter : retour à la liste' }).click();
  await expect(page).toHaveURL(/#\/enigmes\?type=glisser$/);
  await expect(cards.first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);
});

test('liste : « Au hasard » ouvre une énigme de la liste affichée', async ({ page }) => {
  await page.goto('/#/enigmes?type=glisser');
  const cards = page.locator('.list .card:not(.card--soon)');
  await expect(cards.first()).toBeVisible();
  const ids = await cards.evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  await page.getByRole('button', { name: 'Au hasard' }).click();
  await expect(page.locator('.puzzle__number')).toBeVisible();
  expect(ids).toContain(new URL(page.url()).hash);
});

test('liste : une énigme cachée sous les rideaux ne s’ouvre pas', async ({ page }) => {
  await page.goto('/#/enigmes');
  const card = page.locator('.card[href="#/puzzle/24"]');
  await expect(card).toBeVisible();
  // On fait défiler jusqu'à ce que la carte passe sous le lambrequin (haut de l'écran).
  const box = await card.boundingBox();
  if (!box) throw new Error('carte absente');
  await page.mouse.wheel(0, box.y - 10);
  await expect.poll(async () => (await card.boundingBox())?.y ?? 0).toBeLessThan(20);
  const under = await card.boundingBox();
  if (!under) throw new Error('carte absente');
  // Ni survol ni clic au travers du tissu.
  // Le survol se recalcule au mouvement suivant, comme avec une vraie souris.
  await page.mouse.move(under.x + under.width / 2, 15);
  await page.mouse.move(under.x + under.width / 2 + 4, 16);
  expect(await card.evaluate((el) => el.matches(':hover'))).toBe(false);
  await page.mouse.click(under.x + under.width / 2, 15);
  await expect(page).toHaveURL(/#\/enigmes$/);
  // Hors des rideaux, la même carte s'ouvre.
  await page.mouse.click(under.x + under.width / 2, under.y + under.height - 20);
  await expect(page).toHaveURL(/#\/puzzle\/24$/);
});

test('liste : les 28 énigmes bonus, marquées et filtrables', async ({ page }) => {
  await page.goto('/#/enigmes');
  await expect(page.locator('.card__badge--bonus')).toHaveCount(28);
  await page.getByRole('button', { name: 'Filtrer' }).click();
  await page.getByRole('link', { name: /^Bonus 28$/ }).click();
  await expect(page).toHaveURL(/#\/enigmes\?type=bonus$/);
  await expect(page.locator('.card')).toHaveCount(28);
  await expect(page.locator('.card__number').first()).toHaveText(/136/);
});
