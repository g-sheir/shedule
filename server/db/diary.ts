import { drizzle } from 'drizzle-orm/d1'
import { and, eq, lt, or, desc, sql, getTableColumns } from 'drizzle-orm'
import { profiles, entries, books, readings, aiUsage } from './schema.ts'
import type { Book, Entry, Child } from '../../src/lib/model.ts'

const { owner: entryOwner, createdAt: entryTime, ...entryFields } = getTableColumns(entries)
const { owner: bookOwner, createdAt: bookTime, ...bookFields } = getTableColumns(books)
const { owner: readingOwner, ...readingFields } = getTableColumns(readings)
const { owner: profileOwner, ...profileFields } = getTableColumns(profiles)
const summaryFields = {
  ...bookFields,
  story: sql<
    Book['story']
  >`case when ${books.story} is not null then json_set(${books.story},'$.pages',json_array(json_extract(${books.story},'$.pages[0]'))) end`.mapWith(
    books.story,
  ),
  pageCount: sql<number>`coalesce(json_array_length(${books.story},'$.pages'),0)`.as('page_count'),
}

// Always scope reads and conditional writes to the authenticated family.
export function repository(binding: Parameters<typeof drizzle>[0], owner: string) {
  const db = drizzle(binding)
  const match = (
    table: typeof books | typeof entries | typeof readings,
    id: string,
    rev?: string,
  ) =>
    and(
      eq(table.owner, owner),
      eq(table.id, id),
      rev === undefined ? undefined : eq(table.rev, rev),
    )
  return {
    async reserveAi(day: string, limit: number) {
      const usage = await db
        .insert(aiUsage)
        .values({ owner, day, attempts: 1 })
        .onConflictDoUpdate({
          target: aiUsage.owner,
          set: {
            day,
            attempts: sql`case when ${aiUsage.day} = ${day} then ${aiUsage.attempts} + 1 else 1 end`,
          },
          setWhere: or(
            lt(aiUsage.day, day),
            and(eq(aiUsage.day, day), lt(aiUsage.attempts, limit)),
          ),
        })
        .returning({ attempts: aiUsage.attempts })
        .get()
      return !!usage
    },
    async snapshot(summary: boolean) {
      const [profile, items, shelf, sessions] = await db.batch([
        db.select(profileFields).from(profiles).where(eq(profileOwner, owner)),
        db
          .select(entryFields)
          .from(entries)
          .where(eq(entryOwner, owner))
          .orderBy(desc(entries.date), desc(entryTime), sql`rowid desc`),
        db
          .select(summary ? summaryFields : bookFields)
          .from(books)
          .where(eq(bookOwner, owner))
          .orderBy(desc(bookTime), sql`rowid desc`),
        db
          .select(readingFields)
          .from(readings)
          .where(eq(readingOwner, owner))
          .orderBy(readings.date, readings.time, sql`rowid`),
      ])
      return {
        child: profile[0] ?? { name: '宝贝', birth: '', rev: null },
        items,
        books: shelf,
        readings: sessions,
      }
    },
    setProfile(fields: Child & { rev: string }, previous?: string) {
      return previous
        ? db
            .update(profiles)
            .set(fields)
            .where(and(eq(profileOwner, owner), eq(profiles.rev, previous)))
            .run()
        : db
            .insert(profiles)
            .values({ ...fields, owner })
            .onConflictDoNothing()
            .run()
    },
    getBook: (id: string) => db.select(bookFields).from(books).where(match(books, id)).get(),
    saveBook(
      id: string,
      fields: Omit<Book, 'id' | 'story'> & { story?: Book['story'] },
      previous?: string,
    ) {
      return previous
        ? db
            .update(books)
            .set(fields)
            .where(match(books, id, previous))
            .returning(bookFields)
            .get()
        : db
            .insert(books)
            .values({ ...fields, owner, id, createdAt: Date.now() })
            .onConflictDoNothing()
            .returning(bookFields)
            .get()
    },
    getEntry: (id: string) => db.select(entryFields).from(entries).where(match(entries, id)).get(),
    saveEntry(id: string, fields: Omit<Entry, 'id'>, previous?: string) {
      return previous
        ? db
            .update(entries)
            .set(fields)
            .where(match(entries, id, previous))
            .returning(entryFields)
            .get()
        : db
            .insert(entries)
            .values({ ...fields, owner, id, createdAt: Date.now() })
            .onConflictDoNothing()
            .returning(entryFields)
            .get()
    },
    remove(kind: 'books' | 'entries' | 'readings', id: string, rev: string) {
      const table = { entries, books, readings }[kind]
      return db
        .delete(table)
        .where(match(table, id, rev))
        .run()
    },
  }
}
