import pkg from '../package.json' with { type: 'json' };
import { curtainsUp, expect, passIntro, test } from './fixtures.ts';

// Nécessite les données réelles (pipeline/build.py).

test('accueil : Jouer mène au choix du jeu, puis à la liste ; Crédits et retour', async ({
  page,
}) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Hershel' })).toBeVisible();
  await page.getByRole('link', { name: 'Jouer' }).click();
  await expect(page).toHaveURL(/#\/jeux$/);
  // Les jeux 2 et 3 sont annoncés, pas jouables.
  await expect(page.getByText('Bientôt', { exact: true })).toHaveCount(2);
  await page.getByRole('link', { name: /Étrange Village/ }).click();
  await expect(page).toHaveURL(/#\/enigmes$/);
  await expect(page.getByRole('link', { name: /Paf le chien/ })).toBeVisible();

  await page.getByRole('link', { name: '← Accueil' }).click();
  await page.getByRole('link', { name: 'Crédits' }).click();
  await expect(page.getByRole('heading', { name: 'Crédits' })).toBeVisible();
  await expect(page.getByText(/CC BY-SA 3.0/)).toBeVisible();
  await page.getByRole('link', { name: '← Accueil' }).click();
  await expect(page).toHaveURL(/#\/$/);
});

test('accueil : panneau de progression du jeu, et Continuer rouvre la dernière énigme', async ({
  page,
}) => {
  await page.goto('/#/');
  const board = page.getByRole('region', { name: 'Votre progression' });
  await expect(board.getByLabel('0 énigmes tentées')).toBeVisible();
  await expect(page.getByRole('link', { name: /Continuer/ })).toHaveCount(0);

  await page.goto('/#/puzzle/16');
  await expect(page.getByRole('heading', { name: 'Dames en folie (1)' })).toBeVisible();
  await page.goto('/#/');
  // Ouverte sans réponse : pas encore tentée.
  await expect(board.getByLabel('0 énigmes tentées')).toBeVisible();
  await page.getByRole('link', { name: /Continuer/ }).click();
  await expect(page).toHaveURL(/#\/puzzle\/16$/);

  // Résolue, elle n'est plus proposée : Continuer mène à une énigme suivante.
  await page.evaluate(() => localStorage.setItem('hershel:curious-village:solved', '[16]'));
  await page.goto('/#/');
  await page.reload();
  await expect(board.getByLabel('1 énigmes tentées')).toBeVisible();
  const next = page.getByRole('link', { name: /Continuer/ });
  await expect(next).toBeVisible();
  await expect(next).not.toHaveAttribute('href', /\/16$/);
});

test('accueil : la version du site, discrète, en bas', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.home__version')).toHaveText(`v${pkg.version}`);
});

test('crédits : le programme nomme la pièce, l’auteur, la version et précise que le site n’est pas officiel', async ({
  page,
}) => {
  await page.goto('/#/credits');
  const card = page.locator('.programme__card');
  await expect(card.getByRole('heading', { name: 'Crédits' })).toBeVisible();
  await expect(card).toContainText('Hershel, par adlecorre');
  await expect(card).toContainText('Les énigmes du Professeur, en trois actes');
  await expect(card).toContainText(`version ${pkg.version}`);
  await expect(card).toContainText('non officiel');
  for (const act of ['La pièce', 'La mise en scène', 'En coulisses']) {
    await expect(card.getByRole('heading', { name: act })).toBeVisible();
  }
});

test('bouton du son : le choix est retenu après rechargement', async ({ page }) => {
  await page.goto('/#/');
  const sound = page.getByRole('button', { name: /le son/ });
  const before = await sound.getAttribute('aria-pressed');
  await sound.click();
  await expect(sound).not.toHaveAttribute('aria-pressed', before ?? '');
  await page.reload();
  await expect(page.getByRole('button', { name: /le son/ })).not.toHaveAttribute(
    'aria-pressed',
    before ?? '',
  );
});

test('volume : le curseur se règle et le réglage est retenu', async ({ page }) => {
  await page.goto('/#/');
  const volume = page.getByRole('slider', { name: 'Volume' });
  await expect(volume).toHaveValue('0.5');
  // Replié, il se déploie au survol du bouton du son.
  await page.locator('.sound').hover();
  await volume.fill('0.2');
  await page.reload();
  await expect(page.getByRole('slider', { name: 'Volume' })).toHaveValue('0.2');
});

test.describe('écran tactile', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 820, height: 1180 } });

  test('son : le curseur est replié, un appui l’ouvre, l’appui suivant coupe', async ({ page }) => {
    await page.goto('/#/');
    const volume = page.getByRole('slider', { name: 'Volume' });
    await expect.poll(async () => (await volume.boundingBox())?.width ?? 0).toBeLessThan(2);

    await page.getByRole('button', { name: 'Régler le son' }).tap();
    await expect.poll(async () => (await volume.boundingBox())?.width ?? 0).toBeGreaterThan(80);
    const mute = page.getByRole('button', { name: /(Couper|Activer) le son/ });
    const before = await mute.getAttribute('aria-pressed');
    await mute.tap();
    await expect(mute).not.toHaveAttribute('aria-pressed', before ?? '');

    // Toucher ailleurs le referme.
    await page.getByRole('heading', { name: 'Hershel' }).tap();
    await expect.poll(async () => (await volume.boundingBox())?.width ?? 0).toBeLessThan(2);
  });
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
    // Pendant l'ouverture, les rideaux arrêtent encore les clics ; ensuite plus.
    await curtainsUp(page);
  });

  test('vers une énigme, le rideau tombe puis se retire ; il revient pour la liste', async ({
    page,
  }) => {
    await page.goto('/#/enigmes');
    const frame = page.locator('.stage-frame');
    await expect(frame).toHaveClass(/stage-frame--open/);
    await page.getByRole('link', { name: /Paf le chien/ }).click();
    await expect(frame).toHaveClass(/stage-frame--closed/);
    await expect(frame).toHaveClass(/stage-frame--away/);
    await expect(page.locator('.theatre')).toHaveClass(/theatre--bare/);
    // Pas d'anneaux au clic pendant une énigme.
    await expect(page.locator('.tap-layer')).toHaveCount(0);
    await passIntro(page);
    await curtainsUp(page);
    await page.getByRole('link', { name: /Quitter/ }).click();
    await expect(frame).toHaveClass(/stage-frame--open/);
    await expect(page.locator('.theatre')).not.toHaveClass(/theatre--bare/);
  });

  test('un clic fait naître les anneaux du jeu, qui s’effacent seuls', async ({ page }) => {
    await page.goto('/#/');
    // Le calque est prêt quand son écouteur est posé (après l'affichage).
    await expect(page.locator('.tap-layer[data-ready]')).toBeAttached();
    // L'effet ne dure que quelques images : on note son apparition plutôt que de la guetter.
    const seen = page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const layer = document.querySelector('.tap-layer');
          if (!layer) return resolve(false);
          new MutationObserver(() => resolve(true)).observe(layer, { childList: true });
          setTimeout(() => resolve(false), 3000);
        }),
    );
    // Au centre, loin des rideaux (un clic sur le tissu est arrêté).
    await page.mouse.click(640, 400);
    expect(await seen).toBe(true);
    await expect(page.locator('.tap-effect')).toHaveCount(0);
  });
});

test('bruitages du jeu : préchargés au premier geste, sur l’écran d’énigme', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => {
    if (/se_\d+\.webm$/.test(r.url())) asked.push(r.url());
  });
  await page.goto('/#/puzzle/1');
  await page.getByRole('button', { name: 'Notes' }).click();
  await expect.poll(() => asked.some((u) => u.endsWith('se_011.webm'))).toBe(true);
});
