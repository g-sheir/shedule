import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isolatedPage } from './browser.mjs'
import { samples, stories, styles } from '../src/features/bible/stories.ts'

async function renderedScenes(container) {
  return container.locator('img').evaluateAll(async (imgs) =>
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
}

test('Bible gallery filters twelve comic portraits and remembers the art chosen for the three samples', async (t) => {
  const { page, origin } = await isolatedPage(t, { viewport: { width: 1280, height: 920 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto(origin)
  await button('儿童圣经').click()
  const cards = page.locator('.bible-card')
  await cards.first().waitFor()
  assert.equal(await cards.count(), 12)
  const scenes = await renderedScenes(cards)
  assert.deepEqual(
    scenes,
    stories.map((story) => ({ src: '/bible-comic-' + story.sheet + '.webp', panel: story.panel })),
  )
  assert.equal(new Set(scenes.map(({ src, panel }) => src + '#' + panel)).size, 12)
  for (const filter of ['旧约', '新约', '全部']) {
    await button(filter).click()
    const names = stories
      .filter((story) => filter === '全部' || story.testament === filter)
      .map((story) => story.name)
    assert.equal(await cards.count(), filter === '全部' ? 12 : 6)
    assert.deepEqual(await cards.locator('.bible-name').allTextContents(), names)
  }
  await button('对比画风').click()
  const options = page.getByRole('group', { name: '选择画风' })
  assert.equal(await options.getByRole('button').count(), 5)
  for (const story of samples) {
    await button(story.name).click()
    const scenes = await renderedScenes(options)
    assert.deepEqual(
      scenes,
      styles.map((art) => ({
        src: art.id === 'comic' ? '/bible-comic-elders.webp' : '/bible-' + art.id + '.webp',
        panel: story.panel,
      })),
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
  assert.equal(await page.locator('.bible-card img[src^="/bible-comic-"]').count(), 9)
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
  await tap('对比画风')
  await tap('立体剪纸')
  await tap('用立体剪纸看人物卡')
  for (const story of stories) {
    await tap(`读${story.name}的故事《${story.title}》`)
    const dialog = page.getByRole('dialog')
    await dialog.getByText(story.reference, { exact: false }).waitFor()
    assert.equal(
      await dialog.locator('img').getAttribute('src'),
      samples.includes(story) ? '/bible-paper.webp' : '/bible-comic-' + story.sheet + '.webp',
    )
    await tap('听故事')
    await dialog.getByText(/暂时无法朗读/).waitFor()
    await dialog.getByText(story.insight).waitFor()
    await dialog.getByText(story.question).waitFor()
    await dialog.getByText(story.practice).waitFor()
    assert.match(story.reference, /[0-9]+:[0-9]+–[0-9]+$/)
    assert.equal(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth), true)
    await tap('关闭')
    await dialog.waitFor({ state: 'hidden' })
  }
  await tap('对比画风')
  await tap('但以理')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)
})
