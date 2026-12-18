// vite.config.ts / vite.config.js
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({mode}) => ({
  plugins: [vue(), ...(mode==='mesh'?[]:[vueDevTools()])],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@wangeditor')) return 'vendor-wangeditor'
          if (id.includes('node_modules/ant-design-vue') || id.includes('node_modules/@ant-design')) return 'vendor-antd'
          if (id.includes('node_modules/vue') || id.includes('node_modules/axios') || id.includes('node_modules/dompurify')) return 'vendor-core'
        },
      },
    },
  },
  server: {
    proxy: {
      '/java': {
        target: loadEnv(mode,process.cwd(),'').VITE_API_PROXY || 'http://localhost:9090',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/java/, '') // 将 /java 前缀移除，后端接收的是 /user/xxx
      },
    },
  },
}))
