import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon/favicon.ico',
        'icon/apple-touch-icon.png',
        'icon/android-icon-192x192.png',
        'icon/android-icon-144x144.png',
        'icon/ms-icon-310x310.png'
      ],
      manifest: {
        name: 'Dakora Business',
        short_name: 'Dakora',
        description: 'Équipements et matériels agricoles au Cameroun',
        theme_color: '#2D5A27',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icon/android-icon-72x72.png',   sizes: '72x72',   type: 'image/png' },
          { src: 'icon/android-icon-96x96.png',   sizes: '96x96',   type: 'image/png' },
          { src: 'icon/android-icon-144x144.png', sizes: '144x144', type: 'image/png' },
          { src: 'icon/android-icon-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon/ms-icon-310x310.png',      sizes: '310x310', type: 'image/png', purpose: 'any maskable' },
          { src: 'icon/apple-icon-180x180.png',   sizes: '180x180', type: 'image/png' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,webmanifest}'],
        runtimeCaching: [
          {
            // Images Supabase Storage — cache-first, 30 jours
            urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'supabase-images',
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 }
            }
          },
          {
            // Autres images externes — cache-first, 7 jours
            urlPattern: /^https:\/\/.*\.(?:png|jpg|jpeg|svg|gif|webp)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'image-cache',
              expiration: { maxEntries: 100, maxAgeSeconds: 7 * 24 * 60 * 60 }
            }
          },
          {
            // API Supabase — network-first, cache 1 minute
            urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api',
              expiration: { maxEntries: 50, maxAgeSeconds: 60 },
              networkTimeoutSeconds: 5
            }
          }
        ]
      }
    })
  ],

  build: {
    minify: 'esbuild',
    target: 'es2020',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Code splitting manuel : sépare les grosses libs du code app
        manualChunks: {
          // React core — change rarement, long cache navigateur
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          // Supabase — volumineux, séparé du reste
          'vendor-supabase': ['@supabase/supabase-js'],
          // Carte Leaflet — très volumineuse, chargée seulement si besoin
          'vendor-map': ['leaflet', 'react-leaflet'],
          // Icônes Lucide
          'vendor-icons': ['lucide-react'],
        }
      }
    }
  },

  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      '@supabase/supabase-js',
      'lucide-react'
      // leaflet retiré : il est lazy-loadé via react-leaflet seulement sur les pages qui l'utilisent
    ]
  },

  server: {
    hmr: { overlay: true },
    port: 5173,
    host: true
  }
})
