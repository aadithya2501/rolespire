import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const src = fileURLToPath(new URL('./src', import.meta.url));

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Production build is served by Laravel: files go to backend/public/spa and
  // are referenced under /spa/. The dev server keeps serving from "/".
  base: command === 'build' ? '/spa/' : '/',
  build: {
    outDir: fileURLToPath(new URL('../backend/public/spa', import.meta.url)),
    emptyOutDir: true,
  },
  resolve: {
    alias: { '@': src },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // Lets every SCSS module write `@use 'abstracts' as *;`
        loadPaths: [`${src}/styles`],
      },
    },
    modules: {
      generateScopedName: '[name]__[local]__[hash:base64:5]',
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
}));
