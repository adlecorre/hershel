import { expect, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('paramètres : la salle de musique choisit la musique des menus, et l’annonce', async ({
  page,
}) => {
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Paramètres' }).click();
  await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible();

  const jukebox = page.getByRole('group', { name: /Salle de musique/ });
  await expect(jukebox.getByRole('radio')).toHaveCount(19);
  // Sans choix : le thème du menu du jeu (morceau 1 de la salle).
  await expect(jukebox.getByRole('radio', { name: /Thème de Layton/ })).toBeChecked();

  await jukebox.getByText('Saint-Mystère').click();
  await expect(jukebox.getByRole('radio', { name: /Saint-Mystère/ })).toBeChecked();
  // Le morceau qui commence s'annonce dans l'angle.
  await expect(page.getByRole('status', { name: 'Musique : Saint-Mystère' })).toBeVisible({
    timeout: 10_000,
  });

  // Retenu après rechargement.
  await page.reload();
  await expect(
    page.getByRole('group', { name: /Salle de musique/ }).getByRole('radio', {
      name: /Saint-Mystère/,
    }),
  ).toBeChecked();
});
