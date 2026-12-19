/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const REPO_NAME = 'pwa-hamyardabestani';
const BASE = `/${REPO_NAME}/`;

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      // 'prompt' + manual registration (src/components/PwaUpdateBanner.tsx):
      // when a new build ships, an in-app banner lets the user switch to it
      // with one tap instead of silently waiting for the next visit.
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'همیار دبستانی',
        short_name: 'همیار',
        description: 'اپلیکیشن آموزشی رایگان و آفلاین برای دانش‌آموزان ابتدایی',
        dir: 'rtl',
        lang: 'fa',
        theme_color: '#4f46e5',
        background_color: '#f8fafc',
        display: 'standalone',
        // 'any' (not 'portrait') so a desktop install gets a normal,
        // resizeable window. The layout follows: the shell opens up to
        // 2xl / 4xl / 6xl columns and type scales up on large monitors
        // (index.css media queries).
        orientation: 'any',
        scope: './',
        start_url: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: `${BASE}index.html`,
        // Audio (~4 MB, 315 clips) is NOT precached: precaching it made every
        // update download the whole set again (slow installs, update failures
        // on flaky networks → users stuck on old versions). Instead, clips
        // are cached on first use (CacheFirst) and pre-warmed in the
        // background by warmAudioCache() — offline audio still works after
        // the first minutes of play, and app updates stay small and fast.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /\/audio\/[^?]+\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'hamyar-audio',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Official textbooks live INSIDE the repository
            // (public/books/grade-<g>/C<code>.pdf). Never precached (too
            // big); cached on FIRST USE, so an opened book keeps working
            // offline afterwards. LRU keeps the newest ones only.
            urlPattern: /\/books\/[^?]+\.pdf$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'hamyar-books',
              expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Open-source Piper TTS runtime binaries from the npm CDN —
            // this rule keeps the FALLBACK path working offline too (the
            // primary copy now ships in-repo, see the rule below). ort
            // fetches the wasm itself, so the SW route is the only way to
            // cache it. Phonemize .data and the voice .onnx are cached by
            // services/piper.ts into their own Cache APIs.
            urlPattern: /cdn\.jsdelivr\.net\/.*(ort-wasm[\w.-]+\.(wasm|mjs)|piper_phonemize\.(wasm|js|data))$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'hamyar-piper-engine',
              expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Same-origin ort runtime copy (public/models/ort/, v1.6.0):
            // ort fetches these itself and persists nothing, so CacheFirst
            // here is what keeps local synthesis working offline. Listed
            // BEFORE the NetworkOnly rule so it wins the route match.
            urlPattern: /\/models\/ort\/[^?]+\.(wasm|mjs)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'hamyar-ort-wasm',
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Open-source AI RUNTIMES (v1.4.0): WebLLM (Qwen3 on-device
            // brain) and Transformers.js (Whisper-fa spoken questions)
            // load lazily from jsDelivr instead of being bundled, so the
            // precache stays small; CacheFirst keeps both working offline
            // after their first use. The MODEL WEIGHTS are cached by the
            // libraries themselves (WebLLM cache / transformers-cache).
            urlPattern: /cdn\.jsdelivr\.net\/npm\/(@mlc-ai\/web-llm|@huggingface\/transformers)/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'hamyar-openai-runtime',
              expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Model weights and the Piper voice/engine ship INSIDE the
            // repository (public/models/…, v1.5.0 + v1.6.0) and are
            // fetched by WebLLM / services/piper.ts, which cache every
            // shard in their OWN Cache APIs. The SW must pass these
            // through WITHOUT storing them: a CacheFirst here would
            // duplicate ~400MB in a second cache — double storage on
            // space-starved student phones — and would also freeze a
            // stale copy if the assets in the repository are ever
            // upgraded. (.onnx = Piper voice, .data = phonemizer espeak
            // data, .mjs = ort runtime loader.)
            urlPattern: /\/models\/[^?]+\.(bin|wasm|json|txt|onnx|data|mjs)$/,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    css: false,
    environmentOptions: {
      jsdom: {
        url: 'http://localhost/',
      },
    },
  },
});
