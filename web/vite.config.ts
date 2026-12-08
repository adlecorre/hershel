/// <reference types="vitest/config" />
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  // Chemins relatifs : le build se déploie dans n'importe quel sous-dossier.
  base: './',
  // Routage par « # » : pas besoin du repli sur index.html. Sans lui, une adresse inconnue
  // répond 404 comme sur GitHub Pages, au lieu d'un faux 200 qui masque les assets manquants.
  appType: 'mpa',
  // Les données du jeu (sortie du pipeline) sont servies telles quelles.
  publicDir: '../generated',
  plugins: [preact()],
  test: {
    environment: 'jsdom',
    // e2e/ appartient à Playwright (npm run e2e).
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
