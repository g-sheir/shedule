import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isolatedPage } from './browser.mjs'
import { stories, styles } from '../src/features/bible/stories.ts'

test('Bible cards compare the same scene in five styles and remember the selected art', async (t) => {
  const { page, origin } = await isolatedPage(t, { viewport: { width: 1280, height: 920 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto(origin)
  await button('儿童圣经').click()
  await button('对比画风').click()
  const options = page.getByRole('group', { name: '选择画风' })
  assert.equal(await options.getByRole('button').count(), 5)
  for (const story of stories) {
    await button(story.name).click()
    const images = options.locator('img')
    const scenes = await images.evaluateAll(async (imgs) =>
      Promise.all(
        imgs.map(async (img) => {
          await img.decode()
          const card = img.parentElement.getBoundingClientRect()
          const rect = img.getBoundingClientRect()
          return {
            src: img.getAttribute('src'),
            panel: Math.round((card.left - rect.left) / card.width),
          }
        }),
      ),
    )
    assert.deepEqual(
      scenes,
      styles.map((art) => ({ src: '/bible-' + art.id + '.webp', panel: story.panel })),
    )
  }
  for (const art of styles) {
    await button(art.label).click()
    assert.equal(await button(art.label).getAttribute('aria-pressed'), 'true')
  }
  await button('用星夜金彩看人物卡').click()
  await page.locator('.bible-cards').waitFor()
  await page.reload()
  await page.locator('.bible-cards').waitFor()
  assert.equal(await button('星夜金彩').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('.bible-card img[src="/bible-gold.webp"]').count(), 3)
  assert.deepEqual(errors, [])
})

test('Bible stories are readable on narrow screens without browser storage or speech', async (t) => {
  const { page, origin } = await isolatedPage(t, {
    viewport: { width: 320, height: 668 },
    hasTouch: true,
  })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined })
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked')
      },
    })
  })
  await page.goto(origin + '/?page=bible')
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  await tap('立体剪纸')
  for (const story of stories) {
    await tap(`读${story.name}的故事《${story.title}》`)
    const dialog = page.getByRole('dialog')
    await dialog.getByText(story.reference, { exact: false }).waitFor()
    assert.equal(await dialog.locator('img').getAttribute('src'), '/bible-paper.webp')
    await tap('听故事')
    await dialog.getByText(/暂时无法朗读/).waitFor()
    await dialog.getByText(story.question).waitFor()
    await tap('关闭')
    await dialog.waitFor({ state: 'hidden' })
  }
  await tap('对比画风')
  await tap('但以理')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)
})
