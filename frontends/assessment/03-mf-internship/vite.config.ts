import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** ریشهٔ monorepo — یک نمونهٔ react/react-dom برای کل اپ (جلوگیری از Invalid hook call) */
const repoRoot = path.resolve(__dirname, '../../..');
const reactDir = path.join(repoRoot, 'node_modules/react');
const reactDomDir = path.join(repoRoot, 'node_modules/react-dom');
const emotionReactDir = path.join(repoRoot, 'node_modules/@emotion/react');
const emotionStyledDir = path.join(repoRoot, 'node_modules/@emotion/styled');

export default defineConfig({
  plugins: [react()],
  base: '/internship/',
  server: {
    host: true,
    port: 3022,
    strictPort: true,
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      port: 3022,
      clientPort: 3022,
      path: '/internship/',
    },
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@integrated-systems/shared-ui': path.resolve(__dirname, '../../../packages/shared-ui/src'),
      react: reactDir,
      'react-dom': reactDomDir,
      'react/jsx-runtime': path.join(reactDir, 'jsx-runtime.js'),
      'react/jsx-dev-runtime': path.join(reactDir, 'jsx-dev-runtime.js'),
      '@emotion/react': emotionReactDir,
      '@emotion/styled': emotionStyledDir,
    },
    dedupe: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-router',
      'react-router-dom',
      '@mui/material',
      '@emotion/react',
      '@emotion/styled',
    ],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      '@mui/material',
      '@emotion/react',
      '@emotion/styled',
      'react-router-dom',
    ],
  },
});
