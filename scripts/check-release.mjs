import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const entry = pathToFileURL(join(process.argv[2], 'server/local.mjs'))
const { developmentServer } = await import(entry)
const dir = mkdtempSync(join(tmpdir(), 'bud-release-'))
let server
try {
  server = developmentServer(dir)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const get = (path) => fetch(origin + path, { signal: AbortSignal.timeout(5000) })
  assert.equal((await get('/')).status, 200)
  assert.equal((await (await get('/healthz')).json()).status, 'ok')
  assert.equal((await (await get('/api/auth/session')).json()).first, true)
  assert.equal((await get('/api/overview')).status, 401)
  console.log('独立构建检查通过')
} finally {
  if (server?.listening) await new Promise((resolve) => server.close(resolve))
  rmSync(dir, { recursive: true, force: true })
}
