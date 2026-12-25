import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/Horoscope/' : '/',
  server: {
    proxy: process.env.HOROSCOPE_API_ORIGIN ? { '/api': process.env.HOROSCOPE_API_ORIGIN } : undefined
  },
  preview: {
    proxy: process.env.HOROSCOPE_API_ORIGIN ? { '/api': process.env.HOROSCOPE_API_ORIGIN } : undefined
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,ttf,webmanifest}'],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true
      },
      manifest: {
        name: 'தமிழ் நாட்காட்டி மற்றும் ஜாதகம்',
        short_name: 'நாட்காட்டி',
        icons: [
          { src: 'icons/calendar-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/calendar-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ],
        description: 'வேத ஜோதிடம் & திருமணப் பொருத்தம்',
        theme_color: '#FDF7E3',
        background_color: '#FDF7E3',
        display: 'standalone'
      }
    })
  ]
});
