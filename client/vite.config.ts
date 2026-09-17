import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Прокси на API, чтобы в браузере не было CORS и относительные пути работали как в проде.
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      '/uploads': { target: 'http://localhost:4000', changeOrigin: true },
      // ws: true — проксируется апгрейд соединения для уведомлений.
      '/ws': { target: 'ws://localhost:4000', ws: true },
    },
  },
});
