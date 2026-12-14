import type { Book, Child, Diary, Entry, Reading } from './model'

export function indexBooks(books: Book[] = [], readings: Reading[] = []) {
  const index = new Map(
    books.map((book, i) => [
      book.id,
      { book, index: books.length - i - 1, sessions: [] as Reading[] },
    ]),
  )
  for (const session of readings) index.get(session.bookId)?.sessions.push(session)
  return index
}

function upsert<T extends { id: string }>(rows: T[], saved: T) {
  const i = rows.findIndex((r) => r.id === saved.id)
  return i < 0 ? [saved, ...rows] : rows.with(i, saved)
}
const byTime = (a: Reading, b: Reading) => (a.date + a.time).localeCompare(b.date + b.time)

// Apply only acknowledged changes. A failed follow-up GET must not resurrect a stale revision.
export function applyWrite(
  data: Diary,
  path: string,
  result: Child | Entry | Reading | Book | { deleted: string } | { readings: Reading[] },
): Diary {
  if ('deleted' in result) {
    const keep = (row: { id: string }) => row.id !== result.deleted
    if (path.startsWith('books/'))
      return {
        ...data,
        books: data.books.filter(keep),
        readings: data.readings.filter((r) => r.bookId !== result.deleted),
      }
    if (path.startsWith('readings/')) return { ...data, readings: data.readings.filter(keep) }
    return { ...data, items: data.items.filter(keep) }
  }
  if ('birth' in result) return { ...data, child: result }
  if ('readings' in result)
    return { ...data, readings: [...data.readings, ...result.readings].sort(byTime) }
  if ('bookId' in result) return { ...data, readings: upsert(data.readings, result).sort(byTime) }
  if ('type' in result)
    return {
      ...data,
      items: upsert(data.items, result).sort((a, b) => b.date.localeCompare(a.date)),
    }
  const book = {
    ...result,
    pageCount: result.story?.pages.length ?? 0,
    story: result.story && { ...result.story, pages: result.story.pages.slice(0, 1) },
  }
  return { ...data, books: upsert(data.books, book) }
}
