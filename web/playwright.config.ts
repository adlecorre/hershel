import { defineConfig } from '@playwright/test';

/**
 * Deux passes des mêmes tests :
 * - dev : serveur Vite, rapide, réutilisé s'il tourne déjà ;
 * - prod : le build servi tel quel (comme sur GitHub Pages). Le CSS y est un fichier
 *   séparé dans assets/, ce qui change la résolution des URL relatives.
 */
export default defineConfig({
  testDir: './e2e',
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
