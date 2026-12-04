import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendTarget = env.VITE_API_BASE_URL || 'http://localhost/vitalsync_background';
  const proxyPrefix = (env.VITE_API_PROXY_PREFIX || '/vs-api').replace(/\/+$/, '') || '/vs-api';

  const apiProxy = {
    [proxyPrefix]: {
      target: backendTarget,
      changeOrigin: true,
      rewrite: (path: string) => path.replace(new RegExp(`^${proxyPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), ''),
    },
  };

  return {
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'charts-vendor': ['recharts'],
            'maps-vendor': ['leaflet'],
            'icons-vendor': ['lucide-react'],
          },
        },
      },
    },
    server: {
      port: 5173,
      host: true,
      proxy: apiProxy,
    },
    preview: {
      port: 4173,
      host: true,
      proxy: apiProxy,
    },
  };
});
