// The schedule, as data. nuxt.config.ts hands this to Nitro's scheduledTasks, which maps a
// firing cron to its tasks. But Cloudflare only fires the crons listed under `triggers.crons` in
// wrangler.jsonc, so the two lists have to match exactly: a cron missing from wrangler never
// runs, and one missing here fires into nothing. tests/schedule.test.ts holds them equal and
// checks that every task name has a file under server/tasks/.
//
// No imports, and not under server/tasks/ (Nitro would take it for a task there), so both
// nuxt.config.ts and the tests can load it.

/** Cron expression (UTC) → the Nitro tasks it runs. */
export const SCHEDULED_TASKS: Record<string, string[]> = {
  // The feeds. Each is read every ten minutes (server/utils/ingest.ts), so a run reads about
  // half of them.
  '*/5 * * * *': ['news:ingest'],
  // Housekeeping, once a day in Chicago's small hours.
  '20 9 * * *': ['news:purge']
}
