import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' },
  // dev: ให้ /hf/* ไปที่ huggingface.co เหมือนที่ Worker ทำบน production
  server: {
    proxy: {
      '/hf': { target: 'https://huggingface.co', changeOrigin: true, followRedirects: true, rewrite: (p) => p.replace(/^\/hf/, '') },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'worker/**/*.test.ts'] },
});
