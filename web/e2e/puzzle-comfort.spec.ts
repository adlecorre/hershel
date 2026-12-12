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

test('notes : on dessine par-dessus l’énigme sans la toucher, et on les retrouve', async ({
  page,
}) => {
  await page.goto('/#/puzzle/1');
  const inked = () =>
    page.locator('canvas.memo').evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? [];
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if ((d[i] ?? 0) > 0) n++;
      return n;
    });

  await page.getByRole('button', { name: 'Notes' }).click();
  const memo = page.locator('canvas.memo');
  await expect(memo).toBeVisible();
  const box = await memo.boundingBox();
  if (!box) throw new Error('notes introuvables');
  // Un trait en travers du plateau (et des allumettes).
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.55, { steps: 10 });
  await page.mouse.up();
  expect(await inked()).toBeGreaterThan(100);
  await expect(page.getByText('Allumettes déplacées : 0 / 2')).toBeVisible();

  // Fermées : les notes disparaissent ; rouvertes : elles sont toujours là.
  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect(memo).toBeHidden();
  await page.getByRole('button', { name: 'Notes' }).click();
  expect(await inked()).toBeGreaterThan(100);

  await page.getByRole('button', { name: 'Tout effacer' }).click();
  expect(await inked()).toBe(0);
  await page.keyboard.press('Escape');
  await expect(memo).toBeHidden();
});

test('indices : écran du jeu, déverrouillés dans l’ordre, gratuits', async ({ page }) => {
  await page.goto('/#/puzzle/1');
  await page.getByRole('button', { name: /^Indices \(0 sur 3/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Indices' });
  await expect(sheet).toBeVisible();
  // Le 3 reste fermé tant que le 2 ne l'est pas.
  await expect(sheet.getByRole('button', { name: 'Indice 3 (verrouillé)' })).toBeDisabled();
  await sheet.getByRole('button', { name: 'Indice 1 (verrouillé)' }).click();
  await expect(sheet.getByText(/en train de marcher/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Indice 2 (verrouillé)' }).click();
  await expect(sheet.getByRole('button', { name: 'Indice 3 (verrouillé)' })).toBeEnabled();
  await sheet.getByRole('button', { name: /Retour/ }).click();
  await expect(sheet).toBeHidden();
  // Le bouton du jeu montre les indices vus.
  await expect(page.getByRole('button', { name: /^Indices \(2 sur 3/ })).toBeVisible();
});

test('énigme bonus 160 : un seul indice, montré dès l’ouverture, sans texte factice', async ({
  page,
}) => {
  await page.goto('/#/puzzle/157');
  await page.getByRole('button', { name: 'Indice (pas encore vu)' }).click();
  const sheet = page.getByRole('dialog', { name: 'Indices' });
  await expect(sheet.getByRole('button', { name: /^Indice 2/ })).toHaveCount(0);
  await expect(sheet.getByRole('heading', { name: 'Indice', exact: true })).toBeVisible();
  await expect(sheet.getByText(/éliminer/)).toBeVisible();
  await expect(sheet.getByText(/This is a hint/)).toHaveCount(0);
  await sheet.getByRole('button', { name: /Retour/ }).click();
  await expect(page.getByRole('button', { name: 'Indice (vu)' })).toBeVisible();
});

test('Annuler : absent quand la réponse se remplace d’elle-même (QCM), présent ailleurs', async ({
  page,
}) => {
  await page.goto('/#/puzzle/30');
  await expect(page.getByRole('button', { name: 'Valider' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Annuler|Recommencer)/ })).toHaveCount(0);
  await page.goto('/#/puzzle/1');
  await expect(page.getByRole('button', { name: /^(Annuler|Recommencer)/ })).toBeVisible();
});

test('Recommencer au lieu d’Annuler quand la mécanique ne sait pas défaire un coup (traversée)', async ({
  page,
}) => {
  await page.goto('/#/puzzle/12');
  await expect(page.getByRole('button', { name: 'Recommencer l’énigme' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Annuler le dernier coup' })).toHaveCount(0);
  await page.goto('/#/puzzle/98');
  await expect(page.getByRole('button', { name: 'Annuler le dernier coup' })).toBeVisible();
});

test('ni surlignage du texte, ni infobulle au survol des boutons', async ({ page }) => {
  await page.goto('/#/puzzle/24');
  await expect(page.locator('.puzzle__question')).toBeVisible();
  expect(await page.locator('body').evaluate((b) => getComputedStyle(b).userSelect)).toBe('none');
  await expect(page.locator('[title]')).toHaveCount(0);
});

test('pas de menu du clic droit, sauf dans un champ de saisie', async ({ page }) => {
  await page.goto('/#/puzzle/2');
  const prevented = (selector: string) =>
    page.locator(selector).evaluate((el) => {
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    });
  expect(await prevented('.stage__image')).toBe(true);
  expect(await prevented('.draw-input__field')).toBe(false);
});

test('pas de sélection de texte (menu « Copier » d’iOS), sauf dans un champ de saisie', async ({
  page,
}) => {
  await page.goto('/#/puzzle/2');
  const prevented = (selector: string) =>
    page.locator(selector).evaluate((el) => {
      const e = new Event('selectstart', { bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    });
  expect(await prevented('.puzzle__question')).toBe(true);
  expect(await prevented('.draw-input__field')).toBe(false);
});

test('Annuler : grisé tant qu’il n’y a rien à annuler, comme dans le jeu', async ({ page }) => {
  await page.goto('/#/puzzle/16');
  const undo = page.getByRole('button', { name: /^Annuler/ });
  await expect(undo).toBeDisabled();
  await page.getByRole('gridcell', { name: /^Case a4(,|$)/ }).click();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(undo).toBeDisabled();
});
