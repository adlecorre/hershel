/// <reference types="vitest/config" />
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  // Chemins relatifs : le build se déploie dans n'importe quel sous-dossier.
  base: './',
  // Les données du jeu (sortie du pipeline) sont servies telles quelles.
  publicDir: '../generated',
  plugins: [preact()],
  test: {
    environment: 'jsdom',
    // e2e/ appartient à Playwright (npm run e2e).
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
