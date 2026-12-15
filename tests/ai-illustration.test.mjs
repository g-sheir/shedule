import { test } from 'node:test'
import assert from 'node:assert/strict'
import { illustratePage } from '../server/ai/illustration.js'

const art = { scene: 5, pose: 1, companion: 4, prop: 2 }
const sample = {
  id: 'storybook',
  rev: 'revision-1',
  title: '保密书名',
  author: '保密作者',
  note: '保密笔记',
  story: {
    hero: 0,
    friend: 2,
    question: '保密问题',
    pages: [
      { scene: 0, pose: 2, companion: 0, prop: 1, copy: '保密上一页' },
      { scene: 1, pose: 0, companion: 0, prop: 0, copy: '小兔和小狐狸在海边放纸船。' },
    ],
  },
}
const spec = { index: 1, rev: sample.rev }
const generate = async () => JSON.stringify(art)

function setup() {
  const books = new Map([['a', structuredClone(sample)]])
  const env = (owner) => ({
    store: {
      getBook: async (id) => (books.get(owner)?.id === id ? books.get(owner) : undefined),
      async saveBook(id, fields, previous) {
        if (books.get(owner)?.rev !== previous) return
        const next = { id, ...fields }
        books.set(owner, next)
        return next
      },
    },
  })
  return {
    books,
    illustrate: (complete, args = spec, owner = 'a') =>
      illustratePage(env(owner), owner, sample.id, args, complete),
  }
}

test('AI storyboard shares only selected text and characters and updates one page', async () => {
  const { books, illustrate } = setup()
  const result = await illustrate(
    async ({ system, prompt }) => {
      assert.doesNotMatch(system + prompt, /保密/)
      assert.deepEqual(JSON.parse(prompt), {
        hero: '小兔',
        friend: '小狐狸',
        copy: sample.story.pages[1].copy,
      })
      return generate()
    },
    { ...spec, copy: '保密客户端输入', hero: 1, owner: 'b' },
  )
  const expected = structuredClone(sample)
  Object.assign(expected.story.pages[1], art)
  assert.notEqual(result.rev, sample.rev)
  assert.deepEqual(result, { ...expected, rev: result.rev })
  assert.deepEqual(books.get('a'), result)
})

test('AI storyboard checks access, revision and page before model invocation', async () => {
  const { books, illustrate } = setup()
  const never = () => assert.fail('invalid requests must not reach the provider')
  await assert.rejects(illustrate(never, spec, ''), { status: 401 })
  await assert.rejects(illustrate(never, spec, 'b'), { status: 404 })
  await assert.rejects(illustrate(never, { ...spec, rev: 'stale' }), { status: 409 })
  for (const invalid of [
    null,
    {},
    { index: 1 },
    ...[-1, 0.5, 2, '1'].map((index) => ({ ...spec, index })),
  ]) {
    await assert.rejects(illustrate(never, invalid), { status: 400 })
  }
  books.get('a').story = null
  await assert.rejects(illustrate(never), { status: 400 })
})

test('AI storyboard rejects invalid or extra model fields without modifying the book', async () => {
  const { books, illustrate } = setup()
  for (const raw of [
    'invalid-json',
    'null',
    '{}',
    ...[
      { scene: 16 },
      { pose: 4 },
      { companion: 5 },
      { prop: 10 },
      { prop: -1 },
      { prop: 1.5 },
      { pose: '1' },
      { copy: 'injected text' },
      { scene: undefined },
    ].map((invalid) => JSON.stringify({ ...art, ...invalid })),
  ]) {
    await assert.rejects(
      illustrate(async () => raw),
      { status: 502, message: 'AI 返回的分镜无效，请重试。' },
    )
  }
  assert.deepEqual(books.get('a'), sample)
})

test('a concurrent update wins while AI storyboard is pending', async () => {
  const { books, illustrate } = setup()
  const edited = { ...sample, rev: 'revision-2', title: '新书名' }
  await assert.rejects(
    illustrate(async () => {
      books.set('a', edited)
      return generate()
    }),
    { status: 409 },
  )
  assert.deepEqual(books.get('a'), edited)
})
