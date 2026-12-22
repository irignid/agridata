import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// '/doa' -> https://data.doa.gov.lk. Used by `npm run dev` and `npm run preview`; production uses the
// Netlify rewrite in netlify.toml. All three avoid CORS and need no key (public Cropix endpoints).
const doaProxy = {
  '/doa': {
    target: 'https://data.doa.gov.lk',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/doa/, ''),
  },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: doaProxy },
  preview: { proxy: doaProxy },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Three.js lives in its own chunk and is only fetched when the map mounts.
        manualChunks: { three: ['three'] },
      },
    },
  },
});
