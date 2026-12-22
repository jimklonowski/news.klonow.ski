// A D1 database for tests: the real migrations, run in SQLite in memory (node:sqlite), behind
// as much of D1's interface as server/utils/newsStore.ts uses. The SQL that runs is the SQL the
// Worker runs.
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const MIGRATIONS = fileURLToPath(new URL('../server/database/migrations/', import.meta.url))

type Value = null | number | string

export function testDb(): D1Database {
  const db = new DatabaseSync(':memory:')
  for (const file of readdirSync(MIGRATIONS).sort()) db.exec(readFileSync(MIGRATIONS + file, 'utf8'))

  const statement = (sql: string, values: Value[] = []) => ({
    bind: (...next: Value[]) => statement(sql, next),
    async all() {
      const prepared = db.prepare(sql)
      const results = prepared.all(...values)
      return { results, meta: { changes: Number(db.prepare('SELECT changes() AS n').get()?.n ?? 0) } }
    },
    async first() {
      return db.prepare(sql).get(...values) ?? null
    },
    async run() {
      return { meta: { changes: Number(db.prepare(sql).run(...values).changes) } }
    }
  })

  return {
    prepare: (sql: string) => statement(sql),
    // One transaction, as D1's is.
    async batch(statements: ReturnType<typeof statement>[]) {
      db.exec('BEGIN')
      try {
        const results = []
        for (const one of statements) results.push(await one.run())
        db.exec('COMMIT')
        return results
      }
      catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
  } as unknown as D1Database
}
