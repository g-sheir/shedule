import { gatewayCookies } from './session.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { localStorageBindings } from '../server/storage.mjs'
import worker from '../server/index.js'

const spec = { mode: 'ai', hero: 0, age: 'middle', prompt: '小兔和星星', message: '亲子寄语' }
const book = {
  title: '看星星',
  question: '想去哪里？',
  pages: Array.from({ length: 4 }, (_, i) => ({
    scene: i,
    pose: 1,
    prop: 0,
    companion: 0,
    copy: '第' + (i + 1) + '页',
  })),
}
const response = (value) =>
  Response.json({
    choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(value) } }],
  })

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'bud-test-ai-'))
  const local = localStorageBindings(dir)
  const env = { ...local, local: false, DEEPSEEK_API_KEY: 'test-only', AI_DAILY_LIMIT: '12' }
  t.after(async () => {
    local.close()
    await rm(dir, { recursive: true, force: true })
  })
  const cookie = gatewayCookies(env)
  const call = async (
    path,
    data,
    user = 'a',
    method = data ? (path.startsWith('ai/') ? 'POST' : 'PUT') : 'GET',
  ) =>
    worker.fetch(
      new Request('https://example.org/api/' + path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Bud-Request': '1',
          Origin: 'https://example.org',
          'oai-authenticated-user-id': user,
          cookie: await cookie(user),
        },
        body: JSON.stringify(data),
      }),
      env,
    )
  return { call, env }
}

test('DeepSeek story, re-scene and narration use only approved data from the current book revision', async (t) => {
  const { call } = await setup(t)
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-only')
    assert.equal(options.redirect, 'error')
    const body = JSON.parse(options.body)
    requests.push(body)
    if (url.endsWith('/tts'))
      return new Response('RIFF1234WAVE' + '0'.repeat(60), {
        headers: { 'Content-Type': 'audio/wav' },
      })
    assert.equal(url, 'https://api.deepseek.com/chat/completions')
    assert.equal(body.model, 'deepseek-flash')
    assert.deepEqual(body.response_format, { type: 'json_object' })
    return response(requests.length === 1 ? book : { scene: 7, pose: 2, companion: 0, prop: 0 })
  })
  await call('profile', { name: '秘密昵称', birth: '2020-01-01' })
  const overview = await (await call('overview')).json()
  assert.equal(overview.ai.text, true)
  assert.ok(!JSON.stringify(overview).includes('test-only'))
  const res = await call('books/foo', { generate: spec })
  assert.equal(res.status, 201)
  const created = await res.json()
  assert.equal(created.story.pages.length, 5)
  assert.equal(created.story.pages[4].copy, spec.message)
  assert.doesNotMatch(JSON.stringify(requests[0]), /秘密昵称|2020-01-01|亲子寄语/)
  assert.equal((await call('books/foo', { generate: spec })).status, 409)
  const update = { rev: created.rev, illustrate: { index: 2 } }
  assert.equal((await call('books/foo', update, 'b')).status, 404)
  const updated = await (await call('books/foo', update)).json()
  assert.equal(updated.story.pages[2].scene, 7)
  assert.equal(updated.story.pages[2].copy, '第3页')
  assert.equal((await call('books/foo', update)).status, 409)
  const play = { id: 'foo', rev: updated.rev, index: 2 }
  assert.equal((await call('ai/speech', play, 'b')).status, 404)
  assert.equal((await call('ai/speech', { ...play, rev: created.rev })).status, 409)
  const audio = await call('ai/speech', play)
  assert.equal(audio.headers.get('content-type'), 'audio/wav')
  assert.match(audio.headers.get('cache-control'), /no-store/)
  assert.equal(requests.length, 3)
  assert.equal(requests[2].text, '第3页')
  assert.equal((await call('ai/suggest', { kind: 'polish', body: '你好' }, '')).status, 401)
})

test('missing configuration, provider errors, malformed output and daily limits preserve drafts', async (t) => {
  const { call, env } = await setup(t)
  env.DEEPSEEK_API_KEY = ''
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('private', { status: 402 }),
  )
  assert.equal((await call('books/foo', { generate: spec })).status, 503)
  assert.equal((await (await call('overview')).json()).ai.text, false)
  assert.equal(mock.mock.callCount(), 0)
  env.DEEPSEEK_API_KEY = 'test-only'
  env.AI_DAILY_LIMIT = '2'
  const failed = await call('books/foo', { generate: spec })
  assert.equal(failed.status, 503)
  assert.doesNotMatch(await failed.text(), /private|test-only/)
  mock.mock.mockImplementation(async () => response({ bad: true }))
  assert.equal((await call('books/foo', { generate: spec })).status, 502)
  assert.equal((await call('books/foo', { generate: spec })).status, 429)
  assert.equal((await call('books/foo')).status, 404)
  assert.equal(mock.mock.callCount(), 2)
  mock.mock.mockImplementation(async () => response({ text: '一只风筝' }))
  assert.equal(
    (await call('ai/suggest', { kind: 'photo', image: 'https://example.org/picture' }, 'b')).status,
    400,
  )
  const image =
    'data:image/jpeg;base64,' +
    Buffer.from('ffd8ff' + '00'.repeat(20) + 'ffd9', 'hex').toString('base64')
  assert.equal((await call('ai/suggest', { kind: 'photo', image }, 'b')).status, 200)
  assert.equal(mock.mock.callCount(), 3)
  assert.equal(
    JSON.parse(mock.mock.calls[2].arguments[1].body).messages[1].content[1].image_url.url,
    image,
  )
  const local = await call('books/local', {
    generate: { mode: 'compose', hero: 1, age: 'little', theme: 'sleep' },
  })
  assert.equal(local.status, 201)
})
