import { desc } from 'drizzle-orm'
import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  unique,
  foreignKey,
  index,
} from 'drizzle-orm/sqlite-core'
import type { Story, Photo, Kind } from '../../src/lib/model'
const revision = () => text('revision').notNull()
const identity = () => ({ owner: text().notNull(), id: text().notNull(), rev: revision() })
export const profiles = sqliteTable('profiles', {
  owner: text().primaryKey().notNull(),
  name: text('nickname').notNull(),
  birth: text('birthday').notNull().default(''),
  rev: revision(),
})
export const entries = sqliteTable(
  'entries',
  {
    ...identity(),
    type: text().$type<Kind>().notNull(),
    date: text('entry_date').notNull(),
    title: text().notNull(),
    body: text('content').notNull(),
    tag: text('category').notNull(),
    place: text().notNull(),
    height: text().notNull(),
    weight: text().notNull(),
    done: integer({ mode: 'boolean' }).notNull(),
    photos: text({ mode: 'json' }).$type<Photo[]>().notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.owner, t.id] }),
    index('entries_timeline').on(t.owner, desc(t.date), desc(t.createdAt)),
  ],
)
export const books = sqliteTable(
  'books',
  {
    ...identity(),
    title: text().notNull(),
    author: text().notNull().default(''),
    note: text().notNull().default(''),
    createdAt: integer('created_at').notNull(),
    story: text({ mode: 'json' }).$type<Story>(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.id] })],
)
export const readings = sqliteTable(
  'readings',
  {
    ...identity(),
    bookId: text('book_id').notNull(),
    date: text('day').notNull(),
    time: text('clock').notNull(),
    note: text().notNull().default(''),
    done: integer({ mode: 'boolean' }).notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.owner, t.id] }),
    foreignKey({ columns: [t.owner, t.bookId], foreignColumns: [books.owner, books.id] }).onDelete(
      'cascade',
    ),
    unique().on(t.owner, t.bookId, t.date, t.time),
  ],
)

// Only keep the most recent day's count per family, never prompts or responses.
export const aiUsage = sqliteTable('ai_usage', {
  owner: text().primaryKey().notNull(),
  day: text().notNull(),
  attempts: integer().notNull(),
})

export const localAccounts = sqliteTable('local_accounts', {
  username: text().primaryKey().notNull(),
  owner: text().notNull().unique(),
  salt: text().notNull(),
  verifier: text().notNull(),
})
export const loginSessions = sqliteTable(
  'login_sessions',
  {
    digest: text().primaryKey().notNull(),
    owner: text().notNull(),
    username: text().notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (table) => [index('login_sessions_expiry').on(table.expiresAt)],
)
export const loginAttempts = sqliteTable('login_attempts', {
  bucket: text().primaryKey().notNull(),
  until: integer('until_ms').notNull(),
  attempts: integer().notNull(),
})
