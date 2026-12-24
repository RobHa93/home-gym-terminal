import path from 'node:path';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: path.resolve(import.meta.dirname, 'frontend'),
  plugins: [tailwindcss(), react()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  build: {
    // Auch ältere Tablets; Tailwind CSS 4 verlangt dieselben Versionen.
    target: ['chrome111', 'safari16.4'],
    outDir: path.resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    license: { fileName: 'source/third-party-licenses.md' },
  },
});
