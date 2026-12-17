import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, __dirname, 'VITE_');
  let apiBase = env.VITE_API_BASE_URL || '';
  if (command === 'build' && apiBase) {
    const hostname = new URL(apiBase, 'https://relative.invalid').hostname;
    if (['localhost', '127.0.0.1', '[::1]'].includes(hostname) || hostname.endsWith('.localhost')) {
      apiBase = '';
    }
  }

  return {
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBase) },
    plugins: [react()],
    server: {
      port: 5173,
      host: true,
      proxy: {
        '/bnx-api': {
          target: 'https://api.bnxmail.com',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/bnx-api/, ''),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.js',
      css: true,
      include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    },
  };
})
