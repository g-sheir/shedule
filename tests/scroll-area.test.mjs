import { test } from 'node:test'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { isolatedPage } from './browser.mjs'

test('the sheet and year menu scroll independently with wheel, thumb and keyboard', async (t) => {
  const { page, origin } = await isolatedPage(t, { viewport: { width: 1100, height: 520 } })
  await page.goto(origin)
  await page.locator('.hero .primary').click()
  const sheet = page.locator('.sheet-viewport')
  const sheetBar = '.sheet-scroll > [data-slot=scroll-area-scrollbar]'
  const menuBar = '[role=listbox] ~ [data-slot=scroll-area-scrollbar]'
  const waitForBar = (selector) =>
    page.waitForFunction(
      (target) => Number(getComputedStyle(document.querySelector(target)).opacity) > 0.5,
      selector,
    )
  const thumb = page.locator(sheetBar).locator('[data-slot=scroll-area-thumb]')
  await thumb.waitFor()
  const rect = await thumb.boundingBox()
  assert.ok(rect.width <= 6 && rect.height > 0)
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2 + 60, { steps: 6 })
  await page.mouse.up()
  await waitForBar(sheetBar)
  if (process.env.DIARY_SCREENSHOTS) {
    await page.screenshot({ path: join(process.env.DIARY_SCREENSHOTS, 'sheet-scroll.png') })
  }
  await page.waitForFunction(() => document.querySelector('.sheet-viewport').scrollTop > 0)
  await sheet.focus()
  await page.keyboard.press('Home')
  await page.waitForFunction(() => document.querySelector('.sheet-viewport').scrollTop === 0)
  await page.getByRole('button', { name: /记录日期/ }).click()
  await page.getByRole('combobox', { name: '选择年份' }).click()
  const list = page.getByRole('listbox')
  await page.locator(menuBar).waitFor()
  const top = await sheet.evaluate((el) => el.scrollTop)
  await list.hover()
  const before = await list.evaluate((el) => el.scrollTop)
  assert.ok(before > 0)
  await page.mouse.wheel(0, -180)
  await page.waitForFunction(
    (initial) => document.querySelector('[role=listbox]').scrollTop < initial,
    before,
  )
  await waitForBar(menuBar)
  assert.equal(await sheet.evaluate((el) => el.scrollTop), top)
  if (process.env.DIARY_SCREENSHOTS) {
    await page.screenshot({ path: join(process.env.DIARY_SCREENSHOTS, 'menu-scroll.png') })
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '关闭日历' }).click()
  await page.getByRole('combobox', { name: '记录分类' }).click()
  await list.waitFor()
  await page.locator(menuBar).waitFor({ state: 'detached' })
  assert.equal(await page.locator(menuBar).count(), 0)
})

test('touch scrolling keeps the sheet header and actions in view', async (t) => {
  const { page, origin } = await isolatedPage(t, {
    viewport: { width: 375, height: 568 },
    hasTouch: true,
    isMobile: true,
  })
  await page.goto(origin)
  await page.locator('.hero .primary').tap()
  const viewport = page.locator('.sheet-viewport')
  await viewport.waitFor()
  const header = page.locator('.inner > .line')
  const actions = page.locator('.sheet .actions')
  const start = await header.boundingBox()
  const footer = await actions.boundingBox()
  const session = await page.context().newCDPSession(page)
  const swipe = (type, y) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 180, y }] : [] })
  await swipe('touchStart', 410)
  for (let y = 380; y >= 200; y -= 30) await swipe('touchMove', y)
  await swipe('touchEnd')
  await page.waitForFunction(() => document.querySelector('.sheet-viewport').scrollTop > 0)
  // Allow subpixel rounding when the sticky controls reach the edge of the sheet.
  assert.ok(Math.abs((await header.boundingBox()).y - start.y) < 1)
  assert.ok(Math.abs((await actions.boundingBox()).y - footer.y) < 1)
  assert.equal(await viewport.evaluate((el) => getComputedStyle(el).scrollbarWidth), 'none')
  const bar = page.locator('.sheet-scroll > [data-slot=scroll-area-scrollbar]')
  assert.equal(await bar.evaluate((el) => getComputedStyle(el).pointerEvents), 'none')
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('[data-slot=scroll-area-scrollbar]')).opacity === '0',
  )
})
