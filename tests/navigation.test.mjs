import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isolatedPage, openMobileSection } from './browser.mjs'

test('sidebar keeps all sections accessible when collapsed or resized to a mobile drawer', async (t) => {
  const { page, origin } = await isolatedPage(t, {
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  await page.goto(origin + '/?page=bible')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const nav = page.getByRole('navigation', { name: '主导航' })
  const main = page.getByRole('main')
  await nav.waitFor()
  const items = await nav.getByRole('button').allTextContents()
  assert.equal(items.length, 8)
  const initial = await main.boundingBox()
  const bounds = await nav.boundingBox()
  assert.ok(bounds.x + bounds.width <= initial.x)
  const collapse = await button('收起功能栏').boundingBox()
  assert.ok(collapse.y + collapse.height <= bounds.y)
  assert.equal(await button('儿童圣经').getAttribute('aria-current'), 'page')
  await button('收起功能栏').click()
  const expand = await button('展开功能栏').boundingBox()
  assert.ok(expand.y + expand.height <= (await nav.boundingBox()).y)
  assert.ok((await main.boundingBox()).width > initial.width)
  await button('亲子折纸').click()
  await page.locator('.fold-projects').waitFor()
  await button('展开功能栏').click()
  assert.equal(await button('亲子折纸').getAttribute('aria-current'), 'page')
  await page.setViewportSize({ width: 568, height: 320 })
  await button('打开功能栏').tap()
  assert.deepEqual(await nav.getByRole('button').allTextContents(), items)
  await page.keyboard.press('Escape')
  await nav.waitFor({ state: 'hidden' })
  await openMobileSection(page, '儿童圣经')
  await page.locator('.bible-cards').waitFor()
  await button('打开功能栏').tap()
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await nav.waitFor()
  assert.equal(await nav.getByRole('button').count(), 8)
  await button('家庭首页').click()
  await page.locator('.welcome').waitFor()
})
