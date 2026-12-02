import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development, /api calls go to the local Express server,
    // so VITE_API_URL is only needed in production.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
