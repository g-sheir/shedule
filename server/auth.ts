import { and, eq, gt, lte, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { localAccounts, loginAttempts, loginSessions } from './db/schema.ts'
import { requireThat } from './validation.js'

type Binding = Parameters<typeof drizzle>[0]
type Database = ReturnType<typeof drizzle>
type Environment = { DB: Binding; local?: boolean }
const encoder = new TextEncoder()
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)))
const digest = async (value: string) =>
  hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))))

// Only used on the local Node server. A new random salt is generated for each account.
async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 600000 },
    key,
    256,
  )
  return hex(new Uint8Array(bits))
}

async function localAccount(db: Database, register: boolean, username: unknown, password: unknown) {
  requireThat(typeof username === 'string' && typeof password === 'string', '请输入账号和密码。')
  const name = (username as string).normalize('NFKC').trim().toLowerCase()
  requireThat(
    /^[\p{L}\p{N}_.-]{2,32}$/u.test(name),
    '账号需为 2 至 32 个字，可用中文、字母、数字、点、下划线或短横线。',
  )
  const secret = password as string
  requireThat(secret.length > 0 && secret.length <= 128, '请输入密码，最多 128 个字符。')
  if (register) requireThat(secret.trim().length >= 12, '密码至少需要 12 个字符。')

  // Reserve an attempt before the expensive derivation, including simultaneous requests.
  const now = Date.now()
  const limit = await db
    .insert(loginAttempts)
    .values({ bucket: 'loopback', until: now + 60000, attempts: 1 })
    .onConflictDoUpdate({
      target: loginAttempts.bucket,
      set: {
        until: sql`case when ${loginAttempts.until} <= ${now} then ${now + 60000} else ${loginAttempts.until} end`,
        attempts: sql`case when ${loginAttempts.until} <= ${now} then 1 else ${loginAttempts.attempts} + 1 end`,
      },
    })
    .returning()
    .get()
  requireThat(limit.attempts <= 12, '尝试次数过多，请稍等一分钟再试。', 429)

  if (register) {
    const salt = random()
    const verifier = await derive(secret, salt)
    // The atomic insert assigns the original local data to exactly one account.
    const account = await db
      .insert(localAccounts)
      .values({
        username: name,
        owner: sql`case when exists(select 1 from local_accounts) then ${crypto.randomUUID()} else 'local-development' end`,
        salt,
        verifier,
      })
      .onConflictDoNothing()
      .returning({ owner: localAccounts.owner, username: localAccounts.username })
      .get()
    requireThat(account, '这个家庭账号已存在，请登录或换一个名称。', 409)
    return account
  }
  const account = await db
    .select()
    .from(localAccounts)
    .where(eq(localAccounts.username, name))
    .get()
  const actual = await derive(secret, account?.salt ?? random())
  const { timingSafeEqual } = await import('node:crypto')
  const matches = timingSafeEqual(
    encoder.encode(actual),
    encoder.encode(account?.verifier ?? random()),
  )
  requireThat(account && matches, '账号或密码不正确，请再试一次。', 401)
  return { owner: account!.owner, username: name }
}

function cookieName(local?: boolean) {
  // Browsers share cookies across ports on the same host.
  if (local && import.meta.env?.DEV) return 'bud_dev_session'
  return local ? 'bud_session' : '__Host-bud_session'
}
async function cookieDigest(request: Request, local?: boolean) {
  const key = cookieName(local) + '='
  const cookie = request.headers
    .get('Cookie')
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(key))
  const value = cookie?.slice(key.length)
  return value && /^[0-9a-f]{64}$/.test(value) ? digest(value) : null
}

export async function currentSession(request: Request, env: Environment) {
  const key = await cookieDigest(request, env.local)
  if (!key) return
  const db = drizzle(env.DB)
  const row = await db
    .select()
    .from(loginSessions)
    .where(and(eq(loginSessions.digest, key), gt(loginSessions.expiresAt, Date.now())))
    .get()
  if (!row) return
  if (!env.local && row.owner !== request.headers.get('oai-authenticated-user-id')) return
  return row
}

export async function authResponse(
  request: Request,
  env: Environment,
  path: string,
  data: Record<string, unknown> | undefined,
) {
  const db = drizzle(env.DB)
  const mode = env.local ? 'local' : 'gateway'
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  const setCookie = (value: string, age?: number) => {
    headers.set(
      'Set-Cookie',
      cookieName(env.local) +
        '=' +
        value +
        '; Path=/; HttpOnly; SameSite=Strict' +
        (env.local ? '' : '; Secure') +
        (age == null ? '' : '; Max-Age=' + age),
    )
  }
  if (!data) {
    requireThat(path === 'session', '请求方法无效', 405)
    const session = await currentSession(request, env)
    const first =
      !!env.local &&
      !session &&
      !(await db.select({ owner: localAccounts.owner }).from(localAccounts).limit(1).get())
    return Response.json(
      {
        mode,
        first,
        account: session?.username ?? null,
        remainingMs: session ? Math.max(0, session.expiresAt - Date.now()) : null,
      },
      { headers },
    )
  }
  const old = await cookieDigest(request, env.local)
  const revoke = async () => {
    if (old) await db.delete(loginSessions).where(eq(loginSessions.digest, old)).run()
  }
  if (path === 'logout') {
    await revoke()
    setCookie('', 0)
    return Response.json({ ok: true }, { headers })
  }
  requireThat(path === 'login' || (env.local && path === 'register'), '此登录方式不可用。', 405)
  const gatewayUser = request.headers.get('oai-authenticated-user-id')
  requireThat(env.local || gatewayUser, '请先通过站点身份验证。', 401)
  const account = env.local
    ? await localAccount(db, path === 'register', data.username, data.password)
    : { owner: gatewayUser!, username: '站点账号' }
  const token = random()
  const remember = data.remember === true
  const seconds = remember ? 7 * 86400 : 12 * 3600
  await revoke()
  await db.delete(loginSessions).where(lte(loginSessions.expiresAt, Date.now())).run()
  await db
    .insert(loginSessions)
    .values({ ...account, digest: await digest(token), expiresAt: Date.now() + seconds * 1000 })
    .run()
  setCookie(token, remember ? seconds : undefined)
  return Response.json({ ok: true }, { headers })
}
