import { expect, test as base } from '@playwright/test';

/**
 * Garde-fou commun à tous les tests : aucune requête de la page ne doit échouer.
 * Un asset introuvable (404) ne fait pas planter l'appli : sans ce contrôle, il passerait
 * inaperçu (cas réel : masque des boutons QCM introuvable en production).
 */
export const test = base.extend<{ noFailedRequests: undefined }>({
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
