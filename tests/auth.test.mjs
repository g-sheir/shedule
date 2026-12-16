import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import worker from '../server/index.js'
import { localStorageBindings } from '../server/storage.mjs'
import { isolatedPage } from './browser.mjs'
import { family } from './session.mjs'

async function fixture(t, local = true) {
  const dir = await mkdtemp(join(tmpdir(), 'bud-login-'))
  const bindings = localStorageBindings(dir)
  const env = { ...bindings, local }
  t.after(async () => {
    bindings.close()
    await rm(dir, { recursive: true, force: true })
  })
  const origin = local ? 'http://127.0.0.1:3100' : 'https://example.org'
  const api = (path, cookie = '', body, headers = {}) =>
    worker.fetch(
      new Request(origin + '/api/' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          Origin: origin,
          'X-Bud-Request': '1',
          'Content-Type': 'application/json',
          cookie,
          ...headers,
        },
        body: body && JSON.stringify(body),
      }),
      env,
    )
  return { api, db: env.DB }
}
const cookieOf = (response) => response.headers.get('set-cookie').split(';')[0]

test('local sign-in protects existing data, separates families and revokes sessions', async (t) => {
  const { api, db } = await fixture(t)
  await db
    .prepare('INSERT INTO profiles (owner,nickname,birthday,revision) VALUES (?,?,?,?)')
    .bind('local-development', '原有资料', '', 'abc')
    .run()
  const user = family()
  for (const path of ['overview', 'diary', 'books/book', 'photos/test/one', 'ai/suggest']) {
    const result = await api(path, '', path === 'ai/suggest' ? {} : undefined, {
      'oai-authenticated-user-id': 'local-development',
    })
    assert.equal(result.status, 401)
  }
  assert.equal(
    (await api('auth/register', '', user, { Origin: 'https://other.invalid' })).status,
    403,
  )
  assert.equal((await api('auth/register', '', user, { 'X-Bud-Request': '' })).status, 403)
  assert.equal((await api('auth/register', '', { ...user, password: '123' })).status, 400)
  assert.equal((await (await api('auth/session')).json()).first, true)
  const registered = await api('auth/register', '', { ...user, remember: true })
  assert.equal(registered.status, 200)
  const cookie = cookieOf(registered)
  assert.match(registered.headers.get('set-cookie'), /HttpOnly; SameSite=Strict; Max-Age=604800/)
  assert.equal((await (await api('diary', cookie)).json()).child.name, '原有资料')
  assert.equal((await api('auth/register', '', user)).status, 409)
  const second = await api('auth/register', '', { ...user, username: '另一家' })
  assert.equal((await (await api('diary', cookieOf(second))).json()).child.rev, null)
  const credentials = (await db.prepare('SELECT salt,verifier FROM local_accounts').bind().all())
    .results
  assert.notEqual(credentials[0].verifier, credentials[1].verifier)
  assert.ok(!JSON.stringify(credentials).includes(user.password))
  assert.equal((await api('auth/logout', cookie, {})).status, 200)
  assert.equal((await api('overview', cookie)).status, 401)
  assert.equal((await api('auth/login', '', { ...user, password: 'wrong' })).status, 401)
  const login = await api('auth/login', '', user)
  assert.equal(login.status, 200)
  assert.notEqual(cookieOf(login), cookie)
  assert.equal((await (await api('diary', cookieOf(login))).json()).child.name, '原有资料')
  await db.prepare('UPDATE login_sessions SET expires_at=?').bind(0).run()
  assert.equal((await api('diary', cookieOf(login))).status, 401)
  await db.prepare('UPDATE login_attempts SET attempts=?').bind(12).run()
  assert.equal((await api('auth/login', '', user)).status, 429)
})

test('gateway login is tied to the verified identity on every request', async (t) => {
  const { api } = await fixture(t, false)
  const gateway = { 'oai-authenticated-user-id': 'family-a' }
  assert.equal((await api('auth/login', '', {})).status, 401)
  assert.equal((await api('auth/register', '', family(), gateway)).status, 405)
  const login = await api('auth/login', '', {}, gateway)
  assert.equal(login.status, 200)
  const cookie = cookieOf(login)
  assert.match(login.headers.get('set-cookie'), /^__Host-bud_session=.*; Secure$/)
  assert.equal((await api('diary', cookie)).status, 401)
  assert.equal((await api('diary', '', undefined, gateway)).status, 401)
  assert.equal(
    (await api('diary', cookie, undefined, { 'oai-authenticated-user-id': 'family-b' })).status,
    401,
  )
  assert.equal((await api('diary', cookie, undefined, gateway)).status, 200)
})

test('login, registration and logout retain the chosen page and hide private UI across tabs', async (t) => {
  const { page, origin } = await isolatedPage(t, {
    guest: true,
    viewport: { width: 390, height: 844 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const user = family()
  await page.goto(origin + '/?page=bible')
  await button('登录').waitFor()
  assert.equal(await page.locator('.bible-cards').count(), 0)
  await button('创建家庭账号').click()
  await page.locator('#username').fill(user.username)
  await page.locator('#password').fill(user.password)
  await button('显示密码').click()
  assert.equal(await page.locator('#password').getAttribute('type'), 'text')
  await button('隐藏密码').click()
  await page.locator('#confirm').fill('不匹配')
  await button('创建并登录').click()
  await page
    .getByRole('alert')
    .getByText(/不一致/)
    .waitFor()
  await page.locator('#confirm').fill(user.password)
  await page.getByRole('checkbox').check()
  await button('创建并登录').click()
  await page.locator('.bible-cards').waitFor()
  const cookie = (await page.context().cookies()).find((c) => c.name === 'bud_session')
  assert.ok(cookie.httpOnly && cookie.expires > Date.now() / 1000 + 6 * 86400)
  assert.ok(!(await page.evaluate(() => document.cookie)).includes('bud_session'))
  const other = await page.context().newPage()
  other.setDefaultTimeout(8000)
  await other.goto(origin)
  await other.locator('.welcome').waitFor()
  await button('家庭设置与迁移').first().click()
  await page.getByRole('button', { name: /退出登录/ }).click()
  await button('登录').waitFor()
  await other.locator('#username').waitFor()
  await other.close()
  assert.equal((await page.request.get(origin + '/api/overview')).status(), 401)
  await page.locator('#username').fill(user.username)
  await page.locator('#password').fill('incorrect')
  await button('登录').click()
  await page.getByText(/账号或密码不正确/).waitFor()
  await page.locator('#password').fill(user.password)
  await page.locator('#password').press('Enter')
  await page.locator('.bible-cards').waitFor()
  assert.equal(page.url(), origin + '/?page=bible')
  assert.equal((await page.context().cookies()).find((c) => c.name === 'bud_session').expires, -1)
  await page.context().clearCookies()
  await page.getByRole('button', { name: '刷新', exact: true }).click()
  await button('登录').waitFor()
  assert.deepEqual(errors, [])
})
