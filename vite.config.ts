import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

const base = process.env.VITE_BASE_PATH || '/';
const rawSiteUrl =
  process.env.VITE_SITE_URL ||
  process.env.URL ||
  process.env.CF_PAGES_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : '');
const siteUrl = rawSiteUrl.replace(/\/+$/, '');

function seoSiteUrlPlugin(): Plugin {
  return {
    name: 'uno-clash-seo-site-url',
    closeBundle() {
      if (!siteUrl) return;
      const distDir = path.resolve(__dirname, 'dist');
      const robotsPath = path.join(distDir, 'robots.txt');
      if (fs.existsSync(robotsPath)) {
        const robots = fs.readFileSync(robotsPath, 'utf8').replace(
          'Sitemap: /sitemap.xml',
          `Sitemap: ${siteUrl}/sitemap.xml`
        );
        fs.writeFileSync(robotsPath, robots, 'utf8');
      }
      const sitemapPath = path.join(distDir, 'sitemap.xml');
      if (fs.existsSync(sitemapPath)) {
        const sitemap = fs.readFileSync(sitemapPath, 'utf8').replace(
          /<loc>(\/[^<]*)<\/loc>/g,
          (_m, p1) => `<loc>${siteUrl}${p1}</loc>`
        );
        fs.writeFileSync(sitemapPath, sitemap, 'utf8');
      }
      const htmlPath = path.join(distDir, 'index.html');
      if (fs.existsSync(htmlPath)) {
        const html = fs
          .readFileSync(htmlPath, 'utf8')
          .replace('<link rel="canonical" href="/" />', `<link rel="canonical" href="${siteUrl}/" />`)
          .replace(
            'content="/images/og-preview.svg"',
            `content="${siteUrl}/images/og-preview.svg"`
          );
        fs.writeFileSync(htmlPath, html, 'utf8');
      }
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    react(),
    seoSiteUrlPlugin(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['robots.txt', 'sitemap.xml', 'offline.html', 'icons/*.svg', 'icons/*.png', 'images/*.svg'],
      manifest: {
        name: 'UNO Clash — Card Game',
        short_name: 'UNO Clash',
        description:
          'Complete frontend-only classic UNO-style card game with intelligent AI, local pass-and-play multiplayer, house rules, and offline support.',
        theme_color: '#0B1020',
        background_color: '#0B1020',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        categories: ['games', 'entertainment'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json,webmanifest}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|woff2)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'uno-clash-assets',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'motion-vendor': ['framer-motion'],
          'data-vendor': ['dexie', 'zustand', 'zod', 'react-hook-form'],
          'i18n-vendor': ['i18next', 'react-i18next'],
          'audio-vendor': ['howler'],
        },
      },
    },
  },
});
