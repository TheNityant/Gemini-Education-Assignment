import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      // Preserve the browser-facing Host so the API's same-origin check
      // compares it with the browser's Origin, rather than the API port.
      '/api': { target: 'http://127.0.0.1:3001', changeOrigin: false },
    },
  },
});
