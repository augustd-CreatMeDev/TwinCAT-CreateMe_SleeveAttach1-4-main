import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  server: {
    port: 5173,
    proxy: {
      // REST API calls → Node.js backend
      '/api': 'http://127.0.0.1:3000',
      // PLC WebSocket → Node.js backend
      '/plc-ws': {
        target:       'ws://127.0.0.1:3000',
        ws:           true,
        changeOrigin: true,
      },
    },
  },

  build: {
    // Production build goes into hmi/client/dist/ — served by Express
    outDir:      './dist',
    emptyOutDir: true,
  },
});
