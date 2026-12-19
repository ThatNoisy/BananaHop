import { defineConfig } from 'vite';

// The GitHub Pages workflow sets VITE_BASE=/BananaHop/. Local builds and the
// dev server use the site root. Keep assets relative to this base.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
  },
});
