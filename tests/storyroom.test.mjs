import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isolatedPage } from './browser.mjs'

test(
  'interactive story from the library, five chapters and local bookmark',
  { timeout: 90000 },
  async (t) => {
    const { page, origin } = await isolatedPage(t, {
      viewport: { width: 1180, height: 780 },
      hasTouch: true,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 250))
    })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const open = () => page.locator('.star-entry').click()
    const shot = async (name) => {
      if (!process.env.DIARY_SCREENSHOTS) return
      await page.waitForTimeout(1600)
      await page.screenshot({ path: process.env.DIARY_SCREENSHOTS + '/' + name + '.png' })
    }
    await page.goto(origin + '/?page=library')
    await page.locator('.star-entry').waitFor()
    assert.equal(
      await page.evaluate(() =>
        performance.getEntriesByType('resource').some((e) => e.name.includes('/theatre-')),
      ),
      false,
    )
    await shot('library')
    await open()
    await button('打开绘本').waitFor()
    await page.locator('.story-stage canvas,.story-paper').first().waitFor()
    await shot('shelf')
    const check3D =
      !!process.env.DIARY_SCREENSHOTS && (await page.locator('.story-stage canvas').isVisible())
    if (check3D) await page.locator('.story-stage canvas').click()
    else await button('打开绘本').click()
    await page.getByText('草丛里的光').waitFor()
    await shot('opened')
    if (check3D) {
      const { width, height } = await page.locator('.story-stage canvas').boundingBox()
      await page
        .locator('.story-stage canvas')
        .click({ position: { x: width / 2 - height * 0.15, y: height * 0.5 } })
    } else await page.locator('.story-hint').click()
    await page.getByText('小兔蹦起来，星星也亮了！').waitFor()
    await button('下一页').click()
    await page.getByText('萤火虫的小路').waitFor()
    await shot('trail')
    await page.locator('.story-hint').click()
    await page.getByText('看，萤火虫在给我们带路！').waitFor()
    await page.keyboard.press('ArrowRight')
    await page.getByText('倒过来的天空').waitFor()
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('lake')
    await page.locator('.story-hint').tap()
    await page.getByText('叮咚，原来水里的是倒影！').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('.star-room').waitFor({ state: 'hidden' })
    await page.reload()
    await open()
    await shot('shelf-mobile')
    await button('继续阅读').tap()
    await page.getByText('倒过来的天空').waitFor()
    await button('下一页').tap()
    await page.getByText('云朵做的台阶').waitFor()
    await shot('cloud')
    await page.locator('.story-hint').tap()
    await page.getByText('一、二、三，够到天空啦！').waitFor()
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [844, 390],
      [768, 1024],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height })
      const bounds = await button('下一页').boundingBox()
      assert.ok(
        bounds && bounds.y + bounds.height <= height && bounds.x + bounds.width <= width,
        'controls at ' + width,
      )
      assert.ok(
        (await page.locator('.story-stage').boundingBox()).height > 125,
        'stage at ' + width,
      )
      if (width === 568) await shot('landscape')
    }
    await button('下一页').click()
    await page.getByText('窗前的晚安').waitFor()
    await shot('cabin')
    await page.locator('.story-hint').click()
    await page.getByText('晚安，小兔 · 再点亮灯').waitFor()
    await shot('night')
    await page.locator('.story-hint').click()
    await page.getByText('关掉小灯，说声晚安', { exact: true }).waitFor()
    if (await button('切换平面模式').isVisible()) await button('切换平面模式').click()
    await page.locator('.story-paper').waitFor()
    await shot('flat')
    await button('读完了').click()
    await button('再读一次').click()
    assert.ok(await button('上一页').isDisabled())
    await button('书架').click()
    await button('绘本馆').click()
    await page.locator('.star-room').waitFor({ state: 'hidden' })
    assert.deepEqual(errors, [])
  },
)

test('no WebGL, phrase playback, cancellation, unavailable voice and touch navigation', async (t) => {
  const { page, origin } = await isolatedPage(t, {
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (type === 'webgl2') return null
      return get.call(this, type, ...rest)
    }
    window.samples = []
    window.stopped = 0
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak(phrase) {
          window.samples.push(phrase)
        },
        cancel() {
          window.stopped++
        },
      },
    })
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto(origin + '/?page=library')
  await page.locator('.star-entry').click()
  await button('翻开封面').click()
  assert.ok(await button('平面版').isDisabled())
  assert.equal(await page.locator('.story-stage canvas').count(), 0)
  await button('读给我听').click()
  assert.equal(await page.locator('.is-speaking').innerText(), '小兔在松树下')
  await page.evaluate(() => window.samples[0].onend())
  await page.locator('.is-speaking').filter({ hasText: '捡到一颗星星。' }).waitFor()
  await button('停止朗读').click()
  await page.evaluate(() => window.samples[1].onend())
  assert.equal(await page.locator('.is-speaking').count(), 0)
  await button('点读：我送你回家！”').tap()
  assert.equal(await page.evaluate(() => window.samples.at(-1).text), '我送你回家！”')
  const stage = page.locator('.story-stage')
  await stage.dispatchEvent('pointerdown', { clientX: 280, clientY: 165, pointerType: 'touch' })
  await stage.dispatchEvent('pointerup', { clientX: 64, clientY: 165, pointerType: 'touch' })
  await page.getByText('萤火虫的小路').waitFor()
  assert.equal(await page.evaluate(() => window.stopped), 2)
  await button('读给我听').click()
  await page.evaluate(() => window.samples.at(-1).onerror())
  await page.getByText(/当前设备无法朗读/).waitFor()
  await button('上一页').click()
  await page.getByText('草丛里的光').waitFor()
  assert.deepEqual(errors, [])
})

test('each chapter has a distinct illustration in the reduced-motion reader', async (t) => {
  const { page, origin } = await isolatedPage(t, {
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  })
  await page.goto(origin + '/?page=library')
  await page.locator('.star-entry').click()
  const toggle = page.getByRole('button', { name: '切换平面模式' })
  await page.getByRole('button', { name: '打开绘本' }).waitFor()
  if (await toggle.isEnabled({ timeout: 900 }).catch(() => false)) await toggle.click()
  await page.getByRole('button', { name: '打开绘本' }).click()
  const images = new Set()
  for (const scene of ['meadow', 'trail', 'pond', 'sky', 'bedtime']) {
    const figure = page.locator('[data-scene="' + scene + '"] .story-paper')
    const img = figure.locator('img')
    await img.waitFor()
    await img.evaluate((image) => image.decode())
    images.add(await img.getAttribute('src'))
    assert.ok((await img.getAttribute('alt')).length > 4)
    await figure.click()
    if (scene === 'bedtime') await figure.locator('img.lights-out').waitFor()
    else await page.keyboard.press('ArrowRight')
  }
  assert.equal(images.size, 5)
})
