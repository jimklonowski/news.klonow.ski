/// <reference path="../../worker-configuration.d.ts" />

/**
 * The database (the `DB` binding of wrangler.jsonc).
 *
 * `context` is a request's or a task's: both carry the Worker's bindings under `cloudflare.env`
 * in production. Under `pnpm dev` only a request's does, so the bindings Nitro keeps on
 * `globalThis.__env__` (in production and in dev alike) are the fallback.
 */
export function newsDb(context: unknown): D1Database {
  const env = (context as { cloudflare?: { env?: Partial<Env> } } | undefined)?.cloudflare?.env
    ?? (globalThis as { __env__?: Partial<Env> }).__env__
  if (!env?.DB) throw new Error('No DB binding: see d1_databases in wrangler.jsonc')
  return env.DB
}

/** Whether an error is SQLite saying a table is not there: the migrations have not been applied. */
export function isMissingTable(error: unknown): boolean {
  return error instanceof Error && /no such table/i.test(error.message)
}
