import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('accueil : Jouer mène au choix du jeu, puis à la liste ; Crédits et retour', async ({
  page,
}) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Hershel' })).toBeVisible();
  await page.getByRole('link', { name: 'Jouer' }).click();
  await expect(page).toHaveURL(/#\/jeux$/);
  // Les jeux 2 et 3 sont annoncés, pas jouables.
  await expect(page.getByText('En travaux')).toHaveCount(2);
  await page.getByRole('link', { name: /Étrange Village/ }).click();
  await expect(page).toHaveURL(/#\/enigmes$/);
  await expect(page.getByRole('link', { name: /Paf le chien/ })).toBeVisible();

  await page.getByRole('link', { name: 'Hershel : accueil' }).click();
  await page.getByRole('link', { name: 'Crédits' }).click();
  await expect(page.getByRole('heading', { name: 'Crédits' })).toBeVisible();
  await expect(page.getByText(/CC BY-SA 3.0/)).toBeVisible();
  await page.getByRole('link', { name: '← Retour' }).last().click();
  await expect(page).toHaveURL(/#\/$/);
});

test('bouton du son : le choix est retenu après rechargement', async ({ page }) => {
  await page.goto('/#/');
  const sound = page.getByRole('button', { name: /la musique/ });
  const before = await sound.getAttribute('aria-pressed');
  await sound.click();
  await expect(sound).not.toHaveAttribute('aria-pressed', before ?? '');
  await page.reload();
  await expect(page.getByRole('button', { name: /la musique/ })).not.toHaveAttribute(
    'aria-pressed',
    before ?? '',
  );
});

test.describe('avec les animations', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('le rideau tombe puis se relève sur la liste', async ({ page }) => {
    await page.goto('/#/jeux');
    const frame = page.locator('.stage-frame');
    await expect(frame).toHaveClass(/stage-frame--open/);
    await page.getByRole('link', { name: /Étrange Village/ }).click({ force: true });
    await expect(frame).toHaveClass(/stage-frame--closed/);
    await expect(frame).toHaveClass(/stage-frame--open/);
    await expect(page.getByRole('link', { name: /Paf le chien/ })).toBeVisible();
  });
});
