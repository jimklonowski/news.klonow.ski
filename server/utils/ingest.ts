// Reading the feeds into the store. A run asks the feeds that are due, files what they carry
// into stories (shared/utils/storyPlan.ts), and writes it all down at once.
//
// It runs on a schedule (server/tasks/news/ingest.ts, every five minutes) and nowhere else in
// production: no reader's request reads a feed.
import { WINDOW_MS, toArticles } from '#shared/utils/articles'
import type { Feed } from '#shared/utils/sources'
import { FEEDS, SOURCES } from '#shared/utils/sources'
import type { StoryPlan } from '#shared/utils/storyPlan'
import { planStories } from '#shared/utils/storyPlan'
import type { FeedReading } from './feedReader'
import { readFeed } from './feedReader'
import type { FeedState } from './newsStore'
import { forget, openArticles, readFeedStates, saveReading, storedUrls } from './newsStore'

/** How long a feed's reading is good for. */
export const REFRESH_MS = 10 * 60_000
/** A run starts a little after its minute, never at the same instant twice: a feed read this
 *  much short of the interval ago is due, or it would wait a whole run longer. */
const SLACK_MS = 60_000
/** A feed that keeps failing is asked less often, up to this many intervals apart. */
const MAX_BACKOFF = 6
/** Feeds asked at a time. A Worker holds six connections open and queues the rest, and a
 *  request's time limit should not run while it waits its turn. */
const AT_ONCE = 6
/** How long a story is kept after it last moved. */
export const KEEP_MS = 30 * 24 * 60 * 60_000

/** When a feed is next due: an interval after its last reading, longer after each failure. */
function dueAt(state: FeedState | undefined): number {
  if (!state) return 0
  return state.readAt + REFRESH_MS * Math.min(2 ** state.failures, MAX_BACKOFF) - SLACK_MS
}

/** The feeds due a reading, the longest overdue first; those never read come first of all, in
 *  the list's own order. */
export function dueFeeds(states: ReadonlyMap<string, FeedState>, feeds: readonly Feed[], now: number): Feed[] {
  return feeds
    .map((feed, order) => ({ feed, order, due: dueAt(states.get(feed.url)) }))
    .filter(entry => entry.due <= now)
    .sort((a, b) => a.due - b.due || a.order - b.order)
    .map(entry => entry.feed)
}

/** A feed's state after a reading. */
export function nextState(state: FeedState | undefined, reading: FeedReading, now: number): FeedState {
  if (reading.status === 'read') return { readAt: now, okAt: now, failures: 0, validators: reading.validators }
  if (reading.status === 'unchanged' && state) return { ...state, readAt: now, okAt: now, failures: 0 }
  // Failed (or "unchanged" from a feed never read, which is no answer at all). The validators
  // go: the next reading asks for the whole feed.
  return { readAt: now, okAt: state?.okAt ?? null, failures: (state?.failures ?? 0) + 1, validators: {} }
}

/** `work` over `items`, a few at a time, the results in the items' order. */
async function pooled<T, R>(items: readonly T[], atOnce: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(atOnce, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await work(items[i]!)
    }
  }))
  return results
}

export interface IngestReport {
  /** Feeds asked, and how they answered. */
  asked: number
  read: number
  unchanged: number
  failed: number
  /** Articles written (new, or changed), stories written, and stories joined into another. */
  articles: number
  stories: number
  merged: number
}

/** One run: read what is due, file it, write it down. */
export async function ingest(db: D1Database, now: number = Date.now(), feeds: readonly Feed[] = FEEDS, fetcher: typeof fetch = fetch): Promise<IngestReport> {
  const states = await readFeedStates(db)
  const due = dueFeeds(states, feeds, now)
  const readings = await pooled(due, AT_ONCE, feed => readFeed(feed.url, states.get(feed.url)?.validators, fetcher))
  const count = (status: FeedReading['status']) => readings.filter(reading => reading.status === status).length

  let plan: StoryPlan = { articles: [], stories: [], merged: [] }
  if (count('read')) {
    const open = await openArticles(db, now - WINDOW_MS)
    const known = new Map(open.map(article => [article.url, article]))
    const arrived = due.flatMap((feed, i) => {
      const reading = readings[i]!
      return reading.status === 'read' ? toArticles(reading.entries, feed, now, known) : []
    })
    // An article the store has under a story that is no longer open (a feed that carries an old
    // item under a new date) stays where it is.
    const closed = await storedUrls(db, [...new Set(arrived.map(article => article.url).filter(url => !known.has(url)))])
    plan = planStories(open, arrived.filter(article => !closed.has(article.url)))
  }

  await saveReading(db, plan, new Map(due.map((feed, i) => [feed.url, nextState(states.get(feed.url), readings[i]!, now)])))
  return {
    asked: due.length,
    read: count('read'),
    unchanged: count('unchanged'),
    failed: count('failed'),
    articles: plan.articles.length,
    stories: plan.stories.length,
    merged: plan.merged.length
  }
}

/** The run this instance is in the middle of, so that two never file the same articles. */
let running: Promise<IngestReport> | null = null

/** `ingest`, or the run already under way. */
export function ingestOnce(db: D1Database): Promise<IngestReport> {
  running ??= ingest(db).finally(() => {
    running = null
  })
  return running
}

/** The daily housekeeping: stories that last moved more than `KEEP_MS` ago go, with their
 *  articles, and so do feeds no longer in the list and everything kept of a source no longer
 *  in it. */
export async function purge(db: D1Database, now: number = Date.now(), feeds: readonly Feed[] = FEEDS, sources: readonly string[] = SOURCES.map(source => source.id)): Promise<{ stories: number }> {
  return { stories: await forget(db, now - KEEP_MS, feeds.map(feed => feed.url), sources) }
}

export interface FeedCounts {
  total: number
  read: number
  failing: number
}

/** What a page says about the feeds behind it. */
export function feedCounts(states: ReadonlyMap<string, FeedState>, feeds: readonly Feed[]): FeedCounts {
  const known = feeds.flatMap(feed => states.get(feed.url) ?? [])
  return {
    total: feeds.length,
    read: known.filter(state => state.okAt !== null).length,
    failing: known.filter(state => state.failures > 0).length
  }
}

/** The oldest reading among the feeds that have one; null when none has. */
export function oldestRead(states: ReadonlyMap<string, FeedState>, feeds: readonly Feed[]): number | null {
  const times = feeds.flatMap(feed => states.get(feed.url)?.readAt ?? [])
  return times.length ? Math.min(...times) : null
}
