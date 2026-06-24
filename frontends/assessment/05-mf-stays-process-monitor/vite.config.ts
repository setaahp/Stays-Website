import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/flow-monitor/',
  server: {
    host: true,
    port: 3023,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4013',
        changeOrigin: true,
      },
    },
  },
});
