import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backendTarget = 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: backendTarget, changeOrigin: true },
      '/auth': { target: backendTarget, changeOrigin: true },
      '/users': { target: backendTarget, changeOrigin: true },
      '/csrf': { target: backendTarget, changeOrigin: true },
      '/login': { target: backendTarget, changeOrigin: true },
      '/logout': { target: backendTarget, changeOrigin: true },
    },
  },
})
