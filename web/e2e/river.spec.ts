import { expect, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

const item = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}, `) });

test('River Cross : énigme 12, une traversée sûre, puis un poussin mangé', async ({ page }) => {
  await page.goto('/#/puzzle/12');
  // Le radeau est le bouton « Traverser » ; les animaux assis dessus le couvrent : clavier.
  const go = page.getByRole('button', { name: 'Traverser' });
  const count = page.getByText(/^Traversées/);

  // Un loup et un poussin : personne n'est en danger.
  await item(page, 'Loup 1').click();
  await item(page, 'Poussin 1').click();
  await expect(item(page, 'Poussin 1')).toHaveAccessibleName('Poussin 1, sur le radeau');
  // Radeau plein : un troisième animal reste à terre.
  await item(page, 'Poussin 2').click();
  await expect(item(page, 'Poussin 2')).toHaveAccessibleName('Poussin 2, rive de départ');
  await go.press('Enter');
  await expect(count).toHaveText('Traversées : 1');
  await expect(go).toBeEnabled();

  // Le poussin descend, le loup revient seul : il reste deux poussins pour trois loups.
  await item(page, 'Poussin 1').click();
  await expect(item(page, 'Poussin 1')).toHaveAccessibleName('Poussin 1, rive d’arrivée');
  await go.press('Enter');
  await expect(page.getByRole('img', { name: 'Oh, non…' })).toBeVisible();
  await expect(count).toHaveText('Traversées : 0', { timeout: 5000 });
  await expect(item(page, 'Loup 1')).toHaveAccessibleName('Loup 1, rive de départ');
});

test('River Cross 2 : énigme 28, seul le passeur mène le radeau', async ({ page }) => {
  await page.goto('/#/puzzle/28');
  await item(page, 'Loup').click();
  await page.getByRole('button', { name: 'Traverser' }).press('Enter');
  await expect(page.getByRole('status').last()).toHaveText('Seul le passeur peut mener le radeau.');

  // Passeur et mouton traversent : le loup et le chou restent seuls sans danger.
  await item(page, 'Loup').click();
  await item(page, 'Passeur').click();
  await item(page, 'Mouton').click();
  await page.getByRole('button', { name: 'Traverser' }).press('Enter');
  await expect(page.getByText('Traversées : 1')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Oh, non…' })).toHaveCount(0);

  // L'énigme se valide toute seule quand tout le monde a traversé : pas de Valider.
  await expect(page.getByRole('button', { name: 'Valider' })).toHaveCount(0);
});
