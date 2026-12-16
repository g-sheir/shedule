import { Problem, requireThat, text } from './validation.js'
import { generateBook, cleanStory } from './stories.js'
import { capabilities, completion, speech } from './ai/deepseek.js'
import { drawing } from './ai/drawing.js'
import { generateAiBook } from './ai/story.js'
import { illustratePage } from './ai/illustration.js'
import { suggest, describePhoto } from './ai/journal.js'
import { authResponse, currentSession } from './auth.ts'
import { repository } from './db/diary.ts'
// Both local accounts and gateway identities require an active application session.
const NO_CACHE = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
}
const keyPattern = /^[A-Za-z0-9-]{1,64}$/
const categories = ['成长瞬间', '第一次', '童言童语', '身高体重', '亲子时光', '小小作品']
const MAX_SIZE = 20 * 1024 * 1024
const uuid = () => crypto.randomUUID()
const conflict = '其他设备已更改这条数据，请刷新后再编辑。'
const json = (data, status = 200) => Response.json(data, { status, headers: NO_CACHE })
function date(s, allowFuture = false) {
  requireThat(
    typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && s >= '1900-01-01',
    '日期无效',
  )
  const stamp = Date.parse(s + 'T00:00:00Z')
  requireThat(
    Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === s,
    '日期无效',
  )
  requireThat(allowFuture || stamp <= Date.now() + 14 * 3600000, '记录日期不能晚于今天')
  return s
}
function metric(s, max) {
  if (!s) return ''
  requireThat(
    typeof s === 'string' && /^\d{1,3}(\.\d)?$/.test(s) && +s > 0 && +s <= max,
    '身高或体重超出范围',
  )
  return s
}
function validate(data) {
  const { type, photos = [] } = data
  requireThat(['growth', 'plan', 'outing'].includes(type), '记录类型无效')
  requireThat(
    Array.isArray(photos) && photos.length <= (type === 'plan' ? 0 : 6),
    '照片数量超出限制',
  )
  const tag = type === 'growth' ? data.tag : ''
  requireThat(type !== 'growth' || categories.includes(tag), '请选择有效分类')
  const height = tag === '身高体重' ? metric(data.height, 260) : ''
  const weight = tag === '身高体重' ? metric(data.weight, 300) : ''
  requireThat(tag !== '身高体重' || height || weight, '请填写身高或体重')
  requireThat(type !== 'plan' || typeof data.done === 'boolean', '计划状态无效')
  return {
    type,
    date: date(data.date, type === 'plan'),
    title: text(data.title, 60, true),
    body: text(data.body ?? '', 4000),
    tag,
    place: type === 'outing' ? text(data.place, 60, true) : '',
    height,
    weight,
    done: type === 'plan' && data.done,
  }
}
const readingFields = 'id,book_id AS bookId,day AS date,clock AS time,note,done,revision AS rev'
function reading(row) {
  return { ...row, done: Boolean(row.done) }
}
function checkId(value) {
  requireThat(typeof value === 'string' && keyPattern.test(value), '无效的记录编号')
  return value
}
function sessionFields(data) {
  requireThat(
    data &&
      typeof data === 'object' &&
      typeof data.time === 'string' &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(data.time),
    '请选择讲读时间',
  )
  requireThat(typeof data.done === 'boolean', '请选择共读状态')
  return {
    bookId: checkId(data.bookId),
    date: date(data.date, true),
    time: data.time,
    note: text(data.note ?? '', 1000),
    done: Number(data.done),
  }
}
async function book(env, owner, id, data) {
  if (data.illustrate) {
    requireThat(!data.generate, '请选择一种创作方式。')
    return json(
      await illustratePage(
        env,
        owner,
        id,
        { index: data.illustrate.index, rev: data.rev },
        completion(env),
      ),
    )
  }
  if (data.generate) {
    requireThat(!data.rev, '生成绘本时请使用新的书目。')
    if (data.generate.mode === 'ai') {
      requireThat(!(await env.store.getBook(id)), conflict, 409)
      data = await generateAiBook(data.generate, completion(env))
    } else data = generateBook(data.generate)
  }
  const result = await env.store.saveBook(
    id,
    {
      title: text(data.title, 80, true),
      author: text(data.author ?? '', 60),
      note: text(data.note ?? '', 1000),
      story: data.story ? cleanStory(data.story) : undefined,
      rev: uuid(),
    },
    data.rev,
  )
  requireThat(result, conflict, 409)
  return json(result, data.rev ? 200 : 201)
}
async function schedule(env, owner, data) {
  requireThat(
    Array.isArray(data.sessions) && data.sessions.length > 0 && data.sessions.length <= 31,
    '一次可安排 1 至 31 次共读',
  )
  const rows = data.sessions.map((item) => ({
    ...sessionFields(item),
    id: checkId(item.id),
    rev: uuid(),
  }))
  // Validate ownership for every row in the same statement. An unknown book
  // must not leave a partial week of tasks. Replaying a schedule skips duplicates.
  const inserted = await env.DB.prepare(
    `
    WITH slots AS (
      SELECT json_extract(value,'$.id') AS id,json_extract(value,'$.bookId') AS book,
        json_extract(value,'$.date') AS day,json_extract(value,'$.time') AS clock,
        json_extract(value,'$.note') AS note,json_extract(value,'$.done') AS done,
        json_extract(value,'$.rev') AS rev FROM json_each(?1)
    )
    INSERT INTO readings(owner,id,book_id,day,clock,note,done,revision)
    SELECT ?2,id,book,day,clock,note,done,rev FROM slots
    WHERE NOT EXISTS (
      SELECT 1 FROM slots s WHERE NOT EXISTS
        (SELECT 1 FROM books b WHERE b.owner=?2 AND b.id=s.book)
    ) ON CONFLICT DO NOTHING RETURNING ` + readingFields,
  )
    .bind(JSON.stringify(rows), owner)
    .all()
  if (!inserted.results.length) {
    const missing = await env.DB.prepare(
      `SELECT 1 FROM json_each(?) j WHERE NOT EXISTS
      (SELECT 1 FROM books WHERE owner=? AND id=json_extract(j.value,'$.bookId')) LIMIT 1`,
    )
      .bind(JSON.stringify(rows), owner)
      .first()
    requireThat(!missing, '书架已变动，请刷新后重新选择绘本。', 409)
  }
  return json({
    readings: inserted.results.map(reading),
    skipped: rows.length - inserted.results.length,
  })
}
async function updateReading(env, owner, id, data) {
  const r = sessionFields(data)
  requireThat(data.rev, conflict, 409)
  const updated = await env.DB.prepare(
    `UPDATE readings SET day=?1,clock=?2,note=?3,done=?4,revision=?5
    WHERE owner=?6 AND id=?7 AND revision=?8 AND book_id=?9 AND NOT EXISTS
    (SELECT 1 FROM readings WHERE owner=?6 AND id<>?7 AND book_id=?9 AND day=?1 AND clock=?2)
    RETURNING ` + readingFields,
  )
    .bind(r.date, r.time, r.note, r.done, uuid(), owner, id, data.rev, r.bookId)
    .first()
  requireThat(updated, '该时间已有同一本书的安排，或记录已更新。请检查时间并刷新。', 409)
  return json(reading(updated))
}
async function libraryApi(env, owner, kind, id, data, remove) {
  if (!id && kind === 'readings' && !remove) return schedule(env, owner, data)
  checkId(id)
  if (remove) {
    requireThat(data.rev, conflict, 409)
    const result = await env.store.remove(kind, id, data.rev)
    requireThat(result.meta.changes === 1, conflict, 409)
    return json({ deleted: id })
  }
  return kind === 'books' ? book(env, owner, id, data) : updateReading(env, owner, id, data)
}

