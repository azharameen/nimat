import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const ROOT_DIR = import.meta.dirname;
const pkgJson = JSON.parse(
  fs.readFileSync(path.resolve(ROOT_DIR, 'package.json'), 'utf-8'),
) as { version?: string };
const pkgVersion =
  typeof pkgJson.version === 'string' && pkgJson.version.trim()
    ? pkgJson.version.trim()
    : '2.4.0';

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkgVersion),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'sounds/nimat_chime.wav',
        ],
        manifest: {
          id: '/',
          name: 'Nimat - Live with Islam',
          short_name: 'Nimat',
          description:
            'Learn · Worship · Inspire — offline-first Quran reader, authentic Hadith library, Hifz memorization studio, prayer times, Qibla compass, Tasbeeh, and AI Islamic scholar.',
          theme_color: '#0F5C45',
          background_color: '#F7EFDB',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          orientation: 'any',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Continue Quran',
              short_name: 'Quran',
              description: 'Resume reading the Holy Quran offline',
              url: '/?tab=quran',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Hadith Library',
              short_name: 'Hadith',
              description: 'Explore authentic Hadith collections offline',
              url: '/?tab=hadith',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Prayer & Qibla',
              short_name: 'Prayer',
              description: 'View exact local prayer times and Qibla compass',
              url: '/?tab=worship',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Hifz & Tutor',
              short_name: 'Practice',
              description: 'Open Hifz Studio (Quran & Hadith) and Recitation Tutor',
              url: '/?tab=hub&section=practice',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,webp,wav}'],
          globIgnores: ['src/assets/**', 'og-card.jpg'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallbackDenylist: [
            /^\/firebase-messaging-sw\.js$/,
            /^\/api\//,
            /^\/privacy\.html$/,
            /^\/terms\.html$/,
            /^\/delete-account\.html$/,
          ],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: { maxEntries: 25, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/(api\.quran\.com|api\.alquran\.cloud|cdn\.jsdelivr\.net)\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'islamic-scripture-api-cache',
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) {
              return 'react-vendor';
            }
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'firebase-vendor';
            }
            if (id.includes('/motion/') || id.includes('/framer-motion/')) {
              return 'motion-vendor';
            }
            if (id.includes('/@phosphor-icons/')) {
              return 'icons-vendor';
            }
            if (id.includes('/adhan/')) {
              return 'adhan-vendor';
            }
            return undefined;
          },
        },
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        '@phosphor-icons/react',
        'motion',
        'motion/react',
        'adhan',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
      ],
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
