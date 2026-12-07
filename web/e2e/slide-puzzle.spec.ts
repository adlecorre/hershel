import { expect, test, type Page } from '@playwright/test';
import type { GameData } from '../src/core/data.ts';
import { parseSlide, solveSlide } from '../src/mechanics/slide-puzzle/model.ts';

// Nécessite les données réelles (pipeline/build.py).

async function loadGame(page: Page): Promise<GameData> {
  const res = await page.request.get('/curious-village/puzzles.json');
  return (await res.json()) as GameData;
}

const ARROWS: Record<string, string> = {
  '1,0': 'ArrowRight',
  '-1,0': 'ArrowLeft',
  '0,1': 'ArrowDown',
  '0,-1': 'ArrowUp',
};

test('Slide Puzzle 2 : énigme 13 jouée au clavier, validée toute seule', async ({ page }) => {
  const game = await loadGame(page);
  const puzzle = game.puzzles.find((p) => p.id === 13);
  if (!puzzle) throw new Error('énigme 13 absente');
  const found = solveSlide(parseSlide(puzzle, (name) => game.sprites?.[name]));
  if (!found) throw new Error('pas de solution');

  await page.goto('/#/puzzle/13');
  const pieces = page.locator('.slide-puzzle__piece');
  await expect(pieces.first()).toBeVisible();
  await expect(page.getByLabel('Déplacements : 0')).toBeVisible();

  for (const m of found.moves) {
    await pieces.nth(m.piece).press(ARROWS[`${m.dx},${m.dy}`] ?? '');
  }
  // Pas de clic sur « Valider » : le jeu valide dès que la boule est sortie.
  await expect(page.getByText('Correct !')).toBeVisible();
});

test('Slide Puzzle : énigme 98, glisser une tuile puis annuler', async ({ page }) => {
  await page.goto('/#/puzzle/98');
  const tile = page.getByRole('button', { name: /Pièce 5 \(7\)/ });
  await expect(tile).toHaveAccessibleName(/colonne 2, ligne 2/);
  const box = await tile.boundingBox();
  if (!box) throw new Error('tuile absente');
  // La case vide est juste en dessous : on tire la tuile vers le bas.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 1.5, { steps: 6 });
  await page.mouse.up();
  await expect(tile).toHaveAccessibleName(/colonne 2, ligne 3/);
  await expect(page.getByLabel('Déplacements : 1')).toBeVisible();

  // Vers la droite : case occupée, rien ne bouge.
  await tile.press('ArrowRight');
  await expect(tile).toHaveAccessibleName(/colonne 2, ligne 3/);

  await page.getByRole('button', { name: 'Annuler le dernier déplacement' }).click();
  await expect(tile).toHaveAccessibleName(/colonne 2, ligne 2/);
  await expect(page.getByLabel('Déplacements : 0')).toBeVisible();
});
