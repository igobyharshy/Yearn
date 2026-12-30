import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import icons from 'unplugin-icons/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Android notifications go through Firebase, and only work in a build that has the project's Firebase file.
const hasFirebase = existsSync(new URL('./android/app/google-services.json', import.meta.url))

export default defineConfig(({ mode }) => ({
  define: { 'import.meta.env.VITE_ANDROID_PUSH': JSON.stringify(hasFirebase) },
  // The desktop app opens the built files from disk through its own `app://` address, so absolute paths work everywhere.
  base: '/',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    icons({ compiler: 'jsx', jsx: 'react', scale: 1, defaultStyle: 'width:1.5rem;height:1.5rem' }),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // `src/lib/fresh.ts` does it, and moves open pages to the new version
      // Native apps ship their own files. Only the browser app needs a service worker.
      disable: mode === 'native',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'theme.js'],
      manifest: {
        name: 'Yearn',
        short_name: 'Yearn',
        description: 'A shared space for the two of you.',
        id: '/',
        start_url: '/',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        background_color: '#ffeef3',
        theme_color: '#ffeef3',
        categories: ['lifestyle', 'social'],
        icons: [
          // A phone with Yearn on it only looks at an icon again when its address changes: raise the number with the picture.
          { src: '/icon-192.png?v=2', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png?v=2', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'], navigateFallback: '/index.html', importScripts: ['/push.js'], skipWaiting: true, clientsClaim: true, cleanupOutdatedCaches: true },
    }),
  ],
  build: {
    target: 'es2023',
    cssTarget: 'chrome120',
    // Fonts stay in files of their own: the site's security policy does not load fonts from data addresses.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
    // Libraries change less often than the app, so they get files of their own that stay cached between releases.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|react-router|scheduler)\// },
            { name: 'data', test: /node_modules\/(@supabase|@tanstack)\// },
            // Only a computer needs the date picker, and it is a quarter of the components.
            { name: 'dates', priority: 1, includeDependenciesRecursively: false, test: /node_modules\/(react-aria-components|react-aria|react-stately)\/.*\/(calendar|datepicker|Calendar|DatePicker|DateField)|node_modules\/@internationalized\/date\/.*\/(createCalendar|calendars\/(?!Gregorian))/ },
            { name: 'ui', test: /node_modules\/(react-aria|react-aria-components|react-stately|@react-aria|@react-stately|@internationalized|motion|motion-dom|motion-utils|framer-motion)\// },
          ],
        },
      },
    },
  },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts'] },
}))
