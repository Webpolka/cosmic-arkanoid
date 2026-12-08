import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      // Manifest icons are picked up by the precache glob below, so do not add
      // them a second time with a different revision.
      includeManifestIcons: false,
      manifest: {
        name: 'Cosmic Arkanoid',
        short_name: 'Arkanoid',
        description: 'A neon deep-space Arkanoid campaign with twenty sectors, power-ups and three-star clears.',
        theme_color: '#05060f',
        background_color: '#04060e',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        orientation: 'landscape',
        start_url: './',
        scope: './',
        lang: 'en',
        categories: ['games', 'entertainment'],
        icons: [
          {
            src: 'assets/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'assets/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'assets/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        // Only Vite's content-hashed bundles are safe to cache without a
        // revision. Public files under assets/ must keep their revision hash.
        dontCacheBustURLsMatching: /-[A-Za-z0-9_-]{8}\.(?:js|css)$/,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  build: {
    target: 'es2020',
    sourcemap: false,
  },
  server: {
    host: true,
  },
});
