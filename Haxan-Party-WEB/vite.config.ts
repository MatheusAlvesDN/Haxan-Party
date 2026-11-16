import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 9998,
    allowedHosts: true,
    proxy: {
      // Backend Cloudflare Worker rodando em backparty.haxan.com.br
      '/api': {
        target: 'https://backparty.haxan.com.br',
        changeOrigin: true,
        secure: true,
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'esnext',
    chunkSizeWarningLimit: 1000,
  },
});