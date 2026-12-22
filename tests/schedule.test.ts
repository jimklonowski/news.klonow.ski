// The schedule is declared twice: server/schedule.ts tells Nitro which tasks a cron runs, and
// wrangler.jsonc tells Cloudflare which crons to fire at all. Nothing at build time checks that
// they agree, and a mismatch fails silently. These tests are that check.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SCHEDULED_TASKS } from '~~/server/schedule'

const root = new URL('../', import.meta.url)

/** wrangler.jsonc as JSON: without its comments (none of its strings holds a `//` but an
 *  address's, which the look-behind leaves alone). */
const wrangler = JSON.parse(readFileSync(new URL('wrangler.jsonc', root), 'utf8').replace(/(?<!:)\/\/.*$/gm, '')) as {
  triggers?: { crons?: string[] }
  d1_databases?: { binding: string, migrations_dir?: string }[]
}

describe('the schedule', () => {
  it('has Cloudflare fire exactly the crons Nitro has tasks for', () => {
    expect([...(wrangler.triggers?.crons ?? [])].sort()).toEqual(Object.keys(SCHEDULED_TASKS).sort())
  })

  it('names only tasks that have a file', () => {
    for (const [cron, tasks] of Object.entries(SCHEDULED_TASKS)) {
      expect(tasks.length, cron).toBeGreaterThan(0)
      for (const name of tasks) {
        expect(existsSync(new URL(`server/tasks/${name.replaceAll(':', '/')}.ts`, root)), name).toBe(true)
      }
    }
  })

  it('keeps the migrations where wrangler looks for them', () => {
    const db = wrangler.d1_databases?.find(d => d.binding === 'DB')
    expect(db?.migrations_dir).toBe('server/database/migrations')
    expect(existsSync(new URL(`${db!.migrations_dir}/0001_baseline.sql`, root))).toBe(true)
  })
})
