import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// La aplicación web se compila a dist/web y la publica el mismo Worker (plan, I1).
// `npm run dev:web` levanta solo la interfaz con recarga en caliente y le pide los datos al Worker local.
const servidor = 'http://localhost:8787';

export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist/web', emptyOutDir: true, target: 'es2022' },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: servidor, ws: true },
      '/entrar': servidor,
      '/i/': servidor,
      '/c/': servidor,
    },
  },
});
