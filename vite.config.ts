import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' lets the build run from any sub-path (GitHub Pages project sites included).
export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  // three.js is most of the bundle; it is one cacheable chunk.
  build: { chunkSizeWarningLimit: 900 },
});
