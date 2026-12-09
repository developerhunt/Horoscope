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
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true
      },
      manifest: {
        name: 'திருக்கணித ஜோதிட கணிப்பான்',
        short_name: 'ஜாதகம்',
        description: 'வேத ஜோதிடம் & திருமணப் பொருத்தம்',
        theme_color: '#FDF7E3',
        background_color: '#FDF7E3',
        display: 'standalone'
      }
    })
  ]
});
