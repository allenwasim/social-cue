import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: isSsrBuild
    ? {
        // The SSR pass only renders the build-time pages to strings (scripts/prerender.ts);
        // the client build has already emitted every asset it references.
        copyPublicDir: false,
      }
    : {
        rollupOptions: {
          output: {
            manualChunks: {
              react: ['react', 'react-dom', 'react-router'],
              firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
              xlsx: ['xlsx'],
            },
          },
        },
      },
}));
