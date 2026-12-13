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
    // Laravel reads .vite/manifest.json to preload the first-paint fonts (SpaController).
    manifest: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Code every page loads (API client, sign-in state, toasts, buttons, sheets, formatting)
          // goes in one file: otherwise each piece that on-demand code also uses becomes its own
          // small file on the first load, each with its own overhead.
          groups: [{ name: 'core', test: /[\\/]src[\\/](config\.js|api[\\/](client|seeker)\.js|lib[\\/](format|pay)\.js|features[\\/]auth[\\/](AuthProvider|roles)\.jsx?|components[\\/](Toast|Button|Sheet|Skeleton|Field[\\/]FieldShell)[\\/.])/ }],
        },
      },
    },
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
      // Readable names while developing; short ones in the build (they ship in the JS too).
      // The underscore keeps a name from starting with a digit, which CSS would not accept.
      generateScopedName: command === 'build' ? '_[hash:base64:6]' : '[name]__[local]__[hash:base64:5]',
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
