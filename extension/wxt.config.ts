import { defineConfig } from 'wxt';
import path from 'node:path';
import fs from 'node:fs';

const aegisSrcDir = path.resolve(__dirname, '../src');

function resolveAegisAliases() {
  const extensions = ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'];
  return {
    name: 'resolve-aegis-aliases',
    enforce: 'pre' as const,
    resolveId(source: string) {
      let rel: string | null = null;
      if (source.startsWith('@aegis/')) {
        rel = source.slice('@aegis/'.length);
      } else if (source.startsWith('@/')) {
        rel = source.slice('@/'.length);
      } else if (source.startsWith(`${__dirname}/`) && !fs.existsSync(source)) {
        rel = source.slice(__dirname.length + 1);
      } else if (
        /^(lib|security|domain|state|storage|platform|ui|features|app|workers)\//.test(source)
      ) {
        rel = source;
      }
      if (!rel) return null;

      const base = path.resolve(aegisSrcDir, rel);
      if (fs.existsSync(base) && fs.statSync(base).isFile()) {
        return base;
      }
      for (const ext of extensions) {
        const candidate = `${base}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return candidate;
        }
      }
      return null;
    },
  };
}

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  alias: {
    '@aegis': aegisSrcDir,
    '@': aegisSrcDir,
  },
  manifest: ({ browser }) => ({
    name: 'AegisVault — Zero-Knowledge Password & 2FA',
    description: 'Offline-first zero-knowledge password manager, generator & TOTP autofill for Chromium-based browsers & Firefox.',
    version: '1.3.0',
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    permissions: [
      'storage',
      'alarms',
      'idle',
      'activeTab',
      'tabs',
      'clipboardRead',
      'clipboardWrite',
      ...(browser === 'firefox' ? [] : ['offscreen']),
    ],
    commands: {
      _execute_action: {
        suggested_key: { default: 'Ctrl+Shift+Y', mac: 'Command+Shift+Y' },
        description: 'Open AegisVault popup',
      },
      'autofill-current-site': {
        suggested_key: { default: 'Ctrl+Shift+L', mac: 'Command+Shift+L' },
        description: 'Autofill matching login on current page',
      },
    },
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'none';",
    },
  }),
  vite: () => ({
    plugins: [resolveAegisAliases()],
    resolve: {
      alias: {
        '@aegis': aegisSrcDir,
        '@': aegisSrcDir,
      },
    },
  }),
});
