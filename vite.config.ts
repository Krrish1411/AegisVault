import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => ({
  base:
    process.env.DEPLOY_TARGET === 'github-pages'
      ? '/AegisVault/'
      : mode === 'android' ||
          mode === 'tauri' ||
          process.env.BUILD_TARGET === 'android' ||
          process.env.BUILD_TARGET === 'tauri'
        ? './'
        : '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    strictPort: true,
  },
  build: {
    target: 'esnext',
    sourcemap: mode === 'development',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('libsodium')) return 'vendor-sodium';
          if (id.includes('node_modules/react') || id.includes('react-router')) return 'vendor-react';
          if (id.includes('node_modules/dexie')) return 'vendor-dexie';
          if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
          if (id.includes('node_modules/zod') || id.includes('@scure/bip39')) return 'vendor-schema';
          if (id.includes('src/features/settings/')) return 'chunk-settings';
          if (id.includes('src/features/items/') || id.includes('src/features/passwords/')) return 'chunk-items';
          if (
            id.includes('src/features/backup/') ||
            id.includes('src/features/emergency/') ||
            id.includes('src/features/security') ||
            id.includes('src/features/migration/') ||
            id.includes('src/features/sharing/')
          ) {
            return 'chunk-security-ops';
          }
          return undefined;
        },
      },
    },
  },
}));
