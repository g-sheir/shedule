import { z } from 'zod'
import { request } from './cloud.js'
import { validLibrary } from './rotation.js'
import type { Diary } from './model'
const id = z.string().regex(/^[a-zA-Z0-9-]{1,64}$/)
const backup = z
  .object({
    version: z.literal(1).default(1),
    child: z.object({
      name: z.string().max(10),
      birth: z.union([z.iso.date(), z.literal('')]).default(''),
      demo: z.boolean().optional(),
    }),
    items: z.array(
      z.looseObject({
        id,
        type: z.enum(['growth', 'plan', 'outing']),
        date: z.iso.date(),
        title: z.string(),
        body: z.string(),
        place: z.string(),
        tag: z.string(),
        photos: z
          .array(
            z.union([
              z.number().int().min(0).max(2),
              z.string().regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/),
            ]),
          )
          .max(6),
      }),
    ),
    books: z.array(z.looseObject({ id })).optional(),
    readings: z.array(z.looseObject({ id })).optional(),
  })
  .refine((x) => validLibrary(x) && new Set(x.items.map((item) => item.id)).size === x.items.length)
export function prepareImport(source: unknown, current: Diary) {
  if (!source) throw Error('这台设备上没有旧版数据。如已导出备份，请选择从备份导入。')
  const parsed = backup.safeParse(source)
  if (!parsed.success) throw Error('无法读取，请使用小芽时光导出的备份。')
  const data = parsed.data
  const missing = (rows: { id: string }[]) => {
    const ids = new Set(rows.map((r) => r.id))
    return (record: { id: string; demo?: unknown }) => !record.demo && !ids.has(record.id)
  }
  const items = data.items.filter(missing(current.items))
  const child = !data.child.demo && !current.child.rev ? data.child : null
  const books = (data.books ?? []).filter(missing(current.books))
  const readings = (data.readings ?? []).filter(missing(current.readings))
  if (!child && !items.length && !books.length && !readings.length)
    throw Error('没有待导入的资料。示例和已有记录会自动跳过。')
  return { items, child, books, readings }
}
export async function restore({ child, books, items, readings }: ReturnType<typeof prepareImport>) {
  if (child) await request('profile', 'PUT', { name: child.name, birth: child.birth, rev: null })
  for (const b of books) await request('books/' + b.id, 'PUT', { ...b, rev: null })
  for (let i = 0; i < readings.length; i += 31)
    await request('readings', 'PUT', { sessions: readings.slice(i, i + 31) })
  for (const item of items)
    await request('entries/' + item.id, 'PUT', { ...item, rev: null, done: !!item.done })
}
