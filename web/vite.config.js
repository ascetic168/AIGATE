import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './'：由 aigate 管理平面同源供服務（ServeDir），相對路徑保證可用
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    proxy: {
      // 開發模式代理到本機管理平面
      '/api': 'http://localhost:8080',
    },
  },
})
