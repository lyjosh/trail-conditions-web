import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'TRAIL_')
  const proxy = {
    '/api': {
      target: env.TRAIL_API_TARGET || 'http://127.0.0.1:8000',
      rewrite: (path: string) => path.replace(/^\/api(?=\/|$)/, ''),
    },
  }
  return {
    plugins: [react(), tailwind()],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 4173, proxy },
    test: { environment: 'jsdom', setupFiles: ['src/test/setup.ts'], exclude: ['e2e/**', '**/node_modules/**'] },
  }
})
