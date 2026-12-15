import worker from './index.js'
import type { localStorageBindings } from './storage.mjs'
type Local = ReturnType<typeof localStorageBindings>
let preview: Local | undefined
export async function handleApi({ request, context }: { request: Request; context: unknown }) {
  if (import.meta.env.MODE === 'worker') {
    const { env } = await import('cloudflare:workers')
    return worker.fetch(request, { DB: env.DB, BUCKET: env.BUCKET, ...aiConfig(env) })
  }
  const url = new URL(request.url)
  const origin = request.headers.get('origin')
  if (url.hostname !== '127.0.0.1' || (origin && origin !== url.origin))
    return new Response(null, { status: 403 })
  let local = (context as { local?: Local })?.local
  if (import.meta.env.DEV) {
    const { localStorageBindings } = await import('./storage.mjs')
    local = preview ??= localStorageBindings('.diary-data')
  }
  if (!local) return new Response(null, { status: 503 })
  return worker.fetch(request, { ...local, ...aiConfig(process.env) })
}

function aiConfig(env: Record<string, unknown>) {
  return {
    DEEPSEEK_API_KEY: env.DEEPSEEK_API_KEY,
    DEEPSEEK_MODEL: env.DEEPSEEK_MODEL,
    AI_DAILY_LIMIT: env.AI_DAILY_LIMIT,
  }
}
