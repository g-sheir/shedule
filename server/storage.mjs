import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { writeFile, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
export function localStorageBindings(directory) {
  const images = join(directory, 'photos')
  mkdirSync(images, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(directory, 'diary.sqlite'))
  db.exec('PRAGMA journal_mode=WAL')
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (file TEXT PRIMARY KEY)')
  for (const file of readdirSync('drizzle')
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    if (db.prepare('SELECT file FROM schema_migrations WHERE file=?').get(file)) continue
    db.exec('BEGIN IMMEDIATE')
    try {
      db.exec(readFileSync(join('drizzle', file), 'utf8'))
      db.prepare('INSERT INTO schema_migrations VALUES (?)').run(file)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function filePath(key) {
    if (!/^[a-f0-9]{64}\/[a-zA-Z0-9-]+\/[a-f0-9-]+$/.test(key)) throw Error('Invalid object key')
    return join(images, key.replaceAll('/', '_') + '.jpg')
  }
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
        bind(...args) {
          return {
            raw: () => stmt.all(...args).map(Object.values),
            first: () => stmt.get(...args) ?? null,
            run: () => ({ meta: stmt.run(...args) }),
            all: () => ({ results: stmt.all(...args) }),
          }
        },
      }
    },
    batch: (statements) => statements.map((statement) => statement.all()),
  }
  const BUCKET = {
    put: async (key, bytes) => writeFile(filePath(key), bytes, { flag: 'wx', mode: 0o600 }),
    async get(key) {
      try {
        return { body: await readFile(filePath(key)) }
      } catch (e) {
        if (e.code === 'ENOENT') return null
        throw e
      }
    },
    async delete(keys) {
      for (const key of keys) {
        try {
          await unlink(filePath(key))
        } catch (e) {
          if (e.code !== 'ENOENT') throw e
        }
      }
    },
  }
  return { local: true, DB, BUCKET, close: () => db.close() }
}
