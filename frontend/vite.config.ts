import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'AnnaSetu — Intelligent Food Rescue',
        short_name: 'AnnaSetu',
        description: 'Predict. Allocate. Rescue. Redistribute. Recover.',
        theme_color: '#166534',
        background_color: '#FAFAF5',
        display: 'standalone',
        start_url: '/',
      },
      workbox: {
        // Cache only static UI assets; never cache authenticated API or Supabase responses
        navigateFallback: '/index.html',
        runtimeCaching: [],
      },
    }),
  ],
  resolve: {
    alias: [{ find: '@', replacement: '/src' }],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});
