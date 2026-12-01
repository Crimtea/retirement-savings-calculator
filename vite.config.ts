import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 使用相对路径，便于 GitHub Pages 项目站点直接部署
  base: './',
  plugins: [react()],
})
