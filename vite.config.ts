import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const base = '/HoardHerder/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Hoard Herder',
        short_name: 'Hoard Herder',
        description: 'Your vinyl collection, with you in the record store.',
        display: 'standalone',
        start_url: base,
        scope: base,
        theme_color: '#FAF8F5',
        background_color: '#FAF8F5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // The owner's config is left out on purpose: the app keeps its own last good copy.
      workbox: { globPatterns: ['**/*.{html,js,css,woff2,png,svg}'] },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
