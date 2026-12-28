import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `npm run build` makes the hosted app. `npm run build:preview` makes the same app for a private
// preview page with no server behind it, so it uses relative paths and runs as a labelled demo.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'preview' ? './' : '/',
  build: {
    target: 'es2022', chunkSizeWarningLimit: 700,
    // The preview is a few files with steady names, so an update only replaces what changed.
    ...(mode === 'preview' ? { chunkSizeWarningLimit: 2000, rolldownOptions: { output: { entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]', codeSplitting: { groups: [{ name: 'robot', test: /three/ }, { name: 'app', test: /.*/ }] } } } } : {}),
  },
  server: { proxy: { '/api': 'http://localhost:8787', '/auth': 'http://localhost:8787' } },
}))
