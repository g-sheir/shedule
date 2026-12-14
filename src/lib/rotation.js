// Dates are local calendar days. Noon avoids crossing dates at DST boundaries.
const asDate = (s) => new Date(s + 'T12:00:00')
const keyPattern = /^[a-zA-Z0-9-]{1,64}$/
export function rotation({ first, last, time, days, books }) {
  if (!first || !last || !time || !books.length || !days.length) return []
  const d = asDate(first),
    end = asDate(last),
    slots = []
  if ((end - d) / 86400000 > 30.1 || end < d) return []
  while (d <= end) {
    if (days.includes(d.getDay())) {
      const date = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0'),
      ].join('-')
      slots.push({ date, time, bookId: books[slots.length % books.length], done: false, note: '' })
    }
    d.setDate(d.getDate() + 1)
  }
  return slots
}

export function validLibrary(data) {
  if (data.books === undefined && data.readings === undefined) return true
  if (!Array.isArray(data.books) || !Array.isArray(data.readings)) return false
  const validKey = (k) => typeof k === 'string' && keyPattern.test(k)
  if (
    !data.books.every(
      (b) =>
        b &&
        validKey(b.id) &&
        typeof b.title === 'string' &&
        b.title.trim() &&
        typeof b.author === 'string' &&
        typeof b.note === 'string',
    )
  )
    return false
  const ids = new Set(data.books.map((x) => x.id))
  return (
    ids.size === data.books.length &&
    data.readings.every(
      (r) =>
        r &&
        validKey(r.id) &&
        ids.has(r.bookId) &&
        typeof r.note === 'string' &&
        typeof r.done === 'boolean' &&
        /^\d{4}-\d\d-\d\d$/.test(r.date) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time),
    )
  )
}
