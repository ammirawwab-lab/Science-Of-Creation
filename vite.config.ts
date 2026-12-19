import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      target: 'es2022',
      cssCodeSplit: true,
      chunkSizeWarningLimit: 900,
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three')) {
              return 'three-vendor';
            }
            if (
              id.includes('node_modules/react') ||
              id.includes('node_modules/react-dom') ||
              id.includes('node_modules/lucide-react')
            ) {
              return 'react-vendor';
            }
            if (id.includes('/src/data/verifiedQuranData.json')) {
              return 'quran-data';
            }
            if (
              id.includes('/src/data/cosmologyEnrichment') ||
              id.includes('/src/data/geologyEnrichment') ||
              id.includes('/src/data/oceansEnrichment') ||
              id.includes('/src/data/weatherEnrichment') ||
              id.includes('/src/data/plantsEnrichment')
            ) {
              return 'enrichment-part1';
            }
            if (
              id.includes('/src/data/animalsEnrichment') ||
              id.includes('/src/data/humanBiologyEnrichment') ||
              id.includes('/src/data/healthHygieneEnrichment') ||
              id.includes('/src/data/humanPsychologyEnrichment') ||
              id.includes('/src/data/socialLifeEthicsEnrichment')
            ) {
              return 'enrichment-part2';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
