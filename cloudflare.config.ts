import { bindings, defineConfig } from '@cloudflare/config/public'
export default defineConfig({
  worker: {
    name: 'bud-diary',
    entrypoint: '@tanstack/react-start/server-entry',
    compatibilityDate: '2026-11-01',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    previewUrls: false,
    env: { DB: bindings.d1(), BUCKET: bindings.r2() },
  },
})
