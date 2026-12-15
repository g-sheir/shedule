import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isolatedPage, openMobileSection } from './browser.mjs'
import { drawing } from '../server/ai/drawing.js'

const steps = [
  { say: '先画小山。', paths: ['M 80 70 Q 110 20 160 70'] },
  { say: '加一条弯线。', paths: ['M 160 70 C 180 140 60 140 80 70'] },
  { say: '点一双眼睛。', paths: ['M 100 75 L 100 77', 'M 140 75 L 140 77'] },
]

test('drawing accepts only an animal name and validated drawing instructions', async () => {
  let calls = 0
  const mock = async ({ prompt }) => {
    calls++
    assert.deepEqual(JSON.parse(prompt), { animal: '海豹' })
    return JSON.stringify({ steps })
  }
  assert.deepEqual(await drawing({ animal: '海豹', child: 'private' }, mock), {
    animal: '海豹',
    steps,
  })
  for (const animal of ['', 'a.jpg', '小熊<script>', {}, '字'.repeat(11)])
    await assert.rejects(drawing({ animal }, mock), { status: 400 })
  assert.equal(calls, 1)
  for (const paths of [
    ['<svg onload=bad>'],
    ['M0 0 L400 600'],
    ['M0 0 Q2 4'],
    ['M1 2 L3 20 M1 2 Z onload'],
    [],
  ]) {
    await assert.rejects(
      drawing({ animal: '海豹' }, async () =>
        JSON.stringify({ steps: [...steps, { say: '画眼睛', paths }] }),
      ),
      { status: 502 },
    )
  }
})

test('spoken drawing steps, touch and mouse strokes, downloads and model consent', async (t) => {
  process.env.DEEPSEEK_API_KEY = 'test-only'
  const requests = []
  const original = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (!String(url).startsWith('https://api.deepseek.com/')) return original(url, opts)
    requests.push(JSON.parse(JSON.parse(opts.body).messages[1].content))
    return Response.json({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ steps }) } }],
    })
  })
  const { page, origin } = await isolatedPage(t, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    window.replies = []
    window.SpeechRecognition = class {
      start() {
        window.mic = this
      }
      abort() {
        window.mic = null
        this.onend()
      }
    }
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text
      }
    }
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak(s) {
          window.replies.push(s.text)
          setTimeout(() => s.onend(), 5)
        },
        cancel() {},
      },
    })
  })
  await page.goto(origin)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const say = async (text) => {
    await page.waitForFunction(() => !!window.mic)
    await page.evaluate((text) => window.mic.onresult({ results: [[{ transcript: text }]] }), text)
  }
  await openMobileSection(page, '学画画')
  await click('小鸭子')
  await click('语音对话')
  await say('生成一个火烈鸟。')
  await page.getByRole('heading', { name: '火烈鸟' }).waitFor()
  await say('下一步')
  await page.locator('[aria-label="第2步"][aria-current=step]').waitFor()
  await say('再说一遍')
  await page.waitForFunction(() => window.replies.length === 3)
  assert.match(await page.evaluate(() => window.replies.at(-1)), /数字 2/)
  await say('上一步')
  await page.locator('[aria-label="第1步"][aria-current=step]').waitFor()
  await say('结束对话')
  await button('语音对话').waitFor()
  await click('语音对话')
  await page.evaluate(() => window.mic.onerror({ error: 'not-allowed' }))
  await page.getByText(/没有麦克风权限/).waitFor()
  await click('海蓝')
  const pad = page.locator('.draw-ink')
  await pad.tap()
  const { x, y } = await pad.boundingBox()
  await page.mouse.move(x + 100, y + 85)
  await page.mouse.down()
  await page.mouse.move(x + 150, y + 130, { steps: 7 })
  await page.mouse.up()
  const lines = pad.locator('path')
  assert.equal(await lines.count(), 2)
  await click('撤销')
  assert.equal(await lines.count(), 1)
  await click('小猫')
  assert.equal(await lines.count(), 0)
  await click('火烈鸟')
  assert.equal(await lines.count(), 1)
  await click('清空画板')
  assert.equal(await lines.count(), 0)
  await click('撤销')
  const download = page.waitForEvent('download')
  await click('保存作品')
  const file = await download
  assert.equal(file.suggestedFilename(), '火烈鸟我的画.png')
  const bytes = await readFile(await file.path())
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
  assert.equal(bytes.readUInt32BE(16), 1440)
  await page.getByLabel('想画什么').fill('我想画一只海豹')
  await click('发送')
  await button('确认生成').waitFor()
  assert.equal(requests.length, 0)
  await click('确认生成')
  await page.getByRole('heading', { name: '海豹' }).waitFor()
  assert.deepEqual(requests, [{ animal: '海豹' }])
  await click('语音对话')
  await openMobileSection(page, '绘本馆')
  await page.waitForFunction(() => !window.mic)
  assert.deepEqual(errors, [])
})
