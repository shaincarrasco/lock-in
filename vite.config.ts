import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/lock-in/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // src/lib/update.ts registers it and decides when to switch.
      injectRegister: false,
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Lock In',
        short_name: 'Lock In',
        description: 'Workouts, food, study and your day, tracked in a tap.',
        display: 'standalone',
        background_color: '#0f1316',
        theme_color: '#0f1316',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // The gym is in a basement: everything, food table included, works offline.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        maximumFileSizeToCacheInBytes: 4_000_000,
        skipWaiting: true,
        clientsClaim: true,
        importScripts: ['worker.js'],
      },
    }),
  ],
  build: { target: 'safari16.4' },
})
