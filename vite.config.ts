/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: process.env.GITHUB_PAGES === '1' || mode === 'pages' ? '/viraam/' : '/',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        // Path-based so shared deps (zustand, react-is, …) stay in the entry graph and the
        // heavy 3D/chart chunks are only fetched by the lazy routes that need them.
        manualChunks(id) {
          if (id.includes('preload-helper') || id.includes('commonjsHelpers')) return 'vendor';
          // Core runtime first: otherwise Rollup folds React into whichever manual chunk depends on it.
          if (/node_modules\/(react|react-dom|scheduler|zustand|use-sync-external-store|react-is|clsx|tailwind-merge|react-router|react-router-dom|cookie|set-cookie-parser)\//.test(id)) return 'vendor';
          if (/node_modules\/(three|@react-three|three-stdlib|camera-controls|maath|troika)/.test(id)) return 'three';
          if (/node_modules\/(recharts|d3-|victory-vendor)/.test(id)) return 'charts';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: { reporter: ['text', 'html'] },
  },
}));
