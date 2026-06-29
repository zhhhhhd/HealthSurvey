import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  
  base: './', // 关键：必须是相对路径，否则Electron打包后找不到资源
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src') // 方便引用，用 @ 代表 src 目录
    }
  },
  server: {
    port: 3000 // 开发时的运行端口
  },
  build: {
    outDir: 'dist', // 打包输出目录
    emptyOutDir: true
  }
})