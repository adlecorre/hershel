import { defineConfig } from '@playwright/test';

/**
 * Deux passes des mêmes tests :
 * - dev : serveur Vite, rapide, réutilisé s'il tourne déjà ;
 * - prod : le build servi tel quel (comme sur GitHub Pages). Le CSS y est un fichier
 *   séparé dans assets/, ce qui change la résolution des URL relatives.
 */
export default defineConfig({
  testDir: './e2e',
  // Le décor bouge sans arrêt (balancements) : Playwright attend qu'un élément soit immobile
  // pour cliquer. « Réduire les animations » coupe ces mouvements, comme pour un visiteur
  // qui l'a choisi ; un test du rideau les remet.
  use: { reducedMotion: 'reduce' },
  projects: [
    { name: 'dev', use: { baseURL: 'http://localhost:5173' } },
    { name: 'prod', use: { baseURL: 'http://localhost:4173' } },
  ],
  webServer: [
    {
      command: 'npx vite --port 5173 --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
    },
    {
      // Toujours reconstruit : un ancien build fausserait le résultat.
      command: 'npm run build && npx vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
