import { expect, passIntro, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).
// Animations permises : la séquence de jugement se joue (ailleurs, réglage « réduit »).
test.use({ reducedMotion: 'no-preference' });

test('jugement : énigme 2 jugée par Layton, séquence puis carte CORRECT, clic pour continuer', async ({
  page,
}) => {
  await page.goto('/?debug#/puzzle/2');
  await passIntro(page);
  await page.getByRole('button', { name: 'Remplir la bonne réponse' }).click();
  await page.getByRole('button', { name: 'Valider' }).click();

  const overlay = page.getByRole('dialog', { name: 'Jugement de la réponse' });
  await expect(overlay).toBeVisible();
  // Sans paramètre 102 (PuzzleSolverLuke) : Layton, images « l ».
  await expect(overlay.locator('.judgement')).toHaveAttribute('data-sequence', /judge_l\d+_bg/);
  // La séquence se dessine dans le canvas : une image non noire apparaît.
  await expect
    .poll(
      () =>
        overlay.locator('canvas.judgement__canvas').evaluate((c: HTMLCanvasElement) => {
          const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? [];
          for (let i = 0; i < d.length; i += 4 * 97) if ((d[i] ?? 0) > 40) return true;
          return false;
        }),
      { timeout: 6000 },
    )
    .toBe(true);
  // ≈ 3,9 s plus tard (vitesse × 0,42) : la carte.
  await expect(overlay.getByRole('img', { name: 'CORRECT' })).toBeVisible({ timeout: 10_000 });
  // Plus de bouton « Continuer » : un clic n'importe où.
  await overlay.click();
  await expect(overlay).toHaveCount(0);
  await expect(page.getByText('Correct !')).toBeVisible();
});

test('jugement : mauvaise réponse à l’énigme 9 (Luke), carte INCORRECT, Échap', async ({
  page,
}) => {
  await page.goto('/#/puzzle/9');
  await passIntro(page);
  const stage = await page.locator('.stage').boundingBox();
  if (!stage) throw new Error('scène absente');
  // Une pièce posée n'importe où : la figure n'est pas faite.
  await page.getByRole('button', { name: 'Pièce 1', exact: true }).click();
  await page.mouse.click(stage.x + stage.width * 0.85, stage.y + stage.height * 0.8);
  await page.getByRole('button', { name: 'Valider' }).click();

  const overlay = page.getByRole('dialog', { name: 'Jugement de la réponse' });
  await expect(overlay.locator('.judgement')).toHaveAttribute('data-sequence', /judge_r\d+_bg/);
  await expect(overlay.getByRole('img', { name: 'INCORRECT' })).toBeVisible({ timeout: 10_000 });
  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
  // L'énigme 9 vaut 25 picarats ; après un échec, 22 (opcode 195).
  await expect(page.getByText('Cette énigme vaut maintenant 22 picarats.')).toBeVisible();
});
