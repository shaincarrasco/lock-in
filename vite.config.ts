import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The form checker's engine. Served from here, not from someone else's site, and only fetched when it is used.
const ENGINE = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']
const engine: Plugin = {
  name: 'form-engine',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const file = ENGINE.find((f) => req.url?.endsWith(`/pose/${f}`))
      if (!file) return next()
      res.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : 'application/wasm')
      res.end(readFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${file}`))
    })
  },
  writeBundle({ dir }) {
    mkdirSync(`${dir}/pose`, { recursive: true })
    for (const f of ENGINE) copyFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `${dir}/pose/${f}`)
  },
}

// `--mode ios` is the same page for inside the iPhone app. It carries every file, so it needs no service worker.
export default defineConfig(({ mode }) => ({
  base: mode === 'ios' ? '/' : '/lock-in/',
  plugins: [
    react(),
    tailwindcss(),
    engine,
    mode !== 'ios' &&
      VitePWA({
        // src/lib/update.ts registers it and decides when to switch.
        injectRegister: false,
        registerType: 'prompt',
        includeAssets: ['lock.svg', 'lock-180.png'],
        manifest: {
          name: 'Lock',
          short_name: 'Lock',
          description: 'Workouts, food, study and your day, tracked in a tap.',
          display: 'standalone',
          background_color: '#090c0f',
          theme_color: '#090c0f',
          icons: [
            { src: 'lock-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'lock-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'lock-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        // The gym is in a basement: everything, food table included, works offline.
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
          globIgnores: ['pose/**'],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.includes('/lock-in/pose/'),
              handler: 'CacheFirst',
              options: { cacheName: 'form-check-1', cacheableResponse: { statuses: [200] } },
            },
          ],
          maximumFileSizeToCacheInBytes: 4_000_000,
          skipWaiting: true,
          clientsClaim: true,
          importScripts: ['worker.js'],
        },
      }),
  ],
  build: { target: 'safari16.4', outDir: mode === 'ios' ? 'dist-ios' : 'dist' },
}))