async function profile(env, owner, data) {
  const name = text(data.name, 10, true),
    birth = data.birth ? date(data.birth) : '',
    rev = uuid()
  const result = await env.store.setProfile({ name, birth, rev }, data.rev)
  requireThat(result.meta.changes === 1, conflict, 409)
  return json({ name, birth, rev })
}
function decodePhoto(v) {
  requireThat(
    typeof v === 'string' && v.startsWith('data:image/jpeg;base64,'),
    '仅支持应用处理后的 JPEG 照片',
  )
  requireThat(v.length < 4 * 1024 * 1024, '单张照片不能超过 3 MB', 413)
  let raw
  try {
    raw = atob(v.slice(23))
  } catch {
    throw new Problem(400, '照片损坏')
  }
  requireThat(
    raw.length > 16 && raw.startsWith('\xff\xd8\xff') && raw.endsWith('\xff\xd9'),
    '照片损坏',
  )
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}
async function objectKey(owner, url) {
  const hash = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(owner)),
  )
  return Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('') + url.slice(11)
}
async function clean(env, owner, photos) {
  const keys = await Promise.all(
    photos.filter((v) => typeof v === 'string').map((url) => objectKey(owner, url)),
  )
  if (keys.length) await env.BUCKET.delete(keys)
}
async function photo(env, owner, id, path) {
  const row = await env.store.getEntry(id)
  requireThat(row && row.photos.includes(path), '照片不存在', 404)
  const object = await env.BUCKET.get(await objectKey(owner, path))
  requireThat(object, '照片不存在', 404)
  return new Response(object.body, {
    headers: {
      ...NO_CACHE,
      'Content-Type': 'image/jpeg',
      'Content-Security-Policy': "default-src 'none'",
    },
  })
}
async function mutate(env, owner, id, data, remove) {
  const old = await env.store.getEntry(id)
  requireThat((old?.rev ?? null) === (data.rev ?? null) && (!remove || old), conflict, 409)
  const prior = old?.photos ?? []
  if (remove) {
    const r = await env.store.remove('entries', id, data.rev)
    requireThat(r.meta.changes === 1, conflict, 409)
    await clean(env, owner, prior)
    return json({ deleted: id })
  }
  const fields = validate(data)
  requireThat(!old || old.type === data.type, '记录类别不能更改')
  const photos = [],
    added = []
  try {
    for (const v of data.photos ?? []) {
      if ([0, 1, 2].includes(v) || prior.includes(v)) {
        photos.push(v)
        continue
      }
      const bytes = decodePhoto(v),
        path = '/api/photos/' + id + '/' + uuid()
      await env.BUCKET.put(await objectKey(owner, path), bytes, {
        httpMetadata: { contentType: 'image/jpeg' },
      })
      added.push(path)
      photos.push(path)
    }
  } catch (err) {
    await clean(env, owner, added)
    throw err
  }
  const saved = await env.store.saveEntry(id, { ...fields, photos, rev: uuid() }, data.rev)
  if (!saved) {
    await clean(env, owner, added)
    throw new Problem(409, conflict)
  }
  await clean(
    env,
    owner,
    prior.filter((v) => !photos.includes(v)),
  )
  return json(saved, old ? 200 : 201)
}
async function readBody(request, url, maxSize) {
  const origin = request.headers.get('Origin')
  requireThat(
    (!origin || origin === url.origin) && request.headers.get('X-Bud-Request') === '1',
    '请从手记页面操作',
    403,
  )
  requireThat(
    request.headers.get('Content-Type')?.split(';')[0] === 'application/json',
    '需要 JSON 数据',
    415,
  )
  requireThat(
    Number(request.headers.get('content-length')) <= maxSize,
    '提交的内容太大了。',
    413,
  )
  const reader = request.body?.getReader()
  const decoder = new TextDecoder()
  let raw = '',
    size = 0
  if (reader) {
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maxSize) {
          await reader.cancel()
          throw new Problem(413, '提交的内容太大了。')
        }
        raw += decoder.decode(value, { stream: true })
      }
      raw += decoder.decode()
    } finally {
      reader.releaseLock()
    }
  }
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Problem(400, '数据读取失败')
  }
  requireThat(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data.rev == null || (typeof data.rev === 'string' && keyPattern.test(data.rev))),
  )
  return data
}
async function api(request, env, url) {
  const path = url.pathname,
    method = request.method
  if (path.startsWith('/api/auth/')) {
    requireThat(method === 'GET' || method === 'POST', '请求方法无效', 405)
    const data = method === 'POST' ? await readBody(request, url, 4096) : undefined
    return authResponse(request, env, path.slice('/api/auth/'.length), data)
  }
  const owner = (await currentSession(request, env))?.owner
  requireThat(owner, '登录已过期，请重新登录。', 401)
  env = { ...env, store: repository(env.DB, owner), signal: request.signal }
  if (method === 'GET') {
    if (path === '/api/diary') return json(await env.store.snapshot(false))
    if (path === '/api/overview')
      return json({
        ...(await env.store.snapshot(true)),
        local: !!env.local,
        ai: capabilities(env),
      })
    const bookId = path.match(/^\/api\/books\/([A-Za-z0-9-]{1,64})$/)?.[1]
    if (bookId) {
      const book = await env.store.getBook(bookId)
      requireThat(book, '绘本不存在', 404)
      return json(book)
    }
    const match = path.match(/^\/api\/photos\/([\w-]{1,64})\/([a-f0-9-]{36})$/)
    if (match) return photo(env, owner, match[1], path)
    throw new Problem(404, '请求地址不存在')
  }
  const aiPost = method === 'POST' && ['/api/ai/suggest', '/api/ai/speech', '/api/ai/drawing'].includes(path)
  requireThat(aiPost || ['PUT', 'DELETE'].includes(method), '请求方法无效', 405)
  const data = await readBody(request, url, MAX_SIZE)
  if (aiPost) {
    if (path === '/api/ai/drawing') return json(await drawing(data, completion(env)))
    if (path === '/api/ai/suggest') {
      if (data.kind === 'photo') {
        decodePhoto(data.image)
        return json(await describePhoto(data.image, completion(env)))
      }
      return json(await suggest(data, completion(env)))
    }
    const audio = await speech(env, checkId(data.id), data)
    return new Response(audio, { headers: { ...NO_CACHE, 'Content-Type': 'audio/wav' } })
  }
  if (path === '/api/profile' && method === 'PUT') return profile(env, owner, data)
  const library = path.match(/^\/api\/(books|readings)(?:\/([A-Za-z0-9-]{1,64}))?$/)
  if (library) return libraryApi(env, owner, library[1], library[2], data, method === 'DELETE')
  const id = path.slice('/api/entries/'.length)
  requireThat(path.startsWith('/api/entries/') && keyPattern.test(id), '请求地址不存在', 404)
  return mutate(env, owner, id, data, method === 'DELETE')
}
export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url)
      return await api(request, env, url)
    } catch (e) {
      if (!(e instanceof Problem)) console.error(e.name, e.code)
      return e instanceof Problem
        ? json({ error: e.message }, e.status)
        : json({ error: '服务暂时不可用，请刷新核对后再试。' }, 500)
    }
  },
}
