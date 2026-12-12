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

test('notes : barre sous le plateau, crayons, couleurs du jeu, gomme en pointillé', async ({
  page,
}) => {
  await page.goto('/#/puzzle/1');
  await page.getByRole('button', { name: 'Notes' }).click();
  const memo = page.locator('canvas.memo');
  const bar = page.getByRole('toolbar', { name: 'Outils des notes' });
  // Hors de l'énigme : la barre commence sous le plateau.
  const stage = await page.locator('.stage').boundingBox();
  const barBox = await bar.boundingBox();
  if (!stage || !barBox) throw new Error('plateau ou barre introuvable');
  expect(barBox.y).toBeGreaterThanOrEqual(stage.y + stage.height);

  const box = await memo.boundingBox();
  if (!box) throw new Error('notes introuvables');
  const line = async (y: number) => {
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * y, { steps: 6 });
    await page.mouse.up();
  };
  /** Couleur et épaisseur du dernier trait, lues sur le calque au milieu du trait. */
  const pixel = (y: number) =>
    memo.evaluate((c: HTMLCanvasElement, y) => {
      const d = c.getContext('2d')?.getImageData(c.width / 2, c.height * y, 1, 1).data;
      return d ? [d[0], d[1], d[2], d[3]] : [];
    }, y);

  // Gros crayon, prune : la bulle se referme au choix.
  await bar.getByRole('button', { name: 'Gros crayon' }).click();
  await expect(bar.getByRole('button', { name: 'Gros crayon' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await bar.getByRole('button', { name: /^Couleur/ }).click();
  await page
    .getByRole('group', { name: 'Couleurs' })
    .getByRole('button', { name: 'prune' })
    .click();
  await expect(page.getByRole('group', { name: 'Couleurs' })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: 'Couleur : prune' })).toBeVisible();
  await line(0.5);
  // #6e2844, la prune de la palette du jeu.
  expect(await pixel(0.5)).toEqual([0x6e, 0x28, 0x44, 255]);

  // Échap ferme d'abord la bulle, puis les notes.
  await bar.getByRole('button', { name: /^Couleur/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Couleurs' })).toHaveCount(0);
  await expect(memo).toBeVisible();

  // Gomme : le cercle en pointillé suit la souris, à la taille de la gomme.
  await bar.getByRole('button', { name: 'Grande gomme' }).click();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const ring = page.locator('.memo__ring');
  await expect(ring).toBeVisible();
  const r = await ring.boundingBox();
  expect(r?.width).toBeCloseTo(box.width * 0.08, 0);
  await line(0.5);
  expect((await pixel(0.5))[3]).toBe(0);

  await page.keyboard.press('Escape');
  await expect(memo).toBeHidden();
  await expect(bar).toHaveCount(0);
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

test('tablette : le plateau prend la place libre en portrait comme en paysage', async ({
  page,
}) => {
  const stage = page.locator('.stage');
  const text = page.locator('.puzzle__text');
  const boxes = async () => {
    const s = await stage.boundingBox();
    const t = await text.boundingBox();
    if (!s || !t) throw new Error('plateau ou énoncé introuvable');
    return { s, t };
  };

  // iPad Pro en portrait (1024 × 1366) : énoncé au-dessus, plateau sur toute la largeur.
  await page.setViewportSize({ width: 1024, height: 1366 });
  await page.goto('/#/puzzle/6');
  await expect(stage).toBeVisible();
  let { s, t } = await boxes();
  expect(s.width).toBeGreaterThan(950);
  expect(t.y + t.height).toBeLessThanOrEqual(s.y);

  // iPad Pro en paysage (1366 × 1024) : énoncé en bandeau, plateau sur la hauteur
  // restante, sans défilement.
  await page.setViewportSize({ width: 1366, height: 1024 });
  await expect.poll(async () => (await stage.boundingBox())?.width ?? 0).toBeGreaterThan(1050);
  ({ s, t } = await boxes());
  expect(t.y + t.height).toBeLessThanOrEqual(s.y);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
    1024,
  );

  // Écran 16:10 (1440 × 900) : l'énoncé reste en colonne à gauche.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect
    .poll(async () => {
      const b = await boxes();
      return b.t.x + b.t.width <= b.s.x;
    })
    .toBe(true);
});

test('téléphone : replier l’énoncé remonte le plateau, le déplier le rend', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/puzzle/11');
  const stage = page.locator('.stage');
  const question = page.locator('.puzzle__question');
  await expect(question).toBeVisible();
  const before = (await stage.boundingBox())?.y ?? 0;

  await page.getByRole('button', { name: 'Replier l’énoncé' }).click();
  await expect(question).toBeHidden();
  const unfold = page.getByRole('button', { name: 'Déplier l’énoncé' });
  await expect(unfold).toHaveAttribute('aria-expanded', 'false');
  expect((await stage.boundingBox())?.y ?? 0).toBeLessThan(before - 80);

  await unfold.click();
  await expect(question).toBeVisible();
});

test('ordinateur : pas de bouton pour replier l’énoncé (le plateau n’y gagnerait rien)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/puzzle/11');
  await expect(page.locator('.puzzle__question')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replier l’énoncé' })).toBeHidden();
});

test('replier l’énoncé avec les animations : la feuille se ferme puis se rouvre', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 1024 });
  await page.goto('/#/puzzle/11');
  const question = page.locator('.puzzle__question');
  await expect(question).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const stage = page.locator('.stage');
  const before = (await stage.boundingBox())?.width ?? 0;

  await page.getByRole('button', { name: 'Replier l’énoncé' }).click();
  await expect(question).toBeHidden();
  await expect.poll(async () => (await stage.boundingBox())?.width ?? 0).toBeGreaterThan(before);

  await page.getByRole('button', { name: 'Déplier l’énoncé' }).click();
  await expect(question).toBeVisible();
  await expect
    .poll(async () => Math.round((await stage.boundingBox())?.width ?? 0))
    .toBe(Math.round(before));
});

test('fond des énigmes : les croquis du dossier remplissent les zones libres', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/puzzle/11');
  await expect(page.locator('.stage')).toBeVisible();
  const sketches = page.locator('.thinking__sketch');
  await expect.poll(() => sketches.count()).toBeGreaterThanOrEqual(6);
  const boxes = await page.evaluate(() => {
    const box = (e: Element) => e.getBoundingClientRect().toJSON() as DOMRect;
    return {
      sketches: [...document.querySelectorAll('.thinking__sketch')].map(box),
      busy: [...document.querySelectorAll('.puzzle__text, .puzzle__board, .puzzle__commands')].map(
        box,
      ),
    };
  });
  // Aucun croquis sous l'énoncé, le plateau ou les commandes.
  for (const s of boxes.sketches) {
    for (const b of boxes.busy) {
      const apart =
        s.right <= b.left || b.right <= s.left || s.bottom <= b.top || b.bottom <= s.top;
      expect(apart).toBe(true);
    }
  }
});
