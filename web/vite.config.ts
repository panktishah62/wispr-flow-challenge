import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteStaticCopy } from 'vite-plugin-static-copy';

const here = path.dirname(fileURLToPath(import.meta.url));

/** npm workspaces hoist packages to the repo root; fall back to a local node_modules. */
function pkgDir(name: string): string {
  const candidates = [path.resolve(here, 'node_modules', name), path.resolve(here, '../node_modules', name)];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error(`Cannot find ${name} in node_modules`);
  return normalizePath(found);
}

const vadDist = `${pkgDir('@ricky0123/vad-web')}/dist`;
const ortDist = `${pkgDir('onnxruntime-web')}/dist`;

export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        { src: `${vadDist}/vad.worklet.bundle.min.js`, dest: 'vad' },
        { src: `${vadDist}/silero_vad_*.onnx`, dest: 'vad' },
        // MicVAD imports onnxruntime-web/wasm, which only needs the plain SIMD build.
        { src: `${ortDist}/ort-wasm-simd-threaded.wasm`, dest: 'vad' },
        { src: `${ortDist}/ort-wasm-simd-threaded.mjs`, dest: 'vad' },
      ],
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Kamai Khata',
        short_name: 'Kamai Khata',
        description: 'Voice-first money diary for auto drivers and street food vendors',
        theme_color: '#f3f1eb',
        background_color: '#f3f1eb',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        globIgnores: ['vad/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // VAD model + onnxruntime wasm are large; cache on first use so recording works offline.
            urlPattern: ({ url }) => url.pathname.startsWith('/vad/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'vad-assets',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  optimizeDeps: {
    exclude: ['onnxruntime-web'],
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1500,
  },
});
