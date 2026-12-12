import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).
test.use({ reducedMotion: 'no-preference' });

test('titre du morceau : le jeu d’origine, et la musique des énigmes après l’ouverture', async ({
  page,
}) => {
  await page.goto('/#/');
  // Premier geste : le son est permis, la musique du menu s'annonce.
  await page.mouse.click(640, 690);
  await expect(
    page.getByRole('status', { name: /^Musique : Thème de Layton, Professeur Layton/ }),
  ).toBeVisible({ timeout: 10_000 });

  await page.evaluate(() => (location.hash = '#/puzzle/24'));
  const puzzleMusic = page.getByRole('status', { name: /^Musique : Enigmes/ });
  // Pendant l'écran d'ouverture, la musique est baissée : pas d'annonce.
  await expect(page.locator('.puzzle-intro')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(puzzleMusic).toHaveCount(0);
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(puzzleMusic).toBeVisible({ timeout: 5_000 });
});
