import { test } from 'node:test'
import assert from 'node:assert/strict'
import { suggest } from '../server/ai/journal.js'
import { Problem } from '../server/validation.js'

const polish = { kind: 'polish', body: ' 今天，一起读了两次，故事。 ' }
const plan = { kind: 'plan', body: '在家读故事' }
const record = { title: '学会拍手', body: '' }
const summary = { kind: 'summary', period: 'week', records: [record] }

test('journal tasks send only selected text, never photo URLs, IDs or unrelated records', async () => {
  const sensitive = {
    id: 'secret',
    photos: ['secret'],
    child: { name: 'secret' },
    rev: 'secret',
    date: 'secret',
  }
  const output = { text: ' 今天一起读了两次故事。 ' }
  for (const [spec, expected] of [
    [
      { ...polish, ...sensitive, records: [record] },
      { kind: 'polish', body: polish.body.trim() },
    ],
    ...['week', 'month'].map((period) => [
      { ...summary, period, ...sensitive, records: [{ ...record, ...sensitive }], body: 'secret' },
      { ...summary, period },
    ]),
  ]) {
    const result = await suggest(spec, async ({ system, prompt }) => {
      assert.deepEqual(JSON.parse(prompt), expected)
      assert.doesNotMatch(system + prompt, /secret/)
      assert.match(system, spec.kind === 'polish' ? /保留.*事实/ : /禁止健康/)
      return JSON.stringify(output)
    })
    assert.deepEqual(result, { text: output.text.trim() })
  }
})

test('family plans contain exactly one title and one activity', async () => {
  const activity = { title: '家庭故事会', text: '准备一本绘本，和孩子轮流念十分钟。' }
  const result = await suggest({ ...plan, items: ['private'] }, async ({ prompt }) => {
    assert.deepEqual(JSON.parse(prompt), plan)
    return JSON.stringify(activity)
  })
  assert.deepEqual(result, activity)
})

test('bad requests never reach the provider', async () => {
  let calls = 0
  for (const spec of [
    null,
    {},
    { kind: 'unknown' },
    { ...polish, body: 3 },
    { ...polish, body: '  ' },
    { ...polish, body: '字'.repeat(4001) },
    { ...plan, body: '字'.repeat(501) },
    { ...summary, period: 'year' },
    { ...summary, records: [] },
    { ...summary, records: Array(21).fill(record) },
    { ...summary, records: [{ ...record, title: '字'.repeat(61) }] },
    { ...summary, records: [{ ...record, body: '字'.repeat(301) }] },
    { ...summary, records: [{ ...record, body: { value: 'text' } }] },
  ]) {
    await assert.rejects(
      suggest(spec, async () => {
        calls++
      }),
      { status: 400 },
    )
  }
  assert.equal(calls, 0)
})

test('AI output must match the requested task and provider failures stay distinct', async () => {
  for (const [spec, raw] of [
    [polish, 'private raw text'],
    [polish, { text: 'private' }],
    [polish, 'null'],
    [polish, '{"text":" "}'],
    [polish, JSON.stringify({ text: 'private', extra: 'private' })],
    [polish, JSON.stringify({ text: '字'.repeat(4001) })],
    [summary, JSON.stringify({ text: '字'.repeat(1201) })],
    [plan, '{"text":"private"}'],
    [plan, JSON.stringify({ title: '字'.repeat(61), text: 'private' })],
    [plan, JSON.stringify({ title: 'private', text: '字'.repeat(801) })],
  ]) {
    await assert.rejects(
      suggest(spec, async () => raw),
      (err) => err instanceof Problem && err.status === 502 && !err.message.includes('private'),
    )
  }
  const unavailable = new Problem(503, '暂时无法连接。')
  await assert.rejects(
    suggest(polish, async () => {
      throw unavailable
    }),
    (err) => err === unavailable,
  )
})
