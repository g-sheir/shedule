import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(async ({ mode }) => ({
  optimizeDeps: { exclude: ['cloudflare:workers'] },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: false,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.diary-data/**',
        '**/.diary-dev/**',
        '**/.dev.vars*',
        '**/*.sqlite*',
        '**/小芽时光-*.json',
      ],
    },
  },
  plugins: [
    mode === 'worker' &&
      (await import('@cloudflare/vite-plugin')).cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    tanstackStart(),
    react(),
  ],
}))
