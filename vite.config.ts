import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `npm run build` makes the hosted app. `npm run build:preview` makes the same app for a private
// preview page with no server behind it, so it uses relative paths and runs as a labelled demo.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'preview' ? './' : '/',
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  server: { proxy: { '/api': 'http://localhost:8787', '/auth': 'http://localhost:8787' } },
}))
