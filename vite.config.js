import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 3000,
    open: true
  },
  define: {
    global: 'globalThis',
  },
  optimizeDeps: {
    include: ['crypto-js', '@aws-sdk/client-s3', '@aws-sdk/s3-request-presigner']
  },
  build: {
    rollupOptions: {
      external: [],
    }
  }
})
