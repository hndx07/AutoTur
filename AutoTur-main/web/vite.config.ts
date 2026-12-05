import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const api = 'http://localhost:8787'; // wrangler dev
// Hanya panel admin yang dibangun oleh Vite (→ dist/ruang-editor/index.html). Halaman publik dirender Worker (SSR).
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, rollupOptions: { input: { admin: resolve(__dirname, 'ruang-editor/index.html') } } },
  // ../shared dipakai bersama Worker (markdown aman, util teks, tipe).
  server: { fs: { allow: ['..'] }, proxy: { '/api': api, '/media': api, '/pratinjau': api } },
});
