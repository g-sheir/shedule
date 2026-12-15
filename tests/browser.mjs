import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { developmentServer } from '../server/local.mjs'
export async function isolatedPage(t, options = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'bud-ui-'))
  const app = developmentServer(dir)
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  let browser
  t.after(async () => {
    await browser?.close()
    await new Promise((resolve) => app.close(resolve))
    await rm(dir, { recursive: true, force: true })
  })
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROMIUM_PATH ||
      (!existsSync(chromium.executablePath()) && existsSync(chrome) ? chrome : undefined),
  })
  const page = await browser.newPage({ locale: 'zh-CN', ...options })
  page.setDefaultTimeout(6000)
  return { page, origin: 'http://127.0.0.1:' + app.address().port }
}

export async function choose(page, label, text, action = 'click') {
  await page.getByRole('combobox', { name: label, exact: true })[action]()
  await page.getByRole('option', { name: text, exact: true })[action]()
}

export async function openMobileSection(page, label, action = 'tap') {
  await page.getByRole('button', { name: '打开功能栏' })[action]()
  const drawer = page.getByRole('dialog', { name: '功能栏', exact: true })
  await drawer.getByRole('button', { name: label, exact: true })[action]()
  await drawer.waitFor({ state: 'hidden' })
}
