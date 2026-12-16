import { createServer } from 'node:http'
import { readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { getRequestListener } from '@hono/node-server'
import start from '../dist/server/server.js'
import { localStorageBindings } from './storage.mjs'

const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}
// A running server keeps its original SSR manifest. Serve that same build's
// hashed chunks even when a test or another build replaces dist/client.
const assets = new Map()
for (const file of readdirSync('dist/client/assets')) {
  if (!/^[a-zA-Z0-9._-]+\.(js|css)$/.test(file)) continue
  assets.set('/assets/' + file, readFileSync('dist/client/assets/' + file))
}

export function developmentServer(directory) {
  const local = localStorageBindings(directory)
  const serve = getRequestListener(async (request) => {
    const url = new URL(request.url)
    if (request.method === 'GET' && url.pathname === '/healthz') {
      const headers = { 'Cache-Control': 'no-store' }
      try {
        const row = local.DB.prepare('SELECT 1 AS ok FROM schema_migrations LIMIT 1').bind().first()
        if (row?.ok) return Response.json({ status: 'ok' }, { headers })
      } catch {
        // The health response must not contain database or filesystem details.
      }
      return Response.json({ status: 'unavailable' }, { status: 503, headers })
    }
    const type = types[extname(url.pathname)]
    if (type && /^\/(assets\/)?[a-zA-Z0-9._-]+$/.test(url.pathname)) {
      try {
        const bytes = assets.get(url.pathname) ?? (await readFile('dist/client' + url.pathname))
        return new Response(bytes, {
          headers: {
            'Content-Type': type,
            'Cache-Control': url.pathname.startsWith('/assets/')
              ? 'public, max-age=31536000, immutable'
              : 'no-cache',
          },
        })
      } catch {
        return new Response(null, { status: 404 })
      }
    }
    return start.fetch(request, { context: { local } })
  })
  const server = createServer((req, res) => {
    const host = '127.0.0.1:' + server.address().port
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== 'http://' + host) ||
      !req.url.startsWith('/') ||
      req.url.startsWith('//')
    ) {
      res.writeHead(403).end()
      return
    }
    serve(req, res)
  })
  server.on('close', local.close)
  return server
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT || 3000)
  const server = developmentServer(resolve(process.env.BUD_DATA_DIR || '.diary-data'))
  server.listen(port, '127.0.0.1', () => {
    console.log(new Date().toISOString(), '小芽时光 http://127.0.0.1:' + server.address().port)
  })
  const shutdown = () => {
    console.log(new Date().toISOString(), '小芽时光正在停止')
    server.close()
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}
