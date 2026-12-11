import { expect, retry, test, type Page } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

interface RawPuzzle {
  id: number;
  params: { op: number; args: unknown[] }[];
}

/** Paramètres d'une énigme, lus dans les données servies au navigateur. */
async function puzzleParams(page: Page, id: number) {
  const res = await page.request.get('/curious-village/puzzles.json');
  const game = (await res.json()) as { puzzles: RawPuzzle[] };
  const puzzle = game.puzzles.find((p) => p.id === id);
  if (!puzzle) throw new Error(`énigme ${id} absente`);
  const all = (op: number) =>
    puzzle.params.filter((p) => p.op === op).map((p) => p.args as number[]);
  const origin = all(163)[0] ?? [0, 0];
  const scale = all(165).length > 0 ? 0.5 : 1;
  return { all, origin, scale };
}

/** Repère grille -> coordonnées de la page (même conversion que le plugin). */
async function gridToPage(page: Page, id: number) {
  const { all, origin, scale } = await puzzleParams(page, id);
  const box = await page.locator('.cut-puzzle').boundingBox();
  if (!box) throw new Error('zone de tracé absente');
  const toPage = (x: number, y: number) => ({
    x: box.x + (((origin[0] ?? 0) + x * scale) / 768) * box.width,
    y: box.y + (((origin[1] ?? 0) + y * scale - 17) / 568) * box.height,
  });
  return { all, toPage };
}

type ToPage = (x: number, y: number) => { x: number; y: number };

async function drag(page: Page, toPage: ToPage, s: number[]) {
  const a = toPage(s[0] ?? 0, s[1] ?? 0);
  const b = toPage(s[2] ?? 0, s[3] ?? 0);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
}

test('Cut Puzzle : énigme 97, mauvais coup de couteau puis le bon', async ({ page }) => {
  await page.goto('/#/puzzle/97');
  await expect(page.locator('.cut-puzzle')).toBeVisible();
  const { all, toPage } = await gridToPage(page, 97);
  await expect(page.getByText('Traits : 0 / 1')).toBeVisible();

  // Mauvais trait, glissé d'un point à un autre.
  const pins = all(160);
  const [p0, p1] = [pins[0] ?? [], pins[1] ?? []];
  await drag(page, toPage, [...p0, ...p1]);
  await expect(page.getByText('Traits : 1 / 1')).toBeVisible();
  // Annuler défait ce trait seul ; on le retrace.
  await page.getByRole('button', { name: 'Annuler le dernier coup' }).click();
  await expect(page.getByText('Traits : 0 / 1')).toBeVisible();
  await drag(page, toPage, [...p0, ...p1]);
  await expect(page.getByText('Traits : 1 / 1')).toBeVisible();
  // Limite atteinte : un deuxième trait est refusé.
  await drag(page, toPage, all(161)[0] ?? []);
  await expect(page.getByText('Pas plus de 1 trait.')).toBeVisible();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();

  // Réessayer recommence l'énigme à zéro ; la bonne coupe se fait ensuite en deux appuis.
  await retry(page);
  await expect(page.getByText('Traits : 0 / 1')).toBeVisible();
  // La page a pu défiler (« Valider » plus bas) : coordonnées à l'écran recalculées.
  const again = await gridToPage(page, 97);
  const [x1, y1, x2, y2] = again.all(161)[2] ?? [];
  const a = again.toPage(x1 ?? 0, y1 ?? 0);
  const b = again.toPage(x2 ?? 0, y2 ?? 0);
  await page.mouse.click(a.x, a.y);
  await expect(page.locator('.cut-puzzle__start')).toBeVisible();
  await page.mouse.click(b.x, b.y);
  await expect(page.locator('.cut-puzzle__line')).toHaveCount(1);
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Correct !')).toBeVisible();
});

for (const id of [76, 88, 101]) {
  test(`Cut Puzzle : énigme ${id}, solution complète tracée`, async ({ page }) => {
    await page.goto(`/#/puzzle/${id}`);
    await expect(page.locator('.cut-puzzle')).toBeVisible();
    const { all, toPage } = await gridToPage(page, id);
    for (const s of all(161)) await drag(page, toPage, s);
    await page.screenshot({ path: `test-results/enigme-${id}-cut.png` });
    await page.getByRole('button', { name: 'Valider' }).click();
    await expect(page.getByText('Correct !')).toBeVisible();
  });
}

test('énigme 101 : l’échec montre le contre-exemple « ci-dessus »', async ({ page }) => {
  await page.goto('/#/puzzle/101');
  await expect(page.locator('.cut-puzzle')).toBeVisible();
  const { all, toPage } = await gridToPage(page, 101);
  await drag(page, toPage, all(161)[0] ?? []);
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.result--fail')).toBeVisible();
  await expect(page.locator('.stage__image')).toHaveAttribute('src', /q101f_bg/);
});
