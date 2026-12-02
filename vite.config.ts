import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE ?? '/';
const appPath = base.endsWith('/') ? base : `${base}/`;
const appPathPattern = new RegExp(`^${appPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\?.*)?$`);

export default defineConfig({
  base,
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Мои 20%',
        short_name: 'Мои 20%',
        description: 'Калькулятор личных накоплений, ДНПС и финансовой цели',
        lang: 'ru',
        theme_color: '#0f766e',
        background_color: '#f2f5f1',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackAllowlist: [appPathPattern]
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
});
