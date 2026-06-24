import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/stays/',
  server: {
    host: true,
    port: 3024,
    strictPort: true,
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      port: 3024,
      clientPort: 3024,
      path: '/stays/',
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4013',
        changeOrigin: true,
      },
    },
  },
});
