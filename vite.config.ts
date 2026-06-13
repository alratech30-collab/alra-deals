import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Use Vite's default port, falling back to the next free one (5174, ...)
    // when 5173 is already taken.
    port: 5173,
    strictPort: false,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // Heavy deps (recharts, motion) are already route-split and lazy-loaded.
    chunkSizeWarningLimit: 700,
  },
})
