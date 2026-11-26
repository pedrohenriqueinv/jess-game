import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('/src/core/') || norm.includes('/src/data/')) {
            return 'core-data';
          }
          if (norm.includes('/src/engine/')) {
            return 'engine';
          }
          if (norm.includes('/src/art/')) {
            return 'art';
          }
          if (norm.includes('/src/ui/tabs/') || norm.includes('/src/ui/hubModal')) {
            return 'ui-hub';
          }
          if (norm.includes('/src/ui/titleScreen') || norm.includes('/src/ui/daySummary')) {
            return 'ui-modals';
          }
          return undefined;
        }
      }
    }
  }
});
