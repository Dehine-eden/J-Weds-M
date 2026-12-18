import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// #region Vite Build & Dev Proxy Configuration
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = (env.VITE_DEV_PROXY_TARGET || process.env.VITE_DEV_PROXY_TARGET || '').trim();

  return {
    plugins: [react()],
    build: {
      target: 'esnext',
      rollupOptions: {
        output: {
          manualChunks: {
            reactVendor: ['react', 'react-dom'],
          },
        },
      },
    },
    server: {
      port: 5173,
      proxy: proxyTarget
        ? {
            '/api': {
              target: proxyTarget,
              changeOrigin: true,
            },
          }
        : undefined,
    },
  };
});
// #endregion
