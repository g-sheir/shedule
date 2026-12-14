import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isolatedPage } from './browser.mjs'

test('profile, timeline, photo backup, plan completion and offline recovery in React', async (t) => {
  const { page, origin } = await isolatedPage(t)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const click = (label) => page.getByRole('button', { name: label, exact: true }).first().click()
  const field = (name) => page.locator('.sheet [name=' + name + ']')
  const closed = () => page.locator('.sheet').waitFor({ state: 'hidden' })
  const save = async () => {
    await page.locator('.sheet .primary').last().click()
    await closed()
  }
  await page.goto(origin)
  await click('设置资料与迁移')
  await field('name').fill('小叶')
  await field('birth').fill('2021-04-06')
  await save()
  await page.getByText('小叶的成长日记').waitFor()
  await click('记一笔')
  await field('title').fill('坐稳')
  await field('tag').selectOption('第一次')
  await page.locator('#photos').setInputFiles('public/bud.svg')
  await page.locator('.uploadPic').waitFor()
  await save()
  await click('添加打卡')
  await field('title').fill('春游')
  await field('place').fill('海边')
  await field('body').fill('捡贝壳')
  await save()
  await click('添加计划')
  await field('title').fill('读书')
  await save()
  await page.locator('[data-check]').click()
  await page.getByText('100%').waitFor()
  await click('周末打卡')
  await page.getByText('捡贝壳').waitFor()
  await click('家庭设置与迁移')
  const download = page.waitForEvent('download')
  await click('下载记录与照片备份')
  const { readFile } = await import('node:fs/promises')
  const backup = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.equal(backup.items.length, 3)
  const entry = backup.items.find((x) => x.type === 'growth')
  assert.match(entry.photos[0], /^data:image\/jpeg;base64,/)
  backup.items.push({ ...entry, id: 'old', photos: [1] }, { ...entry, id: 'example', demo: true })
  backup.child.name = '旧资料'
  await page
    .locator('#backup')
    .setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    })
  await page.getByText(/将导入 1 条记录/).waitFor()
  await save()
  const data = await (await page.request.get(origin + '/api/diary')).json()
  assert.equal(data.child.name, '小叶')
  assert.equal(data.items.length, 4)
  assert.deepEqual(data.items.find((x) => x.id === 'old').photos, [1])
  await click('记一笔')
  await field('title').fill('网络失败')
  await page.route('**/api/entries/*', (r) => r.abort())
  await page.locator('.sheet .primary').click()
  await page
    .locator('.error')
    .getByText(/连接失败/)
    .waitFor()
  assert.equal(await field('title').inputValue(), '网络失败')
  assert.equal((await (await page.request.get(origin + '/api/diary')).json()).items.length, 4)
  await page.unroute('**/api/entries/*')
  await save()
  await page.getByText('网络失败').waitFor()
  assert.deepEqual(errors, [])
})
