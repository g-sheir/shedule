import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isolatedPage, openMobileSection } from './browser.mjs'
import { projects, paperAt } from '../src/features/origami/projects.ts'
import { split, turn } from '../src/features/origami/fold.ts'

function area(layers) {
  return layers.reduce((total, { points }) => {
    const double = points.reduce((sum, [x, y], i) => {
      const [a, b] = points[(i + 1) % points.length]
      return sum + x * b - y * a
    }, 0)
    return total + Math.abs(double) / 2
  }, 0)
}
function contains(layers, [x, y]) {
  return layers.some(({ points }) => points.some(([a, b]) => Math.hypot(x - a, y - b) < 1e-6))
}

test('each origami fold starts at a real corner, reaches the target and conserves paper', () => {
  for (const project of projects) {
    const original = area(paperAt(project, 0))
    for (const [index, step] of project.steps.entries()) {
      const start = paperAt(project, index)
      assert.ok(Math.abs(area(start) - original) < 1e-6, step.title)
      if (!step.fold) continue
      const { from, to, behind, reopen } = step.fold
      const plane = split(start, step.fold)
      assert.ok(contains(plane.moving, from), step.title)
      assert.ok(plane.edge.every((p) => Math.abs(plane.distance(p)) < 1e-6))
      for (const p of [0, 0.25, 0.5, 0.75, 1]) {
        const frame = turn(plane, p, behind)
        assert.ok(
          plane.edge.every((point) => contains(frame, point)),
          step.title,
        )
        assert.ok(frame.every((layer) => layer.points.flat().every(Number.isFinite)))
      }
      const folded = turn(plane, 1, behind)
      const flap = behind ? folded.slice(0, plane.moving.length) : folded.slice(plane.still.length)
      assert.ok(contains(flap, to), step.title)
      assert.ok(Math.abs(area(folded) - original) < 1e-6)
      assert.deepEqual(paperAt(project, index + 1), reopen ? start : folded)
    }
  }
})

test('origami check-ins survive retry and reload, and share one editable growth record', async (t) => {
  const { page, origin } = await isolatedPage(t, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  const loc = (selector) => page.locator(selector)
  const history = loc('.fold-record')
  const items = async () => (await (await page.request.get(origin + '/api/diary')).json()).items
  await page.goto(origin)
  await openMobileSection(page, '亲子折纸')
  await tap('演示折法')
  await page.getByText('折好后', { exact: true }).waitFor()
  await tap('回到折前')
  await tap('下一步')
  await loc('.fold-projects button').nth(1).tap()
  await loc('.fold-projects button').first().tap()
  await page.getByText('折下左耳朵').waitFor()
  for (let i = 0; i < 3; i++) await tap('下一步')
  await tap('完成打卡')
  await page.getByRole('button', { name: /打卡日期/ }).tap()
  await page.getByRole('grid').waitFor()
  await tap('今天')
  await loc('.sheet textarea').fill('耳朵是我自己折的！')
  await loc('#photos').setInputFiles('public/bud.svg')
  await loc('.uploadPic').waitFor()
  await page.route('**/api/entries/*', (r) => r.abort(), { times: 1 })
  await tap('保存打卡')
  await loc('.error')
    .getByText(/连接失败/)
    .waitFor()
  assert.equal((await items()).length, 0)
  assert.equal(await loc('.sheet textarea').inputValue(), '耳朵是我自己折的！')
  await tap('保存打卡')
  await history.waitFor()
  const [entry] = await items()
  assert.equal(entry.type, 'growth')
  assert.equal(entry.tag, '小小作品')
  assert.equal(entry.title, '亲子折纸 · 垂耳小狗')
  assert.equal(entry.photos.length, 1)
  assert.equal((await page.request.get(origin + entry.photos[0])).status(), 200)
  await tap('再折一次')
  await page.getByText('角碰角，折出三角形').waitFor()
  await page.reload()
  await history.getByText(/耳朵是我自己折的/).waitFor()
  await openMobileSection(page, '成长记录')
  await loc('[data-open="' + entry.id + '"]').tap()
  await tap('编辑')
  await loc('.sheet [name=title]').fill('合作完成的小黄狗')
  await tap('保存记录')
  await loc('.sheet').waitFor({ state: 'hidden' })
  await openMobileSection(page, '亲子折纸')
  await history.getByText('合作完成的小黄狗').waitFor()
  assert.equal((await items()).length, 1)
  await history.tap()
  await tap('删除')
  await tap('确认删除')
  await history.waitFor({ state: 'hidden' })
  assert.equal((await items()).length, 0)
  assert.deepEqual(errors, [])
})
