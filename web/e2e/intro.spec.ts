import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).
// Animations permises : l'ouverture du jeu se joue (ailleurs, réglage « réduit » : énigme d'emblée).
test.use({ reducedMotion: 'no-preference' });

test('ouverture : numéro du jeu, titre, valeur, puis énoncé écrit et TOUCHEZ!', async ({
  page,
}) => {
  await page.goto('/#/puzzle/24');
  const intro = page.locator('.puzzle-intro');
  await expect(intro.getByText('001')).toBeVisible();
  await expect(intro.getByRole('heading', { name: 'Le village mystérieux' })).toBeVisible();
  // Valeur actuelle sur maximale, comme le jeu (10/10).
  const value = intro.locator('.puzzle-intro__value');
  await expect(value).toHaveAttribute('aria-label', 'Valeur : 10 picarats sur 10');
  await expect(value).toContainText('10/10');

  await intro.getByRole('button', { name: 'Commencer', exact: true }).click();
  // Le noir se lève : l'énoncé commence à s'écrire, l'énigme ne répond pas encore.
  const touch = page.getByRole('button', { name: 'Afficher tout l’énoncé' });
  await expect(touch).toBeVisible();
  await expect(page.locator('.touch-prompt img')).toHaveCount(1);
  await expect(page.locator('.puzzle__layout')).toHaveAttribute('inert', '');
  await expect(page.locator('.puzzle__question .rich-text__rest')).toHaveCount(1);

  // Toucher pendant l'écriture : l'énoncé entier, d'un coup.
  await touch.click();
  await expect(page.locator('.puzzle__question .rich-text__rest')).toHaveCount(0);
  await expect(page.locator('.puzzle__question')).toContainText('nulle part ailleurs');

  // Toucher encore : l'énigme commence.
  await page.getByRole('button', { name: 'Commencer l’énigme', exact: true }).click();
  await expect(page.locator('.touch-prompt')).toHaveCount(0);
  await expect(page.locator('.puzzle__layout')).not.toHaveAttribute('inert');
  await expect(page.getByRole('button', { name: 'Valider' })).toBeEnabled();
});

test('ouverture : énigme bonus, pas de valeur en picarats', async ({ page }) => {
  await page.goto('/#/puzzle/163');
  const intro = page.locator('.puzzle-intro');
  await expect(intro.getByRole('heading')).toBeVisible();
  await expect(intro.getByText(/picarats/)).toHaveCount(0);
});

test('ouverture : au clavier, Entrée à chaque étape', async ({ page }) => {
  await page.goto('/#/puzzle/24');
  await expect(page.getByRole('button', { name: 'Commencer', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Afficher tout l’énoncé' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('.puzzle-touch')).toHaveCount(0);
});

test.describe('animations réduites', () => {
  test.use({ reducedMotion: 'reduce' });
  test('ouverture : pas d’écran du numéro, énoncé entier, énigme d’emblée', async ({ page }) => {
    await page.goto('/#/puzzle/24');
    await expect(page.getByRole('button', { name: 'Valider' })).toBeVisible();
    await expect(page.locator('.puzzle-intro, .puzzle-touch, .rich-text__rest')).toHaveCount(0);
  });
});
