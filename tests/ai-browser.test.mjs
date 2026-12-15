import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { choose, isolatedPage, openMobileSection } from './browser.mjs'

function silentWave() {
  const audio = Buffer.alloc(32044)
  audio.write('RIFF')
  audio.writeUInt32LE(audio.length - 8, 4)
  audio.write('WAVEfmt ', 8)
  audio.writeUInt32LE(16, 16)
  audio.writeUInt16LE(1, 20)
  audio.writeUInt16LE(1, 22)
  audio.writeUInt32LE(8000, 24)
  audio.writeUInt32LE(16000, 28)
  audio.writeUInt16LE(2, 32)
  audio.writeUInt16LE(16, 34)
  audio.write('data', 36)
  audio.writeUInt32LE(32000, 40)
  return audio
}

test('AI drafts require confirmation, persist after save and reuse page audio', async (t) => {
  process.env.DEEPSEEK_API_KEY = 'fake-local-test-key'
  process.env.AI_DAILY_LIMIT = '30'
  const prompts = []
  const narrations = []
  let firstStory = true
  const original = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (!String(url).startsWith('https://api.deepseek.com/')) return original(url, options)
    const payload = JSON.parse(options.body)
    if (url.endsWith('/tts')) {
      narrations.push(payload.text)
      return new Response(silentWave(), { headers: { 'content-type': 'audio/wav' } })
    }
    const content = payload.messages[1].content
    const input = Array.isArray(content) ? { kind: 'photo' } : JSON.parse(content)
    prompts.push(input)
    let data
    if (input.kind === 'polish') data = { text: '我们在林间慢慢散步。' }
    else if (input.kind === 'photo') data = { text: '一棵小树。' }
    else if (input.kind === 'plan')
      data = { title: '画树叶', text: '带上画纸，和家人一起画一片树叶。' }
    else if (input.kind === 'summary') data = { text: '这一周，我们一起散步。' }
    else if (input.copy) data = { scene: 8, pose: 2, prop: 0, companion: 0 }
    else if (firstStory) {
      firstStory = false
      return new Response('hidden provider details', { status: 429 })
    } else
      data = {
        title: '林间小路',
        question: '你看见了什么？',
        pages: Array.from({ length: 4 }, (_, i) => ({
          copy: '小兔走过第' + (i + 1) + '棵树。',
          scene: 1,
          pose: 0,
          companion: 0,
          prop: 0,
        })),
      }
    return Response.json({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(data) } }],
    })
  })
  const { page, origin } = await isolatedPage(t, { viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(8500)
  const loc = (s) => page.locator(s)
  const click = (label) => page.getByRole('button', { name: label, exact: true }).click()
  const closed = () => loc('.sheet').waitFor({ state: 'hidden' })
  const shot = async (name) => {
    if (process.env.DIARY_SCREENSHOTS)
      await page.screenshot({ path: join(process.env.DIARY_SCREENSHOTS, name + '.png') })
  }
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(origin)
  await loc('.hero .primary').click()
  await loc('[name=title]').fill('看小树')
  await loc('[name=body]').fill('林间散步')
  await click('AI 写作助手')
  assert.equal(prompts.length, 0)
  await click('发送正文并润色')
  await page.getByText('我们在林间慢慢散步。', { exact: true }).waitFor()
  assert.equal(await loc('[name=body]').inputValue(), '林间散步')
  await click('替换正文')
  await loc('#photos').setInputFiles('public/bud.svg')
  await loc('.uploadPic').waitFor()
  await click('AI 写作助手')
  await click('用第1张照片配文')
  await click('发送照片并配文')
  await click('追加到正文')
  assert.equal(await loc('[name=body]').inputValue(), '我们在林间慢慢散步。\n一棵小树。')
  await click('保存记录')
  await closed()
  await openMobileSection(page, '成长记录', 'click')
  await click('AI 成长小结')
  await click('生成周报')
  await page.getByText('这一周，我们一起散步。').waitFor()
  await shot('ai-summary')
  assert.deepEqual(Object.keys(prompts.at(-1).records[0]).sort(), ['body', 'title'])
  await click('关闭')
  await openMobileSection(page, '家庭计划', 'click')
  await click('新建计划')
  await click('AI 计划建议')
  await page.getByLabel('活动想法').fill('画画')
  await click('生成活动建议')
  await click('填入计划')
  assert.equal(await loc('[name=title]').inputValue(), '画树叶')
  await click('取消')
  await openMobileSection(page, '绘本馆', 'click')
  await loc('[data-story=create]').click()
  await click('AI 写故事')
  await choose(page, '从记录取材', '看小树')
  const prompt = await loc('[name=prompt]').inputValue()
  assert.match(prompt, /林间/)
  await shot('ai-creator')
  await click('生成并阅读')
  await page.getByText(/DeepSeek 当前请求较多/).waitFor()
  assert.equal(await loc('[name=prompt]').inputValue(), prompt)
  await click('生成并阅读')
  await loc('[data-story=narrate]').waitFor()
  await shot('ai-read')
  await click('朗读')
  assert.equal(narrations.length, 0)
  await click('确认朗读')
  await click('停止')
  await click('重播')
  await click('下一页')
  assert.deepEqual(narrations, ['小兔走过第1棵树。'])
  await click('AI 重新配景')
  await click('确认配景')
  await page.getByText('小兔走过第2棵树。').waitFor()
  await loc('[data-story=narrate]').waitFor()
  const backup = await (await page.request.get(origin + '/api/diary')).json()
  assert.equal(backup.books[0].story.pages[1].scene, 8)
  assert.equal(backup.books[0].story.pages[0].scene, 1)
  assert.deepEqual(errors, [])
})
