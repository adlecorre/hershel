import { expect, test as base, type Page } from '@playwright/test';

/**
 * Garde-fou commun à tous les tests : aucune requête de la page ne doit échouer.
 * Un asset introuvable (404) ne fait pas planter l'appli : sans ce contrôle, il passerait
 * inaperçu (cas réel : masque des boutons QCM introuvable en production).
 */
/**
 * Attend que les rideaux soient levés : fermés (chargement), ils arrêtent les clics, comme
 * pour un joueur qui ne voit pas encore la page.
 */
export async function curtainsUp(page: Page) {
  await expect(page.locator('.stage-frame--closed')).toHaveCount(0);
  // L'image du canvas suit l'état à l'image d'après, puis l'ouverture prend 0,65 s.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await expect(page.locator('.curtains[data-moving]')).toHaveCount(0);
}

export const test = base.extend<{ noFailedRequests: undefined }>({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<Page['goto']>) => {
      const response = await goto(...args);
      if (!args[0].startsWith('about:')) await curtainsUp(page);
      return response;
    };
    await use(page);
  },
  noFailedRequests: [
    async ({ page }, use) => {
      const failed: string[] = [];
      page.on('response', (r) => {
        if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
      });
      page.on('requestfailed', (r) => {
        // Navigation interrompue par le test lui-même : pas une erreur.
        if (r.failure()?.errorText !== 'net::ERR_ABORTED') failed.push(`échec ${r.url()}`);
      });
      await use();
      expect(failed, 'requêtes en erreur').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Locator, Page } from '@playwright/test';

/**
 * « Réessayer », puis attendre le retour à l'écran de jeu. Le plateau figé de l'écran
 * d'échec reste visible : sans cette attente, un geste lancé avant le nouveau rendu
 * tomberait sur le plateau encore inerte et serait perdu.
 */
export async function retry(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByRole('button', { name: 'Valider' })).toBeVisible();
  await expect(page.locator('.stage__layer')).not.toHaveAttribute('inert');
}

/**
 * Ouverture d'une énigme quand les animations sont permises : écran du numéro, puis
 * énoncé qui s'écrit ; un toucher lance l'énigme.
 */
export async function passIntro(page: Page) {
  // Les rideaux arrêtent les clics sur ce qu'ils couvrent : attendre qu'ils soient immobiles.
  await expect(page.locator('.curtains[data-moving]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await page.getByRole('button', { name: 'Commencer l’énigme', exact: true }).click();
  await expect(page.locator('.puzzle-intro')).toHaveCount(0);
}
