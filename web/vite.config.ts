/// <reference types="vitest/config" />
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  // Chemins relatifs : le build se déploie dans n'importe quel sous-dossier.
  base: './',
  plugins: [preact()],
  test: {
    environment: 'jsdom',
  },
});
