import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// '/doa' -> https://data.doa.gov.lk (public Cropix endpoints) and '/govi' -> https://govisaviya.lk (HARTI wholesale
// prices). Used by `npm run dev` and `npm run preview`; production uses the Netlify rewrites in netlify.toml and
// public/_redirects. All avoid CORS and need no key.
const doaProxy = {
  '/doa': {
    target: 'https://data.doa.gov.lk',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/doa/, ''),
  },
  '/govi': {
    target: 'https://govisaviya.lk',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/govi/, ''),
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
