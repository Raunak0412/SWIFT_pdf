import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backendPort = process.env.BACKEND_PORT || '3000';
const backendTarget = `http://localhost:${backendPort}`;

export default defineConfig({
  plugins: [
    react(),
  ],
  resolve: {
    preserveSymlinks: true,
  },
  server: {
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
      '/socket.io': {
        target: backendTarget,
        ws: true,
      }
    }
  }
});
