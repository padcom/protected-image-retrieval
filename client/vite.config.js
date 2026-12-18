import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    // Same-origin requests in development, so the server needs no CORS setup
    proxy: { '/files': 'http://localhost:3000' },
  },
})
