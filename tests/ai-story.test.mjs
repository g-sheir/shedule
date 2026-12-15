import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateAiBook } from '../server/ai/story.js'
import { cleanStory } from '../server/stories.js'
import { Problem } from '../server/validation.js'

const spec = { mode: 'ai', hero: 0, age: 'middle', prompt: '带一把伞去看海' }
const result = {
  title: '一起撑伞',
  question: '你想和谁一起看海？',
  pages: [
    { copy: '小兔带上了小红伞。', scene: 0, pose: 0, companion: 0, prop: 6 },
    { copy: '小桥上，小熊在等她。', scene: 2, pose: 1, companion: 2, prop: 6 },
    { copy: '哗啦啦，两人躲进小红伞。', scene: 4, pose: 2, companion: 4, prop: 6 },
    { copy: '伞下一起听，原来是海浪在唱歌。', scene: 5, pose: 3, companion: 3, prop: 6 },
  ],
}
const mock = async () => JSON.stringify(result)

test('AI stories use the selected animal and age without sending unrelated household data', async () => {
  for (const [hero, age, reader] of [
    [0, 'little', '2–3 岁'],
    [1, 'middle', '4–6 岁'],
    [2, 'older', '7 岁以上'],
    [3, 'middle', '4–6 岁'],
  ]) {
    const message = '亲爱的宝贝，祝你生日快乐。'
    const book = await generateAiBook(
      {
        ...spec,
        hero,
        age,
        name: ' 果果 ',
        message,
        child: { birth: '2020-01-01' },
        items: ['家庭日志'],
      },
      async ({ system, prompt }) => {
        assert.ok(system.includes(reader))
        const names = ['小兔', '小熊', '小狐狸', '小鸭子']
        assert.deepEqual(JSON.parse(prompt), {
          hero: names[hero],
          friend: names[(hero + 1) % names.length],
          name: '果果',
          idea: spec.prompt,
        })
        assert.doesNotMatch(system + prompt, /2020-01-01|家庭日志|生日快乐/)
        return mock()
      },
    )
    assert.equal(book.title, result.title)
    assert.equal(book.author, 'AI 创作')
    assert.equal(book.story.hero, hero)
    assert.notEqual(book.story.friend, hero)
    assert.equal(book.story.question, result.question)
    assert.deepEqual(book.story.pages.slice(0, -1), result.pages)
    assert.equal(book.story.pages.at(-1).copy, message)
    assert.deepEqual(book.story, cleanStory(book.story))
  }
})

test('invalid AI story input fails locally before any provider request', async () => {
  let calls = 0
  const complete = async () => {
    calls++
    return mock()
  }
  for (const patch of [
    { mode: 'custom' },
    { hero: -1 },
    { hero: 4 },
    { hero: '1' },
    { hero: 0.5 },
    { age: 'toString' },
    { age: ['little'] },
    { prompt: '' },
    { prompt: '  ' },
    { prompt: '字'.repeat(501) },
    { prompt: { text: 'x' } },
    { name: '名'.repeat(13) },
    { message: '心'.repeat(81) },
  ]) {
    await assert.rejects(generateAiBook({ ...spec, ...patch }, complete), { status: 400 })
  }
  assert.equal(calls, 0)
})

test('malformed, out-of-range and extra model fields fail with a redacted response', async () => {
  const invalid = [
    'invalid private payload',
    undefined,
    result,
    '{}',
    'null',
    ' '.repeat(32768) + JSON.stringify(result),
    ...[
      { title: '  ' },
      { title: '字'.repeat(81) },
      { question: null },
      { question: '问'.repeat(121) },
      { hero: 2 },
      { pages: result.pages.slice(1) },
      { pages: Array(9).fill(result.pages[0]) },
      ...[
        { copy: '  ' },
        { copy: '字'.repeat(301) },
        { scene: 16 },
        { pose: '2' },
        { pose: -1 },
        { prop: 10 },
        { companion: 5 },
        { companion: 0.5 },
        { image: 'https://example.org/private' },
      ].map((patch) => ({
        pages: [{ ...result.pages[0], ...patch }, ...result.pages.slice(1)],
      })),
    ].map((patch) => JSON.stringify({ ...result, ...patch })),
  ]
  for (const raw of invalid) {
    await assert.rejects(
      generateAiBook(spec, async () => raw),
      (err) => err instanceof Problem && err.status === 502 && !err.message.includes('private'),
    )
  }
})

test('provider status survives and no empty closing page is added', async () => {
  const busy = new Problem(429, '请稍后重试。')
  await assert.rejects(
    generateAiBook(spec, async () => {
      throw busy
    }),
    (err) => err === busy,
  )
  const book = await generateAiBook(spec, mock)
  assert.deepEqual(book.story.pages, result.pages)
})
